#if ((CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))) || SCREENPLAY_MODEL_TESTS
import Foundation
import Darwin
import CryptoKit
#if os(iOS)
import UIKit
#endif

extension Notification.Name {
    static let workplaceWorkspaceAuthorizationChanged = Notification.Name("CineGeniusWorkspaceAuthorizationChanged")
    static let workplaceWorkspacePresentationBecameVisible = Notification.Name("CineGeniusWorkspacePresentationBecameVisible")
}

/// Revocation is synchronous so an already presented sheet cannot commit after
/// its owning account session or foreground generation has ended.
final class WorkplaceStorageAuthorization: @unchecked Sendable {
    private let lock = NSRecursiveLock()
    private var epoch = UUID()
    private var allowed = false
    private var deletionRegistry:URL?
    func configureDeletionRegistry(_ root:URL) {lock.lock();deletionRegistry=root;lock.unlock()}
    func withDeletionAccess<T>(_ action:()throws->T)throws->T {
        lock.lock();let registry=deletionRegistry;lock.unlock()
        if let registry{return try LocalWorkDeletionFence.withRegistryAccess(registry,action)}
        return try action()
    }
    func activeProjectRoot(_ projectID:UUID)throws->URL {
        try check();lock.lock();let registry=deletionRegistry;lock.unlock()
        guard let registry else{throw WorkplaceLocalProjectError.invalid}
        return try LocalWorkDeletionFence.withRegistryAccess(registry){
            try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:projectID)
            let path=registry.appendingPathComponent("projects-v1.json")
            let values=try path.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard values.isRegularFile==true,values.isSymbolicLink != true,(values.fileSize ?? Int.max)<=1024*1024 else{throw WorkplaceLocalProjectError.invalid}
            let index=try JSONDecoder().decode(WorkplaceLocalProjectIndex.self,from:Data(contentsOf:path))
            guard index.valid,index.activeProjects.contains(where:{$0.id==projectID}) else{throw WorkplaceLocalProjectError.invalid}
            return registry.appendingPathComponent("data/"+projectID.uuidString,isDirectory:true)
        }
    }
    func checkLocalReference(projectID:UUID,documentID:UUID?)throws {
        lock.lock();let registry=deletionRegistry;lock.unlock()
        if let registry{try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:projectID,documentID:documentID)}
    }
    func generation() -> UUID { lock.lock(); defer { lock.unlock() }; return epoch }
    func suspend() { lock.lock(); allowed = false; epoch = UUID(); lock.unlock(); NotificationCenter.default.post(name:.workplaceWorkspaceAuthorizationChanged,object:self) }
    func resume(_ expected: UUID) throws {
        lock.lock(); defer { lock.unlock() }
        guard epoch == expected else { throw CancellationError() }; allowed = true
        NotificationCenter.default.post(name:.workplaceWorkspaceAuthorizationChanged,object:self)
    }
    func check(_ expected: UUID? = nil) throws {
        try Task.checkCancellation()
        lock.lock(); defer { lock.unlock() }
        let scoped=WorkplaceStorageOperation.ticket
        let required=expected ?? (scoped?.authorization === self ? scoped?.generation:nil)
        guard allowed, required == nil || required == epoch else { throw CancellationError() }
    }
}

/// Each embedded scanner renews only its own lease after a successful fresh
/// access check. Reopening the parent cannot revive an old pending scanner save.
final class WorkplaceScannerStorageLease: @unchecked Sendable {
    private let authorization:WorkplaceStorageAuthorization
    private let lock=NSLock()
    private var generation:UUID?
    init(authorization:WorkplaceStorageAuthorization) {self.authorization=authorization}
    func renew() throws {
        let current=authorization.generation()
        try authorization.check(current)
        lock.lock();generation=current;lock.unlock()
    }
    func check() throws {
        lock.lock();let current=generation;lock.unlock()
        guard let current else {throw CancellationError()}
        try authorization.check(current)
    }
}

/// A suspended operation keeps its old ticket even when the same account is
/// freshly verified later. Child tasks inherit it; it is never persisted.
enum WorkplaceStorageOperation {
    struct Ticket:Sendable {let authorization:WorkplaceStorageAuthorization;let generation:UUID}
    @TaskLocal static var ticket:Ticket?
    @MainActor static func run<T>(context:WorkplaceWorkspaceContext?,operation:@MainActor () async throws -> T) async throws -> T {
        guard let context else{return try await operation()}
        try await context.authorize()
        let ticket=Ticket(authorization:context.authorization,generation:context.authorization.generation())
        return try await $ticket.withValue(ticket) {try await operation()}
    }
}

/// New writes to an old unowned project namespace require an explicit current
/// storage ticket for that very namespace. Reads and migration previews remain
/// separate; no original is moved or adopted implicitly.
enum WorkplaceScopedStoreAccess {
    /// Read-only fallback for unproven archives: do not create directories,
    /// change backup/protection flags, or recover writes merely by opening them.
    static func isUnownedLegacyProject(at path:URL)->Bool {
        guard let scope=LocalWorkDeletionFence.scope(at:path),scope.registry.path.contains("/CineGeniusDesignPreview/LocalProjects") else{return false}
        guard let ticket=WorkplaceStorageOperation.ticket,let owned=try? ticket.authorization.activeProjectRoot(scope.projectID) else{return true}
        return owned.standardizedFileURL != scope.registry.appendingPathComponent("data/"+scope.projectID.uuidString,isDirectory:true).standardizedFileURL
    }
    static func withWriteAccess<T>(at path:URL,projectID:UUID?=nil,documentID:UUID?=nil,_ action:()throws->T)throws->T {
        let scope=LocalWorkDeletionFence.scope(at:path)
        let legacyProject=scope?.registry.path.contains("/CineGeniusDesignPreview/LocalProjects")==true
        let legacyReport=path.path.contains("/CineGeniusDesignPreview/GenieWork/") && projectID != nil
        #if !SCREENPLAY_MODEL_TESTS
        if legacyProject || legacyReport {
            guard let ticket=WorkplaceStorageOperation.ticket,let id=scope?.projectID ?? projectID else{throw WorkplaceLocalProjectError.invalid}
            let owned=try ticket.authorization.activeProjectRoot(id)
            if let scope{guard owned==scope.registry.appendingPathComponent("data/"+id.uuidString,isDirectory:true) else{throw WorkplaceLocalProjectError.invalid}}
            else{guard path.standardizedFileURL==owned.appendingPathComponent("GenieWork",isDirectory:true).standardizedFileURL else{throw WorkplaceLocalProjectError.invalid}}
            return try ticket.authorization.withDeletionAccess{try ticket.authorization.checkLocalReference(projectID:id,documentID:documentID);return try LocalWorkDeletionFence.withAccess(at:path,documentID:documentID,action)}
        }
        #endif
        return try LocalWorkDeletionFence.withAccess(at:path,documentID:documentID,action)
    }
}

/// One immutable account and filesystem namespace for one native presentation.
/// It carries no credentials and never changes roots when the website changes account.
@MainActor final class WorkplaceWorkspaceContext: @unchecked Sendable, Equatable {
    nonisolated let id = UUID()
    nonisolated let accountID: String
    nonisolated let isDesignPreview: Bool
    nonisolated let applicationSupport: URL
    nonisolated let accountRoot: URL
    nonisolated let registryRoot: URL
    nonisolated let authorization = WorkplaceStorageAuthorization()
    private let access: @MainActor () async throws -> WorkplaceAccount
    private let renewPresentation: (@MainActor () async throws -> WorkplaceAccount)?
    private let isCurrent: @MainActor () -> Bool
    private let onSignIn: @MainActor () -> Void
    private let presentationVisible: @MainActor () -> Bool
    private var automaticPresentationRecoveryUsed=false
    private var foregroundObserver:NSObjectProtocol?
    private var backgroundObserver: NSObjectProtocol?
    private var cachedAccount:(generation:UUID,at:TimeInterval,account:WorkplaceAccount)?
    private var accountRequest:(generation:UUID,id:UUID,task:Task<WorkplaceAccount,Error>)?
    private var presentationRequest:(generation:UUID,id:UUID,task:Task<WorkplaceAccount,Error>)?
    private static let freshness:TimeInterval = 5
    init(accountID: String, isDesignPreview: Bool = false, applicationSupport: URL? = nil,
         access: @escaping @MainActor () async throws -> WorkplaceAccount,
         isCurrent: @escaping @MainActor () -> Bool, onSignIn:@escaping @MainActor ()->Void = {}, verifiedAccount:WorkplaceAccount? = nil,
         renewPresentation:(@MainActor () async throws -> WorkplaceAccount)? = nil,
         presentationVisible:@escaping @MainActor ()->Bool = {false}) {
        self.accountID = accountID; self.isDesignPreview = isDesignPreview
        let base = (applicationSupport ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]).resolvingSymlinksInPath().standardizedFileURL
        self.applicationSupport = base
        let key = SHA256.hash(data:Data(accountID.utf8)).map { String(format:"%02x",$0) }.joined()
        accountRoot = isDesignPreview ? base.appendingPathComponent("CineGeniusDesignPreview",isDirectory:true)
            : base.appendingPathComponent("CineGeniusAccountWorkspace",isDirectory:true).appendingPathComponent(key,isDirectory:true)
        registryRoot = accountRoot.appendingPathComponent("LocalProjects",isDirectory:true)
        self.access = access; self.isCurrent = isCurrent;self.onSignIn=onSignIn;self.renewPresentation=renewPresentation;self.presentationVisible=presentationVisible
        authorization.configureDeletionRegistry(registryRoot)
        if let verifiedAccount,verifiedAccount.accountID == accountID,(try? verifiedAccount.validate()) != nil {
            cachedAccount=(authorization.generation(),ProcessInfo.processInfo.systemUptime,verifiedAccount)
        }
        #if os(iOS)
        let gate = authorization
        backgroundObserver = NotificationCenter.default.addObserver(forName:UIApplication.didEnterBackgroundNotification,object:nil,queue:.main) { [weak self] _ in gate.suspend();Task { @MainActor in self?.clearRevokedAccountRequest() } }
        foregroundObserver = NotificationCenter.default.addObserver(forName:UIApplication.didBecomeActiveNotification,object:nil,queue:.main) { [weak self] _ in
            Task { @MainActor in self?.presentationDidBecomeVisible() }
        }
        #endif
    }
    /// UI observation must not mutate/revoke storage while SwiftUI is rendering.
    var presentationIsAuthorized:Bool {
        guard isCurrent(),(try? authorization.check()) != nil else {return false}
        #if os(iOS)
        guard UIApplication.shared.applicationState == .active else {return false}
        #endif
        return true
    }
    var presentationHasFreshProof:Bool {
        let now=ProcessInfo.processInfo.systemUptime
        guard let cached=cachedAccount,cached.generation == authorization.generation(),
              now-cached.at >= 0,now-cached.at <= Self.freshness else{return false}
        return presentationIsAuthorized
    }
    /// A UI recovery capability only. It deliberately does not inspect cached
    /// accountReady: that revoked latch is what the fresh proof must repair.
    var presentationMayRecover:Bool {
        #if os(iOS)
        guard UIApplication.shared.applicationState == .active else{return false}
        #endif
        return presentationVisible()
    }
    @discardableResult func rearmPresentationRecovery()->Bool {
        guard presentationMayRecover else{return false}
        automaticPresentationRecoveryUsed=false
        return true
    }
    func presentationDidBecomeVisible() {
        guard rearmPresentationRecovery() else{return}
        NotificationCenter.default.post(name:.workplaceWorkspacePresentationBecameVisible,object:self)
    }
    /// Root and sheets share one budget and one existing pending account flight.
    /// A failed fresh verification never recursively starts another proof.
    @discardableResult func beginAutomaticPresentationRecovery()throws->Bool {
        try Task.checkCancellation()
        guard presentationMayRecover else{return false}
        let generation=authorization.generation()
        if presentationRequest?.generation == generation {return true}
        if presentationHasFreshProof {return true}
        guard !automaticPresentationRecoveryUsed else{return false}
        automaticPresentationRecoveryUsed=true
        return try beginPresentationRevalidation()
    }
    deinit {
        if let backgroundObserver {NotificationCenter.default.removeObserver(backgroundObserver)}
        if let foregroundObserver {NotificationCenter.default.removeObserver(foregroundObserver)}
    }
    nonisolated static func == (lhs: WorkplaceWorkspaceContext, rhs: WorkplaceWorkspaceContext) -> Bool { lhs.id == rhs.id }
    nonisolated func suspend() {
        authorization.suspend()
        Task { @MainActor [weak self] in self?.clearRevokedAccountRequest() }
    }
    private func clearRevokedAccountRequest() {
        let current=authorization.generation()
        if let pending=accountRequest,pending.generation != current {pending.task.cancel();accountRequest=nil}
        if let pending=presentationRequest,pending.generation != current {pending.task.cancel();presentationRequest=nil}
        if cachedAccount?.generation != current {cachedAccount=nil}
    }
    func check() throws {
        try authorization.check()
        guard isCurrent() else { suspend(); throw CancellationError() }
        #if os(iOS)
        guard UIApplication.shared.applicationState == .active else { suspend(); throw CancellationError() }
        #endif
    }
    /// Declare the foreground/retry renewal synchronously, before child views
    /// schedule storage reads. This does not grant access; the fresh proof below
    /// must still finish in this exact account and revocation generation.
    @discardableResult func beginPresentationRevalidation(forceFresh:Bool = true) throws -> Bool {
        try Task.checkCancellation()
        let generation=authorization.generation()
        if let operation=WorkplaceStorageOperation.ticket,operation.authorization === authorization,operation.generation != generation {throw CancellationError()}
        #if os(iOS)
        guard UIApplication.shared.applicationState == .active else {throw CancellationError()}
        #endif
        if let pending=presentationRequest,pending.generation == generation {return true}
        let now=ProcessInfo.processInfo.systemUptime
        if !forceFresh,isCurrent(),let cached=cachedAccount,cached.generation == generation,
           now-cached.at >= 0,now-cached.at <= Self.freshness {return false}
        guard let renewPresentation else {return false}
        presentationRequest?.task.cancel()
        let requestID=UUID()
        let task=Task { @MainActor [weak self] in
            guard let self else {throw CancellationError()}
            defer {if self.presentationRequest?.id == requestID {self.presentationRequest=nil}}
            do {
                try Task.checkCancellation()
                let account=try await renewPresentation()
                try Task.checkCancellation()
                try account.validate()
                guard self.authorization.generation() == generation else {throw CancellationError()}
                guard account.accountID == self.accountID,self.isCurrent() else {throw CancellationError()}
                #if os(iOS)
                guard UIApplication.shared.applicationState == .active else {throw CancellationError()}
                #endif
                self.cachedAccount=(generation,ProcessInfo.processInfo.systemUptime,account)
                try self.authorization.resume(generation)
                try self.check()
                return account
            } catch {
                if self.authorization.generation() == generation {
                    // A real failed proof must not turn a ready sibling sheet's
                    // revocation notification into an automatic network retry.
                    if !(error is CancellationError) {self.automaticPresentationRecoveryUsed=true}
                    self.suspend()
                }
                throw error
            }
        }
        presentationRequest=(generation,requestID,task)
        return true
    }
    /// Presentation recovery is separate from ordinary storage access.
    @discardableResult func revalidateForPresentation(forceFresh:Bool = false) async throws -> WorkplaceAccount {
        try Task.checkCancellation()
        let generation=authorization.generation()
        if let operation=WorkplaceStorageOperation.ticket,operation.authorization === authorization,operation.generation != generation {throw CancellationError()}
        if presentationRequest?.generation != generation {
            let now=ProcessInfo.processInfo.systemUptime
            if !forceFresh,isCurrent(),let cached=cachedAccount,cached.generation == generation,
               now-cached.at >= 0,now-cached.at <= Self.freshness {return try await authorize()}
            try beginPresentationRevalidation()
        }
        guard let request=presentationRequest,request.generation == generation else {return try await authorize()}
        let account=try await request.task.value
        // An abandoned caller cannot erase or revoke another sheet's valid
        // in-flight proof. Lifecycle revocation separately invalidates its epoch.
        try Task.checkCancellation()
        guard authorization.generation() == generation else {throw CancellationError()}
        try check()
        return account
    }
    @discardableResult func authorize() async throws -> WorkplaceAccount {
        let generation = authorization.generation()
        if let operation=WorkplaceStorageOperation.ticket,operation.authorization === authorization,operation.generation != generation {throw CancellationError()}
        // Storage cannot start presentation recovery. It can await an explicit
        // current foreground/retry renewal instead of revoking that same flight.
        if let pending=presentationRequest,pending.generation == generation {
            let account=try await pending.task.value
            try Task.checkCancellation()
            guard authorization.generation() == generation,account.accountID == accountID else {throw CancellationError()}
            try check()
            return account
        }
        guard isCurrent() else { suspend(); throw CancellationError() }
        #if os(iOS)
        guard UIApplication.shared.applicationState == .active else { suspend(); throw CancellationError() }
        #endif
        let account:WorkplaceAccount
        let now=ProcessInfo.processInfo.systemUptime
        if let cached=cachedAccount,cached.generation == generation,now-cached.at >= 0,now-cached.at <= Self.freshness {
            account=cached.account
        } else {
            let request:(generation:UUID,id:UUID,task:Task<WorkplaceAccount,Error>)
            if let pending=accountRequest,pending.generation == generation {request=pending}
            else {
                accountRequest?.task.cancel()
                let access=self.access
                request=(generation,UUID(),Task { @MainActor in try await access() })
                accountRequest=request
            }
            do { account=try await request.task.value }
            catch {if accountRequest?.id == request.id {accountRequest=nil};if authorization.generation() == generation {suspend()};throw error}
            if accountRequest?.id == request.id {accountRequest=nil}
        }
        guard authorization.generation() == generation else {throw CancellationError()}
        do {try account.validate()} catch {suspend();throw error}
        guard account.accountID == accountID,isCurrent() else { suspend(); throw CancellationError() }
        #if os(iOS)
        guard UIApplication.shared.applicationState == .active else { suspend(); throw CancellationError() }
        #endif
        try authorization.resume(generation)
        try check()
        if cachedAccount?.generation != generation || now-(cachedAccount?.at ?? 0) > Self.freshness {
            cachedAccount=(generation,ProcessInfo.processInfo.systemUptime,account)
        }
        return account
    }
    func requestSignIn() { suspend(); onSignIn() }
    var projectsArchive: WorkplaceLocalProjectArchive { WorkplaceLocalProjectArchive(root:registryRoot,context:self) }
    func projectRoot(_ id: UUID) -> URL { WorkplaceLocalProjectArchive.projectRoot(id,root:registryRoot) }
}


struct WorkplaceLocalProject: Codable, Identifiable, Equatable, Sendable {
    let id: UUID
    var name: String
    var company: String
    var startsAt: Date?
    var endsAt: Date?
    let createdAt: Date
    var updatedAt: Date
    var trashedAt: Date?
    /// Runtime provenance, deliberately excluded from the on-disk document.
    var workspaceContext: WorkplaceWorkspaceContext? = nil
    enum CodingKeys: String, CodingKey { case id,name,company,startsAt,endsAt,createdAt,updatedAt,trashedAt }
    var storageRoot: URL { WorkplaceLocalProjectArchive.projectRoot(id,root:workspaceContext?.registryRoot) }
    @MainActor func authorizeStorage() async throws {
        if let workspaceContext { try await workspaceContext.authorize() }
        try LocalWorkDeletionFence.assertActive(at:storageRoot)
        try Task.checkCancellation()
    }

    var isTrashed: Bool { trashedAt != nil }

    var valid: Bool {
        !name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && name.count <= 160 && company.count <= 200
        && !name.contains("\0") && !company.contains("\0")
        && [createdAt,updatedAt].allSatisfy { $0.timeIntervalSince1970.isFinite }
        && [startsAt,endsAt,trashedAt].compactMap { $0 }.allSatisfy { $0.timeIntervalSince1970.isFinite }
        && (startsAt == nil || endsAt == nil || startsAt! <= endsAt!)
    }
}

struct WorkplaceLocalProjectIndex: Codable, Equatable, Sendable {
    var version = 1
    var requiredFeatures:[String]?=nil
    var revision = 0
    var projects: [WorkplaceLocalProject] = []
    var currentProjectID: UUID?
    var activeProjects: [WorkplaceLocalProject] { projects.filter { !$0.isTrashed } }
    var trashedProjects: [WorkplaceLocalProject] { projects.filter(\.isTrashed) }

    var valid: Bool {
        ((version == 1 && requiredFeatures == nil) || (version == 2 && requiredFeatures == ["permanent-work-delete-v1"])) && revision >= 0 && projects.count <= 200
        && Set(projects.map(\.id)).count == projects.count && projects.allSatisfy(\.valid)
        && (currentProjectID == nil || activeProjects.contains { $0.id == currentProjectID })
    }

    // Metadata-only transitions. The full original snapshot and the archive's
    // revision check prevent a stale editor from overwriting a newer change.
    func updating(_ original: WorkplaceLocalProject, name: String, company: String,
                  startsAt: Date?, endsAt: Date?, now: Date = Date()) throws -> Self {
        let position = try matching(original, trashed: false)
        var next = self
        next.projects[position].name = name.trimmingCharacters(in:.whitespacesAndNewlines)
        next.projects[position].company = company.trimmingCharacters(in:.whitespacesAndNewlines)
        next.projects[position].startsAt = startsAt
        next.projects[position].endsAt = endsAt
        next.projects[position].updatedAt = now
        guard next.valid else { throw WorkplaceLocalProjectError.invalid }
        return next
    }

    func trashing(_ original: WorkplaceLocalProject, now: Date = Date()) throws -> Self {
        let position = try matching(original, trashed: false)
        var next = self
        next.projects[position].trashedAt = now
        next.projects[position].updatedAt = now
        if next.currentProjectID == original.id { next.currentProjectID = nil }
        guard next.valid else { throw WorkplaceLocalProjectError.invalid }
        return next
    }

    func restoring(_ original: WorkplaceLocalProject, now: Date = Date()) throws -> Self {
        let position = try matching(original, trashed: true)
        var next = self
        next.projects[position].trashedAt = nil
        next.projects[position].updatedAt = now
        guard next.valid else { throw WorkplaceLocalProjectError.invalid }
        return next
    }

    private func matching(_ original: WorkplaceLocalProject, trashed: Bool) throws -> Int {
        guard valid else { throw WorkplaceLocalProjectError.invalid }
        guard let position = projects.firstIndex(where: { $0.id == original.id }),
              projects[position] == original, original.isTrashed == trashed else {
            throw WorkplaceLocalProjectError.conflict
        }
        return position
    }
}

extension Notification.Name {
    static let workplaceLocalProjectsDidChange = Notification.Name("CineGeniusLocalProjectsDidChange")
}

// Candidates are already source-validated by the caller. Routing only reads
// the explicit confirmation; it never pins a project or edits a selection.
struct WorkplaceSmallTodayCandidate:Sendable {
    var projectID:UUID
    var dateISO:String?
    var timeZoneID:String?
    var confirmedAt:Date
}
enum WorkplaceSmallTodayPolicy {
    static func choose(index:WorkplaceLocalProjectIndex,candidates:[WorkplaceSmallTodayCandidate],now:Date=Date())->WorkplaceLocalProject? {
        guard index.valid,index.revision>=0,index.projects.count<=200,
              Set(index.projects.map(\.id)).count==index.projects.count,index.projects.allSatisfy(\.valid) else{return nil}
        let projects=Dictionary(uniqueKeysWithValues:index.activeProjects.map{($0.id,$0)})
        if let pinned=index.currentProjectID,let project=projects[pinned] {return project}
        let parser=DateFormatter();parser.locale=Locale(identifier:"en_US_POSIX");parser.calendar=Calendar(identifier:.gregorian)
        parser.timeZone=TimeZone(secondsFromGMT:0);parser.dateFormat="yyyy-MM-dd";parser.isLenient=false
        let today=DateFormatter();today.locale=Locale(identifier:"en_US_POSIX");today.calendar=Calendar(identifier:.gregorian);today.dateFormat="yyyy-MM-dd"
        var ranked:[(candidate:WorkplaceSmallTodayCandidate,isToday:Bool)]=[]
        if now.timeIntervalSince1970.isFinite {
            for candidate in candidates {
                guard projects[candidate.projectID] != nil,candidate.confirmedAt.timeIntervalSince1970.isFinite,candidate.confirmedAt<=now else{continue}
                if let date=candidate.dateISO {
                    guard date.range(of:"^[0-9]{4}-[0-9]{2}-[0-9]{2}$",options:.regularExpression) != nil,
                          let parsed=parser.date(from:date),parser.string(from:parsed)==date else{continue}
                }
                let zone=candidate.timeZoneID.flatMap(TimeZone.init(identifier:))
                if candidate.timeZoneID != nil,zone == nil {continue}
                var matches=false
                if let zone,let date=candidate.dateISO {today.timeZone=zone;matches=today.string(from:now)==date}
                ranked.append((candidate,matches))
            }
        }
        let first=ranked.sorted {a,b in
            if a.isToday != b.isToday {return a.isToday}
            if a.candidate.confirmedAt != b.candidate.confirmedAt {return a.candidate.confirmedAt>b.candidate.confirmedAt}
            return a.candidate.projectID.uuidString<b.candidate.projectID.uuidString
        }.first
        if let first {return projects[first.candidate.projectID]}
        return index.activeProjects.count==1 ? index.activeProjects.first:nil
    }
}

enum WorkplaceLocalProjectError: Error, Equatable {
    case invalid, conflict, saveFailed
    var titleKey: String {
        switch self {
        case .invalid: return "wpLocalProjectInvalid"
        case .conflict: return "wpLocalProjectConflict"
        case .saveFailed: return "wpLocalProjectSaveFailed"
        }
    }
}

// The registry contains local project metadata only. Online membership and
// administrator permissions are separate, unimplemented server features.
actor WorkplaceLocalProjectArchive {
    static let shared = WorkplaceLocalProjectArchive()
    private let root: URL
    private let context: WorkplaceWorkspaceContext?
    private let backsUpProjectMetadata: Bool
    private var file: URL { root.appendingPathComponent("projects-v1.json") }
    private let fm = FileManager.default
    init(root: URL? = nil, context: WorkplaceWorkspaceContext? = nil) {
        let selected = root ?? context?.registryRoot ?? Self.defaultRoot
        self.root = selected.resolvingSymlinksInPath().standardizedFileURL
        self.context = context
        // Decide before resolving links: an unsafe production path must fail,
        // rather than silently becoming a custom-root archive.
        backsUpProjectMetadata = context.map { !$0.isDesignPreview && selected.isFileURL && selected.standardizedFileURL.path == $0.registryRoot.path } ?? false
    }
    private func scoped(_ index: WorkplaceLocalProjectIndex) -> WorkplaceLocalProjectIndex {
        var index = index
        for i in index.projects.indices { index.projects[i].workspaceContext = context }
        return index
    }
    static var defaultRoot: URL {
        FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
            .appendingPathComponent("CineGeniusDesignPreview/LocalProjects",isDirectory:true)
    }
    static func projectRoot(_ id: UUID, root: URL? = nil) -> URL {
        (root ?? defaultRoot).appendingPathComponent("data",isDirectory:true)
            .appendingPathComponent(id.uuidString,isDirectory:true)
    }
    func load() throws -> WorkplaceLocalProjectIndex {
        try prepareRoot()
        let value = try read()
        try prepareMetadataBackup()
        return value
    }
    func save(_ value: WorkplaceLocalProjectIndex, replacing revision: Int) throws -> WorkplaceLocalProjectIndex {
        return try LocalWorkDeletionFence.withRegistryAccess(root) {
        for project in value.projects {try LocalWorkDeletionFence.assertReferenceActive(registry:root,projectID:project.id)}
        guard value.valid, revision >= 0, revision < Int.max, value.revision == revision else { throw WorkplaceLocalProjectError.invalid }
        try prepareRoot()
        let lockURL = root.appendingPathComponent("registry.lock")
        let descriptor = Darwin.open(lockURL.path,O_CREAT | O_RDWR | O_NOFOLLOW,S_IRUSR | S_IWUSR)
        guard descriptor >= 0 else { throw WorkplaceLocalProjectError.saveFailed }
        defer { Darwin.close(descriptor) }
        try protect(lockURL)
        guard flock(descriptor,LOCK_EX) == 0 else { throw WorkplaceLocalProjectError.saveFailed }
        defer { flock(descriptor,LOCK_UN) }
        let previous = try read()
        guard previous.revision == revision else { throw WorkplaceLocalProjectError.conflict }
        guard previous.version != 2 || (value.version == 2 && value.requiredFeatures == previous.requiredFeatures) else{throw WorkplaceLocalProjectError.invalid}
        // Keep registered identity; no operation here traverses project data.
        let incoming = Dictionary(uniqueKeysWithValues:value.projects.map { ($0.id,$0) })
        guard previous.projects.allSatisfy({ incoming[$0.id]?.createdAt == $0.createdAt }) else {
            throw WorkplaceLocalProjectError.invalid
        }
        var next = value; next.revision += 1
        let data = try JSONEncoder().encode(next)
        guard data.count <= 1024 * 1024 else { throw WorkplaceLocalProjectError.invalid }
        do {
            try context?.authorization.check()
            #if os(iOS)
            try data.write(to:file,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication])
            #else
            try data.write(to:file,options:.atomic)
            #endif
            try protect(file)
            try prepareMetadataBackup()
            NotificationCenter.default.post(name:.workplaceLocalProjectsDidChange,object:nil)
            return scoped(next)
        } catch is CancellationError { throw CancellationError() } catch { throw WorkplaceLocalProjectError.saveFailed }
    
        }
    }
    private func read() throws -> WorkplaceLocalProjectIndex {
        guard fm.fileExists(atPath:file.path) else { return .init() }
        let attributes = try file.resourceValues(forKeys:[.isSymbolicLinkKey,.isRegularFileKey,.fileSizeKey])
        guard attributes.isSymbolicLink != true, attributes.isRegularFile == true,
              let bytes = attributes.fileSize, bytes > 0, bytes <= 1024 * 1024 else { throw WorkplaceLocalProjectError.invalid }
        let value = try JSONDecoder().decode(WorkplaceLocalProjectIndex.self,from:Data(contentsOf:file))
        guard value.valid else { throw WorkplaceLocalProjectError.invalid }
        return scoped(value)
    }
    private func prepareRoot() throws {
        try context?.authorization.check()
        if backsUpProjectMetadata { try validateMetadataParents() }
        try fm.createDirectory(at:root,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        let attributes = try root.resourceValues(forKeys:[.isSymbolicLinkKey,.isDirectoryKey])
        guard attributes.isSymbolicLink != true, attributes.isDirectory == true else { throw WorkplaceLocalProjectError.saveFailed }
        try protect(root)
        if backsUpProjectMetadata { try validateMetadataChildren() }
    }
    /// Only the validated registry can accompany the separately stored Continuity
    /// originals in a backup. Legacy project payloads remain excluded as a whole.
    private func prepareMetadataBackup() throws {
        guard backsUpProjectMetadata else { return }
        do {
            try context?.authorization.check()
            try validateMetadataParents()
            try validateMetadataChildren()
            guard fm.fileExists(atPath:file.path) else { return }
            _ = try read()
            let data = root.appendingPathComponent("data",isDirectory:true)
            if !fm.fileExists(atPath:data.path) { try fm.createDirectory(at:data,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700]) }
            try validateMetadataChildren()
            try protect(data)
            let lock = root.appendingPathComponent("registry.lock")
            if fm.fileExists(atPath:lock.path) { try protect(lock) }
            try context?.authorization.check()
            try protect(file,excludedFromBackup:false)
            try context?.authorization.check()
            try protect(root,excludedFromBackup:false)
            try context?.authorization.check()
        } catch {
            // A partial migration must never expose an unchecked child subtree.
            try? protect(root)
            throw error
        }
    }
    private func validateMetadataParents() throws {
        guard let context, root.path == context.registryRoot.path else { throw WorkplaceLocalProjectError.saveFailed }
        for url in [context.applicationSupport,context.accountRoot.deletingLastPathComponent(),context.accountRoot,root] {
            guard url.isFileURL,url.path == url.standardizedFileURL.path,url.path == url.resolvingSymlinksInPath().path else { throw WorkplaceLocalProjectError.saveFailed }
            var info = stat()
            if Darwin.lstat(url.path,&info) != 0 {
                guard errno == ENOENT else { throw WorkplaceLocalProjectError.saveFailed }
                continue
            }
            guard (info.st_mode & S_IFMT) == S_IFDIR else { throw WorkplaceLocalProjectError.saveFailed }
            if url != root,try url.resourceValues(forKeys:[.isExcludedFromBackupKey]).isExcludedFromBackup == true { throw WorkplaceLocalProjectError.saveFailed }
        }
    }
    private func validateMetadataChildren() throws {
        for url in try fm.contentsOfDirectory(at:root,includingPropertiesForKeys:nil) {
            let name = url.lastPathComponent
            guard ["projects-v1.json","registry.lock","data",".permanent-deletion.lock",".permanent-deletions"].contains(name) else { throw WorkplaceLocalProjectError.saveFailed }
            var info = stat()
            guard Darwin.lstat(url.path,&info) == 0 else { throw WorkplaceLocalProjectError.saveFailed }
            if name == "data" || name == ".permanent-deletions" {
                guard (info.st_mode & S_IFMT) == S_IFDIR else { throw WorkplaceLocalProjectError.saveFailed }
                if name == ".permanent-deletions"{
                    let children=try fm.contentsOfDirectory(at:url,includingPropertiesForKeys:nil)
                    guard children.count<=10_000 else{throw WorkplaceLocalProjectError.saveFailed}
                    for child in children{
                        let part=child.lastPathComponent
                        let pattern="^(project-[A-F0-9-]{36}|document-[A-F0-9-]{36}-[A-F0-9-]{36}|scope-plan-[A-F0-9-]{36})\\.json$"
                        var state=stat()
                        guard part.range(of:pattern,options:.regularExpression) != nil,Darwin.lstat(child.path,&state)==0,(state.st_mode&S_IFMT)==S_IFREG,state.st_nlink==1,state.st_uid==getuid(),state.st_size>0,state.st_size<=16*1024*1024 else{throw WorkplaceLocalProjectError.saveFailed}
                    }
                }
            } else {
                guard (info.st_mode & S_IFMT) == S_IFREG,info.st_nlink == 1 else { throw WorkplaceLocalProjectError.saveFailed }
            }
        }
    }
    private func protect(_ url: URL, excludedFromBackup: Bool = true) throws {
        var values = URLResourceValues(); values.isExcludedFromBackup = excludedFromBackup
        var protected = url; try protected.setResourceValues(values)
        let directory = try url.resourceValues(forKeys:[.isDirectoryKey]).isDirectory == true
        try fm.setAttributes([.posixPermissions:directory ? 0o700 : 0o600],ofItemAtPath:url.path)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:context?.isDesignPreview == false ? FileProtectionType.complete:FileProtectionType.completeUntilFirstUserAuthentication],ofItemAtPath:url.path)
        #endif
    }
}
#endif

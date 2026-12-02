import Foundation
import SwiftUI
import UIKit
import CryptoKit
import Darwin

/// Synthetic identity data enters the WHOLE ACTUAL Context through its public
/// access/recovery closures. No authorization, fence or account rule is replaced.
@MainActor final class SixScreenSyntheticLifetime {
    let accountID = "user_DispoCompactR1Synthetic"
    var current = true
    var visible = true
    func verifiedAccount() throws -> WorkplaceAccount {
        guard current, visible, UIApplication.shared.applicationState == .active else { throw CancellationError() }
        let data = Data(("{\"accountID\":\"" + accountID + "\",\"locations\":[],\"limited\":false}").utf8)
        let account = try JSONDecoder().decode(WorkplaceAccount.self, from: data)
        try account.validate(); return account
    }
}

@MainActor final class SixScreenSyntheticFixture: ObservableObject {
    @Published private(set) var context: WorkplaceWorkspaceContext?
    @Published private(set) var ready = false
    @Published private(set) var project:WorkplaceLocalProject?
    @Published private(set) var error: String?
    private let lifetime = SixScreenSyntheticLifetime()
    private var preparing = false
    private var supportRoot: URL?
    private static let markerKind = "SYNTHETIC_DISPO_COMPACT_R1_ONLY"
    /// The preparer binds this to its OWN external RuntimeFixtures directory.
    /// No fallback may silently place this fixture in a real application's data.
    private func makeSupportRoot() throws -> URL {
        guard let path = Bundle.main.object(forInfoDictionaryKey: "CGDispoSyntheticFixtureParent") as? String,
              !path.isEmpty else { throw PlanError.invalidArchive }
        let parent = URL(fileURLWithPath: path, isDirectory: true)
        guard parent.lastPathComponent == "RuntimeFixtures",
              parent.deletingLastPathComponent().lastPathComponent.hasPrefix("20261202-dispo-compact-ui-r1"),
              parent.path == parent.standardizedFileURL.path else { throw PlanError.invalidArchive }
        try FileManager.default.createDirectory(at: parent, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let canonicalParent = parent.resolvingSymlinksInPath().standardizedFileURL
        guard canonicalParent.path == parent.path else { throw PlanError.invalidArchive }
        let root = canonicalParent.appendingPathComponent("CineGeniusDispoCompactR1Fixtures", isDirectory: true).appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        let marker = ["kind": Self.markerKind, "accountID": lifetime.accountID]
        try JSONEncoder().encode(marker).write(to: root.appendingPathComponent("SYNTHETIC-OWNER.json"), options: .withoutOverwriting)
        let bound = URL(fileURLWithPath: root.resolvingSymlinksInPath().standardizedFileURL.path, isDirectory: true)
        guard bound.path == root.path else { throw PlanError.invalidArchive }
        try requireOwnRoot(bound)
        // Materialize our complete synthetic account namespace BEFORE the real
        // Context/archive captures immutable URLs. No product URL rule changes.
        let accountHash = SHA256.hash(data: Data(lifetime.accountID.utf8)).map { String(format: "%02x", $0) }.joined()
        let accountParent = bound.appendingPathComponent("CineGeniusAccountWorkspace", isDirectory: true)
        let accountRoot = accountParent.appendingPathComponent(accountHash, isDirectory: true)
        let registry = accountRoot.appendingPathComponent("LocalProjects", isDirectory: true)
        for directory in [accountParent, accountRoot, registry] {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
            try requireOwnedDirectory(directory)
            guard directory.path == directory.resolvingSymlinksInPath().standardizedFileURL.path else { throw PlanError.invalidArchive }
        }
        return bound
    }
    private func requireOwnedDirectory(_ url: URL) throws {
        var info = stat()
        guard lstat(url.path, &info) == 0, (info.st_mode & S_IFMT) == S_IFDIR,
              info.st_uid == getuid(), (info.st_mode & 0o077) == 0 else { throw PlanError.invalidArchive }
    }
    private func requireOwnRoot(_ root: URL) throws {
        guard root.deletingLastPathComponent().lastPathComponent == "CineGeniusDispoCompactR1Fixtures",
              UUID(uuidString: root.lastPathComponent) != nil else { throw PlanError.invalidArchive }
        try requireOwnedDirectory(root)
        let marker = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: root.appendingPathComponent("SYNTHETIC-OWNER.json")))
        guard marker == ["kind": Self.markerKind, "accountID": lifetime.accountID] else { throw PlanError.invalidArchive }
    }
    private func recordFailure(_ failure: Error, phase: String, root: URL?, context: WorkplaceWorkspaceContext?) -> String {
        let typed: String
        if let fence = failure as? LocalWorkDeletionFence.Failure {
            switch fence { case .deleted: typed = "fence.deleted"; case .busy: typed = "fence.busy"; case .unsafePath: typed = "fence.unsafePath" }
        } else { let value = failure as NSError; typed = value.domain + "#" + String(value.code) }
        if let root, (try? requireOwnRoot(root)) != nil {
            var record: [String: Any] = ["kind": Self.markerKind, "accountID": lifetime.accountID, "phase": phase, "failure": typed, "productGuardsUnmodified": true, "runtimeRoot": root.path]
            if let registry = context?.registryRoot {
                var info = stat(); let exists = lstat(registry.path, &info) == 0
                record["registry"] = ["path": registry.path, "standardized": registry.standardizedFileURL.path, "resolved": registry.resolvingSymlinksInPath().standardizedFileURL.path, "exists": exists, "uid": exists ? Int(info.st_uid) : -1, "mode": exists ? Int(info.st_mode) : -1, "processUID": Int(getuid())]
            }
            // Failure evidence stays inside the marker-bound synthetic root.
            try? JSONSerialization.data(withJSONObject: record, options: [.prettyPrinted, .sortedKeys]).write(to: root.appendingPathComponent("fixture-failure.safe.json"), options: .atomic)
        }
        return phase + " · " + typed
    }
    private static let projectID=UUID(uuidString:"D1500000-2026-4000-8000-000000000001")!
    func noteCovered() { lifetime.visible = false;WorkplaceSmallDispoActivity.shared.suspend(owner:ObjectIdentifier(self)) }
    func noteVisible() {
        lifetime.visible = true
        context?.presentationDidBecomeVisible()
        if ready,let context{WorkplaceSmallDispoActivity.shared.attach(owner:ObjectIdentifier(self),accountID:context.accountID,ready:true)}
        if !ready { prepare() }
    }
    func prepare() {
        guard !preparing, !ready, UIApplication.shared.applicationState == .active else { return }
        preparing = true
        Task {
            defer { preparing = false }
            var phase = "synthetic-root"
            do {
                let context: WorkplaceWorkspaceContext
                if let existing = self.context { context = existing }
                else {
                    let root = try makeSupportRoot()
                    let life = lifetime
                    context = WorkplaceWorkspaceContext(accountID: life.accountID, isDesignPreview: false, applicationSupport: root,
                        access: { try life.verifiedAccount() }, isCurrent: { life.current },
                        renewPresentation: { try life.verifiedAccount() }, presentationVisible: { life.current && life.visible && UIApplication.shared.applicationState == .active })
                    self.context = context; supportRoot = root
                }
                phase = "context-authorize"
                _ = try await context.authorize()
                guard let root = supportRoot, root.lastPathComponent != "", root.deletingLastPathComponent().lastPathComponent == "CineGeniusDispoCompactR1Fixtures", context.applicationSupport == root else { throw CancellationError() }
                try requireOwnRoot(root)
                let archive = context.projectsArchive
                phase = "registry-load"
                let loaded = try await archive.load()
                guard loaded.projects.isEmpty else { throw WorkplaceContinuityError.conflict }
                let date = Date(timeIntervalSince1970: 1_795_000_000)
                let project=WorkplaceLocalProject(id:Self.projectID,name:"Dispo Local · SYNTHETIC",company:"Isolated local test originals",startsAt:nil,endsAt:nil,createdAt:date,updatedAt:date,trashedAt:nil)
                var registry=loaded;registry.projects=[project];registry.currentProjectID=project.id
                phase="registry-save"
                let saved=try await archive.save(registry,replacing:loaded.revision)
                guard saved.projects.contains(where:{$0.id == project.id}) else{throw WorkplaceContinuityError.saveFailed}
                var scoped=project;scoped.workspaceContext=context
                guard scoped.workspaceContext === context,scoped.storageRoot == context.projectRoot(project.id),context.registryRoot.path.hasPrefix(root.path+"/") else{throw PlanError.invalidArchive}
                try DispoHarnessRuntime.install(root)
                phase="actual-original-import"
                let controller=WorkplaceSmallDispoController(project:scoped)
                let inputs:[(String,String)]=[
                    ("SYNTHETIC-Local-People.txt","Datum: 01.12.2026\nDrehbeginn: 08:30\nName|Funktion|Gewerk|AB|AE\nAnna Beispiel|Operator|Kamera|07:00|18:00\nBen Beispiel|Tonmeister|Ton|07:30|18:30"),
                    ("SYNTHETIC-Manual-Name-Date.txt","Drehbeginn: 08:15\nAdresse: Beispielstraße 2"),
                    ("SYNTHETIC-Explicit-Unit.txt","Unit: B\nShooting start: 08:00\nName|Unit|AB\nAnna Beispiel|A|07:00\nBen Beispiel|B|07:30")]
                let inputRoot=root.appendingPathComponent("OwnedImportInputs",isDirectory:true)
                try PrivatePlanFiles.directory(inputRoot)
                var imported:[String]=[]
                for (name,text) in inputs {
                    let url=inputRoot.appendingPathComponent(name)
                    try PrivatePlanFiles.write(Data(text.utf8),to:url)
                    guard let draft=await controller.importFile(url) else{throw WorkplacePersonalDispoError.invalidSource}
                    imported.append(draft.id.uuidString)
                }
                // Historical synthetic data is decoded by the retained actual
                // closed decoder, and explicitly saved with origin:nil. This
                // does not pre-run or fabricate the new local parser result.
                phase="legacy-synthetic-sidecar"
                guard let txt=Bundle.main.url(forResource:"small-dispo-example",withExtension:"txt",subdirectory:"public/native-room-scanner"),let json=Bundle.main.url(forResource:"small-dispo-example",withExtension:"json",subdirectory:"public/native-room-scanner") else{throw WorkplacePersonalDispoError.invalidSource}
                let oldURL=inputRoot.appendingPathComponent("SYNTHETIC-Historical-AI.txt")
                try PrivatePlanFiles.write(Data(contentsOf:txt),to:oldURL)
                guard let legacy=await controller.importFile(oldURL) else{throw WorkplacePersonalDispoError.invalidSource}
                guard var object=try JSONSerialization.jsonObject(with:Data(contentsOf:json)) as? [String:Any] else{throw WorkplacePersonalDispoError.invalidAnalysis}
                object["documentID"]=legacy.id.uuidString;object["sourceSHA256"]=legacy.document.sha256
                let bytes=try JSONSerialization.data(withJSONObject:object,options:[.sortedKeys])
                let analysis=try WorkplacePersonalDispoClient.decodeValidated(bytes,for:legacy.document)
                let sidecar=controller.archive
                let after=try await WorkplaceStorageOperation.run(context:context){
                    try await scoped.authorizeStorage()
                    let state=try await sidecar.load()
                    _ = try await sidecar.saveAnalysis(analysis,document:legacy.document,sourceRevision:legacy.revision,expectedRevision:state?.revision,origin:nil)
                    return try await sidecar.load()
                }
                guard after?.selection == nil,after?.allAnalyses.count == 1,after?.allAnalyses.first?.origin == nil else{throw WorkplacePersonalDispoError.invalidSelection}
                try context.check()
                WorkplaceSmallDispoActivity.shared.attach(owner:ObjectIdentifier(self),accountID:context.accountID,ready:true)
                self.project=scoped
                let evidence:[String:Any]=["status":"SYNTHETIC_DISPO_LOCAL_R3_FIXTURE_READY_NOT_UI_PROOF","accountID":context.accountID,"supportRoot":root.path,"registryRoot":context.registryRoot.path,"projectID":project.id.uuidString,"importedUnanalysedDocumentIDs":imported,"historicalSyntheticDocumentID":legacy.id.uuidString,"selection":NSNull(),"localParserExecutedDuringSeed":false,"actualImportStore":true,"actualContext":true,"onlineSession":false,"providerCalls":0]
                try JSONSerialization.data(withJSONObject:evidence,options:[.prettyPrinted,.sortedKeys]).write(to:root.appendingPathComponent("fixture.safe.json"),options:.withoutOverwriting)
                error=nil;ready=true
            }catch{
                self.error=recordFailure(error,phase:phase,root:supportRoot,context:context)
                self.context=nil;supportRoot=nil
            }
        }
    }
    @Published private(set) var diagnostic=""
    func advanceRevision()async {
        do{
            guard ready,let project,let root=supportRoot,let context else{throw PlanError.invalidArchive}
            try DispoHarnessRuntime.check(root)
            try await WorkplaceStorageOperation.run(context:context){
                try await project.authorizeStorage()
                let archive=WorkplacePersonalDispoStore(root:project.storageRoot.appendingPathComponent("PersonalDispo",isDirectory:true),projectID:project.id,authorization:context.authorization)
                let old=try await archive.load()
                let next=try await archive.saveAnalysisPreference(.init(scope:old?.analysisPreference?.scope,confirmedAt:Date()),expectedRevision:old?.revision)
                let value:[String:Any]=["kind":"SYNTHETIC_CAS_ADVANCE_ONLY","beforeRevision":old?.revision ?? -1,"afterRevision":next.revision,"projectID":project.id.uuidString]
                try JSONSerialization.data(withJSONObject:value,options:[.prettyPrinted,.sortedKeys]).write(to:root.appendingPathComponent("cas-advance.safe.json"),options:.atomic)
                diagnostic="Own archive revision advanced to "+String(next.revision)+"; confirm the already-open review to observe its real stale-CAS result."
            }
        }catch{diagnostic="Synthetic revision probe failed (no success assumed)"}
    }
    func writeSnapshot()async {
        do{
            guard ready,let project,let root=supportRoot,let context else{throw PlanError.invalidArchive};try DispoHarnessRuntime.check(root)
            let fresh=WorkplaceSmallDispoController(project:project);await fresh.reload()
            try context.check()
            let records=fresh.saved?.allAnalyses ?? []
            var value:[String:Any]=["kind":"SYNTHETIC_ACTUAL_FRESH_CONTROLLER_SNAPSHOT","projectID":project.id.uuidString,"archiveRevision":fresh.saved?.revision ?? -1,"draftCount":fresh.drafts.count,"analysisCount":records.count,"localRecordCount":records.filter{$0.origin == .localRulesV1}.count,"historicalRecordCount":records.filter{$0.origin == nil}.count,"hasSelection":fresh.saved?.selection != nil,"hasProjection":fresh.projection != nil,"boundaryInvocations":DispoHarnessTransportTrap.shared.snapshot(),"realProviderCalls":0,"UIObservedByThisSnapshot":false]
            if let projection=fresh.projection{value["projection"]=["sourceDocumentID":projection.sourceDocumentID.uuidString,"fingerprint":projection.analysisFingerprint,"localReviewConfirmed":projection.localReviewConfirmed,"manualTimeCount":projection.localManualTimeIDs.count,"personName":projection.person?.name ?? "","timeCount":projection.personalTimes.count+projection.generalTimes.count,"placeCount":projection.places.count,"contactCount":projection.contacts.count,"noteCount":projection.notes.count]}
            try JSONSerialization.data(withJSONObject:value,options:[.prettyPrinted,.sortedKeys]).write(to:root.appendingPathComponent("actual-controller-snapshot.safe.json"),options:.atomic)
            diagnostic="Fresh actual controller snapshot written inside own marked root."
        }catch{diagnostic="Synthetic snapshot failed (no success assumed)"}
    }
}

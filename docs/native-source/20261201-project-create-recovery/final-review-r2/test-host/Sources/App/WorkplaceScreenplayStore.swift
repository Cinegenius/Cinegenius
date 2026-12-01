#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import PDFKit
import CryptoKit
import Darwin
@_silgen_name("flock") private func workplaceDocumentManagementFlock(_ descriptor:Int32,_ operation:Int32)->Int32

// User-facing metadata is a separate, project-local overlay. Neither renaming
// nor moving to the reversible trash changes the immutable imported source.
struct WorkplaceScreenplayDocumentManagement:Codable,Equatable,Sendable {
    var sourceSHA256:String
    var revision:Int
    var title:String?
    var trashedAt:Date?
    var updatedAt:Date
}

struct WorkplaceScreenplayReanalysisOrigin: Codable, Equatable, Sendable {
    let documentID: UUID
    let revision: Int
    let sourceSHA256: String
}
struct WorkplaceScreenplayDraft: Codable, Equatable, Identifiable, Sendable {
    var document: WorkplaceScreenplayDocument
    var analysis: WorkplaceScreenplayAnalysis?
    var semanticAnalysis: Bool
    var revision: Int
    var updatedAt: Date
    var originalFilename: String
    var versionLabel: String
    var workspace: WorkplaceScreenplayWorkspace? = nil
    var documentType: WorkplaceAnalysisDocumentType? = nil
    var reanalysisOrigin: WorkplaceScreenplayReanalysisOrigin? = nil
    var management:WorkplaceScreenplayDocumentManagement? = nil
    var effectiveDocumentType: WorkplaceAnalysisDocumentType { documentType ?? .screenplay }
    var id: UUID { document.id }
    var displayTitle:String { management?.title ?? workspace?.title ?? document.title }
    var isTrashed:Bool {management?.trashedAt != nil}
    var managementRevision:Int {management?.revision ?? 0}
    var displayVersion:String { workspace?.productionTemplate?.formValues["version"] ?? workspace?.versionLabel ?? versionLabel }
}
enum WorkplaceScreenplayStoreError: Error, Equatable, Sendable {
    case importFailed, tooLarge, encrypted, noText, saveFailed, invalidAnalysis, conflict, notFound, cancelled
    var titleKey: String {
        switch self {
        case .importFailed: return "wpScriptImportFailed"
        case .tooLarge: return "wpScriptTooLarge"
        case .encrypted: return "wpScriptEncrypted"
        case .noText: return "wpScriptNoText"
        case .invalidAnalysis: return "wpScriptInvalidAnalysis"
        case .saveFailed,.conflict,.notFound,.cancelled: return "wpScriptSaveFailed"
        }
    }
}

actor WorkplaceScreenplayStore {
    private struct ManagementEnvelope:Codable {var version=1;var records:[String:WorkplaceScreenplayDocumentManagement]}
    private final class ManagementLease {
        private var fd:Int32
        init(_ descriptor:Int32){fd=descriptor}
        func close(){if fd>=0{_ = workplaceDocumentManagementFlock(fd,LOCK_UN);Darwin.close(fd);fd = -1}}
        deinit{close()}
    }
    static let shared = WorkplaceScreenplayStore()
    static let maximumBytes = 20 * 1024 * 1024
    static let maximumPages = 400
    private let root: URL
    private let fm = FileManager.default
    private let authorization: WorkplaceStorageAuthorization?
    init(root:URL? = nil, authorization:WorkplaceStorageAuthorization? = nil) {
        self.authorization = authorization
        self.root = root ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
            .appendingPathComponent("CineGeniusDesignPreview/ScreenplayAnalysis",isDirectory:true)
    }
    func loadDrafts(includeTrashed:Bool=false) throws -> [WorkplaceScreenplayDraft] {
        return try LocalWorkDeletionFence.withAccess(at:root) {

        if WorkplaceScopedStoreAccess.isUnownedLegacyProject(at:root),!fm.fileExists(atPath:root.path){return []}
        try prepareRoot()
        let paths = try fm.contentsOfDirectory(at:root,includingPropertiesForKeys:[.isDirectoryKey,.isSymbolicLinkKey],options:[])
        var drafts:[WorkplaceScreenplayDraft] = []
        for path in paths {
            guard let id = UUID(uuidString:path.lastPathComponent) else { continue }
            let draft=try readDraft(id)
            if includeTrashed || !draft.isTrashed{drafts.append(draft)}
        }
        return drafts.sorted { $0.updatedAt > $1.updatedAt }
    
        }
    }
    func renameCallSheet(id:UUID,title:String,expectedManagementRevision:Int,now:Date=Date()) throws -> WorkplaceScreenplayDraft {
        let value=title.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !value.isEmpty,value.count<=160,!value.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}) else{throw WorkplaceScreenplayStoreError.invalidAnalysis}
        return try manageCallSheet(id:id,expectedRevision:expectedManagementRevision,now:now){$0.title=value}
    }
    func trashCallSheet(id:UUID,expectedManagementRevision:Int,now:Date=Date()) throws -> WorkplaceScreenplayDraft {
        try manageCallSheet(id:id,expectedRevision:expectedManagementRevision,now:now){if $0.trashedAt == nil{$0.trashedAt=now}}
    }
    func restoreCallSheet(id:UUID,expectedManagementRevision:Int,now:Date=Date()) throws -> WorkplaceScreenplayDraft {
        try manageCallSheet(id:id,expectedRevision:expectedManagementRevision,now:now){$0.trashedAt=nil}
    }
    // Only the short local commit holds this lease, never the provider call.
    // Contending actors fail rather than blocking an executor across an await.
    func withActiveCallSheet<T:Sendable>(id:UUID,expectedRevision:Int,expectedManagementRevision:Int,operation:@Sendable () async throws -> T) async throws -> T {
        let lease=try managementLease();defer{lease.close()}
        let current=try readDraft(id)
        guard current.effectiveDocumentType == .callSheet,current.workspace?.productionTemplate == nil,!current.isTrashed,
              current.revision == expectedRevision,current.managementRevision == expectedManagementRevision else{throw WorkplaceScreenplayStoreError.conflict}
        _ = try readOriginal(id:id)
        return try await operation()
    }
    private func manageCallSheet(id:UUID,expectedRevision:Int,now:Date,change:(inout WorkplaceScreenplayDocumentManagement)->Void) throws -> WorkplaceScreenplayDraft {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        let lease=try managementLease();defer{lease.close()}
        let draft=try readDraft(id)
        guard draft.effectiveDocumentType == .callSheet,draft.workspace?.productionTemplate == nil,
              draft.managementRevision == expectedRevision,expectedRevision<Int.max,now.timeIntervalSince1970.isFinite else{throw WorkplaceScreenplayStoreError.conflict}
        _ = try readOriginal(id:id)
        var records=try readManagement(),value=draft.management ?? .init(sourceSHA256:draft.document.sha256,revision:0,title:nil,trashedAt:nil,updatedAt:now)
        let before=value;change(&value)
        if before.title == value.title,before.trashedAt == value.trashedAt{return draft}
        value.revision += 1;value.updatedAt=now;records[id.uuidString]=value
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.withoutEscapingSlashes]
        let bytes=try encoder.encode(ManagementEnvelope(records:records));guard bytes.count<=256*1024 else{throw WorkplaceScreenplayStoreError.tooLarge}
        try writeProtected(bytes,to:root.appendingPathComponent("document-management-v1.json"))
        var updated=draft;updated.management=value;return updated
    
        }
    }
    private func readManagement() throws -> [String:WorkplaceScreenplayDocumentManagement] {
        let path=root.appendingPathComponent("document-management-v1.json")
        guard fm.fileExists(atPath:path.path) else{return [:]};try safeExisting(path,directory:false)
        guard let size=try path.resourceValues(forKeys:[.fileSizeKey]).fileSize,(1...256*1024).contains(size) else{throw WorkplaceScreenplayStoreError.saveFailed}
        let envelope=try JSONDecoder().decode(ManagementEnvelope.self,from:Data(contentsOf:path))
        guard envelope.version==1,envelope.records.count<=40 else{throw WorkplaceScreenplayStoreError.saveFailed}
        for (id,value) in envelope.records {
            guard UUID(uuidString:id)?.uuidString == id,value.revision>0,value.sourceSHA256.count==64,
                  value.sourceSHA256.allSatisfy({$0.isHexDigit && !$0.isUppercase}),value.updatedAt.timeIntervalSince1970.isFinite,
                  value.trashedAt?.timeIntervalSince1970.isFinite != false else{throw WorkplaceScreenplayStoreError.saveFailed}
            if let title=value.title{guard !title.isEmpty,title.count<=160,title == title.trimmingCharacters(in:.whitespacesAndNewlines),!title.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}) else{throw WorkplaceScreenplayStoreError.saveFailed}}
        }
        return envelope.records
    }
    private func managementLease() throws -> ManagementLease {
        try Task.checkCancellation();try prepareRoot()
        let path=root.appendingPathComponent("document-management.lock"),fd=Darwin.open(path.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd>=0 else{throw WorkplaceScreenplayStoreError.saveFailed}
        var info=stat()
        guard Darwin.fstat(fd,&info)==0,(info.st_mode & S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid() else{Darwin.close(fd);throw WorkplaceScreenplayStoreError.saveFailed}
        guard workplaceDocumentManagementFlock(fd,LOCK_EX|LOCK_NB)==0 else{Darwin.close(fd);throw WorkplaceScreenplayStoreError.conflict}
        return ManagementLease(fd)
    }
    func prepareImport(from url:URL,title:String? = nil,versionLabel:String = "",documentType:WorkplaceAnalysisDocumentType = .screenplay) async throws -> WorkplaceScreenplayDraft {
        try authorization?.check()
        let authorizationGeneration = authorization?.generation()
        let task = Task.detached(priority:.userInitiated) { () throws -> (Data,String,Bool) in
            let scoped = url.startAccessingSecurityScopedResource();defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            try Task.checkCancellation()
            guard url.isFileURL else { throw WorkplaceScreenplayStoreError.importFailed }
            let attributes = try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard attributes.isRegularFile == true, attributes.isSymbolicLink != true else { throw WorkplaceScreenplayStoreError.importFailed }
            guard let size = attributes.fileSize,size > 0,size <= Self.maximumBytes else { throw WorkplaceScreenplayStoreError.tooLarge }
            let ext = url.pathExtension.lowercased()
            guard ext == "pdf" || ext == "txt" || ext == "csv" else { throw WorkplaceScreenplayStoreError.importFailed }
            let bytes = try Data(contentsOf:url)
            guard !bytes.isEmpty,bytes.count <= Self.maximumBytes else { throw WorkplaceScreenplayStoreError.tooLarge }
            try Task.checkCancellation()
            return (bytes,Self.safeFilename(url.lastPathComponent),ext == "pdf")
        }
        do {
            let (bytes,filename,isPDF) = try await withTaskCancellationHandler(operation:{try await task.value},onCancel:{task.cancel()})
            try authorization?.check(authorizationGeneration)
            try Task.checkCancellation()
            // Only reuse a PDF previously parsed successfully by this store.
            // The original must still match its hash; title/type/revisions are
            // returned unchanged. The normal commit repeats deduplication after
            // extraction to preserve concurrent-import and trash semantics.
            if isPDF {
                let sha=Self.hash(bytes)
                if let duplicate=try loadDrafts(includeTrashed:true).first(where:{$0.document.sha256 == sha && !$0.isTrashed}),
                   URL(fileURLWithPath:duplicate.originalFilename).pathExtension.lowercased() == "pdf" {
                    _ = try readOriginal(id:duplicate.id)
                    try authorization?.check(authorizationGeneration)
                    try Task.checkCancellation()
                    return duplicate
                }
            }
            let extraction=Task.detached(priority:.userInitiated) {try Self.extract(bytes,isPDF:isPDF)}
            let pages=try await withTaskCancellationHandler(operation:{try await extraction.value},onCancel:{extraction.cancel()})
            try authorization?.check(authorizationGeneration)
            try Task.checkCancellation()
            return try commitImport(bytes:bytes,filename:filename,title:title ?? URL(fileURLWithPath:filename).deletingPathExtension().lastPathComponent,versionLabel:versionLabel,pages:pages,documentType:documentType)
        } catch is CancellationError { throw WorkplaceScreenplayStoreError.cancelled }
        catch let error as WorkplaceScreenplayStoreError { throw error }
        catch { throw WorkplaceScreenplayStoreError.importFailed }
    }
    func importText(text:String,title:String,versionLabel:String = "",documentType:WorkplaceAnalysisDocumentType = .screenplay) async throws -> WorkplaceScreenplayDraft {
        do {
            try Task.checkCancellation()
            let bytes = Data(text.utf8)
            guard bytes.count <= Self.maximumBytes else { throw WorkplaceScreenplayStoreError.tooLarge }
            return try commitImport(bytes:bytes,filename:documentType == .screenplay ? "screenplay.txt" : "document.txt",title:title,versionLabel:versionLabel,pages:try Self.extract(bytes,isPDF:false),documentType:documentType)
        } catch is CancellationError { throw WorkplaceScreenplayStoreError.cancelled }
    }
    // Creation is explicitly a new editable document, even when its immutable
    // initial TXT has the same text as another template. Import deduplication
    // remains unchanged and cannot replace an existing user's edits.
    func createTemplate(documentText:String,title:String,documentType:WorkplaceAnalysisDocumentType,workspace:WorkplaceScreenplayWorkspace) async throws -> WorkplaceScreenplayDraft {
        do {
            try Task.checkCancellation()
            guard let template = workspace.productionTemplate,template.kind.documentType == documentType else { throw WorkplaceScreenplayStoreError.invalidAnalysis }
            _ = try template.validated()
            if let sourceID = template.sourceDraftID,let sourceSHA = template.sourceSHA256 {
                let source = try readDraft(sourceID)
                guard source.document.sha256 == sourceSHA else { throw WorkplaceScreenplayStoreError.invalidAnalysis }
                _ = try readOriginal(id:sourceID)
            }
            let bytes = Data(documentText.utf8)
            guard bytes.count <= Self.maximumBytes else { throw WorkplaceScreenplayStoreError.tooLarge }
            // The editable form owns its full version text. Do not mirror it
            // into the older import wrapper's unrelated 60-character field.
            return try commitImport(bytes:bytes,filename:"production-template.txt",title:title,versionLabel:"",pages:try Self.extract(bytes,isPDF:false),documentType:documentType,workspace:workspace,deduplicate:false)
        } catch is CancellationError { throw WorkplaceScreenplayStoreError.cancelled }
        catch let error as WorkplaceScreenplayStoreError { throw error }
        catch { throw WorkplaceScreenplayStoreError.invalidAnalysis }
    }
    func scheduleExportsDirectory(id:UUID) throws -> URL {
        _ = try readDraft(id)
        let result = directory(id).appendingPathComponent("schedule-exports",isDirectory:true)
        if fm.fileExists(atPath:result.path) { try safeExisting(result,directory:true) }
        guard result.resolvingSymlinksInPath().standardizedFileURL.path == result.standardizedFileURL.path else { throw WorkplaceScreenplayStoreError.saveFailed }
        return result
    }
    func exportsDirectory(id:UUID,scope:WorkplaceDocumentArchiveScope,contextID:String? = nil) throws -> URL {
        let components = try scope.directoryComponents(contextID:contextID)
        if scope == .schedule { return try scheduleExportsDirectory(id:id) }
        _ = try readDraft(id)
        let base = directory(id).appendingPathComponent(components[0],isDirectory:true)
        var info = stat()
        if Darwin.lstat(base.path,&info) == 0 { try safeExisting(base,directory:true) }
        else {
            guard errno == ENOENT else { throw WorkplaceScreenplayStoreError.saveFailed }
            try fm.createDirectory(at:base,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700])
        }
        try safeExisting(base,directory:true);try protect(base)
        let result = base.appendingPathComponent(components[1],isDirectory:true)
        if Darwin.lstat(result.path,&info) == 0 { try safeExisting(result,directory:true) }
        else { guard errno == ENOENT else { throw WorkplaceScreenplayStoreError.saveFailed } }
        guard result.resolvingSymlinksInPath().standardizedFileURL.path == result.standardizedFileURL.path else { throw WorkplaceScreenplayStoreError.saveFailed }
        return result
    }
    func readOriginal(id:UUID) throws -> Data {
        return try LocalWorkDeletionFence.withAccess(at:root,documentID:id) {

        let draft = try readDraft(id)
        let path = directory(id).appendingPathComponent("original")
        try safeExisting(path,directory:false)
        let size = try path.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumBytes).contains(size) else { throw WorkplaceScreenplayStoreError.saveFailed }
        let bytes = try Data(contentsOf:path)
        guard Self.hash(bytes) == draft.document.sha256 else { throw WorkplaceScreenplayStoreError.saveFailed }
        return bytes
    
        }
    }
    func save(_ draft:WorkplaceScreenplayDraft,expectedRevision:Int?) throws -> WorkplaceScreenplayDraft {
        try Task.checkCancellation()
        let existing = try readDraft(draft.id)
        guard let expectedRevision,existing.revision == expectedRevision,draft.revision == expectedRevision else { throw WorkplaceScreenplayStoreError.conflict }
        guard existing.document == draft.document,existing.originalFilename == draft.originalFilename,
              existing.reanalysisOrigin == draft.reanalysisOrigin,
              existing.semanticAnalysis == draft.semanticAnalysis else { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        // Generic saving may change metadata/review decisions, not replace model output.
        var expected = existing.analysis,actual = draft.analysis
        if expected != nil,actual != nil {
            for i in expected!.scenes.indices { for j in expected!.scenes[i].entries.indices { expected!.scenes[i].entries[j].review = .pending } }
            for i in actual!.scenes.indices { for j in actual!.scenes[i].entries.indices { actual!.scenes[i].entries[j].review = .pending } }
        }
        guard expected == actual else { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        return try persist(draft,existing:existing)
    }
    func saveAnalysis(id:UUID,analysis:WorkplaceScreenplayAnalysis,expectedRevision:Int) throws -> WorkplaceScreenplayDraft {
        let existing = try readDraft(id)
        guard existing.revision == expectedRevision else { throw WorkplaceScreenplayStoreError.conflict }
        do { _ = try analysis.validated(for:existing.document) } catch { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        var updated = existing;updated.analysis = analysis;updated.semanticAnalysis = true
        return try persist(updated,existing:existing)
    }
    // A repeated model run has a new entry identity space. Keeping an existing
    // workspace would either orphan edits or attach them to unrelated reused IDs.
    // The original draft and every publication stay in their existing directory.
    func createReanalysis(id:UUID,analysis:WorkplaceScreenplayAnalysis,expectedRevision:Int,copyTitle:String) throws -> WorkplaceScreenplayDraft {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        try Task.checkCancellation()
        let existing = try readDraft(id)
        guard existing.revision == expectedRevision else { throw WorkplaceScreenplayStoreError.conflict }
        guard existing.workspace?.productionTemplate == nil else { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        let title = copyTitle.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !title.isEmpty,title.count <= 200,
              !title.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}) else { throw WorkplaceScreenplayStoreError.saveFailed }
        do { _ = try analysis.validated(for:existing.document) }
        catch { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        let original = try readOriginal(id:id)
        guard try loadDrafts(includeTrashed:true).count < 40 else { throw WorkplaceScreenplayStoreError.tooLarge }
        let document = WorkplaceScreenplayDocument(id:UUID(),title:title,sha256:existing.document.sha256,pages:existing.document.pages)
        var draft = WorkplaceScreenplayDraft(document:document,analysis:analysis,semanticAnalysis:true,revision:0,updatedAt:Date(),
            originalFilename:existing.originalFilename,versionLabel:existing.displayVersion,workspace:.init(),documentType:existing.effectiveDocumentType)
        draft.reanalysisOrigin = .init(documentID:existing.id,revision:existing.revision,sourceSHA256:existing.document.sha256)
        try validate(draft)
        let staging = root.appendingPathComponent("pending-"+UUID().uuidString,isDirectory:true)
        var created = false
        do {
            try fm.createDirectory(at:staging,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700]);created = true
            try protect(staging)
            try writeProtected(original,to:staging.appendingPathComponent("original"))
            try writeProtected(encodedDraft(draft),to:staging.appendingPathComponent("draft.json"))
            try Task.checkCancellation()
            try authorization?.check()
            try fm.moveItem(at:staging,to:directory(draft.id))
            return draft
        } catch {
            if created { try? fm.removeItem(at:staging) }
            if error is CancellationError { throw CancellationError() }
            throw WorkplaceScreenplayStoreError.saveFailed
        }
    
        }
    }
    func updateReview(id:UUID,sceneID:String,entryID:String,review:WorkplaceScreenplayReview,expectedRevision:Int) throws -> WorkplaceScreenplayDraft {
        var draft = try readDraft(id)
        guard draft.revision == expectedRevision else { throw WorkplaceScreenplayStoreError.conflict }
        guard let scene = draft.analysis?.scenes.firstIndex(where:{$0.id == sceneID}),
              let entry = draft.analysis?.scenes[scene].entries.firstIndex(where:{$0.id == entryID}) else { throw WorkplaceScreenplayStoreError.notFound }
        let existing = draft
        draft.analysis!.scenes[scene].entries[entry].review = review
        return try persist(draft,existing:existing)
    }
    private func persist(_ draft:WorkplaceScreenplayDraft,existing:WorkplaceScreenplayDraft) throws -> WorkplaceScreenplayDraft {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        try Task.checkCancellation()
        let lease=try managementLease();defer{lease.close()}
        let current=try readDraft(draft.id)
        guard !current.isTrashed,current.revision == existing.revision,current.document == existing.document else{throw WorkplaceScreenplayStoreError.conflict}
        var updated = draft
        updated.management=current.management
        guard existing.revision < Int.max else { throw WorkplaceScreenplayStoreError.saveFailed }
        updated.revision = existing.revision + 1;updated.updatedAt = Date()
        try validate(updated)
        // Original integrity is checked before every metadata change.
        _ = try readOriginal(id:draft.id)
        let path = directory(draft.id).appendingPathComponent("draft.json")
        try writeProtected(encodedDraft(updated),to:path)
        return updated
    
        }
    }
    private func commitImport(bytes:Data,filename:String,title:String,versionLabel:String,pages:[WorkplaceScreenplayPage],documentType:WorkplaceAnalysisDocumentType,workspace:WorkplaceScreenplayWorkspace? = nil,deduplicate:Bool = true) throws -> WorkplaceScreenplayDraft {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        try Task.checkCancellation()
        let sha = Self.hash(bytes)
        let drafts = try loadDrafts(includeTrashed:true)
        if deduplicate,let duplicate = drafts.first(where:{$0.document.sha256 == sha && !$0.isTrashed}) {
            _ = try readOriginal(id:duplicate.id)
            return duplicate
        }
        guard drafts.count < 40 else { throw WorkplaceScreenplayStoreError.tooLarge }
        let doc = WorkplaceScreenplayDocument(id:UUID(),title:title.trimmingCharacters(in:.whitespacesAndNewlines),sha256:sha,pages:pages)
        let analysis:WorkplaceScreenplayAnalysis
        do { analysis = try documentType.structure(document:doc) }
        catch WorkplaceScreenplayModelError.tooLarge { throw WorkplaceScreenplayStoreError.tooLarge }
        catch { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        let draft = WorkplaceScreenplayDraft(document:doc,analysis:analysis,semanticAnalysis:false,revision:0,updatedAt:Date(),originalFilename:filename,versionLabel:versionLabel,workspace:workspace,documentType:documentType)
        try validate(draft)
        let staging = root.appendingPathComponent("pending-"+UUID().uuidString,isDirectory:true)
        do {
            try fm.createDirectory(at:staging,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700])
            try protect(staging)
            try writeProtected(bytes,to:staging.appendingPathComponent("original"))
            try writeProtected(encodedDraft(draft),to:staging.appendingPathComponent("draft.json"))
            try Task.checkCancellation()
            try authorization?.check()
            try fm.moveItem(at:staging,to:directory(draft.id))
            return draft
        } catch {
            try? fm.removeItem(at:staging)
            if error is CancellationError { throw WorkplaceScreenplayStoreError.cancelled }
            throw WorkplaceScreenplayStoreError.saveFailed
        }
    
        }
    }
    private func readDraft(_ id:UUID) throws -> WorkplaceScreenplayDraft {
        return try LocalWorkDeletionFence.withAccess(at:root,documentID:id) {

        try prepareRoot()
        let folder = directory(id)
        guard fm.fileExists(atPath:folder.path) else { throw WorkplaceScreenplayStoreError.notFound }
        try safeExisting(folder,directory:true)
        let path = folder.appendingPathComponent("draft.json")
        try safeExisting(path,directory:false)
        let size = try path.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard size > 0,size <= 12 * 1024 * 1024 else { throw WorkplaceScreenplayStoreError.saveFailed }
        var draft:WorkplaceScreenplayDraft
        do { draft = try JSONDecoder().decode(WorkplaceScreenplayDraft.self,from:Data(contentsOf:path));try validate(draft) }
        catch { throw WorkplaceScreenplayStoreError.saveFailed }
        guard draft.id == id,draft.management == nil else { throw WorkplaceScreenplayStoreError.saveFailed }
        if let management=try readManagement()[id.uuidString] {
            guard management.sourceSHA256 == draft.document.sha256 else{throw WorkplaceScreenplayStoreError.saveFailed}
            draft.management=management
        }
        return draft
    
        }
    }
    private func validate(_ draft:WorkplaceScreenplayDraft) throws {
        guard draft.revision >= 0,draft.updatedAt.timeIntervalSince1970.isFinite,
              !draft.originalFilename.isEmpty,draft.originalFilename == Self.safeFilename(draft.originalFilename),
              draft.versionLabel.count <= 60,!draft.versionLabel.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}) else { throw WorkplaceScreenplayStoreError.saveFailed }
        if let origin = draft.reanalysisOrigin {
            guard origin.documentID != draft.id,origin.revision >= 0,origin.sourceSHA256 == draft.document.sha256 else { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        }
        do {
            _ = try draft.document.validated()
            _ = try draft.workspace?.validated(analysis:draft.analysis)
            if let template = draft.workspace?.productionTemplate,template.kind.documentType != draft.effectiveDocumentType { throw WorkplaceScreenplayStoreError.invalidAnalysis }
            if let analysis = draft.analysis { _ = try analysis.validated(for:draft.document,allowReviewedEntries:true) }
            if draft.semanticAnalysis && draft.analysis == nil { throw WorkplaceScreenplayStoreError.invalidAnalysis }
            if !draft.semanticAnalysis && draft.analysis?.scenes.contains(where:{!$0.entries.isEmpty || !$0.synopsis.isEmpty}) == true { throw WorkplaceScreenplayStoreError.invalidAnalysis }
        } catch { throw WorkplaceScreenplayStoreError.invalidAnalysis }
    }
    private func encodedDraft(_ draft:WorkplaceScreenplayDraft) throws -> Data {
        var source=draft;source.management=nil
        let bytes = try JSONEncoder().encode(source)
        guard bytes.count <= 12 * 1024 * 1024 else { throw WorkplaceScreenplayStoreError.tooLarge }
        return bytes
    }
    private func directory(_ id:UUID) -> URL { root.appendingPathComponent(id.uuidString,isDirectory:true) }
    private func prepareRoot() throws {
        return try LocalWorkDeletionFence.withAccess(at:root) {

        try authorization?.check()
        guard root.isFileURL,root.path == root.standardizedFileURL.path,
              root.resolvingSymlinksInPath().standardizedFileURL.path == root.standardizedFileURL.path else { throw WorkplaceScreenplayStoreError.saveFailed }
        if WorkplaceScopedStoreAccess.isUnownedLegacyProject(at:root){try safeExisting(root,directory:true);return}
        try fm.createDirectory(at:root,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        try safeExisting(root,directory:true);try protect(root)
    
        }
    }
    private func safeExisting(_ url:URL,directory:Bool) throws {
        try authorization?.check()
        let values = try url.resourceValues(forKeys:[.isSymbolicLinkKey,.isDirectoryKey,.isRegularFileKey])
        guard values.isSymbolicLink != true,url.resolvingSymlinksInPath().standardizedFileURL.path == url.standardizedFileURL.path,
              directory ? values.isDirectory == true : values.isRegularFile == true else { throw WorkplaceScreenplayStoreError.saveFailed }
    }
    private func protect(_ url:URL) throws {
        var resource = url;var values = URLResourceValues();values.isExcludedFromBackup = true;try resource.setResourceValues(values)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:authorization != nil ? FileProtectionType.complete:FileProtectionType.completeUntilFirstUserAuthentication],ofItemAtPath:url.path)
        #endif
    }
    private func writeProtected(_ bytes:Data,to url:URL) throws {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:url) {

        try safeExisting(url.deletingLastPathComponent(),directory:true)
        if fm.fileExists(atPath:url.path) { try safeExisting(url,directory:false) }
        let temporary = url.deletingLastPathComponent().appendingPathComponent("write-"+UUID().uuidString)
        do {
            try bytes.write(to:temporary,options:.withoutOverwriting)
            try fm.setAttributes([.posixPermissions:0o600],ofItemAtPath:temporary.path)
            try protect(temporary)
            try Task.checkCancellation()
            try authorization?.check()
            let result = temporary.path.withCString { source in url.path.withCString { destination in Darwin.rename(source,destination) } }
            guard result == 0 else { throw WorkplaceScreenplayStoreError.saveFailed }
        } catch { try? fm.removeItem(at:temporary);throw error }
    
        }
    }
    private static func extract(_ bytes:Data,isPDF:Bool) throws -> [WorkplaceScreenplayPage] {
        var pages:[WorkplaceScreenplayPage] = []
        if isPDF {
            guard let pdf = PDFDocument(data:bytes) else { throw WorkplaceScreenplayStoreError.importFailed }
            // Only a document still locked by PDFKit requires a password.
            // Read already-open PDFs normally; archive the original bytes unchanged.
            guard !pdf.isLocked else { throw WorkplaceScreenplayStoreError.encrypted }
            guard pdf.pageCount > 0,pdf.pageCount <= maximumPages else { throw WorkplaceScreenplayStoreError.tooLarge }
            var total = 0
            for index in 0..<pdf.pageCount {
                try Task.checkCancellation()
                let text = pdf.page(at:index)?.string ?? "";total += text.count
                guard text.count <= 100_000,total <= WorkplaceScreenplayDocument.maximumTextCharacters else { throw WorkplaceScreenplayStoreError.tooLarge }
                pages.append(.init(number:index+1,text:text))
            }
        } else {
            guard let text = String(data:bytes,encoding:.utf8) else { throw WorkplaceScreenplayStoreError.importFailed }
            guard text.count <= WorkplaceScreenplayDocument.maximumTextCharacters else { throw WorkplaceScreenplayStoreError.tooLarge }
            let decoded = text.first == "\u{feff}" ? String(text.dropFirst()) : text
            let parts = decoded.components(separatedBy:"\u{000c}")
            guard parts.count <= maximumPages,parts.allSatisfy({$0.count <= 100_000}) else { throw WorkplaceScreenplayStoreError.tooLarge }
            pages = parts.enumerated().map { .init(number:$0.offset+1,text:$0.element) }
        }
        guard pages.contains(where:{!$0.text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty}) else { throw WorkplaceScreenplayStoreError.noText }
        return pages
    }
    private static func hash(_ bytes:Data) -> String { SHA256.hash(data:bytes).map { String(format:"%02x",$0) }.joined() }
    private static func safeFilename(_ value:String) -> String {
        let sanitized = value.precomposedStringWithCanonicalMapping.unicodeScalars.map { scalar -> String in
            CharacterSet.controlCharacters.contains(scalar) || "/\\:".unicodeScalars.contains(scalar) ? "_" : String(scalar)
        }.joined().trimmingCharacters(in:.whitespacesAndNewlines)
        let limited = String(sanitized.prefix(200))
        return limited.isEmpty || limited == "." || limited == ".." ? "screenplay.txt" : limited
    }
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Darwin

// Darwin exposes the `flock` structure under the same Swift name as the C
// function. Bind the existing POSIX function explicitly, with its exact ABI.
@_silgen_name("flock")
private func workplaceAnalysisFolderLock(_ descriptor:Int32,_ operation:Int32) -> Int32

// Local isolated preview index only. These identifiers never authorize server
// project access; adding/removing a reference never copies or deletes a source.
struct WorkplaceAnalysisFolder: Codable, Equatable, Identifiable, Sendable {
    let id: UUID
    var title: String
    let departmentKey: String
    var documentIDs: [UUID]
    // Stable classification survives a personal rename. The title is localized
    // once on creation, then remains user-owned text across language changes.
    var templateID: String? = nil
    var publicationReferences:[WorkplaceDocumentReference]? = nil
    static func suggestedTemplateIDs(departmentKey:String) -> [String] {
        var values = ["dispos","schedules","locations","extracts","notes"]
        if departmentKey == "kostuem" { values.append("costume") }
        if departmentKey == "maske" { values.append("makeup") }
        return values
    }
    static func titleKey(templateID:String) -> String? {
        ["dispos":"wpFolderDispos","schedules":"wpFolderSchedules","locations":"wpFolderLocations","extracts":"wpFolderExtracts","notes":"wpFolderNotes","costume":"wpFolderCostume","makeup":"wpFolderMakeup"][templateID]
    }
}
struct WorkplaceAnalysisFoldersIndex: Codable, Equatable, Sendable {
    var version = 3
    var revision = 0
    var folders: [WorkplaceAnalysisFolder] = []
    func validated() throws -> Self {
        guard (1...3).contains(version),revision >= 0,folders.count <= 1_000,
              Set(folders.map(\.id)).count == folders.count else { throw WorkplaceAnalysisFoldersError.invalid }
        var templates = Set<String>()
        for folder in folders {
            guard !folder.title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,
                  folder.title.count <= 120,
                  !folder.title.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}),
                  folder.departmentKey.range(of:"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$",options:.regularExpression) != nil,
                  folder.documentIDs.count <= 200,Set(folder.documentIDs).count == folder.documentIDs.count else { throw WorkplaceAnalysisFoldersError.invalid }
            if let id = folder.templateID {
                guard version >= 2,WorkplaceAnalysisFolder.suggestedTemplateIDs(departmentKey:folder.departmentKey).contains(id),
                      templates.insert(folder.departmentKey+"/"+id).inserted else { throw WorkplaceAnalysisFoldersError.invalid }
            }
            if let references = folder.publicationReferences {
                guard (version == 3 || references.isEmpty),references.count <= 1_000,
                      Set(references.map(\.id)).count == references.count,Set(references.map(\.identity)).count == references.count else { throw WorkplaceAnalysisFoldersError.invalid }
                for reference in references { do { _ = try reference.validated() } catch { throw WorkplaceAnalysisFoldersError.invalid } }
            }
        }
        return self
    }
    @discardableResult
    mutating func ensureDepartmentFolders(departmentKey:String,titles:[(templateID:String,title:String)]) throws -> Bool {
        _ = try validated()
        let allowed = WorkplaceAnalysisFolder.suggestedTemplateIDs(departmentKey:departmentKey)
        guard Set(titles.map(\.templateID)).count == titles.count,
              titles.allSatisfy({allowed.contains($0.templateID)}) else { throw WorkplaceAnalysisFoldersError.invalid }
        var updated = self,changed = false
        for item in titles {
            if updated.folders.contains(where:{$0.departmentKey == departmentKey && $0.templateID == item.templateID}) { continue }
            let title = item.title.trimmingCharacters(in:.whitespacesAndNewlines)
            // Adopt an existing same-named personal folder without changing its
            // UUID, title or references, preventing duplicate default folders.
            if let i = updated.folders.firstIndex(where:{$0.departmentKey == departmentKey && $0.templateID == nil && $0.title.compare(title,options:[.caseInsensitive,.diacriticInsensitive]) == .orderedSame}) {
                updated.folders[i].templateID = item.templateID
            } else {
                updated.folders.append(.init(id:UUID(),title:title,departmentKey:departmentKey,documentIDs:[],templateID:item.templateID))
            }
            changed = true
        }
        if changed {
            updated.version = max(updated.version,2)
            _ = try updated.validated()
            self = updated
        }
        return changed
    }
}
enum WorkplaceAnalysisFoldersError: Error, Equatable { case invalid,conflict,saveFailed }

actor WorkplaceAnalysisFoldersArchive {
    static let shared = WorkplaceAnalysisFoldersArchive()
    private let root: URL
    private let fm = FileManager.default
    private static let maximumBytes = 2 * 1024 * 1024
    init(root: URL? = nil) {
        self.root = root ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
            .appendingPathComponent("CineGeniusDesignPreview/AnalysisFolders",isDirectory:true)
    }
    func load() throws -> WorkplaceAnalysisFoldersIndex {
        return try LocalWorkDeletionFence.withAccess(at:root) {

        if WorkplaceScopedStoreAccess.isUnownedLegacyProject(at:root){
            guard fm.fileExists(atPath:root.path) else{return .init()}
            try safeExisting(root,directory:true);return try read()
        }
        try prepareRoot()
        return try read()
    
        }
    }
    func save(_ value: WorkplaceAnalysisFoldersIndex,replacing revision: Int) throws -> WorkplaceAnalysisFoldersIndex {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        try Task.checkCancellation()
        _ = try value.validated()
        for folder in value.folders {
            for id in folder.documentIDs {try LocalWorkDeletionFence.assertActive(at:root,documentID:id)}
            for reference in folder.publicationReferences ?? [] {try LocalWorkDeletionFence.assertActive(at:root,documentID:reference.sourceDraftID)}
        }
        guard revision >= 0,revision < Int.max,value.revision == revision else { throw WorkplaceAnalysisFoldersError.conflict }
        try prepareRoot()
        // Also serialize independent archive instances, keeping read/revision/write
        // in one critical section while the process-wide shared actor handles UI.
        let lock = root.appendingPathComponent("index.lock")
        if fm.fileExists(atPath:lock.path) { try safeExisting(lock,directory:false) }
        let descriptor = Darwin.open(lock.path,O_CREAT | O_RDWR | O_NOFOLLOW,mode_t(0o600))
        guard descriptor >= 0 else { throw WorkplaceAnalysisFoldersError.saveFailed }
        defer { _ = workplaceAnalysisFolderLock(descriptor,LOCK_UN);Darwin.close(descriptor) }
        guard workplaceAnalysisFolderLock(descriptor,LOCK_EX) == 0 else { throw WorkplaceAnalysisFoldersError.saveFailed }
        try protect(lock)
        guard try read().revision == revision else { throw WorkplaceAnalysisFoldersError.conflict }
        var updated = value;updated.version = 3;updated.revision = revision + 1
        let data = try JSONEncoder().encode(updated)
        guard data.count <= Self.maximumBytes else { throw WorkplaceAnalysisFoldersError.invalid }
        let destination = root.appendingPathComponent("index-v1.json")
        if fm.fileExists(atPath:destination.path) { try safeExisting(destination,directory:false) }
        let temporary = root.appendingPathComponent("write-"+UUID().uuidString)
        do {
            try data.write(to:temporary,options:.withoutOverwriting)
            try fm.setAttributes([.posixPermissions:0o600],ofItemAtPath:temporary.path)
            try protect(temporary)
            try Task.checkCancellation()
            let result = temporary.path.withCString { source in destination.path.withCString { target in Darwin.rename(source,target) } }
            guard result == 0 else { throw WorkplaceAnalysisFoldersError.saveFailed }
            return updated
        } catch {
            try? fm.removeItem(at:temporary)
            throw error
        }
    
        }
    }
    private func read() throws -> WorkplaceAnalysisFoldersIndex {
        let file = root.appendingPathComponent("index-v1.json")
        guard fm.fileExists(atPath:file.path) else { return .init() }
        try safeExisting(file,directory:false)
        let size = try file.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? Int.max
        guard size > 0,size <= Self.maximumBytes else { throw WorkplaceAnalysisFoldersError.invalid }
        return try JSONDecoder().decode(WorkplaceAnalysisFoldersIndex.self,from:Data(contentsOf:file)).validated()
    }
    private func prepareRoot() throws {
        guard root.isFileURL,root.path == root.standardizedFileURL.path,
              root.resolvingSymlinksInPath().standardizedFileURL.path == root.standardizedFileURL.path else { throw WorkplaceAnalysisFoldersError.saveFailed }
        try fm.createDirectory(at:root,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        try safeExisting(root,directory:true)
        try protect(root)
    }
    private func safeExisting(_ url:URL,directory:Bool) throws {
        let values = try url.resourceValues(forKeys:[.isSymbolicLinkKey,.isDirectoryKey,.isRegularFileKey])
        guard values.isSymbolicLink != true,
              url.resolvingSymlinksInPath().standardizedFileURL.path == url.standardizedFileURL.path,
              directory ? values.isDirectory == true : values.isRegularFile == true else { throw WorkplaceAnalysisFoldersError.saveFailed }
    }
    private func protect(_ url:URL) throws {
        var value = url;var resources = URLResourceValues();resources.isExcludedFromBackup = true
        try value.setResourceValues(resources)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.completeUntilFirstUserAuthentication],ofItemAtPath:url.path)
        #endif
    }
}

extension WorkplaceScreenplayCategory {
    // Canonical IDs and the three existing view IDs from the shared catalogue.
    // Cross-department tags keep their own stable raw key; a custom department's
    // UUID is passed to the screen directly and is never converted by this map.
    var departmentKey: String {
        switch self {
        case .director: return "regie"
        case .cast,.extras: return "cast"
        case .costume: return "kostuem"
        case .makeup: return "maske"
        case .props,.setDressing: return "art"
        case .locations: return "view.aufnahmeleitung"
        case .vehicles,.transport: return "set-logistik"
        case .animals: return "filmtiere-tiertraining"
        case .sfx: return "sfx"
        case .vfx: return "view.vfx"
        case .camera: return "kamera"
        case .lighting: return "licht"
        case .sound: return "ton"
        case .continuity: return "view.script-conti"
        case .production: return "produktion"
        case .stunts,.weather,.timeOfDay,.other: return rawValue
        }
    }
}

// A read-only working view over drafts already loaded by one project-scoped
// store. It creates no archive references, copies no source, and changes no
// review status. Unknown craft assignments stay in the general review queue.
struct WorkplaceAnalysisCraftSuggestionGroup:Identifiable,Sendable {
    let draft:WorkplaceScreenplayDraft
    let entryIDs:[String]
    var id:UUID { draft.id }
}
enum WorkplaceAnalysisCraftSuggestions {
    static func entries(in draft:WorkplaceScreenplayDraft,departmentKey:String)->[WorkplaceScreenplayWorkingEntry] {
        guard draft.semanticAnalysis,draft.workspace?.productionTemplate == nil,let analysis=draft.analysis else { return [] }
        let workspace=draft.workspace ?? .init()
        var seen=Set<String>()
        return analysis.scenes.flatMap{workspace.entries(for:$0)}.filter { entry in
            guard entry.interpretation == .inferred,entry.review == .pending,seen.insert(entry.id).inserted else { return false }
            if let assigned=entry.departmentID { return assigned == departmentKey }
            guard entry.category != .other,entry.category != .weather,entry.category != .timeOfDay else { return false }
            return entry.category.departmentKey == departmentKey
        }
    }
    static func groups(departmentKey:String,drafts:[WorkplaceScreenplayDraft])->[WorkplaceAnalysisCraftSuggestionGroup] {
        var latest:[UUID:WorkplaceScreenplayDraft]=[:]
        for draft in drafts {
            if let old=latest[draft.id],old.revision>draft.revision || (old.revision == draft.revision && old.updatedAt>=draft.updatedAt) { continue }
            latest[draft.id]=draft
        }
        return latest.values.sorted { $0.updatedAt == $1.updatedAt ? $0.id.uuidString<$1.id.uuidString : $0.updatedAt>$1.updatedAt }.compactMap { draft in
            let ids=entries(in:draft,departmentKey:departmentKey).map(\.id)
            return ids.isEmpty ? nil : .init(draft:draft,entryIDs:ids)
        }
    }
}


#endif

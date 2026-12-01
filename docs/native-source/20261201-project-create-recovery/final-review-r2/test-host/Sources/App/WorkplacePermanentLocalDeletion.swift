#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit
import Darwin
@_silgen_name("flock") private func permanentLocalDeletionFlock(_ descriptor:Int32,_ operation:Int32)->Int32

/// An isolated, not-yet-wired local cascade candidate. No server, identity,
/// shared upload, exported external copy, backup or device wipe is involved.
actor WorkplacePermanentLocalDeletion {
    enum Failure:Error {case invalid,conflict,unsupportedScope,tooLarge}
    enum Kind:String,Codable,Sendable {case project,document,library}
    struct Preview:Sendable {
        let namespace:String;let projectID:UUID;let documentID:UUID?;let kind:Kind
        let registryRevision:Int;let fingerprint:String
        let fileCount:Int;let byteCount:Int;let planCount:Int;let documentCount:Int;let localReferenceCount:Int
        let photoCount:Int;let transferPayloadCount:Int
        fileprivate let projectManifest:Data?
    }
    private struct Intent:Codable {
        var version=2;var requiredFeatures=["permanent-work-delete-v1"]
        let namespace:String;let kind:Kind;let projectID:UUID;let documentID:UUID?
        var completed=false;var cleanupVerified=false;var planID:UUID?=nil;var planSHA256:String?=nil
        var libraryRecordIDs:[UUID]?=nil;var libraryStorageIDs:[UUID]?=nil
    }
    private struct ProjectEntry:Codable,Equatable,Sendable {
        let namespace:String;let path:[String];let directory:Bool;let device:UInt64;let inode:UInt64;let bytes:Int;let sha256:String?
        var key:String {namespace+"/"+path.joined(separator:"/")}
    }
    private struct ProjectManifest:Codable,Sendable {
        var version=1;let namespace:String;let projectID:UUID;let entries:[ProjectEntry]
    }
    private var expectedGeneration:UUID?
    #if SCREENPLAY_MODEL_TESTS
    private var testCheckpoint:(@Sendable(String)throws->Void)?
    func setTestCheckpoint(_ value:(@Sendable(String)throws->Void)?){testCheckpoint=value}
    #endif
    private func checkpoint(_ name:String)throws {
        #if SCREENPLAY_MODEL_TESTS
        try testCheckpoint?(name)
        #endif
        try checkAuthorization()
    }
    private func checkAuthorization()throws {try authorization.check();if let expectedGeneration{try authorization.check(expectedGeneration)}}
    private func operation<T>(_ action:()throws->T)throws->T {
        let generation=authorization.generation();try authorization.check(generation)
        expectedGeneration=generation;defer{expectedGeneration=nil};return try action()
    }
    private struct Management:Codable {var version:Int;var records:[String:WorkplaceScreenplayDocumentManagement]}
    private struct Personal:Codable {var version:Int;var projectID:UUID?;var state:WorkplacePersonalDispoStore.State}
    private struct Today:Codable {var version:Int;var projectID:UUID?;var selection:WorkplaceTodaySelection}
    private struct LibrarySelection {let index:WorkplacePrototypeDocumentsIndex;let records:[WorkplacePrototypeDocumentRecord]}
    private struct Tree {var digest:String;var files:Int;var bytes:Int;var plans:Int;var documents:Int}
    private let registry:URL;private let support:URL;private let teams:URL
    private let accountKey:String;private let namespace:String
    private let accountID:String
    private let authorization:WorkplaceStorageAuthorization
    private let fm=FileManager.default
    init(registryRoot:URL,applicationSupport:URL,accountID:String,authorization:WorkplaceStorageAuthorization) {
        self.accountID=accountID
        registry=registryRoot.standardizedFileURL;support=applicationSupport.standardizedFileURL
        accountKey=WorkplaceSmallTeamsArchive.key(accountID)
        teams=applicationSupport.appendingPathComponent("CineGeniusSmallTeams",isDirectory:true).appendingPathComponent(WorkplaceSmallTeamsArchive.key(accountID),isDirectory:true)
        namespace=Self.digest(Data((accountID+"|"+registryRoot.standardizedFileURL.path).utf8))
        self.authorization=authorization
    }
    func previewProject(_ original:WorkplaceLocalProject,replacing revision:Int)throws->Preview {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        return try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry) {
            try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:original.id)
            let index=try registryIndex();var expected=original;expected.workspaceContext=nil
            guard index.revision==revision,index.projects.first(where:{$0.id==original.id})==expected,!original.isTrashed else{throw Failure.conflict}
            try blockUnscopedLegacy(original.id)
            return try snapshot(kind:.project,projectID:original.id,documentID:nil,index:index)
        }
    
        }
    }
    func previewDocument(_ original:WorkplaceScreenplayDraft,projectID:UUID,replacing revision:Int)throws->Preview {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        return try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry) {
            try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:projectID,documentID:original.id)
            let index=try registryIndex()
            guard index.revision==revision,index.activeProjects.contains(where:{$0.id==projectID}) else{throw Failure.conflict}
            try blockUnscopedLegacy(projectID);try blockUnsupportedDocumentScopes(projectID)
            let current=try source(projectID:projectID,documentID:original.id)
            guard current==original,!current.isTrashed,current.effectiveDocumentType == .callSheet,
                  current.workspace?.productionTemplate == nil else{throw Failure.conflict}
            return try snapshot(kind:.document,projectID:projectID,documentID:original.id,index:index)
        }
    
        }
    }
    func previewLibraryDocument(_ original:WorkplacePrototypeDocumentRecord,projectID:UUID,replacing revision:Int,libraryRevision:Int)throws->Preview {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        return try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry){
            try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:projectID,documentID:original.id)
            let index=try registryIndex()
            guard index.revision==revision,index.activeProjects.contains(where:{$0.id==projectID}) else{throw Failure.conflict}
            let selected=try librarySelection(projectID:projectID,documentID:original.id)
            guard selected.index.revision==libraryRevision,selected.index.records.first(where:{$0.id==original.id})==original else{throw Failure.conflict}
            return try snapshot(kind:.library,projectID:projectID,documentID:original.id,index:index)
        }
    
        }
    }
    /// A changed file, registry revision or local reference requires a new preview
    /// and a new explicit confirmation. No intent is written on a mismatch.
    func perform(_ preview:Preview)throws {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry) {
            guard preview.namespace==namespace else{throw Failure.invalid}
            try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:preview.projectID,documentID:preview.documentID)
            let current=try snapshot(kind:preview.kind,projectID:preview.projectID,documentID:preview.documentID,index:registryIndex())
            guard current.registryRevision==preview.registryRevision,current.fingerprint==preview.fingerprint else{throw Failure.conflict}
            var intent=Intent(namespace:namespace,kind:preview.kind,projectID:preview.projectID,documentID:preview.documentID)
            if preview.kind == .library,let documentID=preview.documentID {
                let selected=try librarySelection(projectID:preview.projectID,documentID:documentID)
                intent.libraryRecordIDs=selected.records.map(\.id);intent.libraryStorageIDs=selected.records.map(\.storageID)
            }
            if preview.kind == .project{
                guard let data=current.projectManifest else{throw Failure.invalid}
                let id=UUID();intent.planID=id;intent.planSHA256=Self.digest(data)
                try writeBytes(data,to:planURL(id))
            }
            // Old Native15 must reject the registry before the durable fence
            // grants any new irreversible semantics to this project identity.
            try enableRegistryDeletionFeature()
            try checkpoint("beforeIntent")
            try saveIntent(intent)
            NotificationCenter.default.post(name:.workplaceLocalProjectsDidChange,object:nil)
            try checkpoint("afterIntent")
            try finish(intent)
        }
    
        }
    }
    enum Outcome:Equatable,Sendable {case notStarted,pending,completed}
    func outcome(_ preview:Preview)throws->Outcome {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        return try LocalWorkDeletionFence.withRegistryAccess(registry){
            guard preview.namespace==namespace else{throw Failure.invalid}
            let key=Intent(namespace:namespace,kind:preview.kind,projectID:preview.projectID,documentID:preview.documentID)
            let path=intentURL(key);guard exists(path) else{return .notStarted}
            let value:Intent=try decode(path,maximum:4096)
            guard validIntent(value),value.namespace==namespace,value.kind==preview.kind,value.projectID==preview.projectID,value.documentID==preview.documentID else{throw Failure.invalid}
            return value.completed ? .completed:.pending
        }
    
        }
    }
    /// Explicit startup/retry hook. Only previously confirmed pending intents are
    /// replayed; historical trash is never scanned, migrated or purged.
    func resumePending()throws {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry) {
            let ledger=LocalWorkDeletionFence.ledger(registry)
            guard exists(ledger) else{return};try safe(ledger,directory:true)
            let all=try directChildren(ledger).sorted{$0.lastPathComponent<$1.lastPathComponent}
            guard all.count<=10_000 else{throw Failure.tooLarge}
            for path in all{guard path.pathExtension=="json",path.lastPathComponent.hasPrefix("project-") || path.lastPathComponent.hasPrefix("document-") || path.lastPathComponent.hasPrefix("scope-plan-") else{throw Failure.invalid}}
            var scopePlanProjectIDs=Set<UUID>()
            var scopePlans:[UUID:(projectID:UUID,sha256:String)]=[:]
            for path in all where path.lastPathComponent.hasPrefix("scope-plan-") {
                let id=String(path.deletingPathExtension().lastPathComponent.dropFirst("scope-plan-".count))
                guard let planID=UUID(uuidString:id),planID.uuidString==id else{throw Failure.invalid}
                let manifest:ProjectManifest=try decode(path,maximum:16*1024*1024)
                guard manifest.version==1,manifest.namespace==namespace,
                      manifest.entries.count<=100_000 else{throw Failure.invalid}
                scopePlanProjectIDs.insert(manifest.projectID)
                scopePlans[planID]=(manifest.projectID,Self.digest(try bytes(path,maximum:16*1024*1024)))
            }
            let paths=all.filter{!$0.lastPathComponent.hasPrefix("scope-plan-")}
            guard paths.count<=10_000 else{throw Failure.tooLarge}
            var pending:[Intent]=[]
            // Classify the entire ledger before any replay. A final foreign-root
            // project marker can only deny reuse of its ID; it never proves
            // ownership or authorizes cleanup under this container's root.
            for path in paths {
                let intent:Intent=try decode(path,maximum:4096)
                guard validIntent(intent),path==intentURL(intent),
                      (intent.kind == .project)==(intent.documentID==nil) else{throw Failure.invalid}
                if intent.namespace != namespace {
                    try validateDenyOnlyProjectMarker(intent,path:path,scopePlanProjectIDs:scopePlanProjectIDs)
                }else if !intent.completed{
                    if intent.kind == .project,!intent.cleanupVerified {
                        guard let id=intent.planID,let plan=scopePlans[id],
                              plan.projectID==intent.projectID,plan.sha256==intent.planSHA256 else{throw Failure.invalid}
                    }
                    pending.append(intent)
                }
            }
            for intent in pending {
                try checkAuthorization()
                try checkedNamespace()
                try finish(intent)
            }
        }
    
        }
    }
    /// This is not a namespace migration. The original marker remains byte-for-
    /// byte intact and the presence fence continues to reject its project ID.
    /// Unrelated current-account metadata may be used only after current access
    /// and the absence of all target-ID data/references have been proved.
    private func validateDenyOnlyProjectMarker(_ value:Intent,path:URL,scopePlanProjectIDs:Set<UUID>)throws {
        try checkAuthorization()
        let current=support.appendingPathComponent("CineGeniusAccountWorkspace",isDirectory:true)
            .appendingPathComponent(accountKey,isDirectory:true).appendingPathComponent("LocalProjects",isDirectory:true)
        guard registry==current,registry.path==registry.resolvingSymlinksInPath().standardizedFileURL.path,
              value.kind == .project,value.documentID == nil,value.completed,value.cleanupVerified,
              value.planID == nil,value.planSHA256 == nil,value.libraryRecordIDs == nil,value.libraryStorageIDs == nil,
              value.namespace.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil else{throw Failure.invalid}
        let raw=try JSONSerialization.jsonObject(with:bytes(path,maximum:4096))
        let allowed:Set<String>=["version","requiredFeatures","namespace","kind","projectID","documentID","completed","cleanupVerified","planID","planSHA256","libraryRecordIDs","libraryStorageIDs"]
        guard let fields=raw as? [String:Any],Set(fields.keys).isSubset(of:allowed) else{throw Failure.invalid}
        // Include trashed entries: none may silently be restored or erased.
        guard try !registryIndex().projects.contains(where:{$0.id==value.projectID}) else{throw Failure.conflict}
        for name in ["project","continuity","transfers"] {
            guard try !strictMetadataPresence(namespaceRoot(name,value.projectID)) else{throw Failure.conflict}
        }
        try WorkplaceContinuityExportSessions.assertNoActive(accountKey:accountKey,projectID:value.projectID)
        try assertNoLibraryExports(value.projectID)
        for legacy in [support.appendingPathComponent("CineGeniusDesignPreview/GenieWork/"+value.projectID.uuidString),
                       support.appendingPathComponent("CineGeniusDesignPreview/LocalProjects/data/"+value.projectID.uuidString)] {
            guard try !strictMetadataPresence(legacy) else{throw Failure.unsupportedScope}
        }
        for name in ["teams-v1.json","personal-folders-v1.json","team-folders-v1.json"] {
            _ = try strictMetadataPresence(teams.appendingPathComponent(name))
        }
        guard try referenceCount(projectID:value.projectID,documentID:nil)==0 else{throw Failure.conflict}
        guard !scopePlanProjectIDs.contains(value.projectID) else{throw Failure.conflict}
        try checkAuthorization()
    }
    /// A new absence proof must not turn I/O, access failures, ENOTDIR or a
    /// symbolic ancestor into an empty scope. Inspect every existing ancestor.
    private func strictMetadataPresence(_ path:URL)throws->Bool {
        guard path.isFileURL,path.path==path.standardizedFileURL.path,
              path.path.hasPrefix(support.path+"/") else{throw Failure.invalid}
        try safe(support,directory:true)
        let relative=String(path.path.dropFirst(support.path.count+1)).split(separator:"/",omittingEmptySubsequences:false)
        guard !relative.isEmpty,relative.allSatisfy({!$0.isEmpty && $0 != "." && $0 != ".."}) else{throw Failure.invalid}
        var item=support
        for (position,part) in relative.enumerated() {
            item=item.appendingPathComponent(String(part))
            var info=stat()
            if Darwin.lstat(item.path,&info) != 0 {
                guard errno==ENOENT else{throw Failure.invalid}
                return false
            }
            guard item.path==item.resolvingSymlinksInPath().standardizedFileURL.path,info.st_uid==getuid(),
                  (info.st_mode&S_IFMT) != S_IFLNK else{throw Failure.invalid}
            if position < relative.count-1 {
                guard (info.st_mode&S_IFMT)==S_IFDIR else{throw Failure.invalid}
            }else{return true}
        }
        throw Failure.invalid
    }
    func native19ResumePendingForComparison()throws {
        return try operation { 
        try checkedNamespace();try checkAuthorization()
        try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry) {
            let ledger=LocalWorkDeletionFence.ledger(registry)
            guard exists(ledger) else{return};try safe(ledger,directory:true)
            let all=try directChildren(ledger)
            for path in all{guard path.pathExtension=="json",path.lastPathComponent.hasPrefix("project-") || path.lastPathComponent.hasPrefix("document-") || path.lastPathComponent.hasPrefix("scope-plan-") else{throw Failure.invalid}}
            let paths=all.filter{!$0.lastPathComponent.hasPrefix("scope-plan-")}
            guard paths.count<=10_000 else{throw Failure.tooLarge}
            for path in paths {
                let intent:Intent=try decode(path,maximum:4096)
                guard validIntent(intent),intent.namespace==namespace,path==intentURL(intent),
                      (intent.kind == .project)==(intent.documentID==nil) else{throw Failure.invalid}
                if !intent.completed{try finish(intent)}
            }
        }
    
        }
    }
    private func finish(_ original:Intent)throws {
        if original.kind == .project{return try withProjectArchiveLocks(original.projectID){try finishLocked(original)}}
        try finishLocked(original)
    }
    private func finishLocked(_ original:Intent)throws {
        try checkAuthorization()
        if original.kind == .project,original.cleanupVerified{
            guard try projectEntries(original.projectID).isEmpty,try referenceCount(projectID:original.projectID,documentID:nil)==0,try !registryIndex().projects.contains(where:{$0.id==original.projectID}) else{throw Failure.conflict}
            try finalize(original);return
        }
        let project=root(original.projectID)
        if original.kind == .project {
            try blockUnscopedLegacy(original.projectID)
            guard let id=original.planID,let digest=original.planSHA256 else{throw Failure.invalid}
            let path=planURL(id);let data=try bytes(path,maximum:16*1024*1024)
            guard Self.digest(data)==digest else{throw Failure.invalid}
            let manifest=try JSONDecoder().decode(ProjectManifest.self,from:data)
            guard manifest.version==1,manifest.namespace==namespace,manifest.projectID==original.projectID else{throw Failure.invalid}
            try purgeProject(manifest)
        }else if original.kind == .library{
            try finishLibrary(original)
        }else if let documentID=original.documentID {
            try blockUnsupportedDocumentScopes(original.projectID)
            try removeTree(project.appendingPathComponent("ScreenplayAnalysis",isDirectory:true).appendingPathComponent(documentID.uuidString,isDirectory:true))
            let management=project.appendingPathComponent("ScreenplayAnalysis/document-management-v1.json")
            if exists(management) {
                var value:Management=try decode(management,maximum:256*1024)
                guard value.version==1 else{throw Failure.invalid}
                if value.records.removeValue(forKey:documentID.uuidString) != nil {try write(value,to:management)}
            }
            let personal=project.appendingPathComponent("PersonalDispo/personal-dispos-v1.json")
            if exists(personal) {
                var value:Personal=try decode(personal,maximum:WorkplacePersonalDispoStore.maximumBytes)
                guard value.projectID==original.projectID else{throw Failure.invalid}
                try WorkplacePersonalDispoStore.validateEnvelope(version:value.version,state:value.state,projectID:original.projectID)
                let next=value.state.excludingDocuments([documentID])
                if next != value.state {guard next.revision<Int.max else{throw Failure.invalid};value.state=next;value.state.revision += 1;try write(value,to:personal)}
            }
            let today=project.appendingPathComponent("TodaySelection/selection-v1.json")
            if exists(today) {
                let value:Today=try decode(today,maximum:32*1024)
                guard value.version==1,value.projectID==original.projectID else{throw Failure.invalid}
                if value.selection.sourceDraftID==documentID{try fm.removeItem(at:today)}
            }
            let analysis=project.appendingPathComponent("AnalysisFolders/index-v1.json")
            if exists(analysis) {
                var value:WorkplaceAnalysisFoldersIndex=try decode(analysis,maximum:2*1024*1024)
                _ = try value.validated();let before=value
                for i in value.folders.indices {
                    value.folders[i].documentIDs.removeAll{$0==documentID}
                    value.folders[i].publicationReferences?.removeAll{$0.sourceDraftID==documentID}
                }
                if value != before {guard value.revision<Int.max else{throw Failure.invalid};value.revision += 1;_ = try value.validated();try write(value,to:analysis)}
            }
        }else{throw Failure.invalid}
        if original.kind != .library{try cleanLocalReferences(projectID:original.projectID,documentID:original.documentID)}
        if original.kind == .project {
            var index=try registryIndex()
            if index.projects.contains(where:{$0.id==original.projectID}) {
                guard index.revision<Int.max else{throw Failure.invalid}
                index.projects.removeAll{$0.id==original.projectID}
                if index.currentProjectID==original.projectID{index.currentProjectID=nil}
                index.revision += 1;guard index.valid else{throw Failure.invalid}
                try write(index,to:registry.appendingPathComponent("projects-v1.json"))
            }
        }
        try finalize(original)
    }
    private func finalize(_ original:Intent)throws {
        try checkpoint("beforeCompletion")
        var finishing=original;finishing.cleanupVerified=true;try saveIntent(finishing)
        if let id=original.planID{
            let path=planURL(id)
            if exists(path){guard let digest=original.planSHA256,Self.digest(try bytes(path,maximum:16*1024*1024))==digest else{throw Failure.invalid};try checkAuthorization();try fm.removeItem(at:path);try syncDirectory(path.deletingLastPathComponent())}
        }
        if original.kind == .project{try clearProjectPlans(original.projectID)}
        var complete=finishing;complete.completed=true;complete.libraryRecordIDs=nil;complete.libraryStorageIDs=nil;complete.planID=nil;complete.planSHA256=nil;try saveIntent(complete)
        NotificationCenter.default.post(name:.workplaceLocalProjectsDidChange,object:nil)
    }
    private func snapshot(kind:Kind,projectID:UUID,documentID:UUID?,index:WorkplaceLocalProjectIndex)throws->Preview {
        guard index.activeProjects.contains(where:{$0.id==projectID}),(kind == .project)==(documentID==nil) else{throw Failure.conflict}
        if kind != .library{try blockUnscopedLegacy(projectID)}
        if kind == .document {
            try blockUnsupportedDocumentScopes(projectID)
            guard let documentID else{throw Failure.invalid}
            let current=try source(projectID:projectID,documentID:documentID)
            guard !current.isTrashed,current.effectiveDocumentType == .callSheet,current.workspace?.productionTemplate == nil else{throw Failure.conflict}
            try preflightDocumentMetadata(projectID)
        }
        let library=kind == .library ? try librarySelection(projectID:projectID,documentID:documentID!):nil
        let tree=try inventory(root(projectID));let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        var projectData:Data?;var photos=0,payloads=0,extraFiles=0,extraBytes=0
        var binding=Data(tree.digest.utf8);binding.append(try encoder.encode(index))
        if kind == .project{
            try validateShotmaker(projectID)
            try validateContinuity(projectID,photos:&photos,payloads:&payloads)
            let entries=try projectEntries(projectID)
            let manifest=ProjectManifest(namespace:namespace,projectID:projectID,entries:entries)
            let data=try encoder.encode(manifest);guard data.count<=16*1024*1024 else{throw Failure.tooLarge}
            projectData=data;binding.append(data)
            for entry in entries where entry.namespace != "project" && !entry.directory{extraFiles+=1;extraBytes+=entry.bytes}
        }
        for name in ["teams-v1.json","team-folders-v1.json","personal-folders-v1.json"] {
            let path=teams.appendingPathComponent(name)
            binding.append(Data(name.utf8))
            if exists(path){binding.append(try bytes(path,maximum:12*1024*1024))}else{binding.append(0)}
        }
        let refs=kind == .library ? 0:try referenceCount(projectID:projectID,documentID:documentID)
        return Preview(namespace:namespace,projectID:projectID,documentID:documentID,kind:kind,registryRevision:index.revision,
                       fingerprint:Self.digest(binding),fileCount:tree.files+extraFiles,byteCount:tree.bytes+extraBytes,planCount:tree.plans,documentCount:library?.records.count ?? tree.documents,localReferenceCount:kind == .library ? 0:refs,photoCount:photos,transferPayloadCount:payloads,projectManifest:projectData)
    }
    private func librarySelection(projectID:UUID,documentID:UUID)throws->LibrarySelection {
        let library=root(projectID).appendingPathComponent("DocumentsLibrary",isDirectory:true)
        let index:WorkplacePrototypeDocumentsIndex=try decode(library.appendingPathComponent("index-v1.json"),maximum:WorkplacePrototypeDocumentsIndex.maximumIndexBytes)
        guard index.valid,index.revision<Int.max,let record=index.records.first(where:{$0.id==documentID}) else{throw Failure.conflict}
        let selected=record.id==record.familyID ? index.records.filter{$0.familyID==record.familyID}:[record]
        for value in selected {
            try LocalWorkDeletionFence.assertReferenceActive(registry:registry,projectID:projectID,documentID:value.id)
            // The shared UUID fence is never allowed to disable an unrelated
            // floorplan/source with an accidentally duplicated identity.
            guard !exists(root(projectID).appendingPathComponent("ScreenplayAnalysis/"+value.id.uuidString)),
                  !exists(root(projectID).appendingPathComponent("FloorPlans/"+value.id.uuidString+".json")) else{throw Failure.unsupportedScope}
            let original=library.appendingPathComponent("originals/"+value.storageID.uuidString+".pdf")
            let data=try bytes(original,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes)
            guard data.count==value.byteCount,Self.digest(data)==value.sha256 else{throw Failure.invalid}
        }
        // Active share sessions contain copies outside the immutable index. Close
        // them first; do not guess which other version owns a session filename.
        let exports=library.appendingPathComponent("exports",isDirectory:true)
        if exists(exports){
            try safe(exports,directory:true)
            guard let entries=fm.enumerator(atPath:exports.path) else{throw Failure.invalid}
            for case let relative as String in entries {
                let path=try enumeratedEntry(relative,under:exports)
                var info=stat();guard Darwin.lstat(path.path,&info)==0 else{throw Failure.invalid}
                if (info.st_mode&S_IFMT)==S_IFDIR{try safe(path,directory:true)}
                else{try safe(path,directory:false);guard path.lastPathComponent==".lease" else{throw Failure.unsupportedScope}}
            }
        }
        return LibrarySelection(index:index,records:selected.sorted{$0.id.uuidString<$1.id.uuidString})
    }
    private func finishLibrary(_ intent:Intent)throws {
        guard let target=intent.documentID,let ids=intent.libraryRecordIDs,let storage=intent.libraryStorageIDs,
              !ids.isEmpty,ids.count<=WorkplacePrototypeDocumentsIndex.maximumDocuments,ids.count==storage.count,
              Set(ids).count==ids.count,Set(storage).count==storage.count,ids.contains(target) else{throw Failure.invalid}
        let library=root(intent.projectID).appendingPathComponent("DocumentsLibrary",isDirectory:true)
        let path=library.appendingPathComponent("index-v1.json")
        if !exists(path){
            // A parent project cascade may already have removed the entire tree.
            guard !exists(library) else{throw Failure.invalid};return
        }
        var index:WorkplacePrototypeDocumentsIndex=try decode(path,maximum:WorkplacePrototypeDocumentsIndex.maximumIndexBytes)
        guard index.valid else{throw Failure.invalid}
        for (id,storageID) in zip(ids,storage) {
            let file=library.appendingPathComponent("originals/"+storageID.uuidString+".pdf")
            if let record=index.records.first(where:{$0.id==id}) {
                guard record.storageID==storageID else{throw Failure.conflict}
                if exists(file){let data=try bytes(file,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes);guard data.count==record.byteCount,Self.digest(data)==record.sha256 else{throw Failure.invalid};try fm.removeItem(at:file)}
            }else{guard !exists(file) else{throw Failure.invalid}}
        }
        let before=index
        index.records.removeAll{ids.contains($0.id)}
        guard index.valid else{throw Failure.conflict}
        if index != before {guard index.revision<Int.max else{throw Failure.invalid};index.revision += 1;try write(index,to:path)}
    }
    private func preflightDocumentMetadata(_ projectID:UUID)throws {
        let project=root(projectID)
        let personal=project.appendingPathComponent("PersonalDispo/personal-dispos-v1.json")
        if exists(personal) {
            let value:Personal=try decode(personal,maximum:WorkplacePersonalDispoStore.maximumBytes)
            guard value.projectID==projectID,value.state.revision<Int.max else{throw Failure.invalid}
            try WorkplacePersonalDispoStore.validateEnvelope(version:value.version,state:value.state,projectID:projectID)
        }
        let today=project.appendingPathComponent("TodaySelection/selection-v1.json")
        if exists(today) {
            let value:Today=try decode(today,maximum:32*1024)
            guard value.version==1,value.projectID==projectID else{throw Failure.invalid}
            _ = try value.selection.validated()
        }
        let analysis=project.appendingPathComponent("AnalysisFolders/index-v1.json")
        if exists(analysis) {
            let value:WorkplaceAnalysisFoldersIndex=try decode(analysis,maximum:2*1024*1024)
            _ = try value.validated();guard value.revision<Int.max else{throw Failure.invalid}
        }
    }
    private func source(projectID:UUID,documentID:UUID)throws->WorkplaceScreenplayDraft {
        let folder=root(projectID).appendingPathComponent("ScreenplayAnalysis",isDirectory:true)
        var value:WorkplaceScreenplayDraft=try decode(folder.appendingPathComponent(documentID.uuidString+"/draft.json"),maximum:12*1024*1024)
        guard value.id==documentID,value.management==nil else{throw Failure.invalid}
        let management=folder.appendingPathComponent("document-management-v1.json")
        if exists(management){let records:Management=try decode(management,maximum:256*1024);guard records.version==1 else{throw Failure.invalid};value.management=records.records[documentID.uuidString]}
        guard value.management?.sourceSHA256 == nil || value.management?.sourceSHA256 == value.document.sha256,
              Self.digest(try bytes(folder.appendingPathComponent(documentID.uuidString+"/original"),maximum:20*1024*1024))==value.document.sha256 else{throw Failure.invalid}
        return value
    }
    private func cleanLocalReferences(projectID:UUID,documentID:UUID?)throws {
        func selected(_ link:WorkplaceSmallTeamDocumentLink)->Bool {link.projectID==projectID && (documentID==nil || link.documentID==documentID)}
        let teamFile=teams.appendingPathComponent("teams-v1.json")
        if exists(teamFile) {
            var value:WorkplaceSmallTeamsIndex=try decode(teamFile,maximum:WorkplaceSmallTeamsArchive.maximumBytes)
            guard value.valid,value.accountKey==accountKey else{throw Failure.invalid};let before=value
            for i in value.teams.indices{value.teams[i].documentLinks.removeAll(where:selected)}
            if value != before{guard value.revision<Int.max else{throw Failure.invalid};value.revision += 1;try write(value,to:teamFile)}
        }
        for name in ["team-folders-v1.json","personal-folders-v1.json"] {
            let file=teams.appendingPathComponent(name);guard exists(file) else{continue}
            var value:WorkplaceSmallTeamFoldersIndex=try decode(file,maximum:WorkplaceSmallTeamFoldersArchive.maximumBytes)
            guard value.valid,value.accountKey==accountKey else{throw Failure.invalid};let before=value
            value.personalLinks.removeAll(where:selected)
            value.placements.removeAll {placement in
                let parts=placement.documentLinkID.split(separator:"|",omittingEmptySubsequences:false)
                return parts.count==3 && UUID(uuidString:String(parts[1]))==projectID && (documentID==nil || UUID(uuidString:String(parts[2]))==documentID)
            }
            if value != before{guard value.revision<Int.max else{throw Failure.invalid};value.revision += 1;guard value.valid else{throw Failure.invalid};try write(value,to:file)}
        }
    }
    private func referenceCount(projectID:UUID,documentID:UUID?)throws->Int {
        var count=0
        func matches(_ link:WorkplaceSmallTeamDocumentLink)->Bool {link.projectID==projectID && (documentID==nil || link.documentID==documentID)}
        let file=teams.appendingPathComponent("teams-v1.json")
        if exists(file){let value:WorkplaceSmallTeamsIndex=try decode(file,maximum:WorkplaceSmallTeamsArchive.maximumBytes);guard value.valid,value.accountKey==accountKey else{throw Failure.invalid};count += value.teams.flatMap(\.documentLinks).filter(matches).count}
        for name in ["personal-folders-v1.json","team-folders-v1.json"] {
            let path=teams.appendingPathComponent(name)
            if exists(path){let value:WorkplaceSmallTeamFoldersIndex=try decode(path,maximum:WorkplaceSmallTeamFoldersArchive.maximumBytes);guard value.valid,value.accountKey==accountKey,value.revision<Int.max else{throw Failure.invalid};count += value.personalLinks.filter(matches).count}
        }
        return count
    }
    private func blockUnscopedLegacy(_ projectID:UUID)throws {
        // These older stores carry a project UUID but no account provenance.
        // Never guess ownership or erase them as part of an account-bound cascade.
        var paths=[support.appendingPathComponent("CineGeniusDesignPreview/GenieWork/"+projectID.uuidString)]
        let legacyProject=support.appendingPathComponent("CineGeniusDesignPreview/LocalProjects/data/"+projectID.uuidString,isDirectory:true)
        if legacyProject.standardizedFileURL != root(projectID).standardizedFileURL {paths.append(legacyProject)}
        for path in paths where exists(path) {throw Failure.unsupportedScope}
    }
    private func blockUnsupportedDocumentScopes(_ id:UUID)throws {
        // Opaque personal pins and generated multi-source reports need a typed
        // reference transform; whole-container deletion would erase unrelated work.
        for name in ["PersonalContext","GenieWork","GenieReports"] where exists(root(id).appendingPathComponent(name)) {throw Failure.unsupportedScope}
    }
    private func registryIndex()throws->WorkplaceLocalProjectIndex {
        let value:WorkplaceLocalProjectIndex=try decode(registry.appendingPathComponent("projects-v1.json"),maximum:1024*1024)
        guard value.valid else{throw Failure.invalid};return value
    }
    private func clearProjectPlans(_ projectID:UUID)throws {
        let ledger=LocalWorkDeletionFence.ledger(registry)
        for path in try directChildren(ledger) where path.lastPathComponent.hasPrefix("scope-plan-"){
            let suffix=String(path.deletingPathExtension().lastPathComponent.dropFirst("scope-plan-".count))
            guard path.pathExtension=="json",UUID(uuidString:suffix)?.uuidString==suffix else{throw Failure.invalid}
            let manifest:ProjectManifest=try decode(path,maximum:16*1024*1024)
            guard manifest.version==1,manifest.namespace==namespace else{throw Failure.invalid}
            if manifest.projectID==projectID{try checkAuthorization();try fm.removeItem(at:path);try syncDirectory(ledger)}
        }
    }
    private func validIntent(_ value:Intent)->Bool{
        value.version==2 && value.requiredFeatures==["permanent-work-delete-v1"]
        && ((value.kind == .project)==(value.documentID == nil))
        && ((value.planID == nil)==(value.planSHA256 == nil))
        && (value.kind == .project ? (value.completed || value.planID != nil):(value.planID == nil))
        && (value.planSHA256.map{$0.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil} ?? true)
    }
    private func enableRegistryDeletionFeature()throws {
        var index=try registryIndex()
        if index.version==2{return}
        guard index.version==1,index.revision<Int.max else{throw Failure.invalid}
        index.version=2;index.requiredFeatures=["permanent-work-delete-v1"];index.revision+=1
        guard index.valid else{throw Failure.invalid}
        try write(index,to:registry.appendingPathComponent("projects-v1.json"))
    }
    private func planURL(_ id:UUID)->URL {LocalWorkDeletionFence.ledger(registry).appendingPathComponent("scope-plan-"+id.uuidString+".json")}
    private func namespaceRoot(_ name:String,_ id:UUID)throws->URL {
        switch name {
        case "project":return root(id)
        case "continuity":return registry.deletingLastPathComponent().appendingPathComponent("Continuity",isDirectory:true).appendingPathComponent(id.uuidString,isDirectory:true)
        case "transfers":return registry.deletingLastPathComponent().appendingPathComponent("ContinuityTransfers",isDirectory:true).appendingPathComponent(id.uuidString,isDirectory:true)
        default:throw Failure.invalid
        }
    }
    private func validateShotmaker(_ id:UUID)throws {
        // An uncertain online folder mutation must be reconciled or explicitly
        // abandoned before its durable local journal may be removed.
        guard !exists(root(id).appendingPathComponent("Shotmaker/pending-folder-create-v1.json")) else{throw Failure.unsupportedScope}
        guard try !ShotmakerTransferStore.hasUnresolved(projectRoot:root(id),accountID:accountID,projectID:id) else{throw Failure.unsupportedScope}
        let path=root(id).appendingPathComponent("Shotmaker/index-v1.json")
        guard exists(path) else{return}
        let value=try ShotmakerArchive.decode(bytes(path,maximum:64_000_000))
        guard value.projectID == id,WorkplaceSmallTeamsArchive.key(value.ownerID) == accountKey else{throw Failure.invalid}
    }
    private func validateContinuity(_ id:UUID,photos:inout Int,payloads:inout Int)throws {
        try WorkplaceContinuityExportSessions.assertNoActive(accountKey:accountKey,projectID:id)
        try assertNoLibraryExports(id)
        let media=try namespaceRoot("continuity",id).appendingPathComponent("index-v1.json")
        if exists(media){let value:WorkplaceContinuityIndex=try decodeContinuity(media,maximum:WorkplaceContinuityLimits.maximumIndexBytes);guard value.valid,value.accountKey==accountKey,value.projectID==id else{throw Failure.invalid};photos=value.photos.count}
        let queue=try namespaceRoot("transfers",id).appendingPathComponent("index-v1.json")
        if exists(queue){let value:WorkplaceContinuityTransferIndex=try decodeContinuity(queue,maximum:WorkplaceContinuityTransferLimits.maximumIndexBytes);guard value.valid,value.accountKey==accountKey,value.projectID==id,WorkplaceContinuityDeletionPolicy.transfersSettled(value) else{throw Failure.unsupportedScope};payloads=value.jobs.count}
    }
    private func assertNoLibraryExports(_ id:UUID)throws {
        let exports=root(id).appendingPathComponent("DocumentsLibrary/exports",isDirectory:true)
        guard exists(exports) else{return};try safe(exports,directory:true)
        guard let iterator=fm.enumerator(atPath:exports.path) else{throw Failure.invalid}
        var count=0
        for case let relative as String in iterator{
            let path=try enumeratedEntry(relative,under:exports)
            count+=1;guard count<=20_000 else{throw Failure.tooLarge}
            var info=stat();guard Darwin.lstat(path.path,&info)==0 else{throw Failure.invalid}
            try safe(path,directory:(info.st_mode&S_IFMT)==S_IFDIR)
            if path.lastPathComponent==".lease"{
                let fd=Darwin.open(path.path,O_RDONLY|O_NOFOLLOW);guard fd>=0 else{throw Failure.invalid};defer{Darwin.close(fd)}
                guard permanentLocalDeletionFlock(fd,LOCK_EX|LOCK_NB)==0 else{throw Failure.unsupportedScope}
                _ = permanentLocalDeletionFlock(fd,LOCK_UN)
            }
        }
    }
    private func projectEntries(_ id:UUID)throws->[ProjectEntry] {
        var result:[ProjectEntry]=[];var total=0
        for namespace in ["project","continuity","transfers"]{
            let base=try namespaceRoot(namespace,id);guard exists(base) else{continue}
            func walk(_ path:URL,_ components:[String])throws {
                try checkAuthorization();var info=stat();guard Darwin.lstat(path.path,&info)==0 else{throw Failure.invalid}
                let directory=(info.st_mode&S_IFMT)==S_IFDIR;try safe(path,directory:directory)
                guard components.allSatisfy({!$0.isEmpty && $0 != "." && $0 != ".." && !$0.contains("/")}),info.st_size>=0 else{throw Failure.invalid}
                if namespace=="project",components.count==1{guard directory,["FloorPlans","Shotmaker","ScreenplayAnalysis","AdvanceCallSheets","DocumentsLibrary","Workspace","PersonalDispo","TodaySelection","PersonalContext","AnalysisFolders","GenieWork","GenieReports"].contains(components[0]) else{throw Failure.unsupportedScope}}
                if namespace != "project",!components.isEmpty{
                    if components.count==1{let name=components[0];let suffix=String(name.dropFirst("index-pending-".count));let pending=name.hasPrefix("index-pending-") && UUID(uuidString:suffix)?.uuidString.lowercased()==suffix
                        guard (directory && name=="objects") || (!directory && (["index-v1.json",namespace=="transfers" ? "transfers.lock":"continuity.lock"].contains(name) || (namespace=="continuity" && name=="deletion-v1.json") || pending)) else{throw Failure.unsupportedScope}
                    }else if components.count==2{guard components[0]=="objects",directory,UUID(uuidString:components[1])?.uuidString.lowercased()==components[1] else{throw Failure.invalid}}
                    else{guard components.count==3,components[0]=="objects",!directory,(namespace=="transfers" ? ["payload"]:["original","thumbnail.jpg"]).contains(components[2]) else{throw Failure.invalid}}
                }
                let count=directory ? 0:Int(info.st_size)
                guard count<=64*1024*1024,result.count<100_000,total<=3*1024*1024*1024-count else{throw Failure.tooLarge}
                total+=count
                result.append(.init(namespace:namespace,path:components,directory:directory,device:UInt64(info.st_dev),inode:UInt64(info.st_ino),bytes:count,sha256:directory ? nil:Self.digest(try bytes(path,maximum:64*1024*1024))))
                if directory{for child in try directChildren(path).sorted(by:{$0.lastPathComponent<$1.lastPathComponent}){try walk(child,components+[child.lastPathComponent])}}
            }
            try walk(base,[])
        }
        return result.sorted{$0.key<$1.key}
    }
    private func withProjectArchiveLocks<T>(_ id:UUID,_ action:()throws->T)throws->T {
        var descriptors:[Int32]=[]
        defer{for fd in descriptors.reversed(){_ = permanentLocalDeletionFlock(fd,LOCK_UN);Darwin.close(fd)}}
        let transfer=try namespaceRoot("transfers",id),continuity=try namespaceRoot("continuity",id)
        let referenceLocks=["personal-folders.lock","teams-folders.lock","teams.lock"].map{teams.appendingPathComponent($0)}
        for path in [registry.appendingPathComponent("registry.lock")]+referenceLocks+[transfer.appendingPathComponent("transfers.lock"),continuity.appendingPathComponent("continuity.lock")] where exists(path){
            try safe(path,directory:false);let fd=Darwin.open(path.path,O_RDWR|O_NOFOLLOW)
            guard fd>=0 else{throw Failure.invalid};descriptors.append(fd)
            guard permanentLocalDeletionFlock(fd,LOCK_EX|LOCK_NB)==0 else{throw Failure.conflict}
        }
        return try action()
    }
    private func purgeProject(_ manifest:ProjectManifest)throws {
        guard manifest.entries.count<=100_000,Set(manifest.entries.map(\.key)).count==manifest.entries.count else{throw Failure.invalid}
        let approved=Dictionary(uniqueKeysWithValues:manifest.entries.map{($0.key,$0)})
        // Partial retries accept missing approved entries, never newly appearing
        // files or a replacement inode, even under an unchanged filename.
        for current in try projectEntries(manifest.projectID){guard approved[current.key]==current else{throw Failure.conflict}}
        try checkpoint("beforeProjectBytes")
        for namespace in ["transfers","continuity","project"]{
            let base=try namespaceRoot(namespace,manifest.projectID)
            let selected=manifest.entries.filter{$0.namespace==namespace}.sorted{a,b in a.path.count != b.path.count ? a.path.count>b.path.count:a.key<b.key}
            for entry in selected{
                try checkAuthorization();var path=base;for component in entry.path{guard component != ".",component != "..",!component.contains("/") else{throw Failure.invalid};path.appendPathComponent(component)}
                guard exists(path) else{continue}
                var info=stat();guard Darwin.lstat(path.path,&info)==0,UInt64(info.st_dev)==entry.device,UInt64(info.st_ino)==entry.inode else{throw Failure.conflict}
                try safe(path,directory:entry.directory)
                if !entry.directory{guard Int(info.st_size)==entry.bytes,Self.digest(try bytes(path,maximum:64*1024*1024))==entry.sha256 else{throw Failure.conflict}}
                let parent=path.deletingLastPathComponent();try safe(parent,directory:true)
                let fd=Darwin.open(parent.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw Failure.invalid};defer{Darwin.close(fd)}
                var at=stat();guard Darwin.fstatat(fd,path.lastPathComponent,&at,AT_SYMLINK_NOFOLLOW)==0,UInt64(at.st_dev)==entry.device,UInt64(at.st_ino)==entry.inode else{throw Failure.conflict}
                guard Darwin.unlinkat(fd,path.lastPathComponent,entry.directory ? AT_REMOVEDIR:0)==0,Darwin.fsync(fd)==0 else{throw Failure.invalid}
                try checkpoint("afterProjectEntry")
            }
        }
        guard try projectEntries(manifest.projectID).isEmpty else{throw Failure.conflict}
    }
    private func syncDirectory(_ path:URL)throws {let fd=Darwin.open(path.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw Failure.invalid};defer{Darwin.close(fd)};guard Darwin.fsync(fd)==0 else{throw Failure.invalid}}
    private func writeBytes(_ data:Data,to path:URL)throws {
        try checkAuthorization();try PrivatePlanFiles.directory(path.deletingLastPathComponent())
        guard !exists(path) else{throw Failure.conflict}
        #if os(iOS)
        try data.write(to:path,options:[.atomic,.completeFileProtection])
        #else
        try data.write(to:path,options:.atomic)
        #endif
        try PrivatePlanFiles.protect(path);let fd=Darwin.open(path.path,O_RDONLY|O_NOFOLLOW);guard fd>=0 else{throw Failure.invalid};defer{Darwin.close(fd)};guard Darwin.fsync(fd)==0 else{throw Failure.invalid};try syncDirectory(path.deletingLastPathComponent())
    }
    private func root(_ id:UUID)->URL {registry.appendingPathComponent("data",isDirectory:true).appendingPathComponent(id.uuidString,isDirectory:true)}
    private func intentURL(_ value:Intent)->URL {
        if let id=value.documentID{return LocalWorkDeletionFence.documentIntent(registry,value.projectID,id)}
        return LocalWorkDeletionFence.projectIntent(registry,value.projectID)
    }
    private func saveIntent(_ value:Intent)throws {
        let ledger=LocalWorkDeletionFence.ledger(registry)
        try PrivatePlanFiles.directory(ledger);try write(value,to:intentURL(value))
    }
    private func checkedNamespace()throws {
        try checkAuthorization()
        let accountRoot=support.appendingPathComponent("CineGeniusAccountWorkspace",isDirectory:true).appendingPathComponent(accountKey,isDirectory:true).appendingPathComponent("LocalProjects",isDirectory:true)
        let preview=support.appendingPathComponent("CineGeniusDesignPreview/LocalProjects",isDirectory:true)
        guard registry==accountRoot || registry==preview,registry.path==registry.resolvingSymlinksInPath().standardizedFileURL.path else{throw Failure.invalid}
    }
    /// Foundation may vend /private aliases for a canonical URL root. Only
    /// enumerator-relative names are reconstructed; safe() still rejects actual
    /// symlinks, noncanonical ancestors, special files and multiply linked leaves.
    private func enumeratedEntry(_ relative:String,under parent:URL)throws->URL {
        let components=relative.split(separator:"/",omittingEmptySubsequences:false)
        guard !relative.hasPrefix("/"),!relative.contains("\\"),!components.isEmpty,
              components.allSatisfy({!$0.isEmpty && $0 != "." && $0 != ".."}) else{throw Failure.invalid}
        return components.reduce(parent){$0.appendingPathComponent(String($1))}
    }
    private func directChildren(_ parent:URL)throws->[URL] {
        try safe(parent,directory:true)
        return try fm.contentsOfDirectory(atPath:parent.path).map{name in
            guard !name.contains("/") else{throw Failure.invalid}
            return try enumeratedEntry(name,under:parent)
        }
    }
    private func inventory(_ path:URL)throws->Tree {
        guard exists(path) else{return Tree(digest:Self.digest(Data()),files:0,bytes:0,plans:0,documents:0)}
        try safe(path,directory:true)
        guard let iterator=fm.enumerator(atPath:path.path) else{throw Failure.invalid}
        var pieces:[String]=[],count=0,total=0,plans=0,documents=0
        for case let relative as String in iterator {
            let item=try enumeratedEntry(relative,under:path)
            var info=stat();guard Darwin.lstat(item.path,&info)==0 else{throw Failure.invalid}
            if (info.st_mode&S_IFMT)==S_IFDIR {try safe(item,directory:true);continue}
            try safe(item,directory:false)
            count += 1;guard count<=10_000,info.st_size>=0,info.st_size<=64*1024*1024 else{throw Failure.tooLarge}
            total += Int(info.st_size);guard total<=512*1024*1024 else{throw Failure.tooLarge}
            pieces.append(relative+"|"+Self.digest(try bytes(item,maximum:64*1024*1024)))
            if relative.hasPrefix("FloorPlans/"),item.pathExtension=="json"{plans += 1}
            if relative == "Shotmaker/index-v1.json"{documents += try ShotmakerArchive.decode(bytes(item,maximum:64_000_000)).documents.count}
            if item.lastPathComponent=="original",relative.hasPrefix("ScreenplayAnalysis/"){documents += 1}
            if relative.hasPrefix("DocumentsLibrary/originals/"),item.pathExtension=="pdf"{documents += 1}
        }
        return Tree(digest:Self.digest(Data(pieces.sorted().joined(separator:"\n").utf8)),files:count,bytes:total,plans:plans,documents:documents)
    }
    private func removeTree(_ path:URL)throws {
        guard exists(path) else{return}
        _ = try inventory(path) // rejects symlinks, hardlinks and unexpected file types before recursion
        try checkAuthorization();try fm.removeItem(at:path)
    }
    private func exists(_ path:URL)->Bool {var info=stat();return Darwin.lstat(path.path,&info)==0}
    private func safe(_ path:URL,directory:Bool)throws {
        var info=stat();guard Darwin.lstat(path.path,&info)==0,path.path==path.standardizedFileURL.path,
              path.path==path.resolvingSymlinksInPath().standardizedFileURL.path,info.st_uid==getuid(),
              directory ? (info.st_mode&S_IFMT)==S_IFDIR:((info.st_mode&S_IFMT)==S_IFREG && info.st_nlink==1) else{throw Failure.invalid}
    }
    private func bytes(_ path:URL,maximum:Int)throws->Data {
        try safe(path,directory:false);let size=try path.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? Int.max
        guard size>=0,size<=maximum else{throw Failure.tooLarge};let data=try Data(contentsOf:path);guard data.count==size else{throw Failure.conflict};return data
    }
    /// Known old archives omit fields that the current decoder intentionally
    /// defaults. Permit only those exact empty defaults, never unknown fields.
    private func decodeContinuity<T:Codable>(_ path:URL,maximum:Int)throws->T {
        let data=try bytes(path,maximum:maximum),value=try JSONDecoder().decode(T.self,from:data)
        let before=try JSONSerialization.jsonObject(with:data),after=try JSONSerialization.jsonObject(with:JSONEncoder().encode(value))
        let schema=(before as? [String:Any])?["schemaVersion"] as? Int
        func equivalent(_ a:Any,_ b:Any,_ position:[String])throws->Bool {
            guard position.count<32 else{throw Failure.invalid}
            if let a=a as? [String:Any],let b=b as? [String:Any]{
                guard Set(a.keys).isSubset(of:Set(b.keys)) else{return false}
                for (key,value) in b{
                    if let previous=a[key]{if try !equivalent(previous,value,position+[key]){return false}}
                    else{
                        let emptyArray=(value as? [Any])?.isEmpty==true
                        let rootDefaults=["requiredFeatures","deletedCategoryIDs","deletedFolderIDs","deletedSeriesIDs","deletedPhotoIDs","deletedItemIDs"]
                        let allowed=(position.isEmpty && rootDefaults.contains(key) && emptyArray)
                            || (position.isEmpty && key=="organization" && schema==1)
                            || (position==["organization"] && key=="episodes" && emptyArray)
                            || (position==["organization"] && key=="departmentTargets" && (value as? [String:Any])?.isEmpty==true)
                            || (position==["organization","categories","[]"] && key=="departmentIDs" && emptyArray)
                            || (position==["organization","folders","[]"] && key=="kind" && (value as? String)=="record")
                            || (position==["photos","[]"] && key=="caption" && (value as? String)=="")
                        guard allowed else{return false}
                    }
                }
                return true
            }
            if let a=a as? [Any],let b=b as? [Any]{guard a.count==b.count else{return false};for (x,y) in zip(a,b){if try !equivalent(x,y,position+["[]"]){return false}};return true}
            return (a as? NSObject)?.isEqual(b)==true
        }
        guard try equivalent(before,after,[]) else{throw Failure.unsupportedScope}
        return value
    }
    private func decode<T:Codable>(_ path:URL,maximum:Int)throws->T {
        let data=try bytes(path,maximum:maximum),value=try JSONDecoder().decode(T.self,from:data)
        let encoded=try JSONEncoder().encode(value)
        // A version that this frozen model would silently drop is a blocked
        // scope, never permission to rewrite another document's unknown fields.
        guard let before=try JSONSerialization.jsonObject(with:data) as? [String:Any],
              let after=try JSONSerialization.jsonObject(with:encoded) as? [String:Any],
              NSDictionary(dictionary:before).isEqual(NSDictionary(dictionary:after)) else{throw Failure.unsupportedScope}
        return value
    }
    private func write<T:Encodable>(_ value:T,to path:URL)throws {
        try checkAuthorization();try safe(path.deletingLastPathComponent(),directory:true)
        if exists(path){try safe(path,directory:false)}
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.withoutEscapingSlashes]
        let data=try encoder.encode(value)
        // This service holds the exclusive account lease. Its intentional cleanup
        // must not call the normal payload writer, which correctly rejects tombstones.
        #if os(iOS)
        try data.write(to:path,options:[.atomic,.completeFileProtection])
        #else
        try data.write(to:path,options:.atomic)
        #endif
        try PrivatePlanFiles.protect(path)
        if path==registry.appendingPathComponent("projects-v1.json"){
            var file=path;var values=URLResourceValues();values.isExcludedFromBackup=false;try file.setResourceValues(values)
        }
        let descriptor=Darwin.open(path.path,O_RDONLY|O_NOFOLLOW)
        guard descriptor>=0 else{throw Failure.invalid};defer{Darwin.close(descriptor)}
        guard Darwin.fsync(descriptor)==0 else{throw Failure.invalid}
        let directory=Darwin.open(path.deletingLastPathComponent().path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW)
        guard directory>=0 else{throw Failure.invalid};defer{Darwin.close(directory)}
        guard Darwin.fsync(directory)==0 else{throw Failure.invalid}
    }
    private static func digest(_ data:Data)->String {SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
}
#endif

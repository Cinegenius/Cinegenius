#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Darwin
@_silgen_name("flock") private func workplacePersonalDispoFlock(_ descriptor:Int32,_ operation:Int32)->Int32

// A new scoped sidecar only. Imported originals stay in the explicitly supplied
// screenplay store; no shared/legacy archive is searched or migrated here.
actor WorkplacePersonalDispoStore {
    struct State:Codable,Equatable,Sendable {
        var revision:Int
        var analyses:[WorkplacePersonalDispoStoredAnalysis]
        var selection:WorkplacePersonalDispoSelection?
        // Earlier full and department-scoped results are retained, never
        // silently replaced under the fingerprint of the confirmed Today view.
        var previousAnalyses:[WorkplacePersonalDispoStoredAnalysis]? = nil
        // Optional additions preserve existing version-1 archives and all original results.
        var analysisPreference:WorkplacePersonalDispoAnalysisPreference? = nil
        var timeKindCorrections:[WorkplacePersonalDispoTimeKindCorrection]? = nil
        var localReviews:[WorkplacePersonalDispoLocalReview]? = nil
        var allAnalyses:[WorkplacePersonalDispoStoredAnalysis] {analyses+(previousAnalyses ?? [])}
        var requiresLocalReviewFormat:Bool {allAnalyses.contains{$0.origin == .localRulesV1} || !(localReviews ?? []).isEmpty}
        // Display-only projection. Persistent history and its revision remain
        // intact, so restore never reconstructs or reassigns an extraction.
        func excludingDocuments(_ ids:Set<UUID>)->State {
            var visible=self
            visible.analyses.removeAll{ids.contains($0.analysis.documentID)}
            visible.previousAnalyses=previousAnalyses?.filter{!ids.contains($0.analysis.documentID)}
            visible.timeKindCorrections=timeKindCorrections?.filter{!ids.contains($0.documentID)}
            visible.localReviews=localReviews?.filter{!ids.contains($0.sourceDocumentID)}
            if let selection,ids.contains(selection.sourceDocumentID){visible.selection=nil}
            return visible
        }
        func record(for selection:WorkplacePersonalDispoSelection)->WorkplacePersonalDispoStoredAnalysis? {
            allAnalyses.first{$0.projectID == selection.projectID && $0.analysis.documentID == selection.sourceDocumentID && $0.analysis.sourceSHA256 == selection.sourceSHA256 && (try? $0.analysis.fingerprint()) == selection.analysisFingerprint}
        }
        func localReview(for record:WorkplacePersonalDispoStoredAnalysis,dayID:String)->WorkplacePersonalDispoLocalReview? {
            guard let fingerprint=try? record.analysis.fingerprint() else{return nil}
            return localReviews?.first{$0.projectID == record.projectID && $0.sourceDocumentID == record.analysis.documentID && $0.sourceSHA256 == record.analysis.sourceSHA256 && $0.sourceRevision == record.sourceRevision && $0.analysisFingerprint == fingerprint && $0.dayID == dayID}
        }
        func corrections(for record:WorkplacePersonalDispoStoredAnalysis,dayID:String)->[WorkplacePersonalDispoTimeKindCorrection] {
            let fingerprint=try? record.analysis.fingerprint()
            return (timeKindCorrections ?? []).filter{$0.documentID == record.analysis.documentID && $0.sourceSHA256 == record.analysis.sourceSHA256 && $0.sourceRevision == record.sourceRevision && $0.analysisFingerprint == fingerprint && $0.dayID == dayID}
        }
    }
    private struct Envelope:Codable {var version=1;var projectID:UUID?;var state:State}
    static let maximumBytes=16*1024*1024
    static let maximumAnalyses=200
    private let root:URL
    private let projectID:UUID?
    private let fm=FileManager.default
    private let authorization: WorkplaceStorageAuthorization?
    init(root:URL,projectID:UUID?,authorization:WorkplaceStorageAuthorization? = nil) {self.root=root;self.projectID=projectID;self.authorization=authorization}
    func load() throws -> State? {
        return try LocalWorkDeletionFence.withAccess(at:root) {

        try Task.checkCancellation();try location()
        guard exists(root) else{return nil};try safe(root,isDirectory:true);return try read()
    
        }
    }
    func saveAnalysis(_ analysis:WorkplacePersonalDispoAnalysis,document:WorkplaceScreenplayDocument,sourceRevision:Int,expectedRevision:Int?,origin:WorkplacePersonalDispoAnalysisOrigin? = nil,now:Date=Date()) throws -> State {
        _ = try analysis.validated(for:document)
        guard sourceRevision>=0,now.timeIntervalSince1970.isFinite else{throw WorkplacePersonalDispoError.invalidSource}
        return try locked {
            let current=try read();guard current?.revision == expectedRevision else{throw WorkplacePersonalDispoError.conflict}
            var next=current ?? State(revision:-1,analyses:[],selection:nil)
            if let index=next.analyses.firstIndex(where:{$0.analysis.documentID == document.id}) {
                guard next.analyses[index].analysis.sourceSHA256 == document.sha256 else{throw WorkplacePersonalDispoError.invalidSource}
                if next.analyses[index].analysis == analysis,next.analyses[index].sourceRevision == sourceRevision,next.analyses[index].origin == origin {return next}
                let previous=next.analyses[index],fingerprint=try previous.analysis.fingerprint()
                if !(next.previousAnalyses ?? []).contains(where:{$0.analysis.documentID == document.id && $0.sourceRevision == previous.sourceRevision && (try? $0.analysis.fingerprint()) == fingerprint}) {
                    guard next.allAnalyses.count<Self.maximumAnalyses else{throw WorkplacePersonalDispoError.tooLarge}
                    if next.previousAnalyses == nil {next.previousAnalyses=[]}
                    next.previousAnalyses?.append(previous)
                }
                next.analyses[index] = .init(projectID:projectID,sourceRevision:sourceRevision,analysis:analysis,updatedAt:now,origin:origin)
            } else {
                guard next.allAnalyses.count<Self.maximumAnalyses else{throw WorkplacePersonalDispoError.tooLarge}
                next.analyses.append(.init(projectID:projectID,sourceRevision:sourceRevision,analysis:analysis,updatedAt:now,origin:origin))
            }
            // Keep the previous choice pinned. A changed extraction must be
            // reconfirmed, not silently substituted under a person's times.
            return try write(next)
        }
    }
    func saveAnalysisPreference(_ preference:WorkplacePersonalDispoAnalysisPreference?,expectedRevision:Int?) throws -> State {
        let preference=try preference?.validated()
        return try locked {
            let current=try read();guard current?.revision == expectedRevision else{throw WorkplacePersonalDispoError.conflict}
            var next=current ?? State(revision:-1,analyses:[],selection:nil)
            if next.analysisPreference == preference,current != nil{return next}
            next.analysisPreference=preference;return try write(next)
        }
    }
    func setTimeKind(_ kind:WorkplacePersonalDispoTimeKind,timeID:String,dayID:String,analysisFingerprint:String,sourceRevision:Int,document:WorkplaceScreenplayDocument,expectedRevision:Int,now:Date=Date()) throws -> State {
        _ = try document.validated()
        return try locked {
            guard var next=try read(),next.revision == expectedRevision else{throw WorkplacePersonalDispoError.conflict}
            guard let record=next.allAnalyses.first(where:{$0.analysis.documentID == document.id && $0.analysis.sourceSHA256 == document.sha256 && $0.sourceRevision == sourceRevision && (try? $0.analysis.fingerprint()) == analysisFingerprint}),
                  record.projectID == projectID,let time=record.analysis.days.first(where:{$0.id == dayID})?.times.first(where:{$0.id == timeID}) else{throw WorkplacePersonalDispoError.invalidSelection}
            _ = try record.analysis.validated(for:document)
            let correction=WorkplacePersonalDispoTimeKindCorrection(documentID:document.id,sourceSHA256:document.sha256,sourceRevision:sourceRevision,analysisFingerprint:analysisFingerprint,dayID:dayID,timeID:timeID,originalTime:time,correctedKind:kind,confirmedAt:now)
            if kind != time.kind {_ = try correction.validated(for:record)}
            let previous=next.timeKindCorrections ?? []
            var updated=previous.filter{$0.id != correction.id}
            if kind != time.kind {updated.append(correction)}
            guard updated.count<=400 else{throw WorkplacePersonalDispoError.tooLarge}
            if updated == previous{return next}
            next.timeKindCorrections=updated.isEmpty ? nil:updated
            return try write(next)
        }
    }
    func saveSelection(_ selection:WorkplacePersonalDispoSelection,document:WorkplaceScreenplayDocument,expectedRevision:Int,preservingAnalysisFingerprint:String? = nil) throws -> State {
        _ = try selection.validated()
        guard selection.projectID == projectID else{throw WorkplacePersonalDispoError.wrongProject}
        return try locked {
            guard var state=try read() else{throw WorkplacePersonalDispoError.unavailable}
            guard state.revision == expectedRevision else{throw WorkplacePersonalDispoError.conflict}
            let record:WorkplacePersonalDispoStoredAnalysis
            if let fingerprint=preservingAnalysisFingerprint {
                // Today may edit its already selected historical result, but
                // cannot use this path to switch to an arbitrary older result.
                guard let current=state.selection,current.analysisFingerprint == fingerprint,
                      selection.analysisFingerprint == fingerprint,current.projectID == selection.projectID,
                      current.sourceDocumentID == selection.sourceDocumentID,current.sourceSHA256 == selection.sourceSHA256,
                      let pinned=state.record(for:current) else{throw WorkplacePersonalDispoError.invalidSelection}
                record=pinned
            }else{
                guard let active=state.analyses.first(where:{$0.analysis.documentID == selection.sourceDocumentID}) else{throw WorkplacePersonalDispoError.unavailable}
                record=active
            }
            _ = try WorkplacePersonalDispoProjection.make(record:record,document:document,selection:selection,projectID:projectID)
            if state.selection == selection {return state};state.selection=selection;return try write(state)
        }
    }
    /// One explicit human review commits values and Today selection together.
    /// Source analysis and originals are never rewritten by manual corrections.
    func saveLocalReview(_ review:WorkplacePersonalDispoLocalReview,selection:WorkplacePersonalDispoSelection,document:WorkplaceScreenplayDocument,expectedRevision:Int) throws -> State {
        try locked {
            guard var next=try read(),next.revision == expectedRevision else{throw WorkplacePersonalDispoError.conflict}
            guard review.projectID == projectID,selection.projectID == projectID,
                  let record=next.allAnalyses.first(where:{$0.analysis.documentID == document.id && $0.sourceRevision == review.sourceRevision && (try? $0.analysis.fingerprint()) == review.analysisFingerprint}),
                  record.origin == .localRulesV1,
                  selection.sourceDocumentID == review.sourceDocumentID,selection.sourceSHA256 == review.sourceSHA256,
                  selection.analysisFingerprint == review.analysisFingerprint,selection.dayID == review.dayID,
                  selection.personID == review.personID,review.dateISO != nil,review.timeZoneID != nil else{throw WorkplacePersonalDispoError.invalidSelection}
            _ = try review.validated(for:record,document:document)
            _ = try WorkplacePersonalDispoProjection.make(record:record,document:document,selection:selection,projectID:projectID,localReview:review)
            var reviews=next.localReviews ?? []
            reviews.removeAll{$0.sourceDocumentID == review.sourceDocumentID && $0.sourceSHA256 == review.sourceSHA256 && $0.sourceRevision == review.sourceRevision && $0.analysisFingerprint == review.analysisFingerprint && $0.dayID == review.dayID}
            guard reviews.count<400 else{throw WorkplacePersonalDispoError.tooLarge}
            reviews.append(review);next.localReviews=reviews;next.selection=selection
            return try write(next)
        }
    }
    func clearSelection(expectedRevision:Int) throws -> State {
        try locked {
            guard var state=try read() else{throw WorkplacePersonalDispoError.unavailable}
            guard state.revision == expectedRevision else{throw WorkplacePersonalDispoError.conflict}
            if state.selection == nil {return state};state.selection=nil;return try write(state)
        }
    }
    private func validate(_ state:State) throws {try Self.validateState(state,projectID:projectID)}
    static func validateEnvelope(version:Int,state:State,projectID:UUID?) throws {
        guard version==1 || version==2,version==2 || !state.requiresLocalReviewFormat else{throw WorkplacePersonalDispoError.invalidAnalysis}
        try validateState(state,projectID:projectID)
    }
    static func validateState(_ state:State,projectID:UUID?) throws {
        guard state.revision>=0,state.allAnalyses.count<=Self.maximumAnalyses,Set(state.analyses.map{$0.analysis.documentID}).count==state.analyses.count else{throw WorkplacePersonalDispoError.invalidAnalysis}
        for record in state.allAnalyses {
            guard record.projectID == projectID else{throw WorkplacePersonalDispoError.wrongProject}
            guard record.sourceRevision>=0,record.updatedAt.timeIntervalSince1970.isFinite else{throw WorkplacePersonalDispoError.invalidAnalysis}
            try record.analysis.validateStructure()
        }
        if let selection=state.selection {_ = try selection.validated();guard selection.projectID == projectID else{throw WorkplacePersonalDispoError.wrongProject}}
        let reviews=state.localReviews ?? []
        guard reviews.count<=400 else{throw WorkplacePersonalDispoError.tooLarge}
        var reviewKeys=Set<String>()
        for review in reviews {
            let key=review.sourceDocumentID.uuidString+"|"+String(review.sourceRevision)+"|"+review.analysisFingerprint+"|"+review.dayID
            guard reviewKeys.insert(key).inserted,review.projectID == projectID,
                  let record=state.allAnalyses.first(where:{$0.analysis.documentID == review.sourceDocumentID && $0.sourceRevision == review.sourceRevision && (try? $0.analysis.fingerprint()) == review.analysisFingerprint}),record.origin == .localRulesV1 else{throw WorkplacePersonalDispoError.invalidSelection}
            try review.validateStructure(for:record)
        }
        _ = try state.analysisPreference?.validated()
        let corrections=state.timeKindCorrections ?? []
        guard corrections.count<=400,Set(corrections.map(\.id)).count == corrections.count else{throw WorkplacePersonalDispoError.invalidAnalysis}
        for correction in corrections {
            guard let record=state.allAnalyses.first(where:{$0.analysis.documentID == correction.documentID && (try? $0.analysis.fingerprint()) == correction.analysisFingerprint && $0.sourceRevision == correction.sourceRevision}) else{throw WorkplacePersonalDispoError.invalidSelection}
            _ = try correction.validated(for:record)
        }
    }
    private func read() throws -> State? {
        let path=root.appendingPathComponent("personal-dispos-v1.json")
        guard exists(path) else{return nil};try safe(path,isDirectory:false)
        let size=try path.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumBytes).contains(size) else{throw WorkplacePersonalDispoError.tooLarge}
        let envelope:Envelope
        do {envelope=try JSONDecoder().decode(Envelope.self,from:Data(contentsOf:path))}catch{throw WorkplacePersonalDispoError.invalidAnalysis}
        // Earlier clients reject v2 instead of dropping manual reviews on a
        // later save. Legacy-only v1 archives remain readable and unchanged.
        guard envelope.projectID == projectID else{throw WorkplacePersonalDispoError.wrongProject}
        try Self.validateEnvelope(version:envelope.version,state:envelope.state,projectID:projectID)
        for record in envelope.state.allAnalyses {try LocalWorkDeletionFence.assertActive(at:root,documentID:record.analysis.documentID)}
        return envelope.state
    }
    private func write(_ value:State) throws -> State {
        for record in value.allAnalyses {try LocalWorkDeletionFence.assertActive(at:root,documentID:record.analysis.documentID)}
        if let selection=value.selection {try LocalWorkDeletionFence.assertActive(at:root,documentID:selection.sourceDocumentID)}
        guard value.revision<Int.max else{throw WorkplacePersonalDispoError.saveFailed}
        var next=value;next.revision += 1;try validate(next)
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.withoutEscapingSlashes]
        let data=try encoder.encode(Envelope(version:next.requiresLocalReviewFormat ? 2:1,projectID:projectID,state:next))
        guard data.count<=Self.maximumBytes else{throw WorkplacePersonalDispoError.tooLarge}
        let target=root.appendingPathComponent("personal-dispos-v1.json")
        if exists(target){try safe(target,isDirectory:false)}
        let temporary=root.appendingPathComponent("pending-"+UUID().uuidString)
        do {
            try Task.checkCancellation();try data.write(to:temporary,options:.withoutOverwriting);try protect(temporary,isDirectory:false);try Task.checkCancellation()
            try authorization?.check()
            guard temporary.path.withCString({source in target.path.withCString{Darwin.rename(source,$0)}})==0 else{throw WorkplacePersonalDispoError.saveFailed};return next
        } catch {try? fm.removeItem(at:temporary);throw error}
    }
    private func locked<T>(_ operation:() throws -> T) throws -> T {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        try Task.checkCancellation();try location()
        if !exists(root){try fm.createDirectory(at:root,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])}
        try safe(root,isDirectory:true);try protect(root,isDirectory:true)
        let lock=root.appendingPathComponent("personal-dispos.lock"),fd=Darwin.open(lock.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd>=0 else{throw WorkplacePersonalDispoError.saveFailed};defer{Darwin.close(fd)}
        var info=stat();guard Darwin.fstat(fd,&info)==0,(info.st_mode & S_IFMT)==S_IFREG,info.st_nlink==1,workplacePersonalDispoFlock(fd,LOCK_EX)==0 else{throw WorkplacePersonalDispoError.saveFailed}
        defer{_ = workplacePersonalDispoFlock(fd,LOCK_UN)}
        try protect(lock,isDirectory:false);try Task.checkCancellation();return try operation()
    
        }
    }
    private func location() throws {
        try authorization?.check()
        guard root.isFileURL,root.path == root.standardizedFileURL.path,root.resolvingSymlinksInPath().standardizedFileURL.path == root.path else{throw WorkplacePersonalDispoError.saveFailed}
        if exists(root){try safe(root,isDirectory:true)}
    }
    private func exists(_ url:URL)->Bool {var info=stat();return Darwin.lstat(url.path,&info)==0}
    private func safe(_ url:URL,isDirectory:Bool) throws {
        var info=stat();guard Darwin.lstat(url.path,&info)==0,url.resolvingSymlinksInPath().standardizedFileURL.path == url.standardizedFileURL.path,
            isDirectory ? (info.st_mode & S_IFMT)==S_IFDIR:((info.st_mode & S_IFMT)==S_IFREG && info.st_nlink==1) else{throw WorkplacePersonalDispoError.saveFailed}
    }
    private func protect(_ url:URL,isDirectory:Bool) throws {
        try fm.setAttributes([.posixPermissions:isDirectory ? 0o700:0o600],ofItemAtPath:url.path)
        var item=url,values=URLResourceValues();values.isExcludedFromBackup=true;try item.setResourceValues(values)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
}
#endif

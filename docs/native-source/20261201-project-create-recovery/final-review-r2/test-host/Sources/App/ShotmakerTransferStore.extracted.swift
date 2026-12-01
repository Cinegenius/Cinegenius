#if CINEGENIUS_WORKSPACE || SHOTMAKER_TRANSFER_TESTS || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW))
import Foundation
import CryptoKit
import Darwin
#if canImport(RoomScannerCore)
import RoomScannerCore
#endif
@_silgen_name("flock") private func shotmakerTransferFlock(_ fd:Int32,_ operation:Int32)->Int32

enum ShotmakerTransferState:String,Codable,Sendable {case prepared,waiting,reserved,transferUnknown,commitPending,confirmed,notCommitted}
struct ShotmakerTransferJob:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let accountID:String;let projectID:UUID;let documentID:UUID;let libraryRevision:Int
    let sourceSHA256:String;let selection:ShotmakerExportSelection;let locale:String
    let exportDigest:String;let payloadSHA256:String;let payloadBytes:Int;let name:String
    let destination:ShotmakerTeamDestination;let reserveKey:String;let commitKey:String;let createdAt:Date
    fileprivate(set) var state:ShotmakerTransferState
    fileprivate(set) var intent:WorkplaceContinuityTransferIntent?
    fileprivate(set) var reservation:WorkplaceContinuityTransferReservation?
    fileprivate(set) var confirmation:WorkplaceContinuityTransferConfirmation?
    fileprivate(set) var reconciliation:WorkplaceTeamFileReconciliation?=nil
    var deliveryConfirmed:Bool {state == .confirmed && (confirmation != nil || reconciliation?.isCommitted==true)}
    var settledWithoutCommit:Bool {state == .notCommitted && reconciliation?.state == .notCommitted}
    var settled:Bool {deliveryConfirmed || settledWithoutCommit}
    var canDiscardLocally:Bool {state == .prepared || settled}
    /// Find the original attempt even after an unrelated library save. This is
    /// lookup only: stage still requires the exact persisted digest and bytes.
    func matchesLogicalSource(_ payload:ShotmakerExportPayload,destination target:ShotmakerTeamDestination)->Bool {
        !settledWithoutCommit && accountID==payload.accountID && projectID==payload.projectID && destination.accountID==target.accountID
            && documentID==payload.documentID && sourceSHA256==payload.sourceSHA256 && selection==payload.selection
            && locale==payload.locale && destination.teamID==target.teamID && destination.folderID==target.folderID
    }
    var valid:Bool {
        guard ShotmakerExportPayload.account(accountID),destination.valid,destination.accountID==accountID,
              libraryRevision>=0,libraryRevision<9_007_199_254_740_991,selection.valid,Set(selection.setupIDs).count==selection.setupIDs.count,Set(selection.shotIDs).count==selection.shotIDs.count,
              ShotmakerExportPayload.sha(sourceSHA256),ShotmakerExportPayload.sha(payloadSHA256),ShotmakerExportPayload.sha(exportDigest),
              !locale.isEmpty,locale.utf8.count<=40,!locale.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains),
              payloadBytes>=6,payloadBytes<=ShotmakerExportPayload.maximumBytes,name=="Shotmaker-r\(libraryRevision)-\(exportDigest.prefix(16)).pdf",
              [reserveKey,commitKey].allSatisfy({$0.range(of:"^[A-Za-z0-9_-]{8,128}$",options:.regularExpression) != nil}),reserveKey != commitKey,
              createdAt.timeIntervalSince1970.isFinite,
              (try? ShotmakerExportPayload.identity(accountID:accountID,projectID:projectID,documentID:documentID,libraryRevision:libraryRevision,sourceSHA256:sourceSHA256,selection:selection,locale:locale,payloadSHA256:payloadSHA256))==exportDigest else{return false}
        if let intent {guard intent.valid,intent.teamID==destination.teamID,intent.folderID==destination.folderID,intent.reserveKey==reserveKey,intent.name==name,intent.mime=="application/pdf",intent.size==payloadBytes,intent.sha256==payloadSHA256 else{return false}}
        if let reservation {guard reservation.valid,matches(reservation) else{return false}}
        if let confirmation {guard confirmation.valid,matches(confirmation) else{return false}}
        if let reconciliation {
            guard let intent,reconciliation.isTerminal,reconciliation.matches(account:accountID,intent:intent,reservation:reservation),confirmation==nil else{return false}
            return (state == .confirmed && reconciliation.isCommitted) || (state == .notCommitted && reconciliation.state == .notCommitted)
        }
        switch state {
        case .notCommitted:return false
        case .prepared:return intent==nil && reservation==nil && confirmation==nil
        case .waiting:return intent != nil && reservation==nil && confirmation==nil
        case .reserved,.transferUnknown,.commitPending:return intent != nil && reservation != nil && confirmation==nil
        case .confirmed:return intent != nil && reservation != nil && confirmation != nil
        }
    }
    func matches(_ value:WorkplaceContinuityTransferReservation)->Bool {
        value.accountID==accountID && value.teamID==destination.teamID && value.folderID==destination.folderID && value.name==name && value.mime=="application/pdf" && value.size==payloadBytes && value.sha256==payloadSHA256
    }
    func matches(_ value:WorkplaceContinuityTransferConfirmation)->Bool {
        guard let reservation else{return false}
        return value.accountID==accountID && value.teamID==destination.teamID && value.uploadID==reservation.uploadID && value.fileID==reservation.fileID && value.folderID==destination.folderID && value.name==name && value.mime=="application/pdf" && value.size==payloadBytes && value.sha256==payloadSHA256
    }
}
struct ShotmakerTransferIndex:Codable,Equatable,Sendable {
    var version:Int;let accountID:String;let projectID:UUID
    var revision:Int;var jobs:[ShotmakerTransferJob]
    var valid:Bool {((version==1 && jobs.allSatisfy{$0.reconciliation==nil}) || version==2) && ShotmakerExportPayload.account(accountID) && revision>=0 && revision<9_007_199_254_740_991 && jobs.count<=200 && Set(jobs.map(\.id)).count==jobs.count && Set(jobs.map(\.reserveKey)).count==jobs.count && Set(jobs.map(\.commitKey)).count==jobs.count && jobs.allSatisfy{$0.valid && $0.accountID==accountID && $0.projectID==projectID}}
}

/// Immutable payload files plus an atomic CAS journal. The index is committed
/// before any network operation, including the initial target/rights lookup.
actor ShotmakerTransferStore {
    typealias Access=@Sendable ()throws->Void
    typealias Writer=@Sendable (Data,URL)throws->Void
    let root:URL;let accountID:String;let projectID:UUID
    private let access:Access;private let writer:Writer
    static let maximumIndexBytes=2*1024*1024
    init(root:URL,accountID:String,projectID:UUID,access:@escaping Access={},writer:@escaping Writer={try PrivatePlanFiles.write($0,to:$1)}) {self.root=root;self.accountID=accountID;self.projectID=projectID;self.access=access;self.writer=writer}
    static func root(projectRoot:URL)->URL {projectRoot.appendingPathComponent("Shotmaker",isDirectory:true).appendingPathComponent("Transfers",isDirectory:true)}
    /// A corrupt or foreign journal throws: the caller must reject deletion.
    /// This opens no lock/create path, suitable inside the existing delete fence.
    static func hasUnresolved(projectRoot:URL,accountID:String,projectID:UUID)throws->Bool {
        let root=Self.root(projectRoot:projectRoot)
        guard root.standardizedFileURL.path==root.path,root.resolvingSymlinksInPath().path==root.path else{throw PlanError.invalidArchive}
        guard let data=try readFile(root.appendingPathComponent("index-v1.json"),maximum:maximumIndexBytes) else{return false}
        return try decode(data,accountID:accountID,projectID:projectID).jobs.contains{!$0.settled}
    }
    static func decode(_ data:Data,accountID:String,projectID:UUID)throws->ShotmakerTransferIndex {
        guard data.count<=maximumIndexBytes,let object=try JSONSerialization.jsonObject(with:data) as? [String:Any],Set(object.keys)==["version","accountID","projectID","revision","jobs"],let jobs=object["jobs"] as? [[String:Any]] else{throw PlanError.invalidArchive}
        let jobKeys:Set<String>=["id","accountID","projectID","documentID","libraryRevision","sourceSHA256","selection","locale","exportDigest","payloadSHA256","payloadBytes","name","destination","reserveKey","commitKey","createdAt","state","intent","reservation","confirmation","reconciliation"]
        for job in jobs {
            guard Set(job.keys).isSubset(of:jobKeys),let selection=job["selection"] as? [String:Any],Set(selection.keys)==["setupIDs","shotIDs"],let target=job["destination"] as? [String:Any],Set(target.keys)==["accountID","teamID","folderID","teamName","folderName"] else{throw PlanError.invalidArchive}
            for (key,allowed) in [("intent",Set(["teamID","folderID","teamRevision","folderRevision","name","mime","size","sha256","reserveKey"])),("reservation",Set(["accountID","teamID","uploadID","fileID","folderID","name","mime","size","sha256","commitUntil","storageUntil"])),("confirmation",Set(["accountID","teamID","uploadID","committedVersionID","versionID","fileID","folderID","name","mime","size","sha256","revision","uploadedBy"]))] {
                if let value=job[key],!(value is NSNull) {guard let value=value as? [String:Any],Set(value.keys)==allowed else{throw PlanError.invalidArchive}}
            }
        }
        let value=try JSONDecoder().decode(ShotmakerTransferIndex.self,from:data)
        guard value.valid,value.accountID==accountID,value.projectID==projectID else{throw PlanError.invalidArchive};return value
    }
    func load()throws->ShotmakerTransferIndex {try locked(create:false){try readIndex()}}
    func stage(_ payload:ShotmakerExportPayload,destination:ShotmakerTeamDestination)throws->ShotmakerTransferJob {
        guard payload.valid,payload.accountID==accountID,payload.projectID==projectID,destination.valid,destination.accountID==accountID else{throw PlanError.invalidArchive}
        return try locked(create:true){
            var index=try readIndex()
            if let prior=index.jobs.first(where:{$0.matchesLogicalSource(payload,destination:destination)}) {guard prior.exportDigest==payload.digest,try readPayload(prior)==payload.data else{throw PlanError.conflict};return prior}
            guard index.jobs.count<200,index.jobs.filter({!$0.settled}).count<8,index.jobs.reduce(0,{$0+$1.payloadBytes})<=100*1024*1024-payload.data.count else{throw PlanError.invalidArchive}
            let job=ShotmakerTransferJob(id:UUID(),accountID:accountID,projectID:projectID,documentID:payload.documentID,libraryRevision:payload.libraryRevision,sourceSHA256:payload.sourceSHA256,selection:payload.selection,locale:payload.locale,exportDigest:payload.digest,payloadSHA256:payload.sha256,payloadBytes:payload.data.count,name:payload.name,destination:destination,reserveKey:"sm-r-"+UUID().uuidString.lowercased(),commitKey:"sm-c-"+UUID().uuidString.lowercased(),createdAt:Date(),state:.prepared)
            guard job.valid else{throw PlanError.invalidArchive}
            try access();try writer(payload.data,payloadURL(job));try access()
            guard try readPayload(job)==payload.data else{throw PlanError.conflict}
            index.jobs.append(job);try writeIndex(&index);return job
        }
    }
    func bindIntent(jobID:UUID,target:WorkplaceContinuityTransferResolvedTarget,replacing expected:ShotmakerTransferJob)throws->ShotmakerTransferJob {
        try update(jobID,replacing:expected){job in
            guard job.state == .prepared,target.teamID==job.destination.teamID,target.folderID==job.destination.folderID else{throw PlanError.conflict}
            job.intent = .init(teamID:target.teamID,folderID:target.folderID,teamRevision:target.teamRevision,folderRevision:target.folderRevision,name:job.name,mime:"application/pdf",size:job.payloadBytes,sha256:job.payloadSHA256,reserveKey:job.reserveKey);job.state = .waiting
        }
    }
    func reserved(_ value:WorkplaceContinuityTransferReservation,jobID:UUID,replacing expected:ShotmakerTransferJob)throws->ShotmakerTransferJob {
        try update(jobID,replacing:expected){job in
            guard [.waiting,.reserved,.transferUnknown].contains(job.state),job.matches(value),job.reservation.map({$0.uploadID==value.uploadID && $0.fileID==value.fileID}) ?? true else{throw PlanError.conflict}
            job.reservation=value;job.state = .reserved
        }
    }
    func transferUnknown(jobID:UUID,replacing expected:ShotmakerTransferJob)throws->ShotmakerTransferJob {try update(jobID,replacing:expected){job in guard job.state == .reserved else{throw PlanError.conflict};job.state = .transferUnknown}}
    func commitPending(jobID:UUID,replacing expected:ShotmakerTransferJob)throws->ShotmakerTransferJob {try update(jobID,replacing:expected){job in guard job.state == .transferUnknown else{throw PlanError.conflict};job.state = .commitPending}}
    func confirm(_ value:WorkplaceContinuityTransferConfirmation,jobID:UUID,replacing expected:ShotmakerTransferJob)throws->ShotmakerTransferJob {
        try update(jobID,replacing:expected){job in guard [.reserved,.transferUnknown,.commitPending].contains(job.state),value.valid,job.matches(value) else{throw PlanError.conflict};job.confirmation=value;job.state = .confirmed}
    }
    func reconcile(_ value:WorkplaceTeamFileReconciliation,jobID:UUID,replacing expected:ShotmakerTransferJob)throws->ShotmakerTransferJob {
        try update(jobID,replacing:expected){job in
            guard !job.settled,let intent=job.intent,value.isTerminal,value.matches(account:job.accountID,intent:intent,reservation:job.reservation) else{throw PlanError.conflict}
            job.reconciliation=value;job.state=value.isCommitted ? .confirmed:.notCommitted
        }
    }
    /// Explicit local cleanup only. Never erase an attempted/uncertain transfer.
    /// Commit the index removal first: a failed payload unlink may leave a private
    /// orphan, but can never leave a live journal pointing at missing bytes.
    func discardLocal(jobID:UUID)throws {
        try locked(create:false){
            var index=try readIndex();guard let i=index.jobs.firstIndex(where:{$0.id==jobID}) else{return}
            let job=index.jobs[i];guard job.canDiscardLocally else{throw PlanError.conflict}
            index.jobs.remove(at:i);try writeIndex(&index);try access()
            if unlink(payloadURL(job).path) != 0 && errno != ENOENT {throw PlanError.invalidArchive}
            try access()
        }
    }
    func payload(jobID:UUID)throws->Data {try locked(create:false){let index=try readIndex();guard let job=index.jobs.first(where:{$0.id==jobID}) else{throw PlanError.invalidArchive};return try readPayload(job)}}
    private func update(_ id:UUID,replacing expected:ShotmakerTransferJob,_ action:(inout ShotmakerTransferJob)throws->Void)throws->ShotmakerTransferJob {
        try locked(create:false){var index=try readIndex();guard let i=index.jobs.firstIndex(where:{$0.id==id}),index.jobs[i]==expected else{throw PlanError.conflict};try action(&index.jobs[i]);if index.jobs[i].reconciliation != nil{index.version=2};guard index.jobs[i].valid else{throw PlanError.invalidArchive};let result=index.jobs[i];try writeIndex(&index);return result}
    }
    private func readIndex()throws->ShotmakerTransferIndex {try access();guard let bytes=try Self.readFile(root.appendingPathComponent("index-v1.json"),maximum:Self.maximumIndexBytes) else{return .init(version:1,accountID:accountID,projectID:projectID,revision:0,jobs:[])};return try Self.decode(bytes,accountID:accountID,projectID:projectID)}
    private func writeIndex(_ index:inout ShotmakerTransferIndex)throws {
        guard index.revision<9_007_199_254_740_990 else{throw PlanError.invalidArchive};index.revision+=1;guard index.valid else{throw PlanError.invalidArchive}
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys];let bytes=try encoder.encode(index);guard bytes.count<=Self.maximumIndexBytes else{throw PlanError.invalidArchive}
        try access();try writer(bytes,root.appendingPathComponent("index-v1.json"));try access();guard try readIndex()==index else{throw PlanError.conflict}
    }
    private func payloadURL(_ job:ShotmakerTransferJob)->URL {root.appendingPathComponent(job.id.uuidString.lowercased()+".pdf")}
    private func readPayload(_ job:ShotmakerTransferJob)throws->Data {
        guard let bytes=try Self.readFile(payloadURL(job),maximum:ShotmakerExportPayload.maximumBytes),bytes.count==job.payloadBytes,bytes.starts(with:Data("%PDF-".utf8)),ShotmakerExportPayload.hash(bytes)==job.payloadSHA256 else{throw PlanError.invalidArchive};try access();return bytes
    }
    private static func readFile(_ url:URL,maximum:Int)throws->Data? {
        let fd=open(url.path,O_RDONLY|O_NOFOLLOW);if fd<0{if errno==ENOENT{return nil};throw PlanError.invalidArchive};defer{close(fd)}
        var info=stat();guard fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid(),info.st_size>=0,info.st_size<=maximum else{throw PlanError.invalidArchive}
        let bytes=FileHandle(fileDescriptor:fd,closeOnDealloc:false).readData(ofLength:maximum+1);guard bytes.count==info.st_size,bytes.count<=maximum else{throw PlanError.invalidArchive};return bytes
    }
    private func locked<T>(create:Bool,_ action:()throws->T)throws->T {
        try access();guard root.isFileURL,root.standardizedFileURL.path==root.path,root.resolvingSymlinksInPath().path==root.path else{throw PlanError.invalidArchive}
        return try LocalWorkDeletionFence.withAccess(at:root){
            try access();if !FileManager.default.fileExists(atPath:root.path){if create{try PrivatePlanFiles.directory(root)}else{return try action()}}
            let fd=open(root.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw PlanError.invalidArchive};defer{close(fd)}
            let lock=openat(fd,"transfer.lock",O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR);guard lock>=0 else{throw PlanError.invalidArchive};defer{close(lock)}
            var info=stat();guard fstat(lock,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid(),fchmod(lock,S_IRUSR|S_IWUSR)==0 else{throw PlanError.invalidArchive}
            guard shotmakerTransferFlock(lock,LOCK_EX|LOCK_NB)==0 else{throw PlanError.conflict};defer{_ = shotmakerTransferFlock(lock,LOCK_UN)}
            try access();return try action()
        }
    }
}


#endif

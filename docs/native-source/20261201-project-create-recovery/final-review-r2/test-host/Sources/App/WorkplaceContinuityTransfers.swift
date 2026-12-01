#if CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)) || SCREENPLAY_MODEL_TESTS
import Foundation
#if canImport(RoomScannerCore)
import RoomScannerCore
#endif
import CryptoKit
import Darwin
@_silgen_name("flock") private func workplaceContinuityTransferFlock(_ descriptor:Int32,_ operation:Int32)->Int32

/// These values contain no cookies, session IDs, tokens or signed URLs. A job
/// keeps the exact original target and reserve intent across every retry.
enum WorkplaceContinuityTransferKind:String,Codable,Sendable {case photo,pdf}
enum WorkplaceContinuityTransferState:String,Codable,Sendable {
    case waiting,reserved,transferUnknown,commitPending,confirmed,blocked,notCommitted
}
enum WorkplaceContinuityTransferBlockReason:String,Codable,Sendable {
    case permissionChanged,unavailable,expired,invalidResponse,payloadChanged
}
struct WorkplaceContinuityTransferIntent:Codable,Equatable,Sendable {
    let teamID:UUID;let folderID:UUID;let teamRevision:Int;let folderRevision:Int
    let name:String;let mime:String;let size:Int;let sha256:String;let reserveKey:String
    var valid:Bool {teamRevision>0 && folderRevision>0 && WorkplaceContinuityTransferValidation.payload(name:name,mime:mime,size:size,sha256:sha256) && WorkplaceContinuityTransferValidation.key(reserveKey)}
}
struct WorkplaceContinuityTransferReservation:Codable,Equatable,Sendable {
    let accountID:String;let teamID:UUID;let uploadID:UUID;let fileID:UUID;let folderID:UUID
    let name:String;let mime:String;let size:Int;let sha256:String;let commitUntil:Date;let storageUntil:Date
    var valid:Bool {WorkplaceContinuityValidation.account(accountID) && WorkplaceContinuityTransferValidation.payload(name:name,mime:mime,size:size,sha256:sha256) && commitUntil.timeIntervalSince1970.isFinite && storageUntil.timeIntervalSince1970.isFinite && storageUntil>=commitUntil}
}
struct WorkplaceContinuityTransferConfirmation:Codable,Equatable,Sendable {
    let accountID:String;let teamID:UUID;let uploadID:UUID;let committedVersionID:UUID;let versionID:UUID
    let fileID:UUID;let folderID:UUID;let name:String;let mime:String;let size:Int;let sha256:String;let revision:Int;let uploadedBy:String
    var valid:Bool {WorkplaceContinuityValidation.account(accountID) && uploadedBy==accountID && committedVersionID==versionID && revision>0 && WorkplaceContinuityTransferValidation.payload(name:name,mime:mime,size:size,sha256:sha256)}
}
/// Volatile operation proof captured before network work. A fresh foreground
/// grant cannot revive a late response from an earlier worker generation.
struct WorkplaceContinuityTransferLease:Sendable {
    fileprivate let authorization:WorkplaceStorageAuthorization;fileprivate let generation:UUID
    fileprivate let accountKey:String;fileprivate let projectID:UUID;fileprivate let projectRoot:URL;fileprivate let deletionEpoch:UUID?
    func checkAuthorization()throws {
        try authorization.check();try authorization.check(generation)
        let registry=projectRoot.deletingLastPathComponent().deletingLastPathComponent()
        try LocalWorkDeletionFence.withProjectAccess(registry:registry,projectID:projectID){
            try WorkplaceContinuityDeletionIO.assertNoPending(projectRoot:projectRoot)
            let root=registry.deletingLastPathComponent().appendingPathComponent("ContinuityTransfers",isDirectory:true).appendingPathComponent(projectID.uuidString,isDirectory:true)
            if let bytes=try WorkplaceContinuityDeletionIO.optionalRead(root:root,name:"index-v1.json",maximum:WorkplaceContinuityTransferLimits.maximumIndexBytes){
                let index=try JSONDecoder().decode(WorkplaceContinuityTransferIndex.self,from:bytes)
                guard index.valid,index.accountKey==accountKey,index.projectID==projectID,index.deletionEpoch==deletionEpoch else{throw CancellationError()}
            }else{guard deletionEpoch==nil else{throw CancellationError()}}
        }
    }
}
struct WorkplaceContinuityTransferPrepared:Sendable {
    let seriesID:UUID;let kind:WorkplaceContinuityTransferKind;let itemID:UUID;let sourceOriginalSHA256:String;let data:Data;let name:String;let mime:String;let isDerivative:Bool
    let destination:WorkplaceContinuityTeamDestination;let teamRevision:Int;let folderRevision:Int;let folderPlanID:UUID?
    let sourcePhotoIDs:[UUID]?
    var photoID:UUID? {kind == .photo ? itemID:nil}
    init(seriesID:UUID,photoID:UUID,sourceOriginalSHA256:String,data:Data,name:String,mime:String,isDerivative:Bool,destination:WorkplaceContinuityTeamDestination,teamRevision:Int,folderRevision:Int,folderPlanID:UUID?=nil){self.init(seriesID:seriesID,kind:.photo,itemID:photoID,sourceOriginalSHA256:sourceOriginalSHA256,data:data,name:name,mime:mime,isDerivative:isDerivative,destination:destination,teamRevision:teamRevision,folderRevision:folderRevision,folderPlanID:folderPlanID)}
    init(seriesID:UUID,kind:WorkplaceContinuityTransferKind,itemID:UUID,sourceOriginalSHA256:String,data:Data,name:String,mime:String,isDerivative:Bool,destination:WorkplaceContinuityTeamDestination,teamRevision:Int,folderRevision:Int,folderPlanID:UUID?=nil,sourcePhotoIDs:[UUID]?=nil){self.sourcePhotoIDs=sourcePhotoIDs;self.seriesID=seriesID;self.kind=kind;self.itemID=itemID;self.sourceOriginalSHA256=sourceOriginalSHA256;self.data=data;self.name=name;self.mime=mime;self.isDerivative=isDerivative;self.destination=destination;self.teamRevision=teamRevision;self.folderRevision=folderRevision;self.folderPlanID=folderPlanID}
}
/// A folder POST intent is persisted in full before the first network mutation.
/// Its key, parent and revision are replayed byte-for-byte after a lost reply.
struct WorkplaceContinuityTransferFolderRequest:Codable,Equatable,Sendable {
    let key:String;let parentID:UUID;let name:String;let teamRevision:Int
    var valid:Bool {WorkplaceContinuityTransferValidation.key(key) && WorkplaceContinuityTransferValidation.folderName(name) && teamRevision>0}
}
struct WorkplaceContinuityTransferFolderConfirmation:Codable,Equatable,Sendable {
    let accountID:String;let teamID:UUID;let folderID:UUID;let parentID:UUID;let name:String;let revision:Int;let live:Bool
    var valid:Bool {WorkplaceContinuityValidation.account(accountID) && WorkplaceContinuityTransferValidation.folderName(name) && revision>0 && live && folderID != parentID}
}
struct WorkplaceContinuityTransferFolderComponent:Equatable,Sendable {
    let semanticID:String;let name:String
    init(semanticID:String,name:String){self.semanticID=semanticID.precomposedStringWithCanonicalMapping;self.name=name}
    var valid:Bool {WorkplaceContinuityTransferValidation.semanticID(semanticID) && WorkplaceContinuityTransferValidation.folderName(name)}
}
struct WorkplaceContinuityTransferFolderStep:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let semanticID:String;let prefixID:String;let name:String;let key:String
    fileprivate(set) var request:WorkplaceContinuityTransferFolderRequest?
    fileprivate(set) var confirmation:WorkplaceContinuityTransferFolderConfirmation?
}
struct WorkplaceContinuityTransferFolderPlan:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let accountKey:String;let projectID:UUID;let seriesID:UUID
    let destination:WorkplaceContinuityTeamDestination;let createdAt:Date
    fileprivate(set) var steps:[WorkplaceContinuityTransferFolderStep]
    var resolvedFolderID:UUID? {steps.last?.confirmation?.folderID}
    var valid:Bool {
        guard WorkplaceContinuityTransferQueue.key(destination.accountID)==accountKey,destination.valid,createdAt.timeIntervalSince1970.isFinite,
              (1...8).contains(steps.count),Set(steps.map(\.id)).count==steps.count,Set(steps.map(\.key)).count==steps.count else{return false}
        var parent:UUID?=destination.folderID;var folderIDs:Set<UUID>=[destination.folderID];var semanticIDs:[String]=[]
        for step in steps {
            semanticIDs.append(step.semanticID)
            guard WorkplaceContinuityTransferValidation.semanticID(step.semanticID),step.prefixID==Self.prefixID(accountKey:accountKey,projectID:projectID,teamID:destination.onlineTeamID,baseFolderID:destination.folderID,semanticIDs:semanticIDs),WorkplaceContinuityTransferValidation.folderName(step.name),WorkplaceContinuityTransferValidation.key(step.key) else{return false}
            if let request=step.request {
                guard let parent,request.valid,request.key==step.key,request.name==step.name,request.parentID==parent else{return false}
            }
            if let c=step.confirmation {
                guard let request=step.request,c.valid,c.accountID==destination.accountID,c.teamID==destination.onlineTeamID,c.parentID==request.parentID,c.name==step.name,folderIDs.insert(c.folderID).inserted else{return false};parent=c.folderID
            }else{parent=nil}
        }
        return true
    }
    /// Length-prefixed UTF8 fields cannot collide through delimiters or Unicode
    /// decomposition. Identity includes the entire ordered path and base target.
    static func prefixID(accountKey:String,projectID:UUID,teamID:UUID,baseFolderID:UUID,semanticIDs:[String])->String {
        var bytes=Data()
        for part in [accountKey,projectID.uuidString.lowercased(),teamID.uuidString.lowercased(),baseFolderID.uuidString.lowercased()]+semanticIDs {
            let field=Data(part.precomposedStringWithCanonicalMapping.utf8);var length=UInt64(field.count).bigEndian
            withUnsafeBytes(of:&length){bytes.append(contentsOf:$0)};bytes.append(field)
        }
        return WorkplaceContinuityTransferQueue.hash(bytes)
    }
}
struct WorkplaceContinuityTransferJob:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let accountKey:String;let projectID:UUID;let seriesID:UUID;let kind:WorkplaceContinuityTransferKind;let itemID:UUID;let folderPlanID:UUID?
    var photoID:UUID? {kind == .photo ? itemID:nil}
    let sourceOriginalSHA256:String;fileprivate(set) var sourcePhotoIDs:[UUID]?=nil;let isDerivative:Bool;let destination:WorkplaceContinuityTeamDestination
    let intent:WorkplaceContinuityTransferIntent;let commitKey:String;let createdAt:Date
    fileprivate(set) var updatedAt:Date;fileprivate(set) var state:WorkplaceContinuityTransferState
    fileprivate(set) var reservation:WorkplaceContinuityTransferReservation?
    fileprivate(set) var confirmation:WorkplaceContinuityTransferConfirmation?
    fileprivate(set) var reconciliation:WorkplaceTeamFileReconciliation?=nil
    var deliveryConfirmed:Bool {state == .confirmed && (confirmation != nil || reconciliation?.isCommitted==true)}
    var settledWithoutCommit:Bool {state == .notCommitted && reconciliation?.state == .notCommitted}
    var settled:Bool {deliveryConfirmed || settledWithoutCommit}
    var canDiscardLocally:Bool {settled}
    fileprivate(set) var blockedFrom:WorkplaceContinuityTransferState?
    fileprivate(set) var blockReason:WorkplaceContinuityTransferBlockReason?
    var valid:Bool {
        guard WorkplaceContinuityValidation.sha(accountKey),WorkplaceContinuityValidation.sha(sourceOriginalSHA256),destination.valid,
              WorkplaceContinuityTransferQueue.key(destination.accountID)==accountKey,
              intent.valid,intent.teamID==destination.onlineTeamID,intent.folderID==destination.folderID,
              ((kind == .photo && intent.mime.hasPrefix("image/")) || (kind == .pdf && intent.mime=="application/pdf")),
              (isDerivative || intent.sha256==sourceOriginalSHA256),
              WorkplaceContinuityTransferValidation.key(commitKey),commitKey != intent.reserveKey,
              createdAt.timeIntervalSince1970.isFinite,updatedAt.timeIntervalSince1970.isFinite,updatedAt>=createdAt else{return false}
        if let ids=sourcePhotoIDs {guard kind == .pdf,!ids.isEmpty,ids.count<=1000,Set(ids).count==ids.count else{return false}}
        if let reservation {guard reservation.valid,matches(reservation) else{return false}}
        if let confirmation {guard confirmation.valid,matches(confirmation) else{return false}}
        if let reconciliation {
            guard reconciliation.isTerminal,reconciliation.matches(account:destination.accountID,intent:intent,reservation:reservation),confirmation==nil,blockedFrom==nil,blockReason==nil else{return false}
            return (state == .confirmed && reconciliation.isCommitted) || (state == .notCommitted && reconciliation.state == .notCommitted)
        }
        if state == .blocked {guard let blockedFrom,blockedFrom != .blocked,blockedFrom != .confirmed,blockedFrom != .notCommitted,blockReason != nil else{return false}}
        else if blockedFrom != nil || blockReason != nil{return false}
        switch state == .blocked ? blockedFrom!:state {
        case .waiting:return reservation==nil && confirmation==nil
        case .reserved,.transferUnknown,.commitPending:return reservation != nil && confirmation==nil
        case .confirmed:return reservation != nil && confirmation != nil
        case .blocked,.notCommitted:return false
        }
    }
    func matches(_ value:WorkplaceContinuityTransferReservation)->Bool {
        value.accountID==destination.accountID && value.teamID==intent.teamID && value.folderID==intent.folderID && value.name==intent.name && value.mime==intent.mime && value.size==intent.size && value.sha256==intent.sha256
    }
    func matches(_ value:WorkplaceContinuityTransferConfirmation)->Bool {
        guard let reservation else{return false}
        return value.accountID==destination.accountID && value.teamID==intent.teamID && value.uploadID==reservation.uploadID && value.fileID==reservation.fileID && value.folderID==intent.folderID && value.name==intent.name && value.mime==intent.mime && value.size==intent.size && value.sha256==intent.sha256
    }
}
struct WorkplaceContinuityTransferIndex:Codable,Equatable,Sendable {
    var schemaVersion=1;let accountKey:String;let projectID:UUID;var revision=0
    var jobs:[WorkplaceContinuityTransferJob]=[];var folderPlans:[WorkplaceContinuityTransferFolderPlan]=[]
    var requiredFeatures:[String]=[];var deletedSeriesIDs:[UUID]=[];var deletedItemIDs:[UUID]=[];var deletionEpoch:UUID?
    var orphanedJobIDs:[UUID]=[];var storedBytes=0
    enum CodingKeys:String,CodingKey {case schemaVersion,accountKey,projectID,revision,jobs,folderPlans,requiredFeatures,deletedSeriesIDs,deletedItemIDs,deletionEpoch}
    init(accountKey:String,projectID:UUID){self.accountKey=accountKey;self.projectID=projectID}
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        schemaVersion=try c.decode(Int.self,forKey:.schemaVersion);accountKey=try c.decode(String.self,forKey:.accountKey);projectID=try c.decode(UUID.self,forKey:.projectID);revision=try c.decode(Int.self,forKey:.revision)
        jobs=try c.decode([WorkplaceContinuityTransferJob].self,forKey:.jobs);folderPlans=try c.decode([WorkplaceContinuityTransferFolderPlan].self,forKey:.folderPlans)
        requiredFeatures=try c.decodeIfPresent([String].self,forKey:.requiredFeatures) ?? [];deletedSeriesIDs=try c.decodeIfPresent([UUID].self,forKey:.deletedSeriesIDs) ?? [];deletedItemIDs=try c.decodeIfPresent([UUID].self,forKey:.deletedItemIDs) ?? [];deletionEpoch=try c.decodeIfPresent(UUID.self,forKey:.deletionEpoch)
    }
    var envelopeValid:Bool {
        if schemaVersion==1{return requiredFeatures.isEmpty && deletedSeriesIDs.isEmpty && deletedItemIDs.isEmpty && deletionEpoch==nil && jobs.allSatisfy{$0.sourcePhotoIDs==nil && $0.reconciliation==nil}}
        return schemaVersion==2 && !requiredFeatures.isEmpty && requiredFeatures==Array(Set(requiredFeatures)).sorted() && Set(requiredFeatures).isSubset(of:["local-deletion-v1","pdf-lineage-v1","team-file-reconcile-v2"])
        && (!requiredFeatures.contains("local-deletion-v1") || deletionEpoch != nil)
        && ((deletedSeriesIDs.isEmpty && deletedItemIDs.isEmpty && deletionEpoch==nil) || requiredFeatures.contains("local-deletion-v1"))
        && (!jobs.contains{$0.reconciliation != nil} || requiredFeatures.contains("team-file-reconcile-v2"))
        && (!jobs.contains{$0.sourcePhotoIDs != nil} || requiredFeatures.contains("pdf-lineage-v1"))
        && deletedSeriesIDs.count<=WorkplaceContinuityLimits.maximumTombstones && deletedItemIDs.count<=WorkplaceContinuityLimits.maximumTombstones
        && Set(deletedSeriesIDs).count==deletedSeriesIDs.count && Set(deletedItemIDs).count==deletedItemIDs.count
        && !jobs.contains{deletedSeriesIDs.contains($0.seriesID) || deletedItemIDs.contains($0.itemID) || !Set($0.sourcePhotoIDs ?? []).isDisjoint(with:deletedItemIDs)} && !folderPlans.contains{deletedSeriesIDs.contains($0.seriesID)}
    }
    /// Read-only exact connection lookup. Names never change identity; a new
    /// semantic path requires an explicit createFolderPlan user action.
    func folderPlan(seriesID:UUID,destination:WorkplaceContinuityTeamDestination,components:[WorkplaceContinuityTransferFolderComponent])->WorkplaceContinuityTransferFolderPlan? {
        guard WorkplaceContinuityTransferQueue.key(destination.accountID)==accountKey else{return nil}
        let ids=components.map(\.semanticID)
        return folderPlans.first{$0.seriesID==seriesID && $0.destination.onlineTeamID==destination.onlineTeamID && $0.destination.folderID==destination.folderID && $0.steps.map(\.semanticID)==ids}
    }
    var valid:Bool {
        guard envelopeValid,WorkplaceContinuityValidation.sha(accountKey),revision>=0,revision<Int.max,
              jobs.count<=WorkplaceContinuityTransferLimits.maximumJobs,folderPlans.count<=500,
              Set(folderPlans.map(\.id)).count==folderPlans.count,Set(jobs.map(\.id)).count==jobs.count else{return false}
        var keys=Set(jobs.flatMap{[$0.intent.reserveKey,$0.commitKey]})
        guard keys.count==jobs.count*2 else{return false}
        var shared:[String:WorkplaceContinuityTransferFolderStep]=[:],stepIDs:[UUID:String]=[:],serverIDs:[UUID:String]=[:],planScopes=Set<String>()
        for plan in folderPlans {
            guard plan.valid,plan.accountKey==accountKey,plan.projectID==projectID,
                  planScopes.insert(plan.seriesID.uuidString+plan.steps.last!.prefixID).inserted else{return false}
            for step in plan.steps {
                if let prior=shared[step.prefixID] {guard prior==step else{return false}}
                else {
                    guard keys.insert(step.key).inserted,stepIDs[step.id]==nil else{return false}
                    if let folder=step.confirmation?.folderID {guard serverIDs[folder]==nil else{return false};serverIDs[folder]=step.prefixID}
                    shared[step.prefixID]=step;stepIDs[step.id]=step.prefixID
                }
            }
        }
        for job in jobs {
            guard job.valid,job.accountKey==accountKey,job.projectID==projectID else{return false}
            if let planID=job.folderPlanID {guard let plan=folderPlans.first(where:{$0.id==planID}),plan.seriesID==job.seriesID,plan.destination.onlineTeamID==job.intent.teamID,plan.resolvedFolderID==job.intent.folderID else{return false}}
        }
        return true
    }
}
enum WorkplaceContinuityTransferLimits {
    static let maximumFileBytes=25*1024*1024,maximumProjectBytes=512*1024*1024,maximumIndexBytes=8*1024*1024,maximumJobs=2000
}
private enum WorkplaceContinuityTransferValidation {
    static func key(_ value:String)->Bool {value.range(of:"^[A-Za-z0-9_-]{8,128}$",options:.regularExpression) != nil}
    static func semanticID(_ value:String)->Bool {WorkplaceContinuityValidation.text(value,maximum:400,empty:false) && value==value.trimmingCharacters(in:.whitespacesAndNewlines) && value==value.precomposedStringWithCanonicalMapping}
    static func folderName(_ value:String)->Bool {WorkplaceContinuityValidation.filename(value) && value.utf16.count<=160 && value==value.trimmingCharacters(in:.whitespacesAndNewlines)}
    static func payload(name:String,mime:String,size:Int,sha256:String)->Bool {
        guard WorkplaceContinuityValidation.filename(name),name == name.trimmingCharacters(in:.whitespacesAndNewlines),(1...WorkplaceContinuityTransferLimits.maximumFileBytes).contains(size),WorkplaceContinuityValidation.sha(sha256) else{return false}
        let ext=(name as NSString).pathExtension.lowercased()
        return (mime=="image/jpeg" && ["jpg","jpeg"].contains(ext)) || (mime=="image/png" && ext=="png") || (mime=="application/pdf" && ext=="pdf")
    }
}

/// Append-only transfer payloads and revision-checked job metadata. Unknown PUTs
/// retain their reservation; only the network owner may inspect that reservation
/// and decide its next explicit request. This actor never starts a network task.
actor WorkplaceContinuityTransferQueue {
    nonisolated let accountKey:String;nonisolated let projectID:UUID
    private let accountID:String;private let projectRoot:URL;private let root:URL
    private let authorization:WorkplaceStorageAuthorization
    private let fm=FileManager.default
    #if SCREENPLAY_MODEL_TESTS
    private var testCheckpoint:(@Sendable(String)throws->Void)?
    func setTestCheckpoint(_ value:(@Sendable(String)throws->Void)?){testCheckpoint=value}
    #endif
    init(accountID:String,projectID:UUID,projectRoot:URL,authorization:WorkplaceStorageAuthorization){
        self.accountID=accountID;self.accountKey=Self.key(accountID);self.projectID=projectID;self.projectRoot=projectRoot;self.authorization=authorization
        root=projectRoot.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("ContinuityTransfers",isDirectory:true).appendingPathComponent(projectID.uuidString,isDirectory:true)
    }
    nonisolated static func key(_ accountID:String)->String {hash(Data(accountID.utf8))}
    nonisolated static func hash(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
    func load()throws->WorkplaceContinuityTransferIndex {
        try locked{fd,generation in var value=try readIndex(fd);try inventory(&value);try check(generation);return value}
    }
    func enqueue(_ prepared:WorkplaceContinuityTransferPrepared,expectedRevision:Int)throws->WorkplaceContinuityTransferIndex {
        guard !prepared.data.isEmpty,prepared.data.count<=WorkplaceContinuityTransferLimits.maximumFileBytes else{throw WorkplaceContinuityError.tooLarge}
        let payloadSHA=Self.hash(prepared.data)
        guard prepared.destination.valid,prepared.destination.accountID==accountID,
              WorkplaceContinuityValidation.sha(prepared.sourceOriginalSHA256),
              WorkplaceContinuityTransferValidation.payload(name:prepared.name,mime:prepared.mime,size:prepared.data.count,sha256:payloadSHA),
              prepared.teamRevision>0,prepared.folderRevision>0,
              ((prepared.kind == .photo && prepared.mime.hasPrefix("image/")) || (prepared.kind == .pdf && prepared.mime=="application/pdf")),
              prepared.isDerivative || payloadSHA==prepared.sourceOriginalSHA256 else{throw WorkplaceContinuityError.invalidPhoto}
        if let ids=prepared.sourcePhotoIDs{guard prepared.kind == .pdf,!ids.isEmpty,ids.count<=1000,Set(ids).count==ids.count else{throw WorkplaceContinuityError.invalidPhoto}}
        return try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision);try inventory(&value)
            guard !value.deletedSeriesIDs.contains(prepared.seriesID),!value.deletedItemIDs.contains(prepared.itemID),Set(prepared.sourcePhotoIDs ?? []).isDisjoint(with:value.deletedItemIDs) else{throw WorkplaceContinuityError.conflict}
            if let planID=prepared.folderPlanID {
                guard let plan=value.folderPlans.first(where:{$0.id==planID}),plan.seriesID==prepared.seriesID,plan.destination.onlineTeamID==prepared.destination.onlineTeamID,plan.resolvedFolderID==prepared.destination.folderID else{throw WorkplaceContinuityError.conflict}
            }
            // Repeating enqueue after an uncertain local acknowledgement never
            // creates a second upload to this same immutable photo/target pair.
            if let prior=value.jobs.first(where:{!$0.settledWithoutCommit && $0.kind==prepared.kind && ($0.itemID==prepared.itemID || (prepared.kind == .pdf && $0.intent.sha256==payloadSHA)) && $0.seriesID==prepared.seriesID && $0.destination.onlineTeamID==prepared.destination.onlineTeamID && $0.destination.folderID==prepared.destination.folderID}) {
                guard prior.sourceOriginalSHA256==prepared.sourceOriginalSHA256,prior.intent.sha256==payloadSHA,prior.intent.size==prepared.data.count,prior.intent.name==prepared.name,prior.intent.mime==prepared.mime,prior.isDerivative==prepared.isDerivative,prior.sourcePhotoIDs==prepared.sourcePhotoIDs else{throw WorkplaceContinuityError.conflict}
                _ = try readPayload(prior);try check(generation);return value
            }
            guard value.jobs.count<WorkplaceContinuityTransferLimits.maximumJobs,prepared.data.count<=WorkplaceContinuityTransferLimits.maximumProjectBytes-value.storedBytes else{throw WorkplaceContinuityError.quota}
            let id=UUID(),now=Date()
            let intent=WorkplaceContinuityTransferIntent(teamID:prepared.destination.onlineTeamID,folderID:prepared.destination.folderID,teamRevision:prepared.teamRevision,folderRevision:prepared.folderRevision,name:prepared.name,mime:prepared.mime,size:prepared.data.count,sha256:payloadSHA,reserveKey:"ctr-r-"+UUID().uuidString.lowercased())
            let job=WorkplaceContinuityTransferJob(id:id,accountKey:accountKey,projectID:projectID,seriesID:prepared.seriesID,kind:prepared.kind,itemID:prepared.itemID,folderPlanID:prepared.folderPlanID,sourceOriginalSHA256:prepared.sourceOriginalSHA256,sourcePhotoIDs:prepared.sourcePhotoIDs,isDerivative:prepared.isDerivative,destination:prepared.destination,intent:intent,commitKey:"ctr-c-"+UUID().uuidString.lowercased(),createdAt:now,updatedAt:now,state:.waiting,reservation:nil,confirmation:nil,blockedFrom:nil,blockReason:nil)
            guard job.valid else{throw WorkplaceContinuityError.invalidPhoto}
            if prepared.sourcePhotoIDs != nil {value.schemaVersion=2;value.requiredFeatures=Array(Set(value.requiredFeatures).union(["pdf-lineage-v1"])).sorted()}
            let objects=root.appendingPathComponent("objects",isDirectory:true);try makeDirectory(objects)
            let directory=objects.appendingPathComponent(id.uuidString.lowercased(),isDirectory:true);try makeDirectory(directory)
            let objectFD=try Self.openDirectory(directory);defer{Darwin.close(objectFD)}
            try writeNew(prepared.data,name:"payload",directory:directory,fd:objectFD,generation:generation)
            guard Darwin.fsync(objectFD)==0 else{throw WorkplaceContinuityError.saveFailed}
            try checkpoint("afterPayload");try check(generation);value.jobs.append(job)
            return try commit(value,fd:fd,generation:generation)
        }
    }
    /// Names are frozen on the first plan for this series/base-folder pair.
    /// Later locale or display-name changes reuse the same plan, never new keys.
    func createFolderPlan(seriesID:UUID,destination:WorkplaceContinuityTeamDestination,components:[WorkplaceContinuityTransferFolderComponent],expectedRevision:Int)throws->WorkplaceContinuityTransferIndex {
        guard destination.valid,destination.accountID==accountID,(1...8).contains(components.count),components.allSatisfy(\.valid) else{throw WorkplaceContinuityError.invalidSeries}
        return try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision)
            guard !value.deletedSeriesIDs.contains(seriesID) else{throw WorkplaceContinuityError.conflict}
            if value.folderPlan(seriesID:seriesID,destination:destination,components:components) != nil {try inventory(&value);return value}
            guard value.folderPlans.count<500 else{throw WorkplaceContinuityError.quota}
            var existing:[String:WorkplaceContinuityTransferFolderStep]=[:],siblings:[String:[WorkplaceContinuityTransferFolderStep]]=[:]
            for plan in value.folderPlans {
                var ids:[String]=[]
                for step in plan.steps {
                    let parent=WorkplaceContinuityTransferFolderPlan.prefixID(accountKey:accountKey,projectID:projectID,teamID:plan.destination.onlineTeamID,baseFolderID:plan.destination.folderID,semanticIDs:ids)
                    existing[step.prefixID]=step;siblings[parent,default:[]].append(step);ids.append(step.semanticID)
                }
            }
            var semanticIDs:[String]=[];var steps:[WorkplaceContinuityTransferFolderStep]=[]
            for component in components {
                let parent=WorkplaceContinuityTransferFolderPlan.prefixID(accountKey:accountKey,projectID:projectID,teamID:destination.onlineTeamID,baseFolderID:destination.folderID,semanticIDs:semanticIDs)
                semanticIDs.append(component.semanticID)
                let prefix=WorkplaceContinuityTransferFolderPlan.prefixID(accountKey:accountKey,projectID:projectID,teamID:destination.onlineTeamID,baseFolderID:destination.folderID,semanticIDs:semanticIDs)
                if let prior=existing[prefix] {steps.append(prior)}
                else {
                    let name=component.name.precomposedStringWithCanonicalMapping.lowercased()
                    guard !(siblings[parent] ?? []).contains(where:{$0.prefixID != prefix && $0.name.precomposedStringWithCanonicalMapping.lowercased()==name}) else{throw WorkplaceContinuityError.conflict}
                    steps.append(.init(id:UUID(),semanticID:component.semanticID,prefixID:prefix,name:component.name,key:"ctr-f-"+UUID().uuidString.lowercased(),request:nil,confirmation:nil))
                }
            }
            value.folderPlans.append(.init(id:UUID(),accountKey:accountKey,projectID:projectID,seriesID:seriesID,destination:destination,createdAt:Date(),steps:steps))
            return try commit(value,fd:fd,generation:generation)
        }
    }
    func prepareFolderStep(planID:UUID,stepID:UUID,parentID:UUID,teamRevision:Int,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try changePlan(planID,expectedRevision:expectedRevision,lease:lease){plan in
            guard let i=plan.steps.firstIndex(where:{$0.id==stepID}),teamRevision>0 else{throw WorkplaceContinuityError.conflict}
            let expectedParent=i==0 ? plan.destination.folderID:plan.steps[i-1].confirmation?.folderID
            guard expectedParent==parentID else{throw WorkplaceContinuityError.conflict}
            let request=WorkplaceContinuityTransferFolderRequest(key:plan.steps[i].key,parentID:parentID,name:plan.steps[i].name,teamRevision:teamRevision)
            if let prior=plan.steps[i].request {guard prior==request else{throw WorkplaceContinuityError.conflict};return}
            plan.steps[i].request=request
        }
    }
    func confirmFolderStep(planID:UUID,stepID:UUID,confirmation:WorkplaceContinuityTransferFolderConfirmation,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try changePlan(planID,expectedRevision:expectedRevision,lease:lease){plan in
            guard let i=plan.steps.firstIndex(where:{$0.id==stepID}),let request=plan.steps[i].request,confirmation.valid,confirmation.accountID==self.accountID,confirmation.teamID==plan.destination.onlineTeamID,confirmation.parentID==request.parentID,confirmation.name==request.name else{throw WorkplaceContinuityError.conflict}
            if let prior=plan.steps[i].confirmation {guard prior==confirmation else{throw WorkplaceContinuityError.conflict};return}
            plan.steps[i].confirmation=confirmation
        }
    }
    private func changePlan(_ id:UUID,expectedRevision:Int,lease:WorkplaceContinuityTransferLease,_ mutate:(inout WorkplaceContinuityTransferFolderPlan)throws->Void)throws->WorkplaceContinuityTransferIndex {
        try validateLease(lease)
        return try locked{fd,generation in
            try validateLease(lease);var value=try readIndex(fd);try expected(value,expectedRevision)
            guard let i=value.folderPlans.firstIndex(where:{$0.id==id}) else{throw WorkplaceContinuityError.conflict}
            var plan=value.folderPlans[i];try mutate(&plan);guard plan.valid else{throw WorkplaceContinuityError.conflict}
            if plan==value.folderPlans[i]{try inventory(&value);return value}
            // Shared prefixes are one logical node even when several series
            // reference them. Publish their exact state atomically to every plan.
            let shared=Dictionary(uniqueKeysWithValues:plan.steps.map{($0.prefixID,$0)})
            for n in value.folderPlans.indices {
                value.folderPlans[n].steps=value.folderPlans[n].steps.map{shared[$0.prefixID] ?? $0}
            }
            return try commit(value,fd:fd,generation:generation)
        }
    }
    func lease()throws->WorkplaceContinuityTransferLease {
        try locked{fd,generation in
            let value=try readIndex(fd)
            return .init(authorization:authorization,generation:generation,accountKey:accountKey,projectID:projectID,projectRoot:projectRoot,deletionEpoch:value.deletionEpoch)
        }
    }
    func payloadData(jobID:UUID,lease:WorkplaceContinuityTransferLease)throws->Data {
        try validateLease(lease);try checkpoint("beforePayloadReadLock")
        return try locked{fd,generation in
            try validateLease(lease)
            let value=try readIndex(fd);guard let job=value.jobs.first(where:{$0.id==jobID}) else{throw WorkplaceContinuityError.invalidPhoto}
            let bytes=try readPayload(job);try check(generation);try validateLease(lease);return bytes
        }
    }
    /// A reply can refresh expiry metadata but can never replace the upload or
    /// file ID, rewind a started PUT, or alter its payload/target intent.
    func markReserved(jobID:UUID,reservation:WorkplaceContinuityTransferReservation,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            guard [.waiting,.reserved,.transferUnknown,.commitPending].contains(job.state),reservation.valid,job.matches(reservation),reservation.accountID==self.accountID else{throw WorkplaceContinuityError.conflict}
            if let prior=job.reservation {
                guard prior.uploadID==reservation.uploadID,prior.fileID==reservation.fileID,prior.commitUntil==reservation.commitUntil,reservation.storageUntil>=prior.storageUntil else{throw WorkplaceContinuityError.conflict}
            }
            job.reservation=reservation;if job.state == .waiting{job.state = .reserved}
        }
    }
    /// Persist before issuing PUT, including the first attempt. A crash during
    /// PUT is therefore inspected under the same reservation on the next run.
    func markTransferUnknown(jobID:UUID,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            guard [.reserved,.transferUnknown].contains(job.state) else{throw WorkplaceContinuityError.conflict}
            job.state = .transferUnknown
        }
    }
    func markCommitPending(jobID:UUID,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            guard [.transferUnknown,.commitPending].contains(job.state) else{throw WorkplaceContinuityError.conflict}
            job.state = .commitPending
        }
    }
    func confirm(jobID:UUID,confirmation:WorkplaceContinuityTransferConfirmation,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            if job.state == .confirmed {guard job.confirmation==confirmation else{throw WorkplaceContinuityError.conflict};return}
            guard [.reserved,.transferUnknown,.commitPending].contains(job.state),confirmation.valid,job.matches(confirmation),confirmation.accountID==self.accountID else{throw WorkplaceContinuityError.conflict}
            job.confirmation=confirmation;job.state = .confirmed
        }
    }
    func reconcile(jobID:UUID,evidence:WorkplaceTeamFileReconciliation,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            guard !job.settled,evidence.isTerminal,evidence.matches(account:self.accountID,intent:job.intent,reservation:job.reservation) else{throw WorkplaceContinuityError.conflict}
            job.reconciliation=evidence;job.state=evidence.isCommitted ? .confirmed:.notCommitted;job.blockedFrom=nil;job.blockReason=nil
        }
    }
    func block(jobID:UUID,reason:WorkplaceContinuityTransferBlockReason,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            guard !job.settled else{throw WorkplaceContinuityError.conflict}
            if job.state != .blocked{job.blockedFrom=job.state};job.state = .blocked;job.blockReason=reason
        }
    }
    /// Explicit user recovery restores the exact previous phase. In particular,
    /// an unknown PUT can never become a new waiting reservation.
    func unblock(jobID:UUID,expectedRevision:Int,lease:WorkplaceContinuityTransferLease)throws->WorkplaceContinuityTransferIndex {
        try change(jobID,expectedRevision:expectedRevision,lease:lease){job in
            guard job.state == .blocked,let prior=job.blockedFrom,prior != .blocked,prior != .confirmed,prior != .notCommitted else{throw WorkplaceContinuityError.conflict}
            job.state=prior;job.blockedFrom=nil;job.blockReason=nil
        }
    }
    private func change(_ id:UUID,expectedRevision:Int,lease:WorkplaceContinuityTransferLease,_ mutate:(inout WorkplaceContinuityTransferJob)throws->Void)throws->WorkplaceContinuityTransferIndex {
        try validateLease(lease)
        return try locked{fd,generation in
            try validateLease(lease)
            var value=try readIndex(fd);try expected(value,expectedRevision);try inventory(&value)
            guard let i=value.jobs.firstIndex(where:{$0.id==id}) else{throw WorkplaceContinuityError.invalidPhoto}
            var job=value.jobs[i];try mutate(&job);guard job.valid else{throw WorkplaceContinuityError.conflict}
            if job==value.jobs[i]{try check(generation);return value}
            job.updatedAt=max(Date(),job.updatedAt);value.jobs[i]=job
            if job.reconciliation != nil {value.schemaVersion=2;value.requiredFeatures=Array(Set(value.requiredFeatures).union(["team-file-reconcile-v2"])).sorted()}
            return try commit(value,fd:fd,generation:generation)
        }
    }
    private func validateLease(_ lease:WorkplaceContinuityTransferLease)throws {
        guard lease.authorization === authorization,lease.accountKey==accountKey,lease.projectID==projectID else{throw CancellationError()}
        try lease.checkAuthorization()
    }
    private func readPayload(_ job:WorkplaceContinuityTransferJob)throws->Data {
        let objects=root.appendingPathComponent("objects",isDirectory:true),directory=objects.appendingPathComponent(job.id.uuidString.lowercased(),isDirectory:true)
        let rootFD=try Self.openDirectory(root);defer{Darwin.close(rootFD)}
        let objectsFD=try Self.openDirectory(objects);defer{Darwin.close(objectsFD)}
        let fd=try Self.openDirectory(directory);defer{Darwin.close(fd)}
        let bytes=try Self.readFile(fd:fd,name:"payload",maximum:WorkplaceContinuityTransferLimits.maximumFileBytes)
        guard bytes.count==job.intent.size,Self.hash(bytes)==job.intent.sha256 else{throw WorkplaceContinuityError.unavailable};return bytes
    }
    private func check(_ generation:UUID)throws {try authorization.check();try authorization.check(generation)}
    private func expected(_ value:WorkplaceContinuityTransferIndex,_ revision:Int)throws {guard revision>=0,revision<Int.max,value.revision==revision else{throw WorkplaceContinuityError.conflict}}
    private func checkpoint(_ name:String)throws {
        #if SCREENPLAY_MODEL_TESTS
        try testCheckpoint?(name)
        #endif
    }
    private func locked<T>(_ work:(Int32,UUID)throws->T)throws->T {
        let registry=projectRoot.deletingLastPathComponent().deletingLastPathComponent()
        return try LocalWorkDeletionFence.withProjectAccess(registry:registry,projectID:projectID){
            try WorkplaceContinuityDeletionIO.assertNoPending(projectRoot:projectRoot)
            return try lockedProject(work)
        }
    }
    private func lockedProject<T>(_ work:(Int32,UUID)throws->T)throws->T {
        try authorization.check();let generation=authorization.generation();try check(generation)
        guard WorkplaceContinuityValidation.account(accountID) else{throw WorkplaceContinuityError.invalidAccount}
        let dataRoot=projectRoot.deletingLastPathComponent(),registry=dataRoot.deletingLastPathComponent(),accountRoot=registry.deletingLastPathComponent()
        guard projectRoot.isFileURL,projectRoot.path==projectRoot.standardizedFileURL.path,projectRoot.path==projectRoot.resolvingSymlinksInPath().path,
              UUID(uuidString:projectRoot.lastPathComponent)==projectID,dataRoot.lastPathComponent=="data",registry.lastPathComponent=="LocalProjects",accountRoot.lastPathComponent==accountKey else{throw WorkplaceContinuityError.invalidProject}
        try makeDirectory(root.deletingLastPathComponent());try makeDirectory(root)
        let fd=try Self.openDirectory(root);defer{Darwin.close(fd)}
        let file=Darwin.openat(fd,"transfers.lock",O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard file>=0 else{throw WorkplaceContinuityError.unavailable};defer{Darwin.close(file)}
        var info=stat();guard Darwin.fstat(file,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,workplaceContinuityTransferFlock(file,LOCK_EX)==0 else{throw WorkplaceContinuityError.unavailable}
        defer{_ = workplaceContinuityTransferFlock(file,LOCK_UN)}
        try check(generation);return try work(fd,generation)
    }
    private func makeDirectory(_ url:URL)throws {
        guard url.isFileURL,url.path==url.standardizedFileURL.path,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
        try fm.createDirectory(at:url,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        let fd=try Self.openDirectory(url);defer{Darwin.close(fd)};try protect(url,directory:true)
    }
    private func protect(_ url:URL,directory:Bool)throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700:0o600],ofItemAtPath:url.path)
        var url=url,values=URLResourceValues();values.isExcludedFromBackup=false;try url.setResourceValues(values)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
    private func readIndex(_ fd:Int32)throws->WorkplaceContinuityTransferIndex {
        var info=stat();let found=Darwin.fstatat(fd,"index-v1.json",&info,AT_SYMLINK_NOFOLLOW)
        if found != 0 {guard errno==ENOENT else{throw WorkplaceContinuityError.unavailable};return .init(accountKey:accountKey,projectID:projectID)}
        let bytes=try Self.readFile(fd:fd,name:"index-v1.json",maximum:WorkplaceContinuityTransferLimits.maximumIndexBytes)
        guard let value=try? JSONDecoder().decode(WorkplaceContinuityTransferIndex.self,from:bytes),value.valid,value.accountKey==accountKey,value.projectID==projectID,value.jobs.allSatisfy({$0.destination.accountID==accountID}) else{throw WorkplaceContinuityError.unavailable}
        return value
    }
    private func commit(_ proposed:WorkplaceContinuityTransferIndex,fd:Int32,generation:UUID)throws->WorkplaceContinuityTransferIndex {
        var next=proposed;guard next.revision<Int.max-1 else{throw WorkplaceContinuityError.quota};next.revision+=1
        guard next.valid else{throw WorkplaceContinuityError.conflict}
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys];let bytes=try encoder.encode(next)
        guard bytes.count<=WorkplaceContinuityTransferLimits.maximumIndexBytes else{throw WorkplaceContinuityError.quota}
        var actual=next;try inventory(&actual)
        guard bytes.count<=WorkplaceContinuityTransferLimits.maximumProjectBytes-actual.storedBytes else{throw WorkplaceContinuityError.quota}
        try checkpoint("beforeIndexCommit");try check(generation)
        let name="index-pending-"+UUID().uuidString.lowercased()
        try writeNew(bytes,name:name,directory:root,fd:fd,generation:generation);try check(generation)
        guard Darwin.renameat(fd,name,fd,"index-v1.json")==0,Darwin.fsync(fd)==0 else{throw WorkplaceContinuityError.saveFailed}
        try checkpoint("afterIndexCommit");try check(generation);try inventory(&next);return next
    }
    private func writeNew(_ data:Data,name:String,directory:URL,fd:Int32,generation:UUID)throws {
        try check(generation);let file=Darwin.openat(fd,name,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard file>=0 else{throw WorkplaceContinuityError.saveFailed};defer{Darwin.close(file)}
        try data.withUnsafeBytes{buffer in
            guard let base=buffer.baseAddress else{throw WorkplaceContinuityError.saveFailed};var offset=0
            while offset<data.count{try check(generation);let count=Darwin.write(file,base.advanced(by:offset),min(1024*1024,data.count-offset));guard count>0 else{throw WorkplaceContinuityError.saveFailed};offset+=count}
        }
        guard Darwin.fsync(file)==0 else{throw WorkplaceContinuityError.saveFailed};try protect(directory.appendingPathComponent(name),directory:false);try check(generation)
    }
    private func inventory(_ value:inout WorkplaceContinuityTransferIndex)throws {
        var total=0,ids=Set<UUID>(),entries=0
        for url in try fm.contentsOfDirectory(at:root,includingPropertiesForKeys:nil) {
            let name=url.lastPathComponent;entries+=1
            guard entries<=WorkplaceContinuityTransferLimits.maximumJobs*3+4 else{throw WorkplaceContinuityError.quota}
            if name=="objects" {
                let objects=root.appendingPathComponent("objects",isDirectory:true)
                let objectsFD=try Self.openDirectory(objects);defer{Darwin.close(objectsFD)}
                for object in try fm.contentsOfDirectory(at:objects,includingPropertiesForKeys:nil) {
                    entries+=1;guard entries<=WorkplaceContinuityTransferLimits.maximumJobs*3+4,let id=UUID(uuidString:object.lastPathComponent),object.lastPathComponent==id.uuidString.lowercased() else{throw WorkplaceContinuityError.unavailable}
                    let directory=objects.appendingPathComponent(object.lastPathComponent,isDirectory:true)
                    ids.insert(id);let fd=try Self.openDirectory(directory);defer{Darwin.close(fd)}
                    for blob in try fm.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil) {
                        guard blob.lastPathComponent=="payload" else{throw WorkplaceContinuityError.unavailable}
                        total+=try Self.fileSize(fd:fd,name:"payload",maximum:WorkplaceContinuityTransferLimits.maximumFileBytes)
                    }
                    guard total<=WorkplaceContinuityTransferLimits.maximumProjectBytes else{throw WorkplaceContinuityError.quota}
                }
            }else{
                let suffix=String(name.dropFirst("index-pending-".count))
                guard name=="index-v1.json" || name=="transfers.lock" || (name.hasPrefix("index-pending-") && UUID(uuidString:suffix)?.uuidString.lowercased()==suffix) else{throw WorkplaceContinuityError.unavailable}
                let fd=try Self.openDirectory(root);defer{Darwin.close(fd)}
                total+=try Self.fileSize(fd:fd,name:name,maximum:WorkplaceContinuityTransferLimits.maximumIndexBytes)
            }
            guard total<=WorkplaceContinuityTransferLimits.maximumProjectBytes else{throw WorkplaceContinuityError.quota}
        }
        guard Set(value.jobs.map(\.id)).isSubset(of:ids) else{throw WorkplaceContinuityError.unavailable}
        for job in value.jobs {
            let directory=root.appendingPathComponent("objects",isDirectory:true).appendingPathComponent(job.id.uuidString.lowercased(),isDirectory:true)
            let fd=try Self.openDirectory(directory);defer{Darwin.close(fd)}
            guard try Self.fileSize(fd:fd,name:"payload",maximum:WorkplaceContinuityTransferLimits.maximumFileBytes)==job.intent.size else{throw WorkplaceContinuityError.unavailable}
        }
        value.orphanedJobIDs=ids.subtracting(Set(value.jobs.map(\.id))).sorted{$0.uuidString<$1.uuidString};value.storedBytes=total
    }
    private nonisolated static func openDirectory(_ url:URL)throws->Int32 {
        guard url.isFileURL,url.path==url.standardizedFileURL.path,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
        let fd=Darwin.open(url.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw WorkplaceContinuityError.unavailable};var info=stat()
        guard Darwin.fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFDIR else{Darwin.close(fd);throw WorkplaceContinuityError.unavailable};return fd
    }
    private nonisolated static func fileSize(fd:Int32,name:String,maximum:Int)throws->Int {
        var info=stat();guard Darwin.fstatat(fd,name,&info,AT_SYMLINK_NOFOLLOW)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_size>=0,info.st_size<=maximum else{throw WorkplaceContinuityError.unavailable};return Int(info.st_size)
    }
    private nonisolated static func readFile(fd:Int32,name:String,maximum:Int)throws->Data {
        let file=Darwin.openat(fd,name,O_RDONLY|O_NOFOLLOW);guard file>=0 else{throw WorkplaceContinuityError.unavailable};defer{Darwin.close(file)}
        var info=stat();guard Darwin.fstat(file,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_size>0,info.st_size<=maximum else{throw WorkplaceContinuityError.unavailable}
        var result=Data(),buffer=[UInt8](repeating:0,count:64*1024)
        while true{let count=Darwin.read(file,&buffer,min(buffer.count,maximum-result.count+1));guard count>=0 else{throw WorkplaceContinuityError.unavailable};if count==0{break};result.append(contentsOf:buffer.prefix(count));guard result.count<=maximum else{throw WorkplaceContinuityError.tooLarge}}
        guard result.count==Int(info.st_size) else{throw WorkplaceContinuityError.unavailable};return result
    }
    nonisolated static func withDeletionAccess<T>(accountID:String,projectID:UUID,projectRoot:URL,authorization:WorkplaceStorageAuthorization,_ body:(inout WorkplaceContinuityTransferDeletionAccess)throws->T)throws->T {
        try authorization.check();let generation=authorization.generation();try authorization.check(generation)
        let registry=try WorkplaceContinuityDeletionIO.registry(accountID:accountID,projectID:projectID,projectRoot:projectRoot)
        try LocalWorkDeletionFence.assertProjectActive(registry:registry,projectID:projectID)
        let root=registry.deletingLastPathComponent().appendingPathComponent("ContinuityTransfers",isDirectory:true).appendingPathComponent(projectID.uuidString,isDirectory:true)
        try WorkplaceContinuityDeletionIO.makeDirectory(root)
        let fd=try WorkplaceContinuityDeletionIO.openDirectory(root);defer{Darwin.close(fd)}
        let lock=Darwin.openat(fd,"transfers.lock",O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard lock>=0 else{throw WorkplaceContinuityError.unavailable};defer{Darwin.close(lock)}
        var info=stat();guard Darwin.fstat(lock,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,workplaceContinuityTransferFlock(lock,LOCK_EX|LOCK_NB)==0 else{throw WorkplaceContinuityError.unavailable}
        defer{_ = workplaceContinuityTransferFlock(lock,LOCK_UN)}
        var index=WorkplaceContinuityTransferIndex(accountKey:key(accountID),projectID:projectID)
        if let bytes=try WorkplaceContinuityDeletionIO.optionalRead(root:root,name:"index-v1.json",maximum:WorkplaceContinuityTransferLimits.maximumIndexBytes){index=try JSONDecoder().decode(WorkplaceContinuityTransferIndex.self,from:bytes)}
        guard index.valid,index.accountKey==key(accountID),index.projectID==projectID,index.jobs.allSatisfy({$0.destination.accountID==accountID}) else{throw WorkplaceContinuityError.unavailable}
        var access=WorkplaceContinuityTransferDeletionAccess(root:root,fd:fd,index:index,authorization:authorization,generation:generation)
        return try body(&access)
    }

}

/// A local deletion never treats an uncertain request as an absent upload.
enum WorkplaceContinuityDeletionPolicy {
    static func transfersSettled(_ index:WorkplaceContinuityTransferIndex,seriesIDs:Set<UUID>?=nil)->Bool {
        guard index.valid else{return false}
        return index.jobs.filter{seriesIDs?.contains($0.seriesID) ?? true}.allSatisfy{$0.settled}
        && index.folderPlans.filter{seriesIDs?.contains($0.seriesID) ?? true}.allSatisfy{$0.steps.allSatisfy{$0.request==nil || $0.confirmation != nil}}
    }
}
struct WorkplaceContinuityTransferDeletionAccess {
    let root:URL;let fd:Int32;var index:WorkplaceContinuityTransferIndex
    let authorization:WorkplaceStorageAuthorization;let generation:UUID
    func check()throws{try authorization.check();try authorization.check(generation)}
    mutating func save(_ value:WorkplaceContinuityTransferIndex)throws {
        try check();var next=value;guard next.revision<Int.max-1 else{throw WorkplaceContinuityError.quota};next.revision+=1
        guard next.valid else{throw WorkplaceContinuityError.conflict}
        try WorkplaceContinuityDeletionIO.atomicWrite(try JSONEncoder().encode(next),root:root,fd:fd,name:"index-v1.json",maximum:WorkplaceContinuityTransferLimits.maximumIndexBytes,check:check)
        index=next
    }
}
/// Closed leaf operations. Every cleanup leaf is rechecked against its original
/// device/inode, byte count and hash; no recursive removeItem is used.
enum WorkplaceContinuityDeletionIO {
    static func treeBytes(root:URL)throws->Int {
        let fd=try openDirectory(root);defer{Darwin.close(fd)}
        guard let entries=FileManager.default.enumerator(atPath:root.path) else{throw WorkplaceContinuityError.unavailable}
        var bytes=0,count=0
        for case let relative as String in entries {
            let components=relative.split(separator:"/",omittingEmptySubsequences:false)
            guard !relative.hasPrefix("/"),!relative.contains("\\"),(1...3).contains(components.count),components.allSatisfy({!$0.isEmpty && $0 != "." && $0 != ".."}) else{throw WorkplaceContinuityError.unavailable}
            let url=components.reduce(root){$0.appendingPathComponent(String($1))}
            count+=1;guard count<=WorkplaceContinuityLimits.maximumPhotos*4+10_000,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
            var info=stat();guard Darwin.lstat(url.path,&info)==0 else{throw WorkplaceContinuityError.unavailable}
            if (info.st_mode&S_IFMT)==S_IFREG{guard info.st_nlink==1,info.st_size>=0,info.st_size<=WorkplaceContinuityLimits.maximumProjectBytes else{throw WorkplaceContinuityError.unavailable};bytes+=Int(info.st_size)}
            else{guard (info.st_mode&S_IFMT)==S_IFDIR else{throw WorkplaceContinuityError.unavailable}}
            guard bytes<=WorkplaceContinuityLimits.maximumProjectBytes else{throw WorkplaceContinuityError.quota}
        }
        return bytes
    }
    static func registry(accountID:String,projectID:UUID,projectRoot:URL)throws->URL {
        let data=projectRoot.deletingLastPathComponent(),registry=data.deletingLastPathComponent()
        guard WorkplaceContinuityValidation.account(accountID),projectRoot.isFileURL,projectRoot.path==projectRoot.standardizedFileURL.path,projectRoot.path==projectRoot.resolvingSymlinksInPath().path,
              UUID(uuidString:projectRoot.lastPathComponent)==projectID,data.lastPathComponent=="data",registry.lastPathComponent=="LocalProjects",registry.deletingLastPathComponent().lastPathComponent==WorkplaceContinuityTransferQueue.key(accountID) else{throw WorkplaceContinuityError.invalidProject}
        return registry
    }
    static func openDirectory(_ url:URL)throws->Int32 {
        guard url.isFileURL,url.path==url.standardizedFileURL.path,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
        let fd=Darwin.open(url.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw WorkplaceContinuityError.unavailable}
        var s=stat();guard Darwin.fstat(fd,&s)==0,(s.st_mode&S_IFMT)==S_IFDIR else{Darwin.close(fd);throw WorkplaceContinuityError.unavailable};return fd
    }
    static func protect(_ url:URL,directory:Bool)throws {
        try FileManager.default.setAttributes([.posixPermissions:directory ? 0o700:0o600],ofItemAtPath:url.path)
        var url=url,values=URLResourceValues();values.isExcludedFromBackup=false;try url.setResourceValues(values)
        #if os(iOS)
        try FileManager.default.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
    static func makeDirectory(_ url:URL)throws {
        guard url.path==url.standardizedFileURL.path,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
        try FileManager.default.createDirectory(at:url,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700]);let fd=try openDirectory(url);defer{Darwin.close(fd)};try protect(url,directory:true)
    }
    static func read(fd:Int32,name:String,maximum:Int)throws->Data {
        let file=Darwin.openat(fd,name,O_RDONLY|O_NOFOLLOW);guard file>=0 else{throw WorkplaceContinuityError.unavailable};defer{Darwin.close(file)}
        var info=stat();guard Darwin.fstat(file,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_size>0,info.st_size<=maximum else{throw WorkplaceContinuityError.unavailable}
        var data=Data(),buffer=[UInt8](repeating:0,count:65536)
        while true {let n=Darwin.read(file,&buffer,min(buffer.count,maximum-data.count+1));guard n>=0 else{throw WorkplaceContinuityError.unavailable};if n==0{break};data.append(contentsOf:buffer.prefix(n));guard data.count<=maximum else{throw WorkplaceContinuityError.tooLarge}}
        guard data.count==Int(info.st_size) else{throw WorkplaceContinuityError.unavailable};return data
    }
    static func optionalRead(root:URL,name:String,maximum:Int)throws->Data? {
        var info=stat();if Darwin.lstat(root.appendingPathComponent(name).path,&info) != 0{guard errno==ENOENT else{throw WorkplaceContinuityError.unavailable};return nil}
        let fd=try openDirectory(root);defer{Darwin.close(fd)};return try read(fd:fd,name:name,maximum:maximum)
    }
    static func atomicWrite(_ data:Data,root:URL,fd:Int32,name:String,maximum:Int,check:()throws->Void)throws {
        guard !data.isEmpty,data.count<=maximum else{throw WorkplaceContinuityError.quota};try check()
        let pending="index-pending-"+UUID().uuidString.lowercased(),file=Darwin.openat(fd,pending,O_CREAT|O_EXCL|O_WRONLY|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard file>=0 else{throw WorkplaceContinuityError.saveFailed};defer{Darwin.close(file)}
        try data.withUnsafeBytes{buffer in guard let base=buffer.baseAddress else{throw WorkplaceContinuityError.saveFailed};var offset=0
            while offset<data.count{try check();let n=Darwin.write(file,base.advanced(by:offset),min(1024*1024,data.count-offset));guard n>0 else{throw WorkplaceContinuityError.saveFailed};offset+=n}}
        guard Darwin.fsync(file)==0 else{throw WorkplaceContinuityError.saveFailed};try protect(root.appendingPathComponent(pending),directory:false);try check()
        guard Darwin.renameat(fd,pending,fd,name)==0,Darwin.fsync(fd)==0 else{throw WorkplaceContinuityError.saveFailed}
    }
    static func assertNoPending(projectRoot:URL)throws {
        let root=projectRoot.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("Continuity",isDirectory:true).appendingPathComponent(projectRoot.lastPathComponent,isDirectory:true)
        if let bytes=try optionalRead(root:root,name:"deletion-v1.json",maximum:WorkplaceContinuityLimits.maximumIndexBytes){
            let journal=try JSONDecoder().decode(WorkplaceContinuityDeletionJournal.self,from:bytes)
            guard journal.valid else{throw WorkplaceContinuityError.unavailable}
            guard journal.completed else{throw WorkplaceContinuityError.deletionPending}
        }
    }
    static func proof(root:URL,area:WorkplaceContinuityDeletionFile.Area,directoryID:UUID,name:String)throws->WorkplaceContinuityDeletionFile {
        let directory=root.appendingPathComponent("objects",isDirectory:true).appendingPathComponent(directoryID.uuidString.lowercased(),isDirectory:true),fd=try openDirectory(directory);defer{Darwin.close(fd)}
        var parent=stat(),file=stat();guard Darwin.fstat(fd,&parent)==0,Darwin.fstatat(fd,name,&file,AT_SYMLINK_NOFOLLOW)==0,(file.st_mode&S_IFMT)==S_IFREG,file.st_nlink==1 else{throw WorkplaceContinuityError.unavailable}
        let bytes=try read(fd:fd,name:name,maximum:WorkplaceContinuityLimits.maximumOriginalBytes)
        let result=WorkplaceContinuityDeletionFile(area:area,directoryID:directoryID,name:name,sha256:WorkplaceContinuityTransferQueue.hash(bytes),bytes:bytes.count,device:UInt64(file.st_dev),inode:UInt64(file.st_ino),parentDevice:UInt64(parent.st_dev),parentInode:UInt64(parent.st_ino))
        guard result.valid else{throw WorkplaceContinuityError.unavailable};return result
    }
    static func unlink(_ proof:WorkplaceContinuityDeletionFile,root:URL,check:()throws->Void)throws {
        try check();guard proof.valid else{throw WorkplaceContinuityError.unavailable}
        let objects=root.appendingPathComponent("objects",isDirectory:true),directory=objects.appendingPathComponent(proof.directoryID.uuidString.lowercased(),isDirectory:true)
        var s=stat();if Darwin.lstat(directory.path,&s) != 0{guard errno==ENOENT else{throw WorkplaceContinuityError.unavailable};return}
        let fd=try openDirectory(directory);defer{Darwin.close(fd)}
        guard UInt64(s.st_dev)==proof.parentDevice,UInt64(s.st_ino)==proof.parentInode else{throw WorkplaceContinuityError.conflict}
        if Darwin.fstatat(fd,proof.name,&s,AT_SYMLINK_NOFOLLOW) != 0{guard errno==ENOENT else{throw WorkplaceContinuityError.unavailable};return}
        guard try self.proof(root:root,area:proof.area,directoryID:proof.directoryID,name:proof.name)==proof else{throw WorkplaceContinuityError.conflict}
        try check();guard Darwin.fstatat(fd,proof.name,&s,AT_SYMLINK_NOFOLLOW)==0,UInt64(s.st_dev)==proof.device,UInt64(s.st_ino)==proof.inode,s.st_nlink==1,Darwin.unlinkat(fd,proof.name,0)==0,Darwin.fsync(fd)==0 else{throw WorkplaceContinuityError.saveFailed}
    }
    static func removeEmptyObject(_ proof:WorkplaceContinuityDeletionFile,root:URL,check:()throws->Void)throws {
        try check();let objects=root.appendingPathComponent("objects",isDirectory:true),fd=try openDirectory(objects);defer{Darwin.close(fd)}
        var info=stat();let name=proof.directoryID.uuidString.lowercased()
        if Darwin.fstatat(fd,name,&info,AT_SYMLINK_NOFOLLOW) != 0{guard errno==ENOENT else{throw WorkplaceContinuityError.unavailable};return}
        guard (info.st_mode&S_IFMT)==S_IFDIR,UInt64(info.st_dev)==proof.parentDevice,UInt64(info.st_ino)==proof.parentInode,Darwin.unlinkat(fd,name,AT_REMOVEDIR)==0,Darwin.fsync(fd)==0 else{throw WorkplaceContinuityError.conflict}
    }
}

#endif

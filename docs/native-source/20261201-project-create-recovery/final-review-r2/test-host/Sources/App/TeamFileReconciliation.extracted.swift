#if CINEGENIUS_WORKSPACE || CONTINUITY_TRANSFER_TESTS || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW))
import Foundation
import CoreFoundation
import CryptoKit

enum WorkplaceContinuityTransferClientError:Error,Equatable {
    case scopeChanged,unavailable,changed,expired,uploadUnknown,notConfirmed,invalidPayload
    case server(code:String,status:Int)
}
struct WorkplaceContinuityTransferResolvedTarget:Sendable {
    let teamID:UUID;let folderID:UUID;let teamRevision:Int;let folderRevision:Int
}
struct WorkplaceContinuityTransferFolder:Sendable,Equatable {
    let id:UUID;let parentID:UUID?;let name:String;let revision:Int;let live:Bool
}
struct WorkplaceContinuityTransferFolderListing:Sendable {
    let teamID:UUID;let teamRevision:Int;let filesRevision:Int;let folders:[WorkplaceContinuityTransferFolder]
    func contains(_ id:UUID,within base:UUID)->Bool{
        let byID=Dictionary(uniqueKeysWithValues:folders.map{($0.id,$0)})
        var next:UUID?=id,seen=Set<UUID>()
        while let current=next,seen.insert(current).inserted,seen.count<=12,let folder=byID[current],folder.live{
            if current==base{return true};next=folder.parentID
        };return false
    }
}
struct WorkplaceContinuityTransferCreatedFolder:Sendable {
    let folder:WorkplaceContinuityTransferFolder;let listing:WorkplaceContinuityTransferFolderListing
}
/// Bearer material is RAM-only. Deliberately not Codable or printable.
struct WorkplaceContinuityTransferTicket:Sendable,CustomStringConvertible,CustomDebugStringConvertible {
    let reservation:WorkplaceContinuityTransferReservation
    fileprivate let url:URL;fileprivate let path:String;fileprivate let token:String
    var description:String{"<RAM-only signed upload ticket>"}
    var debugDescription:String{description}
}
enum WorkplaceContinuityTransferUploadResult:Sendable {
    case pending(reservation:WorkplaceContinuityTransferReservation,ticket:WorkplaceContinuityTransferTicket?)
    case confirmed(WorkplaceContinuityTransferConfirmation)
}

/// Read-only v2 evidence describes the original reservation/version, never a
/// current file head. It carries no ticket, download URL or write authority.
struct WorkplaceTeamFileReconciliation:Codable,Equatable,Sendable {
    enum State:String,Codable,Sendable {case unresolved,pending,committed,notCommitted}
    struct Intent:Codable,Equatable,Sendable {
        let folderID:UUID;let fileID:UUID;let versionID:UUID;let name:String;let mime:String;let size:Int;let sha256:String;let folderRevision:Int;let fileRevision:Int
        var valid:Bool {
            let ext=(name as NSString).pathExtension.lowercased()
            return WorkplaceContinuityTransferWire.name(name) != nil && (1...26_214_400).contains(size)
                && WorkplaceContinuityValidation.sha(sha256) && folderRevision>0 && folderRevision<=9_007_199_254_740_991 && fileRevision>=0 && fileRevision<=9_007_199_254_740_991
                && ((mime=="image/jpeg" && ["jpg","jpeg"].contains(ext)) || (mime=="image/png" && ext=="png") || (mime=="application/pdf" && ext=="pdf"))
        }
    }
    struct Proof:Codable,Equatable,Sendable {
        let versionID:UUID?;let committedAt:Date?;let closedAt:Date?;let commitUntil:Date?;let storageUntil:Date?
    }
    let accountID:String;let teamID:UUID;let requestKey:String;let uploadID:UUID?;let state:State;let intent:Intent?;let proof:Proof?
    var isTerminal:Bool {state == .committed || state == .notCommitted}
    var isCommitted:Bool {state == .committed}
    var valid:Bool {
        guard WorkplaceContinuityValidation.account(accountID),requestKey.range(of:"^[A-Za-z0-9_-]{8,128}$",options:.regularExpression) != nil else{return false}
        if state == .unresolved{return intent==nil && proof==nil}
        guard uploadID != nil,let intent,intent.valid else{return false}
        if state == .pending{return proof==nil}
        guard let proof else{return false}
        if state == .committed {
            return proof.versionID==intent.versionID && proof.committedAt?.timeIntervalSince1970.isFinite==true && proof.closedAt==nil && proof.commitUntil==nil && proof.storageUntil==nil
        }
        guard proof.versionID==nil,proof.committedAt==nil,let closed=proof.closedAt,let commit=proof.commitUntil,let storage=proof.storageUntil,
              [closed,commit,storage].allSatisfy({$0.timeIntervalSince1970.isFinite}) else{return false}
        return closed>commit && closed>storage
    }
    /// Native v1 only reserves new files (fileRevision 0). Original IDs missing
    /// after a lost ACK may be learned solely from this reserve-key-bound proof.
    func matches(account:String,intent expected:WorkplaceContinuityTransferIntent,reservation:WorkplaceContinuityTransferReservation?)->Bool {
        guard valid,expected.valid,accountID==account,teamID==expected.teamID,requestKey==expected.reserveKey,
              reservation.map({uploadID==$0.uploadID}) ?? true else{return false}
        if state == .unresolved{return uploadID==reservation?.uploadID}
        guard let intent,intent.folderID==expected.folderID,intent.name==expected.name,intent.mime==expected.mime,intent.size==expected.size,intent.sha256==expected.sha256,
              intent.folderRevision==expected.folderRevision,intent.fileRevision==0 else{return false}
        if let reservation {
            guard reservation.valid,reservation.accountID==account,reservation.teamID==teamID,reservation.fileID==intent.fileID,reservation.folderID==intent.folderID,
                  reservation.name==intent.name,reservation.mime==intent.mime,reservation.size==intent.size,reservation.sha256==intent.sha256 else{return false}
            if state == .notCommitted {guard proof?.commitUntil==reservation.commitUntil,(proof?.storageUntil ?? .distantPast)>=reservation.storageUntil else{return false}}
        }
        return true
    }
    /// Closed wire schema. 404/expiry/errors never enter this parser as evidence.
    static func parse(_ value:[String:Any],account:String,intent expected:WorkplaceContinuityTransferIntent,reservation:WorkplaceContinuityTransferReservation?)throws->Self {
        typealias W=WorkplaceContinuityTransferWire
        guard Set(value.keys)==["version","kind","readOnly","accountId","teamId","requestKey","uploadId","state","intent","proof"],
              W.integer(value["version"])==2,value["kind"] as? String=="team_file_reconcile",W.bool(value["readOnly"])==true,
              value["accountId"] as? String==account,W.uuid(value["teamId"])==expected.teamID,value["requestKey"] as? String==expected.reserveKey,
              let raw=value["state"] as? String,let state=State(rawValue:raw) else{throw WorkplaceContinuityTransferClientError.changed}
        let upload:UUID?
        if value["uploadId"] is NSNull {upload=nil}else{guard let id=W.uuid(value["uploadId"]) else{throw WorkplaceContinuityTransferClientError.changed};upload=id}
        var origin:Intent?;var proof:Proof?
        if state == .unresolved {
            guard value["intent"] is NSNull,value["proof"] is NSNull,upload==reservation?.uploadID else{throw WorkplaceContinuityTransferClientError.changed}
        }else {
            guard upload != nil,let i=value["intent"] as? [String:Any],Set(i.keys)==["folderId","fileId","versionId","name","mime","size","sha256","folderRevision","fileRevision"],
                  let folder=W.uuid(i["folderId"]),let file=W.uuid(i["fileId"]),let version=W.uuid(i["versionId"]),let name=W.name(i["name"]),let mime=i["mime"] as? String,
                  let size=W.integer(i["size"]),let sha=i["sha256"] as? String,let fr=W.integer(i["folderRevision"]),let revision=W.integer(i["fileRevision"],minimum:0) else{throw WorkplaceContinuityTransferClientError.changed}
            origin = .init(folderID:folder,fileID:file,versionID:version,name:name,mime:mime,size:size,sha256:sha,folderRevision:fr,fileRevision:revision)
            if state == .pending {guard value["proof"] is NSNull else{throw WorkplaceContinuityTransferClientError.changed}}
            else if state == .committed {
                guard let p=value["proof"] as? [String:Any],Set(p.keys)==["versionId","committedAt"],let version=W.uuid(p["versionId"]),let date=W.date(p["committedAt"]) else{throw WorkplaceContinuityTransferClientError.changed}
                proof = .init(versionID:version,committedAt:date,closedAt:nil,commitUntil:nil,storageUntil:nil)
            }else {
                guard let p=value["proof"] as? [String:Any],Set(p.keys)==["closedAt","commitUntil","storageUntil"],let closed=W.date(p["closedAt"]),let commit=W.date(p["commitUntil"]),let storage=W.date(p["storageUntil"]) else{throw WorkplaceContinuityTransferClientError.changed}
                proof = .init(versionID:nil,committedAt:nil,closedAt:closed,commitUntil:commit,storageUntil:storage)
            }
        }
        let result=Self(accountID:account,teamID:expected.teamID,requestKey:expected.reserveKey,uploadID:upload,state:state,intent:origin,proof:proof)
        guard result.matches(account:account,intent:expected,reservation:reservation) else{throw WorkplaceContinuityTransferClientError.changed};return result
    }
}
/// New persisted proof objects reject unknown fields even when nested in an old
/// journal reader. The journal's new version/required feature gates semantics.
private struct WorkplaceReconcileCodingKey:CodingKey {
    let stringValue:String;let intValue:Int?=nil
    init?(stringValue:String){self.stringValue=stringValue};init?(intValue:Int){return nil}
}
private func workplaceReconcileKeys(_ decoder:Decoder,_ allowed:Set<String>)throws {
    let c=try decoder.container(keyedBy:WorkplaceReconcileCodingKey.self)
    guard Set(c.allKeys.map(\.stringValue)).isSubset(of:allowed) else{throw DecodingError.dataCorrupted(.init(codingPath:decoder.codingPath,debugDescription:"Unknown reconciliation field"))}
}
extension WorkplaceTeamFileReconciliation {
    enum CodingKeys:String,CodingKey,CaseIterable {case accountID,teamID,requestKey,uploadID,state,intent,proof}
    init(from decoder:Decoder)throws {
        try workplaceReconcileKeys(decoder,Set(CodingKeys.allCases.map(\.rawValue)))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(accountID:try c.decode(String.self,forKey:.accountID),teamID:try c.decode(UUID.self,forKey:.teamID),requestKey:try c.decode(String.self,forKey:.requestKey),uploadID:try c.decodeIfPresent(UUID.self,forKey:.uploadID),state:try c.decode(State.self,forKey:.state),intent:try c.decodeIfPresent(Intent.self,forKey:.intent),proof:try c.decodeIfPresent(Proof.self,forKey:.proof))
        guard valid else{throw WorkplaceContinuityTransferClientError.changed}
    }
}
extension WorkplaceTeamFileReconciliation.Intent {
    enum CodingKeys:String,CodingKey,CaseIterable {case folderID,fileID,versionID,name,mime,size,sha256,folderRevision,fileRevision}
    init(from decoder:Decoder)throws {
        try workplaceReconcileKeys(decoder,Set(CodingKeys.allCases.map(\.rawValue)))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(folderID:try c.decode(UUID.self,forKey:.folderID),fileID:try c.decode(UUID.self,forKey:.fileID),versionID:try c.decode(UUID.self,forKey:.versionID),name:try c.decode(String.self,forKey:.name),mime:try c.decode(String.self,forKey:.mime),size:try c.decode(Int.self,forKey:.size),sha256:try c.decode(String.self,forKey:.sha256),folderRevision:try c.decode(Int.self,forKey:.folderRevision),fileRevision:try c.decode(Int.self,forKey:.fileRevision))
        guard valid else{throw WorkplaceContinuityTransferClientError.changed}
    }
}
extension WorkplaceTeamFileReconciliation.Proof {
    enum CodingKeys:String,CodingKey,CaseIterable {case versionID,committedAt,closedAt,commitUntil,storageUntil}
    init(from decoder:Decoder)throws {
        try workplaceReconcileKeys(decoder,Set(CodingKeys.allCases.map(\.rawValue)))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(versionID:try c.decodeIfPresent(UUID.self,forKey:.versionID),committedAt:try c.decodeIfPresent(Date.self,forKey:.committedAt),closedAt:try c.decodeIfPresent(Date.self,forKey:.closedAt),commitUntil:try c.decodeIfPresent(Date.self,forKey:.commitUntil),storageUntil:try c.decodeIfPresent(Date.self,forKey:.storageUntil))
    }
}

/// Wire validation is shared by the real WK client and controlled offline tests.
enum WorkplaceContinuityTransferWire {
    static let maximumBytes=25*1024*1024
    static let bucket="workspace-team-files"
    static func object(_ data:Data)throws->[String:Any]{
        guard data.count<=524_288,let value=try JSONSerialization.jsonObject(with:data) as? [String:Any] else{throw WorkplaceContinuityTransferClientError.changed};return value
    }
    static func integer(_ value:Any?,minimum:Int=1)->Int? {
        guard let n=value as? NSNumber,CFGetTypeID(n) != CFBooleanGetTypeID(),n.doubleValue.isFinite,n.doubleValue.rounded(.towardZero)==n.doubleValue,n.doubleValue>=Double(minimum),n.doubleValue<=9_007_199_254_740_991,n.doubleValue<=Double(Int.max) else{return nil};return n.intValue
    }
    static func uuid(_ value:Any?)->UUID? {guard let s=value as? String,let id=UUID(uuidString:s),id.uuidString.lowercased()==s else{return nil};return id}
    static func bool(_ value:Any?)->Bool?{guard let n=value as? NSNumber,CFGetTypeID(n)==CFBooleanGetTypeID() else{return nil};return n.boolValue}
    static func name(_ value:Any?)->String?{
        guard let text=value as? String,!text.isEmpty,text.utf16.count<=160,text==text.trimmingCharacters(in:.whitespacesAndNewlines),text != ".",text != "..",
              !text.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0) || $0=="/" || $0=="\\" || (0x202a...0x202e).contains($0.value) || (0x2066...0x2069).contains($0.value)}) else{return nil};return text
    }
    static func date(_ value:Any?)->Date? {
        guard let s=value as? String,s.utf8.count<=64 else{return nil}
        let formatter=ISO8601DateFormatter();formatter.formatOptions=[.withInternetDateTime,.withFractionalSeconds]
        if let value=formatter.date(from:s),value.timeIntervalSince1970.isFinite{return value}
        formatter.formatOptions=[.withInternetDateTime];return formatter.date(from:s)
    }
    static func origin(_ raw:String)throws->URL {
        guard let c=URLComponents(string:raw),c.scheme=="https",let host=c.host,!host.isEmpty,
              host==host.lowercased(),host.range(of:"^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\\.[a-z][a-z0-9-]+$",options:.regularExpression) != nil,
              ![".localhost",".local",".localdomain",".internal",".lan"].contains(where:host.hasSuffix),c.user==nil,c.password==nil,c.query==nil,c.fragment==nil,
              c.percentEncodedPath.isEmpty,(c.port==nil || (1...65535).contains(c.port!)),
              let url=c.url,url.absoluteString==raw else{throw WorkplaceContinuityTransferClientError.changed}
        return url
    }
    static func sameOrigin(_ a:URL,_ b:URL)->Bool{a.scheme=="https" && b.scheme=="https" && a.host?.lowercased()==b.host?.lowercased() && (a.port ?? 443)==(b.port ?? 443)}
    static func config(_ value:[String:Any],account:String,team:UUID)throws->(origin:URL,teamRevision:Int,filesRevision:Int){
        guard Set(value.keys)==["version","accountId","teamId","teamRevision","filesRevision","storageOrigin","bucket","maxFileBytes","providerTokenSeconds"],
              integer(value["version"])==1,value["accountId"] as? String==account,uuid(value["teamId"])==team,
              let tr=integer(value["teamRevision"]),let fr=integer(value["filesRevision"]),
              value["bucket"] as? String==bucket,integer(value["maxFileBytes"])==maximumBytes,integer(value["providerTokenSeconds"])==7200,
              let raw=value["storageOrigin"] as? String else{throw WorkplaceContinuityTransferClientError.changed}
        return(try origin(raw),tr,fr)
    }
    static func target(_ value:[String:Any],account:String,team:UUID,folder:UUID,teamRevision:Int,filesRevision:Int)throws->WorkplaceContinuityTransferResolvedTarget {
        guard integer(value["version"])==1,value["accountId"] as? String==account,uuid(value["teamId"])==team,
              integer(value["teamRevision"])==teamRevision,integer(value["filesRevision"])==filesRevision,
              let role=value["role"] as? String,["admin","member"].contains(role),
              let rows=value["folders"] as? [[String:Any]],rows.count<=200 else{throw WorkplaceContinuityTransferClientError.changed}
        var byID:[UUID:[String:Any]]=[:]
        for row in rows {
            guard let id=uuid(row["id"]),byID[id]==nil,uuid(row["teamId"])==team,integer(row["revision"]) != nil,
                  name(row["name"]) != nil,bool(row["live"]) != nil,
                  row["parentId"] is NSNull || uuid(row["parentId"]) != nil,
                  row["trashedAt"] is NSNull || date(row["trashedAt"]) != nil else{throw WorkplaceContinuityTransferClientError.changed}
            byID[id]=row
        }
        guard let selected=byID[folder],let revision=integer(selected["revision"]) else{throw WorkplaceContinuityTransferClientError.changed}
        // Validate every returned chain before trusting the selected destination.
        for id in byID.keys {
            var seen=Set<UUID>(),next:UUID?=id
            while let current=next {
                guard seen.insert(current).inserted,seen.count<=12,let row=byID[current] else{throw WorkplaceContinuityTransferClientError.changed}
                next=uuid(row["parentId"])
            }
        }
        var next:UUID?=folder
        while let id=next {
            guard let row=byID[id],bool(row["live"])==true,row["trashedAt"] is NSNull else{throw WorkplaceContinuityTransferClientError.changed}
            next=uuid(row["parentId"])
        }
        return .init(teamID:team,folderID:folder,teamRevision:teamRevision,folderRevision:revision)
    }
    static func upload(_ value:[String:Any],account:String,intent:WorkplaceContinuityTransferIntent,uploadID:UUID?=nil,fileID:UUID?=nil,storageOrigin:URL?,requireTicket:Bool)throws->WorkplaceContinuityTransferUploadResult {
        guard intent.valid,name(intent.name) != nil,integer(value["version"])==1,value["accountId"] as? String==account,uuid(value["teamId"])==intent.teamID,
              let upload=uuid(value["uploadId"]),uploadID==nil || uploadID==upload,let state=value["state"] as? String else{throw WorkplaceContinuityTransferClientError.changed}
        if state=="committed" {
            guard let f=value["file"] as? [String:Any],let file=uuid(f["id"]),fileID==nil || fileID==file,
                  uuid(f["teamId"])==intent.teamID,uuid(f["folderId"])==intent.folderID,
                  f["name"] as? String==intent.name,f["mime"] as? String==intent.mime,integer(f["size"])==intent.size,f["sha256"] as? String==intent.sha256,
                  let version=uuid(f["versionId"]),uuid(value["committedVersionId"])==version,
                  let revision=integer(f["revision"]),f["uploadedBy"] as? String==account,date(f["updatedAt"]) != nil,f["trashedAt"] is NSNull else{throw WorkplaceContinuityTransferClientError.changed}
            let result=WorkplaceContinuityTransferConfirmation(accountID:account,teamID:intent.teamID,uploadID:upload,committedVersionID:version,versionID:version,fileID:file,folderID:intent.folderID,name:intent.name,mime:intent.mime,size:intent.size,sha256:intent.sha256,revision:revision,uploadedBy:account)
            guard result.valid else{throw WorkplaceContinuityTransferClientError.changed};return .confirmed(result)
        }
        guard state=="pending",let file=uuid(value["fileId"]),fileID==nil || fileID==file,uuid(value["folderId"])==intent.folderID,
              value["name"] as? String==intent.name,value["mime"] as? String==intent.mime,integer(value["size"])==intent.size,value["sha256"] as? String==intent.sha256,
              let until=date(value["commitUntil"]),let storageUntil=date(value["storageUntil"]),storageUntil>=until else{throw WorkplaceContinuityTransferClientError.changed}
        let reservation=WorkplaceContinuityTransferReservation(accountID:account,teamID:intent.teamID,uploadID:upload,fileID:file,folderID:intent.folderID,name:intent.name,mime:intent.mime,size:intent.size,sha256:intent.sha256,commitUntil:until,storageUntil:storageUntil)
        guard reservation.valid else{throw WorkplaceContinuityTransferClientError.changed}
        if !requireTicket{return .pending(reservation:reservation,ticket:nil)}
        guard let storageOrigin,let t=value["upload"] as? [String:Any],t["bucket"] as? String==bucket,
              let path=t["path"] as? String,path==intent.teamID.uuidString.lowercased()+"/"+upload.uuidString.lowercased()+"/original",
              let upsert=t["upsert"] as? NSNumber,CFGetTypeID(upsert)==CFBooleanGetTypeID(),!upsert.boolValue,integer(t["providerTokenSeconds"])==7200,
              let token=t["token"] as? String,!token.isEmpty,token.utf8.count<=16384,!token.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains),
              let raw=t["signedUrl"] as? String,let url=URL(string:raw),let c=URLComponents(url:url,resolvingAgainstBaseURL:false),
              sameOrigin(url,storageOrigin),c.user==nil,c.password==nil,c.fragment==nil,c.percentEncodedPath=="/storage/v1/object/upload/sign/"+bucket+"/"+path,
              let query=c.queryItems,query.count==1,query[0].name=="token",query[0].value==token else{throw WorkplaceContinuityTransferClientError.changed}
        return .pending(reservation:reservation,ticket:.init(reservation:reservation,url:url,path:path,token:token))
    }
}


#endif

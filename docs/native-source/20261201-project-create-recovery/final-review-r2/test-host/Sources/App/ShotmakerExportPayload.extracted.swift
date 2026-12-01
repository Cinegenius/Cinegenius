#if CINEGENIUS_WORKSPACE || SHOTMAKER_TRANSFER_TESTS || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW))
import Foundation
import CryptoKit
#if canImport(RoomScannerCore)
import RoomScannerCore
#endif

/// Explicit ordered selection, never an implicit export of every document/base.
struct ShotmakerExportSelection:Codable,Equatable,Sendable {
    var setupIDs:[UUID]
    var shotIDs:[UUID]
    init(setupIDs:[UUID]=[],shotIDs:[UUID]=[]){self.setupIDs=setupIDs;self.shotIDs=shotIDs}
    var valid:Bool {setupIDs.count<=100 && shotIDs.count<=500 && (!setupIDs.isEmpty || !shotIDs.isEmpty)}
    func validate(in document:ShotmakerDocument)throws {
        guard valid,Set(setupIDs).count==setupIDs.count,Set(shotIDs).count==shotIDs.count,
              setupIDs.allSatisfy({id in document.setups.contains{$0.id==id}}),shotIDs.allSatisfy({id in document.shots.contains{$0.id==id}}) else{throw PlanError.invalidArchive}
    }
}

/// These immutable PDF bytes are the snapshot. Retrying never re-renders a
/// changed plan, changes its name/target, or sends editable project archives.
struct ShotmakerExportPayload:Sendable {
    let accountID:String;let projectID:UUID;let documentID:UUID;let libraryRevision:Int
    let sourceSHA256:String;let selection:ShotmakerExportSelection;let locale:String
    let name:String;let data:Data;let sha256:String;let digest:String
    static let maximumBytes=25*1024*1024
    init(accountID:String,projectID:UUID,documentID:UUID,libraryRevision:Int,sourceSHA256:String,selection:ShotmakerExportSelection,locale:String,data:Data)throws {
        self.accountID=accountID;self.projectID=projectID;self.documentID=documentID;self.libraryRevision=libraryRevision
        self.sourceSHA256=sourceSHA256;self.selection=selection;self.locale=locale;self.data=data
        sha256=Self.hash(data)
        digest=try Self.identity(accountID:accountID,projectID:projectID,documentID:documentID,libraryRevision:libraryRevision,sourceSHA256:sourceSHA256,selection:selection,locale:locale,payloadSHA256:sha256)
        name="Shotmaker-r\(libraryRevision)-\(digest.prefix(16)).pdf"
        guard valid else{throw PlanError.invalidArchive}
    }
    var valid:Bool {
        Self.account(accountID) && libraryRevision>=0 && libraryRevision<9_007_199_254_740_991 && Self.sha(sourceSHA256)
            && selection.valid && Set(selection.setupIDs).count==selection.setupIDs.count && Set(selection.shotIDs).count==selection.shotIDs.count
            && !locale.isEmpty && locale.utf8.count<=40 && !locale.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains)
            && (6...Self.maximumBytes).contains(data.count) && data.starts(with:Data("%PDF-".utf8)) && Self.hash(data)==sha256
    }
    static func account(_ value:String)->Bool {(try? WorkplaceAccount(accountID:value,locations:[],limited:false).validate()) != nil}
    static func sha(_ value:String)->Bool {value.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil}
    static func hash(_ data:Data)->String {SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
    static func identity(accountID:String,projectID:UUID,documentID:UUID,libraryRevision:Int,sourceSHA256:String,selection:ShotmakerExportSelection,locale:String,payloadSHA256:String)throws->String {
        struct Identity:Encodable {let version:Int;let accountID:String;let projectID:UUID;let documentID:UUID;let libraryRevision:Int;let sourceSHA256:String;let selection:ShotmakerExportSelection;let locale:String;let payloadSHA256:String}
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        return hash(try encoder.encode(Identity(version:1,accountID:accountID,projectID:projectID,documentID:documentID,libraryRevision:libraryRevision,sourceSHA256:sourceSHA256,selection:selection,locale:locale,payloadSHA256:payloadSHA256)))
    }
}


#endif

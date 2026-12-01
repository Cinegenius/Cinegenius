#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit
import CoreFoundation
import Darwin
import ImageIO
@_silgen_name("flock") private func workplaceSmallTeamsFlock(_ descriptor:Int32,_ operation:Int32)->Int32

struct WorkplaceSmallTeamDepartment:Identifiable,Equatable,Sendable {
    let id:String;let nameKey:String;let symbol:String
    // Exact IDs/labels/icons from workplace-preview-catalog.json, checked by the focused parity test.
    static let all:[Self]=[
        .init(id:"produktion",nameKey:"wpDeptProduktion",symbol:"briefcase"),
        .init(id:"regie",nameKey:"wpDeptRegie",symbol:"megaphone"),
        .init(id:"kamera",nameKey:"wpDeptKamera",symbol:"camera"),
        .init(id:"licht",nameKey:"wpDeptLicht",symbol:"lightbulb"),
        .init(id:"grip",nameKey:"wpDeptGrip",symbol:"arrow.up.and.down.and.arrow.left.and.right"),
        .init(id:"ton",nameKey:"wpDeptTon",symbol:"mic"),
        .init(id:"art",nameKey:"wpDeptArt",symbol:"paintbrush"),
        .init(id:"kostuem",nameKey:"wpDeptKostuem",symbol:"shirt"),
        .init(id:"maske",nameKey:"wpDeptMaske",symbol:"brush"),
        .init(id:"post",nameKey:"wpDeptPost",symbol:"film"),
        .init(id:"musik",nameKey:"wpDeptMusik",symbol:"music.note"),
        .init(id:"set-logistik",nameKey:"wpDeptSetLogistik",symbol:"shippingbox"),
        .init(id:"cast",nameKey:"wpDeptCast",symbol:"person.2"),
        .init(id:"sfx",nameKey:"wpDeptSFX",symbol:"sparkles"),
        .init(id:"broadcast",nameKey:"wpDeptBroadcast",symbol:"tv"),
        .init(id:"virtual",nameKey:"wpDeptVirtual",symbol:"viewfinder"),
        .init(id:"redaktion",nameKey:"wpDeptRedaktion",symbol:"doc.text"),
        .init(id:"social",nameKey:"wpDeptSocial",symbol:"bubble.left.and.bubble.right"),
        .init(id:"foto",nameKey:"wpDeptFoto",symbol:"camera.aperture"),
        .init(id:"ki",nameKey:"wpDeptKI",symbol:"brain.head.profile"),
        .init(id:"drehbuch",nameKey:"wpDeptDrehbuch",symbol:"pencil"),
        .init(id:"public-relations",nameKey:"wpDeptPublicRelations",symbol:"quote.bubble"),
        .init(id:"sicherheit-sanitaetsdienst",nameKey:"wpDeptSicherheit",symbol:"cross.case"),
        .init(id:"catering-setverpflegung",nameKey:"wpDeptCatering",symbol:"fork.knife"),
        .init(id:"filmtiere-tiertraining",nameKey:"wpDeptFilmtiere",symbol:"pawprint"),
        .init(id:"view.aufnahmeleitung",nameKey:"wpDeptAufnahmeleitung",symbol:"list.clipboard"),
        .init(id:"view.vfx",nameKey:"wpDeptVFX",symbol:"wand.and.stars"),
        .init(id:"view.script-conti",nameKey:"wpDeptScriptConti",symbol:"checklist"),
    ]
    static let ids=Set(all.map(\.id))
}
enum WorkplaceSmallTeamFolder:String,Codable,CaseIterable,Identifiable,Sendable {
    case dispos,schedules,screenplays,locations,plans,crew,cast,appointments,safety
    var id:String{rawValue}
    var titleKey:String {switch self {
        case .dispos:return "wpSmallTeamFolderDispos";case .schedules:return "wpSmallTeamFolderSchedules"
        case .screenplays:return "wpSmallTeamFolderScreenplays";case .locations:return "wpSmallTeamFolderLocations"
        case .plans:return "wpSmallTeamFolderPlans";case .crew:return "wpSmallTeamFolderCrew";case .cast:return "wpSmallTeamFolderCast"
        case .appointments:return "wpSmallTeamFolderAppointments";case .safety:return "wpSmallTeamFolderSafety"
    }}
    var symbol:String {switch self {
        case .dispos:return "doc.text";case .schedules:return "calendar";case .screenplays:return "film"
        case .locations:return "mappin.and.ellipse";case .plans:return "square.dashed";case .crew:return "person.3"
        case .cast:return "person.2";case .appointments:return "calendar.badge.clock";case .safety:return "shield.checkered"
    }}
}
enum WorkplaceSmallTeamDocumentKind:String,Codable,Sendable {case dispo,floorPlan
    var folder:WorkplaceSmallTeamFolder {self == .dispo ? .dispos:.plans}
}
struct WorkplaceSmallTeamDocumentLink:Codable,Equatable,Identifiable,Sendable {
    let projectID:UUID;let documentID:UUID;let kind:WorkplaceSmallTeamDocumentKind
    var title:String;let linkedAt:Date
    var id:String{kind.rawValue+"|"+projectID.uuidString+"|"+documentID.uuidString}
    var valid:Bool {WorkplaceSmallTeamDraft.validText(title,maximum:200) && linkedAt.timeIntervalSince1970.isFinite}
}
struct WorkplaceSmallTeamDraft:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let creatorAccountKey:String;let createdAt:Date
    var updatedAt:Date;var name:String;var departmentIDs:[String];var visibleFolders:[WorkplaceSmallTeamFolder]
    var documentLinks:[WorkplaceSmallTeamDocumentLink]
    var logoJPEG:Data? = nil
    var valid:Bool {
        Self.validText(name,maximum:160) && Self.validSHA(creatorAccountKey)
        && createdAt.timeIntervalSince1970.isFinite && updatedAt.timeIntervalSince1970.isFinite && updatedAt >= createdAt
        && !departmentIDs.isEmpty && departmentIDs.count <= WorkplaceSmallTeamDepartment.all.count
        && Set(departmentIDs).count == departmentIDs.count && Set(departmentIDs).isSubset(of:WorkplaceSmallTeamDepartment.ids)
        && Set(visibleFolders).count == visibleFolders.count && visibleFolders.count <= WorkplaceSmallTeamFolder.allCases.count
        && documentLinks.count <= 500 && Set(documentLinks.map(\.id)).count == documentLinks.count && documentLinks.allSatisfy(\.valid)
        && Self.validLogoJPEG(logoJPEG)
    }
    static func validLogoJPEG(_ data:Data?)->Bool {
        guard let data else{return true}
        guard !data.isEmpty,data.count<=64*1024,
              let source=CGImageSourceCreateWithData(data as CFData,[kCGImageSourceShouldCache:false] as CFDictionary),
              (CGImageSourceGetType(source) as String?) == "public.jpeg",CGImageSourceGetCount(source)==1,
              CGImageSourceGetStatus(source) == .statusComplete,
              let properties=CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [CFString:Any],
              let width=properties[kCGImagePropertyPixelWidth] as? NSNumber,let height=properties[kCGImagePropertyPixelHeight] as? NSNumber,
              (1...512).contains(width.intValue),(1...512).contains(height.intValue),
              let image=CGImageSourceCreateImageAtIndex(source,0,[kCGImageSourceShouldCache:false] as CFDictionary),
              (1...512).contains(image.width),(1...512).contains(image.height),
              CGImageSourceGetStatusAtIndex(source,0) == .statusComplete else{return false}
        return true
    }
    static func validText(_ value:String,maximum:Int)->Bool {
        !value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && value.utf16.count <= maximum
        && value.unicodeScalars.allSatisfy{!CharacterSet.controlCharacters.contains($0)}
    }
    static func validSHA(_ value:String)->Bool {value.utf8.count == 64 && value.utf8.allSatisfy{(48...57).contains($0) || (97...102).contains($0)}}
}
struct WorkplaceSmallTeamsIndex:Codable,Equatable,Sendable {
    var schemaVersion=1;var revision=0;let accountKey:String;var teams:[WorkplaceSmallTeamDraft]=[]
    var valid:Bool {
        schemaVersion == 1 && revision >= 0 && WorkplaceSmallTeamDraft.validSHA(accountKey)
        && teams.count <= 100 && Set(teams.map(\.id)).count == teams.count
        && teams.allSatisfy{$0.valid && $0.creatorAccountKey == accountKey}
        && teams.reduce(0,{$0+$1.documentLinks.count}) <= 2_000
    }
}
enum WorkplaceSmallTeamsError:Error,Equatable,Sendable {case invalidAccount,invalid,conflict,unavailable,tooLarge,saveFailed
    var titleKey:String {switch self {
        case .invalidAccount:return "wpSmallTeamAccountChanged";case .invalid:return "wpSmallTeamInvalid"
        case .conflict:return "wpSmallTeamConflict";case .tooLarge:return "wpSmallTeamSaveFailed"
        case .unavailable:return "wpSmallTeamLoadFailed";case .saveFailed:return "wpSmallTeamSaveFailed"
    }}
}
/// A local bookmark only. It neither creates online teams nor grants membership.
struct WorkplaceSmallTeamOnlineLink:Codable,Equatable,Sendable {
    let localTeamID:UUID;let onlineTeamID:UUID
}
struct WorkplaceSmallTeamOnlineLinks:Codable,Equatable,Sendable {
    var schemaVersion=1;var revision=0;let accountKey:String
    var links:[WorkplaceSmallTeamOnlineLink]=[]
    var valid:Bool {schemaVersion == 1 && revision >= 0 && WorkplaceSmallTeamDraft.validSHA(accountKey) && links.count <= 100 && Set(links.map(\.localTeamID)).count == links.count}
}
/// Created from the bounded, same-origin GET reader, never from a page message or local ID.
struct WorkplaceVerifiedOnlineTeam:Equatable,Sendable {
    let accountID:String;let teamID:UUID;let name:String;let revision:Int
    private init(accountID:String,teamID:UUID,name:String,revision:Int){self.accountID=accountID;self.teamID=teamID;self.name=name;self.revision=revision}
    static func decode(_ data:Data,accountID:String,teamID:UUID)throws->Self {
        guard data.count <= 4_096,let json=try JSONSerialization.jsonObject(with:data) as? [String:Any],Set(json.keys)==Set(["version","accountId","teamId","name","revision","active"]),
              let version=json["version"] as? NSNumber,CFGetTypeID(version) != CFBooleanGetTypeID(),version.doubleValue == 1,json["accountId"] as? String == accountID,
              let raw=json["teamId"] as? String,UUID(uuidString:raw) == teamID,
              let name=json["name"] as? String,WorkplaceSmallTeamDraft.validText(name,maximum:80),
              let revision=json["revision"] as? NSNumber,CFGetTypeID(revision) != CFBooleanGetTypeID(),revision.doubleValue.isFinite,revision.doubleValue >= 1,revision.doubleValue < Double(Int.max),revision.doubleValue.rounded() == revision.doubleValue,
              let active=json["active"] as? NSNumber,CFGetTypeID(active) == CFBooleanGetTypeID(),active.boolValue else{throw WorkplaceSmallTeamsError.invalid}
        return .init(accountID:accountID,teamID:teamID,name:name,revision:revision.intValue)
    }
}
/// Local per-account drafts only. This store does not grant online membership or access.
actor WorkplaceSmallTeamsArchive {
    static let maximumBytes=12*1024*1024
    let accountKey:String
    private let accountValid:Bool;private let root:URL;private let fm=FileManager.default
    private let authorization: WorkplaceStorageAuthorization?
    init(accountID:String,root:URL?=nil,authorization:WorkplaceStorageAuthorization? = nil) {
        self.authorization=authorization
        accountKey=Self.key(accountID)
        accountValid=WorkplaceSmallTeamDraft.validText(accountID,maximum:200)
        let base=root ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("CineGeniusSmallTeams",isDirectory:true)
        self.root=base.appendingPathComponent(Self.key(accountID),isDirectory:true)
    }
    nonisolated static func key(_ accountID:String)->String {SHA256.hash(data:Data(accountID.utf8)).map{String(format:"%02x",$0)}.joined()}
    func load()throws->WorkplaceSmallTeamsIndex {try prepare();return try read()}
    func save(_ value:WorkplaceSmallTeamsIndex,replacing revision:Int)throws->WorkplaceSmallTeamsIndex {
        guard value.valid,value.accountKey == accountKey,value.revision == revision,revision >= 0,revision < Int.max else{throw WorkplaceSmallTeamsError.invalid}
        return try locked {
            let old=try read();guard old.revision == revision else{throw WorkplaceSmallTeamsError.conflict}
            for team in value.teams {if let original=old.teams.first(where:{$0.id == team.id}) {
                guard original.creatorAccountKey == team.creatorAccountKey,original.createdAt == team.createdAt else{throw WorkplaceSmallTeamsError.invalid}
            }}
            var next=value;next.revision += 1;try write(next);return next
        }
    }
    /// Assign one canonical source reference; no source bytes or project data are written.
    func assign(_ link:WorkplaceSmallTeamDocumentLink,to teamIDs:Set<UUID>,replacing revision:Int,now:Date=Date())throws->WorkplaceSmallTeamsIndex {
        guard link.valid,now.timeIntervalSince1970.isFinite else{throw WorkplaceSmallTeamsError.invalid}
        return try locked {
            var next=try read();guard next.revision == revision else{throw WorkplaceSmallTeamsError.conflict}
            guard teamIDs.isSubset(of:Set(next.teams.map(\.id))) else{throw WorkplaceSmallTeamsError.invalid}
            for index in next.teams.indices {
                let existing=next.teams[index].documentLinks.first{$0.id == link.id}
                if teamIDs.contains(next.teams[index].id) {
                    let kept=WorkplaceSmallTeamDocumentLink(projectID:link.projectID,documentID:link.documentID,kind:link.kind,title:link.title,linkedAt:existing?.linkedAt ?? link.linkedAt)
                    next.teams[index].documentLinks.removeAll{$0.id == link.id};next.teams[index].documentLinks.append(kept)
                }else{next.teams[index].documentLinks.removeAll{$0.id == link.id}}
                if existing != next.teams[index].documentLinks.first(where:{$0.id == link.id}) {next.teams[index].updatedAt=max(now,next.teams[index].createdAt)}
            }
            guard next.valid,next.revision < Int.max else{throw WorkplaceSmallTeamsError.invalid}
            next.revision += 1;try write(next);return next
        }
    }
    func onlineLinks()throws->WorkplaceSmallTeamOnlineLinks {try prepare();return try readOnlineLinks()}
    /// Only a separately verified active online membership can become a bookmark.
    func linkOnlineTeam(_ verified:WorkplaceVerifiedOnlineTeam,to localTeamID:UUID,replacing revision:Int)throws->WorkplaceSmallTeamOnlineLinks {
        guard Self.key(verified.accountID) == accountKey else{throw WorkplaceSmallTeamsError.invalidAccount}
        return try locked {
            let teams=try read();guard teams.teams.contains(where:{$0.id == localTeamID}) else{throw WorkplaceSmallTeamsError.invalid}
            var next=try readOnlineLinks();guard next.revision == revision else{throw WorkplaceSmallTeamsError.conflict}
            guard next.revision < Int.max else{throw WorkplaceSmallTeamsError.invalid}
            next.links.removeAll{$0.localTeamID == localTeamID};next.links.append(.init(localTeamID:localTeamID,onlineTeamID:verified.teamID));next.revision += 1
            guard next.valid else{throw WorkplaceSmallTeamsError.invalid}
            try writeOnlineLinks(next);return next
        }
    }
    private var onlineLinksFile:URL{root.appendingPathComponent("online-links-v1.json")}
    private func readOnlineLinks()throws->WorkplaceSmallTeamOnlineLinks {
        guard exists(onlineLinksFile) else{return .init(accountKey:accountKey)};try safe(onlineLinksFile,directory:false)
        let size=try onlineLinksFile.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...65_536).contains(size) else{throw WorkplaceSmallTeamsError.tooLarge}
        let bytes=try Data(contentsOf:onlineLinksFile)
        guard let object=try JSONSerialization.jsonObject(with:bytes) as? [String:Any],Set(object.keys)==Set(["schemaVersion","revision","accountKey","links"]),let links=object["links"] as? [[String:Any]],links.allSatisfy({Set($0.keys)==Set(["localTeamID","onlineTeamID"])}) else{throw WorkplaceSmallTeamsError.invalid}
        let value=try JSONDecoder().decode(WorkplaceSmallTeamOnlineLinks.self,from:bytes)
        guard value.valid,value.accountKey == accountKey else{throw WorkplaceSmallTeamsError.invalid};return value
    }
    private func writeOnlineLinks(_ value:WorkplaceSmallTeamOnlineLinks)throws {
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys];let bytes=try encoder.encode(value)
        guard bytes.count <= 65_536 else{throw WorkplaceSmallTeamsError.tooLarge}
        if exists(onlineLinksFile){try safe(onlineLinksFile,directory:false)}
        let temporary=root.appendingPathComponent("pending-online-link-"+UUID().uuidString)
        do {
            try Task.checkCancellation();try bytes.write(to:temporary,options:.withoutOverwriting);try protect(temporary,directory:false)
            try Task.checkCancellation();try authorization?.check()
            guard temporary.path.withCString({source in onlineLinksFile.path.withCString{Darwin.rename(source,$0)}}) == 0 else{throw WorkplaceSmallTeamsError.saveFailed}
        }catch{try? fm.removeItem(at:temporary);throw error}
    }
    private var file:URL{root.appendingPathComponent("teams-v1.json")}
    private func read()throws->WorkplaceSmallTeamsIndex {
        guard exists(file) else{return .init(accountKey:accountKey)};try safe(file,directory:false)
        let size=try file.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumBytes).contains(size) else{throw WorkplaceSmallTeamsError.tooLarge}
        let value:WorkplaceSmallTeamsIndex
        do{value=try JSONDecoder().decode(WorkplaceSmallTeamsIndex.self,from:Data(contentsOf:file))}catch{throw WorkplaceSmallTeamsError.unavailable}
        guard value.valid,value.accountKey == accountKey else{throw WorkplaceSmallTeamsError.invalid};return value
    }
    private func write(_ value:WorkplaceSmallTeamsIndex)throws {
        for team in value.teams {for link in team.documentLinks {try authorization?.checkLocalReference(projectID:link.projectID,documentID:link.documentID)}}
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        let bytes=try encoder.encode(value);guard bytes.count <= Self.maximumBytes else{throw WorkplaceSmallTeamsError.tooLarge}
        if exists(file){try safe(file,directory:false)}
        let temporary=root.appendingPathComponent("pending-"+UUID().uuidString)
        do{
            try Task.checkCancellation();try bytes.write(to:temporary,options:.withoutOverwriting);try protect(temporary,directory:false)
            try Task.checkCancellation()
            try authorization?.check()
            guard temporary.path.withCString({source in file.path.withCString{Darwin.rename(source,$0)}}) == 0 else{throw WorkplaceSmallTeamsError.saveFailed}
        }catch{try? fm.removeItem(at:temporary);throw error}
    }
    private func locked<T>(_ action:()throws->T)throws->T {
        func fenced()throws->T {
        try prepare();let lock=root.appendingPathComponent("teams.lock")
        let fd=Darwin.open(lock.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd >= 0 else{throw WorkplaceSmallTeamsError.saveFailed};defer{Darwin.close(fd)}
        var info=stat();guard Darwin.fstat(fd,&info) == 0,(info.st_mode & S_IFMT) == S_IFREG,info.st_nlink == 1,workplaceSmallTeamsFlock(fd,LOCK_EX) == 0 else{throw WorkplaceSmallTeamsError.saveFailed}
        defer{_ = workplaceSmallTeamsFlock(fd,LOCK_UN)};try protect(lock,directory:false);try Task.checkCancellation();return try action()
    
        }
        if let authorization{return try authorization.withDeletionAccess(fenced)}
        return try fenced()
    }
    private func prepare()throws {
        try authorization?.check()
        guard accountValid else{throw WorkplaceSmallTeamsError.invalidAccount}
        guard root.isFileURL,root.path == root.standardizedFileURL.path,root.path == root.resolvingSymlinksInPath().path else{throw WorkplaceSmallTeamsError.saveFailed}
        try fm.createDirectory(at:root,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700]);try safe(root,directory:true);try protect(root,directory:true)
    }
    private func exists(_ value:URL)->Bool{var info=stat();return Darwin.lstat(value.path,&info) == 0}
    private func safe(_ value:URL,directory:Bool)throws {
        try authorization?.check()
        var info=stat();guard Darwin.lstat(value.path,&info) == 0,value.path == value.resolvingSymlinksInPath().path,directory ? (info.st_mode & S_IFMT) == S_IFDIR:((info.st_mode & S_IFMT) == S_IFREG && info.st_nlink == 1) else{throw WorkplaceSmallTeamsError.saveFailed}
    }
    private func protect(_ value:URL,directory:Bool)throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700:0o600],ofItemAtPath:value.path)
        var url=value,resource=URLResourceValues();resource.isExcludedFromBackup=true;try url.setResourceValues(resource)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:value.path)
        #endif
    }
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit
import Darwin
@_silgen_name("flock") private func workplaceTeamFoldersFlock(_ descriptor:Int32,_ operation:Int32)->Int32

/// Separate account-scoped sidecars contain metadata and canonical references only.
/// They never rewrite teams-v1.json or copy, move or delete original project files.
enum WorkplaceSmallFolderScope:String,Codable,Sendable {case teams,personal}
struct WorkplaceSmallTeamCustomFolder:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let teamID:UUID?;var parentID:UUID?;var systemFolder:WorkplaceSmallTeamFolder?
    var name:String;let createdAt:Date;var updatedAt:Date
    var trashedAt:Date?=nil;var order:Int=1_000
}
struct WorkplaceSmallTeamSystemFolderState:Codable,Equatable,Identifiable,Sendable {
    let teamID:UUID?;let folder:WorkplaceSmallTeamFolder
    var name:String?=nil;var trashedAt:Date?=nil;var order:Int
    var permanentlyRemoved:Bool?=nil
    var id:String{(teamID?.uuidString ?? "personal")+"|"+folder.rawValue}
}
struct WorkplaceSmallTeamFolderPlacement:Codable,Equatable,Identifiable,Sendable {
    let teamID:UUID?;let documentLinkID:String;var folderID:UUID
    var id:String{(teamID?.uuidString ?? "personal")+"|"+documentLinkID}
}
struct WorkplaceSmallTeamFoldersIndex:Codable,Equatable,Sendable {
    var schemaVersion=1;var revision=0;let accountKey:String
    var folders:[WorkplaceSmallTeamCustomFolder]=[]
    var placements:[WorkplaceSmallTeamFolderPlacement]=[]
    var systemStates:[WorkplaceSmallTeamSystemFolderState]=[]
    var personalLinks:[WorkplaceSmallTeamDocumentLink]=[]
    // Opaque UUID reuse fences only; no folder name or content is retained.
    var permanentlyDeletedFolderIDs:[UUID]?=nil
    static let maximumPerTeam=200
    static let maximumDepth=12
    var valid:Bool {
        guard (schemaVersion>=2 || ((permanentlyDeletedFolderIDs ?? []).isEmpty && !systemStates.contains{$0.permanentlyRemoved==true})),
              (permanentlyDeletedFolderIDs ?? []).count<=10_000,
              Set(permanentlyDeletedFolderIDs ?? []).count==(permanentlyDeletedFolderIDs ?? []).count,
              Set(folders.map(\.id)).isDisjoint(with:Set(permanentlyDeletedFolderIDs ?? [])),
              (schemaVersion==1 || schemaVersion==2),revision>=0,WorkplaceSmallTeamDraft.validSHA(accountKey),folders.count<=1_000,
              Set(folders.map(\.id)).count==folders.count,placements.count<=2_000,
              Set(placements.map(\.id)).count==placements.count,systemStates.count<=900,
              Set(systemStates.map(\.id)).count==systemStates.count,personalLinks.count<=2_000,
              Set(personalLinks.map(\.id)).count==personalLinks.count,
              personalLinks.allSatisfy({Self.validLinkID($0.id) && WorkplaceSmallTeamDraft.validText($0.title,maximum:300) && $0.linkedAt.timeIntervalSince1970.isFinite}) else{return false}
        let byID=Dictionary(uniqueKeysWithValues:folders.map{($0.id,$0)})
        for folder in folders {
            guard Self.validName(folder.name),folder.createdAt.timeIntervalSince1970.isFinite,
                  folder.updatedAt.timeIntervalSince1970.isFinite,folder.updatedAt>=folder.createdAt,
                  folder.trashedAt?.timeIntervalSince1970.isFinite != false,(0...1_000_000).contains(folder.order),
                  folders.filter({$0.teamID==folder.teamID}).count<=Self.maximumPerTeam else{return false}
            if let parentID=folder.parentID {
                guard let parent=byID[parentID],parent.teamID==folder.teamID,parent.systemFolder==folder.systemFolder else{return false}
            }
            var visited=Set<UUID>(),next:WorkplaceSmallTeamCustomFolder?=folder
            while let current=next {
                guard visited.insert(current.id).inserted,visited.count<=Self.maximumDepth else{return false}
                next=current.parentID.flatMap{byID[$0]}
            }
        }
        let siblings=folders.map{folder in
            (folder.teamID?.uuidString ?? "personal")+"|"+(folder.parentID?.uuidString ?? "root")+"|"+(folder.systemFolder?.rawValue ?? "custom")+"|"+Self.nameKey(folder.name)
        }
        guard Set(siblings).count==siblings.count,
              systemStates.allSatisfy({($0.permanentlyRemoved != true || ($0.trashedAt != nil && $0.name==nil)) && ($0.name.map(Self.validName) ?? true) && $0.trashedAt?.timeIntervalSince1970.isFinite != false && (0...1_000_000).contains($0.order)}) else{return false}
        return placements.allSatisfy { placement in
            guard let target=byID[placement.folderID],target.teamID==placement.teamID else{return false}
            return Self.validLinkID(placement.documentLinkID)
        }
    }
    static func validName(_ value:String)->Bool {
        value==value.trimmingCharacters(in:.whitespacesAndNewlines) && WorkplaceSmallTeamDraft.validText(value,maximum:160)
    }
    static func nameKey(_ value:String)->String {value.precomposedStringWithCanonicalMapping.lowercased(with:Locale(identifier:"en_US_POSIX"))}
    static func validLinkID(_ value:String)->Bool {
        let parts=value.split(separator:"|",omittingEmptySubsequences:false)
        return parts.count==3 && WorkplaceSmallTeamDocumentKind(rawValue:String(parts[0])) != nil
            && UUID(uuidString:String(parts[1])) != nil && UUID(uuidString:String(parts[2])) != nil
    }
    func state(teamID:UUID?,system:WorkplaceSmallTeamFolder)->WorkplaceSmallTeamSystemFolderState? {systemStates.first{$0.teamID==teamID && $0.folder==system}}
    func isTrashed(_ folder:WorkplaceSmallTeamCustomFolder)->Bool {
        var next:WorkplaceSmallTeamCustomFolder?=folder,visited=Set<UUID>()
        while let value=next {
            guard visited.insert(value.id).inserted else{return true}
            if value.trashedAt != nil{return true}
            next=value.parentID.flatMap{id in folders.first{$0.id==id}}
        }
        return folder.systemFolder.flatMap{state(teamID:folder.teamID,system:$0)?.trashedAt} != nil
    }
    func children(teamID:UUID?,parentID:UUID?,systemFolder:WorkplaceSmallTeamFolder?)->[WorkplaceSmallTeamCustomFolder] {
        folders.filter{$0.teamID==teamID && $0.parentID==parentID && $0.systemFolder==systemFolder && !isTrashed($0)}
            .sorted{if $0.order != $1.order{return $0.order<$1.order};if $0.createdAt == $1.createdAt{return $0.id.uuidString<$1.id.uuidString};return $0.createdAt<$1.createdAt}
    }
    func folderID(for link:WorkplaceSmallTeamDocumentLink,teamID:UUID?)->UUID? {placements.first{$0.teamID==teamID && $0.documentLinkID==link.id}?.folderID}
    func descendants(of id:UUID)->Set<UUID> {
        var result:Set<UUID>=[id],changed=true
        while changed {let old=result.count;for folder in folders where folder.parentID.map(result.contains)==true{result.insert(folder.id)};changed=result.count != old}
        return result
    }
}
struct WorkplaceSmallFolderDeletionPreview:Equatable,Sendable {
    let revision:Int;let accountKey:String;let scope:WorkplaceSmallFolderScope
    let teamID:UUID?;let folderID:UUID?;let system:WorkplaceSmallTeamFolder?
    let title:String?;let descendantIDs:[UUID];let linkCount:Int;let fingerprint:String
}
enum WorkplaceSmallTeamFoldersError:Error,Equatable,Sendable {
    case invalid,conflict,unavailable,saveFailed,duplicate,limit
    var titleKey:String {switch self {
        case .invalid:return "wpSmallTeamInvalid";case .conflict:return "wpSmallTeamConflict"
        case .unavailable:return "wpSmallTeamLoadFailed";case .saveFailed:return "wpSmallTeamSaveFailed"
        case .duplicate:return "wpTeamFoldersDuplicate";case .limit:return "wpTeamFoldersLimit"
    }}
}

actor WorkplaceSmallTeamFoldersArchive {
    static let maximumBytes=2*1024*1024
    let accountKey:String;let scope:WorkplaceSmallFolderScope
    private let accountValid:Bool;private let root:URL
    private let authorization:WorkplaceStorageAuthorization?
    private let fm=FileManager.default
    init(accountID:String,root:URL?=nil,authorization:WorkplaceStorageAuthorization?=nil,scope:WorkplaceSmallFolderScope = .teams) {
        accountKey=WorkplaceSmallTeamsArchive.key(accountID);self.scope=scope
        accountValid=WorkplaceSmallTeamDraft.validText(accountID,maximum:200);self.authorization=authorization
        let base=root ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("CineGeniusSmallTeams",isDirectory:true)
        self.root=base.appendingPathComponent(WorkplaceSmallTeamsArchive.key(accountID),isDirectory:true)
    }
    func load()throws->WorkplaceSmallTeamFoldersIndex {try prepare();return try read()}
    func createFolder(id:UUID=UUID(),teamID:UUID?,parentID:UUID?,systemFolder:WorkplaceSmallTeamFolder?,name:String,replacing revision:Int,now:Date=Date())throws->WorkplaceSmallTeamFoldersIndex {
        let name=name.trimmingCharacters(in:.whitespacesAndNewlines)
        guard WorkplaceSmallTeamFoldersIndex.validName(name),now.timeIntervalSince1970.isFinite else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:teamID,replacing:revision) {next,_ in
            guard next.folders.count<1_000,next.folders.filter({$0.teamID==teamID}).count<WorkplaceSmallTeamFoldersIndex.maximumPerTeam else{throw WorkplaceSmallTeamFoldersError.limit}
            guard !(next.permanentlyDeletedFolderIDs ?? []).contains(id),!next.folders.contains(where:{$0.id==id}),Self.destinationAvailable(next,teamID:teamID,parentID:parentID,system:systemFolder) else{throw WorkplaceSmallTeamFoldersError.invalid}
            guard !next.folders.contains(where:{$0.teamID==teamID && $0.parentID==parentID && $0.systemFolder==systemFolder && WorkplaceSmallTeamFoldersIndex.nameKey($0.name)==WorkplaceSmallTeamFoldersIndex.nameKey(name)}) else{throw WorkplaceSmallTeamFoldersError.duplicate}
            let order=min((next.children(teamID:teamID,parentID:parentID,systemFolder:systemFolder).map(\.order).max() ?? 999)+1,1_000_000)
            next.folders.append(.init(id:id,teamID:teamID,parentID:parentID,systemFolder:systemFolder,name:name,createdAt:now,updatedAt:now,order:order))
        }
    }
    func renameFolder(id:UUID,teamID:UUID?,name:String,replacing revision:Int,now:Date=Date())throws->WorkplaceSmallTeamFoldersIndex {
        let name=name.trimmingCharacters(in:.whitespacesAndNewlines)
        guard WorkplaceSmallTeamFoldersIndex.validName(name),now.timeIntervalSince1970.isFinite else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:teamID,replacing:revision) {next,_ in
            guard let i=next.folders.firstIndex(where:{$0.id==id && $0.teamID==teamID}),!next.isTrashed(next.folders[i]) else{throw WorkplaceSmallTeamFoldersError.invalid}
            let old=next.folders[i]
            guard !next.folders.contains(where:{$0.id != id && $0.teamID==teamID && $0.parentID==old.parentID && $0.systemFolder==old.systemFolder && WorkplaceSmallTeamFoldersIndex.nameKey($0.name)==WorkplaceSmallTeamFoldersIndex.nameKey(name)}) else{throw WorkplaceSmallTeamFoldersError.duplicate}
            next.folders[i].name=name;next.folders[i].updatedAt=max(now,old.createdAt)
        }
    }
    /// Trash is metadata only. A parent hides its descendants without removing their records or references.
    func trashFolder(id:UUID?,system:WorkplaceSmallTeamFolder?,teamID:UUID?,restore:Bool=false,replacing revision:Int,now:Date=Date())throws->WorkplaceSmallTeamFoldersIndex {
        guard (id != nil) != (system != nil),now.timeIntervalSince1970.isFinite else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:teamID,replacing:revision){next,_ in
            if let id {
                guard let i=next.folders.firstIndex(where:{$0.id==id && $0.teamID==teamID}) else{throw WorkplaceSmallTeamFoldersError.invalid}
                if restore {
                    guard next.folders[i].systemFolder.flatMap({next.state(teamID:teamID,system:$0)?.permanentlyRemoved}) != true else{throw WorkplaceSmallTeamFoldersError.invalid}
                    // Restore the original ancestry as well, so the recovered item is reachable.
                    var cursor:UUID?=id,visited=Set<UUID>()
                    while let value=cursor,visited.insert(value).inserted,let n=next.folders.firstIndex(where:{$0.id==value && $0.teamID==teamID}) {
                        next.folders[n].trashedAt=nil;cursor=next.folders[n].parentID
                    }
                    if let anchor=next.folders[i].systemFolder{Self.updateSystem(&next,teamID:teamID,system:anchor){$0.trashedAt=nil}}
                }else{next.folders[i].trashedAt=now}
            }else if let system{
                guard next.state(teamID:teamID,system:system)?.permanentlyRemoved != true else{throw WorkplaceSmallTeamFoldersError.invalid}
                Self.updateSystem(&next,teamID:teamID,system:system){$0.trashedAt=restore ? nil:now}
            }
        }
    }
    func previewPermanentDeletion(id:UUID?,system:WorkplaceSmallTeamFolder?,teamID:UUID?)throws->WorkplaceSmallFolderDeletionPreview {
        guard (id != nil) != (system != nil),(scope == .teams)==(teamID != nil) else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try locked(name:scope.rawValue+"-folders.lock",operation:LOCK_EX){
            func snapshot()throws->WorkplaceSmallFolderDeletionPreview {
                let index=try read(),team:WorkplaceSmallTeamDraft?
                if let teamID{guard let value=try readTeams().teams.first(where:{$0.id==teamID}) else{throw WorkplaceSmallTeamFoldersError.invalid};team=value}else{team=nil}
                return try Self.deletionPreview(index,team:team,scope:scope,teamID:teamID,id:id,system:system)
            }
            if scope == .teams{return try locked(name:"teams.lock",operation:LOCK_SH){try snapshot()}}
            return try snapshot()
        }
    }
    func deletePermanently(_ preview:WorkplaceSmallFolderDeletionPreview,now:Date=Date())throws->WorkplaceSmallTeamFoldersIndex {
        guard preview.accountKey==accountKey,preview.scope==scope,now.timeIntervalSince1970.isFinite else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:preview.teamID,replacing:preview.revision){next,team in
            guard try Self.deletionPreview(next,team:team,scope:scope,teamID:preview.teamID,id:preview.folderID,system:preview.system)==preview else{throw WorkplaceSmallTeamFoldersError.conflict}
            next.schemaVersion=2
            let ids=Set(preview.descendantIDs)
            next.folders.removeAll{ids.contains($0.id)}
            next.placements.removeAll{$0.teamID==preview.teamID && ids.contains($0.folderID)}
            next.permanentlyDeletedFolderIDs=Array(Set(next.permanentlyDeletedFolderIDs ?? []).union(ids)).sorted{$0.uuidString<$1.uuidString}
            if let system=preview.system{
                Self.updateSystem(&next,teamID:preview.teamID,system:system){state in state.name=nil;state.trashedAt=now;state.permanentlyRemoved=true}
            }
        }
    }
    private static func deletionPreview(_ index:WorkplaceSmallTeamFoldersIndex,team:WorkplaceSmallTeamDraft?,scope:WorkplaceSmallFolderScope,teamID:UUID?,id:UUID?,system:WorkplaceSmallTeamFolder?)throws->WorkplaceSmallFolderDeletionPreview {
        guard index.valid,(id != nil) != (system != nil) else{throw WorkplaceSmallTeamFoldersError.invalid}
        let ids:Set<UUID>,title:String?
        if let id{
            guard let folder=index.folders.first(where:{$0.id==id && $0.teamID==teamID}),!index.isTrashed(folder) else{throw WorkplaceSmallTeamFoldersError.invalid}
            ids=index.descendants(of:id);title=folder.name
        }else if let system{
            guard index.state(teamID:teamID,system:system)?.trashedAt==nil else{throw WorkplaceSmallTeamFoldersError.invalid}
            ids=Set(index.folders.filter{$0.teamID==teamID && $0.systemFolder==system}.map(\.id));title=index.state(teamID:teamID,system:system)?.name
        }else{throw WorkplaceSmallTeamFoldersError.invalid}
        // A new deletion never silently consumes a historical trash entry.
        guard !index.folders.contains(where:{ids.contains($0.id) && $0.trashedAt != nil}) else{throw WorkplaceSmallTeamFoldersError.invalid}
        let links=(team?.documentLinks ?? index.personalLinks).filter{link in
            if let placed=index.folderID(for:link,teamID:teamID){return ids.contains(placed)}
            return system.map{link.kind.folder==$0} ?? false
        }
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.withoutEscapingSlashes]
        var bytes=try encoder.encode(index);if let team{bytes.append(try encoder.encode(team))}
        let fingerprint=SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()
        return .init(revision:index.revision,accountKey:index.accountKey,scope:scope,teamID:teamID,folderID:id,system:system,title:title,descendantIDs:ids.sorted{$0.uuidString<$1.uuidString},linkCount:links.count,fingerprint:fingerprint)
    }
    func renameSystem(_ system:WorkplaceSmallTeamFolder,teamID:UUID?,name:String,replacing revision:Int)throws->WorkplaceSmallTeamFoldersIndex {
        let name=name.trimmingCharacters(in:.whitespacesAndNewlines);guard WorkplaceSmallTeamFoldersIndex.validName(name) else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:teamID,replacing:revision){next,_ in
            guard next.state(teamID:teamID,system:system)?.permanentlyRemoved != true else{throw WorkplaceSmallTeamFoldersError.invalid}
            guard !next.systemStates.contains(where:{$0.teamID==teamID && $0.folder != system && $0.name.map(WorkplaceSmallTeamFoldersIndex.nameKey)==WorkplaceSmallTeamFoldersIndex.nameKey(name)}) else{throw WorkplaceSmallTeamFoldersError.duplicate}
            Self.updateSystem(&next,teamID:teamID,system:system){$0.name=name}
        }
    }
    func moveFolder(id:UUID,teamID:UUID?,parentID:UUID?,system:WorkplaceSmallTeamFolder?,replacing revision:Int)throws->WorkplaceSmallTeamFoldersIndex {
        try edit(teamID:teamID,replacing:revision){next,_ in
            guard let i=next.folders.firstIndex(where:{$0.id==id && $0.teamID==teamID}),!next.isTrashed(next.folders[i]),Self.destinationAvailable(next,teamID:teamID,parentID:parentID,system:system) else{throw WorkplaceSmallTeamFoldersError.invalid}
            let subtree=next.descendants(of:id),old=next.folders[i]
            guard parentID.map({!subtree.contains($0)}) ?? true else{throw WorkplaceSmallTeamFoldersError.invalid}
            guard !next.folders.contains(where:{$0.id != id && $0.teamID==teamID && $0.parentID==parentID && $0.systemFolder==system && WorkplaceSmallTeamFoldersIndex.nameKey($0.name)==WorkplaceSmallTeamFoldersIndex.nameKey(old.name)}) else{throw WorkplaceSmallTeamFoldersError.duplicate}
            next.folders[i].parentID=parentID
            for n in next.folders.indices where subtree.contains(next.folders[n].id){next.folders[n].systemFolder=system}
        }
    }
    func reorder(id:UUID?,system:WorkplaceSmallTeamFolder?,teamID:UUID?,offset:Int,replacing revision:Int)throws->WorkplaceSmallTeamFoldersIndex {
        guard (offset == -1 || offset == 1),(id != nil) != (system != nil) else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:teamID,replacing:revision){next,team in
            if let id,let current=next.folders.first(where:{$0.id==id && $0.teamID==teamID && !next.isTrashed($0)}) {
                let siblings=next.children(teamID:teamID,parentID:current.parentID,systemFolder:current.systemFolder)
                guard let i=siblings.firstIndex(where:{$0.id==id}),siblings.indices.contains(i+offset) else{return}
                var ordered=siblings;ordered.swapAt(i,i+offset)
                for (order,value) in ordered.enumerated(){if let n=next.folders.firstIndex(where:{$0.id==value.id}){next.folders[n].order=order}}
            }else if let system {
                let systems=(team?.visibleFolders ?? WorkplaceSmallTeamFolder.allCases).filter{next.state(teamID:teamID,system:$0)?.trashedAt == nil}.sorted{Self.systemOrder(next,teamID:teamID,system:$0)<Self.systemOrder(next,teamID:teamID,system:$1)}
                guard let i=systems.firstIndex(of:system),systems.indices.contains(i+offset) else{return}
                var ordered=systems;ordered.swapAt(i,i+offset)
                for (order,value) in ordered.enumerated(){Self.updateSystem(&next,teamID:teamID,system:value){$0.order=order}}
            }else{throw WorkplaceSmallTeamFoldersError.invalid}
        }
    }
    /// Only an existing Team link can be placed. Personal references are registered
    /// after the UI has resolved the original through the current account context.
    func place(documentLinkID:String,teamID:UUID?,in folderID:UUID?,replacing revision:Int)throws->WorkplaceSmallTeamFoldersIndex {
        guard WorkplaceSmallTeamFoldersIndex.validLinkID(documentLinkID) else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:teamID,replacing:revision){next,team in
            guard (team?.documentLinks ?? next.personalLinks).contains(where:{$0.id==documentLinkID}) else{throw WorkplaceSmallTeamFoldersError.invalid}
            if let folderID {guard let value=next.folders.first(where:{$0.id==folderID && $0.teamID==teamID}),!next.isTrashed(value) else{throw WorkplaceSmallTeamFoldersError.invalid}}
            next.placements.removeAll{$0.teamID==teamID && $0.documentLinkID==documentLinkID}
            if let folderID{next.placements.append(.init(teamID:teamID,documentLinkID:documentLinkID,folderID:folderID))}
        }
    }
    func registerPersonal(_ link:WorkplaceSmallTeamDocumentLink,in folderID:UUID?,replacing revision:Int)throws->WorkplaceSmallTeamFoldersIndex {
        guard scope == .personal,WorkplaceSmallTeamFoldersIndex.validLinkID(link.id),WorkplaceSmallTeamDraft.validText(link.title,maximum:300),link.linkedAt.timeIntervalSince1970.isFinite else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try edit(teamID:nil,replacing:revision){next,_ in
            if let folderID{guard let value=next.folders.first(where:{$0.id==folderID && $0.teamID==nil}),!next.isTrashed(value) else{throw WorkplaceSmallTeamFoldersError.invalid}}
            // Existing link identity and first association date remain stable on repeated selection.
            if !next.personalLinks.contains(where:{$0.id==link.id}){next.personalLinks.append(link)}
            next.placements.removeAll{$0.teamID==nil && $0.documentLinkID==link.id}
            if let folderID{next.placements.append(.init(teamID:nil,documentLinkID:link.id,folderID:folderID))}
        }
    }
    private static func systemOrder(_ next:WorkplaceSmallTeamFoldersIndex,teamID:UUID?,system:WorkplaceSmallTeamFolder)->Int{next.state(teamID:teamID,system:system)?.order ?? WorkplaceSmallTeamFolder.allCases.firstIndex(of:system)!}
    private static func updateSystem(_ next:inout WorkplaceSmallTeamFoldersIndex,teamID:UUID?,system:WorkplaceSmallTeamFolder,change:(inout WorkplaceSmallTeamSystemFolderState)->Void){
        if let i=next.systemStates.firstIndex(where:{$0.teamID==teamID && $0.folder==system}){change(&next.systemStates[i])}
        else{var value=WorkplaceSmallTeamSystemFolderState(teamID:teamID,folder:system,order:WorkplaceSmallTeamFolder.allCases.firstIndex(of:system)!);change(&value);next.systemStates.append(value)}
    }
    private static func destinationAvailable(_ next:WorkplaceSmallTeamFoldersIndex,teamID:UUID?,parentID:UUID?,system:WorkplaceSmallTeamFolder?)->Bool {
        if let parentID{return next.folders.contains{$0.id==parentID && $0.teamID==teamID && $0.systemFolder==system && !next.isTrashed($0)}}
        return system.flatMap{next.state(teamID:teamID,system:$0)?.trashedAt} == nil
    }
    private func edit(teamID:UUID?,replacing revision:Int,change:(inout WorkplaceSmallTeamFoldersIndex,WorkplaceSmallTeamDraft?)throws->Void)throws->WorkplaceSmallTeamFoldersIndex {
        guard revision>=0,revision<Int.max,(scope == .teams) == (teamID != nil) else{throw WorkplaceSmallTeamFoldersError.invalid}
        return try locked(name:scope.rawValue+"-folders.lock",operation:LOCK_EX){
            func perform()throws->WorkplaceSmallTeamFoldersIndex {
                var next=try read();guard next.revision==revision else{throw WorkplaceSmallTeamFoldersError.conflict}
                let team:WorkplaceSmallTeamDraft?
                if let teamID{let teams=try readTeams();guard let value=teams.teams.first(where:{$0.id==teamID}) else{throw WorkplaceSmallTeamFoldersError.invalid};team=value}else{team=nil}
                try change(&next,team);guard next.valid else{throw WorkplaceSmallTeamFoldersError.invalid}
                next.revision += 1;try write(next);return next
            }
            if scope == .teams{return try locked(name:"teams.lock",operation:LOCK_SH){try perform()}}
            return try perform()
        }
    }
    private var file:URL{root.appendingPathComponent(scope == .teams ? "team-folders-v1.json":"personal-folders-v1.json")}
    private func read()throws->WorkplaceSmallTeamFoldersIndex {
        guard exists(file) else{return .init(accountKey:accountKey)}
        let value:WorkplaceSmallTeamFoldersIndex=try decode(file,maximum:Self.maximumBytes)
        guard value.valid,value.accountKey==accountKey else{throw WorkplaceSmallTeamFoldersError.invalid}
        if scope == .teams{guard value.personalLinks.isEmpty,value.folders.allSatisfy({$0.teamID != nil}),value.systemStates.allSatisfy({$0.teamID != nil}) else{throw WorkplaceSmallTeamFoldersError.invalid}}
        else{guard value.folders.allSatisfy({$0.teamID==nil}),value.systemStates.allSatisfy({$0.teamID==nil}),value.placements.allSatisfy({placement in placement.teamID==nil && value.personalLinks.contains{$0.id==placement.documentLinkID}}) else{throw WorkplaceSmallTeamFoldersError.invalid}}
        return value
    }
    private func readTeams()throws->WorkplaceSmallTeamsIndex {
        let value:WorkplaceSmallTeamsIndex=try decode(root.appendingPathComponent("teams-v1.json"),maximum:WorkplaceSmallTeamsArchive.maximumBytes)
        guard value.valid,value.accountKey==accountKey else{throw WorkplaceSmallTeamFoldersError.invalid};return value
    }
    private func decode<T:Decodable>(_ url:URL,maximum:Int)throws->T {
        try safe(url,directory:false)
        guard let size=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize,(1...maximum).contains(size) else{throw WorkplaceSmallTeamFoldersError.unavailable}
        do{return try JSONDecoder().decode(T.self,from:Data(contentsOf:url))}catch{throw WorkplaceSmallTeamFoldersError.unavailable}
    }
    private func write(_ value:WorkplaceSmallTeamFoldersIndex)throws {
        for link in value.personalLinks {try authorization?.checkLocalReference(projectID:link.projectID,documentID:link.documentID)}
        for placement in value.placements {
            let parts=placement.documentLinkID.split(separator:"|")
            guard parts.count==3,let project=UUID(uuidString:String(parts[1])),let document=UUID(uuidString:String(parts[2])) else{throw WorkplaceSmallTeamFoldersError.invalid}
            try authorization?.checkLocalReference(projectID:project,documentID:document)
        }
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        let bytes=try encoder.encode(value);guard bytes.count<=Self.maximumBytes else{throw WorkplaceSmallTeamFoldersError.limit}
        if exists(file){try safe(file,directory:false)}
        let temporary=root.appendingPathComponent(scope.rawValue+"-pending-"+UUID().uuidString)
        do {
            try Task.checkCancellation();try bytes.write(to:temporary,options:.withoutOverwriting);try protect(temporary,directory:false)
            try Task.checkCancellation();try authorization?.check()
            guard temporary.path.withCString({source in file.path.withCString{Darwin.rename(source,$0)}})==0 else{throw WorkplaceSmallTeamFoldersError.saveFailed}
        }catch{try? fm.removeItem(at:temporary);throw error}
    }
    private func locked<T>(name:String,operation:Int32,action:()throws->T)throws->T {
        func fenced()throws->T {
        try prepare();let url=root.appendingPathComponent(name)
        let fd=Darwin.open(url.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd>=0 else{throw WorkplaceSmallTeamFoldersError.saveFailed};defer{Darwin.close(fd)}
        var info=stat();guard Darwin.fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,workplaceTeamFoldersFlock(fd,operation)==0 else{throw WorkplaceSmallTeamFoldersError.saveFailed}
        defer{_ = workplaceTeamFoldersFlock(fd,LOCK_UN)}
        try protect(url,directory:false);try Task.checkCancellation();try authorization?.check();return try action()
    
        }
        if let authorization{return try authorization.withDeletionAccess(fenced)}
        return try fenced()
    }
    private func prepare()throws {
        try authorization?.check()
        guard accountValid,root.isFileURL,root.path==root.standardizedFileURL.path,root.path==root.resolvingSymlinksInPath().path else{throw WorkplaceSmallTeamFoldersError.invalid}
        try fm.createDirectory(at:root,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700]);try safe(root,directory:true);try protect(root,directory:true)
    }
    private func exists(_ url:URL)->Bool{var info=stat();return Darwin.lstat(url.path,&info)==0}
    private func safe(_ url:URL,directory:Bool)throws {
        try authorization?.check();var info=stat()
        guard Darwin.lstat(url.path,&info)==0,url.path==url.resolvingSymlinksInPath().path,
              directory ? (info.st_mode&S_IFMT)==S_IFDIR:((info.st_mode&S_IFMT)==S_IFREG && info.st_nlink==1) else{throw WorkplaceSmallTeamFoldersError.saveFailed}
    }
    private func protect(_ url:URL,directory:Bool)throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700:0o600],ofItemAtPath:url.path)
        var value=url,resource=URLResourceValues();resource.isExcludedFromBackup=true;try value.setResourceValues(resource)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
}
#endif

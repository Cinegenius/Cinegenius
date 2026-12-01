#if CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)) || SCREENPLAY_MODEL_TESTS
import Foundation

/// Capture time is distinct from import time. A local EXIF clock without an
/// offset is retained literally; it is never assigned the device's time zone.
enum WorkplaceContinuityCaptureSource:String,Codable,Sendable {case camera,exif,unknown}
struct WorkplaceContinuitySceneReference:Codable,Equatable,Sendable {
    var documentID:UUID;var sourceSHA256:String;var sceneID:String;var label:String
    var valid:Bool {WorkplaceContinuityValidation.sha(sourceSHA256) && WorkplaceContinuityValidation.text(sceneID,maximum:200,empty:false) && WorkplaceContinuityValidation.text(label,maximum:300)}
}
/// A remembered destination only. Its presence is never evidence of online
/// membership, a completed upload or server acceptance.
struct WorkplaceContinuityTeamDestination:Codable,Equatable,Sendable {
    var accountID:String;var onlineTeamID:UUID;var folderID:UUID;var teamName:String;var folderName:String;var selectedAt:Date
    init(accountID:String,onlineTeamID:UUID,folderID:UUID,teamName:String,folderName:String,selectedAt:Date=Date()){self.accountID=accountID;self.onlineTeamID=onlineTeamID;self.folderID=folderID;self.teamName=teamName;self.folderName=folderName;self.selectedAt=selectedAt}
    var valid:Bool {WorkplaceContinuityValidation.account(accountID) && WorkplaceContinuityValidation.text(teamName,maximum:160,empty:false) && WorkplaceContinuityValidation.text(folderName,maximum:160,empty:false) && selectedAt.timeIntervalSince1970.isFinite}
}
/// Department selection is a presentation preference, never a permission.
/// Stable taxonomy IDs remain separate from translated labels and record UUIDs.
struct WorkplaceContinuityDepartmentProfile:Equatable,Sendable {
    let id:String
    static func forDepartment(_ id:String)->Self? {WorkplaceContinuityValidation.departmentIDs.contains(id) ? .init(id:id):nil}
    static func normalizedSelection(_ values:[String])->[String] {guard values.count<=WorkplaceContinuityValidation.departmentIDs.count*2 else{return []};var result:[String]=[];for id in values where WorkplaceContinuityValidation.departmentIDs.contains(id) && !result.contains(id){result.append(id)};return result}
    var usesActors:Bool {["kostuem","maske","cast"].contains(id)}
    var usesMotifs:Bool {["licht","kamera","art"].contains(id)}
    var categoryID:String {usesActors ? "actors":"department."+id}
    var targetTitleKey:String {usesActors ? "wpContinuityActors":usesMotifs ? "wpContinuityMotif":"wpContinuityChooseDestination"}
    var setupTitleKey:String {switch id{case "licht":return "wpContinuityLightingSetups";case "kamera":return "wpContinuityCameraSetups";case "art":return "wpContinuitySetDesign";default:return "wpContinuitySetup"}}
    var nameKey:String {Self.nameKeys[id] ?? "wpContinuityDepartment"}
    var symbol:String {Self.symbols[id] ?? "folder"}
    var defaultCategory:WorkplaceContinuityCategory {.init(id:categoryID,title:"",symbol:usesActors ? "person.2":symbol)}
    static func matches(_ category:WorkplaceContinuityCategory,departmentID:String)->Bool {
        guard let profile=forDepartment(departmentID) else{return false}
        if category.id.hasPrefix("custom."){return category.departmentIDs.contains(departmentID)}
        return category.id==profile.categoryID
    }
    static func defaultCategory(id:String)->WorkplaceContinuityCategory? {
        if id=="actors"{return .init(id:id,title:"",symbol:"person.2")}
        guard id.hasPrefix("department."),let profile=forDepartment(String(id.dropFirst(11))) else{return nil}
        return profile.defaultCategory.id==id ? profile.defaultCategory:nil
    }
    private static let nameKeys:[String:String]=[
        "produktion":"wpDeptProduktion",
        "regie":"wpDeptRegie",
        "kamera":"wpDeptKamera",
        "licht":"wpDeptLicht",
        "grip":"wpDeptGrip",
        "ton":"wpDeptTon",
        "art":"wpDeptArt",
        "kostuem":"wpDeptKostuem",
        "maske":"wpDeptMaske",
        "post":"wpDeptPost",
        "musik":"wpDeptMusik",
        "set-logistik":"wpDeptSetLogistik",
        "cast":"wpDeptCast",
        "sfx":"wpDeptSFX",
        "broadcast":"wpDeptBroadcast",
        "virtual":"wpDeptVirtual",
        "redaktion":"wpDeptRedaktion",
        "social":"wpDeptSocial",
        "foto":"wpDeptFoto",
        "ki":"wpDeptKI",
        "drehbuch":"wpDeptDrehbuch",
        "public-relations":"wpDeptPublicRelations",
        "sicherheit-sanitaetsdienst":"wpDeptSicherheit",
        "catering-setverpflegung":"wpDeptCatering",
        "filmtiere-tiertraining":"wpDeptFilmtiere",
        "view.aufnahmeleitung":"wpDeptAufnahmeleitung",
        "view.vfx":"wpDeptVFX",
        "view.script-conti":"wpDeptScriptConti"]
    private static let symbols:[String:String]=[
        "produktion":"briefcase",
        "regie":"megaphone",
        "kamera":"camera",
        "licht":"lightbulb",
        "grip":"arrow.up.and.down.and.arrow.left.and.right",
        "ton":"mic",
        "art":"paintbrush",
        "kostuem":"shirt",
        "maske":"brush",
        "post":"film",
        "musik":"music.note",
        "set-logistik":"shippingbox",
        "cast":"person.2",
        "sfx":"sparkles",
        "broadcast":"tv",
        "virtual":"viewfinder",
        "redaktion":"doc.text",
        "social":"bubble.left.and.bubble.right",
        "foto":"camera.aperture",
        "ki":"brain.head.profile",
        "drehbuch":"pencil",
        "public-relations":"quote.bubble",
        "sicherheit-sanitaetsdienst":"cross.case",
        "catering-setverpflegung":"fork.knife",
        "filmtiere-tiertraining":"pawprint",
        "view.aufnahmeleitung":"list.clipboard",
        "view.vfx":"wand.and.stars",
        "view.script-conti":"checklist"]
}
enum WorkplaceContinuityFolderKind:String,Codable,Sendable {case record,motif,setup}
struct WorkplaceContinuityRememberedTarget:Codable,Equatable,Sendable {
    var folderID:UUID?=nil;var motifID:UUID?=nil;var episode:String="";var scene:String=""
    var valid:Bool{WorkplaceContinuityValidation.text(episode,maximum:80) && WorkplaceContinuityValidation.text(scene,maximum:300)}
}

/// Project-local filing labels, never identities or online memberships.
struct WorkplaceContinuityCategory:Codable,Equatable,Identifiable,Sendable {
    let id:String;var title:String;var symbol:String
    var departmentIDs:[String]=[]
    enum CodingKeys:String,CodingKey {case id,title,symbol,departmentIDs}
    static let defaults:[Self]=[
        .init(id:"actors",title:"",symbol:"person.2"),
        .init(id:"department.licht",title:"",symbol:"lightbulb"),
        .init(id:"department.kamera",title:"",symbol:"camera"),
        .init(id:"department.art",title:"",symbol:"square.stack.3d.up")]
    static let builtinIDs=Set(defaults.map(\.id))
    var titleKey:String? {
        guard title.isEmpty else{return nil}
        switch id {case "actors":return "wpContinuityActors"
        case "department.licht":return "wpContinuityLightingSetups"
        case "department.kamera":return "wpContinuityCameraSetups"
        case "department.art":return "wpContinuitySetDesign"
        default:
            guard id.hasPrefix("department."),let profile=WorkplaceContinuityDepartmentProfile.forDepartment(String(id.dropFirst(11))) else{return nil}
            return profile.nameKey}
    }
    var valid:Bool {
        let custom=id.hasPrefix("custom.") ? String(id.dropFirst(7)):""
        let canonical=WorkplaceContinuityDepartmentProfile.defaultCategory(id:id) != nil
        let validID=canonical || (UUID(uuidString:custom).map{$0.uuidString.lowercased()==custom} ?? false)
        return validID && WorkplaceContinuityValidation.text(title,maximum:160,empty:canonical)
        && Set(departmentIDs).count==departmentIDs.count && departmentIDs.count<=WorkplaceContinuityValidation.departmentIDs.count && departmentIDs.allSatisfy{WorkplaceContinuityValidation.departmentIDs.contains($0)} && (!canonical || departmentIDs.isEmpty)
        && symbol.range(of:"^[a-z][a-z0-9.]{0,79}$",options:.regularExpression) != nil
    }
}
extension WorkplaceContinuityCategory {
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(id:try c.decode(String.self,forKey:.id),title:try c.decode(String.self,forKey:.title),symbol:try c.decode(String.self,forKey:.symbol),departmentIDs:try c.decodeIfPresent([String].self,forKey:.departmentIDs) ?? [])
    }
}
struct WorkplaceContinuityFolder:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;var categoryID:String;var name:String;var role:String=""
    var parentID:UUID?=nil;var kind:WorkplaceContinuityFolderKind = .record
    enum CodingKeys:String,CodingKey {case id,categoryID,name,role,parentID,kind}
    var valid:Bool {WorkplaceContinuityValidation.text(name,maximum:160,empty:false) && WorkplaceContinuityValidation.text(role,maximum:200) && parentID != id && (kind == .setup || parentID==nil)}
}
extension WorkplaceContinuityFolder {
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(id:try c.decode(UUID.self,forKey:.id),categoryID:try c.decode(String.self,forKey:.categoryID),name:try c.decode(String.self,forKey:.name),role:try c.decode(String.self,forKey:.role),parentID:try c.decodeIfPresent(UUID.self,forKey:.parentID),kind:try c.decodeIfPresent(WorkplaceContinuityFolderKind.self,forKey:.kind) ?? .record)
    }
}
struct WorkplaceContinuityOrganization:Codable,Equatable,Sendable {
    var episodesFirst=false;var categories=WorkplaceContinuityCategory.defaults;var folders:[WorkplaceContinuityFolder]=[]
    var episodes:[String]=[]
    var departmentTargets:[String:WorkplaceContinuityRememberedTarget]=[:]
    var preferredDepartmentID:String?;var lastFolderID:UUID?;var lastEpisode:String?;var lastScene:String?
    enum CodingKeys:String,CodingKey {case episodesFirst,categories,folders,episodes,departmentTargets,preferredDepartmentID,lastFolderID,lastEpisode,lastScene}
    var valid:Bool {
        categories.count<=WorkplaceContinuityLimits.maximumCategories && folders.count<=WorkplaceContinuityLimits.maximumFolders
        && episodes.count<=500 && Set(episodes).count==episodes.count && episodes.allSatisfy{WorkplaceContinuityValidation.text($0,maximum:80,empty:false)}
        && Set(categories.map(\.id)).count==categories.count && Set(folders.map(\.id)).count==folders.count
        && categories.allSatisfy(\.valid) && folders.allSatisfy(\.valid)
        && Set(folders.map(\.categoryID)).isSubset(of:Set(categories.map(\.id))) && hierarchyValid
        && departmentTargets.count<=WorkplaceContinuityValidation.departmentIDs.count && departmentTargets.allSatisfy{targetIsValid(department:$0.key,target:$0.value)}
        && (preferredDepartmentID.map{WorkplaceContinuityValidation.departmentIDs.contains($0)} ?? true)
        && (lastFolderID.map{id in folders.contains{$0.id==id}} ?? true)
        && (lastEpisode.map{WorkplaceContinuityValidation.text($0,maximum:80)} ?? true)
        && (lastScene.map{WorkplaceContinuityValidation.text($0,maximum:300)} ?? true)
    }
}
extension WorkplaceContinuityOrganization {
    func targetIsValid(department:String,target:WorkplaceContinuityRememberedTarget)->Bool {
        guard WorkplaceContinuityValidation.departmentIDs.contains(department),target.valid else{return false}
        if let id=target.motifID {guard let motif=folders.first(where:{$0.id==id}),motif.kind == .motif,let category=categories.first(where:{$0.id==motif.categoryID}),WorkplaceContinuityDepartmentProfile.matches(category,departmentID:department) else{return false}}
        if let id=target.folderID {guard let folder=folders.first(where:{$0.id==id}),folder.kind != .motif,folder.parentID==target.motifID,let category=categories.first(where:{$0.id==folder.categoryID}),WorkplaceContinuityDepartmentProfile.matches(category,departmentID:department) else{return false}}
        return true
    }
    mutating func pruneInvalidDepartmentTargets(){departmentTargets=departmentTargets.filter{targetIsValid(department:$0.key,target:$0.value)}}
    var hasDepartmentStructure:Bool {!departmentTargets.isEmpty || categories.contains{!$0.departmentIDs.isEmpty || (WorkplaceContinuityDepartmentProfile.defaultCategory(id:$0.id) != nil && !WorkplaceContinuityCategory.builtinIDs.contains($0.id))} || folders.contains{$0.parentID != nil || $0.kind != .record}}
    var hierarchyValid:Bool {
        folders.allSatisfy{folder in
            guard let parentID=folder.parentID else{return true}
            guard folder.kind == .setup,let parent=folders.first(where:{$0.id==parentID}) else{return false}
            return parent.kind == .motif && parent.parentID==nil && parent.categoryID==folder.categoryID
        }
    }
    func descendantFolderIDs(_ rootID:UUID)->Set<UUID> {
        var ids:Set<UUID>=[rootID]
        for _ in 0..<2 {ids.formUnion(folders.filter{$0.parentID.map{ids.contains($0)} ?? false}.map(\.id))}
        return ids
    }
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(episodesFirst:try c.decode(Bool.self,forKey:.episodesFirst),categories:try c.decode([WorkplaceContinuityCategory].self,forKey:.categories),folders:try c.decode([WorkplaceContinuityFolder].self,forKey:.folders),episodes:try c.decodeIfPresent([String].self,forKey:.episodes) ?? [],departmentTargets:try c.decodeIfPresent([String:WorkplaceContinuityRememberedTarget].self,forKey:.departmentTargets) ?? [:],preferredDepartmentID:try c.decodeIfPresent(String.self,forKey:.preferredDepartmentID),lastFolderID:try c.decodeIfPresent(UUID.self,forKey:.lastFolderID),lastEpisode:try c.decodeIfPresent(String.self,forKey:.lastEpisode),lastScene:try c.decodeIfPresent(String.self,forKey:.lastScene))
    }
}
struct WorkplaceContinuitySeries:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let projectID:UUID;var title:String;var departmentID:String;var scene:String
    var subject:String;var notes:String;let createdAt:Date;var updatedAt:Date
    var episode:String?=nil;var sceneReference:WorkplaceContinuitySceneReference?;var teamDestination:WorkplaceContinuityTeamDestination?
    var folderID:UUID?=nil
    var valid:Bool {
        WorkplaceContinuityValidation.text(title,maximum:160,empty:false) && WorkplaceContinuityValidation.departmentIDs.contains(departmentID)
        && (episode.map{WorkplaceContinuityValidation.text($0,maximum:80)} ?? true) && WorkplaceContinuityValidation.text(scene,maximum:300) && WorkplaceContinuityValidation.text(subject,maximum:200)
        && WorkplaceContinuityValidation.text(notes,maximum:8000,multiline:true)
        && createdAt.timeIntervalSince1970.isFinite && updatedAt.timeIntervalSince1970.isFinite && updatedAt>=createdAt
        && (sceneReference?.valid ?? true) && (teamDestination?.valid ?? true)
    }
}
struct WorkplaceContinuityPreparedPhoto:Sendable {
    let id:UUID;let originalData:Data;let thumbnailData:Data;let originalFilename:String;let utType:String;let mime:String
    let pixelWidth:Int;let pixelHeight:Int;let orientation:Int;let capturedAt:Date?;let captureLocalDateTime:String?
    let captureUTCOffsetMinutes:Int?;let captureSource:WorkplaceContinuityCaptureSource;let importedAt:Date
    init(id:UUID=UUID(),originalData:Data,thumbnailData:Data,originalFilename:String,utType:String,mime:String,pixelWidth:Int,pixelHeight:Int,orientation:Int,capturedAt:Date?,captureLocalDateTime:String?,captureUTCOffsetMinutes:Int?,captureSource:WorkplaceContinuityCaptureSource,importedAt:Date){
        self.id=id;self.originalData=originalData;self.thumbnailData=thumbnailData;self.originalFilename=originalFilename;self.utType=utType;self.mime=mime
        self.pixelWidth=pixelWidth;self.pixelHeight=pixelHeight;self.orientation=orientation;self.capturedAt=capturedAt;self.captureLocalDateTime=captureLocalDateTime
        self.captureUTCOffsetMinutes=captureUTCOffsetMinutes;self.captureSource=captureSource;self.importedAt=importedAt
    }
}
struct WorkplaceContinuityPhoto:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;var seriesID:UUID;let ordinal:Int;let capturedAt:Date?;let captureLocalDateTime:String?;let captureUTCOffsetMinutes:Int?
    let captureSource:WorkplaceContinuityCaptureSource;let importedAt:Date;let originalFilename:String;let utType:String;let mime:String
    let sha256:String;let byteCount:Int;let pixelWidth:Int;let pixelHeight:Int;let orientation:Int;let storageID:UUID
    let thumbnailSHA256:String;let thumbnailByteCount:Int
    var caption:String=""
    enum CodingKeys:String,CodingKey {case id,seriesID,ordinal,capturedAt,captureLocalDateTime,captureUTCOffsetMinutes,captureSource,importedAt,originalFilename,utType,mime,sha256,byteCount,pixelWidth,pixelHeight,orientation,storageID,thumbnailSHA256,thumbnailByteCount,caption}
    var valid:Bool {
        ordinal>0 && WorkplaceContinuityValidation.filename(originalFilename) && WorkplaceContinuityValidation.imageType(utType,mime:mime)
        && WorkplaceContinuityValidation.sha(sha256) && WorkplaceContinuityValidation.sha(thumbnailSHA256)
        && (1...WorkplaceContinuityLimits.maximumOriginalBytes).contains(byteCount) && (1...WorkplaceContinuityLimits.maximumThumbnailBytes).contains(thumbnailByteCount)
        && WorkplaceContinuityValidation.dimensions(pixelWidth,pixelHeight) && (1...8).contains(orientation)
        && WorkplaceContinuityValidation.time(capturedAt,local:captureLocalDateTime,offset:captureUTCOffsetMinutes,source:captureSource,importedAt:importedAt)
        && WorkplaceContinuityValidation.text(caption,maximum:240)
    }
}
extension WorkplaceContinuityPhoto {
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        self.init(id:try c.decode(UUID.self,forKey:.id),seriesID:try c.decode(UUID.self,forKey:.seriesID),ordinal:try c.decode(Int.self,forKey:.ordinal),capturedAt:try c.decodeIfPresent(Date.self,forKey:.capturedAt),captureLocalDateTime:try c.decodeIfPresent(String.self,forKey:.captureLocalDateTime),captureUTCOffsetMinutes:try c.decodeIfPresent(Int.self,forKey:.captureUTCOffsetMinutes),captureSource:try c.decode(WorkplaceContinuityCaptureSource.self,forKey:.captureSource),importedAt:try c.decode(Date.self,forKey:.importedAt),originalFilename:try c.decode(String.self,forKey:.originalFilename),utType:try c.decode(String.self,forKey:.utType),mime:try c.decode(String.self,forKey:.mime),sha256:try c.decode(String.self,forKey:.sha256),byteCount:try c.decode(Int.self,forKey:.byteCount),pixelWidth:try c.decode(Int.self,forKey:.pixelWidth),pixelHeight:try c.decode(Int.self,forKey:.pixelHeight),orientation:try c.decode(Int.self,forKey:.orientation),storageID:try c.decode(UUID.self,forKey:.storageID),thumbnailSHA256:try c.decode(String.self,forKey:.thumbnailSHA256),thumbnailByteCount:try c.decode(Int.self,forKey:.thumbnailByteCount),caption:try c.decodeIfPresent(String.self,forKey:.caption) ?? "")
    }
}
struct WorkplaceContinuityIndex:Codable,Equatable,Sendable {
    var schemaVersion=2;let accountKey:String;let projectID:UUID;var revision=0;var nextOrdinal=1
    var series:[WorkplaceContinuitySeries]=[];var photos:[WorkplaceContinuityPhoto]=[]
    var organization=WorkplaceContinuityOrganization()
    var requiredFeatures:[String]=[]
    var deletedCategoryIDs:[String]=[];var deletedFolderIDs:[UUID]=[];var deletedSeriesIDs:[UUID]=[];var deletedPhotoIDs:[UUID]=[]
    /// Runtime inventory only; not written into the authoritative index. Bytes
    /// left by an interrupted commit remain on disk and count toward quota.
    var orphanedStorageIDs:[UUID]=[];var storedBytes:Int=0
    enum CodingKeys:String,CodingKey {case schemaVersion,accountKey,projectID,revision,nextOrdinal,series,photos,organization,requiredFeatures,deletedCategoryIDs,deletedFolderIDs,deletedSeriesIDs,deletedPhotoIDs}
    init(accountKey:String,projectID:UUID){self.accountKey=accountKey;self.projectID=projectID}
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        schemaVersion=try c.decode(Int.self,forKey:.schemaVersion);accountKey=try c.decode(String.self,forKey:.accountKey);projectID=try c.decode(UUID.self,forKey:.projectID)
        requiredFeatures=try c.decodeIfPresent([String].self,forKey:.requiredFeatures) ?? []
        deletedCategoryIDs=try c.decodeIfPresent([String].self,forKey:.deletedCategoryIDs) ?? []
        deletedFolderIDs=try c.decodeIfPresent([UUID].self,forKey:.deletedFolderIDs) ?? []
        deletedSeriesIDs=try c.decodeIfPresent([UUID].self,forKey:.deletedSeriesIDs) ?? []
        deletedPhotoIDs=try c.decodeIfPresent([UUID].self,forKey:.deletedPhotoIDs) ?? []
        revision=try c.decode(Int.self,forKey:.revision);nextOrdinal=try c.decode(Int.self,forKey:.nextOrdinal)
        series=try c.decode([WorkplaceContinuitySeries].self,forKey:.series);photos=try c.decode([WorkplaceContinuityPhoto].self,forKey:.photos)
        if schemaVersion==1 && !c.contains(.organization){organization = .init()}
        else{organization=try c.decode(WorkplaceContinuityOrganization.self,forKey:.organization)}
    }
    /// Human scene numbers use numeric comparison (2 before 10,12A before12B).
    /// Missing assignments sort last; the final immutable ID makes ties stable.
    var orderedSeries:[WorkplaceContinuitySeries] {
        series.sorted{a,b in
            for (left,right) in [(a.episode ?? "",b.episode ?? ""),(a.scene,b.scene),(a.departmentID,b.departmentID),(a.subject,b.subject),(a.title,b.title)] {
                let l=left.trimmingCharacters(in:.whitespacesAndNewlines),r=right.trimmingCharacters(in:.whitespacesAndNewlines)
                if l.isEmpty != r.isEmpty{return !l.isEmpty}
                let order=l.compare(r,options:[.numeric,.caseInsensitive,.diacriticInsensitive],range:nil,locale:Locale(identifier:"en_US_POSIX"))
                if order != .orderedSame{return order == .orderedAscending}
            }
            return a.id.uuidString<b.id.uuidString
        }
    }
    func orderedPhotos(seriesID:UUID)->[WorkplaceContinuityPhoto] {
        photos.filter{$0.seriesID==seriesID}.sorted{a,b in
            switch(a.capturedAt,b.capturedAt){case let(x?,y?) where x != y:return x<y;case(_?,nil):return true;case(nil,_?):return false;default:break}
            return a.ordinal != b.ordinal ? a.ordinal<b.ordinal:a.id.uuidString<b.id.uuidString
        }
    }
    var envelopeValid:Bool {
        let empty=requiredFeatures.isEmpty && deletedCategoryIDs.isEmpty && deletedFolderIDs.isEmpty && deletedSeriesIDs.isEmpty && deletedPhotoIDs.isEmpty
        if schemaVersion==1 || schemaVersion==2 {return empty && !organization.hasDepartmentStructure && WorkplaceContinuityCategory.builtinIDs.isSubset(of:Set(organization.categories.map(\.id)))}
        guard schemaVersion==3,!requiredFeatures.isEmpty,requiredFeatures==Array(Set(requiredFeatures)).sorted(),Set(requiredFeatures).isSubset(of:["local-deletion-v1","department-organization-v1"]),(deletedCategoryIDs.isEmpty && deletedFolderIDs.isEmpty && deletedSeriesIDs.isEmpty && deletedPhotoIDs.isEmpty) || requiredFeatures.contains("local-deletion-v1"),!organization.hasDepartmentStructure || requiredFeatures.contains("department-organization-v1") else{return false}
        let counts=[deletedCategoryIDs.count,deletedFolderIDs.count,deletedSeriesIDs.count,deletedPhotoIDs.count]
        guard counts.allSatisfy({$0<=WorkplaceContinuityLimits.maximumTombstones}),Set(deletedCategoryIDs).count==deletedCategoryIDs.count,Set(deletedFolderIDs).count==deletedFolderIDs.count,Set(deletedSeriesIDs).count==deletedSeriesIDs.count,Set(deletedPhotoIDs).count==deletedPhotoIDs.count,
              deletedCategoryIDs.allSatisfy({WorkplaceContinuityCategory(id:$0,title:"x",symbol:"folder").valid}) else{return false}
        return WorkplaceContinuityCategory.builtinIDs.subtracting(Set(organization.categories.map(\.id))).isSubset(of:Set(deletedCategoryIDs)) && Set(organization.categories.map(\.id)).isDisjoint(with:deletedCategoryIDs) && Set(organization.folders.map(\.id)).isDisjoint(with:deletedFolderIDs) && Set(series.map(\.id)).isDisjoint(with:deletedSeriesIDs) && Set(photos.map(\.id)).isDisjoint(with:deletedPhotoIDs)
    }
    var valid:Bool {
        envelopeValid && WorkplaceContinuityValidation.sha(accountKey) && revision>=0 && revision<Int.max && nextOrdinal>0
        && series.count<=WorkplaceContinuityLimits.maximumSeries && photos.count<=WorkplaceContinuityLimits.maximumPhotos
        && Set(series.map(\.id)).count==series.count && Set(photos.map(\.id)).count==photos.count
        && Set(photos.map(\.storageID)).count==photos.count && Set(photos.map(\.ordinal)).count==photos.count
        && series.allSatisfy{$0.valid && $0.projectID==projectID}
        && photos.allSatisfy{$0.valid && $0.ordinal<nextOrdinal}
        && Set(photos.map(\.seriesID)).isSubset(of:Set(series.map(\.id)))
        && organization.valid && Set(series.compactMap(\.folderID)).isSubset(of:Set(organization.folders.filter{$0.kind != .motif}.map(\.id)))
    }
}

enum WorkplaceContinuityDeletionScope:Codable,Equatable,Sendable {
    case photo(UUID),series(UUID),folder(UUID),category(String)
}
struct WorkplaceContinuityDeletionFile:Codable,Equatable,Sendable {
    enum Area:String,Codable,Sendable {case continuity,queue}
    let area:Area;let directoryID:UUID;let name:String;let sha256:String;let bytes:Int
    let device:UInt64;let inode:UInt64;let parentDevice:UInt64;let parentInode:UInt64
    var valid:Bool {WorkplaceContinuityValidation.sha(sha256) && bytes>0 && bytes<=WorkplaceContinuityLimits.maximumOriginalBytes && inode>0 && parentInode>0 && (area == .queue ? name=="payload":["original","thumbnail.jpg"].contains(name))}
}
struct WorkplaceContinuityDeletionPreview:Codable,Equatable,Identifiable,Sendable {
    let id:UUID;let accountKey:String;let projectID:UUID;let revision:Int;let queueRevision:Int
    let scope:WorkplaceContinuityDeletionScope
    let categoryIDs:[String];let folderIDs:[UUID];let seriesIDs:[UUID];let photoIDs:[UUID];let affectedSeriesIDs:[UUID]
    let queueJobIDs:[UUID];let queuePlanIDs:[UUID];let queueItemIDs:[UUID]
    let files:[WorkplaceContinuityDeletionFile];let confirmedOnlineCopies:Int
    var photoCount:Int{photoIDs.count};var seriesCount:Int{seriesIDs.count};var folderCount:Int{folderIDs.count};var categoryCount:Int{categoryIDs.count};var episodeCount:Int{0}
    var localCopyCount:Int{files.filter{$0.area == .queue}.count}
    var valid:Bool {
        WorkplaceContinuityValidation.sha(accountKey) && revision>=0 && queueRevision>=0 && confirmedOnlineCopies>=0
        && files.count<=WorkplaceContinuityLimits.maximumPhotos*2+2000 && files.allSatisfy(\.valid)
        && Set(files.map{$0.area.rawValue+":"+$0.directoryID.uuidString+":"+$0.name}).count==files.count
        && [folderIDs,seriesIDs,photoIDs,affectedSeriesIDs,queueJobIDs,queuePlanIDs,queueItemIDs].allSatisfy{Set($0).count==$0.count && $0.count<=WorkplaceContinuityLimits.maximumTombstones}
        && Set(categoryIDs).count==categoryIDs.count && categoryIDs.count<=64
        && categoryIDs.allSatisfy{WorkplaceContinuityCategory(id:$0,title:"x",symbol:"folder").valid}
    }
}
struct WorkplaceContinuityDeletionJournal:Codable,Sendable {
    let schemaVersion:Int;let requiredFeatures:[String];let accountKey:String;let projectID:UUID
    let preview:WorkplaceContinuityDeletionPreview?;let completedID:UUID?
    init(schemaVersion:Int,requiredFeatures:[String],preview:WorkplaceContinuityDeletionPreview,completed:Bool){
        self.schemaVersion=schemaVersion;self.requiredFeatures=requiredFeatures;accountKey=preview.accountKey;projectID=preview.projectID
        self.preview=completed ? nil:preview;completedID=completed ? preview.id:nil
    }
    var completed:Bool{completedID != nil}
    var valid:Bool {
        guard schemaVersion==1,requiredFeatures==["local-deletion-v1"],WorkplaceContinuityValidation.sha(accountKey) else{return false}
        if completed{return preview==nil}
        guard let preview else{return false}
        return preview.valid && preview.accountKey==accountKey && preview.projectID==projectID
    }
}

enum WorkplaceContinuityLimits {
    static let maximumOriginalBytes=25*1024*1024,maximumThumbnailBytes=320*1024,maximumProjectBytes=1024*1024*1024
    static let maximumIndexBytes=16*1024*1024,maximumSeries=500,maximumPhotos=10_000,maximumBatch=100
    static let maximumCategories=64,maximumFolders=1000,maximumTombstones=50_000
}
enum WorkplaceContinuityError:Error,Equatable,Sendable {
    case invalidAccount,invalidProject,invalidSeries,invalidPhoto,conflict,quota,tooLarge,unavailable,saveFailed,deletionPending,deletionBlocked,deletionTransfersBusy,deletionLegacyPDF,deletionExportOpen
    var titleKey:String {switch self {
    case .invalidAccount:return "accountChanged"
    case .invalidProject,.invalidSeries,.invalidPhoto:return "wpContinuityInvalid"
    case .conflict:return "wpContinuityConflict"
    case .quota,.tooLarge:return "wpContinuityLimit"
    case .unavailable:return "wpContinuityUnavailable"
    case .saveFailed:return "wpContinuitySaveFailed"
    case .deletionPending:return "wpContinuityDeletePending"
    case .deletionBlocked:return "wpContinuityDeletePreviewFailed"
    case .deletionTransfersBusy:return "wpContinuityDeleteTransfersBusy"
    case .deletionLegacyPDF:return "wpContinuityDeleteLegacyPDF"
    case .deletionExportOpen:return "wpContinuityDeleteExportOpen"
    }}
}
enum WorkplaceContinuityValidation {
    static let departmentIDs:Set<String>=["produktion","regie","kamera","licht","grip","ton","art","kostuem","maske","post","musik","set-logistik","cast","sfx","broadcast","virtual","redaktion","social","foto","ki","drehbuch","public-relations","sicherheit-sanitaetsdienst","catering-setverpflegung","filmtiere-tiertraining","view.aufnahmeleitung","view.vfx","view.script-conti"]
    static func text(_ value:String,maximum:Int,empty:Bool=true,multiline:Bool=false)->Bool {value.utf16.count<=maximum && (empty || !value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty) && !value.unicodeScalars.contains{CharacterSet.controlCharacters.contains($0) && !(multiline && ($0.value==10 || $0.value==13 || $0.value==9))}}
    /// Presentation-only bound: never mutates the stored names or metadata.
    static func boundedDisplayText(_ value:String,maximum:Int)->String {
        guard maximum>0 else{return ""};guard value.utf16.count>maximum else{return value}
        var prefix=""
        for character in value{guard prefix.utf16.count+String(character).utf16.count<maximum else{break};prefix.append(character)}
        return prefix+"…"
    }
    static func account(_ value:String)->Bool {value.range(of:"^user_[a-zA-Z0-9]{1,128}$",options:.regularExpression) != nil}
    static func sha(_ value:String)->Bool {value.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil}
    static func filename(_ value:String)->Bool {text(value,maximum:255,empty:false) && !value.contains("/") && !value.contains("\\") && value != "." && value != ".."}
    static func imageType(_ value:String,mime:String)->Bool {(["public.jpeg":"image/jpeg","public.png":"image/png","public.heic":"image/heic","public.heif":"image/heic"] as [String:String])[value]==mime}
    static func dimensions(_ width:Int,_ height:Int)->Bool {(1...32768).contains(width) && (1...32768).contains(height) && width<=120_000_000/height}
    static func time(_ date:Date?,local:String?,offset:Int?,source:WorkplaceContinuityCaptureSource,importedAt:Date)->Bool {
        importedAt.timeIntervalSince1970.isFinite && (date?.timeIntervalSince1970.isFinite ?? true)
        && (local.map{text($0,maximum:120,empty:false)} ?? true) && (offset.map{(-840...840).contains($0)} ?? true)
        && (source != .unknown || date==nil) && (source != .camera || date != nil)
    }
}
#endif

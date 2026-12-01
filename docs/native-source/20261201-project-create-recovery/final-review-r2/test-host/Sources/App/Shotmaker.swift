import Foundation

/// Shotmaker has its own document. Opening it never rewrites a Floor Scanner
/// archive or requires a camera object in that archive.
public enum ShotmakerRules {
    public static func text(_ value:String, maximum:Int, required:Bool = false)->Bool {
        value.count <= maximum && (!required || !value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty)
            && !value.unicodeScalars.contains { CharacterSet.controlCharacters.contains($0) && $0 != "\n" && $0 != "\t" }
    }
    public static func cameraKind(_ kind:PlanObjectKind)->Bool {
        PlanCatalogCategory.camera.sections.flatMap(\.kinds).contains(kind)
    }
}

/// Camera identity is independent of a physical position, support rig or move.
/// RGB values are presentation data; a letter/name is always available as well.
public enum ShotmakerCameraColor:String,Codable,CaseIterable,Sendable {
    case blue,green,red,orange,purple,yellow,cyan,white
    public var rgb:UInt32 {
        switch self {
        case .blue:return 0x1976D2
        case .green:return 0x278441
        case .red:return 0xC53B3B
        case .orange:return 0xB86B13
        case .purple:return 0x8754B5
        case .yellow:return 0xA58100
        case .cyan:return 0x147F91
        case .white:return 0xE8EDF2
        }
    }
    public var titleKey:String {"smCameraColor"+rawValue.prefix(1).uppercased()+String(rawValue.dropFirst())}
}

public enum ShotmakerCameraRig:String,Codable,CaseIterable,Sendable {
    case tripod,dolly,steadicam,gimbal,handheld,shoulder,crane,drone,slider,other
    public var titleKey:String {"smRig"+rawValue.prefix(1).uppercased()+String(rawValue.dropFirst())}
}

public enum ShotmakerMovement:String,Codable,CaseIterable,Sendable {
    case lockedOff,panLeft,panRight,tiltUp,tiltDown,pushIn,pullOut,truckLeft,truckRight,arc,follow,other
    public var titleKey:String {
        self == .lockedOff ? "smMoveStatic":"smMove"+rawValue.prefix(1).uppercased()+String(rawValue.dropFirst())
    }
}

public struct ShotmakerCameraProfile:Codable,Equatable,Identifiable,Sendable {
    public var id:UUID
    public var name:String
    public var color:ShotmakerCameraColor
    public var defaultSettings:FilmPlanCameraSettings?
    public init(id:UUID = UUID(),name:String,color:ShotmakerCameraColor,defaultSettings:FilmPlanCameraSettings? = nil) {
        self.id=id;self.name=name;self.color=color;self.defaultSettings=defaultSettings
    }
    public var valid:Bool {
        ShotmakerRules.text(name,maximum:100,required:true) && !name.unicodeScalars.contains{CharacterSet.controlCharacters.contains($0)} && (defaultSettings?.valid ?? true)
    }
}

public struct ShotmakerCameraAssignment:Codable,Equatable,Sendable {
    public var cameraObjectID:UUID
    public var cameraProfileID:UUID
    public init(cameraObjectID:UUID,cameraProfileID:UUID) {
        self.cameraObjectID=cameraObjectID;self.cameraProfileID=cameraProfileID
    }
}

/// A remembered destination is only a local choice, never proof of current
/// online membership, folder access, or permission to upload.
public struct ShotmakerTeamDestination:Codable,Equatable,Sendable {
    public var accountID:String
    public var teamID:UUID
    public var folderID:UUID
    public var teamName:String
    public var folderName:String
    public init(accountID:String,teamID:UUID,folderID:UUID,teamName:String="",folderName:String="") {
        self.accountID=accountID;self.teamID=teamID;self.folderID=folderID;self.teamName=teamName;self.folderName=folderName
    }
    public var valid:Bool {
        (try? WorkplaceAccount(accountID:accountID,locations:[],limited:false).validate()) != nil
            && ShotmakerRules.text(teamName,maximum:200) && ShotmakerRules.text(folderName,maximum:200)
            && !(teamName+folderName).unicodeScalars.contains{CharacterSet.controlCharacters.contains($0)}
    }
}

public struct ShotmakerBase:Codable,Equatable,Identifiable,Sendable {
    public let id:UUID
    public private(set) var snapshot:SavedFloorPlan
    public init(snapshot:SavedFloorPlan)throws {
        try snapshot.validate(); guard snapshot.ownerID != nil else{throw PlanError.invalidArchive}
        id=snapshot.id;self.snapshot=snapshot
    }
    public var valid:Bool {id == snapshot.id && snapshot.ownerID != nil && (try? snapshot.validate()) != nil}
    /// Shared architecture stays separate from per-setup cameras. Source bytes
    /// remain intact, including old cameras/shots; no hidden migration occurs.
    public var objects:[PlanObject] {snapshot.objects.filter{!ShotmakerRules.cameraKind($0.kind)}}
    public mutating func refresh(from current:SavedFloorPlan)throws {
        try current.validate()
        guard current.id == id,current.ownerID == snapshot.ownerID,
              current.hasSameSource(as:snapshot),current.revision >= snapshot.revision else{throw PlanError.conflict}
        if current.revision == snapshot.revision {guard current == snapshot else{throw PlanError.conflict}}
        snapshot=current
    }
}

public struct ShotmakerSetup:Codable,Equatable,Identifiable,Sendable {
    public var id:UUID
    public var title:String
    public var baseID:UUID?
    public var cameras:[PlanObject]
    /// nil preserves a document created before named camera packages existed.
    public var cameraAssignments:[ShotmakerCameraAssignment]?
    public func profileID(for objectID:UUID)->UUID? {cameraAssignments?.first{$0.cameraObjectID == objectID}?.cameraProfileID}
    public init(id:UUID = UUID(),title:String,baseID:UUID? = nil,cameras:[PlanObject] = []) {
        self.id=id;self.title=title;self.baseID=baseID;self.cameras=cameras
    }
    public var valid:Bool {
        ShotmakerRules.text(title,maximum:100,required:true) && cameras.count <= 200
            && cameras.allSatisfy{$0.valid && ShotmakerRules.cameraKind($0.kind)}
            && Set(cameras.map(\.id)).count == cameras.count
            && (cameraAssignments.map { assignments in
                assignments.count<=200 && Set(assignments.map(\.cameraObjectID)).count == assignments.count
                    && assignments.allSatisfy { assignment in cameras.contains{$0.id == assignment.cameraObjectID && $0.kind.supportsFilmCameraSettings} }
            } ?? true)
    }
}

public struct ShotmakerShot:Codable,Equatable,Identifiable,Sendable {
    public var id:UUID
    public var number:String
    public var episode:String
    public var scene:String
    public var description:String
    public var setupID:UUID
    public var cameraName:String
    public var cameraObjectID:UUID?
    public var size:String
    public var movement:String
    public var notes:String
    public var cameraSettings:FilmPlanCameraSettings?
    public var cameraProfileID:UUID?
    public var rig:ShotmakerCameraRig?
    public var movementPreset:ShotmakerMovement?
    /// Explicitly linked concurrent coverage, scoped to one setup. No timing,
    /// shooting order or camera settings are inferred from this identity.
    public var simultaneousGroupID:UUID?
    /// World points belong to this shot, never to the shared source floor.
    public var movementPath:[PlanPoint]?
    /// Reversible namespace transform: deterministic and different for every shot.
    /// Document validation also rejects a collision with actual displayed objects.
    public var motionPathID:UUID {
        let b=id.uuid
        return UUID(uuid:(b.0 ^ 0x53,b.1 ^ 0x48,b.2 ^ 0x4f,b.3 ^ 0x54,b.4 ^ 0x4d,b.5 ^ 0x4f,b.6 ^ 0x56,b.7 ^ 0x45,b.8 ^ 0xa1,b.9 ^ 0xb2,b.10 ^ 0xc3,b.11 ^ 0xd4,b.12 ^ 0xe5,b.13 ^ 0xf6,b.14 ^ 0x17,b.15 ^ 0x28))
    }
    public func motionPathObject()throws->PlanObject? {
        guard let movementPath else{return nil}
        guard (2...64).contains(movementPath.count),movementPath.allSatisfy(\.valid) else{throw PlanError.invalidGeometry}
        var object=try PlanObject.connectedPath(kind:.movementPath,points:movementPath,label:cameraName)
        object.id=motionPathID
        return object
    }
    public init(id:UUID = UUID(),number:String,setupID:UUID) {
        self.id=id;self.number=number;self.setupID=setupID
        episode="";scene="";description="";cameraName="";size="";movement="";notes=""
    }
    public var valid:Bool {
        ShotmakerRules.text(number,maximum:40,required:true)
            && [episode,scene,cameraName,size,movement].allSatisfy{ShotmakerRules.text($0,maximum:100)}
            && ShotmakerRules.text(description,maximum:500) && ShotmakerRules.text(notes,maximum:2000)
            && (cameraSettings?.valid ?? true)
            && (movementPath == nil || (try? motionPathObject()) != nil)
    }
}

public struct ShotmakerDocument:Codable,Equatable,Identifiable,Sendable {
    public let id:UUID
    public let ownerID:String
    public let projectID:UUID
    public let createdAt:Date
    public var title:String
    public var bases:[ShotmakerBase]
    public var setups:[ShotmakerSetup]
    /// Optional rather than an eager default so reading legacy documents does not
    /// invent identities, assign colors or rewrite existing snapshots.
    public var cameraProfiles:[ShotmakerCameraProfile]?
    public var teamDestination:ShotmakerTeamDestination?
    public var profiles:[ShotmakerCameraProfile] {cameraProfiles ?? []}
    public func cameraProfile(for id:UUID?)->ShotmakerCameraProfile? {
        guard let id else{return nil};return profiles.first{$0.id == id}
    }
    /// Array order is the shooting order. Stable numbers never depend on a
    /// filtered view, a hidden object or the position in this array.
    public var shots:[ShotmakerShot]
    public init(id:UUID = UUID(),ownerID:String,projectID:UUID,title:String,setupTitle:String) {
        self.id=id;self.ownerID=ownerID;self.projectID=projectID;createdAt=Date()
        self.title=title;bases=[];setups=[.init(title:setupTitle)];shots=[]
    }
    public var valid:Bool {
        let account=WorkplaceAccount(accountID:ownerID,locations:[],limited:false)
        let baseIDs=Set(bases.map(\.id)),setupIDs=Set(setups.map(\.id)),shotIDs=Set(shots.map(\.id))
        let profileIDs=Set(profiles.map(\.id))
        let profileNames=Set(profiles.map{$0.name.trimmingCharacters(in:.whitespacesAndNewlines).lowercased()})
        guard (try? account.validate()) != nil,createdAt.timeIntervalSince1970.isFinite,
              ShotmakerRules.text(title,maximum:100,required:true),bases.count <= 200,!setups.isEmpty,setups.count <= 1000,shots.count <= 10_000,
              baseIDs.count == bases.count,setupIDs.count == setups.count,shotIDs.count == shots.count,
              profiles.count<=64,profileIDs.count == profiles.count,profileNames.count == profiles.count,profiles.allSatisfy(\.valid),
              teamDestination.map({$0.valid && $0.accountID == ownerID}) ?? true,
              bases.allSatisfy({$0.valid && $0.snapshot.ownerID == ownerID}),setups.allSatisfy(\.valid),shots.allSatisfy(\.valid),
              setups.allSatisfy({$0.baseID.map(baseIDs.contains) ?? true}),shots.allSatisfy({setupIDs.contains($0.setupID)}),
              Set(shots.map{$0.episode+"\u{0}"+$0.scene+"\u{0}"+$0.number}).count == shots.count else{return false}
        for setup in setups {
            let shared=setup.baseID.flatMap{id in bases.first{$0.id == id}}?.objects ?? []
            guard shared.count+setup.cameras.count<=200,Set(shared.map(\.id)).isDisjoint(with:Set(setup.cameras.map(\.id))),
                  (setup.cameraAssignments ?? []).allSatisfy({profileIDs.contains($0.cameraProfileID)}) else{return false}
        }
        var groupSetups:[UUID:UUID]=[:],groupCounts:[UUID:Int]=[:]
        for shot in shots {
            guard let setup=setups.first(where:{$0.id == shot.setupID}) else{return false}
            if let groupID=shot.simultaneousGroupID {
                if let setupID=groupSetups[groupID],setupID != shot.setupID{return false}
                groupSetups[groupID]=shot.setupID;groupCounts[groupID,default:0] += 1
            }
            if let profileID=shot.cameraProfileID {
                guard profileIDs.contains(profileID) else{return false}
                if let cameraID=shot.cameraObjectID,let assigned=setup.profileID(for:cameraID),assigned != profileID{return false}
            }
            if shot.movementPath != nil {
                let shared=setup.baseID.flatMap{id in bases.first{$0.id == id}}?.objects ?? []
                guard shared.count+setup.cameras.count+1<=200,
                      !(shared+setup.cameras).contains(where:{$0.id == shot.motionPathID}) else{return false}
            }
            if let cameraID=shot.cameraObjectID {
                guard setups.first(where:{$0.id == shot.setupID})?.cameras.contains(where:{$0.id == cameraID && $0.kind.supportsFilmCameraSettings}) == true else{return false}
            }
        }
        return groupCounts.values.allSatisfy{$0>=2}
    }
    public func validate()throws {guard valid else{throw PlanError.invalidArchive}}
    /// Includes the selected shot in document order, or returns no members when
    /// the shot is not explicitly grouped. Grouping never changes that order.
    public func simultaneousShots(for shotID:UUID)->[ShotmakerShot] {
        guard let shot=shots.first(where:{$0.id == shotID}),let groupID=shot.simultaneousGroupID else{return []}
        return shots.filter{$0.setupID == shot.setupID && $0.simultaneousGroupID == groupID}
    }
    /// Exactly the chosen shots form the group. Extending a fully selected
    /// existing group retains its ID; splitting or merging creates a new one.
    @discardableResult public mutating func groupShots(_ shotIDs:[UUID])throws->UUID {
        try validate();let selectedIDs=Set(shotIDs),selected=shots.filter{selectedIDs.contains($0.id)}
        guard shotIDs.count>=2,selectedIDs.count == shotIDs.count,selected.count == shotIDs.count,
              Set(selected.map(\.setupID)).count == 1 else{throw PlanError.conflict}
        let previousGroups=Set(selected.compactMap(\.simultaneousGroupID))
        let retained=previousGroups.count == 1 ? previousGroups.first.flatMap { groupID in
            shots.filter{$0.simultaneousGroupID == groupID}.allSatisfy{selectedIDs.contains($0.id)} ? groupID:nil
        }:nil
        let groupID=retained ?? UUID();var next=self
        for i in next.shots.indices where selectedIDs.contains(next.shots[i].id){next.shots[i].simultaneousGroupID=groupID}
        for old in previousGroups where old != groupID {next.clearSingletonSimultaneousGroup(old)}
        try next.validate();self=next;return groupID
    }
    public mutating func ungroupShot(_ id:UUID)throws {
        try validate();guard let i=shots.firstIndex(where:{$0.id == id}) else{throw PlanError.conflict}
        guard let groupID=shots[i].simultaneousGroupID else{return}
        var next=self;next.shots[i].simultaneousGroupID=nil;next.clearSingletonSimultaneousGroup(groupID)
        try next.validate();self=next
    }
    private mutating func clearSingletonSimultaneousGroup(_ id:UUID?) {
        guard let id else{return}
        let members=shots.indices.filter{shots[$0].simultaneousGroupID == id}
        if members.count == 1 {shots[members[0]].simultaneousGroupID=nil}
    }
    /// A profile edit changes the reusable package and displayed identity, never
    /// the optics/name snapshots of shots that have already been described.
    public mutating func putCameraProfile(_ profile:ShotmakerCameraProfile)throws {
        try validate();guard profile.valid else{throw PlanError.invalidArchive}
        var next=self,values=profiles
        if let i=values.firstIndex(where:{$0.id == profile.id}){values[i]=profile}else{values.append(profile)}
        next.cameraProfiles=values;try next.validate();self=next
    }
    public mutating func removeCameraProfile(_ id:UUID)throws {
        try validate();guard profiles.contains(where:{$0.id == id}) else{throw PlanError.conflict}
        var next=self;next.cameraProfiles=profiles.filter{$0.id != id}
        if next.cameraProfiles?.isEmpty == true{next.cameraProfiles=nil}
        for i in next.setups.indices {
            next.setups[i].cameraAssignments=next.setups[i].cameraAssignments.map{$0.filter{$0.cameraProfileID != id}}
            if next.setups[i].cameraAssignments?.isEmpty == true{next.setups[i].cameraAssignments=nil}
        }
        for i in next.shots.indices where next.shots[i].cameraProfileID == id {next.shots[i].cameraProfileID=nil}
        try next.validate();self=next
    }
    /// Reassigning an existing marker is explicit. Old shots keep their physical
    /// identity and snapshots; an incompatible position reference is detached.
    public mutating func assignCameraProfile(_ profileID:UUID?,to cameraObjectID:UUID,in setupID:UUID)throws {
        try validate()
        guard let si=setups.firstIndex(where:{$0.id == setupID}),
              let ci=setups[si].cameras.firstIndex(where:{$0.id == cameraObjectID && $0.kind.supportsFilmCameraSettings}),
              profileID == nil || cameraProfile(for:profileID) != nil else{throw PlanError.invalidArchive}
        var next=self,assignments=setups[si].cameraAssignments ?? []
        assignments.removeAll{$0.cameraObjectID == cameraObjectID}
        if let profile=cameraProfile(for:profileID) {
            assignments.append(.init(cameraObjectID:cameraObjectID,cameraProfileID:profile.id))
            next.setups[si].cameras[ci].label=profile.name
            if let settings=profile.defaultSettings {
                var equipment=next.setups[si].cameras[ci].filmEquipment ?? .init()
                equipment.camera=settings;next.setups[si].cameras[ci].filmEquipment=equipment
            }
            for i in next.shots.indices where next.shots[i].setupID == setupID && next.shots[i].cameraObjectID == cameraObjectID {
                if let existing=next.shots[i].cameraProfileID,existing != profile.id{next.shots[i].cameraObjectID=nil}
            }
        }
        next.setups[si].cameraAssignments=assignments.isEmpty ? nil:assignments
        try next.validate();self=next
    }
    public mutating func selectCameraProfile(_ profileID:UUID?,for shotID:UUID)throws {
        try validate();guard let i=shots.firstIndex(where:{$0.id == shotID}),profileID == nil || cameraProfile(for:profileID) != nil else{throw PlanError.invalidArchive}
        var next=self
        if let profile=cameraProfile(for:profileID) {
            if next.shots[i].cameraProfileID != profile.id {
                next.shots[i].cameraName=profile.name
                if let settings=profile.defaultSettings{next.shots[i].cameraSettings=settings}
            }
            next.shots[i].cameraProfileID=profile.id
            let setup=setups.first{$0.id == next.shots[i].setupID}
            if let current=next.shots[i].cameraObjectID,setup?.profileID(for:current) == profile.id {}
            else{next.shots[i].cameraObjectID=setup?.cameraAssignments?.first{$0.cameraProfileID == profile.id}?.cameraObjectID}
        }else{next.shots[i].cameraProfileID=nil}
        try next.validate();self=next
    }
    /// Presentation-only colors and badges stay outside the saved Floor Scanner
    /// object. Profile UUIDs, rather than names or array offsets, bind them.
    public func cameraColors(for setupID:UUID,shotID:UUID? = nil)->[UUID:UInt32] {
        guard let setup=setups.first(where:{$0.id == setupID}) else{return [:]}
        var result:[UUID:UInt32]=[:]
        for assignment in setup.cameraAssignments ?? [] {
            if let profile=cameraProfile(for:assignment.cameraProfileID){result[assignment.cameraObjectID]=profile.color.rgb}
        }
        if let shot=shots.first(where:{$0.id == shotID && $0.setupID == setupID}),shot.movementPath != nil,
           let profile=cameraProfile(for:shot.cameraProfileID ?? shot.cameraObjectID.flatMap{setup.profileID(for:$0)}) {
            result[shot.motionPathID]=profile.color.rgb
        }
        return result
    }
    public func cameraBadges(for setupID:UUID,shotID:UUID? = nil)->[UUID:String] {
        guard let setup=setups.first(where:{$0.id == setupID}) else{return [:]}
        var result:[UUID:String]=[:]
        for assignment in setup.cameraAssignments ?? [] {
            if let profile=cameraProfile(for:assignment.cameraProfileID){result[assignment.cameraObjectID]=profile.name}
        }
        if let shot=shots.first(where:{$0.id == shotID && $0.setupID == setupID}),shot.movementPath != nil {
            result[shot.motionPathID]=cameraProfile(for:shot.cameraProfileID ?? shot.cameraObjectID.flatMap{setup.profileID(for:$0)})?.name ?? shot.cameraName
        }
        return result
    }
    public func nextNumber()->String {
        let used=Set(shots.map(\.number));var n=1
        while used.contains(String(n)){n += 1}
        return String(n)
    }
    @discardableResult public mutating func addShot(setupID:UUID,following previousID:UUID? = nil)throws->UUID {
        try validate();guard setups.contains(where:{$0.id == setupID}) else{throw PlanError.invalidArchive}
        var shot=ShotmakerShot(number:nextNumber(),setupID:setupID)
        if let previousID,let previous=shots.first(where:{$0.id == previousID}) {
            shot.episode=previous.episode;shot.scene=previous.scene;shot.cameraName=previous.cameraName
            shot.size=previous.size;shot.movement=previous.movement;shot.cameraSettings=previous.cameraSettings
            shot.cameraProfileID=previous.cameraProfileID;shot.rig=previous.rig;shot.movementPreset=previous.movementPreset
            if previous.setupID == setupID {shot.cameraObjectID=previous.cameraObjectID}
        }
        else if let profile=profiles.first {
            shot.cameraProfileID=profile.id;shot.cameraName=profile.name;shot.cameraSettings=profile.defaultSettings
        }
        if shot.cameraObjectID == nil,let profileID=shot.cameraProfileID {
            shot.cameraObjectID=setups.first{$0.id == setupID}?.cameraAssignments?.first{$0.cameraProfileID == profileID}?.cameraObjectID
        }
        var updated=self;updated.shots.append(shot);try updated.validate();self=updated;return shot.id
    }
    public mutating func replaceShot(_ shot:ShotmakerShot)throws {
        try validate();guard let i=shots.firstIndex(where:{$0.id == shot.id}) else{throw PlanError.conflict}
        var updated=self,value=shot
        // Moving one shot never links two independent setup geometries.
        if value.setupID != shots[i].setupID {value.simultaneousGroupID=nil}
        updated.shots[i]=value;updated.clearSingletonSimultaneousGroup(shots[i].simultaneousGroupID)
        try updated.validate();self=updated
    }
    @discardableResult public mutating func duplicateShot(_ id:UUID)throws->UUID {
        try validate();guard let index=shots.firstIndex(where:{$0.id == id}) else{throw PlanError.conflict}
        var updated=self,copy=shots[index];copy.id=UUID();copy.number=nextNumber();copy.simultaneousGroupID=nil
        updated.shots.insert(copy,at:index+1);try updated.validate();self=updated;return copy.id
    }
    public mutating func removeShot(_ id:UUID)throws {
        try validate();guard shots.contains(where:{$0.id == id}) else{throw PlanError.conflict}
        let groupID=shots.first{$0.id == id}?.simultaneousGroupID
        var updated=self;updated.shots.removeAll{$0.id == id};updated.clearSingletonSimultaneousGroup(groupID)
        try updated.validate();self=updated
    }
    public mutating func moveShot(_ id:UUID,by offset:Int)throws {
        try validate();guard [-1,1].contains(offset),let i=shots.firstIndex(where:{$0.id == id}),shots.indices.contains(i+offset) else{throw PlanError.conflict}
        shots.swapAt(i,i+offset)
    }
    @discardableResult public mutating func importFloorPlan(_ record:SavedFloorPlan,setupTitle:String)throws->UUID {
        try validate();guard record.ownerID == ownerID else{throw PlanError.invalidArchive}
        var updated=self
        if let i=updated.bases.firstIndex(where:{$0.id == record.id}) {try updated.bases[i].refresh(from:record)}
        else{updated.bases.append(try .init(snapshot:record))}
        // Import is explicit. Original technical objects are copied once into
        // this independent setup, while all original archive bytes stay intact.
        let setup=ShotmakerSetup(title:setupTitle,baseID:record.id,cameras:record.objects.filter{ShotmakerRules.cameraKind($0.kind)})
        updated.setups.append(setup);try updated.validate();self=updated;return setup.id
    }
    public mutating func useFloorPlan(_ record:SavedFloorPlan,for setupID:UUID)throws {
        try validate();guard record.ownerID == ownerID,let setupIndex=setups.firstIndex(where:{$0.id == setupID}) else{throw PlanError.invalidArchive}
        var updated=self
        if let i=updated.bases.firstIndex(where:{$0.id == record.id}){try updated.bases[i].refresh(from:record)}else{updated.bases.append(try .init(snapshot:record))}
        updated.setups[setupIndex].baseID=record.id
        let used=Set(updated.setups.compactMap(\.baseID));updated.bases.removeAll{!used.contains($0.id)}
        try updated.validate();self=updated
    }
    @discardableResult public mutating func duplicateSetup(_ id:UUID,named title:String,includingShots:Bool)throws->UUID {
        try validate();guard let original=setups.first(where:{$0.id == id}) else{throw PlanError.conflict}
        var updated=self,copy=original;copy.id=UUID();copy.title=title
        var mapping:[UUID:UUID]=[:]
        copy.cameras=original.cameras.map{object in var result=object;result.id=UUID();result.sourceID=nil;mapping[object.id]=result.id;return result}
        copy.cameraAssignments=original.cameraAssignments.map{$0.compactMap { assignment in
            mapping[assignment.cameraObjectID].map{ShotmakerCameraAssignment(cameraObjectID:$0,cameraProfileID:assignment.cameraProfileID)}
        }}
        updated.setups.append(copy)
        if includingShots {
            var groupMapping:[UUID:UUID]=[:]
            for shot in shots where shot.setupID == id {
                var value=shot;value.id=UUID();value.number=updated.nextNumber();value.setupID=copy.id
                if let groupID=shot.simultaneousGroupID {
                    if groupMapping[groupID] == nil {groupMapping[groupID]=UUID()}
                    value.simultaneousGroupID=groupMapping[groupID]
                }
                value.cameraObjectID=shot.cameraObjectID.flatMap{mapping[$0]};updated.shots.append(value)
            }
        }
        try updated.validate();self=updated;return copy.id
    }
    public mutating func replaceSetup(_ setup:ShotmakerSetup)throws {
        try validate();guard let i=setups.firstIndex(where:{$0.id == setup.id}) else{throw PlanError.conflict}
        var updated=self,clean=setup
        let ids=Set(setup.cameras.filter{$0.kind.supportsFilmCameraSettings}.map(\.id))
        clean.cameraAssignments=clean.cameraAssignments.map{$0.filter{ids.contains($0.cameraObjectID)}}
        updated.setups[i]=clean
        for j in updated.shots.indices where updated.shots[j].setupID == setup.id {
            if let camera=updated.shots[j].cameraObjectID,!ids.contains(camera){updated.shots[j].cameraObjectID=nil}
        }
        try updated.validate();self=updated
    }
    public mutating func removeSetup(_ id:UUID,includingShots:Bool = false)throws {
        try validate();guard setups.count>1,setups.contains(where:{$0.id == id}),includingShots || !shots.contains(where:{$0.setupID == id}) else{throw PlanError.conflict}
        var updated=self
        if includingShots{updated.shots.removeAll{$0.setupID == id}}
        updated.setups.removeAll{$0.id == id}
        let used=Set(updated.setups.compactMap(\.baseID));updated.bases.removeAll{!used.contains($0.id)}
        try updated.validate();self=updated
    }
    /// One shared base updates every referencing setup, without touching camera
    /// coordinates, shot order, numbers, lenses, descriptions or notes.
    public mutating func refreshFloorPlan(_ current:SavedFloorPlan)throws {
        try validate();guard let i=bases.firstIndex(where:{$0.id == current.id}) else{throw PlanError.conflict}
        var updated=self;try updated.bases[i].refresh(from:current);try updated.validate();self=updated
    }
    public func renderedPlan(for setupID:UUID,shotID:UUID? = nil)throws->SavedFloorPlan {
        try validate();guard let setup=setups.first(where:{$0.id == setupID}) else{throw PlanError.invalidArchive}
        let base=setup.baseID.flatMap{id in bases.first{$0.id == id}}
        let snapshot=base?.snapshot
        var state=snapshot?.editorState ?? .init();state.shots=[];state.shotLists=[]
        let shot=shotID.flatMap{id in shots.first{$0.id == id && $0.setupID == setupID}}
        guard shotID == nil || shot != nil else{throw PlanError.invalidArchive}
        var cameras=setup.cameras
        if let shot,let cameraID=shot.cameraObjectID {
            for i in cameras.indices {
                if cameras[i].id == cameraID {
                    if let settings=shot.cameraSettings {var equipment=cameras[i].filmEquipment ?? .init();equipment.camera=settings;cameras[i].filmEquipment=equipment}
                }else{cameras[i].isHidden=true}
            }
        }
        var objects=(base?.objects ?? [])+cameras
        if let path=try shot?.motionPathObject(){objects.append(path)}
        return try SavedFloorPlan(id:setup.id,createdAt:snapshot?.createdAt ?? createdAt,name:setup.title,localProject:"",plan:snapshot?.plan ?? FloorPlan(source:.manual,segments:[]),
                                  ownerID:ownerID,documentDetails:snapshot?.documentDetails ?? .init(),objects:objects,
                                  rotationDegrees:snapshot?.rotationDegrees ?? 0,editorState:state)
    }
    /// No generated new source geometry or archive IDs; a separate independent
    /// workspace can intentionally start from all current data.
    public func duplicated(named name:String)throws->Self {
        try validate();var copy=Self(ownerID:ownerID,projectID:projectID,title:name,setupTitle:setups[0].title)
        copy.bases=bases;copy.setups=setups;copy.shots=shots;copy.cameraProfiles=cameraProfiles;copy.teamDestination=teamDestination;try copy.validate();return copy
    }
}

public struct ShotmakerLibrary:Codable,Equatable,Sendable {
    public let version:Int
    public let requiredFeatures:[String]
    public let ownerID:String
    public let projectID:UUID
    public var revision:Int
    public var documents:[ShotmakerDocument]
    public var deletedIDs:[UUID]
    public init(ownerID:String,projectID:UUID) {
        version=1;requiredFeatures=["shotmaker-v1"];self.ownerID=ownerID;self.projectID=projectID;revision=0;documents=[];deletedIDs=[]
    }
    public var valid:Bool {
        version == 1 && requiredFeatures == ["shotmaker-v1"] && revision>=0 && revision<Int.max && documents.count<=1000 && deletedIDs.count<=10000
            && Set(documents.map(\.id)).count == documents.count && Set(deletedIDs).count == deletedIDs.count
            && Set(documents.map(\.id)).isDisjoint(with:Set(deletedIDs))
            && (try? WorkplaceAccount(accountID:ownerID,locations:[],limited:false).validate()) != nil
            && documents.allSatisfy{$0.valid && $0.ownerID == ownerID && $0.projectID == projectID}
    }
    public mutating func put(_ document:ShotmakerDocument)throws {
        guard valid,document.valid,document.ownerID == ownerID,document.projectID == projectID,!deletedIDs.contains(document.id) else{throw PlanError.invalidArchive}
        var next=self
        if let i=next.documents.firstIndex(where:{$0.id == document.id}){next.documents[i]=document}else{next.documents.append(document)}
        guard next.valid else{throw PlanError.invalidArchive};self=next
    }
    public mutating func remove(_ id:UUID)throws {
        guard valid,documents.contains(where:{$0.id == id}) else{throw PlanError.conflict}
        var next=self;next.documents.removeAll{$0.id == id};next.deletedIDs.append(id)
        guard next.valid else{throw PlanError.invalidArchive};self=next
    }
}

// Logical multicamera editing is a projection over the existing v1 records.
// No read path normalizes old numbers, descriptions, identities or geometry.
public extension ShotmakerShot {
    /// Transient drawing identity, reversible and stable for this camera view.
    var cameraViewObjectID:UUID {
        let b=id.uuid
        return UUID(uuid:(b.0 ^ 0x43,b.1 ^ 0x41,b.2 ^ 0x4d,b.3 ^ 0x56,b.4 ^ 0x49,b.5 ^ 0x45,b.6 ^ 0x57,b.7 ^ 0x53,b.8 ^ 0x91,b.9 ^ 0xa2,b.10 ^ 0xb3,b.11 ^ 0xc4,b.12 ^ 0xd5,b.13 ^ 0xe6,b.14 ^ 0xf7,b.15 ^ 0x18))
    }
}

public extension ShotmakerDocument {
    /// First occurrence represents an explicit group; ungrouped records remain
    /// independent. The archived individual numbers and IDs are not rewritten.
    var logicalShots:[ShotmakerShot] {
        var seen=Set<UUID>();return shots.filter { shot in
            guard let group=shot.simultaneousGroupID else{return true}
            return seen.insert(group).inserted
        }
    }
    func cameraViews(for shotID:UUID)->[ShotmakerShot] {
        guard let shot=shots.first(where:{$0.id==shotID}) else{return []}
        guard let group=shot.simultaneousGroupID else{return [shot]}
        return shots.filter{$0.simultaneousGroupID==group && $0.setupID==shot.setupID}
    }
    func logicalShotRepresentative(for shotID:UUID)->ShotmakerShot? {cameraViews(for:shotID).first}
    /// Drawing IDs identify individual views even in a legacy group that used
    /// one stored marker twice. Unplaced views have no invented canvas position.
    func logicalShotCameraMapping(for shotID:UUID)->[UUID:UUID] {
        var result:[UUID:UUID]=[:]
        for view in cameraViews(for:shotID) where view.cameraObjectID != nil {
            guard result[view.cameraViewObjectID]==nil else{return [:]};result[view.cameraViewObjectID]=view.id
        };return result
    }
    func logicalShotCameraColors(for shotID:UUID)->[UUID:UInt32] {
        var result:[UUID:UInt32]=[:]
        for view in cameraViews(for:shotID) {
            guard let profile=cameraProfile(for:logicalProfileID(view)) else{continue}
            if view.cameraObjectID != nil{result[view.cameraViewObjectID]=profile.color.rgb}
            if view.movementPath != nil{result[view.motionPathID]=profile.color.rgb}
        };return result
    }
    func logicalShotCameraBadges(for shotID:UUID)->[UUID:String] {
        var result:[UUID:String]=[:]
        for view in cameraViews(for:shotID) {
            let name=cameraProfile(for:logicalProfileID(view))?.name ?? view.cameraName
            if view.cameraObjectID != nil{result[view.cameraViewObjectID]=name}
            if view.movementPath != nil{result[view.motionPathID]=name}
        };return result
    }
    /// Same shared architecture, all explicitly linked camera views and each
    /// view's own lens/path. The returned drawing never mutates the document.
    func renderedLogicalShot(for shotID:UUID)throws->SavedFloorPlan {
        try validate();let views=cameraViews(for:shotID)
        guard let first=views.first,let setup=setups.first(where:{$0.id==first.setupID}) else{throw PlanError.conflict}
        let base=setup.baseID.flatMap{id in bases.first{$0.id==id}},snapshot=base?.snapshot
        var objects=base?.objects ?? [],state=snapshot?.editorState ?? .init();state.shots=[];state.shotLists=[]
        for view in views {
            if let cameraID=view.cameraObjectID {
                guard var camera=setup.cameras.first(where:{$0.id==cameraID}) else{throw PlanError.conflict}
                camera.id=view.cameraViewObjectID;camera.sourceID=nil;camera.isHidden=false
                if let settings=view.cameraSettings {var equipment=camera.filmEquipment ?? .init();equipment.camera=settings;camera.filmEquipment=equipment}
                objects.append(camera)
            }
            if let path=try view.motionPathObject(){objects.append(path)}
        }
        guard Set(objects.map(\.id)).count==objects.count else{throw PlanError.conflict}
        return try SavedFloorPlan(id:setup.id,createdAt:snapshot?.createdAt ?? createdAt,name:setup.title,localProject:"",plan:snapshot?.plan ?? FloorPlan(source:.manual,segments:[]),ownerID:ownerID,documentDetails:snapshot?.documentDetails ?? .init(),objects:objects,rotationDegrees:snapshot?.rotationDegrees ?? 0,editorState:state)
    }
    /// Place/update exactly one camera view. A fresh object is accepted only for
    /// an unplaced view; an existing view accepts its own stored/drawing ID.
    /// Shared setup/marker geometry is copied before changing it.
    mutating func replaceCameraObject(for shotID:UUID,object:PlanObject)throws {
        try validate();guard let original=shots.first(where:{$0.id==shotID}),object.valid,object.kind.supportsFilmCameraSettings,ShotmakerRules.cameraKind(object.kind) else{throw PlanError.conflict}
        if let stored=original.cameraObjectID {
            guard object.id==stored || object.id==original.cameraViewObjectID else{throw PlanError.conflict}
        }else {
            let occupied=setups.flatMap(\.cameras).map(\.id)+bases.flatMap{$0.snapshot.objects.map(\.id)}
                + shots.filter{$0.id != shotID}.map(\.cameraViewObjectID) + shots.map(\.motionPathID)
            guard object.id==original.cameraViewObjectID || !occupied.contains(object.id) else{throw PlanError.conflict}
        }
        var next=self;try next.makeLogicalSetupPrivate(for:shotID)
        guard let i=next.shots.firstIndex(where:{$0.id==shotID}),let si=next.setups.firstIndex(where:{$0.id==next.shots[i].setupID}) else{throw PlanError.conflict}
        let current=next.shots[i],stored=current.cameraObjectID
        let shared=stored.map{id in next.shots.contains{$0.id != shotID && $0.setupID==current.setupID && $0.cameraObjectID==id}} ?? false
        var value=object;value.id=(stored != nil && !shared) ? stored!:UUID();value.sourceID=nil
        if let existing=next.setups[si].cameras.firstIndex(where:{$0.id==value.id}) {next.setups[si].cameras[existing]=value}
        else{next.setups[si].cameras.append(value)}
        let profileID=next.logicalProfileID(current)
        var assignments=next.setups[si].cameraAssignments ?? [];assignments.removeAll{$0.cameraObjectID==value.id}
        if let profileID {assignments.append(.init(cameraObjectID:value.id,cameraProfileID:profileID))}
        next.setups[si].cameraAssignments=assignments.isEmpty ? nil:assignments
        next.shots[i].cameraObjectID=value.id;next.shots[i].cameraSettings=value.filmEquipment?.camera
        try next.validate();self=next
    }
    /// New logical shot. A next/duplicate gets a private copy of the entire
    /// camera setup, while baseID still links to the once-chosen shared room.
    @discardableResult mutating func addLogicalShot(setupID:UUID,following previousID:UUID?=nil)throws->UUID {
        try validate();guard let setup=setups.first(where:{$0.id==setupID}) else{throw PlanError.conflict}
        if let previousID {
            guard let previous=shots.first(where:{$0.id==previousID}),let previousSetup=setups.first(where:{$0.id==previous.setupID}),previous.setupID==setupID || (setup.baseID != nil && setup.baseID==previousSetup.baseID) else{throw PlanError.conflict}
            var next=self;let id=try next.duplicateLogicalShot(previousID)
            guard let previousCommon=logicalShotRepresentative(for:previousID),let copied=next.logicalShotRepresentative(for:id) else{throw PlanError.conflict}
            try next.updateSharedFields(for:id,number:copied.number,episode:previousCommon.episode,scene:previousCommon.scene,description:"")
            try next.validate();self=next;return id
        }
        var next=self;var target=setupID
        if shots.contains(where:{$0.setupID==setupID}){target=try next.duplicateSetup(setupID,named:setup.title,includingShots:false)}
        let id=try next.addShot(setupID:target)
        if let i=next.shots.firstIndex(where:{$0.id==id}),next.shots[i].cameraSettings==nil {next.shots[i].cameraSettings = .init(focalLengthMM:35)}
        try next.validate();self=next;return id
    }
    @discardableResult mutating func addCameraView(to shotID:UUID,profileID:UUID)throws->UUID {
        try validate();guard let first=logicalShotRepresentative(for:shotID),let profile=cameraProfile(for:profileID),!cameraViews(for:shotID).contains(where:{logicalProfileID($0)==profileID}) else{throw PlanError.conflict}
        var next=self;try next.makeLogicalSetupPrivate(for:shotID)
        let members=next.cameraViews(for:shotID);guard let anchor=members.first,let setup=next.setups.first(where:{$0.id==anchor.setupID}),let insertion=next.shots.lastIndex(where:{members.map(\.id).contains($0.id)}) else{throw PlanError.conflict}
        var view=ShotmakerShot(number:next.cameraViewNumber(primary:first.number,name:profile.name,episode:first.episode,scene:first.scene),setupID:anchor.setupID)
        view.episode=first.episode;view.scene=first.scene;view.description=first.description;view.cameraName=profile.name;view.cameraProfileID=profileID
        view.cameraObjectID=setup.cameraAssignments?.first{$0.cameraProfileID==profileID}?.cameraObjectID
        view.cameraSettings=profile.defaultSettings ?? .init(focalLengthMM:35)
        let group=anchor.simultaneousGroupID ?? UUID();view.simultaneousGroupID=group
        let ids=Set(members.map(\.id));for i in next.shots.indices where ids.contains(next.shots[i].id){next.shots[i].simultaneousGroupID=group}
        next.shots.insert(view,at:insertion+1);try next.validate();self=next;return view.id
    }
    /// Choose a different room for this logical shot only. Updating an already
    /// linked room revision is a separate explicit refreshFloorPlan operation.
    mutating func useFloorPlan(_ current:SavedFloorPlan,forLogicalShot shotID:UUID)throws {
        try validate();try current.validate()
        guard let shot=shots.first(where:{$0.id==shotID}),let setup=setups.first(where:{$0.id==shot.setupID}),current.ownerID==ownerID else{throw PlanError.conflict}
        if let existing=bases.first(where:{$0.id==current.id}) {
            guard existing.snapshot==current else{throw PlanError.conflict}
            if setup.baseID==current.id{return}
        }
        var next=self;try next.makeLogicalSetupPrivate(for:shotID)
        guard let privateShot=next.shots.first(where:{$0.id==shotID}) else{throw PlanError.conflict}
        try next.useFloorPlan(current,for:privateShot.setupID);try next.validate();self=next
    }
    /// Explicitly remove only this camera view, never the final view. Geometry
    /// remains in the setup, and unrelated/historical shots are untouched.
    @discardableResult mutating func removeCameraView(_ shotID:UUID)throws->UUID {
        try validate();let members=cameraViews(for:shotID)
        guard members.count>1,let first=members.first,let survivor=members.first(where:{$0.id != shotID}) else{throw PlanError.conflict}
        var next=self;try next.removeShot(shotID)
        if first.id==shotID,let i=next.shots.firstIndex(where:{$0.id==survivor.id}),!next.shots.contains(where:{$0.id != survivor.id && $0.episode==survivor.episode && $0.scene==survivor.scene && $0.number==first.number}) {next.shots[i].number=first.number}
        try next.validate();self=next;return survivor.id
    }
    /// Only explicit common-field edits synchronize the selected group. Old
    /// differing legacy values stay byte-for-byte intact when merely opened.
    mutating func updateSharedFields(for shotID:UUID,number:String,episode:String,scene:String,description:String)throws {
        try validate();let members=cameraViews(for:shotID);guard let primary=members.first else{throw PlanError.conflict}
        let ids=Set(members.map(\.id));guard !shots.contains(where:{!ids.contains($0.id) && $0.number==number && $0.episode==episode && $0.scene==scene}) else{throw PlanError.conflict}
        var next=self
        for i in next.shots.indices where ids.contains(next.shots[i].id) {next.shots[i].episode=episode;next.shots[i].scene=scene;next.shots[i].description=description;if next.shots[i].id==primary.id{next.shots[i].number=number}}
        for member in members.dropFirst() {
            guard let i=next.shots.firstIndex(where:{$0.id==member.id}) else{throw PlanError.conflict}
            let name=next.cameraProfile(for:next.logicalProfileID(member))?.name ?? member.cameraName
            next.shots[i].number=next.cameraViewNumber(primary:number,name:name.isEmpty ? "Camera":name,episode:episode,scene:scene,excluding:member.id)
        }
        try next.validate();self=next
    }
    @discardableResult mutating func duplicateLogicalShot(_ shotID:UUID)throws->UUID {
        try validate();let members=cameraViews(for:shotID)
        guard let first=members.first,let setup=setups.first(where:{$0.id==first.setupID}),let insertion=shots.lastIndex(where:{members.map(\.id).contains($0.id)}) else{throw PlanError.conflict}
        var next=self;let setupID=try next.duplicateSetup(setup.id,named:setup.title,includingShots:false)
        guard let copySetup=next.setups.first(where:{$0.id==setupID}) else{throw PlanError.conflict}
        let mapping=Dictionary(uniqueKeysWithValues:zip(setup.cameras,copySetup.cameras).map{($0.0.id,$0.1.id)})
        let number=next.nextNumber(),group=members.count>1 ? UUID():nil;var copies:[ShotmakerShot]=[]
        for (index,member) in members.enumerated() {
            var copy=member;copy.id=UUID();copy.setupID=setupID;copy.cameraObjectID=member.cameraObjectID.flatMap{mapping[$0]};copy.simultaneousGroupID=group
            if index==0{copy.number=number}else{let name=cameraProfile(for:logicalProfileID(member))?.name ?? member.cameraName;copy.number=next.cameraViewNumber(primary:number,name:name.isEmpty ? String(index+1):name,episode:copy.episode,scene:copy.scene)}
            next.shots.append(copy);copies.append(copy)
        }
        let copiedIDs=Set(copies.map(\.id));next.shots.removeAll{copiedIDs.contains($0.id)};next.shots.insert(contentsOf:copies,at:insertion+1)
        try next.validate();self=next;return copies[0].id
    }
    mutating func moveLogicalShot(_ shotID:UUID,by offset:Int)throws {
        try validate();guard [-1,1].contains(offset),let representative=logicalShotRepresentative(for:shotID),let index=logicalShots.firstIndex(where:{$0.id==representative.id}),logicalShots.indices.contains(index+offset) else{throw PlanError.conflict}
        let adjacent=Set(cameraViews(for:logicalShots[index+offset].id).map(\.id)),moving=cameraViews(for:shotID),ids=Set(moving.map(\.id));var next=self
        next.shots.removeAll{ids.contains($0.id)}
        let insertion=offset<0 ? next.shots.firstIndex(where:{adjacent.contains($0.id)}):next.shots.lastIndex(where:{adjacent.contains($0.id)}).map{$0+1}
        guard let insertion else{throw PlanError.conflict};next.shots.insert(contentsOf:moving,at:insertion);try next.validate();self=next
    }
    mutating func removeLogicalShot(_ shotID:UUID)throws {
        try validate();let ids=Set(cameraViews(for:shotID).map(\.id));guard !ids.isEmpty else{throw PlanError.conflict}
        var next=self;next.shots.removeAll{ids.contains($0.id)};try next.validate();self=next
    }
    private func logicalProfileID(_ shot:ShotmakerShot)->UUID? {
        shot.cameraProfileID ?? shot.cameraObjectID.flatMap{id in setups.first{$0.id==shot.setupID}?.profileID(for:id)}
    }
    /// Internal view numbers preserve the v1 uniqueness rule without consuming
    /// the next logical shot's integer. They are not new shared archive fields.
    private func cameraViewNumber(primary:String,name:String,episode:String,scene:String,excluding:UUID?=nil)->String {
        let used=Set(shots.filter{$0.id != excluding && $0.episode==episode && $0.scene==scene}.map(\.number));let label=String(name.trimmingCharacters(in:.whitespacesAndNewlines).prefix(24))
        var n=1
        while true {
            let suffix=" "+(label.isEmpty ? "Camera":label)+(n==1 ? "":" "+String(n));let candidate=String(primary.prefix(max(1,40-suffix.count)))+suffix
            if !used.contains(candidate){return candidate};n+=1
        }
    }
    /// A private setup is a camera arrangement over the same shared room. Move
    /// the whole current group together, preserving its IDs and optics snapshots.
    private mutating func makeLogicalSetupPrivate(for shotID:UUID)throws {
        let members=cameraViews(for:shotID);guard let first=members.first,let setup=setups.first(where:{$0.id==first.setupID}) else{throw PlanError.conflict}
        let ids=Set(members.map(\.id));guard shots.contains(where:{$0.setupID==setup.id && !ids.contains($0.id)}) else{return}
        let setupID=try duplicateSetup(setup.id,named:setup.title,includingShots:false)
        guard let copy=setups.first(where:{$0.id==setupID}) else{throw PlanError.conflict}
        let mapping=Dictionary(uniqueKeysWithValues:zip(setup.cameras,copy.cameras).map{($0.0.id,$0.1.id)})
        for i in shots.indices where ids.contains(shots[i].id){shots[i].setupID=setupID;shots[i].cameraObjectID=shots[i].cameraObjectID.flatMap{mapping[$0]}}
    }
}

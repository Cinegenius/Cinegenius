import Foundation

public enum PlanError: Error, Equatable { case invalidGeometry, invalidName, invalidArchive, conflict }
public enum CapturedSourceEncoding {
    public static func encode<T: Encodable>(_ source: T) throws -> Data {
        let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
        return try encoder.encode(source)
    }
}
public struct PlanPoint: Codable, Equatable, Sendable {
    public var x: Double
    public var z: Double
    public init(_ x: Double, _ z: Double) { self.x = x; self.z = z }
    public func rotated(_ angle: Double) -> PlanPoint {
        let c: Double = cos(angle), s: Double = sin(angle)
        let px: Double = x*c - z*s
        let pz: Double = x*s + z*c
        return PlanPoint(px,pz)
    }
    public var valid: Bool { x.isFinite && z.isFinite && abs(x) <= 10_000 && abs(z) <= 10_000 }
}
public struct PlanSegment: Codable, Equatable, Identifiable, Sendable {
    public enum Kind: String, Codable, Sendable { case wall, door, window, opening }
    public let id: UUID
    public let kind: Kind
    public let start: PlanPoint
    public let end: PlanPoint
    public init(id: UUID = UUID(), kind: Kind, start: PlanPoint, end: PlanPoint) { self.id = id; self.kind = kind; self.start = start; self.end = end }
    public var length: Double { hypot(end.x - start.x, end.z - start.z) }
    // RoomPlan surfaces extend along their transformed local X axis, not world X.
    public static func projected(id: UUID = UUID(), kind: Kind, center: PlanPoint, axis: PlanPoint, width: Double) throws -> PlanSegment {
        guard center.valid, axis.valid, width.isFinite, width > 0, width <= 1000 else { throw PlanError.invalidGeometry }
        let s = PlanSegment(id: id, kind: kind, start: PlanPoint(center.x - axis.x * width / 2, center.z - axis.z * width / 2), end: PlanPoint(center.x + axis.x * width / 2, center.z + axis.z * width / 2))
        guard s.valid else { throw PlanError.invalidGeometry }; return s
    }
    public var valid: Bool { start.valid && end.valid && length.isFinite && length >= 0.01 && length <= 1000 }
}
public struct FloorPlan: Codable, Equatable, Sendable {
    public enum Source: String, Codable, Sendable { case sensor, example, manual }
    public let source: Source
    public let segments: [PlanSegment]
    public init(source: Source, segments: [PlanSegment]) throws { self.source = source; self.segments = segments; try validate() }
    public var walls: [PlanSegment] { segments.filter { $0.kind == .wall } }
    public func validate() throws {
        // A new hand-drawn/imported plan starts without invented source walls.
        // Sensor and example geometry retain their existing wall requirement.
        guard (!walls.isEmpty || (source == .manual && segments.isEmpty)), segments.count <= 10_000, segments.allSatisfy(\.valid), Set(segments.map(\.id)).count == segments.count else { throw PlanError.invalidGeometry }
    }
    // Bounds are drawing bounds only. No area or closed-room claim is inferred.
    public func drawingPoints(rotation: Double = 0) -> [PlanPoint] {
        let points: [PlanPoint] = segments.flatMap { [$0.start, $0.end] }
        return points.map { $0.rotated(rotation) }
    }
    /// Adds editable copies of source openings, preserving all existing edits and visibility.
    /// Source surfaces outside the supported object size remain unconverted segments.
    public func editableObjects(merging objects: [PlanObject]) -> [PlanObject] {
        var result = objects
        var ids = Set(objects.map(\.id)), sourceIDs = Set(objects.compactMap(\.sourceID))
        for segment in segments {
            guard result.count < 200 else { break }
            let kind: PlanObjectKind
            switch segment.kind {
            case .door: kind = .door
            case .window: kind = .window
            case .opening: kind = .opening
            case .wall: continue
            }
            guard !ids.contains(segment.id), !sourceIDs.contains(segment.id),
                  segment.valid, (0.05...100).contains(segment.length) else { continue }
            var object = PlanObject(id: segment.id, kind: kind,
                                    center: PlanPoint((segment.start.x + segment.end.x) / 2,
                                                      (segment.start.z + segment.end.z) / 2))
            object.sourceID = segment.id
            object.width = segment.length
            if segment.kind == .door { object.depth = segment.length }
            if source == .sensor, kind.supportsOpening { object.openingStyle = .unspecified }
            object.rotation = atan2(segment.end.z - segment.start.z, segment.end.x - segment.start.x) * 180 / .pi
            guard object.valid else { continue }
            result.append(object); ids.insert(object.id); sourceIDs.insert(segment.id)
        }
        return result
    }
    /// Represented source surfaces stay suppressed even when their editable copy is hidden.
    /// Walls always remain visible; the original source segments are never modified.
    public func visibleSegments(objects: [PlanObject]) -> [PlanSegment] {
        let represented = Set(objects.compactMap(\.sourceID))
        return segments.filter { $0.kind == .wall || !represented.contains($0.id) }
    }
    public static var example: FloorPlan {
        let points = [PlanPoint(0,0), PlanPoint(4.5,0), PlanPoint(4.5,3.2), PlanPoint(2.7,4.4), PlanPoint(0,4.4)]
        var lines = points.indices.map { PlanSegment(kind: .wall, start: points[$0], end: points[($0 + 1) % points.count]) }
        lines += [PlanSegment(kind: .door, start: PlanPoint(0.5,0), end: PlanPoint(1.4,0)), PlanSegment(kind: .window, start: PlanPoint(4.5,0.7), end: PlanPoint(4.5,2.1)), PlanSegment(kind: .opening, start: PlanPoint(0,1), end: PlanPoint(0,2.1))]
        return try! FloorPlan(source: .example, segments: lines)
    }
}
public struct PlanDocumentDetails: Codable, Equatable, Sendable {
    public var locationName = ""
    public var author = ""
    public var eventDate = ""
    public var eventTime = ""
    public var notes = ""
    public init() {}

    public var valid: Bool {
        locationName.count <= 160 && author.count <= 100 && notes.count <= 2000
        && Self.validDate(eventDate) && Self.validTime(eventTime)
    }

    private static func validDate(_ value: String) -> Bool {
        if value.isEmpty { return true }
        guard value.count == 10,
              value.range(of: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", options: .regularExpression) != nil else { return false }
        let parts = value.split(separator: "-")
        guard parts.count == 3, let year = Int(parts[0]), let month = Int(parts[1]), let day = Int(parts[2]),
              (1...9999).contains(year), (1...12).contains(month) else { return false }
        let leap = year.isMultiple(of: 4) && (!year.isMultiple(of: 100) || year.isMultiple(of: 400))
        let monthLengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
        return (1...monthLengths[month - 1]).contains(day)
    }

    private static func validTime(_ value: String) -> Bool {
        value.isEmpty || (value.count == 5 && value.range(of: "^([01][0-9]|2[0-3]):[0-5][0-9]$", options: .regularExpression) != nil)
    }
}

public struct SavedFloorPlan: Codable, Equatable, Identifiable, Sendable {
    public let schemaVersion: Int
    public let requiredFeatures: [String]?
    public let id: UUID
    public let createdAt: Date
    public let name: String
    public let localProject: String
    public let plan: FloorPlan
    public let capturedRoomData: Data?
    public let ownerID: String?
    public let locationID: UUID?
    public let locationType: PlanLocationType
    public let documentDetails: PlanDocumentDetails
    public let revision: Int
    public let objects: [PlanObject]
    /// Presentation metadata only; never rotates the measured/source coordinates.
    public let rotationDegrees: Double
    public let editorState: PlanEditorState
    public init(id: UUID = UUID(), createdAt: Date = Date(), name: String, localProject: String, plan: FloorPlan, capturedRoomData: Data? = nil, ownerID: String? = nil, locationID: UUID? = nil, locationType: PlanLocationType = .unspecified, documentDetails: PlanDocumentDetails = PlanDocumentDetails(), revision: Int = 0, objects: [PlanObject] = [], rotationDegrees: Double = 0, editorState: PlanEditorState = PlanEditorState()) throws {
        let features=Self.featureList(objects:objects,editorState:editorState)
        schemaVersion=editorState.sketchGroup != nil ? 6:(features.isEmpty ? 4:5);requiredFeatures=features.isEmpty ? nil:features
        self.id = id; self.createdAt = createdAt
        self.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        self.localProject = localProject.trimmingCharacters(in: .whitespacesAndNewlines)
        self.plan = plan; self.capturedRoomData = capturedRoomData
        self.ownerID = ownerID; self.locationID = locationID; self.locationType = locationType
        self.documentDetails = documentDetails
        self.revision = revision; self.objects = objects; self.rotationDegrees = rotationDegrees; self.editorState = editorState
        try validate()
    }
    private enum CodingKeys: String, CodingKey, CaseIterable { case requiredFeatures, schemaVersion, id, createdAt, name, localProject, plan, capturedRoomData, ownerID, locationID, locationType, documentDetails, revision, objects, rotationDegrees, editorState }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        schemaVersion = try c.decode(Int.self, forKey: .schemaVersion)
        guard [1,2,3,4,5,6].contains(schemaVersion) else{throw PlanError.invalidArchive}
        let declared=try c.decodeIfPresent([String].self,forKey:.requiredFeatures)
        requiredFeatures=schemaVersion<5 && (declared?.isEmpty ?? true) ? nil:declared
        if schemaVersion >= 5 {
            let keys=try decoder.container(keyedBy:FeatureKey.self).allKeys.map(\.stringValue)
            guard Set(keys).isSubset(of:Set(CodingKeys.allCases.map(\.rawValue))) else{throw PlanError.invalidArchive}
        }
        id = try c.decode(UUID.self, forKey: .id); createdAt = try c.decode(Date.self, forKey: .createdAt)
        name = try c.decode(String.self, forKey: .name); localProject = try c.decode(String.self, forKey: .localProject)
        plan = try c.decode(FloorPlan.self, forKey: .plan); capturedRoomData = try c.decodeIfPresent(Data.self, forKey: .capturedRoomData)
        ownerID = try c.decodeIfPresent(String.self, forKey: .ownerID); locationID = try c.decodeIfPresent(UUID.self, forKey: .locationID)
        locationType = try c.decodeIfPresent(PlanLocationType.self, forKey: .locationType) ?? .unspecified
        documentDetails = try c.decodeIfPresent(PlanDocumentDetails.self, forKey: .documentDetails) ?? PlanDocumentDetails()
        revision = schemaVersion == 1 ? 0 : try c.decode(Int.self, forKey: .revision)
        if schemaVersion == 1 {
            let extra=try c.decodeIfPresent([PlanObject].self,forKey:.objects) ?? []
            guard !extra.contains(where:{$0.geometry != nil || $0.kind.isOutdoor || $0.kind.requiresCatalogV2Feature || $0.filmEquipment != nil}) else{throw PlanError.invalidArchive}
            objects=[]
        } else {objects=try c.decode([PlanObject].self,forKey:.objects)}
        rotationDegrees = try c.decodeIfPresent(Double.self, forKey: .rotationDegrees) ?? 0
        editorState = try c.decodeIfPresent(PlanEditorState.self, forKey:.editorState) ?? PlanEditorState()
        try validate()
    }
    private struct FeatureKey:CodingKey {
        let stringValue:String;var intValue:Int?{nil}
        init?(stringValue:String){self.stringValue=stringValue}
        init?(intValue:Int){return nil}
    }
    private static func featureList(objects:[PlanObject],editorState:PlanEditorState)->[String] {
        var result:[String]=[]
        if objects.contains(where:{$0.kind.requiresCatalogV2Feature}) {result.append("floor-catalog-v2")}
        if objects.contains(where:{$0.filmEquipment?.cable?.color != nil}) {result.append("cable-color-v1")}
        if objects.contains(where:{$0.geometry != nil}) {result.append("outdoor-geometry-v1")}
        if objects.contains(where:{$0.filmEquipment != nil}) {result.append("film-equipment-v1")}
        if objects.contains(where:{$0.filmEquipment?.camera?.sensor != nil || $0.filmEquipment?.camera?.fovMode != nil}) {result.append("camera-sensor-v1")}
        if objects.contains(where:{$0.kind.requiresProductionPlanningFeature}) {result.append("film-production-planning-v1")}
        if objects.contains(where:{$0.kind.isStuntMarker || $0.isSafetyPolygon}) {result.append("film-stunt-planning-v1")}
        if !editorState.shotLists.isEmpty || editorState.shots.contains(where:{$0.listID != nil}) {result.append("shot-lists-v1")}
        if !editorState.rooms.isEmpty {result.append("rooms-v1")}
        if editorState.sketchGroup != nil {result.append("unscaled-room-group-v1")}
        if editorState.sun?.anchor != nil || editorState.sun?.sketchAnchor != nil {result.append("solar-world-anchor-v1")}
        return result
    }
    public func validate() throws {
        guard [1,2,3,4,5,6].contains(schemaVersion), createdAt.timeIntervalSince1970.isFinite, revision >= 0, revision < Int.max else { throw PlanError.invalidArchive }
        guard !name.isEmpty, name.count <= 100, localProject.count <= 100 else { throw PlanError.invalidName }
        guard documentDetails.valid, editorState.valid else { throw PlanError.invalidArchive }
        let expected=Self.featureList(objects:objects,editorState:editorState)
        guard (schemaVersion == 6) == (editorState.sketchGroup != nil) else{throw PlanError.invalidArchive}
        if schemaVersion<5 {
            guard expected.isEmpty,requiredFeatures?.isEmpty ?? true else{throw PlanError.invalidArchive}
        } else {
            guard !expected.isEmpty,let requiredFeatures,requiredFeatures.count==Set(requiredFeatures).count,
                  Set(requiredFeatures)==Set(expected) else{throw PlanError.invalidArchive}
        }
        guard Set(objects.map(\.id)).isDisjoint(with:editorState.roomIDs),
              editorState.sketchGroup.map({group in !objects.contains(where:{$0.id == group.id})}) ?? true else{throw PlanError.invalidArchive}
        guard rotationDegrees.isFinite, (0..<360).contains(rotationDegrees) else { throw PlanError.invalidGeometry }
        guard locationID == nil || ownerID != nil,
              ownerID == nil || ownerID!.range(of: "^user_[a-zA-Z0-9]{1,128}$", options: .regularExpression) != nil else { throw PlanError.invalidArchive }
        guard objects.count <= 200, objects.allSatisfy(\.valid), Set(objects.map(\.id)).count == objects.count else { throw PlanError.invalidGeometry }
        if let data = capturedRoomData { guard plan.source == .sensor, !data.isEmpty, data.count <= 32_000_000 else { throw PlanError.invalidArchive } }
        try plan.validate()
    }
    public func hasSameSource(as other: SavedFloorPlan) -> Bool {
        id == other.id && createdAt == other.createdAt && plan == other.plan && capturedRoomData == other.capturedRoomData && ownerID == other.ownerID && locationID == other.locationID
    }
    /// Called only after an explicit on-device choice. Keep identity and source
    /// bytes stable so a lost acknowledgement can be retried without duplicates.
    public func assigningLegacy(to account: WorkplaceAccount, locationID: UUID?) throws -> SavedFloorPlan {
        try validate(); try account.validate()
        guard ownerID == nil, self.locationID == nil,
              locationID == nil || account.locations.contains(where: { $0.id == locationID }) else { throw PlanError.invalidArchive }
        return try SavedFloorPlan(id:id,createdAt:createdAt,name:name,localProject:localProject,
                                  plan:plan,capturedRoomData:capturedRoomData,ownerID:account.accountID,
                                  locationID:locationID,locationType:locationType,documentDetails:documentDetails,objects:objects,rotationDegrees:rotationDegrees,editorState:editorState)
    }
}

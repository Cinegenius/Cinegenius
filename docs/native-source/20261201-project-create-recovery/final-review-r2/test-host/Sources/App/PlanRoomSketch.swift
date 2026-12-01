import Foundation

// These contours are drawing units, never implicitly metres. Existing PlanRoom
// v1 remains a separate metric format and retains its exact encoder.
public struct PlanSketchRoom: Codable, Equatable, Identifiable, Sendable {
    public var id: UUID
    public var name: String
    public var kind: PlanRoomKind
    public var points: [PlanPoint]
    public init(id: UUID = UUID(), name: String = "", kind: PlanRoomKind = .indoor, points: [PlanPoint]) throws {
        self.id = id; self.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        self.kind = kind; self.points = points
        guard valid else { throw PlanError.invalidGeometry }
    }
    public var valid: Bool { name.count <= 100 && PlanRoomLayout.validContour(points, metricBounds: false) }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: SketchKey.self)
        try c.exact(["id", "name", "kind", "points"])
        id = try c.decode(UUID.self, forKey: .init("id")); name = try c.decode(String.self, forKey: .init("name"))
        kind = try c.decode(PlanRoomKind.self, forKey: .init("kind"))
        var list = try c.nestedUnkeyedContainer(forKey: .init("points")); var values: [PlanPoint] = []
        guard list.count.map({ $0 <= 24 }) ?? true else { throw PlanError.invalidGeometry }
        while !list.isAtEnd {
            guard values.count < 24 else { throw PlanError.invalidGeometry }
            values.append(try sketchPoint(list.superDecoder()))
        }
        points = values
        guard valid else { throw PlanError.invalidGeometry }
    }
    public func encode(to encoder: Encoder) throws {
        guard valid else { throw PlanError.invalidGeometry }
        var c = encoder.container(keyedBy: SketchKey.self)
        try c.encode(id, forKey: .init("id")); try c.encode(name, forKey: .init("name"))
        try c.encode(kind, forKey: .init("kind")); try c.encode(points, forKey: .init("points"))
    }
}

/// A user's explicit known-edge declaration. One factor and pivot apply to the
/// whole group; raw contour points are neither duplicated nor rewritten.
public struct PlanSketchCalibration: Codable, Equatable, Sendable {
    public enum Origin: String, Codable, Sendable { case knownEdge = "known-edge" }
    public let version: Int
    public let origin: Origin
    public let metresPerDrawingUnit: Double
    public let pivot: PlanPoint
    public init(metresPerDrawingUnit: Double, pivot: PlanPoint) throws {
        version = 1; origin = .knownEdge; self.metresPerDrawingUnit = metresPerDrawingUnit; self.pivot = pivot
        guard valid else { throw PlanError.invalidGeometry }
    }
    public var valid: Bool { version == 1 && metresPerDrawingUnit.isFinite && metresPerDrawingUnit > 0 && pivot.valid }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: SketchKey.self)
        try c.exact(["version", "origin", "metresPerDrawingUnit", "pivot"])
        version = try c.decode(Int.self, forKey: .init("version")); origin = try c.decode(Origin.self, forKey: .init("origin"))
        metresPerDrawingUnit = try c.decode(Double.self, forKey: .init("metresPerDrawingUnit"))
        pivot = try sketchPoint(c.superDecoder(forKey: .init("pivot")))
        guard valid else { throw PlanError.invalidGeometry }
    }
    public func encode(to encoder: Encoder) throws {
        guard valid else { throw PlanError.invalidGeometry }
        var c = encoder.container(keyedBy: SketchKey.self)
        try c.encode(version, forKey: .init("version")); try c.encode(origin, forKey: .init("origin"))
        try c.encode(metresPerDrawingUnit, forKey: .init("metresPerDrawingUnit")); try c.encode(pivot, forKey: .init("pivot"))
    }
}

public struct PlanRoomSketchGroup: Codable, Equatable, Identifiable, Sendable {
    public let version: Int
    public let id: UUID
    public var rooms: [PlanSketchRoom]
    public private(set) var calibration: PlanSketchCalibration?
    public init(id: UUID = UUID(), rooms: [PlanSketchRoom]) throws {
        version = 1; self.id = id; self.rooms = rooms; calibration = nil
        guard valid else { throw PlanError.invalidGeometry }
    }
    public var valid: Bool {
        guard version == 1, !rooms.isEmpty, rooms.count <= 50, rooms.allSatisfy(\.valid),
              Set(rooms.map(\.id)).count == rooms.count, !rooms.contains(where: { $0.id == id }),
              calibration?.valid ?? true else { return false }
        return calibration == nil || rooms.allSatisfy { PlanRoomLayout.validContour($0.points.map(world)) }
    }
    public var isUnscaled: Bool { calibration == nil }
    public func world(_ point: PlanPoint) -> PlanPoint {
        guard let c = calibration else { return point }
        return .init(c.pivot.x + (point.x - c.pivot.x) * c.metresPerDrawingUnit,
                     c.pivot.z + (point.z - c.pivot.z) * c.metresPerDrawingUnit)
    }
    public func drawing(_ point: PlanPoint) -> PlanPoint {
        guard let c = calibration else { return point }
        return .init(c.pivot.x + (point.x - c.pivot.x) / c.metresPerDrawingUnit,
                     c.pivot.z + (point.z - c.pivot.z) / c.metresPerDrawingUnit)
    }
    public var presentations: [PlanRoomPresentation] {
        rooms.map { .init(id: $0.id, name: $0.name, kind: $0.kind, points: $0.points.map(world), sketchGroupID: id, isUnscaled: isUnscaled) }
    }
    public func calibrated(roomID: UUID, edge: Int, metres: Double) throws -> Self {
        guard valid, calibration == nil, metres.isFinite, (0.05...100).contains(metres),
              let room = rooms.first(where: { $0.id == roomID }), room.points.indices.contains(edge) else { throw PlanError.invalidGeometry }
        let a = room.points[edge], b = room.points[(edge + 1) % room.points.count]
        let length = hypot(b.x - a.x, b.z - a.z)
        guard length.isFinite, length > 0 else { throw PlanError.invalidGeometry }
        var result = self
        result.calibration = try .init(metresPerDrawingUnit: metres / length, pivot: a)
        guard result.valid else { throw PlanError.invalidGeometry }; return result
    }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: SketchKey.self)
        try c.exact(["version", "id", "rooms"], optional: ["calibration"])
        version = try c.decode(Int.self, forKey: .init("version")); id = try c.decode(UUID.self, forKey: .init("id"))
        var list = try c.nestedUnkeyedContainer(forKey: .init("rooms")); var values: [PlanSketchRoom] = []
        guard list.count.map({ $0 <= 50 }) ?? true else { throw PlanError.invalidGeometry }
        while !list.isAtEnd {
            guard values.count < 50 else { throw PlanError.invalidGeometry }; values.append(try list.decode(PlanSketchRoom.self))
        }
        rooms = values
        // Absence is the only unconfirmed representation, not a null disguise.
        calibration = c.contains(.init("calibration")) ? try c.decode(PlanSketchCalibration.self, forKey: .init("calibration")) : nil
        guard valid else { throw PlanError.invalidGeometry }
    }
    public func encode(to encoder: Encoder) throws {
        guard valid else { throw PlanError.invalidGeometry }
        var c = encoder.container(keyedBy: SketchKey.self)
        try c.encode(version, forKey: .init("version")); try c.encode(id, forKey: .init("id"))
        try c.encode(rooms, forKey: .init("rooms")); try c.encodeIfPresent(calibration, forKey: .init("calibration"))
    }
}

/// Nonpersisted common view of legacy metric rooms and the drawing group. All
/// Canvas edits and both exports use the same affine projection/inverse.
public struct PlanRoomPresentation: Equatable, Identifiable, Sendable {
    public let id: UUID
    public var name: String
    public var kind: PlanRoomKind
    public var points: [PlanPoint]
    public let sketchGroupID: UUID?
    public let isUnscaled: Bool
    public init(_ room: PlanRoom) {
        id = room.id; name = room.name; kind = room.kind; points = room.points; sketchGroupID = nil; isUnscaled = false
    }
    fileprivate init(id: UUID, name: String, kind: PlanRoomKind, points: [PlanPoint], sketchGroupID: UUID?, isUnscaled: Bool) {
        self.id = id; self.name = name; self.kind = kind; self.points = points; self.sketchGroupID = sketchGroupID; self.isUnscaled = isUnscaled
    }
    public var valid: Bool { name.count <= 100 && (!isUnscaled || sketchGroupID != nil) && PlanRoomLayout.validContour(points, metricBounds: !isUnscaled) }
    public var center: PlanPoint {
        guard let x0 = points.map(\.x).min(), let x1 = points.map(\.x).max(), let z0 = points.map(\.z).min(), let z1 = points.map(\.z).max() else { return .init(0, 0) }
        return .init(x0 + (x1 - x0) / 2, z0 + (z1 - z0) / 2)
    }
    public func moved(by delta: PlanPoint) throws -> Self {
        guard delta.valid else { throw PlanError.invalidGeometry }
        return try replacing(points.map { .init($0.x + delta.x, $0.z + delta.z) })
    }
    public func rotated(by degrees: Double) throws -> Self {
        guard degrees.isFinite, abs(degrees) <= 36_000 else { throw PlanError.invalidGeometry }
        let pivot = center, angle = degrees.truncatingRemainder(dividingBy: 360) * .pi / 180
        return try replacing(points.map { p in
            let q = PlanPoint(p.x - pivot.x, p.z - pivot.z).rotated(angle)
            return .init(pivot.x + q.x, pivot.z + q.z)
        })
    }
    private func replacing(_ points: [PlanPoint]) throws -> Self {
        var result = self; result.points = points
        guard valid, result.valid else { throw PlanError.invalidGeometry }; return result
    }
    public func hitTest(_ point: PlanPoint, tolerance: Double) -> Bool {
        guard valid, point.valid, tolerance.isFinite, tolerance >= 0 else { return false }
        var inside = false
        for i in points.indices {
            let a = points[i], b = points[(i + 1) % points.count]
            if PlanRoomLayout.distance(point, to: a, b) <= tolerance { return true }
            if (a.z > point.z) != (b.z > point.z), point.x < a.x + (point.z - a.z) * (b.x - a.x) / (b.z - a.z) { inside.toggle() }
        }
        return inside
    }
}

extension PlanEditorState {
    public var roomPresentations: [PlanRoomPresentation] { rooms.map(PlanRoomPresentation.init) + (sketchGroup?.presentations ?? []) }
    public var roomPoints: [PlanPoint] { roomPresentations.flatMap(\.points) }
    public var roomIDs: Set<UUID> { Set(rooms.map(\.id) + (sketchGroup?.rooms.map(\.id) ?? [])) }
    public var roomCount: Int { rooms.count + (sketchGroup?.rooms.count ?? 0) }
    public var hasUnscaledRooms: Bool { sketchGroup?.isUnscaled == true }
    public func addingSketchRoom(points: [PlanPoint], id: UUID = UUID(), name: String = "", kind: PlanRoomKind = .indoor) throws -> Self {
        guard valid, roomCount < 50, !roomIDs.contains(id) else { throw PlanError.invalidGeometry }
        var result = self
        if var group = sketchGroup {
            group.rooms.append(try .init(id: id, name: name, kind: kind, points: points.map(group.drawing))); result.sketchGroup = group
        } else { result.sketchGroup = try .init(rooms: [try .init(id: id, name: name, kind: kind, points: points)]) }
        guard result.valid else { throw PlanError.invalidGeometry }; return result
    }
    public func replacingRoom(_ room: PlanRoomPresentation, expected: PlanRoomPresentation) throws -> Self {
        guard valid, room.valid, room.id == expected.id, room.sketchGroupID == expected.sketchGroupID,
              room.isUnscaled == expected.isUnscaled, roomPresentations.first(where: { $0.id == expected.id }) == expected else { throw PlanError.conflict }
        var result = self
        if var group = sketchGroup, room.sketchGroupID == group.id, let i = group.rooms.firstIndex(where: { $0.id == room.id }) {
            group.rooms[i] = try .init(id: room.id, name: room.name, kind: room.kind, points: room.points.map(group.drawing)); result.sketchGroup = group
        } else if room.sketchGroupID == nil, let i = rooms.firstIndex(where: { $0.id == room.id }) {
            result.rooms[i] = try .init(id: room.id, name: room.name, kind: room.kind, points: room.points)
        } else { throw PlanError.conflict }
        guard result.valid else { throw PlanError.invalidGeometry }; return result
    }
    public func removingRoom(_ expected: PlanRoomPresentation) throws -> Self {
        guard valid, roomPresentations.first(where: { $0.id == expected.id }) == expected else { throw PlanError.conflict }
        var result = self
        if var group = sketchGroup, expected.sketchGroupID == group.id {
            group.rooms.removeAll { $0.id == expected.id }; result.sketchGroup = group.rooms.isEmpty ? nil : group
        } else { result.rooms.removeAll { $0.id == expected.id } }
        guard result.valid else { throw PlanError.invalidGeometry }; return result
    }
}

private struct SketchKey: CodingKey {
    let stringValue: String; var intValue: Int? { nil }
    init(_ value: String) { stringValue = value }
    init?(stringValue: String) { self.init(stringValue) }
    init?(intValue: Int) { return nil }
}
private extension KeyedDecodingContainer where Key == SketchKey {
    func exact(_ required: Set<String>, optional: Set<String> = []) throws {
        let actual = Set(allKeys.map(\.stringValue))
        guard required.isSubset(of: actual), actual.isSubset(of: required.union(optional)) else { throw PlanError.invalidArchive }
    }
}
private func sketchPoint(_ decoder: Decoder) throws -> PlanPoint {
    let c = try decoder.container(keyedBy: SketchKey.self); try c.exact(["x", "z"])
    let p = PlanPoint(try c.decode(Double.self, forKey: .init("x")), try c.decode(Double.self, forKey: .init("z")))
    guard p.valid else { throw PlanError.invalidGeometry }; return p
}

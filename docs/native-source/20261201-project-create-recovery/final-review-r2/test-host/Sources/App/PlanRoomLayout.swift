import Foundation

public enum PlanRoomKind: String, Codable, CaseIterable, Sendable {
    case indoor, garden, outdoor
}

/// An editable area in the same world coordinates as the plan. The closing point
/// is implicit. Walls are derived from these contours, never duplicated objects.
public struct PlanRoom: Codable, Equatable, Identifiable, Sendable {
    public let version: Int
    public var id: UUID
    public var name: String
    public var kind: PlanRoomKind
    public var points: [PlanPoint]

    public init(id: UUID = UUID(), name: String, kind: PlanRoomKind = .indoor, points: [PlanPoint]) throws {
        version = 1; self.id = id; self.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        self.kind = kind; self.points = points
        guard valid else { throw PlanError.invalidGeometry }
    }

    public var valid: Bool {
        version == 1 && name.count <= 100 && PlanRoomLayout.validContour(points)
    }

    /// Bounding centre, useful for a stable group transform even for concave rooms.
    public var center: PlanPoint {
        guard let x0 = points.map(\.x).min(), let x1 = points.map(\.x).max(),
              let z0 = points.map(\.z).min(), let z1 = points.map(\.z).max() else { return .init(0, 0) }
        return .init(x0 + (x1 - x0) / 2, z0 + (z1 - z0) / 2)
    }

    public func moved(by delta: PlanPoint) throws -> Self {
        guard valid, delta.valid else { throw PlanError.invalidGeometry }
        return try replacingPoints(points.map { .init($0.x + delta.x, $0.z + delta.z) })
    }

    public func rotated(by degrees: Double, around anchor: PlanPoint? = nil) throws -> Self {
        let pivot = anchor ?? center
        guard valid, pivot.valid, degrees.isFinite, abs(degrees) <= 36_000 else { throw PlanError.invalidGeometry }
        let angle = degrees.truncatingRemainder(dividingBy: 360) * .pi / 180
        return try replacingPoints(points.map { p in
            let q = PlanPoint(p.x - pivot.x, p.z - pivot.z).rotated(angle)
            return .init(pivot.x + q.x, pivot.z + q.z)
        })
    }

    /// Uniform resizing preserves all angles and the relative layout of a room.
    public func scaled(by factor: Double, around anchor: PlanPoint? = nil) throws -> Self {
        let pivot = anchor ?? center
        guard valid, pivot.valid, factor.isFinite, factor > 0 else { throw PlanError.invalidGeometry }
        return try replacingPoints(points.map { .init(pivot.x + ($0.x - pivot.x) * factor, pivot.z + ($0.z - pivot.z) * factor) })
    }

    public func hitTest(_ point: PlanPoint, tolerance: Double) -> Bool {
        guard valid, point.valid, tolerance.isFinite, tolerance >= 0 else { return false }
        for i in points.indices {
            if PlanRoomLayout.distance(point, to: points[i], points[(i + 1) % points.count]) <= tolerance { return true }
        }
        var inside = false
        for i in points.indices {
            let a = points[i], b = points[(i + 1) % points.count]
            if (a.z > point.z) != (b.z > point.z),
               point.x < a.x + (point.z - a.z) * (b.x - a.x) / (b.z - a.z) { inside.toggle() }
        }
        return inside
    }

    private func replacingPoints(_ value: [PlanPoint]) throws -> Self {
        var result = self; result.points = value
        guard result.valid else { throw PlanError.invalidGeometry }; return result
    }

    private struct Key: CodingKey {
        let stringValue: String
        let intValue: Int? = nil
        init(_ value: String) { stringValue = value }
        init?(stringValue: String) { self.init(stringValue) }
        init?(intValue: Int) { return nil }
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Key.self)
        guard Set(c.allKeys.map(\.stringValue)) == Set(["version", "id", "name", "kind", "points"]) else {
            throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "Unsupported room fields"))
        }
        version = try c.decode(Int.self, forKey: Key("version"))
        id = try c.decode(UUID.self, forKey: Key("id"))
        name = try c.decode(String.self, forKey: Key("name"))
        kind = try c.decode(PlanRoomKind.self, forKey: Key("kind"))
        var list = try c.nestedUnkeyedContainer(forKey: Key("points"))
        guard list.count.map({ $0 <= 24 }) ?? true else { throw PlanError.invalidGeometry }
        var decoded: [PlanPoint] = []
        while !list.isAtEnd {
            guard decoded.count < 24 else { throw PlanError.invalidGeometry }
            let point = try list.nestedContainer(keyedBy: Key.self)
            guard Set(point.allKeys.map(\.stringValue)) == Set(["x", "z"]) else {
                throw DecodingError.dataCorrupted(.init(codingPath: point.codingPath, debugDescription: "Unsupported room point fields"))
            }
            decoded.append(.init(try point.decode(Double.self, forKey: Key("x")), try point.decode(Double.self, forKey: Key("z"))))
        }
        points = decoded
        guard valid else { throw PlanError.invalidGeometry }
    }

    public func encode(to encoder: Encoder) throws {
        guard valid else { throw PlanError.invalidGeometry }
        var c = encoder.container(keyedBy: Key.self)
        try c.encode(version, forKey: Key("version")); try c.encode(id, forKey: Key("id"))
        try c.encode(name, forKey: Key("name")); try c.encode(kind, forKey: Key("kind"))
        try c.encode(points, forKey: Key("points"))
    }
}

/// Rendering data only. Membership is recalculated after every contour change;
/// these spans and their room references are deliberately not persisted.
public struct PlanRoomWallSpan: Equatable, Sendable {
    public let start: PlanPoint
    public let end: PlanPoint
    public let roomIDs: [UUID]
    public var length: Double { hypot(end.x - start.x, end.z - start.z) }
}

public enum PlanRoomLayout {
    private static let epsilon = 0.0000001

    public static func validate(_ rooms: [PlanRoom]) throws {
        guard rooms.count <= 50, rooms.allSatisfy(\.valid), Set(rooms.map(\.id)).count == rooms.count else { throw PlanError.invalidGeometry }
    }

    /// Calibrates explicitly supplied input, keeping its first point in place by
    /// default. Passing an anchor places that first point at the chosen location.
    public static func calibrated(points: [PlanPoint], knownFirstLength: Double, anchor: PlanPoint? = nil) throws -> [PlanPoint] {
        guard (3...24).contains(points.count), points.allSatisfy(\.valid),
              knownFirstLength.isFinite, (0.05...100).contains(knownFirstLength), let first = points.first else { throw PlanError.invalidGeometry }
        let pivot = anchor ?? first
        let original = hypot(points[1].x - first.x, points[1].z - first.z)
        guard pivot.valid, original > epsilon else { throw PlanError.invalidGeometry }
        let factor = knownFirstLength / original
        let result = points.map { PlanPoint(pivot.x + ($0.x - first.x) * factor, pivot.z + ($0.z - first.z) * factor) }
        guard validContour(result) else { throw PlanError.invalidGeometry }; return result
    }

    /// Splits collinear overlaps at every endpoint and emits each covered span
    /// once. Open outdoor boundaries never become structural walls.
    public static func wallSpans(_ rooms: [PlanRoom]) throws -> [PlanRoomWallSpan] {
        try validate(rooms)
        return try wallSpans(presentations: rooms.map(PlanRoomPresentation.init))
    }

    /// Unconfirmed drawing units never deduplicate against unrelated metric
    /// geometry. Both renderers use this single presentation adapter.
    public static func wallSpans(presentations rooms: [PlanRoomPresentation]) throws -> [PlanRoomWallSpan] {
        guard rooms.count <= 50, rooms.allSatisfy(\.valid), Set(rooms.map(\.id)).count == rooms.count else { throw PlanError.invalidGeometry }
        let domains = Dictionary(grouping: rooms) { $0.isUnscaled ? $0.sketchGroupID : nil }
        return domains.keys.sorted { ($0?.uuidString ?? "") < ($1?.uuidString ?? "") }.flatMap { spans(domains[$0] ?? []) }
    }

    private static func spans(_ rooms: [PlanRoomPresentation]) -> [PlanRoomWallSpan] {
        struct Edge { let start: PlanPoint; let end: PlanPoint; let owner: UUID }
        struct Interval { let lower: Double; let upper: Double; let owner: UUID }
        struct Line { let origin: PlanPoint; let axis: PlanPoint; var intervals: [Interval] }
        var edges: [Edge] = []
        for room in rooms where room.kind == .indoor {
            for i in room.points.indices {
                let a = room.points[i], b = room.points[(i + 1) % room.points.count]
                edges.append(ordered(a, b) ? Edge(start: a, end: b, owner: room.id) : Edge(start: b, end: a, owner: room.id))
            }
        }
        edges.sort {
            if $0.start != $1.start { return ordered($0.start, $1.start) }
            if $0.end != $1.end { return ordered($0.end, $1.end) }
            return $0.owner.uuidString < $1.owner.uuidString
        }
        var lines: [Line] = []
        for edge in edges {
            if let index = lines.firstIndex(where: { line in
                abs((edge.start.x - line.origin.x) * line.axis.z - (edge.start.z - line.origin.z) * line.axis.x) <= epsilon
                && abs((edge.end.x - line.origin.x) * line.axis.z - (edge.end.z - line.origin.z) * line.axis.x) <= epsilon
            }) {
                let line = lines[index]
                let a = (edge.start.x - line.origin.x) * line.axis.x + (edge.start.z - line.origin.z) * line.axis.z
                let b = (edge.end.x - line.origin.x) * line.axis.x + (edge.end.z - line.origin.z) * line.axis.z
                lines[index].intervals.append(.init(lower: min(a, b), upper: max(a, b), owner: edge.owner))
            } else {
                let length = hypot(edge.end.x - edge.start.x, edge.end.z - edge.start.z)
                lines.append(.init(origin: edge.start, axis: .init((edge.end.x - edge.start.x) / length, (edge.end.z - edge.start.z) / length),
                                   intervals: [.init(lower: 0, upper: length, owner: edge.owner)]))
            }
        }
        var result: [PlanRoomWallSpan] = []
        for line in lines {
            let sorted = line.intervals.flatMap { [$0.lower, $0.upper] }.sorted()
            var endpoints: [Double] = []
            for value in sorted where endpoints.last.map({ abs(value - $0) > epsilon }) ?? true { endpoints.append(value) }
            var spans: [(lower: Double, upper: Double, owners: [UUID])] = []
            for i in 0..<max(0, endpoints.count - 1) {
                let lower = endpoints[i], upper = endpoints[i + 1], middle = lower + (upper - lower) / 2
                let owners = Set(line.intervals.filter { $0.lower <= middle && $0.upper >= middle }.map(\.owner)).sorted { $0.uuidString < $1.uuidString }
                guard !owners.isEmpty, upper - lower > epsilon else { continue }
                if let last = spans.last, last.owners == owners, abs(last.upper - lower) <= epsilon {
                    spans[spans.count - 1] = (last.lower, upper, owners)
                } else { spans.append((lower, upper, owners)) }
            }
            for span in spans {
                result.append(.init(start: .init(line.origin.x + span.lower * line.axis.x, line.origin.z + span.lower * line.axis.z),
                                    end: .init(line.origin.x + span.upper * line.axis.x, line.origin.z + span.upper * line.axis.z), roomIDs: span.owners))
            }
        }
        return result
    }

    /// Finds a small translation to an existing vertex or boundary. No scaling,
    /// rotation or per-vertex snapping is applied; the caller sets the world
    /// tolerance from the actual screen scale and can preview the returned move.
    public static func snapped(_ room: PlanRoom, to rooms: [PlanRoom], tolerance: Double) throws -> PlanRoom {
        guard room.valid, tolerance.isFinite, tolerance >= 0 else { throw PlanError.invalidGeometry }
        try validate(rooms)
        let delta = snapTranslation(PlanRoomPresentation(room), to: rooms.map(PlanRoomPresentation.init), tolerance: tolerance)
        return try room.moved(by: delta)
    }

    public static func snapped(_ room: PlanRoomPresentation, to rooms: [PlanRoomPresentation], tolerance: Double) throws -> PlanRoomPresentation {
        guard room.valid, tolerance.isFinite, tolerance >= 0, rooms.count <= 50,
              rooms.allSatisfy(\.valid), Set(rooms.map(\.id)).count == rooms.count else { throw PlanError.invalidGeometry }
        let compatible = rooms.filter {
            room.isUnscaled ? ($0.isUnscaled && $0.sketchGroupID == room.sketchGroupID) : !$0.isUnscaled
        }
        return try room.moved(by: snapTranslation(room, to: compatible, tolerance: tolerance))
    }

    private static func snapTranslation(_ room: PlanRoomPresentation, to rooms: [PlanRoomPresentation], tolerance: Double) -> PlanPoint {
        guard tolerance > 0 else { return .init(0, 0) }
        let others = rooms.filter { $0.id != room.id }
        var best: PlanPoint?
        var bestDistance = tolerance
        func consider(_ delta: PlanPoint) {
            let length = hypot(delta.x, delta.z)
            if length <= bestDistance, delta.valid {
                if best == nil || length < bestDistance - epsilon { best = delta; bestDistance = length }
            }
        }
        for other in others {
            for a in room.points {
                for b in other.points { consider(.init(b.x - a.x, b.z - a.z)) }
                for j in other.points.indices {
                    let b = other.points[j], c = other.points[(j + 1) % other.points.count]
                    let p = projection(a, onto: b, c); consider(.init(p.x - a.x, p.z - a.z))
                }
            }
            for b in other.points {
                for i in room.points.indices {
                    let a = room.points[i], c = room.points[(i + 1) % room.points.count]
                    let p = projection(b, onto: a, c); consider(.init(b.x - p.x, b.z - p.z))
                }
            }
        }
        guard let best, bestDistance > epsilon else { return .init(0, 0) }
        return best
    }

    static func validContour(_ points: [PlanPoint], metricBounds: Bool = true) -> Bool {
        guard (3...24).contains(points.count), points.allSatisfy(\.valid),
              let x0 = points.map(\.x).min(), let x1 = points.map(\.x).max(),
              let z0 = points.map(\.z).min(), let z1 = points.map(\.z).max(),
              x1 - x0 >= (metricBounds ? 0.05 - epsilon : epsilon), z1 - z0 >= (metricBounds ? 0.05 - epsilon : epsilon),
              !metricBounds || (x1 - x0 <= 100 + epsilon && z1 - z0 <= 100 + epsilon) else { return false }
        var twiceArea = 0.0
        for i in points.indices {
            let a = points[i], b = points[(i + 1) % points.count], c = points[(i + 2) % points.count]
            let length = hypot(b.x - a.x, b.z - a.z)
            guard length >= (metricBounds ? 0.05 - epsilon : epsilon), !metricBounds || length <= 100 + epsilon else { return false }
            twiceArea += (a.x - x0) * (b.z - z0) - (b.x - x0) * (a.z - z0)
            if abs(cross(a, b, c)) <= epsilon,
               (a.x - b.x) * (c.x - b.x) + (a.z - b.z) * (c.z - b.z) > epsilon { return false }
            for j in (i + 1)..<points.count {
                if j == i + 1 || (i == 0 && j == points.count - 1) { continue }
                if intersects(a, b, points[j], points[(j + 1) % points.count]) { return false }
            }
        }
        return abs(twiceArea) > epsilon
    }

    private static func ordered(_ a: PlanPoint, _ b: PlanPoint) -> Bool { a.x == b.x ? a.z < b.z : a.x < b.x }
    private static func cross(_ a: PlanPoint, _ b: PlanPoint, _ c: PlanPoint) -> Double {
        (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)
    }
    private static func onSegment(_ p: PlanPoint, _ a: PlanPoint, _ b: PlanPoint) -> Bool {
        abs(cross(a, b, p)) <= epsilon && p.x >= min(a.x, b.x) - epsilon && p.x <= max(a.x, b.x) + epsilon
        && p.z >= min(a.z, b.z) - epsilon && p.z <= max(a.z, b.z) + epsilon
    }
    private static func intersects(_ a: PlanPoint, _ b: PlanPoint, _ c: PlanPoint, _ d: PlanPoint) -> Bool {
        let abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b)
        if ((abC > epsilon && abD < -epsilon) || (abC < -epsilon && abD > epsilon))
            && ((cdA > epsilon && cdB < -epsilon) || (cdA < -epsilon && cdB > epsilon)) { return true }
        return onSegment(c, a, b) || onSegment(d, a, b) || onSegment(a, c, d) || onSegment(b, c, d)
    }
    private static func projection(_ p: PlanPoint, onto a: PlanPoint, _ b: PlanPoint) -> PlanPoint {
        let dx = b.x - a.x, dz = b.z - a.z, squared = dx * dx + dz * dz
        guard squared > 0 else { return a }
        let t = max(0, min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / squared))
        return .init(a.x + t * dx, a.z + t * dz)
    }
    static func distance(_ p: PlanPoint, to a: PlanPoint, _ b: PlanPoint) -> Double {
        let q = projection(p, onto: a, b); return hypot(p.x - q.x, p.z - q.z)
    }
}

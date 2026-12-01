import Foundation

public enum PlanGeometryKind: String, Codable, Sendable {
    case polyline, polygon
}

/// Editable vertices in an object's local, normalized bounding rectangle.
/// Polygons close implicitly; their first point is not repeated at the end.
public struct PlanObjectGeometry: Codable, Equatable, Sendable {
    public let version: Int
    public let kind: PlanGeometryKind
    public let points: [PlanPoint]

    private static let epsilon = 1e-12

    public init(kind: PlanGeometryKind, points: [PlanPoint]) throws {
        version = 1
        self.kind = kind
        self.points = points
        guard valid else { throw PlanError.invalidGeometry }
    }

    public var valid: Bool {
        guard version == 1, (kind == .polyline ? 2...64 : 3...64).contains(points.count),
              points.allSatisfy({ $0.x.isFinite && $0.z.isFinite && (-0.5...0.5).contains($0.x) && (-0.5...0.5).contains($0.z) }) else { return false }
        let edgeCount = kind == .polygon ? points.count : points.count - 1
        for i in 0..<edgeCount {
            let a = points[i], b = points[(i + 1) % points.count]
            guard hypot(b.x - a.x, b.z - a.z) > Self.epsilon else { return false }
        }
        guard kind == .polygon else { return true }
        var twiceArea = 0.0
        for i in points.indices {
            let a = points[i], b = points[(i + 1) % points.count]
            twiceArea += a.x * b.z - b.x * a.z
            // Adjacent edges may continue straight but must not double back.
            let c = points[(i + 2) % points.count]
            if abs(Self.cross(a, b, c)) <= Self.epsilon {
                let overlap = (a.x - b.x) * (c.x - b.x) + (a.z - b.z) * (c.z - b.z)
                if overlap > Self.epsilon { return false }
            }
        }
        guard abs(twiceArea) > Self.epsilon else { return false }
        for i in points.indices {
            for j in (i + 1)..<points.count {
                if j == i + 1 || (i == 0 && j == points.count - 1) { continue }
                if Self.intersects(points[i], points[(i + 1) % points.count], points[j], points[(j + 1) % points.count]) { return false }
            }
        }
        return true
    }

    /// Fits metre-based input without replacing a flat line with artificial geometry.
    /// The minimum rectangle extent only keeps the existing resize transform invertible.
    public static func fitting(_ worldPoints: [PlanPoint], kind: PlanGeometryKind) throws -> (geometry: Self, center: PlanPoint, width: Double, depth: Double) {
        guard (kind == .polyline ? 2...64 : 3...64).contains(worldPoints.count), worldPoints.allSatisfy(\.valid),
              let minX = worldPoints.map(\.x).min(), let maxX = worldPoints.map(\.x).max(),
              let minZ = worldPoints.map(\.z).min(), let maxZ = worldPoints.map(\.z).max() else { throw PlanError.invalidGeometry }
        let extentX = maxX - minX, extentZ = maxZ - minZ
        guard extentX <= 100, extentZ <= 100 else { throw PlanError.invalidGeometry }
        let width = max(0.05, extentX), depth = max(0.05, extentZ)
        let center = PlanPoint(minX + extentX / 2, minZ + extentZ / 2)
        // At large plan offsets the representable midpoint can differ by one ulp.
        // Keep endpoint normalization within its exact contract despite that rounding.
        func normalized(_ value: Double, _ origin: Double, _ extent: Double) -> Double {
            min(0.5, max(-0.5, (value - origin) / extent))
        }
        let normalized = worldPoints.map { PlanPoint(normalized($0.x, center.x, width), normalized($0.z, center.z, depth)) }
        return (try Self(kind: kind, points: normalized), center, width, depth)
    }

    public func worldPoints(center: PlanPoint, width: Double, depth: Double, rotationDegrees: Double) -> [PlanPoint] {
        guard valid, Self.validTransform(center: center, width: width, depth: depth, rotationDegrees: rotationDegrees) else { return [] }
        let angle = rotationDegrees.truncatingRemainder(dividingBy: 360) * .pi / 180
        let c = cos(angle), s = sin(angle)
        let result = points.map { point in
            let x = point.x * width, z = point.z * depth
            return PlanPoint(center.x + x * c - z * s, center.z + x * s + z * c)
        }
        return result.allSatisfy(\.valid) ? result : []
    }

    /// Uses the actual segments and polygon interior, rather than its bounding box.
    public func hitTest(_ worldPoint: PlanPoint, center: PlanPoint, width: Double, depth: Double, rotationDegrees: Double, tolerance: Double) -> Bool {
        guard worldPoint.valid, tolerance.isFinite, tolerance >= 0 else { return false }
        let vertices = worldPoints(center: center, width: width, depth: depth, rotationDegrees: rotationDegrees)
        guard vertices.count == points.count else { return false }
        let edgeCount = kind == .polygon ? vertices.count : vertices.count - 1
        for i in 0..<edgeCount {
            if Self.distance(worldPoint, to: vertices[i], vertices[(i + 1) % vertices.count]) <= tolerance { return true }
        }
        guard kind == .polygon else { return false }
        var inside = false
        for i in vertices.indices {
            let a = vertices[i], b = vertices[(i + 1) % vertices.count]
            if (a.z > worldPoint.z) != (b.z > worldPoint.z),
               worldPoint.x < a.x + (worldPoint.z - a.z) * (b.x - a.x) / (b.z - a.z) { inside.toggle() }
        }
        return inside
    }

    private static func validTransform(center: PlanPoint, width: Double, depth: Double, rotationDegrees: Double) -> Bool {
        center.valid && width.isFinite && depth.isFinite && (0.05...100).contains(width) && (0.05...100).contains(depth)
        && rotationDegrees.isFinite && abs(rotationDegrees) <= 36_000
    }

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

    private static func distance(_ p: PlanPoint, to a: PlanPoint, _ b: PlanPoint) -> Double {
        let dx = b.x - a.x, dz = b.z - a.z, length = hypot(dx, dz)
        guard length > 0 else { return hypot(p.x - a.x, p.z - a.z) }
        let ux = dx / length, uz = dz / length
        let along = max(0, min(length, (p.x - a.x) * ux + (p.z - a.z) * uz))
        return hypot(p.x - a.x - along * ux, p.z - a.z - along * uz)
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
        guard Set(c.allKeys.map(\.stringValue)) == Set(["version", "kind", "points"]) else {
            throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "Unsupported geometry fields"))
        }
        version = try c.decode(Int.self, forKey: Key("version"))
        kind = try c.decode(PlanGeometryKind.self, forKey: Key("kind"))
        var list = try c.nestedUnkeyedContainer(forKey: Key("points"))
        guard list.count.map({ $0 <= 64 }) ?? true else {
            throw DecodingError.dataCorrupted(.init(codingPath: list.codingPath, debugDescription: "Too many geometry points"))
        }
        var decoded: [PlanPoint] = []
        while !list.isAtEnd {
            guard decoded.count < 64 else { throw PlanError.invalidGeometry }
            let point = try list.nestedContainer(keyedBy: Key.self)
            guard Set(point.allKeys.map(\.stringValue)) == Set(["x", "z"]) else {
                throw DecodingError.dataCorrupted(.init(codingPath: point.codingPath, debugDescription: "Unsupported geometry point fields"))
            }
            decoded.append(PlanPoint(try point.decode(Double.self, forKey: Key("x")), try point.decode(Double.self, forKey: Key("z"))))
        }
        points = decoded
        guard valid else { throw PlanError.invalidGeometry }
    }

    public func encode(to encoder: Encoder) throws {
        guard valid else { throw PlanError.invalidGeometry }
        var c = encoder.container(keyedBy: Key.self)
        try c.encode(version, forKey: Key("version"))
        try c.encode(kind, forKey: Key("kind"))
        try c.encode(points, forKey: Key("points"))
    }
}

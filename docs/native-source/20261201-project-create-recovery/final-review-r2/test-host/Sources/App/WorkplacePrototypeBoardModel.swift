#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

enum WorkplacePrototypeBoardCapacityIssue: String, Swift.Error, Equatable, Sendable {
    case inkLimit = "wpBoardInkLimit"
    case photoLimit = "wpBoardPhotoLimit"
    case archiveLimit = "wpBoardArchiveLimit"
    var titleKey: String { rawValue }
}

struct WorkplacePrototypeBoardPoint: Codable, Equatable, Sendable {
    var x: Double
    var y: Double
    var finite: Bool { x.isFinite && y.isFinite }
    func distance(to other: Self) -> Double { hypot(x - other.x, y - other.y) }
}
struct WorkplacePrototypeBoardTransform: Equatable, Sendable {
    let scale: Double
    let offsetX: Double
    let offsetY: Double
    func apply(_ point: WorkplacePrototypeBoardPoint) -> WorkplacePrototypeBoardPoint {
        .init(x:point.x * scale + offsetX,y:point.y * scale + offsetY)
    }
}
struct WorkplacePrototypeBoardCalibration: Codable, Equatable, Sendable {
    var pointA: WorkplacePrototypeBoardPoint
    var pointB: WorkplacePrototypeBoardPoint
    var metres: Double
    var confirmedAt: Date = Date()
    var unitsPerMetre: Double { pointA.distance(to:pointB) / metres }
    var valid: Bool {
        pointA.finite && pointB.finite && pointA.distance(to:pointB) >= 8
        && metres.isFinite && metres > 0 && metres <= 1_000_000
        && unitsPerMetre.isFinite && confirmedAt.timeIntervalSince1970.isFinite
    }
}
enum WorkplacePrototypeBoardToolset: String, CaseIterable, Sendable {
    case all, lighting, camera, art
    var titleKey: String {
        switch self {
        case .all: return "wpBoardToolsetAll"
        case .lighting: return "wpBoardToolsetLighting"
        case .camera: return "wpBoardToolsetCamera"
        case .art: return "wpBoardToolsetArt"
        }
    }
    func includes(_ kind: WorkplacePrototypeBoardItem.Kind) -> Bool {
        switch self {
        case .all: return true
        case .lighting: return [.lift,.light,.generator,.power,.lightStand,.flag,.butterfly].contains(kind)
        case .camera: return [.camera,.dolly,.dollyTrack,.cameraPath,.cameraTripod].contains(kind)
        case .art: return [.table,.chair,.box,.door,.window,.stairs,.wall,.sanitary].contains(kind)
        }
    }
    func includesPlanObject(id: String, group: String) -> Bool {
        switch self {
        case .all: return true
        case .lighting: return ["filmLight","outlet","threePhaseOutlet","fuseBox","lightSwitch"].contains(id)
        case .camera: return id == "camera"
        case .art:
            return group == "structure" || group == "furniture"
                || ["sink","toilet","shower","bathtub"].contains(id)
        }
    }
}
struct WorkplacePrototypeBoardItem: Codable, Equatable, Identifiable, Sendable {
    enum Category: String, Codable, CaseIterable, Sendable {
        case vehicles, lighting, power, camera, architecture, furniture, facilities, media
        var titleKey: String { "wpBoardCategory" + rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
    }
    enum Kind: String, Codable, CaseIterable, Sendable {
        case car, van, truck, lift, light, generator, power, camera, dolly, dollyTrack, cameraPath, person, table, chair, box
        case lightStand, flag, butterfly, cameraTripod
        case door, window, stairs, water, sanitary, wall, image, text, planObject
        var titleKey: String { "wpBoardItem" + rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
        var category: Category {
            switch self {
            case .car,.van,.truck: return .vehicles
            case .lift,.light,.lightStand,.flag,.butterfly: return .lighting
            case .generator,.power: return .power
            case .camera,.dolly,.dollyTrack,.cameraPath,.cameraTripod,.person: return .camera
            case .door,.window,.stairs,.wall,.planObject: return .architecture
            case .table,.chair,.box: return .furniture
            case .water,.sanitary: return .facilities
            case .image,.text: return .media
            }
        }
        var symbol: String {
            switch self {
            case .car: return "car.fill"
            case .van: return "bus.fill"
            case .truck: return "truck.box.fill"
            case .lift: return "arrow.up.and.down.square.fill"
            case .light: return "light.max"
            case .lightStand: return "light.overhead.right"
            case .flag: return "flag.fill"
            case .butterfly: return "rectangle.dashed"
            case .cameraTripod: return "camera.on.rectangle"
            case .generator: return "bolt.square.fill"
            case .power: return "powerplug.fill"
            case .camera: return "video.fill"
            case .dolly: return "video.fill"
            case .dollyTrack: return "line.3.horizontal"
            case .cameraPath: return "arrow.triangle.turn.up.right.diamond"
            case .person: return "person.fill"
            case .table: return "table.furniture"
            case .chair: return "chair"
            case .box: return "shippingbox"
            case .door: return "door.left.hand.open"
            case .window: return "rectangle.split.2x2"
            case .stairs: return "stairs"
            case .water: return "drop.fill"
            case .sanitary: return "toilet"
            case .wall: return "square.dashed"
            case .image: return "photo"
            case .text: return "text.alignleft"
            case .planObject: return "square.on.square"
            }
        }
    }
    // Existing PlanObjectKind identifiers, never converted into server/profile IDs.
    static let supportedPlanObjectIDs: Set<String> = ["table","chair","sofa","bed","cabinet","outlet","threePhaseOutlet","lightSwitch","fuseBox","coldWater","hotWater","drain","sink","toilet","camera","filmLight","door","doubleDoor","slidingDoor","window","opening","stairs","column","partitionWall","radiator","shower","bathtub","fridge","stove","washerDryer","dishwasher","oven","fireplace","television"]
    static let supportedOpeningStyles: Set<String> = ["unspecified","leftHinged","rightHinged","doubleHinged","sliding","tilt","fixed"]
    var id: UUID = UUID()
    var kind: Kind
    var center: WorkplacePrototypeBoardPoint
    var width: Double
    var height: Double
    // Radians; independent of metre-based PlanObject's degree convention.
    var rotation: Double = 0
    // Normalized local coordinates (0...1); closing edge is implicit.
    var polygon: [WorkplacePrototypeBoardPoint]?
    var photoData: Data?
    var sourceContourDrawing: Data?
    var text: String = ""
    var planObjectKindRawValue: String?
    var openingStyle: String = "unspecified"
    var openingReversed = false
    var resolvedPlanObjectKindRawValue: String? {
        if kind == .planObject { return planObjectKindRawValue }
        switch kind {
        case .light: return "filmLight"
        case .camera,.table,.chair,.door,.window,.stairs: return kind.rawValue
        default: return nil
        }
    }
    var valid: Bool {
        guard center.finite, width.isFinite, height.isFinite, rotation.isFinite,
              (4...2000).contains(width), (4...2000).contains(height), abs(rotation) <= 100 * .pi,
              text.count <= 500, Self.supportedOpeningStyles.contains(openingStyle),
              sourceContourDrawing.map({ !$0.isEmpty && $0.count <= WorkplacePrototypeBoardDocument.maxInkBlobBytes }) ?? true else { return false }
        if kind == .planObject {
            guard let raw = planObjectKindRawValue, Self.supportedPlanObjectIDs.contains(raw) else { return false }
        } else if planObjectKindRawValue != nil { return false }
        if kind == .image {
            guard let photo = photoData, !photo.isEmpty, photo.count <= WorkplacePrototypeBoardDocument.maxPhotoBytes,
                  Self.hasBoundedImageDimensions(photo) else { return false }
        } else if photoData != nil { return false }
        if kind == .wall {
            guard let points = polygon, (3...64).contains(points.count),
                  points.allSatisfy({ $0.finite && (0...1).contains($0.x) && (0...1).contains($0.y) }),
                  abs(WorkplacePrototypeBoardGeometry.area(points)) > 0.000001,
                  !WorkplacePrototypeBoardGeometry.selfIntersects(points) else { return false }
        } else if polygon != nil || sourceContourDrawing != nil { return false }
        return true
    }
    func fits(width pageWidth: Double, height pageHeight: Double) -> Bool {
        guard valid else { return false }
        let halfWidth = (abs(cos(rotation)) * width + abs(sin(rotation)) * height) / 2
        let halfHeight = (abs(sin(rotation)) * width + abs(cos(rotation)) * height) / 2
        return center.x - halfWidth >= -0.000001 && center.x + halfWidth <= pageWidth + 0.000001
            && center.y - halfHeight >= -0.000001 && center.y + halfHeight <= pageHeight + 0.000001
    }
    private static func hasBoundedImageDimensions(_ data: Data) -> Bool {
        // Header-only bound before a UI image decoder allocates a bitmap. Full image
        // decoding/downsampling still belongs to the importer; originals are not stored.
        let bytes = [UInt8](data)
        func bounded(_ width: Int,_ height: Int) -> Bool { width > 0 && height > 0 && width <= 1600 && height <= 1600 }
        if bytes.starts(with:[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]) {
            guard bytes.count >= 33, Array(bytes[12..<16]) == Array("IHDR".utf8), bytes[8...11].elementsEqual([0,0,0,13]) else { return false }
            func big(_ offset: Int) -> Int { bytes[offset..<(offset + 4)].reduce(0) { $0 * 256 + Int($1) } }
            return bounded(big(16),big(20))
        }
        guard bytes.count >= 4, bytes[0] == 0xff, bytes[1] == 0xd8 else { return false }
        var index = 2
        let frameMarkers: Set<UInt8> = [0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]
        while index < bytes.count {
            guard bytes[index] == 0xff else { return false }
            while index < bytes.count && bytes[index] == 0xff { index += 1 }
            guard index < bytes.count else { return false }
            let marker = bytes[index]; index += 1
            if marker == 0xda || marker == 0xd9 { return false }
            if marker == 0x01 || (0xd0...0xd8).contains(marker) { continue }
            guard index + 1 < bytes.count else { return false }
            let length = Int(bytes[index]) * 256 + Int(bytes[index + 1])
            guard length >= 2, length <= bytes.count - index else { return false }
            if frameMarkers.contains(marker) {
                guard length >= 8 else { return false }
                return bounded(Int(bytes[index + 5]) * 256 + Int(bytes[index + 6]),Int(bytes[index + 3]) * 256 + Int(bytes[index + 4]))
            }
            index += length
        }
        return false
    }
}
struct WorkplacePrototypeBoardPage: Codable, Equatable, Identifiable, Sendable {
    enum Orientation: String, Codable, CaseIterable, Sendable {
        case portrait, landscape
        var width: Double { self == .portrait ? 1000 : 1400 }
        var height: Double { self == .portrait ? 1400 : 1000 }
        var titleKey: String { self == .portrait ? "wpBoardPortrait" : "wpBoardLandscape" }
    }
    var id: UUID = UUID()
    private(set) var orientation: Orientation = .portrait
    var drawing = Data()
    var contourDrawing = Data()
    var items: [WorkplacePrototypeBoardItem] = []
    var calibration: WorkplacePrototypeBoardCalibration?
    var width: Double { orientation.width }
    var height: Double { orientation.height }
    init(id: UUID = UUID(), orientation: Orientation = .portrait, drawing: Data = Data(), contourDrawing: Data = Data(), items: [WorkplacePrototypeBoardItem] = [], calibration: WorkplacePrototypeBoardCalibration? = nil) {
        self.id = id; self.orientation = orientation; self.drawing = drawing
        self.contourDrawing = contourDrawing; self.items = items; self.calibration = calibration
    }
    var valid: Bool {
        items.count <= 100 && Set(items.map(\.id)).count == items.count
        && drawing.count <= WorkplacePrototypeBoardDocument.maxInkBlobBytes
        && contourDrawing.count <= WorkplacePrototypeBoardDocument.maxInkBlobBytes
        && items.allSatisfy({ $0.fits(width:width,height:height) })
        && (calibration.map { $0.valid && contains($0.pointA) && contains($0.pointB) } ?? true)
    }
    func contains(_ point: WorkplacePrototypeBoardPoint) -> Bool {
        point.finite && (0...width).contains(point.x) && (0...height).contains(point.y)
    }
    func transform(to target: Orientation) -> WorkplacePrototypeBoardTransform {
        let factor = min(target.width / width,target.height / height)
        return .init(scale:factor,offsetX:(target.width - width * factor) / 2,offsetY:(target.height - height * factor) / 2)
    }
    // UI must pass both PKDrawings transformed with transform(to:) in the same local edit.
    // Opaque ink is never silently left in the previous coordinate system by this API.
    @discardableResult mutating func changeOrientation(_ target: Orientation, drawing transformedDrawing: Data, contourDrawing transformedContour: Data) -> Bool {
        guard target != orientation else { return true }
        guard drawing.isEmpty || !transformedDrawing.isEmpty,
              contourDrawing.isEmpty || !transformedContour.isEmpty else { return false }
        let affine = transform(to:target)
        var next = self
        next.orientation = target; next.drawing = transformedDrawing; next.contourDrawing = transformedContour
        for i in next.items.indices {
            next.items[i].center = affine.apply(next.items[i].center)
            next.items[i].width *= affine.scale; next.items[i].height *= affine.scale
        }
        if var calibration = next.calibration {
            calibration.pointA = affine.apply(calibration.pointA); calibration.pointB = affine.apply(calibration.pointB)
            // Same user-confirmed real length; unitsPerMetre changes with the drawing scale.
            next.calibration = calibration
        }
        guard next.valid else { return false }; self = next; return true
    }
    @discardableResult mutating func acceptProposal(_ proposal: WorkplacePrototypeBoardProposal) -> Bool {
        guard proposal.pageID == id, proposal.sourceContourDrawing == contourDrawing,
              let wall = proposal.wallItem, wall.fits(width:width,height:height) else { return false }
        var next = self; next.items.append(wall)
        guard next.valid else { return false }; self = next; return true
    }
}
struct WorkplacePrototypeBoardDocument: Codable, Equatable, Sendable {
    static let maxPages = 12
    static let maxInkBlobBytes = 512 * 1024
    static let maxTotalInkBytes = 1024 * 1024
    static let maxPhotoBytes = 256 * 1024
    static let maxTotalPhotoBytes = 1024 * 1024
    static let maxArchiveBytes = 4 * 1024 * 1024
    var version = 1
    var pages: [WorkplacePrototypeBoardPage]
    var selectedPageID: UUID
    init() { let page = WorkplacePrototypeBoardPage(); pages = [page]; selectedPageID = page.id }
    var capacityIssue: WorkplacePrototypeBoardCapacityIssue? {
        let items = pages.flatMap(\.items)
        let blobs = pages.flatMap { [$0.drawing,$0.contourDrawing] } + items.compactMap(\.sourceContourDrawing)
        if blobs.contains(where: { $0.count > Self.maxInkBlobBytes }) || blobs.reduce(0, { $0 + $1.count }) > Self.maxTotalInkBytes { return .inkLimit }
        let photos = items.compactMap(\.photoData)
        if items.filter({ $0.kind == .image }).count > 16 || photos.contains(where: { $0.count > Self.maxPhotoBytes })
            || photos.reduce(0, { $0 + $1.count }) > Self.maxTotalPhotoBytes { return .photoLimit }
        return nil
    }
    var valid: Bool {
        guard capacityIssue == nil, version == 1, (1...Self.maxPages).contains(pages.count), pages.allSatisfy(\.valid),
              Set(pages.map(\.id)).count == pages.count, pages.contains(where: { $0.id == selectedPageID }) else { return false }
        let items = pages.flatMap(\.items)
        let inkBytes = pages.reduce(0) { $0 + $1.drawing.count + $1.contourDrawing.count }
            + items.reduce(0) { $0 + ($1.sourceContourDrawing?.count ?? 0) }
        return items.count <= 400 && Set(items.map(\.id)).count == items.count
            && items.filter({ $0.kind == .image }).count <= 16
            && items.reduce(0, { $0 + ($1.photoData?.count ?? 0) }) <= Self.maxTotalPhotoBytes
            && inkBytes <= Self.maxTotalInkBytes
    }
    @discardableResult mutating func addPage(orientation: WorkplacePrototypeBoardPage.Orientation = .portrait) -> UUID? {
        let page = WorkplacePrototypeBoardPage(orientation:orientation)
        var next = self; next.pages.append(page); next.selectedPageID = page.id
        guard next.valid else { return nil }; self = next; return page.id
    }
    @discardableResult mutating func duplicatePage(id: UUID) -> UUID? {
        guard let index = pages.firstIndex(where: { $0.id == id }) else { return nil }
        var copy = pages[index]; copy.id = UUID()
        for i in copy.items.indices { copy.items[i].id = UUID() }
        var next = self; next.pages.insert(copy,at:index + 1); next.selectedPageID = copy.id
        guard next.valid else { return nil }; self = next; return copy.id
    }
    @discardableResult mutating func deletePage(id: UUID) -> Bool {
        guard pages.count > 1, let index = pages.firstIndex(where: { $0.id == id }) else { return false }
        pages.remove(at:index)
        if selectedPageID == id { selectedPageID = pages[min(index,pages.count - 1)].id }
        return true
    }
    @discardableResult mutating func movePage(id: UUID, to index: Int) -> Bool {
        guard pages.indices.contains(index), let old = pages.firstIndex(where: { $0.id == id }) else { return false }
        let page = pages.remove(at:old); pages.insert(page,at:index); return true
    }
}
struct WorkplacePrototypeBoardProposal: Codable, Equatable, Identifiable, Sendable {
    var id = UUID()
    let pageID: UUID
    let points: [WorkplacePrototypeBoardPoint]
    let sourceContourDrawing: Data
    var wallItem: WorkplacePrototypeBoardItem? {
        guard (3...64).contains(points.count), !sourceContourDrawing.isEmpty,
              points.allSatisfy(\.finite), abs(WorkplacePrototypeBoardGeometry.area(points)) >= 256,
              !WorkplacePrototypeBoardGeometry.selfIntersects(points),
              let minX = points.map(\.x).min(), let maxX = points.map(\.x).max(),
              let minY = points.map(\.y).min(), let maxY = points.map(\.y).max(), maxX - minX >= 4, maxY - minY >= 4 else { return nil }
        return .init(id:id,kind:.wall,center:.init(x:(minX + maxX) / 2,y:(minY + maxY) / 2),width:maxX - minX,height:maxY - minY,
                     polygon:points.map { .init(x:($0.x - minX) / (maxX - minX),y:($0.y - minY) / (maxY - minY)) },sourceContourDrawing:sourceContourDrawing)
    }
}
enum WorkplacePrototypeBoardGeometry {
    enum Error: String, Swift.Error, Equatable, Sendable {
        case invalidPoints, tooManyPoints, openContour, tooSmall, selfIntersecting, tooComplex, missingInk
        var titleKey: String {
            switch self {
            case .invalidPoints: return "wpBoardOutlineInvalid"
            case .tooManyPoints: return "wpBoardOutlineTooMany"
            case .openContour: return "wpBoardOutlineOpen"
            case .tooSmall: return "wpBoardOutlineSmall"
            case .selfIntersecting: return "wpBoardOutlineCrossing"
            case .tooComplex: return "wpBoardOutlineComplex"
            case .missingInk: return "wpBoardOutlineMissingInk"
            }
        }
    }
    static func propose(points input: [WorkplacePrototypeBoardPoint], sourceContourDrawing: Data, page: WorkplacePrototypeBoardPage) throws -> WorkplacePrototypeBoardProposal {
        guard !sourceContourDrawing.isEmpty, sourceContourDrawing.count <= WorkplacePrototypeBoardDocument.maxInkBlobBytes else { throw Error.missingInk }
        guard input.count <= 2048 else { throw Error.tooManyPoints }
        guard input.count >= 4, input.allSatisfy(page.contains) else { throw Error.invalidPoints }
        var points: [WorkplacePrototypeBoardPoint] = []
        for point in input where points.last.map({ $0.distance(to:point) > 0.25 }) ?? true { points.append(point) }
        guard points.count >= 4, let first = points.first, let last = points.last else { throw Error.tooSmall }
        guard first.distance(to:last) <= 24 else { throw Error.openContour }
        if first.distance(to:last) <= 0.25 { points.removeLast() }
        guard points.count >= 3 else { throw Error.tooSmall }
        guard !selfIntersects(points) else { throw Error.selfIntersecting }
        points.append(points[0])
        points = simplify(points,tolerance:8)
        if points.last == points.first { points.removeLast() }
        guard points.count <= 64 else { throw Error.tooComplex }
        guard points.count >= 3 else { throw Error.tooSmall }
        points = orthogonalized(points)
        guard points.allSatisfy(page.contains), !selfIntersects(points) else { throw Error.selfIntersecting }
        guard abs(area(points)) >= 256,
              points.indices.allSatisfy({ points[$0].distance(to:points[($0 + 1) % points.count]) >= 4 }) else { throw Error.tooSmall }
        return .init(pageID:page.id,points:points,sourceContourDrawing:sourceContourDrawing)
    }
    static func area(_ points: [WorkplacePrototypeBoardPoint]) -> Double {
        guard points.count >= 3 else { return 0 }
        return points.indices.reduce(0) { sum, i in
            let next = points[(i + 1) % points.count]
            return sum + points[i].x * next.y - next.x * points[i].y
        } / 2
    }
    static func selfIntersects(_ points: [WorkplacePrototypeBoardPoint]) -> Bool {
        guard points.count >= 3 else { return true }
        for i in points.indices {
            let a = points[i], b = points[(i + 1) % points.count]
            for j in points.indices where j > i + 1 && !(i == 0 && j == points.count - 1) {
                if intersects(a,b,points[j],points[(j + 1) % points.count]) { return true }
            }
        }
        return false
    }
    private static func intersects(_ a: WorkplacePrototypeBoardPoint,_ b: WorkplacePrototypeBoardPoint,_ c: WorkplacePrototypeBoardPoint,_ d: WorkplacePrototypeBoardPoint) -> Bool {
        func cross(_ p: WorkplacePrototypeBoardPoint,_ q: WorkplacePrototypeBoardPoint,_ r: WorkplacePrototypeBoardPoint) -> Double { (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) }
        func on(_ p: WorkplacePrototypeBoardPoint,_ q: WorkplacePrototypeBoardPoint,_ r: WorkplacePrototypeBoardPoint) -> Bool {
            q.x >= min(p.x,r.x) - 0.000001 && q.x <= max(p.x,r.x) + 0.000001 && q.y >= min(p.y,r.y) - 0.000001 && q.y <= max(p.y,r.y) + 0.000001
        }
        let abC = cross(a,b,c), abD = cross(a,b,d), cdA = cross(c,d,a), cdB = cross(c,d,b)
        if (abC > 0 && abD < 0 || abC < 0 && abD > 0) && (cdA > 0 && cdB < 0 || cdA < 0 && cdB > 0) { return true }
        return abs(abC) < 0.000001 && on(a,c,b) || abs(abD) < 0.000001 && on(a,d,b)
            || abs(cdA) < 0.000001 && on(c,a,d) || abs(cdB) < 0.000001 && on(c,b,d)
    }
    private static func simplify(_ points: [WorkplacePrototypeBoardPoint], tolerance: Double) -> [WorkplacePrototypeBoardPoint] {
        // Iterative RDP avoids recursive stack growth on an adversarial zigzag.
        guard points.count > 2 else { return points }
        var keep: Set<Int> = [0,points.count - 1], stack = [(0,points.count - 1)]
        while let (start,end) = stack.popLast() {
            guard end > start + 1 else { continue }
            let a = points[start], b = points[end], dx = b.x - a.x, dy = b.y - a.y, squared = dx * dx + dy * dy
            var furthest = start, maximum = 0.0
            for i in (start + 1)..<end {
                let t = squared == 0 ? 0 : max(0,min(1,((points[i].x - a.x) * dx + (points[i].y - a.y) * dy) / squared))
                let distance = hypot(points[i].x - a.x - t * dx,points[i].y - a.y - t * dy)
                if distance > maximum { maximum = distance; furthest = i }
            }
            if maximum > tolerance { keep.insert(furthest); stack.append((start,furthest)); stack.append((furthest,end)) }
        }
        return keep.sorted().map { points[$0] }
    }
    private static func orthogonalized(_ points: [WorkplacePrototypeBoardPoint]) -> [WorkplacePrototypeBoardPoint] {
        var xGroups = Array(points.indices), yGroups = Array(points.indices)
        func join(_ groups: inout [Int],_ a: Int,_ b: Int) {
            let from = groups[b], to = groups[a]
            for i in groups.indices where groups[i] == from { groups[i] = to }
        }
        let threshold = tan(12 * Double.pi / 180)
        for i in points.indices {
            let j = (i + 1) % points.count, dx = abs(points[j].x - points[i].x), dy = abs(points[j].y - points[i].y)
            if dx > 0 && dy <= threshold * dx { join(&yGroups,i,j) }
            else if dy > 0 && dx <= threshold * dy { join(&xGroups,i,j) }
        }
        return points.indices.map { i in
            let xs = points.indices.filter { xGroups[$0] == xGroups[i] }, ys = points.indices.filter { yGroups[$0] == yGroups[i] }
            return .init(x:xs.reduce(0) { $0 + points[$1].x } / Double(xs.count),y:ys.reduce(0) { $0 + points[$1].y } / Double(ys.count))
        }
    }
}
#endif

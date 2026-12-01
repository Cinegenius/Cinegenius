import Foundation
#if canImport(ImageIO) && canImport(PDFKit)
import ImageIO
import PDFKit
#endif

public struct WorkplaceLocation: Codable, Equatable, Identifiable, Sendable {
    public let id: UUID
    public let title: String
    public let city: String
}
public struct WorkplaceAccount: Codable, Equatable, Sendable {
    public let accountID: String
    public let locations: [WorkplaceLocation]
    public let limited: Bool
    public func validate() throws {
        guard accountID.range(of: "^user_[a-zA-Z0-9]{1,128}$", options: .regularExpression) != nil,
              locations.count <= 200, Set(locations.map(\.id)).count == locations.count,
              locations.allSatisfy({ !$0.title.isEmpty && $0.title.count <= 200 && $0.city.count <= 320 }) else { throw PlanError.invalidArchive }
    }
    public func permits(_ record: SavedFloorPlan) -> Bool {
        record.ownerID == accountID && (record.locationID == nil || locations.contains { $0.id == record.locationID })
    }
}

public enum PlanObjectKind: String, Codable, CaseIterable, Sendable {
    case table, chair, sofa, bed, cabinet, outlet, threePhaseOutlet, lightSwitch, fuseBox, coldWater, hotWater, drain, sink, toilet, camera, filmLight
    case door, doubleDoor, slidingDoor, window, opening, stairs, column, partitionWall, radiator, shower, bathtub, fridge, stove
    case washerDryer, dishwasher, oven, fireplace, television
    case panelLight, lightStand, molton, equipmentBox, cameraCrane, dollyStraight, dollyCurved, steadicam, gimbal, drone
    // Additive schematic equipment markers; original44 raw IDs stay unchanged.
    case ledTube, softboxLight, lanternLight, diffusionFrame, bounceReflector, flag, boomStand, cameraTripod, shoulderRig, cameraMonitor, cameraDolly, cameraSlider
    // Additive, manually planned outdoor markers and geometry. Existing56 IDs remain unchanged.
    case animalDog, animalCat, animalHorse, animalCow, animalSheep, animalBird, outdoorTree, outdoorHedge, outdoorRock, vehicleCar, vehicleVan, powerGenerator, powerDistributor, productionTent, productionGate, personMarker, manualWind, cableRoute, fenceRoute, movementPath, areaZone
    // Additive schematic mobile units. Existing77 raw IDs are unchanged.
    case makeupVehicle="filmMakeupVehicle",costumeVehicle="filmCostumeVehicle",toiletVehicle="filmToiletVehicle",boomLift="filmBoomLift",scissorLift="filmScissorLift"
    // Additive production transport and planning-only stunt/SFX area. Existing82 IDs stay unchanged.
    case productionMotorhome="filmProductionMotorhome",cateringTruck="filmCateringTruck",baseTruck="filmBaseTruck",gripTruck="filmGripTruck",lightingTruck="filmLightingTruck",cameraTruck="filmCameraTruck",soundVehicle="filmSoundVehicle",artTruck="filmArtTruck",propsVehicle="filmPropsVehicle",castTrailer="filmCastTrailer",crewMinibus="filmCrewMinibus",sfxVehicle="filmSFXVehicle"
    case safetyArea="filmSafetyArea"
    // Schematic planning symbols only; no effect operation or clearance is inferred.
    case crashMarker="filmCrashMarker",landingMat="filmLandingMat",explosionMarker="filmExplosionMarker",fireMarker="filmFireMarker",smokeMarker="filmSmokeMarker",rainMarker="filmRainMarker",assemblyPoint="filmAssemblyPoint"
    // Additive furniture and manually placed utility symbols; previous102 IDs retain their meaning.
    case roundTable,ovalTable,standingTable,coffeeTable,armchair,bench,stool,shelf,cableBridge,groundingPoint
    // Additive street and exterior planning symbols; no surveyed dimensions or connection assessment.
    case streetLamp,doubleStreetLamp,wallLight,trafficLight,trafficSign,bollard,roadBarrier,trafficCone,parkBench,trashBin,bikeRack,busStop,parkingMeter,manhole,hydrant,outdoorTap,powerBollard,fountain,parasol,planter
    public var requiresCatalogV2Feature:Bool { [.roundTable,.ovalTable,.standingTable,.coffeeTable,.armchair,.bench,.stool,.shelf,.cableBridge,.groundingPoint,.streetLamp,.doubleStreetLamp,.wallLight,.trafficLight,.trafficSign,.bollard,.roadBarrier,.trafficCone,.parkBench,.trashBin,.bikeRack,.busStop,.parkingMeter,.manhole,.hydrant,.outdoorTap,.powerBollard,.fountain,.parasol,.planter].contains(self) }
    public var isCircularFurniture:Bool { [.roundTable,.standingTable,.stool].contains(self) }
    public static var stuntMarkerKinds:[Self] {[
        .crashMarker,.landingMat,.explosionMarker,.fireMarker,.smokeMarker,.rainMarker,.assemblyPoint
    ]}
    public var isStuntMarker:Bool {Self.stuntMarkerKinds.contains(self)}
    public var requiresProductionPlanningFeature:Bool {
        [.productionMotorhome,.cateringTruck,.baseTruck,.gripTruck,.lightingTruck,.cameraTruck,.soundVehicle,.artTruck,.propsVehicle,.castTrailer,.crewMinibus,.sfxVehicle,.safetyArea].contains(self)
    }
    public var group: String {
        switch self {
        case .roundTable,.ovalTable,.standingTable,.coffeeTable,.armchair,.bench,.stool,.shelf:return "furniture"
        case .cableBridge,.groundingPoint,.powerBollard:return "power"
        case .hydrant,.outdoorTap:return "water"
        case .wallLight:return "film"
        case .streetLamp,.doubleStreetLamp,.trafficLight,.trafficSign,.bollard,.roadBarrier,.trafficCone,.parkBench,.trashBin,.bikeRack,.busStop,.parkingMeter,.manhole,.fountain,.parasol,.planter:return "outdoor"
        case .crashMarker,.landingMat,.explosionMarker,.fireMarker,.smokeMarker,.rainMarker,.assemblyPoint:return "outdoor"
        case .productionMotorhome,.cateringTruck,.baseTruck,.gripTruck,.lightingTruck,.cameraTruck,.soundVehicle,.artTruck,.propsVehicle,.castTrailer,.crewMinibus,.sfxVehicle,.safetyArea:return "outdoor"
        case .makeupVehicle,.costumeVehicle,.toiletVehicle,.boomLift,.scissorLift: return "outdoor"
        case .animalDog, .animalCat, .animalHorse, .animalCow, .animalSheep, .animalBird, .outdoorTree, .outdoorHedge, .outdoorRock, .vehicleCar, .vehicleVan, .productionTent, .productionGate, .personMarker, .manualWind, .cableRoute, .fenceRoute, .movementPath, .areaZone: return "outdoor"
        case .table, .chair, .sofa, .bed, .cabinet, .fridge, .stove, .washerDryer, .dishwasher, .oven, .fireplace, .television: return "furniture"
        case .door, .doubleDoor, .slidingDoor, .window, .opening, .stairs, .column, .partitionWall, .radiator: return "structure"
        case .outlet, .threePhaseOutlet, .lightSwitch, .fuseBox, .powerGenerator, .powerDistributor: return "power"
        case .coldWater, .hotWater, .drain, .sink, .toilet, .shower, .bathtub: return "water"
        case .camera, .filmLight, .panelLight, .lightStand, .molton, .equipmentBox, .cameraCrane, .dollyStraight, .dollyCurved, .steadicam, .gimbal, .drone, .ledTube, .softboxLight, .lanternLight, .diffusionFrame, .bounceReflector, .flag, .boomStand, .cameraTripod, .shoulderRig, .cameraMonitor, .cameraDolly, .cameraSlider: return "film"
        }
    }
    public var isOutdoor: Bool { [.cableBridge,.groundingPoint,.streetLamp,.doubleStreetLamp,.wallLight,.trafficLight,.trafficSign,.bollard,.roadBarrier,.trafficCone,.parkBench,.trashBin,.bikeRack,.busStop,.parkingMeter,.manhole,.hydrant,.outdoorTap,.powerBollard,.fountain,.parasol,.planter].contains(self) || isStuntMarker || requiresProductionPlanningFeature || [.makeupVehicle,.costumeVehicle,.toiletVehicle,.boomLift,.scissorLift,.animalDog,.animalCat,.animalHorse,.animalCow,.animalSheep,.animalBird,.outdoorTree,.outdoorHedge,.outdoorRock,.vehicleCar,.vehicleVan,.powerGenerator,.powerDistributor,.productionTent,.productionGate,.personMarker,.manualWind,.cableRoute,.fenceRoute,.movementPath,.areaZone].contains(self) }
    public var geometryKind: PlanGeometryKind? {
        switch self {
        case .cableRoute,.fenceRoute,.movementPath:return .polyline
        case .areaZone:return .polygon
        default:return nil
        }
    }
    public var isOutdoorMarker: Bool { isOutdoor && geometryKind == nil }
    public var isLighting: Bool { [.wallLight,.filmLight,.panelLight,.lightStand,.molton,.equipmentBox,.ledTube,.softboxLight,.lanternLight,.diffusionFrame,.bounceReflector,.flag,.boomStand].contains(self) }
    public var isCamera: Bool { [.camera,.cameraCrane,.dollyStraight,.dollyCurved,.steadicam,.gimbal,.drone,.cameraTripod,.shoulderRig,.cameraMonitor,.cameraDolly,.cameraSlider].contains(self) }
    public var supportsFieldOfView: Bool { [.camera,.cameraCrane,.steadicam,.gimbal,.drone,.cameraTripod,.shoulderRig].contains(self) }
    public var isRail: Bool { self == .dollyStraight || self == .dollyCurved }
    public var isSanitary: Bool {
        switch self {
        case .sink, .toilet, .shower, .bathtub, .coldWater, .hotWater, .drain: return true
        default: return false
        }
    }
    public var supportsOpening: Bool {
        switch self {
        case .door, .doubleDoor, .slidingDoor, .window: return true
        default: return false
        }
    }
    public var dimensions: (Double, Double) {
        switch self {
        // Drawing-symbol sizes, never measured stunt equipment or effect extents.
        case .crashMarker:return (1.5,1)
        case .landingMat:return (1.4,0.9)
        case .explosionMarker:return (1.2,1.2)
        case .fireMarker,.assemblyPoint:return (1,1)
        case .smokeMarker,.rainMarker:return (1.3,1)
        case .makeupVehicle,.costumeVehicle,.toiletVehicle,.boomLift,.scissorLift:return (1,1) // Schematic marker units, never a measured vehicle footprint.
        case .cableRoute,.fenceRoute,.movementPath:return (3,0.05)
        case .areaZone:return (3,2)
        case .safetyArea:return (3,3)
        case .productionMotorhome,.cateringTruck,.baseTruck,.gripTruck,.lightingTruck,.cameraTruck,.soundVehicle,.artTruck,.propsVehicle,.castTrailer,.crewMinibus,.sfxVehicle:return (1,1) // Schematic markers, not measured vehicle dimensions.
        case .animalDog,.animalCat,.animalHorse,.animalCow,.animalSheep,.animalBird,.outdoorTree,.outdoorHedge,.outdoorRock,.vehicleCar,.vehicleVan,.powerGenerator,.powerDistributor,.productionTent,.productionGate,.personMarker,.manualWind:return (1,1) // Schematic plan marker, never a measured footprint.
        case .roundTable:return (1.2,1.2)
        case .ovalTable:return (1.8,1)
        case .standingTable:return (0.8,0.8)
        case .coffeeTable:return (1.1,0.6)
        case .armchair:return (0.85,0.85)
        case .bench:return (1.5,0.5)
        case .stool:return (0.4,0.4)
        case .shelf:return (1.2,0.35)
        case .cableBridge,.groundingPoint,.streetLamp,.doubleStreetLamp,.wallLight,.trafficLight,.trafficSign,.bollard,.roadBarrier,.trafficCone,.parkBench,.trashBin,.bikeRack,.busStop,.parkingMeter,.manhole,.hydrant,.outdoorTap,.powerBollard,.fountain,.parasol,.planter:return (1,1) // Schematic marker, not a surveyed installation.
        case .table: return (1.6, 0.8)
        case .chair: return (0.5, 0.5)
        case .sofa: return (2.0, 0.9)
        case .bed: return (1.6, 2.0)
        case .cabinet: return (1.0, 0.6)
        case .door: return (0.9, 0.9)
        case .doubleDoor: return (1.6, 0.8)
        case .slidingDoor: return (1.6, 0.12)
        case .window: return (1.2, 0.15)
        case .opening: return (1.0, 0.15)
        case .stairs: return (1.0, 3.0)
        case .column: return (0.4, 0.4)
        case .partitionWall: return (2.0, 0.12)
        case .radiator: return (1.0, 0.2)
        case .shower: return (0.9, 0.9)
        case .bathtub: return (0.75, 1.7)
        case .fridge: return (0.6, 0.65)
        case .stove: return (0.6, 0.6)
        case .washerDryer: return (0.6, 0.65)
        case .dishwasher, .oven: return (0.6, 0.6)
        case .fireplace: return (1.2, 0.5)
        case .television: return (1.2, 0.15)
        case .sink: return (0.6, 0.5)
        case .toilet: return (0.4, 0.7)
        case .camera, .filmLight, .steadicam, .gimbal, .drone: return (0.6, 0.6)
        case .panelLight: return (0.8,0.2)
        case .lightStand: return (0.7,0.7)
        case .molton: return (2,0.08)
        case .equipmentBox: return (0.8,0.5)
        case .cameraCrane: return (3,0.8)
        case .dollyStraight: return (3,0.8)
        case .dollyCurved: return (3,1.5)
        case .ledTube, .softboxLight, .lanternLight, .diffusionFrame, .bounceReflector, .flag, .boomStand, .cameraTripod, .shoulderRig, .cameraMonitor, .cameraDolly, .cameraSlider:
            return (1,1) // Schematic marker units, never an equipment measurement.
        default: return (0.2, 0.2) // Plan markers, not surveyed installation sizes.
        }
    }
    public var symbol: String {
        switch self {
        case .crashMarker:return "car.2"
        case .landingMat:return "rectangle.stack"
        case .explosionMarker:return "burst"
        case .fireMarker:return "flame"
        case .smokeMarker:return "smoke"
        case .rainMarker:return "cloud.rain"
        case .assemblyPoint:return "person.3"
        case .productionMotorhome,.castTrailer:return "bus"
        case .cateringTruck:return "fork.knife"
        case .baseTruck,.gripTruck,.artTruck,.propsVehicle:return "truck.box"
        case .lightingTruck:return "lightbulb"
        case .cameraTruck:return "camera"
        case .soundVehicle:return "speaker.wave.2"
        case .crewMinibus:return "bus"
        case .sfxVehicle:return "sparkles"
        case .safetyArea:return "exclamationmark.triangle"
        case .makeupVehicle:return "sparkles"
        case .costumeVehicle:return "tshirt"
        case .toiletVehicle:return "toilet"
        case .boomLift:return "arrow.up.right"
        case .scissorLift:return "arrow.up.and.down"
        case .animalDog,.animalCat,.animalHorse,.animalCow,.animalSheep:return "pawprint"
        case .animalBird:return "bird"
        case .outdoorTree,.outdoorHedge:return "leaf"
        case .outdoorRock:return "mountain.2"
        case .vehicleCar,.vehicleVan:return "car"
        case .powerGenerator,.powerDistributor:return "bolt"
        case .productionTent:return "tent"
        case .productionGate:return "arrow.right.to.line"
        case .personMarker:return "person"
        case .manualWind:return "wind"
        case .cableRoute,.fenceRoute,.movementPath:return "line.diagonal"
        case .areaZone:return "rectangle.dashed"
        case .roundTable,.ovalTable,.standingTable,.coffeeTable:return "table.furniture"
        case .armchair:return "chair.lounge"
        case .bench:return "chair"
        case .stool:return "circle"
        case .shelf:return "books.vertical"
        case .cableBridge:return "rectangle.split.3x1"
        case .groundingPoint:return "arrow.down.to.line"
        case .streetLamp:return "lightbulb"
        case .doubleStreetLamp:return "lightbulb.2"
        case .wallLight:return "lightbulb"
        case .trafficLight:return "circle.grid.3x1"
        case .trafficSign:return "signpost.right"
        case .bollard:return "rectangle.portrait"
        case .roadBarrier:return "rectangle.split.3x1"
        case .trafficCone:return "cone"
        case .parkBench:return "chair"
        case .trashBin:return "trash"
        case .bikeRack:return "bicycle"
        case .busStop:return "bus"
        case .parkingMeter:return "parkingsign"
        case .manhole:return "circle.grid.cross"
        case .hydrant:return "drop"
        case .outdoorTap:return "spigot"
        case .powerBollard:return "powerplug"
        case .fountain:return "drop.circle"
        case .parasol:return "umbrella"
        case .planter:return "leaf"
        case .table: return "table.furniture"
        case .chair: return "chair"
        case .sofa: return "sofa"
        case .bed: return "bed.double"
        case .cabinet: return "cabinet"
        case .door: return "door.left.hand.open"
        case .doubleDoor: return "rectangle.split.2x1"
        case .slidingDoor: return "arrow.left.and.right.square"
        case .window: return "rectangle.split.2x2"
        case .opening: return "rectangle.dashed"
        case .stairs: return "stairs"
        case .column: return "rectangle.portrait.fill"
        case .partitionWall: return "rectangle.fill"
        case .radiator: return "thermometer"
        case .shower: return "shower"
        case .bathtub: return "bathtub"
        case .fridge: return "refrigerator"
        case .stove: return "stove"
        case .washerDryer: return "washer"
        case .dishwasher: return "dishwasher"
        case .oven: return "oven"
        case .fireplace: return "fireplace"
        case .television: return "tv"
        case .outlet, .threePhaseOutlet: return "powerplug"
        case .lightSwitch: return "switch.2"
        case .fuseBox: return "bolt.square"
        case .coldWater, .hotWater: return "drop"
        case .drain: return "arrow.down.circle"
        case .sink: return "sink"
        case .toilet: return "toilet"
        case .camera: return "video"
        case .filmLight: return "light.max"
        case .panelLight: return "light.panel"
        case .lightStand: return "camera.metering.center.weighted"
        case .molton: return "rectangle.split.3x1"
        case .equipmentBox: return "shippingbox"
        case .cameraCrane: return "arrow.up.right"
        case .dollyStraight: return "tram"
        case .dollyCurved: return "point.topleft.down.to.point.bottomright.curvepath"
        case .steadicam: return "figure.walk"
        case .gimbal: return "gyroscope"
        case .drone: return "airplane"
        case .ledTube: return "minus"
        case .softboxLight, .lanternLight: return "light.max"
        case .diffusionFrame, .bounceReflector: return "rectangle"
        case .flag: return "flag"
        case .boomStand: return "arrow.up.right"
        case .cameraTripod: return "camera"
        case .shoulderRig: return "video"
        case .cameraMonitor: return "display"
        case .cameraDolly: return "camera.on.rectangle"
        case .cameraSlider: return "arrow.left.and.right"
        }
    }
}

public enum PlanOpeningStyle: String, Codable, CaseIterable, Sendable {
    case unspecified, leftHinged, rightHinged, doubleHinged, sliding, tilt, fixed
}

public struct PlanObject: Codable, Equatable, Identifiable, Sendable {
    public var filmEquipment:FilmPlanEquipment? = nil
    public var geometry:PlanObjectGeometry?
    public var id: UUID
    public var kind: PlanObjectKind
    public var center: PlanPoint
    public var width: Double
    public var depth: Double
    public var rotation: Double
    public var label: String
    public var note: String
    public var isHidden = false
    public var sourceID: UUID?
    public var openingStyle: PlanOpeningStyle
    public var openingReversed = false
    public var fieldOfView = 60.0
    public init(id: UUID = UUID(), kind: PlanObjectKind, center: PlanPoint) {
        self.id = id; self.kind = kind; self.center = center
        if let shape=kind.geometryKind {
            let points:[PlanPoint] = shape == .polyline ? [.init(-0.5,0),.init(0.5,0)] : [.init(-0.5,-0.5),.init(0.5,-0.5),.init(0.5,0.5),.init(-0.5,0.5)]
            geometry=try? PlanObjectGeometry(kind:shape,points:points)
        }
        (width, depth) = kind.dimensions; rotation = 0; label = ""; note = ""
        switch kind {
        case .door: openingStyle = .leftHinged
        case .doubleDoor: openingStyle = .doubleHinged
        case .slidingDoor: openingStyle = .sliding
        default: openingStyle = .unspecified
        }
    }
    /// A manually placed planning circle; never a calculated safety clearance or a room.
    public static func safetyArea(center:PlanPoint,radius:Double,label:String="") throws -> PlanObject {
        guard radius.isFinite else{throw PlanError.invalidGeometry}
        var result=PlanObject(kind:.safetyArea,center:center)
        result.width=radius*2;result.depth=result.width;result.label=label
        guard result.valid else{throw PlanError.invalidGeometry}
        return result
    }
    /// Existing v1 paths connect the supplied points in order. Crossings remain
    /// legal; no corner, segment, dimension or measurement is invented.
    public static func connectedPath(kind:PlanObjectKind,points:[PlanPoint],label:String="") throws -> PlanObject {
        guard kind == .cableRoute || kind == .movementPath else{throw PlanError.invalidGeometry}
        let fit=try PlanObjectGeometry.fitting(points,kind:.polyline)
        var result=PlanObject(kind:kind,center:fit.center)
        result.geometry=fit.geometry;result.width=fit.width;result.depth=fit.depth;result.label=label
        guard result.valid else{throw PlanError.invalidGeometry}
        return result
    }
    /// One cable specification applies to every segment of this one path.
    public static func cableRoute(points:[PlanPoint],settings:FilmPlanCableSettings = .init(),label:String="") throws -> PlanObject {
        guard settings.valid else{throw PlanError.invalidGeometry}
        var result=try connectedPath(kind:.cableRoute,points:points,label:label)
        result.filmEquipment=FilmPlanEquipment(cable:settings).normalized
        guard result.valid else{throw PlanError.invalidGeometry}
        return result
    }
    /// An explicitly closed manual planning polygon; never a room or an
    /// automatically calculated safety clearance. The first point is not repeated.
    public static func safetyArea(points:[PlanPoint],label:String="") throws -> PlanObject {
        let fit=try PlanObjectGeometry.fitting(points,kind:.polygon)
        var result=PlanObject(kind:.safetyArea,center:fit.center)
        result.geometry=fit.geometry;result.width=fit.width;result.depth=fit.depth;result.label=label
        guard result.valid else{throw PlanError.invalidGeometry}
        return result
    }
    public var isSafetyCircle:Bool {kind == .safetyArea && geometry == nil}
    public var isSafetyPolygon:Bool {kind == .safetyArea && geometry?.kind == .polygon}
    public func safetyAreaContains(_ point:PlanPoint,tolerance:Double=0)->Bool {
        guard kind == .safetyArea,valid,point.valid,tolerance.isFinite,tolerance>=0 else{return false}
        if let geometry {
            return geometry.hitTest(point,center:center,width:width,depth:depth,rotationDegrees:rotation,tolerance:tolerance)
        }
        return hypot(point.x-center.x,point.z-center.z)<=width/2+tolerance
    }
    private enum CodingKeys: String, CodingKey {
        case id, kind, center, width, depth, rotation, label, note, isHidden, sourceID, openingStyle, openingReversed, fieldOfView, geometry, filmEquipment
    }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(UUID.self, forKey: .id); kind = try c.decode(PlanObjectKind.self, forKey: .kind)
        center = try c.decode(PlanPoint.self, forKey: .center)
        width = try c.decode(Double.self, forKey: .width); depth = try c.decode(Double.self, forKey: .depth)
        rotation = try c.decode(Double.self, forKey: .rotation)
        label = try c.decode(String.self, forKey: .label); note = try c.decode(String.self, forKey: .note)
        isHidden = try c.decodeIfPresent(Bool.self, forKey: .isHidden) ?? false
        sourceID = try c.decodeIfPresent(UUID.self, forKey: .sourceID)
        openingStyle = try c.decodeIfPresent(PlanOpeningStyle.self, forKey: .openingStyle) ?? .unspecified
        openingReversed = try c.decodeIfPresent(Bool.self, forKey: .openingReversed) ?? false
        fieldOfView = try c.decodeIfPresent(Double.self, forKey: .fieldOfView) ?? 60
        geometry = try c.decodeIfPresent(PlanObjectGeometry.self,forKey:.geometry)
        filmEquipment=try c.decodeIfPresent(FilmPlanEquipment.self,forKey:.filmEquipment)
    }
    public var valid: Bool {
        let base =         center.valid && width.isFinite && depth.isFinite && rotation.isFinite
        && (0.05...100).contains(width) && (0.05...100).contains(depth)
        && abs(rotation) <= 36000 && label.count <= 100 && note.count <= 500
        && fieldOfView.isFinite && (1...179).contains(fieldOfView)
        guard base,filmEquipment?.isValid(for:kind) ?? true else{return false}
        if kind.isOutdoor && sourceID != nil{return false}
        if kind.isCircularFurniture && width != depth{return false}
        if kind == .safetyArea {
            guard let geometry else{return width == depth}
            return geometry.kind == .polygon && geometry.valid && geometryPoints.count == geometry.points.count
        }
        guard let expected=kind.geometryKind else{return geometry == nil}
        guard let geometry,geometry.kind == expected,geometry.valid else{return false}
        return geometryPoints.count == geometry.points.count
    }
    public var geometryPoints:[PlanPoint] {
        geometry?.worldPoints(center:center,width:width,depth:depth,rotationDegrees:rotation) ?? []
    }
    /// Fit real vertices without changing the four resize-handle corners.
    public var extentPoints:[PlanPoint] {geometry == nil ? corners:geometryPoints}
    public func replacingVertex(_ index:Int,with worldPoint:PlanPoint)throws->PlanObject {
        var points=geometryPoints
        guard points.indices.contains(index),worldPoint.valid else{throw PlanError.invalidGeometry}
        points[index]=worldPoint;return try refittingGeometry(points)
    }
    public func insertingVertex(after index:Int)throws->PlanObject {
        guard let geometry,geometry.points.count<64,geometry.points.indices.contains(index) else{throw PlanError.invalidGeometry}
        var points=geometryPoints
        let edge=geometry.kind == .polyline ? min(index,points.count-2):index
        let next=(edge+1)%points.count,a=points[edge],b=points[next]
        points.insert(.init((a.x+b.x)/2,(a.z+b.z)/2),at:edge+1)
        return try refittingGeometry(points)
    }
    public func removingVertex(at index:Int)throws->PlanObject {
        var points=geometryPoints
        guard points.indices.contains(index) else{throw PlanError.invalidGeometry}
        points.remove(at:index);return try refittingGeometry(points)
    }
    private func refittingGeometry(_ points:[PlanPoint])throws->PlanObject {
        guard valid,let geometry else{throw PlanError.invalidGeometry}
        let r=rotation * .pi/180,c=cos(r),s=sin(r)
        let local=points.map{p in PlanPoint((p.x-center.x)*c+(p.z-center.z)*s,-(p.x-center.x)*s+(p.z-center.z)*c)}
        let fit=try PlanObjectGeometry.fitting(local,kind:geometry.kind)
        var value=self;value.geometry=fit.geometry;value.width=fit.width;value.depth=fit.depth
        value.center=PlanPoint(center.x+fit.center.x*c-fit.center.z*s,center.z+fit.center.x*s+fit.center.z*c)
        guard value.valid else{throw PlanError.invalidGeometry};return value
    }
    private var drawingOffset: PlanPoint {
        guard kind.supportsOpening, [.leftHinged, .rightHinged, .doubleHinged].contains(openingStyle) else { return PlanPoint(0, 0) }
        let angle = rotation * .pi / 180
        let distance = (openingReversed ? -depth : depth) / 2
        return PlanPoint(-sin(angle) * distance, cos(angle) * distance)
    }
    /// Hinged openings retain their threshold at `center`; their footprint lies on the opening side.
    public var drawingCenter: PlanPoint {
        let offset = drawingOffset
        return PlanPoint(center.x + offset.x, center.z + offset.z)
    }
    public var corners: [PlanPoint] {
        let r = rotation * .pi / 180
        let origin = drawingCenter
        return [(-1.0,-1.0),(1,-1),(1,1),(-1,1)].map { x,z in
            let a = x * width/2, b = z * depth/2
            return PlanPoint(origin.x + a*cos(r)-b*sin(r), origin.z + a*sin(r)+b*cos(r))
        }
    }

    /// Returns a translated copy; displacement is in the plan's metre-based axes.
    public func moved(by displacement: PlanPoint) throws -> PlanObject {
        guard valid, displacement.x.isFinite, displacement.z.isFinite else { throw PlanError.invalidGeometry }
        var result = self
        result.center = PlanPoint(center.x + displacement.x, center.z + displacement.z)
        guard result.valid else { throw PlanError.invalidGeometry }
        return result
    }

    /// Displacement is relative to this copy's starting corner, in plan axes.
    /// The opposite corner stays fixed, even when the dragged corner crosses it.
    public func resized(corner: Int, by displacement: PlanPoint) throws -> PlanObject {
        guard valid, (0..<4).contains(corner), displacement.x.isFinite, displacement.z.isFinite else { throw PlanError.invalidGeometry }
        guard displacement.x != 0 || displacement.z != 0 else { return self }
        let signs = [(-1.0, -1.0), (1, -1), (1, 1), (-1, 1)]
        let (sx, sz) = signs[corner]
        let angle = rotation * .pi / 180
        let c = cos(angle), s = sin(angle)
        let localX = displacement.x * c + displacement.z * s
        let localZ = -displacement.x * s + displacement.z * c
        let proposedWidth = width + sx * localX, proposedDepth = depth + sz * localZ
        guard proposedWidth.isFinite, proposedDepth.isFinite else { throw PlanError.invalidGeometry }
        var result = self
        if isSafetyCircle || kind.isCircularFurniture {
            let diameter=min(100,max(0.05,width+(sx*localX+sz*localZ)/2))
            result.width=diameter;result.depth=diameter
        } else {
            result.width = min(100, max(0.05, proposedWidth))
            result.depth = min(100, max(0.05, proposedDepth))
        }
        let anchor = corners[(corner + 2) % 4]
        let halfX = sx * result.width / 2, halfZ = sz * result.depth / 2
        let boundingCenter = PlanPoint(anchor.x + halfX * c - halfZ * s,
                                       anchor.z + halfX * s + halfZ * c)
        let offset = result.drawingOffset
        result.center = PlanPoint(boundingCenter.x - offset.x, boundingCenter.z - offset.z)
        guard result.valid else { throw PlanError.invalidGeometry }
        return result
    }

    /// Returns a copy with a finite rotation normalized to 0..<360 degrees.
    public func rotated(by degrees: Double) throws -> PlanObject {
        guard valid, degrees.isFinite else { throw PlanError.invalidGeometry }
        var result = self
        let sum = rotation.truncatingRemainder(dividingBy: 360) + degrees.truncatingRemainder(dividingBy: 360)
        let normalized = sum.truncatingRemainder(dividingBy: 360)
        let positive = normalized < 0 ? normalized + 360 : normalized
        // A negative sub-ulp remainder can round up to exactly 360 when added.
        result.rotation = positive >= 360 || positive == 0 ? 0 : positive
        guard result.valid else { throw PlanError.invalidGeometry }
        return result
    }
}

public enum PlanContentPreset: String, Codable, CaseIterable, Sendable {
    case all, structure, sanitary, custom
}

public enum PlanLocationType: String, Codable, CaseIterable, Sendable {
    case unspecified, home, office, hospitality, hotel, retail, industrial, studio, outdoor

    /// Catalog suggestions only; choosing a context never changes existing objects.
    public var suggestedKinds: Set<PlanObjectKind> {
        let suggested: Set<PlanObjectKind>
        switch self {
        case .unspecified: return Set(PlanObjectKind.allCases)
        case .home:
            suggested = [.table, .chair, .sofa, .bed, .cabinet, .fridge, .stove, .oven,
                         .washerDryer, .dishwasher, .fireplace, .television, .sink, .toilet,
                         .shower, .bathtub, .coldWater, .hotWater, .drain, .outlet, .lightSwitch, .fuseBox]
        case .office:
            suggested = [.table, .chair, .sofa, .cabinet, .fridge, .dishwasher, .television,
                         .sink, .toilet, .coldWater, .hotWater, .drain, .outlet, .lightSwitch, .fuseBox]
        case .hospitality:
            suggested = [.table, .chair, .sofa, .cabinet, .fridge, .stove, .oven, .dishwasher,
                         .sink, .toilet, .coldWater, .hotWater, .drain, .outlet, .threePhaseOutlet, .lightSwitch, .fuseBox]
        case .hotel:
            suggested = [.table, .chair, .sofa, .bed, .cabinet, .fridge, .television, .washerDryer,
                         .sink, .toilet, .shower, .bathtub, .coldWater, .hotWater, .drain,
                         .outlet, .lightSwitch, .fuseBox]
        case .retail:
            suggested = [.table, .chair, .cabinet, .fridge, .television, .sink, .toilet,
                         .coldWater, .hotWater, .drain, .outlet, .threePhaseOutlet, .lightSwitch, .fuseBox]
        case .industrial:
            suggested = [.table, .chair, .cabinet, .washerDryer, .sink, .toilet, .shower,
                         .coldWater, .hotWater, .drain, .outlet, .threePhaseOutlet, .lightSwitch, .fuseBox]
        case .studio:
            suggested = [.table, .chair, .sofa, .cabinet, .fridge, .television, .camera, .filmLight,
                         .sink, .toilet, .coldWater, .hotWater, .drain, .outlet, .threePhaseOutlet, .lightSwitch, .fuseBox]
        case .outdoor:
            suggested = [.table, .chair, .sofa, .camera, .filmLight, .outlet, .threePhaseOutlet,
                         .lightSwitch, .fuseBox, .coldWater, .drain]
        }
        return suggested.union(PlanObjectKind.allCases.filter { $0.group == "structure" })
    }
}

public extension Array where Element == PlanObject {
    /// Changes visibility only. Custom selections combine matching kinds and groups.
    /// Applying `.all` restores visibility without changing any object or source geometry.
    func applying(_ preset: PlanContentPreset, customKinds: Set<PlanObjectKind> = [], customGroups: Set<String> = []) -> [PlanObject] {
        map { object in
            var result = object
            switch preset {
            case .all: result.isHidden = false
            case .structure: result.isHidden = object.kind.group != "structure"
            case .sanitary: result.isHidden = !object.kind.isSanitary
            case .custom: result.isHidden = !customKinds.contains(object.kind) && !customGroups.contains(object.kind.group)
            }
            return result
        }
    }
}

/// View state only. Panning and zooming never change metre-based source geometry.
public struct PlanViewport: Equatable, Sendable {
    public var zoom = 1.0
    public var rotation = 0.0
    public var offset = PlanPoint(0, 0)
    public init() {}
}
public struct PlanTransform: Sendable {
    public let center: PlanPoint
    public let scale: Double
    public let origin: PlanPoint
    public let rotation: Double
    public init(plan: FloorPlan, width: Double, height: Double, viewport: PlanViewport = PlanViewport(), extraPoints: [PlanPoint] = [], rotationDegrees: Double = 0) {
        let angle = viewport.rotation + rotationDegrees * .pi / 180
        rotation = angle
        let extra = extraPoints.map { $0.rotated(angle) }
        let points = plan.drawingPoints(rotation: rotation) + extra
        let minX = points.map(\.x).min() ?? 0, maxX = points.map(\.x).max() ?? 1
        let minZ = points.map(\.z).min() ?? 0, maxZ = points.map(\.z).max() ?? 1
        center = PlanPoint((minX+maxX)/2, (minZ+maxZ)/2)
        scale = max(0.001, min((width-76)/max(0.1,maxX-minX), (height-76)/max(0.1,maxZ-minZ))) * min(8, max(0.3, viewport.zoom))
        origin = PlanPoint(width/2 + viewport.offset.x, height/2 + viewport.offset.z)
    }
    public func screen(_ p: PlanPoint) -> PlanPoint {
        PlanPoint(origin.x + (p.x*cos(rotation)-p.z*sin(rotation)-center.x)*scale,
                  origin.z + (p.x*sin(rotation)+p.z*cos(rotation)-center.z)*scale)
    }
    public func world(_ p: PlanPoint) -> PlanPoint {
        let x = (p.x-origin.x)/scale+center.x, z = (p.z-origin.z)/scale+center.z
        return PlanPoint(x*cos(rotation)+z*sin(rotation), -x*sin(rotation)+z*cos(rotation))
    }
}

public struct PlanEditHistory {
    public private(set) var objects: [PlanObject] = []
    public private(set) var rotationDegrees = 0.0
    public private(set) var editorState = PlanEditorState()
    private struct State { let objects: [PlanObject]; let rotationDegrees: Double; let editorState: PlanEditorState }
    private var past: [State] = []
    private var future: [State] = []
    public init(_ objects: [PlanObject] = [], rotationDegrees: Double = 0, editorState: PlanEditorState = PlanEditorState()) {
        self.editorState = editorState
        self.objects = objects
        self.rotationDegrees = Self.normalizedRotation(rotationDegrees) ?? 0
    }
    public static func normalizedRotation(_ degrees: Double) -> Double? {
        guard degrees.isFinite else { return nil }
        let remainder = degrees.truncatingRemainder(dividingBy:360)
        let result = remainder < 0 ? remainder+360 : remainder
        return result == 0 || result >= 360 ? 0 : result
    }
    private var state: State { State(objects:objects,rotationDegrees:rotationDegrees,editorState:editorState) }
    public var canUndo: Bool { !past.isEmpty }
    public var canRedo: Bool { !future.isEmpty }
    public mutating func apply(_ value: [PlanObject], rotationDegrees degrees: Double? = nil, editorState proposedState: PlanEditorState? = nil) throws {
        let metadata = proposedState ?? editorState
        guard metadata.valid else { throw PlanError.invalidGeometry }
        guard value.count <= 200, value.allSatisfy(\.valid), Set(value.map(\.id)).count == value.count,
              Set(value.map(\.id)).isDisjoint(with: metadata.roomIDs),
              metadata.sketchGroup.map({ group in !value.contains(where: { $0.id == group.id }) }) ?? true,
              let angle = Self.normalizedRotation(degrees ?? rotationDegrees) else { throw PlanError.invalidGeometry }
        guard objects != value || rotationDegrees != angle || editorState != metadata else { return }
        past.append(state); if past.count > 50 { past.removeFirst() }
        future = []; objects = value; rotationDegrees = angle; editorState = metadata
    }
    public mutating func rotate(to degrees: Double) throws { try apply(objects,rotationDegrees:degrees) }
    public mutating func undo() { if let value = past.popLast() { future.append(state); objects = value.objects; rotationDegrees = value.rotationDegrees; editorState = value.editorState } }
    public mutating func redo() { if let value = future.popLast() { past.append(state); objects = value.objects; rotationDegrees = value.rotationDegrees; editorState = value.editorState } }
}

/// Original document bytes stay separate from the measured source and from all editable objects.
public struct PlanTemplateLayer: Codable, Equatable, Identifiable, Sendable {
    public var id = UUID()
    public var name: String
    public var originalData: Data
    public var isPDF: Bool
    public var page = 0
    public var pixelWidth: Double
    public var pixelHeight: Double
    public var center: PlanPoint
    /// Display width before calibration is deliberately not a measured length.
    public var displayWidth = 5.0
    public var rotation = 0.0
    public var opacity = 0.5
    public var locked = true
    public var hidden = false
    public var calibrationStart: PlanPoint?
    public var calibrationEnd: PlanPoint?
    public var knownLength: Double?
    public init(name: String, originalData: Data, isPDF: Bool, pixelWidth: Double, pixelHeight: Double, center: PlanPoint) {
        self.name = name; self.originalData = originalData; self.isPDF = isPDF
        self.pixelWidth = pixelWidth; self.pixelHeight = pixelHeight; self.center = center
    }
    public var displayDepth: Double { displayWidth * pixelHeight / pixelWidth }
    public var calibrated: Bool { knownLength != nil }
    public var corners: [PlanPoint] {
        [PlanPoint(-displayWidth/2,-displayDepth/2),PlanPoint(displayWidth/2,-displayDepth/2),PlanPoint(displayWidth/2,displayDepth/2),PlanPoint(-displayWidth/2,displayDepth/2)].map {
            let p = $0.rotated(rotation * .pi / 180); return PlanPoint(center.x+p.x,center.z+p.z)
        }
    }
    public mutating func calibrate(from a: PlanPoint, to b: PlanPoint, metres: Double) throws {
        guard Self.normalized(a), Self.normalized(b), metres.isFinite, (0.01...1000).contains(metres) else { throw PlanError.invalidGeometry }
        let fraction = hypot(b.x-a.x,(b.z-a.z)*pixelHeight/pixelWidth)
        guard fraction > 0.0001 else { throw PlanError.invalidGeometry }
        let width = metres/fraction
        guard width.isFinite, (0.05...1000).contains(width) else { throw PlanError.invalidGeometry }
        displayWidth = width; calibrationStart = a; calibrationEnd = b; knownLength = metres
    }
    private static func normalized(_ p: PlanPoint) -> Bool { p.valid && (0...1).contains(p.x) && (0...1).contains(p.z) }
    public var valid: Bool {
        !name.isEmpty && name.count <= 200 && !originalData.isEmpty && originalData.count <= 12_000_000
        && pixelWidth.isFinite && pixelHeight.isFinite && (1...30000).contains(pixelWidth) && (1...30000).contains(pixelHeight)
        && pixelWidth*pixelHeight <= 80_000_000 && center.valid && (0.05...1000).contains(displayWidth)
        && displayDepth.isFinite && displayDepth <= 2000 && rotation.isFinite && abs(rotation) <= 36000
        && opacity.isFinite && (0...1).contains(opacity) && (0..<1000).contains(page)
        && ((knownLength == nil && calibrationStart == nil && calibrationEnd == nil)
            || (knownLength?.isFinite == true && (0.01...1000).contains(knownLength ?? 0)
                && calibrationStart.map(Self.normalized) == true && calibrationEnd.map(Self.normalized) == true
                && hypot((calibrationEnd?.x ?? 0)-(calibrationStart?.x ?? 0),(calibrationEnd?.z ?? 0)-(calibrationStart?.z ?? 0)) > 0.0001
                && abs(displayWidth*hypot((calibrationEnd?.x ?? 0)-(calibrationStart?.x ?? 0),((calibrationEnd?.z ?? 0)-(calibrationStart?.z ?? 0))*pixelHeight/pixelWidth)-(knownLength ?? 0)) < 0.00001))
    }
}

public struct PlanShot: Codable, Equatable, Identifiable, Sendable {
    public var id = UUID()
    public var cameraObjectID: UUID
    public var title: String
    public var note = ""
    /// nil preserves the original, ungrouped shot list without migration.
    public var listID: UUID?
    public init(cameraObjectID: UUID, title: String, listID: UUID? = nil) { self.cameraObjectID = cameraObjectID; self.title = title; self.listID = listID }
    public var valid: Bool { !title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && title.count <= 100 && note.count <= 500 }
    private enum CodingKeys:String,CodingKey,CaseIterable {case id,cameraObjectID,title,note,listID}
    private struct Key:CodingKey {
        var stringValue:String;var intValue:Int?{nil}
        init?(stringValue:String){self.stringValue=stringValue};init?(intValue:Int){return nil}
    }
    public init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        id=try c.decode(UUID.self,forKey:.id);cameraObjectID=try c.decode(UUID.self,forKey:.cameraObjectID)
        title=try c.decode(String.self,forKey:.title);note=try c.decode(String.self,forKey:.note)
        listID=try c.decodeIfPresent(UUID.self,forKey:.listID)
        if c.contains(.listID) {
            guard valid,Set(try decoder.container(keyedBy:Key.self).allKeys.map(\.stringValue)).isSubset(of:Set(CodingKeys.allCases.map(\.rawValue))) else{throw PlanError.invalidArchive}
        }
    }
}
public struct PlanShotList: Codable, Equatable, Identifiable, Sendable {
    public var id = UUID()
    public var title: String
    public init(title: String) { self.title = title.trimmingCharacters(in:.whitespacesAndNewlines) }
    public var valid: Bool {
        !title.isEmpty && title.count <= 100 && title == title.trimmingCharacters(in:.whitespacesAndNewlines)
            && !title.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains)
    }
    private enum CodingKeys:String,CodingKey,CaseIterable {case id,title}
    private struct Key:CodingKey {
        var stringValue:String;var intValue:Int?{nil}
        init?(stringValue:String){self.stringValue=stringValue};init?(intValue:Int){return nil}
    }
    public init(from decoder:Decoder)throws {
        guard Set(try decoder.container(keyedBy:Key.self).allKeys.map(\.stringValue)).isSubset(of:Set(CodingKeys.allCases.map(\.rawValue))) else{throw PlanError.invalidArchive}
        let c=try decoder.container(keyedBy:CodingKeys.self)
        id=try c.decode(UUID.self,forKey:.id);title=try c.decode(String.self,forKey:.title)
        guard valid else{throw PlanError.invalidArchive}
    }
}
public struct PlanSunSettings: Codable, Equatable, Sendable {
    public var instant: Date
    public var latitude: Double
    public var longitude: Double
    public var timeZoneID: String
    /// Clockwise angle from the plan's top (-Z) to geographic north, independent of viewport rotation.
    public var trueNorthDegrees: Double
    public var visible = true
    /// Optional world-space observation point. Older plans decode it as nil.
    /// It has the plan's coordinate units, including an explicitly unscaled sketch.
    public var anchor: PlanPoint?
    /// One raw drawing point linked to exactly this sketch group, never a second
    /// world-point copy. Resolving through the group preserves later calibration.
    public var sketchAnchor: PlanSolarSketchAnchor?
    public init(instant: Date, latitude: Double, longitude: Double, timeZoneID: String, trueNorthDegrees: Double, anchor: PlanPoint? = nil, sketchAnchor: PlanSolarSketchAnchor? = nil) {
        self.instant = instant; self.latitude = latitude; self.longitude = longitude
        self.timeZoneID = timeZoneID; self.trueNorthDegrees = trueNorthDegrees
        self.anchor = anchor
        self.sketchAnchor = sketchAnchor
    }
    public var valid: Bool {
        instant.timeIntervalSince1970.isFinite && latitude.isFinite && (-90...90).contains(latitude)
        && longitude.isFinite && (-180...180).contains(longitude)
        && timeZoneID.contains("/") && TimeZone.knownTimeZoneIdentifiers.contains(timeZoneID)
        && trueNorthDegrees.isFinite && (0..<360).contains(trueNorthDegrees)
        && (anchor == nil || anchor?.valid == true)
        && (sketchAnchor == nil || sketchAnchor?.valid == true) && (anchor == nil || sketchAnchor == nil)
        && (1901...2099).contains(Calendar(identifier:.gregorian).component(.year,from:instant))
    }
    public var position: PlanSolarPosition? { valid ? PlanSolarPosition.calculate(instant:instant,latitude:latitude,longitude:longitude) : nil }
}
public struct PlanEditorState: Codable, Equatable, Sendable {
    public var templates: [PlanTemplateLayer] = []
    public var sun: PlanSunSettings?
    public var trueNorthDegrees: Double?
    public var shots: [PlanShot] = []
    public var shotLists: [PlanShotList] = []
    public var rooms: [PlanRoom] = []
    public var sketchGroup: PlanRoomSketchGroup?
    public init() {}
    private enum CodingKeys:String,CodingKey,CaseIterable {case templates,sun,trueNorthDegrees,shots,shotLists,rooms,sketchGroup}
    private struct AnyKey:CodingKey {
        let stringValue:String;var intValue:Int?{nil}
        init?(stringValue:String){self.stringValue=stringValue}
        init?(intValue:Int){return nil}
    }
    public init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        templates=try c.decode([PlanTemplateLayer].self,forKey:.templates)
        sun=try c.decodeIfPresent(PlanSunSettings.self,forKey:.sun)
        trueNorthDegrees=try c.decodeIfPresent(Double.self,forKey:.trueNorthDegrees)
        shots=try c.decode([PlanShot].self,forKey:.shots)
        shotLists=try c.decodeIfPresent([PlanShotList].self,forKey:.shotLists) ?? []
        if c.contains(.shotLists) || shots.contains(where:{$0.listID != nil}) {
            guard Set(try decoder.container(keyedBy:AnyKey.self).allKeys.map(\.stringValue)).isSubset(of:Set(CodingKeys.allCases.map(\.rawValue))) else{throw PlanError.invalidArchive}
        }
        rooms=try c.decodeIfPresent([PlanRoom].self,forKey:.rooms) ?? []
        if c.contains(.sketchGroup) {
            guard Set(try decoder.container(keyedBy:AnyKey.self).allKeys.map(\.stringValue)).isSubset(of:Set(CodingKeys.allCases.map(\.rawValue))) else{throw PlanError.invalidArchive}
            sketchGroup=try c.decode(PlanRoomSketchGroup.self,forKey:.sketchGroup)
        } else {sketchGroup=nil}
        if !shotLists.isEmpty || shots.contains(where:{$0.listID != nil}) {guard valid else{throw PlanError.invalidArchive}}
    }
    public func encode(to encoder:Encoder)throws {
        var c=encoder.container(keyedBy:CodingKeys.self)
        try c.encode(templates,forKey:.templates);try c.encodeIfPresent(sun,forKey:.sun)
        try c.encodeIfPresent(trueNorthDegrees,forKey:.trueNorthDegrees);try c.encode(shots,forKey:.shots)
        if !shotLists.isEmpty {try c.encode(shotLists,forKey:.shotLists)}
        if !rooms.isEmpty {try c.encode(rooms,forKey:.rooms)}
        try c.encodeIfPresent(sketchGroup,forKey:.sketchGroup)
    }
    public var valid: Bool {
        guard (try? PlanRoomLayout.validate(rooms)) != nil else{return false}
        if let group=sketchGroup {
            guard group.valid,roomCount<=50,Set(rooms.map(\.id)).isDisjoint(with:Set(group.rooms.map(\.id))),
                  !rooms.contains(where:{$0.id == group.id}) else{return false}
        }
        let listIDs=Set(shotLists.map(\.id)),shotIDs=Set(shots.map(\.id))
        guard shotLists.count <= 50,shotLists.allSatisfy(\.valid),listIDs.count == shotLists.count,
              listIDs.isDisjoint(with:shotIDs),shots.allSatisfy({$0.listID.map(listIDs.contains) ?? true}) else{return false}
        return templates.count <= 2 && templates.allSatisfy(\.valid) && Set(templates.map(\.id)).count == templates.count
        && templates.reduce(0,{$0+$1.originalData.count}) <= 12_000_000
        && (trueNorthDegrees == nil || (trueNorthDegrees?.isFinite == true && (0..<360).contains(trueNorthDegrees ?? -1)))
        && (sun == nil || sun?.valid == true) && shots.count <= 200 && shots.allSatisfy(\.valid) && Set(shots.map(\.id)).count == shots.count
    }
    public func shots(in listID:UUID?)->[PlanShot] {shots.filter{$0.listID == listID}}
    /// Value-returning mutations let the caller commit exactly one history frame.
    public func addingShotList(named name:String)throws->(state:Self,listID:UUID) {
        guard valid,shotLists.count < 50 else{throw PlanError.invalidArchive}
        var result=self,list=PlanShotList(title:name)
        let used=Set(shots.map(\.id)+shotLists.map(\.id))
        while used.contains(list.id) {list.id=UUID()}
        guard list.valid else{throw PlanError.invalidName}
        result.shotLists.append(list)
        guard result.valid else{throw PlanError.invalidArchive}
        return (result,list.id)
    }
    public func renamingShotList(_ id:UUID,named name:String)throws->Self {
        guard valid,let index=shotLists.firstIndex(where:{$0.id == id}) else{throw PlanError.invalidArchive}
        var result=self
        result.shotLists[index].title=name.trimmingCharacters(in:.whitespacesAndNewlines)
        guard result.shotLists[index].valid else{throw PlanError.invalidName}
        return result
    }
    /// Legacy shots stay ungrouped until the user explicitly names their list.
    public func namingDefaultShotList(_ name:String)throws->(state:Self,listID:UUID) {
        let addition=try addingShotList(named:name)
        var result=addition.state
        for index in result.shots.indices where result.shots[index].listID == nil {result.shots[index].listID=addition.listID}
        guard result.valid else{throw PlanError.invalidArchive}
        return (result,addition.listID)
    }
    public func duplicatingShotList(_ id:UUID?,named name:String)throws->(state:Self,listID:UUID) {
        guard valid,id == nil || shotLists.contains(where:{$0.id == id}),shots.count+shots(in:id).count <= 200 else{throw PlanError.invalidArchive}
        let addition=try addingShotList(named:name)
        var result=addition.state,used=Set(result.shots.map(\.id)+result.shotLists.map(\.id))
        let copies=shots(in:id).map {shot->PlanShot in
            var copy=shot
            repeat {copy.id=UUID()} while used.contains(copy.id)
            used.insert(copy.id);copy.listID=addition.listID
            return copy
        }
        result.shots.append(contentsOf:copies)
        guard result.valid else{throw PlanError.invalidArchive}
        return (result,addition.listID)
    }
}

/// NOAA fractional-year approximation, geometric centre of Sun; no refraction, terrain or weather.
/// Source: https://gml.noaa.gov/grad/solcalc/solareqns.PDF (accessed 22 November 2026).
public struct PlanSolarPosition: Equatable, Sendable {
    public let azimuth: Double // clockwise from geographic north
    public let elevation: Double // degrees above geometric horizon; negative means below it
    public static func calculate(instant: Date, latitude: Double, longitude: Double) -> PlanSolarPosition? {
        guard instant.timeIntervalSince1970.isFinite, latitude.isFinite, longitude.isFinite,
              (-90...90).contains(latitude), (-180...180).contains(longitude) else { return nil }
        var calendar = Calendar(identifier:.gregorian); calendar.timeZone = TimeZone(secondsFromGMT:0)!
        let year = calendar.component(.year,from:instant)
        guard (1901...2099).contains(year), let day = calendar.ordinality(of:.day,in:.year,for:instant),
              let days = calendar.range(of:.day,in:.year,for:instant)?.count else { return nil }
        let parts = calendar.dateComponents([.hour,.minute,.second],from:instant)
        let hour = Double(parts.hour ?? 0)+Double(parts.minute ?? 0)/60+Double(parts.second ?? 0)/3600
        let g = 2 * Double.pi / Double(days) * (Double(day)-1+(hour-12)/24)
        let equation = 229.18 * (0.000075+0.001868*cos(g)-0.032077*sin(g)-0.014615*cos(2*g)-0.040849*sin(2*g))
        let decl = 0.006918-0.399912*cos(g)+0.070257*sin(g)-0.006758*cos(2*g)+0.000907*sin(2*g)-0.002697*cos(3*g)+0.00148*sin(3*g)
        let minutes = ((hour*60+equation+4*longitude).truncatingRemainder(dividingBy:1440)+1440).truncatingRemainder(dividingBy:1440)
        let ha = (minutes/4-180) * .pi/180, lat = latitude * .pi/180
        let elevation = asin(min(1,max(-1,sin(lat)*sin(decl)+cos(lat)*cos(decl)*cos(ha)))) * 180 / .pi
        let az = atan2(sin(ha),cos(ha)*sin(lat)-tan(decl)*cos(lat)) * 180 / .pi+180
        return PlanSolarPosition(azimuth:az.truncatingRemainder(dividingBy:360),elevation:elevation)
    }
}

public extension PlanEditorState {
    /// A blank manual canvas supplies drawing units, never a confirmed metre reference.
    func safetyAreasHaveNoConfirmedScale(in plan:FloorPlan,objects:[PlanObject])->Bool {
        plan.source == .manual && plan.walls.isEmpty && rooms.isEmpty && sketchGroup?.calibration == nil
        && !templates.contains(where:{$0.calibrated && !$0.hidden}) && objects.contains(where:{$0.kind == .safetyArea && !$0.isHidden})
    }
}

/// Reduces finger/stylus samples to a closed, axis-snapped proposal. Only an explicit known length creates metre geometry.
public enum PlanSketchGeometry {
    /// Deterministic opposite-corner drawing, with no contour recognition or measured scale.
    public static func rectangle(from first: PlanPoint, to opposite: PlanPoint) -> [PlanPoint]? {
        guard first.valid,opposite.valid,abs(first.x-opposite.x)>0.0001,
              abs(first.z-opposite.z)>0.0001 else { return nil }
        let x0=min(first.x,opposite.x),x1=max(first.x,opposite.x)
        let z0=min(first.z,opposite.z),z1=max(first.z,opposite.z)
        return [PlanPoint(x0,z0),PlanPoint(x1,z0),PlanPoint(x1,z1),PlanPoint(x0,z1)]
    }
    private static func validContour(_ points: [PlanPoint]) -> Bool {
        guard (3...24).contains(points.count), points.allSatisfy(\.valid) else { return false }
        var twiceArea = 0.0
        func cross(_ a: PlanPoint, _ b: PlanPoint, _ p: PlanPoint) -> Double { (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x) }
        for i in points.indices {
            let a = points[i], b = points[(i+1)%points.count]
            guard hypot(b.x-a.x,b.z-a.z) > 0.0001 else { return false }
            twiceArea += a.x*b.z-b.x*a.z
            for j in points.indices where j > i+1 && !(i == 0 && j == points.count-1) {
                let c = points[j], d = points[(j+1)%points.count]
                let abC = cross(a,b,c), abD = cross(a,b,d), cdA = cross(c,d,a), cdB = cross(c,d,b)
                if abC*abD <= 0 && cdA*cdB <= 0 {
                    if max(min(a.x,b.x),min(c.x,d.x)) <= min(max(a.x,b.x),max(c.x,d.x))+0.000001 && max(min(a.z,b.z),min(c.z,d.z)) <= min(max(a.z,b.z),max(c.z,d.z))+0.000001 { return false }
                }
            }
        }
        return abs(twiceArea) > 0.00001
    }
    public static func proposal(_ samples: [PlanPoint]) -> [PlanPoint]? {
        guard samples.count >= 4, samples.count <= 10000, samples.allSatisfy(\.valid), let first = samples.first else { return nil }
        let minX = samples.map(\.x).min()!, maxX = samples.map(\.x).max()!, minZ = samples.map(\.z).min()!, maxZ = samples.map(\.z).max()!
        let diagonal = hypot(maxX-minX,maxZ-minZ)
        guard diagonal > 0.01, hypot(samples.last!.x-first.x,samples.last!.z-first.z) <= diagonal*0.25 else { return nil }
        func simplify(_ points: ArraySlice<PlanPoint>, _ tolerance: Double) -> [PlanPoint] {
            guard points.count > 2, let a = points.first, let b = points.last else { return Array(points) }
            let length = hypot(b.x-a.x,b.z-a.z)
            let candidates = points.dropFirst().dropLast()
            guard let index = candidates.indices.max(by: { i,j in
                func distance(_ p: PlanPoint) -> Double { length < 0.0001 ? hypot(p.x-a.x,p.z-a.z) : abs((b.x-a.x)*(a.z-p.z)-(a.x-p.x)*(b.z-a.z))/length }
                return distance(points[i]) < distance(points[j])
            }) else { return [a,b] }
            let p = points[index]
            let distance = length < 0.0001 ? hypot(p.x-a.x,p.z-a.z) : abs((b.x-a.x)*(a.z-p.z)-(a.x-p.x)*(b.z-a.z))/length
            if distance <= tolerance { return [a,b] }
            return Array(simplify(points[...index],tolerance).dropLast())+simplify(points[index...],tolerance)
        }
        var closed = samples; closed[closed.count-1] = first
        var result = simplify(closed[...],diagonal*0.035)
        if result.last == result.first { result.removeLast() }
        guard (3...24).contains(result.count) else { return nil }
        for i in 1..<result.count {
            let dx = result[i].x-result[i-1].x, dz = result[i].z-result[i-1].z
            if abs(dx) < abs(dz)*0.35 { result[i].x = result[i-1].x }
            else if abs(dz) < abs(dx)*0.35 { result[i].z = result[i-1].z }
        }
        let a = result[0], b = result[result.count-1]
        if abs(a.x-b.x) < abs(a.z-b.z)*0.35 { result[result.count-1].x = a.x }
        else if abs(a.z-b.z) < abs(a.x-b.x)*0.35 { result[result.count-1].z = a.z }
        return validContour(result) ? result : nil
    }
    public static func walls(_ points: [PlanPoint], knownFirstLength: Double, center: PlanPoint) throws -> [PlanObject] {
        guard validContour(points), knownFirstLength.isFinite,
              (0.05...100).contains(knownFirstLength), center.valid else { throw PlanError.invalidGeometry }
        let first = hypot(points[1].x-points[0].x,points[1].z-points[0].z)
        guard first > 0.0001 else { throw PlanError.invalidGeometry }
        let factor = knownFirstLength/first
        let cx = points.map(\.x).reduce(0,+)/Double(points.count), cz = points.map(\.z).reduce(0,+)/Double(points.count)
        let scaled = points.map { PlanPoint(($0.x-cx)*factor+center.x,($0.z-cz)*factor+center.z) }
        return try scaled.indices.map { i in
            let a = scaled[i], b = scaled[(i+1)%scaled.count]
            var object = PlanObject(kind:.partitionWall,center:PlanPoint((a.x+b.x)/2,(a.z+b.z)/2))
            object.width = hypot(b.x-a.x,b.z-a.z); object.rotation = atan2(b.z-a.z,b.x-a.x)*180 / .pi
            guard object.valid else { throw PlanError.invalidGeometry }; return object
        }
    }
}


#if canImport(ImageIO) && canImport(PDFKit)
/// Inspects container properties before any raster decode. Keeps the received file bytes verbatim.
public enum PlanTemplateImport {
    public static func layer(data: Data, name: String, isPDF: Bool, center: PlanPoint) throws -> PlanTemplateLayer {
        guard !data.isEmpty, data.count <= 12_000_000 else { throw PlanError.invalidArchive }
        let width: Double, height: Double
        if isPDF {
            guard let document = PDFDocument(data:data), !document.isLocked, let page = document.page(at:0) else { throw PlanError.invalidArchive }
            let bounds = page.bounds(for:.mediaBox); width = bounds.width; height = bounds.height
        } else {
            guard let source = CGImageSourceCreateWithData(data as CFData,nil),
                  let properties = CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [CFString:Any],
                  let w = properties[kCGImagePropertyPixelWidth] as? NSNumber, let h = properties[kCGImagePropertyPixelHeight] as? NSNumber else { throw PlanError.invalidArchive }
            let orientation = (properties[kCGImagePropertyOrientation] as? NSNumber)?.intValue ?? 1
            width = (5...8).contains(orientation) ? h.doubleValue : w.doubleValue
            height = (5...8).contains(orientation) ? w.doubleValue : h.doubleValue
        }
        let layer = PlanTemplateLayer(name:String(name.prefix(200)),originalData:data,isPDF:isPDF,pixelWidth:width,pixelHeight:height,center:center)
        guard layer.valid else { throw PlanError.invalidArchive }; return layer
    }
}
#endif

/// Presentation membership only. Does not alter persisted groups, visibility or rights.
public struct PlanCatalogSection:Equatable,Sendable {
    public let id:String
    public let titleKey:String
    public let kinds:[PlanObjectKind]
    public init(id:String,titleKey:String,kinds:[PlanObjectKind]) {self.id=id;self.titleKey=titleKey;self.kinds=kinds}
}
public enum PlanCatalogCategory:String,CaseIterable,Sendable {
    case structure,furniture,utilities,lighting,camera,outdoors,transport,planning
    public var titleKey:String { "floorCatalog"+rawValue.prefix(1).uppercased()+rawValue.dropFirst() }
    public var symbol:String {
        switch self {
        case .structure:return "house"
        case .furniture:return "chair"
        case .utilities:return "powerplug"
        case .lighting:return "lightbulb"
        case .camera:return "camera"
        case .outdoors:return "leaf"
        case .transport:return "truck.box"
        case .planning:return "mappin.and.ellipse"
        }
    }
    public var colorRGB:UInt32 {
        switch self {
        case .structure:return 0xB9C9DB
        case .furniture:return 0xDBB68C
        case .utilities:return 0xF2B45E
        case .lighting:return 0xF5D77F
        case .camera:return 0x8EB9EF
        case .outdoors:return 0x94C39B
        case .transport:return 0xE8A58B
        case .planning:return 0xC9A7DF
        }
    }
    public var sections:[PlanCatalogSection] {
        switch self {
        case .structure:return [
            .init(id:"openings",titleKey:"floorGroupOpenings",kinds:[.door,.doubleDoor,.slidingDoor,.window,.opening]),
            .init(id:"construction",titleKey:"floorGroupConstruction",kinds:[.stairs,.column,.partitionWall]),
        ]
        case .furniture:return [
            .init(id:"tables",titleKey:"floorGroupTables",kinds:[.table,.roundTable,.ovalTable,.standingTable,.coffeeTable]),
            .init(id:"seating",titleKey:"floorGroupSeating",kinds:[.chair,.sofa,.armchair,.bench,.stool]),
            .init(id:"storage",titleKey:"floorGroupStorage",kinds:[.bed,.cabinet,.fireplace,.television,.shelf]),
            .init(id:"kitchen",titleKey:"floorGroupKitchen",kinds:[.fridge,.stove,.washerDryer,.dishwasher,.oven]),
            .init(id:"bathroom",titleKey:"floorGroupBathroom",kinds:[.sink,.toilet,.shower,.bathtub]),
        ]
        case .utilities:return [
            .init(id:"electric",titleKey:"floorGroupElectric",kinds:[.outlet,.threePhaseOutlet,.lightSwitch,.fuseBox,.powerGenerator,.powerDistributor,.cableRoute,.cableBridge,.groundingPoint,.powerBollard]),
            .init(id:"water",titleKey:"floorGroupWater",kinds:[.coldWater,.hotWater,.drain,.hydrant,.outdoorTap]),
            .init(id:"heating",titleKey:"floorGroupHeating",kinds:[.radiator]),
        ]
        case .lighting:return [
            .init(id:"lamps",titleKey:"floorGroupLamps",kinds:[.filmLight,.panelLight,.ledTube,.softboxLight,.lanternLight,.wallLight]),
            .init(id:"shaping",titleKey:"floorGroupShaping",kinds:[.molton,.diffusionFrame,.bounceReflector,.flag]),
            .init(id:"stands",titleKey:"floorGroupStands",kinds:[.lightStand,.boomStand]),
        ]
        case .camera:return [
            .init(id:"rigs",titleKey:"floorGroupRigs",kinds:[.camera,.cameraTripod,.shoulderRig,.steadicam,.gimbal,.drone]),
            .init(id:"motion",titleKey:"floorGroupMotion",kinds:[.cameraCrane,.dollyStraight,.dollyCurved,.cameraDolly,.cameraSlider]),
            .init(id:"accessories",titleKey:"floorGroupAccessories",kinds:[.cameraMonitor]),
        ]
        case .outdoors:return [
            .init(id:"nature",titleKey:"floorGroupNature",kinds:[.outdoorTree,.outdoorHedge,.outdoorRock,.planter]),
            .init(id:"animals",titleKey:"floorGroupAnimals",kinds:[.animalDog,.animalCat,.animalHorse,.animalCow,.animalSheep,.animalBird]),
            .init(id:"grounds",titleKey:"floorGroupGrounds",kinds:[.fenceRoute,.productionGate,.parasol]),
            .init(id:"streets",titleKey:"floorGroupStreets",kinds:[.streetLamp,.doubleStreetLamp,.trafficLight,.trafficSign,.bollard,.roadBarrier,.trafficCone,.parkBench,.trashBin,.bikeRack,.busStop,.parkingMeter,.manhole,.fountain]),
        ]
        case .transport:return [
            .init(id:"vehicles",titleKey:"floorGroupVehicles",kinds:[.vehicleCar,.vehicleVan,.crewMinibus]),
            .init(id:"technical",titleKey:"floorGroupTechnical",kinds:[.baseTruck,.gripTruck,.lightingTruck,.cameraTruck,.soundVehicle,.artTruck,.propsVehicle,.sfxVehicle]),
            .init(id:"service",titleKey:"floorGroupService",kinds:[.makeupVehicle,.costumeVehicle,.toiletVehicle,.productionMotorhome,.cateringTruck,.castTrailer]),
            .init(id:"base",titleKey:"floorGroupBase",kinds:[.productionTent,.equipmentBox]),
            .init(id:"lifting",titleKey:"floorGroupLifting",kinds:[.boomLift,.scissorLift]),
        ]
        case .planning:return [
            .init(id:"orientation",titleKey:"floorGroupOrientation",kinds:[.personMarker,.movementPath,.manualWind,.areaZone]),
            .init(id:"safety",titleKey:"floorGroupSafety",kinds:[.safetyArea,.crashMarker,.landingMat,.assemblyPoint]),
            .init(id:"effects",titleKey:"floorGroupEffects",kinds:[.explosionMarker,.fireMarker,.smokeMarker,.rainMarker]),
        ]
        }
    }
    public var kinds:[PlanObjectKind] {sections.flatMap(\.kinds)}
    public static func category(for kind:PlanObjectKind)->Self? {allCases.first{$0.kinds.contains(kind)}}
    public func section(for kind:PlanObjectKind)->PlanCatalogSection? {sections.first{$0.kinds.contains(kind)}}
    /// A typed query searches the whole catalogue, regardless of the open category.
    /// Localized names, category and section labels participate; no network requests.
    public static func matching(query:String,category:Self?,sectionID:String?,locale:Locale,label:(String)->String)->[PlanObjectKind] {
        func folded(_ value:String)->String {value.folding(options:[.caseInsensitive,.diacriticInsensitive],locale:locale)}
        let words=folded(query).split(whereSeparator:{$0.isWhitespace}).map(String.init)
        let candidates=words.isEmpty ? (category.map{selected in selected.sections.filter{sectionID == nil || $0.id == sectionID}.flatMap(\.kinds)} ?? PlanObjectKind.allCases):PlanObjectKind.allCases
        return candidates.filter {kind in
            guard let group=Self.category(for:kind),let section=group.section(for:kind) else{return false}
            let text=folded([label(kind.rawValue),label(group.titleKey),label(section.titleKey)].joined(separator:" "))
            return words.allSatisfy{text.contains($0)}
        }.sorted {a,b in
            let order=label(a.rawValue).compare(label(b.rawValue),options:[.caseInsensitive,.diacriticInsensitive,.numeric],locale:locale)
            return order == .orderedSame ? a.rawValue < b.rawValue:order == .orderedAscending
        }
    }
}

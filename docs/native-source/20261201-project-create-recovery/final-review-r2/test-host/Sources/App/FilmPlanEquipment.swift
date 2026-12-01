import Foundation

/// User-selected planning metadata, never inferred from notes or a measurement.
public enum FilmPlanCableType:String,Codable,CaseIterable,Hashable,Sendable {case power,signal,data,custom}
public enum FilmPlanConnector:String,Codable,CaseIterable,Hashable,Sendable {case cee,schuko,powerlock,custom}
public enum FilmPlanCurrent:Int,Codable,CaseIterable,Hashable,Sendable {case a16=16,a32=32,a63=63,a125=125}
public enum FilmPlanVoltage:Int,Codable,CaseIterable,Hashable,Sendable {case v230=230,v400=400}
public enum FilmPlanLensType:String,Codable,CaseIterable,Hashable,Sendable {case prime,zoom,anamorphic}

/// User-selected display color only; never an electrical classification.
public enum FilmPlanCableColor:String,Codable,CaseIterable,Hashable,Sendable {
    case orange,blue,green,purple,red,gray
    public var titleKey:String {"floorCableColor"+rawValue.prefix(1).uppercased()+rawValue.dropFirst()}
    public func rgb(dark:Bool)->UInt32 {
        switch self {
        case .orange:return dark ? 0xF2A64B:0xB85D08
        case .blue:return dark ? 0x75B9F4:0x266FA8
        case .green:return dark ? 0x85CEA7:0x287250
        case .purple:return dark ? 0xC7A1E6:0x8251A6
        case .red:return dark ? 0xEF9193:0xB33840
        case .gray:return dark ? 0xB9C6D1:0x536575
        }
    }
}

private enum FilmPlanEquipmentCoding {
    struct Key:CodingKey {
        var stringValue:String;var intValue:Int?{nil}
        init?(stringValue:String){self.stringValue=stringValue}
        init?(intValue:Int){return nil}
    }
    static func check(_ decoder:Decoder,keys:[String])throws {
        let raw=try decoder.container(keyedBy:Key.self)
        guard Set(raw.allKeys.map(\.stringValue)).isSubset(of:Set(keys)) else{throw PlanError.invalidArchive}
    }
    static func text(_ value:String?)->Bool {
        guard let value else{return true}
        return !value.isEmpty && value.count<=100 && value == value.trimmingCharacters(in:.whitespacesAndNewlines)
            && !value.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains)
    }
}

/// Annotations only. No electrical rating/connection compatibility is inferred.
public struct FilmPlanCableSettings:Codable,Equatable,Sendable {
    public var type:FilmPlanCableType?
    public var customType:String?
    public var connector:FilmPlanConnector?
    public var customConnector:String?
    public var currentAmps:FilmPlanCurrent?
    public var voltage:FilmPlanVoltage?
    public var color:FilmPlanCableColor?
    public init(type:FilmPlanCableType?=nil,customType:String?=nil,connector:FilmPlanConnector?=nil,
                customConnector:String?=nil,currentAmps:FilmPlanCurrent?=nil,voltage:FilmPlanVoltage?=nil,color:FilmPlanCableColor?=nil) {
        self.type=type;self.customType=customType;self.connector=connector;self.customConnector=customConnector
        self.currentAmps=currentAmps;self.voltage=voltage;self.color=color
    }
    public var isEmpty:Bool {type==nil && customType==nil && connector==nil && customConnector==nil && currentAmps==nil && voltage==nil && color==nil}
    public var valid:Bool {
        FilmPlanEquipmentCoding.text(customType) && FilmPlanEquipmentCoding.text(customConnector)
            && (type == .custom ? customType != nil:customType == nil)
            && (connector == .custom ? customConnector != nil:customConnector == nil)
    }
    private enum CodingKeys:String,CodingKey,CaseIterable {case type,customType,connector,customConnector,currentAmps,voltage,color}
    public init(from decoder:Decoder)throws {
        try FilmPlanEquipmentCoding.check(decoder,keys:CodingKeys.allCases.map(\.rawValue))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        type=try c.decodeIfPresent(FilmPlanCableType.self,forKey:.type)
        customType=try c.decodeIfPresent(String.self,forKey:.customType)
        connector=try c.decodeIfPresent(FilmPlanConnector.self,forKey:.connector)
        customConnector=try c.decodeIfPresent(String.self,forKey:.customConnector)
        currentAmps=try c.decodeIfPresent(FilmPlanCurrent.self,forKey:.currentAmps)
        voltage=try c.decodeIfPresent(FilmPlanVoltage.self,forKey:.voltage)
        color=try c.decodeIfPresent(FilmPlanCableColor.self,forKey:.color)
        guard valid else{throw PlanError.invalidArchive}
    }
}

public struct FilmPlanCameraSettings:Codable,Equatable,Sendable {
    /// Stable series ID plus unchanged user-readable snapshot; nil means own entry.
    public var catalogID:String?
    public var manufacturer:String?
    public var series:String?
    public var focalLengthMM:Double?
    public var lensType:FilmPlanLensType?
    public var sensor:FilmPlanSensorSnapshot?
    /// nil preserves the existing manually planned angle.
    public var fovMode:FilmPlanFOVMode?
    public init(manufacturer:String?=nil,series:String?=nil,catalogID:String?=nil,
                focalLengthMM:Double?=nil,lensType:FilmPlanLensType?=nil,
                sensor:FilmPlanSensorSnapshot?=nil,fovMode:FilmPlanFOVMode?=nil) {
        self.manufacturer=manufacturer;self.series=series;self.catalogID=catalogID
        self.focalLengthMM=focalLengthMM;self.lensType=lensType;self.sensor=sensor;self.fovMode=fovMode
    }
    public var isEmpty:Bool {catalogID==nil && manufacturer==nil && series==nil && focalLengthMM==nil && lensType==nil && sensor==nil && fovMode==nil}
    public var valid:Bool {
        guard FilmPlanEquipmentCoding.text(manufacturer),FilmPlanEquipmentCoding.text(series),
              series == nil || manufacturer != nil,
              sensor?.valid ?? true, fovMode == nil || opticalFieldOfView != nil,
              focalLengthMM.map({$0.isFinite && (1...2000).contains($0)}) ?? true else{return false}
        guard let catalogID else{return true}
        guard catalogID.range(of:"^[a-z0-9][a-z0-9-]{0,99}$",options:.regularExpression) != nil,
              manufacturer != nil,series != nil else{return false}
        // Preserve unknown future catalog IDs and their bounded snapshots as own
        // entries. Never silently map to the nearest lens or overwrite a name.
        guard let selected=FilmPlanLensCatalog.lookup(catalogID) else{return true}
        return manufacturer == selected.manufacturer && series == selected.title
            && (focalLengthMM.map(selected.focalLengthsMM.contains) ?? true)
            && (lensType == nil || lensType == .prime)
    }
    private enum CodingKeys:String,CodingKey,CaseIterable {case catalogID,manufacturer,series,focalLengthMM,lensType,sensor,fovMode}
    public init(from decoder:Decoder)throws {
        try FilmPlanEquipmentCoding.check(decoder,keys:CodingKeys.allCases.map(\.rawValue))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        catalogID=try c.decodeIfPresent(String.self,forKey:.catalogID)
        manufacturer=try c.decodeIfPresent(String.self,forKey:.manufacturer)
        series=try c.decodeIfPresent(String.self,forKey:.series)
        focalLengthMM=try c.decodeIfPresent(Double.self,forKey:.focalLengthMM)
        lensType=try c.decodeIfPresent(FilmPlanLensType.self,forKey:.lensType)
        sensor=try c.decodeIfPresent(FilmPlanSensorSnapshot.self,forKey:.sensor)
        fovMode=try c.decodeIfPresent(FilmPlanFOVMode.self,forKey:.fovMode)
        guard valid else{throw PlanError.invalidArchive}
    }
}

/// Optional per-object envelope. Camera optics only affect FOV after explicit selection.
public struct FilmPlanEquipment:Codable,Equatable,Sendable {
    public let version:Int
    public var cable:FilmPlanCableSettings?
    public var camera:FilmPlanCameraSettings?
    public var craneArmLengthMetres:Double?
    public init(cable:FilmPlanCableSettings?=nil,camera:FilmPlanCameraSettings?=nil,craneArmLengthMetres:Double?=nil) {
        version=1;self.cable=cable;self.camera=camera;self.craneArmLengthMetres=craneArmLengthMetres
    }
    public var isEmpty:Bool {(cable?.isEmpty ?? true) && (camera?.isEmpty ?? true) && craneArmLengthMetres==nil}
    public var normalized:Self? {
        var result=self
        if result.cable?.isEmpty == true {result.cable=nil}
        if result.camera?.isEmpty == true {result.camera=nil}
        return result.isEmpty ? nil:result
    }
    public var valid:Bool {
        version==1 && (cable?.valid ?? true) && (camera?.valid ?? true)
            && (craneArmLengthMetres.map({$0.isFinite && (0.1...100).contains($0)}) ?? true)
    }
    public func isValid(for kind:PlanObjectKind)->Bool {
        valid && (cable==nil || kind.supportsFilmCableSettings)
            && (camera==nil || kind.supportsFilmCameraSettings)
            && (craneArmLengthMetres==nil || kind.supportsFilmCraneSettings)
    }
    public func validate(for kind:PlanObjectKind)throws {guard isValid(for:kind) else{throw PlanError.invalidArchive}}
    public static func empty(for kind:PlanObjectKind)->Self? {
        guard kind.supportsFilmCableSettings || kind.supportsFilmCameraSettings || kind.supportsFilmCraneSettings else{return nil}
        return Self(cable:kind.supportsFilmCableSettings ? FilmPlanCableSettings():nil,
                    camera:kind.supportsFilmCameraSettings ? FilmPlanCameraSettings():nil)
    }
    private enum CodingKeys:String,CodingKey,CaseIterable {case version,cable,camera,craneArmLengthMetres}
    public init(from decoder:Decoder)throws {
        try FilmPlanEquipmentCoding.check(decoder,keys:CodingKeys.allCases.map(\.rawValue))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        version=try c.decode(Int.self,forKey:.version)
        cable=try c.decodeIfPresent(FilmPlanCableSettings.self,forKey:.cable)
        camera=try c.decodeIfPresent(FilmPlanCameraSettings.self,forKey:.camera)
        craneArmLengthMetres=try c.decodeIfPresent(Double.self,forKey:.craneArmLengthMetres)
        guard valid else{throw PlanError.invalidArchive}
    }
}

public extension PlanObjectKind {
    var supportsFilmCableSettings:Bool {self == .cableRoute}
    var supportsFilmCameraSettings:Bool {supportsFieldOfView}
    var supportsFilmCraneSettings:Bool {self == .cameraCrane}
    var isFilmVehicle:Bool {Self.filmVehicleKinds.contains(self)}
    static var filmVehicleKinds:[Self] {[
        .makeupVehicle,.costumeVehicle,.toiletVehicle,.vehicleVan,.vehicleCar,.boomLift,.scissorLift,.powerGenerator,
        .productionMotorhome,.cateringTruck,.baseTruck,.gripTruck,.lightingTruck,.cameraTruck,.soundVehicle,.artTruck,.propsVehicle,.castTrailer,.crewMinibus,.sfxVehicle
    ]}
}

public struct FilmPlanLensSeries:Identifiable,Equatable,Hashable,Sendable {
    public let id:String
    public let manufacturer:String
    public let title:String
    public let focalLengthsMM:[Double]
}

/// Small selectable prime-lens catalog verified against manufacturers on2026-11-24.
/// Names/focal lengths only: no sensor, FOV, price, mount or compatibility inference.
public enum FilmPlanLensCatalog {
    public static let series:[FilmPlanLensSeries]=[
        .init(id:"arri-signature-prime",manufacturer:"ARRI",title:"Signature Prime",
              focalLengthsMM:[12,15,18,21,25,29,35,40,47,58,75,95,125,150,200,280]),
        .init(id:"cooke-s4-i",manufacturer:"Cooke",title:"S4/i",
              focalLengthsMM:[12,14,16,18,21,25,27,32,35,40,50,65,75,100,135,150,180,300]),
        .init(id:"zeiss-supreme-prime",manufacturer:"ZEISS",title:"Supreme Prime",
              focalLengthsMM:[15,18,21,25,29,35,40,50,65,85,100,135,150,200])
    ]
    public static var manufacturers:[String] {Array(Set(series.map(\.manufacturer))).sorted()}
    public static func series(forManufacturer manufacturer:String)->[FilmPlanLensSeries] {series.filter{$0.manufacturer==manufacturer}}
    public static func lookup(_ id:String)->FilmPlanLensSeries? {series.first{$0.id==id}}
}


public enum FilmPlanFOVMode:String,Codable,Sendable {case calculated}

/// Immutable active image area saved with the plan, not the full sensor or output pixels.
/// Future catalog revisions never reinterpret an existing snapshot.
public struct FilmPlanSensorSnapshot:Codable,Equatable,Sendable {
    public let cameraID:String?
    public let modeID:String?
    public let revision:String?
    public let cameraModel:String?
    public let recordingMode:String?
    public let widthMM:Double
    public let heightMM:Double
    public init(cameraModel:String?=nil,recordingMode:String?=nil,widthMM:Double,heightMM:Double,
                cameraID:String?=nil,modeID:String?=nil,revision:String?=nil) {
        self.cameraModel=cameraModel;self.recordingMode=recordingMode
        self.widthMM=widthMM;self.heightMM=heightMM
        self.cameraID=cameraID;self.modeID=modeID;self.revision=revision
    }
    public var valid:Bool {
        guard widthMM.isFinite,heightMM.isFinite,(0.1...100).contains(widthMM),(0.1...100).contains(heightMM),
              FilmPlanEquipmentCoding.text(cameraModel),FilmPlanEquipmentCoding.text(recordingMode) else{return false}
        let ids=[cameraID,modeID,revision]
        if ids.allSatisfy({$0 == nil}) {return true}
        guard ids.allSatisfy({$0?.range(of:"^[a-z0-9][a-z0-9-]{0,99}$",options:.regularExpression) != nil}),
              cameraModel != nil,recordingMode != nil else{return false}
        // Known editions are immutable. Unknown editions remain bounded saved
        // values; they never receive the current catalog's manufacturer-source label.
        if FilmPlanCameraCatalog.isKnownRevision(revision) {return catalogMode != nil}
        return true
    }
    public var catalogMode:FilmPlanRecordingMode? {
        guard FilmPlanCameraCatalog.isKnownRevision(revision),
              let body=FilmPlanCameraCatalog.lookup(cameraID ?? "",revision:revision),
              let mode=body.modes.first(where:{$0.id==modeID}),
              cameraModel==body.title,recordingMode==mode.title,
              widthMM==mode.widthMM,heightMM==mode.heightMM else{return nil}
        return mode
    }
    public var manufacturerSourceURL:URL? {
        guard catalogMode != nil else{return nil}
        return FilmPlanCameraCatalog.lookup(cameraID ?? "",revision:revision)?.sourceURL
    }
    private enum CodingKeys:String,CodingKey,CaseIterable {case cameraID,modeID,revision,cameraModel,recordingMode,widthMM,heightMM}
    public init(from decoder:Decoder)throws {
        try FilmPlanEquipmentCoding.check(decoder,keys:CodingKeys.allCases.map(\.rawValue))
        let c=try decoder.container(keyedBy:CodingKeys.self)
        cameraID=try c.decodeIfPresent(String.self,forKey:.cameraID)
        modeID=try c.decodeIfPresent(String.self,forKey:.modeID)
        revision=try c.decodeIfPresent(String.self,forKey:.revision)
        cameraModel=try c.decodeIfPresent(String.self,forKey:.cameraModel)
        recordingMode=try c.decodeIfPresent(String.self,forKey:.recordingMode)
        widthMM=try c.decode(Double.self,forKey:.widthMM);heightMM=try c.decode(Double.self,forKey:.heightMM)
        guard valid else{throw PlanError.invalidArchive}
    }
}

public extension FilmPlanCameraSettings {
    /// Rectilinear, spherical-lens approximation at infinity, in degrees.
    /// No lens coverage, distortion, near-focus or anamorphic squeeze inference.
    var opticalFieldOfView:(horizontal:Double,vertical:Double)? {
        guard let sensor,sensor.valid,let focal=focalLengthMM,focal.isFinite,(1...2000).contains(focal),
              lensType == .prime || lensType == .zoom else{return nil}
        return (2*atan(sensor.widthMM/(2*focal))*180 / .pi,2*atan(sensor.heightMM/(2*focal))*180 / .pi)
    }
}

public extension PlanObject {
    /// Canvas and exports share this value; the saved manual angle is never overwritten.
    var effectiveFieldOfView:Double {
        guard kind.supportsFieldOfView,let camera=filmEquipment?.camera,camera.valid,
              camera.fovMode == .calculated,let angle=camera.opticalFieldOfView else{return fieldOfView}
        return angle.horizontal
    }
}

public struct FilmPlanRecordingMode:Identifiable,Equatable,Sendable {
    public let id:String
    public let title:String
    public let widthMM:Double
    public let heightMM:Double
}
public struct FilmPlanCameraBody:Identifiable,Sendable {
    public let id:String
    public let title:String
    public let sourceURL:URL
    public let modes:[FilmPlanRecordingMode]
    public func snapshot(modeID:String)->FilmPlanSensorSnapshot? {
        guard let mode=modes.first(where:{$0.id==modeID}) else{return nil}
        return .init(cameraModel:title,recordingMode:mode.title,widthMM:mode.widthMM,heightMM:mode.heightMM,
                     cameraID:id,modeID:mode.id,revision:FilmPlanCameraCatalog.revision)
    }
}

/// Offline factual catalog, verified 2026-11-30. Dimensions retain the precision
/// published by the manufacturer. Availability depends on the actual camera/mode.
/// Keep this edition immutable when adding a later catalog revision.
public enum FilmPlanCameraCatalog {
    public static let revision="2026-11-30-v2"
    /// Original 25 modes stay immutable and independently source-verifiable.
    public static let firstRevision="2026-11-30-v1"
    public static let firstEdition:[FilmPlanCameraBody]=[
        .init(id:"arri-alexa-35",title:"ARRI ALEXA 35",sourceURL:URL(string:"https://www.arri.com/en/cine-systems/cine-cameras/legacy-cine-cameras/alexa-35")!,modes:[
            .init(id:"46k-open-gate",title:"4.6K 3:2 Open Gate",widthMM:28,heightMM:19.2),
            .init(id:"46k-16-9",title:"4.6K 16:9",widthMM:28,heightMM:15.7),
            .init(id:"4k-16-9",title:"4K 16:9",widthMM:24.9,heightMM:14),
            .init(id:"4k-2-1",title:"4K 2:1",widthMM:24.9,heightMM:12.4),
            .init(id:"38k-16-9",title:"3.8K 16:9",widthMM:23.3,heightMM:13.1),
            .init(id:"33k-6-5",title:"3.3K 6:5",widthMM:20.22,heightMM:16.95),
            .init(id:"3k-1-1",title:"3K 1:1",widthMM:18.7,heightMM:18.7),
            .init(id:"27k-8-9",title:"2.7K 8:9",widthMM:16.7,heightMM:18.7),
            .init(id:"2k-s16",title:"2K 16:9 S16",widthMM:12.4,heightMM:7)
        ]),
        .init(id:"arri-alexa-mini-lf",title:"ARRI ALEXA Mini LF",sourceURL:URL(string:"https://www.arri.com/en/cine-systems/cine-cameras/alexa-mini-lf")!,modes:[
            .init(id:"45k-open-gate",title:"4.5K LF 3:2 Open Gate",widthMM:36.7,heightMM:25.54),
            .init(id:"45k-239-1",title:"4.5K LF 2.39:1",widthMM:36.7,heightMM:15.31),
            .init(id:"43k-16-9",title:"4.3K LF 16:9",widthMM:35.64,heightMM:20.05),
            .init(id:"38k-16-9",title:"3.8K LF 16:9",widthMM:31.68,heightMM:17.82),
            .init(id:"28k-1-1",title:"2.8K LF 1:1",widthMM:23.76,heightMM:23.76),
            .init(id:"34k-s35-3-2",title:"3.4K S35 3:2",widthMM:28.25,heightMM:18.16),
            .init(id:"32k-s35-16-9",title:"3.2K S35 16:9",widthMM:26.4,heightMM:14.85),
            .init(id:"28k-s35-4-3",title:"2.8K S35 4:3",widthMM:23.76,heightMM:17.81),
            .init(id:"28k-s35-16-9",title:"2.8K S35 16:9",widthMM:23.76,heightMM:13.36)
        ]),
        .init(id:"sony-burano",title:"Sony BURANO",sourceURL:URL(string:"https://pro.sony/s3/2024/02/22094311/FL85-BURANO-Recording-Poster_A1_V12.pdf")!,modes:[
            .init(id:"ff-86k-16-9",title:"X-OCN LT · FF 8.6K 16:9",widthMM:35.9,heightMM:20.2),
            .init(id:"ff-86k-17-9",title:"X-OCN LT · FF 8.6K 17:9",widthMM:35.9,heightMM:18.9),
            .init(id:"ffc-6k-16-9",title:"X-OCN LT · FFc 6K 16:9",widthMM:33.6,heightMM:18.9),
            .init(id:"ffc-6k-17-9",title:"X-OCN LT · FFc 6K 17:9",widthMM:33.6,heightMM:17.7),
            .init(id:"s35-58k-16-9",title:"X-OCN LT · S35 5.8K 16:9",widthMM:24,heightMM:13.5),
            .init(id:"s35-58k-17-9",title:"X-OCN LT · S35 5.8K 17:9",widthMM:24,heightMM:12.6),
            .init(id:"s35c-4k-17-9",title:"X-OCN LT · S35c 4K 17:9",widthMM:17,heightMM:9)
        ]),
    ]
    public static let cameras:[FilmPlanCameraBody]=firstEdition+[
        .init(id:"arri-alexa-mini",title:"ARRI ALEXA Mini",sourceURL:URL(string:"https://www.arri.com/en/cine-systems/cine-cameras/legacy-cine-cameras/alexa-mini")!,modes:[
            .init(id:"s16-hd",title:"S16 HD",widthMM:13.2,heightMM:7.43),
            .init(id:"hd",title:"HD",widthMM:23.76,heightMM:13.37),
            .init(id:"2k",title:"2K",widthMM:23.66,heightMM:13.3),
            .init(id:"32k",title:"3.2K",widthMM:26.4,heightMM:14.85),
            .init(id:"4k-uhd",title:"4K UHD",widthMM:26.4,heightMM:14.85),
            .init(id:"28k-4-3",title:"4:3 2.8K",widthMM:23.76,heightMM:17.82),
            .init(id:"2k-239-ana",title:"2.39:1 2K Ana.",widthMM:21.12,heightMM:17.7),
            .init(id:"hd-ana",title:"HD Ana.",widthMM:15.84,heightMM:17.82),
            .init(id:"28k-arriraw-16-9",title:"ARRIRAW 16:9 2.8K",widthMM:23.76,heightMM:13.37),
            .init(id:"34k-open-gate",title:"Open Gate 3.4K",widthMM:28.25,heightMM:18.17),
        ]),
        .init(id:"sony-venice2-8k",title:"Sony VENICE 2 · 8K sensor",sourceURL:URL(string:"https://pro.sony/en_GB/products/digital-cinema-cameras/venice2")!,modes:[
            .init(id:"54k-16-9",title:"5.4K 16:9",widthMM:22.6,heightMM:12.7),
            .init(id:"58k-17-9",title:"5.8K 17:9",widthMM:24.1,heightMM:12.7),
            .init(id:"55k-239",title:"5.5K 2.39:1",widthMM:22.8,heightMM:9.55),
            .init(id:"58k-6-5",title:"5.8K 6:5 · Anamorphic License",widthMM:24.1,heightMM:20.2),
            .init(id:"58k-4-3",title:"5.8K 4:3 · Anamorphic License",widthMM:24.1,heightMM:17.8),
            .init(id:"76k-16-9",title:"7.6K 16:9 · Full-Frame License",widthMM:32.0,heightMM:18.0),
            .init(id:"81k-16-9",title:"8.1K 16:9 · Full-Frame License",widthMM:33.8,heightMM:19.0),
            .init(id:"82k-17-9",title:"8.2K 17:9 · Full-Frame License",widthMM:34.1,heightMM:18.0),
            .init(id:"82k-239",title:"8.2K 2.39:1 · Full-Frame License",widthMM:34.1,heightMM:14.3),
            .init(id:"86k-17-9",title:"8.6K 17:9 · Full-Frame License",widthMM:35.9,heightMM:19.0),
            .init(id:"86k-3-2",title:"8.6K 3:2 · Full-Frame License",widthMM:35.9,heightMM:24.0),
        ]),
        .init(id:"sony-venice2-6k",title:"Sony VENICE 2 · 6K sensor",sourceURL:URL(string:"https://pro.sony/en_GB/products/digital-cinema-cameras/venice2")!,modes:[
            .init(id:"38k-16-9",title:"3.8K 16:9",widthMM:22.8,heightMM:12.8),
            .init(id:"4k-239",title:"4K 2.39:1",widthMM:24.3,heightMM:10.3),
            .init(id:"4k-17-9",title:"4K 17:9",widthMM:24.3,heightMM:12.8),
            .init(id:"4k-4-3",title:"4K 4:3 · Anamorphic License",widthMM:24.3,heightMM:18.0),
            .init(id:"4k-6-5",title:"4K 6:5 · Anamorphic License",widthMM:24.3,heightMM:20.4),
            .init(id:"57k-16-9",title:"5.7K 16:9 · Full-Frame License",widthMM:33.7,heightMM:19.0),
            .init(id:"6k-239",title:"6K 2.39:1 · Full-Frame License",widthMM:35.9,heightMM:15.0),
            .init(id:"6k-17-9",title:"6K 17:9 · Full-Frame License",widthMM:36.0,heightMM:19.0),
            .init(id:"6k-185",title:"6K 1.85:1 · Full-Frame License",widthMM:36.0,heightMM:19.4),
            .init(id:"6k-3-2",title:"6K 3:2 · Full-Frame License",widthMM:35.9,heightMM:24.0),
        ]),
        .init(id:"red-v-raptor-x-8k-vv",title:"RED V-RAPTOR [X] 8K VV",sourceURL:URL(string:"https://docs.red.com/955-0225/955-0225_V2.0%20Rev-A%20RED%20PS,%20V-RAPTOR%20%5BX%5D%208K%20VV%20Operation%20Guide/Content/4_Menus/b_ProjSet/Format/VV_8K.htm")!,modes:[
            .init(id:"8k-17-9",title:"8K 17:9",widthMM:40.96,heightMM:21.6),
            .init(id:"8k-2-1",title:"8K 2:1",widthMM:40.96,heightMM:20.48),
            .init(id:"8k-24",title:"8K 2.4:1",widthMM:40.96,heightMM:17.28),
            .init(id:"8k-16-9",title:"8K 16:9",widthMM:38.4,heightMM:21.6),
            .init(id:"8k-1-1",title:"8K 1:1",widthMM:21.6,heightMM:21.6),
        ]),
        .init(id:"blackmagic-pyxis-6k",title:"Blackmagic PYXIS 6K",sourceURL:URL(string:"https://www.blackmagicdesign.com/products/blackmagicpyxis/techspecs")!,modes:[
            .init(id:"6k-open-gate",title:"6K Open Gate 3:2",widthMM:36.0,heightMM:24.0),
        ]),
    ]
    public static func isKnownRevision(_ value:String?)->Bool {value == revision || value == firstRevision}
    public static func lookup(_ id:String,revision edition:String? = revision)->FilmPlanCameraBody? {
        if edition == firstRevision{return firstEdition.first{$0.id==id}}
        guard edition == revision else{return nil}
        return cameras.first{$0.id==id}
    }
}

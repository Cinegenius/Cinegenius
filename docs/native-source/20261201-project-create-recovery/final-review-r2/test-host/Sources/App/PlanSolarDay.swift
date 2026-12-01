import Foundation

public struct PlanSolarSketchAnchor:Codable,Equatable,Sendable {
    public let sketchGroupID:UUID
    public let drawingPoint:PlanPoint
    public var valid:Bool{drawingPoint.valid}
    public init(sketchGroupID:UUID,drawingPoint:PlanPoint)throws {
        guard drawingPoint.valid else{throw PlanError.invalidGeometry}
        self.sketchGroupID=sketchGroupID;self.drawingPoint=drawingPoint
    }
    private struct Key:CodingKey {
        let stringValue:String;var intValue:Int?{nil}
        init(_ value:String){stringValue=value}
        init?(stringValue:String){self.stringValue=stringValue}
        init?(intValue:Int){return nil}
    }
    public init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:Key.self)
        guard Set(c.allKeys.map(\.stringValue)) == ["sketchGroupID","drawingPoint"] else{throw PlanError.invalidArchive}
        let point=try c.superDecoder(forKey:.init("drawingPoint")).container(keyedBy:Key.self)
        guard Set(point.allKeys.map(\.stringValue)) == ["x","z"] else{throw PlanError.invalidArchive}
        sketchGroupID=try c.decode(UUID.self,forKey:.init("sketchGroupID"));drawingPoint=try c.decode(PlanPoint.self,forKey:.init("drawingPoint"))
        guard valid else{throw PlanError.invalidArchive}
    }
    public func encode(to encoder:Encoder)throws {
        guard valid else{throw PlanError.invalidArchive}
        var c=encoder.container(keyedBy:Key.self);try c.encode(sketchGroupID,forKey:.init("sketchGroupID"));try c.encode(drawingPoint,forKey:.init("drawingPoint"))
    }
}

public extension PlanSunSettings {
    func resolvedAnchor(in state:PlanEditorState,fallback:PlanPoint)->PlanPoint? {
        guard valid else{return nil}
        if let linked=sketchAnchor {
            guard let group=state.sketchGroup,group.id == linked.sketchGroupID else{return nil}
            let world=group.world(linked.drawingPoint)
            guard world.valid,group.presentations.contains(where:{$0.hitTest(world,tolerance:0.0000001)}) else{return nil}
            return world
        }
        return anchor ?? fallback
    }
    func needsAnchorReset(in state:PlanEditorState)->Bool {
        sketchAnchor != nil && resolvedAnchor(in:state,fallback:.init(0,0)) == nil
    }
}

public extension PlanEditorState {
    /// Only an unambiguous point inside this group's actual contour gets a raw
    /// sketch link. Metric v1 rooms and captured sensor bounds remain world points.
    func placingSunAnchor(at point:PlanPoint,plan:FloorPlan)throws->Self {
        guard valid,point.valid,var sun else{throw PlanError.invalidGeometry}
        var result=self;sun.anchor=point;sun.sketchAnchor=nil
        let metricHit=rooms.map(PlanRoomPresentation.init).contains{$0.hitTest(point,tolerance:0.0000001)}
        let sensor=plan.source == .sensor ? plan.drawingPoints():[]
        let sensorHit:Bool
        if let minX=sensor.map(\.x).min(),let maxX=sensor.map(\.x).max(),let minZ=sensor.map(\.z).min(),let maxZ=sensor.map(\.z).max() {
            sensorHit=(minX...maxX).contains(point.x) && (minZ...maxZ).contains(point.z)
        }else{sensorHit=false}
        if !metricHit,!sensorHit,let group=sketchGroup,group.presentations.contains(where:{$0.hitTest(point,tolerance:0.0000001)}) {
            let raw=group.drawing(point)
            if raw.valid{sun.sketchAnchor=try .init(sketchGroupID:group.id,drawingPoint:raw);sun.anchor=nil}
        }
        result.sun=sun;guard result.valid else{throw PlanError.invalidArchive};return result
    }
}

public struct PlanSolarSample: Equatable, Sendable {
    public let instant: Date
    public let position: PlanSolarPosition
    public var aboveHorizon: Bool { position.elevation > 0 }
}

/// One real local calendar day, evaluated with the existing geometric NOAA
/// approximation. Rise/set refer to the solar centre at 0 degrees: no refraction,
/// apparent limb, weather, terrain or building-obstruction model is implied.
public struct PlanSolarDay: Equatable, Sendable {
    public enum State: Equatable, Sendable { case normal, continuousDaylight, continuousNight }
    public let interval: DateInterval
    public let samples: [PlanSolarSample]
    public let hourMarkers: [PlanSolarSample]
    public let sunrise: Date?
    public let sunset: Date?
    public let state: State
    public static let horizonElevation = 0.0

    public static func interval(for settings: PlanSunSettings) -> DateInterval? {
        guard settings.valid, let zone=TimeZone(identifier:settings.timeZoneID) else{return nil}
        var calendar=Calendar(identifier:.gregorian);calendar.timeZone=zone
        guard let interval=calendar.dateInterval(of:.day,for:settings.instant),
              (18*3600...30*3600).contains(interval.duration) else{return nil}
        return interval
    }
    public init?(settings: PlanSunSettings) {
        guard let interval=Self.interval(for:settings) else{return nil}
        self.interval=interval
        func sample(_ instant: Date)->PlanSolarSample? {
            guard let position=PlanSolarPosition.calculate(instant:instant,latitude:settings.latitude,longitude:settings.longitude) else{return nil}
            return PlanSolarSample(instant:instant,position:position)
        }
        var values:[PlanSolarSample]=[]
        for seconds in stride(from:0.0,to:interval.duration,by:300) {
            guard !Task.isCancelled else{return nil}
            if let value=sample(interval.start.addingTimeInterval(seconds)){values.append(value)}
        }
        if let last=sample(interval.end.addingTimeInterval(-0.001)){values.append(last)}
        guard values.count>=2 else{return nil}
        // Refine both extrema so a short near-polar positive/negative interval
        // between five-minute drawing samples is not mistaken for polar night/day.
        var search=values
        for maximum in [true,false] {
            guard !Task.isCancelled else{return nil}
            guard let peak=values.indices.min(by:{maximum ? values[$0].position.elevation>values[$1].position.elevation:values[$0].position.elevation<values[$1].position.elevation}) else{continue}
            var low=values[max(0,peak-1)].instant.timeIntervalSince1970
            var high=values[min(values.count-1,peak+1)].instant.timeIntervalSince1970
            for _ in 0..<22 {
                let a=low+(high-low)/3,b=high-(high-low)/3
                guard let av=sample(Date(timeIntervalSince1970:a)),let bv=sample(Date(timeIntervalSince1970:b)) else{break}
                if maximum ? av.position.elevation<bv.position.elevation:av.position.elevation>bv.position.elevation {low=a}else{high=b}
            }
            if let refined=sample(Date(timeIntervalSince1970:(low+high)/2)){search.append(refined)}
        }
        search.sort{$0.instant<$1.instant}
        var rise:Date?,set:Date?
        for pair in zip(search,search.dropFirst()) where pair.0.aboveHorizon != pair.1.aboveHorizon {
            var low=pair.0.instant.timeIntervalSince1970,high=pair.1.instant.timeIntervalSince1970
            for _ in 0..<18 {
                let middle=(low+high)/2
                guard let value=sample(Date(timeIntervalSince1970:middle)) else{break}
                if value.aboveHorizon == pair.0.aboveHorizon{low=middle}else{high=middle}
            }
            let crossing=Date(timeIntervalSince1970:(low+high)/2)
            if pair.1.aboveHorizon {if rise == nil{rise=crossing}} else {set=crossing}
        }
        sunrise=rise;sunset=set
        state=search.allSatisfy(\.aboveHorizon) ? .continuousDaylight:search.allSatisfy({!$0.aboveHorizon}) ? .continuousNight:.normal
        samples=search
        var hours:[PlanSolarSample]=[]
        for seconds in stride(from:0.0,to:interval.duration,by:3600) {
            if let value=sample(interval.start.addingTimeInterval(seconds)){hours.append(value)}
        }
        hourMarkers=hours
    }
    public func instant(at fraction: Double)->Date {
        let unit=fraction.isFinite ? min(1,max(0,fraction)):0
        return interval.start.addingTimeInterval(min(max(0,interval.duration-0.001),interval.duration*unit))
    }
    public func fraction(at instant:Date)->Double {
        min(1,max(0,instant.timeIntervalSince(interval.start)/interval.duration))
    }
    public static func shifted(_ settings:PlanSunSettings,days:Int)->PlanSunSettings? {
        guard settings.valid,(-366...366).contains(days),let zone=TimeZone(identifier:settings.timeZoneID) else{return nil}
        var calendar=Calendar(identifier:.gregorian);calendar.timeZone=zone
        guard let date=calendar.date(byAdding:.day,value:days,to:settings.instant) else{return nil}
        var next=settings;next.instant=date;return next.valid ? next:nil
    }
}

/// A scrub is transient until exactly one explicit finish. Any changed source,
/// account, settings or access state discards it instead of committing stale data.
public struct PlanSolarScrub: Equatable, Sendable {
    public let baseline: PlanSunSettings
    public let sourceID: UUID
    public let accountID: String
    private let interval: DateInterval
    public private(set) var preview: PlanSunSettings?
    public init?(settings:PlanSunSettings,sourceID:UUID,accountID:String) {
        guard !accountID.isEmpty,let interval=PlanSolarDay.interval(for:settings) else{return nil}
        self.baseline=settings;self.sourceID=sourceID;self.accountID=accountID;self.interval=interval;preview=settings
    }
    public mutating func update(fraction:Double) {
        guard preview != nil,fraction.isFinite else{return}
        var value=baseline;value.instant=interval.start.addingTimeInterval(min(interval.duration-0.001,max(0,interval.duration*fraction)));preview=value
    }
    public mutating func cancel(){preview=nil}
    public mutating func finish(current:PlanSunSettings,sourceID:UUID?,accountID:String?,editable:Bool)->PlanSunSettings? {
        defer{preview=nil}
        guard editable,sourceID == self.sourceID,accountID == self.accountID,current == baseline,let value=preview,value.valid,value != baseline else{return nil}
        return value
    }
}

public enum PlanSolarGeometry {
    public static func defaultAnchor(points:[PlanPoint])->PlanPoint {
        let valid=points.filter(\.valid)
        guard let minX=valid.map(\.x).min(),let maxX=valid.map(\.x).max(),let minZ=valid.map(\.z).min(),let maxZ=valid.map(\.z).max() else{return PlanPoint(0,0)}
        return PlanPoint((minX+maxX)/2,(minZ+maxZ)/2)
    }
    /// Unit screen direction to the Sun, not a physical ray/length or shadow.
    public static func direction(azimuth:Double,trueNorthDegrees:Double,rotation:Double)->PlanPoint {
        let angle=(azimuth+trueNorthDegrees)*Double.pi/180+rotation
        return PlanPoint(sin(angle),-cos(angle))
    }
}

/// Explicit vertices retain their exact shape; the existing room validator owns
/// the 24-point, finite-coordinate and self-intersection rules.
public enum PlanPointSketch {
    public static func contour(_ points:[PlanPoint])->[PlanPoint]? {
        guard let room=try? PlanSketchRoom(points:points) else{return nil}
        return room.points
    }
}

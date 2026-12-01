import Foundation

/// Explicit manual drawing choices, never a recognised or measured room type.
public enum PlanRoomShape: String, CaseIterable, Equatable, Sendable {
    case rectangle, lShape, uShape, tShape, freeform
}

extension PlanSketchGeometry {
    /// Screen/plan coordinates are schematic until the user confirms a known length.
    public static func outline(_ shape: PlanRoomShape, from first: PlanPoint, to opposite: PlanPoint,
                               innerWidth: Double = 0.5, innerDepth: Double = 0.5) -> [PlanPoint]? {
        guard let box=rectangle(from:first,to:opposite),innerWidth.isFinite,innerDepth.isFinite,
              (0.1...0.9).contains(innerWidth),(0.1...0.9).contains(innerDepth) else { return nil }
        let origin=box[0],w=box[1].x-origin.x,d=box[3].z-origin.z
        let iw=w*innerWidth,id=d*innerDepth
        let points:[PlanPoint]
        switch shape {
        case .rectangle: return box
        case .lShape:
            points=[.init(0,0),.init(w,0),.init(w,d-id),.init(w-iw,d-id),.init(w-iw,d),.init(0,d)]
        case .uShape:
            let left=(w-iw)/2,right=(w+iw)/2
            points=[.init(0,0),.init(w,0),.init(w,d),.init(right,d),.init(right,d-id),.init(left,d-id),.init(left,d),.init(0,d)]
        case .tShape:
            let left=(w-iw)/2,right=(w+iw)/2
            points=[.init(0,0),.init(w,0),.init(w,id),.init(right,id),.init(right,d),.init(left,d),.init(left,id),.init(0,id)]
        case .freeform: return nil
        }
        return points.map{PlanPoint($0.x+origin.x,$0.z+origin.z)}
    }

    /// Retains the drawn outer frame and rotation when changing its inner proportions.
    public static func reframedOutline(_ samples: [PlanPoint], shape: PlanRoomShape,
                                       innerWidth: Double = 0.5, innerDepth: Double = 0.5) -> [PlanPoint]? {
        guard (2...10000).contains(samples.count),samples.allSatisfy(\.valid) else{return nil}
        let a=samples[0],b=samples[1],length=hypot(b.x-a.x,b.z-a.z)
        guard length>0.0001 else{return nil}
        let ux=(b.x-a.x)/length,uz=(b.z-a.z)/length
        let local=samples.map{p in PlanPoint((p.x-a.x)*ux+(p.z-a.z)*uz,-(p.x-a.x)*uz+(p.z-a.z)*ux)}
        guard let x0=local.map(\.x).min(),let x1=local.map(\.x).max(),
              let z0=local.map(\.z).min(),let z1=local.map(\.z).max(),
              let outline=outline(shape,from:.init(x0,z0),to:.init(x1,z1),innerWidth:innerWidth,innerDepth:innerDepth) else{return nil}
        let result=outline.map{PlanPoint(a.x+$0.x*ux-$0.z*uz,a.z+$0.x*uz+$0.z*ux)}
        return result.allSatisfy(\.valid) ? result:nil
    }
}

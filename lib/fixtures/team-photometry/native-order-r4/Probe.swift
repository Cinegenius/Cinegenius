import Foundation
import CryptoKit
import RoomScannerCore

private struct Entry:Decodable {let path:String;let kind:String;let sha256:String;let bytes:Int;let expectedCurrentAcceptance:Bool}
private struct Manifest:Decodable {let version:Int;let entries:[Entry]}
private struct Result:Codable {let path:String;let expected:Bool;let accepted:Bool;let error:String?;let passed:Bool}
private enum OrderProbeError:Error {case arguments,changed,expectations,exists}
@main private struct OrderProbe {
    static func hash(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static func main()throws {
        guard CommandLine.arguments.count==4 else{throw OrderProbeError.arguments}
        let directory=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),out=URL(fileURLWithPath:CommandLine.arguments[3])
        let bytes=try Data(contentsOf:directory.appendingPathComponent("candidates.safe.json"))
        guard hash(bytes)==CommandLine.arguments[2],!FileManager.default.fileExists(atPath:out.path) else{throw OrderProbeError.changed}
        let manifest=try JSONDecoder().decode(Manifest.self,from:bytes)
        guard manifest.version==1,manifest.entries.count==4 else{throw OrderProbeError.expectations}
        var results:[Result]=[]
        for entry in manifest.entries {
            guard !entry.path.hasPrefix("/"),!entry.path.split(separator:"/").contains("..") else{throw OrderProbeError.changed}
            let data=try Data(contentsOf:directory.appendingPathComponent(entry.path));guard data.count==entry.bytes,hash(data)==entry.sha256 else{throw OrderProbeError.changed}
            var accepted=false;var error:String?
            do {
                if entry.kind=="floor" {let value=try JSONDecoder().decode(SavedFloorPlan.self,from:data);try value.validate()}
                else if entry.kind=="portable" {_ = try TeamWorkDocumentCodec.inspect(data)}
                else{throw OrderProbeError.expectations}
                accepted=true
            }catch let observed {error=String(describing:observed)}
            results.append(.init(path:entry.path,expected:entry.expectedCurrentAcceptance,accepted:accepted,error:error,passed:accepted==entry.expectedCurrentAcceptance))
        }
        let e=JSONEncoder();e.outputFormatting=[.sortedKeys,.prettyPrinted];try e.encode(results).write(to:out,options:.atomic)
        guard results.allSatisfy(\.passed) else{throw OrderProbeError.expectations}
        print("Current native reader accepted the typed-local reordered control and rejected all three portable inner-order mutations.")
    }
}

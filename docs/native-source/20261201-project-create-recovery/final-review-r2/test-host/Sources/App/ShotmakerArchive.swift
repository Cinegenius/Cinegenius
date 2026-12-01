import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif
@_silgen_name("flock") private func shotmakerFlock(_ fd:Int32,_ operation:Int32)->Int32

/// One account/project-bound atomic index, protected by the existing project
/// deletion fence and a nonblocking cross-actor filesystem lease.
public actor ShotmakerArchive {
    public typealias Access = @Sendable () throws -> Void
    public typealias Writer = @Sendable (Data,URL)throws->Void
    public let root:URL
    public let ownerID:String
    public let projectID:UUID
    private let access:Access
    private let writer:Writer
    public init(root:URL,ownerID:String,projectID:UUID,access:@escaping Access = {},writer:@escaping Writer = {try PrivatePlanFiles.write($0,to:$1)}) {
        self.root=root;self.ownerID=ownerID;self.projectID=projectID;self.access=access;self.writer=writer
    }
    private var index:URL {root.appendingPathComponent("index-v1.json")}
    private func lease<T>(_ action:()throws->T)throws->T {
        try access()
        guard root.isFileURL,root.path == root.standardizedFileURL.path,root.resolvingSymlinksInPath().path == root.path else{throw PlanError.invalidArchive}
        return try LocalWorkDeletionFence.withAccess(at:root) {
            try access();try PrivatePlanFiles.directory(root)
            let lock=root.appendingPathComponent("shotmaker.lock")
            let fd=open(lock.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
            guard fd>=0 else{throw PlanError.invalidArchive};defer{close(fd)}
            var info=stat()
            guard fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid() else{throw PlanError.invalidArchive}
            try PrivatePlanFiles.protect(lock)
            guard shotmakerFlock(fd,LOCK_EX|LOCK_NB)==0 else{throw PlanError.conflict}
            defer{_ = shotmakerFlock(fd,LOCK_UN)}
            try access();return try action()
        }
    }
    /// Reject future/unknown fields instead of silently stripping them on save.
    public static func decode(_ data:Data)throws->ShotmakerLibrary {
        guard data.count<=64_000_000 else{throw PlanError.invalidArchive}
        func object(_ raw:Any,keys:Set<String>)throws->[String:Any] {
            guard let value=raw as? [String:Any],Set(value.keys).isSubset(of:keys) else{throw PlanError.invalidArchive};return value
        }
        let lib=try object(JSONSerialization.jsonObject(with:data),keys:["version","requiredFeatures","ownerID","projectID","revision","documents","deletedIDs"])
        guard let docs=lib["documents"] as? [Any] else{throw PlanError.invalidArchive}
        for raw in docs {
            let doc=try object(raw,keys:["id","ownerID","projectID","createdAt","title","bases","setups","shots","cameraProfiles","teamDestination"])
            guard let bases=doc["bases"] as? [Any],let setups=doc["setups"] as? [Any],let shots=doc["shots"] as? [Any] else{throw PlanError.invalidArchive}
            if let rawProfiles=doc["cameraProfiles"],!(rawProfiles is NSNull) {
                guard let profiles=rawProfiles as? [Any] else{throw PlanError.invalidArchive}
                for profile in profiles {_ = try object(profile,keys:["id","name","color","defaultSettings"])}
            }
            if let destination=doc["teamDestination"],!(destination is NSNull) {
                _ = try object(destination,keys:["accountID","teamID","folderID","teamName","folderName"])
            }
            for base in bases {_ = try object(base,keys:["id","snapshot"])}
            for rawSetup in setups {
                let setup=try object(rawSetup,keys:["id","title","baseID","cameras","cameraAssignments"])
                if let rawAssignments=setup["cameraAssignments"],!(rawAssignments is NSNull) {
                    guard let assignments=rawAssignments as? [Any] else{throw PlanError.invalidArchive}
                    for assignment in assignments {_ = try object(assignment,keys:["cameraObjectID","cameraProfileID"])}
                }
            }
            for rawShot in shots {
                let shot=try object(rawShot,keys:["id","number","episode","scene","description","setupID","cameraName","cameraObjectID","size","movement","notes","cameraSettings","cameraProfileID","rig","movementPreset","movementPath","simultaneousGroupID"])
                if let rawPoints=shot["movementPath"],!(rawPoints is NSNull) {
                    guard let points=rawPoints as? [Any] else{throw PlanError.invalidArchive}
                    for point in points {_ = try object(point,keys:["x","z"])}
                }
            }
        }
        let value=try JSONDecoder().decode(ShotmakerLibrary.self,from:data)
        guard value.valid else{throw PlanError.invalidArchive};return value
    }
    private func read()throws->ShotmakerLibrary {
        guard FileManager.default.fileExists(atPath:index.path) else{return .init(ownerID:ownerID,projectID:projectID)}
        let fd=open(index.path,O_RDONLY|O_NOFOLLOW)
        guard fd>=0 else{throw PlanError.invalidArchive};defer{close(fd)}
        var info=stat()
        guard fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid(),info.st_size>=0,info.st_size<=64_000_000 else{throw PlanError.invalidArchive}
        let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:false)
        let data=try handle.readToEnd() ?? Data()
        let value=try Self.decode(data)
        guard value.ownerID == ownerID,value.projectID == projectID else{throw PlanError.invalidArchive}
        return value
    }
    public func load()throws->ShotmakerLibrary {try lease {try read()}}
    public func commit(_ proposed:ShotmakerLibrary,replacing expected:ShotmakerLibrary)throws->ShotmakerLibrary {
        try lease {
            guard expected.valid,proposed.valid,expected.ownerID==ownerID,proposed.ownerID==ownerID,
                  expected.projectID==projectID,proposed.projectID==projectID,proposed.revision==expected.revision,
                  Set(expected.deletedIDs).isSubset(of:Set(proposed.deletedIDs)) else{throw PlanError.invalidArchive}
            var next=proposed;next.revision += 1
            guard next.valid else{throw PlanError.invalidArchive}
            let current=try read()
            if current == next {return current} // Lost acknowledgement retry.
            guard current == expected else{throw PlanError.conflict}
            let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
            let data=try encoder.encode(next);guard data.count<=64_000_000 else{throw PlanError.invalidArchive}
            try access();try writer(data,index);try access()
            return next
        }
    }
}

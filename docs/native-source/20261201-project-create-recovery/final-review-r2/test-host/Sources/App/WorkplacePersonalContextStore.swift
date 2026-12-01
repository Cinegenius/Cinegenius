#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Darwin

@_silgen_name("flock")
private func workplacePersonalContextFlock(_ descriptor:Int32,_ operation:Int32)->Int32

// Local, user-confirmed viewing context. This is neither a CineGenius account
// profile nor an online project membership or permission grant.
struct WorkplacePersonalContext:Codable,Equatable,Sendable {
    struct PersonLink:Codable,Equatable,Sendable {
        let personID:String
        let source:WorkplaceKnowledgeSourcePin
    }
    let profileID:UUID
    var displayName:String
    var functionText:String?
    var departmentIDs:Set<String>
    var timeZoneID:String?
    var sourcePins:[WorkplaceKnowledgeSourcePin]
    var personLinks:[PersonLink]
    var includeUnreviewed:Bool = false
    var confirmedAt:Date

    func validated() throws -> Self {
        guard validText(displayName,160,allowEmpty:true),functionText.map({validText($0,200,allowEmpty:false)}) ?? true,
              confirmedAt.timeIntervalSince1970.isFinite,departmentIDs.count <= 100,
              departmentIDs.allSatisfy({validID($0,128)}),sourcePins.count <= 100,personLinks.count <= 100,
              Set(sourcePins.map(\.sourceID)).count == sourcePins.count,
              timeZoneID.map({!$0.isEmpty && $0.utf8.count <= 128 && TimeZone(identifier:$0) != nil}) ?? true else { throw WorkplacePersonalContextStoreError.invalid }
        for source in sourcePins {guard validID(source.sourceID,512),validSHA(source.fingerprint) else{throw WorkplacePersonalContextStoreError.invalid}}
        var people=Set<String>()
        for link in personLinks {
            guard validText(link.personID,512,allowEmpty:false),sourcePins.contains(link.source),
                  people.insert(link.personID+"|"+link.source.sourceID+"|"+link.source.fingerprint).inserted else {throw WorkplacePersonalContextStoreError.invalid}
        }
        return self
    }
    private func validText(_ value:String,_ maximum:Int,allowEmpty:Bool)->Bool {
        (allowEmpty || !value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty) && value.count <= maximum && !value.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)})
    }
    private func validID(_ value:String,_ maximum:Int)->Bool {validText(value,maximum,allowEmpty:false) && !value.contains("|")}
    private func validSHA(_ value:String)->Bool {value.utf8.count == 64 && value.utf8.allSatisfy{(48...57).contains($0) || (97...102).contains($0)}}
}

enum WorkplacePersonalContextStoreError:Error,Equatable,Sendable {case invalid,wrongProject,conflict,saveFailed}

actor WorkplacePersonalContextStore {
    struct Record:Codable,Equatable,Sendable {let revision:Int;let context:WorkplacePersonalContext}
    private struct Envelope:Codable {let version:Int;let projectID:UUID?;let record:Record}
    private static let maximumBytes=256*1024
    private let authorization:WorkplaceStorageAuthorization?
    private let directory:URL
    private let projectID:UUID?
    private let fm=FileManager.default
    init(directory:URL,projectID:UUID?,authorization:WorkplaceStorageAuthorization?=nil) {self.directory=directory;self.projectID=projectID;self.authorization=authorization}
    func load() throws -> Record? {
        return try LocalWorkDeletionFence.withAccess(at:directory) {

        try authorization?.check();try Task.checkCancellation();try validateLocation()
        guard exists(directory) else{return nil};try safeExisting(directory,directory:true)
        return try read()
    
        }
    }
    func save(_ context:WorkplacePersonalContext,replacing revision:Int?) throws -> Record {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:directory) {

        _ = try context.validated();try authorization?.check();try Task.checkCancellation();try validateLocation()
        if !exists(directory) {try fm.createDirectory(at:directory,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])}
        try safeExisting(directory,directory:true);try protect(directory,directory:true)
        let lock=directory.appendingPathComponent("personal-context.lock")
        let fd=Darwin.open(lock.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd>=0 else{throw WorkplacePersonalContextStoreError.saveFailed};defer{Darwin.close(fd)}
        var info=stat()
        guard Darwin.fstat(fd,&info)==0,(info.st_mode & S_IFMT)==S_IFREG,info.st_nlink==1,workplacePersonalContextFlock(fd,LOCK_EX)==0 else{throw WorkplacePersonalContextStoreError.saveFailed}
        defer{_ = workplacePersonalContextFlock(fd,LOCK_UN)}
        try protect(lock,directory:false)
        let old=try read()
        guard old?.revision == revision,(old?.context.profileID == nil || old?.context.profileID == context.profileID) else{throw WorkplacePersonalContextStoreError.conflict}
        if let old,old.context == context{return old}
        guard (old?.revision ?? -1) < Int.max else{throw WorkplacePersonalContextStoreError.saveFailed}
        let record=Record(revision:(old?.revision ?? -1)+1,context:context)
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        let data=try encoder.encode(Envelope(version:1,projectID:projectID,record:record))
        guard data.count <= Self.maximumBytes else{throw WorkplacePersonalContextStoreError.invalid}
        let target=directory.appendingPathComponent("personal-context-v1.json")
        if exists(target){try safeExisting(target,directory:false)}
        let temporary=directory.appendingPathComponent("pending-"+UUID().uuidString)
        do {
            try data.write(to:temporary,options:.withoutOverwriting);try protect(temporary,directory:false);try Task.checkCancellation()
            guard temporary.path.withCString({source in target.path.withCString{Darwin.rename(source,$0)}})==0 else{throw WorkplacePersonalContextStoreError.saveFailed}
            return record
        } catch {try? fm.removeItem(at:temporary);throw error}
    
        }
    }
    private func read() throws -> Record? {
        let file=directory.appendingPathComponent("personal-context-v1.json")
        guard exists(file) else{return nil};try safeExisting(file,directory:false)
        let size=try file.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumBytes).contains(size) else{throw WorkplacePersonalContextStoreError.invalid}
        let value:Envelope
        do {value=try JSONDecoder().decode(Envelope.self,from:Data(contentsOf:file));_ = try value.record.context.validated()}
        catch{throw WorkplacePersonalContextStoreError.invalid}
        guard value.version==1,value.record.revision>=0 else{throw WorkplacePersonalContextStoreError.invalid}
        guard value.projectID == projectID else{throw WorkplacePersonalContextStoreError.wrongProject}
        return value.record
    }
    private func validateLocation() throws {
        guard directory.isFileURL,directory.path == directory.standardizedFileURL.path,directory.resolvingSymlinksInPath().standardizedFileURL.path == directory.path else{throw WorkplacePersonalContextStoreError.saveFailed}
        if exists(directory){try safeExisting(directory,directory:true)}
    }
    private func exists(_ url:URL)->Bool {var info=stat();return Darwin.lstat(url.path,&info)==0}
    private func safeExisting(_ url:URL,directory:Bool) throws {
        var info=stat()
        guard Darwin.lstat(url.path,&info)==0,url.resolvingSymlinksInPath().standardizedFileURL.path == url.standardizedFileURL.path,
              directory ? (info.st_mode & S_IFMT)==S_IFDIR:((info.st_mode & S_IFMT)==S_IFREG && info.st_nlink==1) else{throw WorkplacePersonalContextStoreError.saveFailed}
    }
    private func protect(_ url:URL,directory:Bool) throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700:0o600],ofItemAtPath:url.path)
        var value=url,resources=URLResourceValues();resources.isExcludedFromBackup=true;try value.setResourceValues(resources)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
}
#endif

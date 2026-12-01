#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Darwin

@_silgen_name("flock")
private func workplaceTodaySelectionFlock(_ descriptor:Int32,_ operation:Int32)->Int32

enum WorkplaceTodaySelectionStoreError:Error,Equatable,Sendable { case invalid,wrongProject,saveFailed }

// Map explicitly selected canonical crafts to the keys actually retained in
// source entries. Selecting a historical view ID never widens to its department.
enum WorkplaceTodayDepartmentMapping {
    struct ViewBinding:Equatable,Sendable { let viewID:String;let departmentID:String }
    static func sourceKeys(for canonicalIDs:Set<String>,bindings:[ViewBinding])->Set<String> {
        var result = canonicalIDs
        for binding in bindings where canonicalIDs.contains(binding.departmentID) { result.insert(binding.viewID) }
        return result
    }
}

// One confirmed view selection per local project. Missing reads create no files
// or directories. This contains no source text, person assignment or permission.
actor WorkplaceTodaySelectionStore {
    private struct Envelope:Codable,Equatable {
        let version:Int
        let projectID:UUID?
        let selection:WorkplaceTodaySelection
    }
    private static let maximumBytes = 32 * 1024
    private let authorization:WorkplaceStorageAuthorization?
    private let directory:URL
    private let projectID:UUID?
    private let fm = FileManager.default
    init(directory:URL,projectID:UUID?,authorization:WorkplaceStorageAuthorization?=nil) {self.directory=directory;self.projectID=projectID;self.authorization=authorization}

    func load() throws -> WorkplaceTodaySelection? {
        return try LocalWorkDeletionFence.withAccess(at:directory) {

        try authorization?.check();try Task.checkCancellation()
        try validateLocation()
        guard exists(directory) else { return nil }
        try safeExisting(directory,directory:true)
        return try read()
    
        }
    }
    func save(_ selection:WorkplaceTodaySelection) throws {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:directory,documentID:selection.sourceDraftID) {

        _ = try selection.validated()
        try authorization?.check();try Task.checkCancellation()
        try validateLocation()
        if !exists(directory) { try fm.createDirectory(at:directory,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700]) }
        try safeExisting(directory,directory:true);try protect(directory,directory:true)
        let lock = directory.appendingPathComponent("selection.lock")
        let descriptor = Darwin.open(lock.path,O_CREAT | O_RDWR | O_NOFOLLOW,S_IRUSR | S_IWUSR)
        guard descriptor >= 0 else { throw WorkplaceTodaySelectionStoreError.saveFailed }
        defer { Darwin.close(descriptor) }
        var info = stat()
        guard Darwin.fstat(descriptor,&info) == 0,(info.st_mode & S_IFMT) == S_IFREG,info.st_nlink == 1,
              workplaceTodaySelectionFlock(descriptor,LOCK_EX) == 0 else { throw WorkplaceTodaySelectionStoreError.saveFailed }
        defer { _ = workplaceTodaySelectionFlock(descriptor,LOCK_UN) }
        try protect(lock,directory:false)
        if try read() == selection { return }
        let encoder = JSONEncoder();encoder.outputFormatting = [.sortedKeys]
        let data = try encoder.encode(Envelope(version:1,projectID:projectID,selection:selection))
        guard data.count <= Self.maximumBytes else { throw WorkplaceTodaySelectionStoreError.invalid }
        let destination = directory.appendingPathComponent("selection-v1.json")
        if exists(destination) { try safeExisting(destination,directory:false) }
        let temporary = directory.appendingPathComponent("pending-"+UUID().uuidString)
        do {
            try data.write(to:temporary,options:.withoutOverwriting)
            try protect(temporary,directory:false)
            try authorization?.check();try Task.checkCancellation()
            guard temporary.path.withCString({ source in destination.path.withCString { Darwin.rename(source,$0) } }) == 0 else { throw WorkplaceTodaySelectionStoreError.saveFailed }
        } catch { try? fm.removeItem(at:temporary);throw error }
    
        }
    }
    private func read() throws -> WorkplaceTodaySelection? {
        let path = directory.appendingPathComponent("selection-v1.json")
        guard exists(path) else { return nil }
        try safeExisting(path,directory:false)
        let size = try path.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumBytes).contains(size) else { throw WorkplaceTodaySelectionStoreError.invalid }
        let envelope:Envelope
        do { envelope = try JSONDecoder().decode(Envelope.self,from:Data(contentsOf:path));_ = try envelope.selection.validated() }
        catch { throw WorkplaceTodaySelectionStoreError.invalid }
        guard envelope.version == 1 else { throw WorkplaceTodaySelectionStoreError.invalid }
        guard envelope.projectID == projectID else { throw WorkplaceTodaySelectionStoreError.wrongProject }
        try LocalWorkDeletionFence.assertActive(at:directory,documentID:envelope.selection.sourceDraftID)
        return envelope.selection
    }
    private func validateLocation() throws {
        guard directory.isFileURL,directory.path == directory.standardizedFileURL.path,
              directory.resolvingSymlinksInPath().standardizedFileURL.path == directory.path else { throw WorkplaceTodaySelectionStoreError.saveFailed }
        if exists(directory) { try safeExisting(directory,directory:true) }
    }
    private func exists(_ url:URL)->Bool { var info=stat();return Darwin.lstat(url.path,&info) == 0 }
    private func safeExisting(_ url:URL,directory:Bool) throws {
        var info=stat()
        guard Darwin.lstat(url.path,&info) == 0,url.resolvingSymlinksInPath().standardizedFileURL.path == url.standardizedFileURL.path,
              directory ? (info.st_mode & S_IFMT) == S_IFDIR : ((info.st_mode & S_IFMT) == S_IFREG && info.st_nlink == 1) else { throw WorkplaceTodaySelectionStoreError.saveFailed }
    }
    private func protect(_ url:URL,directory:Bool) throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700 : 0o600],ofItemAtPath:url.path)
        var value=url,resources=URLResourceValues();resources.isExcludedFromBackup=true;try value.setResourceValues(resources)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
}
#endif

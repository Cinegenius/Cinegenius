import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif
@_silgen_name("flock") private func localWorkDeletionFlock(_ descriptor: Int32, _ operation: Int32) -> Int32

/// Local storage fencing, not an online permission or a credential.
/// All callers are synchronous; no lease may be held across an await.
public enum LocalWorkDeletionFence {
    public enum Failure: Error { case deleted, busy, unsafePath }
    public struct Scope { public let registry: URL; public let projectID: UUID; public let pathDocumentID: UUID? }
    private static let fm = FileManager.default
    public static func scope(at path: URL) -> Scope? {
        let components = path.standardizedFileURL.pathComponents
        guard components.count > 3 else { return nil }
        for i in 2..<components.count where components[i-1] == "data" && components[i-2] == "LocalProjects" {
            guard let id = UUID(uuidString: components[i]), id.uuidString == components[i] else { continue }
            let registry = URL(fileURLWithPath: NSString.path(withComponents: Array(components.prefix(i-1))), isDirectory: true)
            let sourceIndex = i+2
            let document = components.count > sourceIndex && components[i+1] == "ScreenplayAnalysis" ? UUID(uuidString: components[sourceIndex]) : nil
            return Scope(registry: registry, projectID: id, pathDocumentID: document)
        }
        return nil
    }
    public static func ledger(_ registry: URL) -> URL { registry.appendingPathComponent(".permanent-deletions", isDirectory: true) }
    public static func projectIntent(_ registry: URL, _ id: UUID) -> URL { ledger(registry).appendingPathComponent("project-"+id.uuidString+".json") }
    public static func documentIntent(_ registry: URL, _ project: UUID, _ id: UUID) -> URL { ledger(registry).appendingPathComponent("document-"+project.uuidString+"-"+id.uuidString+".json") }
    private static func present(_ path: URL) throws -> Bool {
        var info=stat()
        guard lstat(path.path,&info)==0 else {
            guard errno == ENOENT else { throw Failure.unsafePath };return false
        }
        guard (info.st_mode & S_IFMT)==S_IFREG,info.st_nlink==1,info.st_size>0,info.st_size<=4096,
              path.path==path.resolvingSymlinksInPath().standardizedFileURL.path else { throw Failure.unsafePath }
        return true
    }
    public static func assertActive(at path: URL, documentID: UUID? = nil) throws {
        guard let scoped=scope(at:path) else { return }
        guard try !present(projectIntent(scoped.registry,scoped.projectID)) else { throw Failure.deleted }
        if let id=documentID ?? scoped.pathDocumentID {
            guard try !present(documentIntent(scoped.registry,scoped.projectID,id)) else { throw Failure.deleted }
        }
    }
    public static func assertReferenceActive(registry: URL, projectID: UUID, documentID: UUID? = nil) throws {
        guard try !present(projectIntent(registry,projectID)) else { throw Failure.deleted }
        if let documentID { guard try !present(documentIntent(registry,projectID,documentID)) else { throw Failure.deleted } }
    }
    public static func withAccess<T>(at path: URL, documentID: UUID? = nil, _ action: () throws -> T) throws -> T {
        guard let scoped=scope(at:path) else { return try action() }
        return try withRegistryAccess(scoped.registry) {
            try assertActive(at:path,documentID:documentID)
            return try action()
        }
    }
    /// Explicit scope for account-owned sibling stores such as Continuity.
    /// The caller proves the account root; identity never comes from a label.
    public static func assertProjectActive(registry:URL,projectID:UUID)throws {
        try assertReferenceActive(registry:registry,projectID:projectID)
    }
    public static func withProjectAccess<T>(registry:URL,projectID:UUID,_ action:()throws->T)throws->T {
        try withRegistryAccess(registry){try assertProjectActive(registry:registry,projectID:projectID);return try action()}
    }
    public static func withRegistryAccess<T>(_ registry: URL, _ action: () throws -> T) throws -> T {
        try lease(registry,exclusive:false,action)
    }
    public static func withExclusiveRegistryAccess<T>(_ registry: URL, _ action: () throws -> T) throws -> T {
        try lease(registry,exclusive:true,action)
    }
    private static func lease<T>(_ registry: URL, exclusive: Bool, _ action: () throws -> T) throws -> T {
        guard registry.isFileURL,registry.path==registry.standardizedFileURL.path,
              registry.path==registry.resolvingSymlinksInPath().standardizedFileURL.path else { throw Failure.unsafePath }
        // Sync nesting is confined to one OS thread. A shared lease cannot be upgraded.
        let key="CineGenius.LocalWorkDeletionLease."+registry.path
        let dictionary=Thread.current.threadDictionary
        if let mode=dictionary[key] as? String {
            guard !exclusive || mode=="exclusive" else { throw Failure.busy }
            return try action()
        }
        var rootInfo=stat()
        if lstat(registry.path,&rootInfo) != 0{
            guard errno==ENOENT else{throw Failure.unsafePath}
            try PrivatePlanFiles.directory(registry)
        }else{guard (rootInfo.st_mode&S_IFMT)==S_IFDIR,rootInfo.st_uid==getuid() else{throw Failure.unsafePath}}
        // Existing metadata backup flags belong to the registry contract.
        // Acquiring a lease must not exclude an already backed-up registry.
        let path=registry.appendingPathComponent(".permanent-deletion.lock")
        let fd=open(path.path,O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard fd>=0 else { throw Failure.unsafePath };defer { close(fd) }
        var info=stat()
        guard fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid() else { throw Failure.unsafePath }
        try PrivatePlanFiles.protect(path)
        guard localWorkDeletionFlock(fd,(exclusive ? LOCK_EX:LOCK_SH)|LOCK_NB)==0 else { throw Failure.busy }
        defer { _ = localWorkDeletionFlock(fd,LOCK_UN) }
        dictionary[key]=exclusive ? "exclusive":"shared"
        defer { dictionary.removeObject(forKey:key) }
        return try action()
    }
}

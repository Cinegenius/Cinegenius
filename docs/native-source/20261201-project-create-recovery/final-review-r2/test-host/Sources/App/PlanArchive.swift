import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif
@_silgen_name("flock") private func planArchiveFlock(_ descriptor: Int32, _ operation: Int32) -> Int32

public enum PrivatePlanFiles {
    public static func protect(_ url: URL, directory: Bool = false) throws {
        let fm = FileManager.default
        var attrs: [FileAttributeKey: Any] = [.posixPermissions: directory ? 0o700 : 0o600]
        #if os(iOS)
        attrs[.protectionKey] = FileProtectionType.complete
        #endif
        try fm.setAttributes(attrs, ofItemAtPath: url.path)
        var mutable = url
        var values = URLResourceValues(); values.isExcludedFromBackup = true
        try mutable.setResourceValues(values)
    }
    public static func directory(_ url: URL) throws {
        return try LocalWorkDeletionFence.withAccess(at:url) {

        if FileManager.default.fileExists(atPath: url.path), try url.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink == true { throw PlanError.invalidArchive }
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        try protect(url, directory: true)
    
        }
    }
    public static func write(_ data: Data, to url: URL) throws {
        return try LocalWorkDeletionFence.withAccess(at:url) {

        #if os(iOS)
        try data.write(to: url, options: [.atomic, .completeFileProtection])
        #else
        try data.write(to: url, options: .atomic)
        #endif
        try protect(url)
    
        }
    }
}
public actor PlanArchive {
    public typealias Writer = @Sendable (Data, URL) throws -> Void
    public let root: URL
    private let writer: Writer
    public init(root: URL, writer: @escaping Writer = { try PrivatePlanFiles.write($0, to: $1) }) { self.root = root; self.writer = writer }
    // Opaque deletion intents contain no plan payload and have no restore path.
    // They prevent delayed initial saves and imports from reusing a deleted identity.
    private nonisolated func deletionMarker(_ id: UUID) -> URL { root.appendingPathComponent(".deleted-" + id.uuidString) }
    private nonisolated func isDeleted(_ id: UUID) throws -> Bool {
        let marker = deletionMarker(id)
        guard FileManager.default.fileExists(atPath: marker.path) else { return false }
        let values = try marker.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey])
        guard values.isRegularFile == true, values.isSymbolicLink != true, values.fileSize == 0 else { throw PlanError.invalidArchive }
        return true
    }
    // Separate archive actors for one directory must share the same filesystem lease.
    // Contention fails for retry; no executor waits while another operation runs.
    private nonisolated func withArchiveLease<T>(_ operation: () throws -> T) throws -> T {
        return try LocalWorkDeletionFence.withAccess(at:root) {

        try PrivatePlanFiles.directory(root)
        let lock = root.appendingPathComponent(".archive.lock")
        let fd = open(lock.path, O_CREAT | O_RDWR | O_NOFOLLOW, S_IRUSR | S_IWUSR)
        guard fd >= 0 else { throw PlanError.invalidArchive }
        defer { close(fd) }
        var info = stat()
        guard fstat(fd, &info) == 0, (info.st_mode & S_IFMT) == S_IFREG,
              info.st_nlink == 1, info.st_uid == getuid() else { throw PlanError.invalidArchive }
        try PrivatePlanFiles.protect(lock)
        guard planArchiveFlock(fd, LOCK_EX | LOCK_NB) == 0 else { throw PlanError.conflict }
        defer { _ = planArchiveFlock(fd, LOCK_UN) }
        return try operation()
    
        }
    }
    private nonisolated func file(_ id: UUID) -> URL { root.appendingPathComponent(id.uuidString + ".json") }
    private nonisolated func read(_ url: URL) throws -> SavedFloorPlan {
        let values = try url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey, .fileSizeKey])
        guard values.isRegularFile == true, values.isSymbolicLink != true, (values.fileSize ?? Int.max) <= 64_000_000 else { throw PlanError.invalidArchive }
        let plan = try JSONDecoder().decode(SavedFloorPlan.self, from: Data(contentsOf: url))
        try plan.validate()
        guard file(plan.id).lastPathComponent == url.lastPathComponent else { throw PlanError.invalidArchive }
        return plan
    }
    public func list() throws -> [SavedFloorPlan] {
        try withArchiveLease {
        let urls = try FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil).filter { $0.pathExtension == "json" }
        guard urls.count <= 10_000 else { throw PlanError.invalidArchive }
        var plans: [SavedFloorPlan] = []
        for url in urls {
            guard let id = UUID(uuidString: url.deletingPathExtension().lastPathComponent) else { throw PlanError.invalidArchive }
            if try isDeleted(id) {
                // Complete only an already recorded deletion after interruption.
                let attributes = try url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
                guard attributes.isRegularFile == true, attributes.isSymbolicLink != true else { throw PlanError.invalidArchive }
                try FileManager.default.removeItem(at: url)
            } else { plans.append(try read(url)) }
        }
        return plans.sorted { $0.createdAt > $1.createdAt }
        }
    }
    public func load(id: UUID) throws -> SavedFloorPlan {
        try withArchiveLease {
            guard try !isDeleted(id) else { throw PlanError.conflict }
            return try read(file(id))
        }
    }
    public func save(_ plan: SavedFloorPlan) throws {
        try withArchiveLease {
        try plan.validate()
        guard try !isDeleted(plan.id) else { throw PlanError.conflict }
        let url = file(plan.id)
        if FileManager.default.fileExists(atPath: url.path) {
            guard try read(url) == plan else { throw PlanError.conflict }
            try PrivatePlanFiles.protect(url); return
        }
        let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
        // One atomically committed file: no index or secondary asset can get out of sync.
        try writer(encoder.encode(plan), url)
        }
    }
    /// A user-requested independent copy. Compare the exact source and commit
    /// the self-contained archive while holding the same deletion/archive lease.
    /// No source file is updated, and a lost acknowledgement reuses the copy ID.
    public func duplicate(expected:SavedFloorPlan,copy:SavedFloorPlan)throws->SavedFloorPlan {
        try withArchiveLease {
            try expected.validate();try copy.validate()
            guard copy.id != expected.id,copy.revision == 0,expected.ownerID != nil,
                  copy.ownerID == expected.ownerID,copy.locationID == expected.locationID,
                  copy.localProject == expected.localProject,copy.plan == expected.plan,
                  copy.capturedRoomData == expected.capturedRoomData,copy.locationType == expected.locationType,
                  copy.documentDetails == expected.documentDetails,copy.objects == expected.objects,
                  copy.rotationDegrees == expected.rotationDegrees,copy.editorState == expected.editorState,
                  Set(copy.requiredFeatures ?? []) == Set(expected.requiredFeatures ?? []),
                  try !isDeleted(expected.id),try !isDeleted(copy.id),
                  FileManager.default.fileExists(atPath:file(expected.id).path),
                  try read(file(expected.id)) == expected else{throw PlanError.conflict}
            let destination=file(copy.id)
            if FileManager.default.fileExists(atPath:destination.path) {
                let stored=try read(destination)
                guard stored == copy else{throw PlanError.conflict}
                try PrivatePlanFiles.protect(destination)
                return stored
            }
            let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
            try writer(encoder.encode(copy),destination)
            let stored=try read(destination)
            guard stored == copy else{throw PlanError.conflict}
            return stored
        }
    }
    public func update(_ record: SavedFloorPlan, replacing expected: SavedFloorPlan) throws {
        try withArchiveLease {
        try record.validate(); try expected.validate()
        guard try !isDeleted(record.id) else { throw PlanError.conflict }
        guard record.hasSameSource(as: expected), record.revision == expected.revision + 1 else { throw PlanError.conflict }
        let url = file(record.id)
        let current = try read(url)
        if current == record { try PrivatePlanFiles.protect(url); return }
        guard current == expected else { throw PlanError.conflict }
        let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
        try writer(encoder.encode(record), url)
        }
    }
    /// A synchronous consumer (for example an export) shares the exact archive
    /// lease with deletion and cannot manufacture a new copy after its intent.
    public nonisolated func withActiveIdentity<T>(id:UUID,_ operation:()throws->T)throws->T {
        try withArchiveLease {
            guard try !isDeleted(id) else{throw PlanError.conflict}
            return try operation()
        }
    }
    public func delete(id: UUID, replacing expected: SavedFloorPlan? = nil) throws {
        try withArchiveLease {
            let url = file(id)
            if try !isDeleted(id) {
                if let expected {
                    try expected.validate()
                    guard expected.id == id, try read(url) == expected else { throw PlanError.conflict }
                }
                // Intent is committed before bytes are removed. A failed removal
                // remains non-restorable and can be retried without restoring data.
                try PrivatePlanFiles.write(Data(), to: deletionMarker(id))
            }
            if FileManager.default.fileExists(atPath: url.path) {
                let attributes = try url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
                guard attributes.isRegularFile == true, attributes.isSymbolicLink != true else { throw PlanError.invalidArchive }
                try FileManager.default.removeItem(at: url)
            }
        }
    }
}

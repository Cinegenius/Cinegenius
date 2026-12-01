#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit
import CoreGraphics
import Darwin

actor WorkplacePrototypeDocumentsStore {
    static let shared = WorkplacePrototypeDocumentsStore()
    typealias BeforeCommit = @Sendable () throws -> Void
    private let authorization:WorkplaceStorageAuthorization?
    private let root: URL
    private let originals: URL
    private let exports: URL
    private let indexURL: URL
    private let beforeIndexCommit: BeforeCommit?
    private let afterIndexCommit: (@Sendable () -> Void)?
    private let sessionID = UUID()
    private var exportLease: WorkplacePrototypeDocumentsLock?
    private var exportNames: [UUID:String] = [:]
    init(directory: URL? = nil, beforeIndexCommit: BeforeCommit? = nil, afterIndexCommit: (@Sendable () -> Void)? = nil,authorization:WorkplaceStorageAuthorization?=nil) {
        self.authorization=authorization
        let chosen = directory ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
            .appendingPathComponent("CineGeniusDesignPreview/DocumentsLibrary",isDirectory:true)
        root = chosen.standardizedFileURL
        originals = root.appendingPathComponent("originals",isDirectory:true)
        exports = root.appendingPathComponent("exports",isDirectory:true)
        indexURL = root.appendingPathComponent("index-v1.json")
        self.beforeIndexCommit = beforeIndexCommit; self.afterIndexCommit = afterIndexCommit
    }
    func deletionProjectID(registry:URL)throws->UUID {
        guard let scope=LocalWorkDeletionFence.scope(at:root),scope.registry==registry,
              root==registry.appendingPathComponent("data/"+scope.projectID.uuidString+"/DocumentsLibrary",isDirectory:true) else{throw WorkplacePrototypeDocumentsError.unsafePath}
        return scope.projectID
    }
    func load() throws -> WorkplacePrototypeDocumentsIndex {
        try mapped {
            if WorkplaceScopedStoreAccess.isUnownedLegacyProject(at:root) {
                guard exists(root) else{return .init()}
                try checkDirectory(root);try checkDirectory(originals)
                return try readIndex()
            }
            try ensureDirectories();return try readIndex()
        }
    }
    func prepareImport(from source: URL) async throws -> WorkplacePrototypePreparedDocument {
        let worker = Task.detached(priority:.userInitiated) { try Self.prepareSource(source) }
        do {
            let prepared = try await withTaskCancellationHandler(operation:{ try await worker.value },onCancel:{ worker.cancel() })
            try Task.checkCancellation(); return prepared
        } catch { throw Self.failure(error) }
    }
    func importPrepared(_ prepared: WorkplacePrototypePreparedDocument, title: String, kind: WorkplacePrototypeDocumentKind,
                        versionLabel: String, familyID: UUID? = nil, expectedRevision: Int) async throws -> WorkplacePrototypeDocumentRecord {
        let cleanTitle = title.trimmingCharacters(in:.whitespacesAndNewlines)
        let cleanVersion = versionLabel.trimmingCharacters(in:.whitespacesAndNewlines)
        guard WorkplacePrototypeDocumentRecord.validMetadata(title:cleanTitle,versionLabel:cleanVersion) else { throw WorkplacePrototypeDocumentsError.invalidMetadata }
        let worker = Task.detached(priority:.userInitiated) {
            try Task.checkCancellation()
            guard prepared.byteCount == prepared.data.count, prepared.sha256 == Self.digest(prepared.data),
                  prepared.originalFilename == WorkplacePrototypeDocumentRecord.sanitizedFilename(prepared.originalFilename) else { throw WorkplacePrototypeDocumentsError.invalidMetadata }
            try Self.validatePDF(prepared.data)
        }
        do {
            try await withTaskCancellationHandler(operation:{ try await worker.value },onCancel:{ worker.cancel() })
            try Task.checkCancellation()
            return try transaction {
                var index = try readIndex()
                guard index.revision == expectedRevision, index.revision < Int.max else { throw WorkplacePrototypeDocumentsError.conflict }
                let duplicates = index.records.filter { $0.sha256 == prepared.sha256 }.map(\.id)
                guard duplicates.isEmpty else { throw WorkplacePrototypeDocumentsError.duplicate(existingIDs:duplicates) }
                guard index.records.count < WorkplacePrototypeDocumentsIndex.maximumDocuments,
                      prepared.byteCount <= WorkplacePrototypeDocumentsIndex.maximumTotalBytes - index.totalBytes else { throw WorkplacePrototypeDocumentsError.libraryFull }
                if let familyID, !index.records.contains(where: { $0.id == familyID && $0.familyID == familyID }) { throw WorkplacePrototypeDocumentsError.invalidMetadata }
                try recoverOriginalOrphans(index)
                if !exists(indexURL) { try writeIndex(index,commitHook:false) }
                let id = UUID(), storage = UUID()
                let record = WorkplacePrototypeDocumentRecord(id:id,familyID:familyID ?? id,title:cleanTitle,
                    originalFilename:prepared.originalFilename,kind:kind,versionLabel:cleanVersion,importedAt:Date(),
                    byteCount:prepared.byteCount,sha256:prepared.sha256,storageID:storage)
                guard record.valid else { throw WorkplacePrototypeDocumentsError.invalidMetadata }
                let file = originalURL(storage)
                guard !exists(file) else { throw WorkplacePrototypeDocumentsError.unsafePath }
                try Task.checkCancellation()
                do {
                    try atomicWrite(prepared.data,to:file,commitHook:false)
                    index.records.insert(record,at:0); index.revision += 1
                    guard index.valid else { throw WorkplacePrototypeDocumentsError.invalidIndex }
                    try writeIndex(index)
                } catch {
                    // No index acknowledgement exists. Never remove a source URL or an older copy.
                    try? FileManager.default.removeItem(at:file)
                    throw error
                }
                // Index rename is the commit point. Never turn a committed import into cancellation.
                return record
            }
        } catch { throw Self.failure(error) }
    }
    func updateMetadata(id: UUID, title: String, kind: WorkplacePrototypeDocumentKind, versionLabel: String, expectedRevision: Int) throws -> WorkplacePrototypeDocumentRecord {
        try mapped {
            let cleanTitle = title.trimmingCharacters(in:.whitespacesAndNewlines), cleanVersion = versionLabel.trimmingCharacters(in:.whitespacesAndNewlines)
            guard WorkplacePrototypeDocumentRecord.validMetadata(title:cleanTitle,versionLabel:cleanVersion) else { throw WorkplacePrototypeDocumentsError.invalidMetadata }
            return try transaction {
                var index = try readIndex()
                guard index.revision == expectedRevision, index.revision < Int.max else { throw WorkplacePrototypeDocumentsError.conflict }
                guard let position = index.records.firstIndex(where: { $0.id == id }) else { throw WorkplacePrototypeDocumentsError.notFound }
                let old = index.records[position]
                let record = WorkplacePrototypeDocumentRecord(id:old.id,familyID:old.familyID,title:cleanTitle,originalFilename:old.originalFilename,
                    kind:kind,versionLabel:cleanVersion,importedAt:old.importedAt,byteCount:old.byteCount,sha256:old.sha256,storageID:old.storageID)
                if record == old { return old }
                index.records[position] = record; index.revision += 1
                try Task.checkCancellation(); try writeIndex(index); return record
            }
        }
    }
    func readPDF(id: UUID) throws -> Data {
        try mapped { try ensureDirectories(); return try readOriginal(id:id) }
    }
    func exportPDF(id: UUID) throws -> WorkplacePrototypeDocumentExport {
        try mapped {
            try transaction {
                guard exportNames.count < 4 else { throw WorkplacePrototypeDocumentsError.busy }
                let index = try readIndex()
                guard let record = index.records.first(where: { $0.id == id }) else { throw WorkplacePrototypeDocumentsError.notFound }
                let data = try readOriginal(id:id)
                let name = try exportBasename(record.originalFilename)
                try cleanStaleExportSessions()
                let session = exports.appendingPathComponent(sessionID.uuidString,isDirectory:true)
                try safeDirectory(session)
                if exportLease == nil { exportLease = try WorkplacePrototypeDocumentsLock(url:session.appendingPathComponent(".lease")) }
                let exportID = UUID(), folder = session.appendingPathComponent(exportID.uuidString,isDirectory:true)
                guard !exists(folder) else { throw WorkplacePrototypeDocumentsError.unsafePath }
                try safeDirectory(folder)
                let file = folder.appendingPathComponent(name,isDirectory:false)
                guard file.deletingLastPathComponent().standardizedFileURL == folder.standardizedFileURL else { throw WorkplacePrototypeDocumentsError.unsafePath }
                do { try Task.checkCancellation(); try atomicWrite(data,to:file,commitHook:false) }
                catch { try? FileManager.default.removeItem(at:folder); throw error }
                exportNames[exportID] = name
                return .init(id:exportID,url:file)
            }
        }
    }
    func discardExport(id: UUID) throws {
        try mapped {
            guard let name = exportNames[id] else { return }
            try checkDirectory(root); try checkDirectory(exports)
            let session = exports.appendingPathComponent(sessionID.uuidString,isDirectory:true)
            try checkDirectory(session)
            let active = session.appendingPathComponent(id.uuidString,isDirectory:true)
            let retired = session.appendingPathComponent(".discarded-" + id.uuidString,isDirectory:true)
            let folder = exists(active) ? active : retired
            if exists(folder) {
                try checkDirectory(folder)
                let entries = try FileManager.default.contentsOfDirectory(at:folder,includingPropertiesForKeys:nil)
                guard entries.isEmpty || (entries.count == 1 && entries[0].lastPathComponent == name) else { throw WorkplacePrototypeDocumentsError.unsafePath }
                for file in entries { try safeFile(file,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes) }
                if folder == active {
                    guard !exists(retired), Darwin.rename(active.path,retired.path) == 0 else { throw WorkplacePrototypeDocumentsError.io }
                }
                // Atomically detach the leased URL first; retain ownership on deletion failure for retry.
                try FileManager.default.removeItem(at:retired)
            }
            exportNames.removeValue(forKey:id)
        }
    }
    private func exportBasename(_ original: String) throws -> String {
        guard original == WorkplacePrototypeDocumentRecord.sanitizedFilename(original), !original.isEmpty else { throw WorkplacePrototypeDocumentsError.invalidMetadata }
        let name = original.lowercased().hasSuffix(".pdf") ? original : String(original.prefix(196)) + ".pdf"
        guard name != ".", name != "..", !name.contains("/"), !name.contains("\\"),
              URL(fileURLWithPath:name).lastPathComponent == name else { throw WorkplacePrototypeDocumentsError.unsafePath }
        return name
    }
    private func transaction<T>(_ body: () throws -> T) throws -> T {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:root) {

        try authorization?.check()
        try ensureDirectories()
        let lock = try WorkplacePrototypeDocumentsLock(url:root.appendingPathComponent(".index.lock"))
        try recoverPendingIndexWrites()
        defer { withExtendedLifetime(lock) {} }
        return try body()
    
        }
    }
    private func ensureDirectories() throws { try safeDirectory(root); try safeDirectory(originals); try safeDirectory(exports) }
    private func readIndex() throws -> WorkplacePrototypeDocumentsIndex {
        guard exists(indexURL) else {
            // Existing originals without their ledger are not an empty new library.
            let entries = try FileManager.default.contentsOfDirectory(at:originals,includingPropertiesForKeys:nil)
            guard entries.isEmpty else { throw WorkplacePrototypeDocumentsError.invalidIndex }
            return .init()
        }
        try safeFile(indexURL,maximum:WorkplacePrototypeDocumentsIndex.maximumIndexBytes)
        let data = try Self.boundedRead(indexURL,maximum:WorkplacePrototypeDocumentsIndex.maximumIndexBytes)
        guard let index = try? JSONDecoder().decode(WorkplacePrototypeDocumentsIndex.self,from:data), index.valid else { throw WorkplacePrototypeDocumentsError.invalidIndex }
        return index
    }
    private func writeIndex(_ index: WorkplacePrototypeDocumentsIndex, commitHook: Bool = true) throws {
        for record in index.records {try LocalWorkDeletionFence.assertActive(at:root,documentID:record.id);try LocalWorkDeletionFence.assertActive(at:root,documentID:record.familyID)}

        guard index.valid else { throw WorkplacePrototypeDocumentsError.invalidIndex }
        let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
        let data = try encoder.encode(index)
        guard data.count <= WorkplacePrototypeDocumentsIndex.maximumIndexBytes else { throw WorkplacePrototypeDocumentsError.invalidIndex }
        try atomicWrite(data,to:indexURL,commitHook:commitHook)
    }
    private func readOriginal(id: UUID) throws -> Data {
        let index = try readIndex()
        guard let record = index.records.first(where: { $0.id == id }) else { throw WorkplacePrototypeDocumentsError.notFound }
        try LocalWorkDeletionFence.assertActive(at:root,documentID:record.id)
        try LocalWorkDeletionFence.assertActive(at:root,documentID:record.familyID)
        let file = originalURL(record.storageID)
        guard exists(file) else { throw WorkplacePrototypeDocumentsError.unavailable }
        try safeFile(file,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes)
        let data = try Self.boundedRead(file,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes)
        guard data.count == record.byteCount, Self.digest(data) == record.sha256 else { throw WorkplacePrototypeDocumentsError.integrityMismatch }
        return data
    }
    private func originalURL(_ storage: UUID) -> URL { originals.appendingPathComponent(storage.uuidString + ".pdf") }
    private func recoverPendingIndexWrites() throws {
        for file in try FileManager.default.contentsOfDirectory(at:root,includingPropertiesForKeys:nil) where file.lastPathComponent.hasPrefix(".pending-") {
            guard UUID(uuidString:String(file.lastPathComponent.dropFirst(9))) != nil else { throw WorkplacePrototypeDocumentsError.unsafePath }
            try safeFile(file,maximum:WorkplacePrototypeDocumentsIndex.maximumIndexBytes)
            try FileManager.default.removeItem(at:file)
        }
    }
    private func recoverOriginalOrphans(_ index: WorkplacePrototypeDocumentsIndex) throws {
        let known = Set(index.records.map { originalURL($0.storageID).lastPathComponent })
        for file in try FileManager.default.contentsOfDirectory(at:originals,includingPropertiesForKeys:nil) where !known.contains(file.lastPathComponent) {
            let pending = file.lastPathComponent.hasPrefix(".pending-") && UUID(uuidString:String(file.lastPathComponent.dropFirst(9))) != nil
            guard pending || (file.pathExtension == "pdf" && UUID(uuidString:file.deletingPathExtension().lastPathComponent) != nil) else { throw WorkplacePrototypeDocumentsError.unsafePath }
            try safeFile(file,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes)
            try FileManager.default.removeItem(at:file)
        }
    }
    private func cleanStaleExportSessions() throws {
        for folder in try FileManager.default.contentsOfDirectory(at:exports,includingPropertiesForKeys:nil) where folder.lastPathComponent != sessionID.uuidString {
            guard UUID(uuidString:folder.lastPathComponent) != nil else { throw WorkplacePrototypeDocumentsError.unsafePath }
            try checkDirectory(folder)
            do {
                let lock = try WorkplacePrototypeDocumentsLock(url:folder.appendingPathComponent(".lease"))
                try FileManager.default.removeItem(at:folder)
                withExtendedLifetime(lock) {}
            } catch WorkplacePrototypeDocumentsError.busy { continue }
        }
    }
    private func atomicWrite(_ data: Data, to destination: URL, commitHook: Bool) throws {
        if exists(destination) { try safeFile(destination,maximum:max(WorkplacePrototypeDocumentsIndex.maximumPDFBytes,WorkplacePrototypeDocumentsIndex.maximumIndexBytes)) }
        let temporary = destination.deletingLastPathComponent().appendingPathComponent(".pending-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at:temporary) }
        // Protection is complete before the final rename, never an error after a committed index.
        try PrivatePlanFiles.write(data,to:temporary)
        let handle = try FileHandle(forWritingTo:temporary)
        do { try handle.synchronize(); try handle.close() } catch { try? handle.close(); throw error }
        if commitHook { try beforeIndexCommit?() }
        try Task.checkCancellation()
        guard Darwin.rename(temporary.path,destination.path) == 0 else { throw WorkplacePrototypeDocumentsError.io }
        if commitHook { afterIndexCommit?() }
    }
    private func exists(_ url: URL) -> Bool {
        FileManager.default.fileExists(atPath:url.path) || (try? FileManager.default.destinationOfSymbolicLink(atPath:url.path)) != nil
    }
    private func safeDirectory(_ url: URL) throws {
        if exists(url) { try checkDirectory(url) }
        try PrivatePlanFiles.directory(url); try checkDirectory(url)
    }
    private func checkDirectory(_ url: URL) throws {
        var inspected = url; inspected.removeAllCachedResourceValues()
        let attributes = try inspected.resourceValues(forKeys:[.isDirectoryKey,.isSymbolicLinkKey])
        guard attributes.isDirectory == true, attributes.isSymbolicLink != true,
              (try? FileManager.default.destinationOfSymbolicLink(atPath:url.path)) == nil else { throw WorkplacePrototypeDocumentsError.unsafePath }
        let canonicalRoot = root.resolvingSymlinksInPath().path, canonical = url.resolvingSymlinksInPath().path
        guard canonical == canonicalRoot || canonical.hasPrefix(canonicalRoot + "/") else { throw WorkplacePrototypeDocumentsError.unsafePath }
    }
    private func safeFile(_ url: URL, maximum: Int) throws {
        var inspected = url; inspected.removeAllCachedResourceValues()
        let attributes = try inspected.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
        guard attributes.isRegularFile == true, attributes.isSymbolicLink != true,
              (try? FileManager.default.destinationOfSymbolicLink(atPath:url.path)) == nil,
              let size = attributes.fileSize, size >= 0, size <= maximum,
              url.resolvingSymlinksInPath().path.hasPrefix(root.resolvingSymlinksInPath().path + "/") else { throw WorkplacePrototypeDocumentsError.unsafePath }
    }
    private func mapped<T>(_ body: () throws -> T) throws -> T {
        return try LocalWorkDeletionFence.withAccess(at:root) {
 do {try authorization?.check();return try body()} catch { throw Self.failure(error) } 
        }
    }
    private nonisolated static func failure(_ error: Error) -> WorkplacePrototypeDocumentsError {
        if let known = error as? WorkplacePrototypeDocumentsError { return known }
        return error is CancellationError ? .cancelled : .io
    }
    private nonisolated static func digest(_ data: Data) -> String { SHA256.hash(data:data).map { String(format:"%02x",$0) }.joined() }
    private nonisolated static func boundedRead(_ url: URL, maximum: Int) throws -> Data {
        let handle = try FileHandle(forReadingFrom:url); defer { try? handle.close() }
        var data = Data()
        while true {
            try Task.checkCancellation()
            let chunk = try handle.read(upToCount:min(256 * 1024,maximum + 1 - data.count)) ?? Data()
            if chunk.isEmpty { break }; data.append(chunk)
            guard data.count <= maximum else { throw WorkplacePrototypeDocumentsError.tooLarge }
        }
        return data
    }
    private nonisolated static func prepareSource(_ source: URL) throws -> WorkplacePrototypePreparedDocument {
        try Task.checkCancellation()
        guard source.isFileURL else { throw WorkplacePrototypeDocumentsError.unavailable }
        let scoped = source.startAccessingSecurityScopedResource(); defer { if scoped { source.stopAccessingSecurityScopedResource() } }
        var inspected = source; inspected.removeAllCachedResourceValues()
        let before = try inspected.resourceValues(forKeys:[.fileSizeKey,.contentModificationDateKey,.isRegularFileKey])
        guard before.isRegularFile == true else { throw WorkplacePrototypeDocumentsError.invalidPDF }
        guard let size = before.fileSize else { throw WorkplacePrototypeDocumentsError.unavailable }
        guard size > 0 else { throw WorkplacePrototypeDocumentsError.invalidPDF }
        guard size <= WorkplacePrototypeDocumentsIndex.maximumPDFBytes else { throw WorkplacePrototypeDocumentsError.tooLarge }
        let data = try boundedRead(source,maximum:WorkplacePrototypeDocumentsIndex.maximumPDFBytes)
        inspected.removeAllCachedResourceValues()
        let after = try inspected.resourceValues(forKeys:[.fileSizeKey,.contentModificationDateKey])
        guard before.fileSize == after.fileSize, before.contentModificationDate == after.contentModificationDate,
              data.count == after.fileSize else { throw WorkplacePrototypeDocumentsError.unavailable }
        try validatePDF(data); try Task.checkCancellation()
        return .init(id:UUID(),originalFilename:WorkplacePrototypeDocumentRecord.sanitizedFilename(source.lastPathComponent),byteCount:data.count,sha256:digest(data),data:data)
    }
    private nonisolated static func validatePDF(_ data: Data) throws {
        guard !data.isEmpty else { throw WorkplacePrototypeDocumentsError.invalidPDF }
        guard data.count <= WorkplacePrototypeDocumentsIndex.maximumPDFBytes else { throw WorkplacePrototypeDocumentsError.tooLarge }
        guard data.prefix(1024).range(of:Data("%PDF-".utf8)) != nil,
              let provider = CGDataProvider(data:data as CFData), let pdf = CGPDFDocument(provider) else { throw WorkplacePrototypeDocumentsError.invalidPDF }
        guard !pdf.isEncrypted else { throw WorkplacePrototypeDocumentsError.encrypted }
        guard pdf.numberOfPages > 0 else { throw WorkplacePrototypeDocumentsError.invalidPDF }
    }
}
private final class WorkplacePrototypeDocumentsLock {
    private let descriptor: Int32
    init(url: URL) throws {
        guard (try? FileManager.default.destinationOfSymbolicLink(atPath:url.path)) == nil else { throw WorkplacePrototypeDocumentsError.unsafePath }
        let fd = Darwin.open(url.path,O_CREAT | O_RDWR | O_NOFOLLOW,0o600)
        guard fd >= 0 else { throw WorkplacePrototypeDocumentsError.io }
        guard flock(fd,LOCK_EX | LOCK_NB) == 0 else { Darwin.close(fd); throw WorkplacePrototypeDocumentsError.busy }
        do { try PrivatePlanFiles.protect(url) } catch { flock(fd,LOCK_UN); Darwin.close(fd); throw error }
        descriptor = fd
    }
    deinit { flock(descriptor,LOCK_UN); Darwin.close(descriptor) }
}
#endif

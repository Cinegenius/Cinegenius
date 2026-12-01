#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit
import Darwin

@_silgen_name("flock")
private func workplaceScheduleArchiveFlock(_ descriptor:Int32,_ operation:Int32)->Int32

enum WorkplaceScheduleArchiveError: Error, Equatable, Sendable {
    case invalidRecord, invalidPDF, tooLarge, conflict, notFound, saveFailed, limitReached
}

// Immutable local exports, not a delivery log. Each source draft owns its archive
// so deleting that draft also removes every retained PDF version.
actor WorkplaceScheduleArchive {
    struct Record: Codable, Equatable, Identifiable, Sendable {
        let id:UUID
        let documentID:UUID
        let sourceSHA256:String
        let publication:WorkplaceSchedulePublication
        let pdfSHA256:String
        let filename:String
        let structuredDocumentSHA256:String?
        let archiveScope:WorkplaceDocumentArchiveScope?
        let contextID:String?
        var effectiveArchiveScope:WorkplaceDocumentArchiveScope { archiveScope ?? .schedule }
        init(id:UUID,documentID:UUID,sourceSHA256:String,publication:WorkplaceSchedulePublication,pdfSHA256:String,filename:String,structuredDocumentSHA256:String? = nil,archiveScope:WorkplaceDocumentArchiveScope? = nil,contextID:String? = nil) {
            self.id=id;self.documentID=documentID;self.sourceSHA256=sourceSHA256;self.publication=publication
            self.pdfSHA256=pdfSHA256;self.filename=filename;self.structuredDocumentSHA256=structuredDocumentSHA256
            self.archiveScope=archiveScope;self.contextID=contextID
        }
    }
    struct SaveResult: Sendable {
        let record:Record
        let created:Bool
        fileprivate let rollbackToken:UUID?
    }

    static let maximumPDFBytes = 30 * 1024 * 1024
    static let maximumStructuredDocumentBytes = 2 * 1024 * 1024
    static let maximumRecords = 2_000
    private let directory:URL
    private let documentID:UUID
    private let sourceSHA256:String
    private let scope:WorkplaceDocumentArchiveScope
    private let contextID:String?
    private let fm = FileManager.default
    private var rollbackTokens:[UUID:UUID] = [:]

    init(directory:URL,documentID:UUID,sourceSHA256:String,scope:WorkplaceDocumentArchiveScope = .schedule,contextID:String? = nil) {
        self.directory = directory;self.documentID = documentID;self.sourceSHA256 = sourceSHA256
        self.scope=scope;self.contextID=contextID
    }

    func list() throws -> [Record] {
        try withLock { try records() }
    }

    // The original creation date wins even if a caller calculated a candidate
    // after an interrupted save. Versions are identified by content, not time.
    func find(publication:WorkplaceSchedulePublication) throws -> Record? {
        _ = try publication.validated()
        guard scope == .schedule || publication.kind == .working else { throw WorkplaceScheduleArchiveError.invalidRecord }
        return try withLock {
            guard let record = try records().first(where:{matches($0.publication,publication)}) else { return nil }
            _ = try checkedPDFURL(record)
            try retain(record)
            return record
        }
    }

    func save(pdf:Data,publication:WorkplaceSchedulePublication,structuredDocumentData:Data? = nil) throws -> SaveResult {
        _ = try publication.validated()
        guard scope == .schedule || publication.kind == .working else { throw WorkplaceScheduleArchiveError.invalidRecord }
        guard !pdf.isEmpty,pdf.count <= Self.maximumPDFBytes else { throw WorkplaceScheduleArchiveError.tooLarge }
        guard Self.looksLikePDF(pdf) else { throw WorkplaceScheduleArchiveError.invalidPDF }
        if let structuredDocumentData { try Self.validateStructuredDocument(structuredDocumentData) }
        return try withLock {
            let saved = try records()
            if let record = saved.first(where:{sameVersion($0.publication,publication)}) {
                guard matches(record.publication,publication) else { throw WorkplaceScheduleArchiveError.conflict }
                if let structuredDocumentData {
                    guard record.structuredDocumentSHA256 == Self.hash(structuredDocumentData),
                          try checkedStructuredDocument(record) == structuredDocumentData else { throw WorkplaceScheduleArchiveError.conflict }
                }
                _ = try checkedPDFURL(record)
                try retain(record)
                return SaveResult(record:record,created:false,rollbackToken:nil)
            }
            guard saved.count < Self.maximumRecords else { throw WorkplaceScheduleArchiveError.limitReached }
            let record = Record(id:UUID(),documentID:documentID,sourceSHA256:sourceSHA256,publication:publication,pdfSHA256:Self.hash(pdf),filename:Self.filename(publication,scope:scope),structuredDocumentSHA256:structuredDocumentData.map(Self.hash),archiveScope:scope,contextID:try scope.validatedContextID(contextID))
            let staging = directory.appendingPathComponent("pending-"+UUID().uuidString,isDirectory:true)
            let destination = folder(record)
            do {
                try fm.createDirectory(at:staging,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700])
                try protect(staging,directory:true)
                try write(pdf,to:staging.appendingPathComponent(record.filename))
                if let structuredDocumentData { try write(structuredDocumentData,to:staging.appendingPathComponent("structured-document.json")) }
                let encoder = JSONEncoder();encoder.outputFormatting = [.sortedKeys]
                try write(encoder.encode(record),to:staging.appendingPathComponent("record.json"))
                try Task.checkCancellation()
                guard !exists(destination),staging.path.withCString({ source in destination.path.withCString { Darwin.rename(source,$0) } }) == 0 else { throw WorkplaceScheduleArchiveError.saveFailed }
                let token = UUID();rollbackTokens[record.id] = token
                return SaveResult(record:record,created:true,rollbackToken:token)
            } catch {
                try? fm.removeItem(at:staging)
                throw error
            }
        }
    }

    func pdfURL(record:Record) throws -> URL {
        try withLock {
            let result = try checkedPDFURL(record)
            // Once used for a share, another failed workspace save cannot remove
            // this immutable export. No recipient or send status is recorded.
            try retain(record)
            return result
        }
    }

    func readStructuredDocument(record:Record) throws -> Data? {
        try withLock {
            let result = try checkedStructuredDocument(record)
            if result != nil { try retain(record) }
            return result
        }
    }

    @discardableResult
    func removeIfNewlyCreated(_ result:SaveResult) throws -> Bool {
        guard result.created,let token = result.rollbackToken,rollbackTokens[result.record.id] == token else { return false }
        return try withLock {
            guard rollbackTokens[result.record.id] == token else { return false }
            defer { rollbackTokens.removeValue(forKey:result.record.id) }
            guard exists(folder(result.record)) else { return false }
            _ = try checkedPDFURL(result.record)
            if exists(retainedURL(result.record)) {
                try safeExisting(retainedURL(result.record),directory:false)
                return false
            }
            try fm.removeItem(at:folder(result.record))
            return true
        }
    }

    private func withLock<T>(_ operation:() throws -> T) throws -> T {
        return try LocalWorkDeletionFence.withAccess(at:directory) {

        try Task.checkCancellation()
        try prepareDirectory()
        let lock = directory.appendingPathComponent("archive.lock")
        let descriptor = Darwin.open(lock.path,O_CREAT | O_RDWR | O_NOFOLLOW,S_IRUSR | S_IWUSR)
        guard descriptor >= 0 else { throw WorkplaceScheduleArchiveError.saveFailed }
        defer { Darwin.close(descriptor) }
        var info = stat()
        guard Darwin.fstat(descriptor,&info) == 0,(info.st_mode & S_IFMT) == S_IFREG,info.st_nlink == 1 else { throw WorkplaceScheduleArchiveError.saveFailed }
        guard workplaceScheduleArchiveFlock(descriptor,LOCK_EX) == 0 else { throw WorkplaceScheduleArchiveError.saveFailed }
        defer { _ = workplaceScheduleArchiveFlock(descriptor,LOCK_UN) }
        try protect(lock,directory:false)
        try Task.checkCancellation()
        return try operation()
    
        }
    }

    private func prepareDirectory() throws {
        let components = try scope.directoryComponents(contextID:contextID)
        var draft = directory
        for _ in components { draft.deleteLastPathComponent() }
        let expected = components.reduce(draft){$0.appendingPathComponent($1,isDirectory:true)}
        guard directory.isFileURL,directory.path == directory.standardizedFileURL.path,
              directory.path == expected.path,draft.lastPathComponent == documentID.uuidString,
              directory.resolvingSymlinksInPath().standardizedFileURL.path == directory.path,Self.validHash(sourceSHA256) else { throw WorkplaceScheduleArchiveError.invalidRecord }
        try safeExisting(directory.deletingLastPathComponent(),directory:true)
        if !exists(directory) { try fm.createDirectory(at:directory,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700]) }
        try safeExisting(directory,directory:true)
        try protect(directory,directory:true)
    }

    private func records() throws -> [Record] {
        let urls = try fm.contentsOfDirectory(at:directory,includingPropertiesForKeys:[],options:[])
        var folders:[URL] = []
        for url in urls {
            if url.lastPathComponent == "archive.lock" { try safeExisting(url,directory:false);continue }
            if url.lastPathComponent.hasPrefix("pending-") { try safeExisting(url,directory:true);continue }
            guard let id = UUID(uuidString:url.lastPathComponent),url.lastPathComponent == id.uuidString else { throw WorkplaceScheduleArchiveError.invalidRecord }
            folders.append(url)
        }
        guard folders.count <= Self.maximumRecords else { throw WorkplaceScheduleArchiveError.limitReached }
        var output:[Record] = [],versions = Set<String>()
        for url in folders {
            let record = try readRecord(url)
            let key = record.publication.kind.rawValue+":"+record.publication.version
            guard versions.insert(key).inserted else { throw WorkplaceScheduleArchiveError.conflict }
            output.append(record)
        }
        return output.sorted {
            if $0.publication.kind != $1.publication.kind { return $0.publication.kind.rawValue < $1.publication.kind.rawValue }
            if $0.publication.major != $1.publication.major { return $0.publication.major < $1.publication.major }
            return $0.publication.minor < $1.publication.minor
        }
    }

    private func readRecord(_ url:URL) throws -> Record {
        try safeExisting(url,directory:true)
        let metadata = url.appendingPathComponent("record.json")
        try safeExisting(metadata,directory:false)
        let size = try metadata.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...8_192).contains(size) else { throw WorkplaceScheduleArchiveError.invalidRecord }
        let record:Record
        do { record = try JSONDecoder().decode(Record.self,from:Data(contentsOf:metadata));_ = try record.publication.validated() }
        catch { throw WorkplaceScheduleArchiveError.invalidRecord }
        guard record.documentID == documentID,record.sourceSHA256 == sourceSHA256,Self.validHash(record.pdfSHA256),
              record.structuredDocumentSHA256.map(Self.validHash) ?? true,
              record.effectiveArchiveScope == scope,(scope == .schedule || record.publication.kind == .working),
              try scope.validatedContextID(record.contextID) == scope.validatedContextID(contextID),
              record.id.uuidString == url.lastPathComponent,record.filename == Self.filename(record.publication,scope:scope) else { throw WorkplaceScheduleArchiveError.invalidRecord }
        let pdf = url.appendingPathComponent(record.filename)
        try safeExisting(pdf,directory:false)
        let pdfSize = try pdf.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumPDFBytes).contains(pdfSize) else { throw WorkplaceScheduleArchiveError.tooLarge }
        return record
    }

    private func checkedPDFURL(_ record:Record) throws -> URL {
        guard record.documentID == documentID,record.sourceSHA256 == sourceSHA256,
              record.filename == Self.filename(record.publication,scope:scope),try readRecord(folder(record)) == record else { throw WorkplaceScheduleArchiveError.invalidRecord }
        let result = folder(record).appendingPathComponent(record.filename)
        let pdf = try Data(contentsOf:result)
        guard pdf.count <= Self.maximumPDFBytes,Self.looksLikePDF(pdf),Self.hash(pdf) == record.pdfSHA256 else { throw WorkplaceScheduleArchiveError.invalidPDF }
        return result
    }

    private func checkedStructuredDocument(_ record:Record) throws -> Data? {
        guard try readRecord(folder(record)) == record else { throw WorkplaceScheduleArchiveError.invalidRecord }
        guard let expected = record.structuredDocumentSHA256 else { return nil }
        let url = folder(record).appendingPathComponent("structured-document.json")
        try safeExisting(url,directory:false)
        let size = try url.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        guard (1...Self.maximumStructuredDocumentBytes).contains(size) else { throw WorkplaceScheduleArchiveError.tooLarge }
        let bytes = try Data(contentsOf:url)
        try Self.validateStructuredDocument(bytes)
        guard Self.hash(bytes) == expected else { throw WorkplaceScheduleArchiveError.invalidRecord }
        return bytes
    }

    private func retain(_ record:Record) throws {
        let marker = retainedURL(record)
        if exists(marker) { try safeExisting(marker,directory:false);return }
        try write(Data([1]),to:marker)
    }
    private func retainedURL(_ record:Record)->URL { folder(record).appendingPathComponent("retained") }
    private func folder(_ record:Record)->URL { directory.appendingPathComponent(record.id.uuidString,isDirectory:true) }
    private func matches(_ a:WorkplaceSchedulePublication,_ b:WorkplaceSchedulePublication)->Bool { sameVersion(a,b) && a.contentFingerprint == b.contentFingerprint }
    private func sameVersion(_ a:WorkplaceSchedulePublication,_ b:WorkplaceSchedulePublication)->Bool { a.kind == b.kind && a.major == b.major && a.minor == b.minor }
    private static func filename(_ publication:WorkplaceSchedulePublication,scope:WorkplaceDocumentArchiveScope)->String {
        let title:String
        switch scope { case .schedule:title = publication.kind == .chronological ? "Drehplan chronologisch" : "Drehplan";case .callSheet:title="Dispo";case .template:title="Vorlage";case .extract:title="Auszug" }
        return title+publication.version+".pdf"
    }
    private static func validHash(_ value:String)->Bool { value.utf8.count == 64 && value.utf8.allSatisfy{(48...57).contains($0) || (97...102).contains($0)} }
    private static func hash(_ data:Data)->String { SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined() }
    private static func looksLikePDF(_ data:Data)->Bool { data.starts(with:Data("%PDF-".utf8)) && data.suffix(1_024).range(of:Data("%%EOF".utf8)) != nil }
    private static func validateStructuredDocument(_ data:Data) throws {
        guard !data.isEmpty,data.count <= maximumStructuredDocumentBytes else { throw WorkplaceScheduleArchiveError.tooLarge }
        do { _ = try JSONSerialization.jsonObject(with:data) }
        catch { throw WorkplaceScheduleArchiveError.invalidRecord }
    }
    private func exists(_ url:URL)->Bool { var value = stat();return Darwin.lstat(url.path,&value) == 0 }
    private func safeExisting(_ url:URL,directory:Bool) throws {
        var info = stat()
        guard Darwin.lstat(url.path,&info) == 0,url.resolvingSymlinksInPath().standardizedFileURL.path == url.standardizedFileURL.path,
              directory ? (info.st_mode & S_IFMT) == S_IFDIR : ((info.st_mode & S_IFMT) == S_IFREG && info.st_nlink == 1) else { throw WorkplaceScheduleArchiveError.saveFailed }
    }
    private func protect(_ url:URL,directory:Bool) throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700 : 0o600],ofItemAtPath:url.path)
        var value = url;var resources = URLResourceValues();resources.isExcludedFromBackup = true;try value.setResourceValues(resources)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
    private func write(_ data:Data,to url:URL) throws {
        try safeExisting(url.deletingLastPathComponent(),directory:true)
        guard !exists(url) else { throw WorkplaceScheduleArchiveError.conflict }
        try data.write(to:url,options:.withoutOverwriting)
        try protect(url,directory:false)
    }
}
#endif

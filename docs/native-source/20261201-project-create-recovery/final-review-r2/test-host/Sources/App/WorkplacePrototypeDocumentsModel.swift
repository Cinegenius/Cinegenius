#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

enum WorkplacePrototypeDocumentKind: String, Codable, CaseIterable, Sendable {
    case callSheet, script, schedule, locationList, crewList, recce, other
    var titleKey: String { "wpDocsKind" + rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
}
enum WorkplacePrototypeDocumentsError: Error, Equatable, Sendable {
    case invalidMetadata, tooLarge, libraryFull, invalidPDF, encrypted
    case duplicate(existingIDs: [UUID])
    case cancelled, conflict, busy, invalidIndex, notFound, unavailable, integrityMismatch, unsafePath, io
    var titleKey: String {
        switch self {
        case .tooLarge: return "wpDocsTooLarge"
        case .libraryFull: return "wpDocsLibraryLimit"
        case .invalidPDF: return "wpDocsInvalidPDF"
        case .encrypted: return "wpDocsEncrypted"
        case .duplicate: return "wpDocsDuplicate"
        case .cancelled: return "wpDocsImportCancelled"
        case .notFound,.unavailable,.integrityMismatch: return "wpDocsPDFUnavailable"
        case .invalidMetadata,.conflict,.busy,.invalidIndex,.unsafePath,.io: return "wpDocsSaveFailed"
        }
    }
}
struct WorkplacePrototypeDocumentRecord: Codable, Equatable, Identifiable, Sendable {
    let id: UUID
    let familyID: UUID
    let title: String
    let originalFilename: String
    let kind: WorkplacePrototypeDocumentKind
    // Empty means the user explicitly chose unknown; never inferred from a filename.
    let versionLabel: String
    let importedAt: Date
    let byteCount: Int
    let sha256: String
    let storageID: UUID
    enum CodingKeys: String, CodingKey {
        case id,familyID,title,originalFilename,versionLabel,importedAt,byteCount,sha256,storageID
        case kind = "type"
    }
    var valid: Bool {
        Self.validMetadata(title:title,versionLabel:versionLabel)
        && !originalFilename.isEmpty && originalFilename.count <= 200
        && originalFilename == Self.sanitizedFilename(originalFilename)
        && importedAt.timeIntervalSince1970.isFinite
        && (1...WorkplacePrototypeDocumentsIndex.maximumPDFBytes).contains(byteCount)
        && sha256.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil
    }
    static func validMetadata(title: String, versionLabel: String) -> Bool {
        !title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && title.count <= 160 && versionLabel.count <= 60
            && !title.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) })
            && !versionLabel.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) })
    }
    static func sanitizedFilename(_ value: String) -> String {
        let clean = value.precomposedStringWithCanonicalMapping.unicodeScalars.map { scalar -> String in
            if CharacterSet.controlCharacters.contains(scalar) || "/\\:".unicodeScalars.contains(scalar) { return "_" }
            return String(scalar)
        }.joined().trimmingCharacters(in:.whitespacesAndNewlines)
        let limited = String(clean.prefix(200))
        return limited.isEmpty || limited == "." || limited == ".." ? "document.pdf" : limited
    }
}
struct WorkplacePrototypeDocumentsIndex: Codable, Equatable, Sendable {
    static let maximumPDFBytes = 20 * 1024 * 1024
    static let maximumDocuments = 40
    static let maximumTotalBytes = 100 * 1024 * 1024
    static let maximumIndexBytes = 128 * 1024
    var version = 1
    var revision = 0
    var records: [WorkplacePrototypeDocumentRecord] = []
    var totalBytes: Int { records.reduce(0) { $0 + $1.byteCount } }
    var valid: Bool {
        guard version == 1, revision >= 0, records.count <= Self.maximumDocuments,
              records.allSatisfy(\.valid), Set(records.map(\.id)).count == records.count,
              Set(records.map(\.storageID)).count == records.count,
              Set(records.map(\.sha256)).count == records.count,
              totalBytes <= Self.maximumTotalBytes else { return false }
        return records.allSatisfy { record in
            records.contains(where: { $0.id == record.familyID && $0.familyID == record.familyID })
        }
    }
}
// Transient review value: no saved record, URL or credentials. PDFKit previews data directly.
struct WorkplacePrototypePreparedDocument: Equatable, Identifiable, Sendable {
    let id: UUID
    let originalFilename: String
    let byteCount: Int
    let sha256: String
    let data: Data
}
struct WorkplacePrototypeDocumentExport: Equatable, Identifiable, Sendable {
    let id: UUID
    let url: URL
}
#endif

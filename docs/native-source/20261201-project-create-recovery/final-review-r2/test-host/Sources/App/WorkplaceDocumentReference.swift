#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit

enum WorkplaceDocumentArchiveScope:String,Codable,CaseIterable,Sendable {
    case schedule,callSheet,template,extract
    var folderTemplateID:String {
        switch self { case .schedule:return "schedules";case .callSheet:return "dispos";case .template,.extract:return "extracts" }
    }
    func validatedContextID(_ value:String?) throws -> String? {
        switch self {
        case .schedule:
            guard value == nil else { throw WorkplaceScreenplayModelError.invalidAnalysis };return nil
        case .callSheet:
            guard let value,let id = UUID(uuidString:value) else { throw WorkplaceScreenplayModelError.invalidAnalysis };return id.uuidString
        case .template,.extract:
            guard let value else { return nil }
            guard !value.isEmpty,value.utf8.count <= 128,value.unicodeScalars.allSatisfy({CharacterSet(charactersIn:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-").contains($0)}) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
            return UUID(uuidString:value)?.uuidString ?? value
        }
    }
    func directoryComponents(contextID:String?) throws -> [String] {
        let context = try validatedContextID(contextID)
        switch self {
        case .schedule:return ["schedule-exports"]
        case .callSheet:return ["callSheet-exports",context!]
        case .template,.extract:
            let hash = SHA256.hash(data:Data((context ?? "").utf8)).map{String(format:"%02x",$0)}.joined()
            return [rawValue+"-exports",hash]
        }
    }
}

// A local reference to one immutable publication. It does not copy a document,
// grant access, identify a recipient, or assert that anything has been sent.
struct WorkplaceDocumentReference:Codable,Equatable,Identifiable,Sendable {
    let id:UUID
    let sourceDraftID:UUID
    let archiveScope:WorkplaceDocumentArchiveScope
    let contextID:String?
    let archiveRecordID:UUID
    let sourceSHA256:String
    let title:String
    let publication:WorkplaceSchedulePublication
    init(id:UUID = UUID(),sourceDraftID:UUID,archiveScope:WorkplaceDocumentArchiveScope,contextID:String? = nil,archiveRecordID:UUID,sourceSHA256:String,title:String,publication:WorkplaceSchedulePublication) {
        self.id=id;self.sourceDraftID=sourceDraftID;self.archiveScope=archiveScope;self.contextID=contextID
        self.archiveRecordID=archiveRecordID;self.sourceSHA256=sourceSHA256;self.title=title;self.publication=publication
    }
    func validated() throws -> Self {
        _ = try archiveScope.validatedContextID(contextID)
        _ = try publication.validated()
        guard (archiveScope == .schedule || publication.kind == .working),
              sourceSHA256.utf8.count == 64,sourceSHA256.utf8.allSatisfy({(48...57).contains($0) || (97...102).contains($0)}),
              !title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,title.count <= 200,
              !title.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        return self
    }
    func validated(record:WorkplaceScheduleArchive.Record) throws -> Self {
        _ = try validated()
        guard sourceDraftID == record.documentID,archiveRecordID == record.id,sourceSHA256 == record.sourceSHA256,
              publication == record.publication,archiveScope == record.effectiveArchiveScope,
              try archiveScope.validatedContextID(contextID) == archiveScope.validatedContextID(record.contextID) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        return self
    }
    var identity:String {
        let context = (try? archiveScope.validatedContextID(contextID)) ?? contextID
        return sourceDraftID.uuidString+"|"+archiveScope.rawValue+"|"+(context ?? "")+"|"+archiveRecordID.uuidString
    }
}

enum WorkplaceDocumentReferenceFiling {
    struct Change:Sendable { let index:WorkplaceAnalysisFoldersIndex;let addedReferences:Int;let changed:Bool }
    static func applying(reference:WorkplaceDocumentReference,to index:WorkplaceAnalysisFoldersIndex,departmentIDs:[String],titles:[String:String]) throws -> Change {
        _ = try reference.validated();_ = try index.validated()
        guard departmentIDs.count <= 100,Set(departmentIDs).count == departmentIDs.count,
              departmentIDs.allSatisfy({$0.range(of:"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$",options:.regularExpression) != nil}) else { throw WorkplaceAnalysisFoldersError.invalid }
        guard !departmentIDs.isEmpty else { return .init(index:index,addedReferences:0,changed:false) }
        let templateID = reference.archiveScope.folderTemplateID
        guard let title = titles[templateID],!title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else { throw WorkplaceAnalysisFoldersError.invalid }
        var updated = index,added = 0
        for departmentID in departmentIDs {
            _ = try updated.ensureDepartmentFolders(departmentKey:departmentID,titles:[(templateID,title)])
            guard let position = updated.folders.firstIndex(where:{$0.departmentKey == departmentID && $0.templateID == templateID}) else { throw WorkplaceAnalysisFoldersError.invalid }
            var references = updated.folders[position].publicationReferences ?? []
            if let existing = references.first(where:{$0.identity == reference.identity}) {
                guard existing.sourceSHA256 == reference.sourceSHA256,existing.publication == reference.publication else { throw WorkplaceAnalysisFoldersError.invalid }
                continue
            }
            references.append(reference);updated.folders[position].publicationReferences = references;updated.version = 3;added += 1
        }
        _ = try updated.validated()
        return .init(index:updated,addedReferences:added,changed:updated != index)
    }
}
#endif

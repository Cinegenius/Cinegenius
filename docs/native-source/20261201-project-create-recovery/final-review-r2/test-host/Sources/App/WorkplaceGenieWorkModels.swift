#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

// These contracts describe local work proposals. Review of an item, publication
// of a document, and the kind of a statement are deliberately independent.
enum WorkplaceGenieWorkKind: String, Codable, CaseIterable, Sendable {
    case analysisReview, shootingPlan, callSheet, personalBrief, search
}
enum WorkplaceKnowledgeStatement: String, Codable, CaseIterable, Sendable {
    case sourceExplicit, inferred, planningAssumption, open, userEntered
}
enum WorkplaceKnowledgeReview: String, Codable, CaseIterable, Sendable {
    case pending, accepted, rejected
}
enum WorkplaceKnowledgeRelease: String, Codable, CaseIterable, Sendable {
    case draft, reviewed, released, withdrawn
}
enum WorkplaceKnowledgeDomain: String, Codable, Sendable { case source, planned, live, story }
enum WorkplaceKnowledgeFactKind: String, Codable, Sendable {
    case observation, person, role, location, scene, assignment, time, requirement, continuity, openQuestion
}
enum WorkplaceKnowledgeTimeKind: String, Codable, Sendable {
    case generalCall, personalCall, personalWorkStart, personalWorkEnd, shootingStart, lunch, plannedWrap
    case pickup, arrival, makeup, costume, onSet, rehearsal, travel, storyTime, other
}
struct WorkplaceGenieWorkSourceRef: Codable, Equatable, Hashable, Sendable {
    var documentID: UUID
    var sourceSHA256: String
    var documentRevision: Int
    var sourceVersion: String
    var sceneID: String? = nil
    var entryID: String? = nil
    var page: Int? = nil
    var line: Int? = nil
    var quote: String? = nil
    var tableID: String? = nil
    var rowID: String? = nil
    var fieldID: String? = nil
    var dayID: String? = nil
}
struct WorkplaceKnowledgeTime: Codable, Equatable, Sendable {
    var kind: WorkplaceKnowledgeTimeKind
    var scope: WorkplaceKnowledgeDomain
    var literalValue: String
    var dateISO: String? = nil
    var timeZoneID: String? = nil
}
struct WorkplaceKnowledgeFact: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var kind: WorkplaceKnowledgeFactKind
    var text: String
    var departmentID: String? = nil
    var personOccurrenceIDs: [String] = []
    var sceneIDs: [String] = []
    var dateISO: String? = nil
    var time: WorkplaceKnowledgeTime? = nil
    var statement: WorkplaceKnowledgeStatement
    var review: WorkplaceKnowledgeReview
    var release: WorkplaceKnowledgeRelease
    var sources: [WorkplaceGenieWorkSourceRef]
}
struct WorkplaceGenieWorkPage: Codable, Equatable, Sendable { var number: Int; var text: String }
struct WorkplaceGenieWorkDocument: Codable, Equatable, Identifiable, Sendable {
    var documentID: UUID
    var sourceSHA256: String
    var documentRevision: Int
    var sourceVersion: String
    var documentType: String
    var title: String
    var contentFingerprint: String
    // Original extracted pages may be supplied once, never copied into reports.
    var pages: [WorkplaceGenieWorkPage]? = nil
    var id: UUID { documentID }
}
struct WorkplaceGenieWorkSourcePin: Codable, Equatable, Sendable {
    var documentID: UUID
    var sourceSHA256: String
    var documentRevision: Int
}
enum WorkplaceGenieWorkConstraintStrength: String, Codable, Sendable { case hard, soft }
struct WorkplaceGenieWorkConstraint: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var kind: String
    var strength: WorkplaceGenieWorkConstraintStrength
    var value: String
    var factIDs: [String]
}
struct WorkplaceGenieWorkParameters: Codable, Equatable, Sendable {
    var prompt: String = ""
    var selectedFactIDs: [String] = []
    var selectedSceneIDs: [String] = []
    var selectedPersonOccurrenceIDs: [String] = []
    var departmentIDs: [String] = []
    var dateISO: String? = nil
    var timeZoneID: String? = nil
    var sourcePins: [WorkplaceGenieWorkSourcePin] = []
    var constraints: [WorkplaceGenieWorkConstraint] = []
    var includeUnreviewed: Bool = false
}
struct WorkplaceGenieWorkRequest: Codable, Equatable, Sendable {
    var schemaVersion: Int = 1
    var requestID: UUID
    var kind: WorkplaceGenieWorkKind
    var projectID: UUID?
    var locale: String
    var documents: [WorkplaceGenieWorkDocument]
    var facts: [WorkplaceKnowledgeFact]
    var parameters: WorkplaceGenieWorkParameters
}
enum WorkplaceGenieWorkSectionID: String, Codable, CaseIterable, Sendable {
    case overview, sceneRegister, locations, castMatrix, departments, continuity
    case preparation, schedule, costRisk, decisions, coverage
}
struct WorkplaceGenieWorkItem: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var title: String
    var text: String
    var statement: WorkplaceKnowledgeStatement
    var review: WorkplaceKnowledgeReview = .pending
    var release: WorkplaceKnowledgeRelease = .draft
    var factIDs: [String]
    var sources: [WorkplaceGenieWorkSourceRef]
}
struct WorkplaceGenieWorkSection: Codable, Equatable, Identifiable, Sendable {
    var id: WorkplaceGenieWorkSectionID
    var title: String
    var items: [WorkplaceGenieWorkItem]
}
struct WorkplaceGenieWorkPlanRow: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var sceneIDs: [String]
    var dayKey: String? = nil
    var dateISO: String? = nil
    var unit: String? = nil
    var order: Int? = nil
    // Production slots are not story time, screen time or actual work records.
    var start: String? = nil
    var end: String? = nil
    var durationMinutes: Int? = nil
    var statement: WorkplaceKnowledgeStatement
    var review: WorkplaceKnowledgeReview = .pending
    var release: WorkplaceKnowledgeRelease = .draft
    var factIDs: [String]
    var sources: [WorkplaceGenieWorkSourceRef]
}
enum WorkplaceGenieWorkOutcome: String, Codable, Sendable { case ready, insufficientInformation }
struct WorkplaceGenieWorkCoverage: Codable, Equatable, Sendable {
    var consideredFactIDs: [String]
    var omittedFactIDs: [String]
    var limitations: [String]
}
struct WorkplaceGenieWorkTemplateValue: Codable, Equatable, Sendable {
    var fieldID: String
    var value: String
    var statement: WorkplaceKnowledgeStatement
    var factIDs: [String]
    var sources: [WorkplaceGenieWorkSourceRef]
}
struct WorkplaceGenieWorkTemplateRow: Codable, Equatable, Identifiable, Sendable {
    var tableID: String
    var id: String
    var cells: [WorkplaceGenieWorkTemplateValue]
    var personOccurrenceID: String? = nil
}
struct WorkplaceGenieWorkTemplateProposal: Codable, Equatable, Sendable {
    var kind: WorkplaceProductionTemplateKind
    var formFields: [WorkplaceGenieWorkTemplateValue]
    var tableRows: [WorkplaceGenieWorkTemplateRow]
}
struct WorkplaceGenieWorkTemplateRowLink: Codable, Equatable, Sendable {
    var localRowID: UUID
    var proposalRowID: String
}
struct WorkplaceGenieWorkTemplateOrigin: Codable, Equatable, Sendable {
    var reportID: UUID
    var reportRevision: Int
    var proposal: WorkplaceGenieWorkTemplateProposal
    var rowLinks: [WorkplaceGenieWorkTemplateRowLink]

    func validate(for template:WorkplaceProductionTemplate) throws {
        let definition = template.definition
        let fields = Set(definition.sections.flatMap(\.fields).map(\.id))
        guard reportRevision >= 0,proposal.kind == template.kind,proposal.formFields.count <= fields.count,
              proposal.tableRows.count <= WorkplaceProductionTemplate.maximumRows,rowLinks.count <= WorkplaceProductionTemplate.maximumRows,
              Set(proposal.formFields.map(\.fieldID)).count == proposal.formFields.count,
              Set(proposal.tableRows.map(\.id)).count == proposal.tableRows.count,
              Set(rowLinks.map(\.localRowID)).count == rowLinks.count,
              Set(rowLinks.map(\.proposalRowID)).count == rowLinks.count else {throw WorkplaceGenieWorkContractError.invalidResult}
        for field in proposal.formFields {
            guard fields.contains(field.fieldID),field.fieldID != "status" || field.value == "draft" else {throw WorkplaceGenieWorkContractError.invalidResult}
            try validate(field)
        }
        for row in proposal.tableRows {
            guard !row.id.isEmpty,row.id.utf16.count <= 200,!row.id.contains("\0"),
                  let table = definition.tables.first(where:{$0.id == row.tableID}),
                  Set(row.cells.map(\.fieldID)).count == row.cells.count else {throw WorkplaceGenieWorkContractError.invalidResult}
            let columns = Set(table.columns.map(\.id))
            for cell in row.cells {guard columns.contains(cell.fieldID) else {throw WorkplaceGenieWorkContractError.invalidResult};try validate(cell)}
        }
        for link in rowLinks {
            guard let row = proposal.tableRows.first(where:{$0.id == link.proposalRowID}) else {throw WorkplaceGenieWorkContractError.invalidResult}
            // Deleted local rows may keep historical provenance. If a row is
            // still present it must not be rebound to another table.
            if let table = template.tables.first(where:{$0.value.contains(where:{$0.id == link.localRowID})}) {
                guard table.key == row.tableID else {throw WorkplaceGenieWorkContractError.invalidResult}
            }
        }
    }
    private func validate(_ value:WorkplaceGenieWorkTemplateValue) throws {
        guard value.value.utf16.count <= WorkplaceProductionTemplate.maximumValueCharacters,!value.value.contains("\0"),
              value.factIDs.count <= WorkplaceGenieWorkContract.maximumFacts,value.sources.count <= 1_000,
              Set(value.factIDs).count == value.factIDs.count else {throw WorkplaceGenieWorkContractError.tooLarge}
        for ref in value.sources {
            guard WorkplaceGenieWorkContract.validSHA(ref.sourceSHA256),ref.documentRevision >= 0,
                  ref.sourceVersion.utf16.count <= 4_000,!ref.sourceVersion.contains("\0"),
                  ref.page.map({(1...500).contains($0)}) ?? true,ref.line.map({$0 > 0}) ?? true,
                  ref.quote.map({$0.utf16.count <= 1_200 && !$0.contains("\0")}) ?? true else {throw WorkplaceGenieWorkContractError.invalidResult}
        }
    }
}
struct WorkplaceGenieWorkResult: Codable, Equatable, Identifiable, Sendable {
    var schemaVersion: Int = 1
    var requestID: UUID
    var kind: WorkplaceGenieWorkKind
    var projectID: UUID?
    var status: WorkplaceGenieWorkOutcome
    var review: WorkplaceKnowledgeReview = .pending
    var release: WorkplaceKnowledgeRelease = .draft
    var sections: [WorkplaceGenieWorkSection]
    var planRows: [WorkplaceGenieWorkPlanRow]
    var unknowns: [WorkplaceGenieWorkItem]
    var coverage: WorkplaceGenieWorkCoverage
    var templateProposal: WorkplaceGenieWorkTemplateProposal? = nil
    var extractedFacts: [WorkplaceKnowledgeFact]? = nil
    var id: UUID { requestID }
}
// Archive wrapper for an editable local report. It stores pinned metadata once;
// source pages and the entire input fact collection are not copied per report.
struct WorkplaceGenieWorkReport: Codable, Equatable, Identifiable, Sendable {
    var id: UUID
    var projectID: UUID?
    var revision: Int
    var createdAt: Date
    var updatedAt: Date
    var inputDocuments: [WorkplaceGenieWorkDocument]
    var result: WorkplaceGenieWorkResult
    var derivedDocumentID: UUID? = nil
    // Immutable values of cited input facts only; never the full source pages.
    var inputFacts: [WorkplaceKnowledgeFact]? = nil
}
enum WorkplaceGenieWorkContractError: Error, Equatable, Sendable {
    case invalidRequest, invalidResult, tooLarge, sourceMismatch, unsupportedReference, advancedStatus
}

enum WorkplaceGenieWorkContract {
    static let maximumFacts = 35_000
    static let locales: Set<String> = ["de","en","es","it","cs","hu","nl","nl-BE","sv"]
    static func validate(_ request: WorkplaceGenieWorkRequest) throws {
        guard request.schemaVersion == 1, locales.contains(request.locale), request.documents.count <= 100,
              request.facts.count <= maximumFacts, request.parameters.prompt.utf16.count <= 8_000,
              request.parameters.dateISO.map(WorkplaceKnowledgeDate.isISO) ?? true,
              request.parameters.timeZoneID.map({ TimeZone(identifier:$0) != nil }) ?? true else { throw WorkplaceGenieWorkContractError.invalidRequest }
        let docs = Dictionary(request.documents.map{($0.documentID,$0)},uniquingKeysWith: { a,_ in a })
        let facts = Dictionary(request.facts.map{($0.id,$0)},uniquingKeysWith: { a,_ in a })
        guard docs.count == request.documents.count, facts.count == request.facts.count else { throw WorkplaceGenieWorkContractError.invalidRequest }
        var pageCharacters = 0
        for doc in request.documents {
            guard validSHA(doc.sourceSHA256), validSHA(doc.contentFingerprint), doc.documentRevision >= 0,
                  bounded(doc.sourceVersion,4_000), bounded(doc.title,4_000), bounded(doc.documentType,100),
                  doc.pages.map({$0.count <= 500}) ?? true else { throw WorkplaceGenieWorkContractError.invalidRequest }
            for (index,page) in (doc.pages ?? []).enumerated() {
                guard page.number == index+1, !page.text.contains("\0") else { throw WorkplaceGenieWorkContractError.invalidRequest }
                pageCharacters += page.text.utf16.count
                guard pageCharacters <= 1_500_000 else { throw WorkplaceGenieWorkContractError.tooLarge }
            }
        }
        for fact in request.facts {
            guard bounded(fact.id,200), !fact.id.isEmpty, bounded(fact.text,8_000), fact.sources.count <= 1_000,
                  !fact.sources.isEmpty, fact.dateISO.map(WorkplaceKnowledgeDate.isISO) ?? true,
                  Set(fact.sceneIDs).count == fact.sceneIDs.count, Set(fact.personOccurrenceIDs).count == fact.personOccurrenceIDs.count else { throw WorkplaceGenieWorkContractError.invalidRequest }
            if let time = fact.time {
                guard bounded(time.literalValue,200),time.dateISO.map(WorkplaceKnowledgeDate.isISO) ?? true,
                      time.timeZoneID.map({TimeZone(identifier:$0) != nil}) ?? true else { throw WorkplaceGenieWorkContractError.invalidRequest }
            }
            for ref in fact.sources { try validate(ref,documents:docs) }
        }
        let factIDs = Set(facts.keys)
        let scenes = Set(request.facts.flatMap(\.sceneIDs) + request.facts.flatMap{$0.sources.compactMap(\.sceneID)})
        let people = Set(request.facts.flatMap(\.personOccurrenceIDs))
        guard Set(request.parameters.selectedFactIDs).isSubset(of:factIDs),
              Set(request.parameters.selectedSceneIDs).isSubset(of:scenes),
              Set(request.parameters.selectedPersonOccurrenceIDs).isSubset(of:people),
              Set(request.parameters.sourcePins.map(\.documentID)).count == request.parameters.sourcePins.count,
              request.parameters.constraints.count <= 500 else { throw WorkplaceGenieWorkContractError.invalidRequest }
        for pin in request.parameters.sourcePins {
            guard let doc = docs[pin.documentID],doc.sourceSHA256 == pin.sourceSHA256,doc.documentRevision == pin.documentRevision else { throw WorkplaceGenieWorkContractError.sourceMismatch }
        }
        for constraint in request.parameters.constraints {
            guard bounded(constraint.id,200),bounded(constraint.kind,100),bounded(constraint.value,4_000),
                  Set(constraint.factIDs).isSubset(of:factIDs) else { throw WorkplaceGenieWorkContractError.unsupportedReference }
        }
    }
    static func validate(_ result: WorkplaceGenieWorkResult, for request: WorkplaceGenieWorkRequest) throws {
        try validate(request)
        guard result.schemaVersion == 1,result.requestID == request.requestID,result.kind == request.kind,
              result.projectID == request.projectID,result.sections.count <= 11,result.planRows.count <= 2_000,
              result.unknowns.count <= 2_000,Set(result.sections.map(\.id)).count == result.sections.count else { throw WorkplaceGenieWorkContractError.invalidResult }
        guard result.review == .pending,result.release == .draft else { throw WorkplaceGenieWorkContractError.advancedStatus }
        if result.kind == .analysisReview,Set(result.sections.map(\.id)) != Set(WorkplaceGenieWorkSectionID.allCases) { throw WorkplaceGenieWorkContractError.invalidResult }
        let extracted = result.extractedFacts ?? []
        try validateExtracted(extracted,request:request)
        let facts = Dictionary(uniqueKeysWithValues:(request.facts+extracted).map{($0.id,$0)})
        var itemIDs = Set<String>()
        for section in result.sections {
            guard bounded(section.title,500),section.items.count <= 5_000 else { throw WorkplaceGenieWorkContractError.tooLarge }
            for item in section.items { try validate(item,facts:facts,ids:&itemIDs) }
        }
        for item in result.unknowns { try validate(item,facts:facts,ids:&itemIDs) }
        let knownScenes = Set(facts.values.flatMap(\.sceneIDs) + facts.values.flatMap{$0.sources.compactMap(\.sceneID)})
        for row in result.planRows {
            guard !row.id.isEmpty,bounded(row.id,200),itemIDs.insert(row.id).inserted,
                  row.review == .pending,row.release == .draft,
                  Set(row.sceneIDs).isSubset(of:knownScenes),row.dateISO.map(WorkplaceKnowledgeDate.isISO) ?? true,
                  row.order.map({$0 >= 0 && $0 <= 10_000}) ?? true,
                  row.durationMinutes.map({$0 > 0 && $0 <= 10_080}) ?? true,
                  [row.dayKey,row.unit,row.start,row.end].compactMap({$0}).allSatisfy({bounded($0,200)}) else { throw WorkplaceGenieWorkContractError.invalidResult }
            try validateCitations(factIDs:row.factIDs,sources:row.sources,facts:facts,allowEmpty:row.statement == .open || row.statement == .planningAssumption)
            for sceneID in row.sceneIDs {
                let documents = Set(row.sources.filter{$0.sceneID == sceneID}.map(\.documentID))
                guard documents.count == 1 else {throw WorkplaceGenieWorkContractError.unsupportedReference}
            }
        }
        if let proposal = result.templateProposal {try validate(proposal,facts:facts)}
        let ids = Set(facts.keys)
        guard Set(result.coverage.consideredFactIDs).isSubset(of:ids),Set(result.coverage.omittedFactIDs).isSubset(of:ids),
              Set(result.coverage.consideredFactIDs).isDisjoint(with:Set(result.coverage.omittedFactIDs)),
              result.coverage.limitations.count <= 100,result.coverage.limitations.allSatisfy({bounded($0,4_000)}) else { throw WorkplaceGenieWorkContractError.invalidResult }
    }
    private static func validate(_ item:WorkplaceGenieWorkItem,facts:[String:WorkplaceKnowledgeFact],ids:inout Set<String>) throws {
        guard !item.id.isEmpty,bounded(item.id,200),ids.insert(item.id).inserted,bounded(item.title,500),bounded(item.text,8_000),
              item.review == .pending,item.release == .draft else { throw WorkplaceGenieWorkContractError.invalidResult }
        try validateCitations(factIDs:item.factIDs,sources:item.sources,facts:facts,allowEmpty:item.statement == .open || item.statement == .planningAssumption)
    }
    private static func validateExtracted(_ facts:[WorkplaceKnowledgeFact],request:WorkplaceGenieWorkRequest) throws {
        guard facts.count <= 500,Set(facts.map(\.id)).count == facts.count,
              Set(facts.map(\.id)).isDisjoint(with:Set(request.facts.map(\.id))) else {throw WorkplaceGenieWorkContractError.invalidResult}
        let docs = Dictionary(uniqueKeysWithValues:request.documents.map{($0.documentID,$0)})
        let personalKinds:Set<WorkplaceKnowledgeTimeKind> = [.personalCall,.personalWorkStart,.personalWorkEnd,.pickup,.arrival,.makeup,.costume,.onSet,.rehearsal]
        for fact in facts {
            guard fact.kind == .person || fact.kind == .time,fact.statement == .sourceExplicit,fact.review == .pending,fact.release == .draft,
                  fact.id.hasPrefix("source-call:"),fact.id.utf8.count == 12+64+(fact.kind == .person ? 7 : 5),
                  fact.id.hasSuffix(fact.kind == .person ? ":person" : ":time"),
                  validSHA(String(fact.id.dropFirst(12).prefix(64))),
                  fact.personOccurrenceIDs.count == 1,fact.personOccurrenceIDs[0].hasPrefix("source-person:"),
                  validSHA(String(fact.personOccurrenceIDs[0].dropFirst(14))),
                  !fact.text.isEmpty,bounded(fact.text,8_000),!fact.sources.isEmpty,fact.sources.count <= 5 else {throw WorkplaceGenieWorkContractError.invalidResult}
            for ref in fact.sources {
                try validate(ref,documents:docs)
                guard let page = ref.page,let line = ref.line,let quote = ref.quote,
                      docs[ref.documentID]?.documentType == "callSheet",
                      let original = docs[ref.documentID]?.pages?.first(where:{$0.number == page}) else {throw WorkplaceGenieWorkContractError.sourceMismatch}
                let lines = original.text.replacingOccurrences(of:"\r\n",with:"\n").replacingOccurrences(of:"\r",with:"\n").components(separatedBy:"\n")
                guard line <= lines.count,lines[line-1].trimmingCharacters(in:.whitespacesAndNewlines) == quote else {throw WorkplaceGenieWorkContractError.sourceMismatch}
            }
            guard fact.sources.contains(where:{$0.quote?.contains(fact.text) == true}) else {throw WorkplaceGenieWorkContractError.unsupportedReference}
            if fact.kind == .person {
                guard fact.time == nil else {throw WorkplaceGenieWorkContractError.invalidResult}
            } else {
                guard let time = fact.time,personalKinds.contains(time.kind),time.scope == .planned,
                      !time.literalValue.isEmpty,fact.sources.contains(where:{$0.quote?.contains(time.literalValue) == true}),
                      facts.contains(where:{$0.kind == .person && $0.personOccurrenceIDs == fact.personOccurrenceIDs && !Set($0.sources).isDisjoint(with:Set(fact.sources))}) else {throw WorkplaceGenieWorkContractError.unsupportedReference}
            }
            if let date = fact.dateISO ?? fact.time?.dateISO {
                guard WorkplaceKnowledgeDate.isISO(date),fact.sources.contains(where:{($0.quote ?? "").contains(date) || request.facts.contains(where:{base in
                    base.dateISO == date && base.sources.contains(where:{$0.documentID == fact.sources.first?.documentID}) && !Set(base.sources).isDisjoint(with:Set(fact.sources))
                })}) else {throw WorkplaceGenieWorkContractError.unsupportedReference}
            }
        }
    }
    private static func validate(_ proposal:WorkplaceGenieWorkTemplateProposal,facts:[String:WorkplaceKnowledgeFact]) throws {
        guard proposal.kind == .callSheet,proposal.tableRows.count <= WorkplaceProductionTemplate.maximumRows else {throw WorkplaceGenieWorkContractError.invalidResult}
        let definition = WorkplaceProductionTemplateDefinition(kind:proposal.kind)
        let fieldIDs = Set(definition.sections.flatMap(\.fields).map(\.id))
        guard Set(proposal.formFields.map(\.fieldID)).count == proposal.formFields.count else {throw WorkplaceGenieWorkContractError.invalidResult}
        var rowIDs = Set<String>()
        for field in proposal.formFields {
            guard fieldIDs.contains(field.fieldID),field.fieldID != "status" || field.value == "draft" else {throw WorkplaceGenieWorkContractError.invalidResult}
            try validate(field,facts:facts)
        }
        for row in proposal.tableRows {
            guard !row.id.isEmpty,bounded(row.id,200),rowIDs.insert(row.id).inserted,
                  let table = definition.tables.first(where:{$0.id == row.tableID}),
                  Set(row.cells.map(\.fieldID)).count == row.cells.count else {throw WorkplaceGenieWorkContractError.invalidResult}
            let columns = Set(table.columns.map(\.id))
            for cell in row.cells {
                guard columns.contains(cell.fieldID) else {throw WorkplaceGenieWorkContractError.invalidResult}
                try validate(cell,facts:facts)
            }
        }
    }
    private static func validate(_ field:WorkplaceGenieWorkTemplateValue,facts:[String:WorkplaceKnowledgeFact]) throws {
        guard bounded(field.value,WorkplaceProductionTemplate.maximumValueCharacters) else {throw WorkplaceGenieWorkContractError.tooLarge}
        try validateCitations(factIDs:field.factIDs,sources:field.sources,facts:facts,
            allowEmpty:field.value.isEmpty || field.statement == .open || field.statement == .planningAssumption)
        if !field.value.isEmpty,field.statement == .sourceExplicit || field.statement == .userEntered {
            let texts = field.factIDs.compactMap{facts[$0]?.text} + field.sources.compactMap(\.quote)
            guard texts.contains(where:{$0.contains(field.value)}) else {throw WorkplaceGenieWorkContractError.unsupportedReference}
        }
    }
    private static func validateCitations(factIDs:[String],sources:[WorkplaceGenieWorkSourceRef],facts:[String:WorkplaceKnowledgeFact],allowEmpty:Bool) throws {
        guard Set(factIDs).count == factIDs.count,Set(factIDs).isSubset(of:Set(facts.keys)),allowEmpty || !factIDs.isEmpty else { throw WorkplaceGenieWorkContractError.unsupportedReference }
        // Exact union, including version and source coordinates; no forged or
        // silently omitted source is accepted from the provider adapter.
        let expected = Set(factIDs.flatMap{facts[$0]?.sources ?? []})
        guard Set(sources) == expected,Set(sources).count == sources.count else { throw WorkplaceGenieWorkContractError.sourceMismatch }
    }
    private static func validate(_ ref:WorkplaceGenieWorkSourceRef,documents:[UUID:WorkplaceGenieWorkDocument]) throws {
        guard let doc = documents[ref.documentID],doc.sourceSHA256 == ref.sourceSHA256,
              doc.documentRevision == ref.documentRevision,doc.sourceVersion == ref.sourceVersion,
              ref.page.map({$0 > 0 && $0 <= 500}) ?? true,ref.line.map({$0 > 0}) ?? true,
              ref.quote.map({bounded($0,1_200) && !$0.isEmpty}) ?? true,
              [ref.sceneID,ref.entryID,ref.tableID,ref.rowID,ref.fieldID,ref.dayID].compactMap({$0}).allSatisfy({bounded($0,200)}) else { throw WorkplaceGenieWorkContractError.sourceMismatch }
        if doc.pages != nil,ref.quote != nil,ref.page == nil { throw WorkplaceGenieWorkContractError.sourceMismatch }
        if let pages = doc.pages,let page = ref.page {
            guard page <= pages.count else { throw WorkplaceGenieWorkContractError.sourceMismatch }
            if let quote = ref.quote, !pages[page-1].text.contains(quote) { throw WorkplaceGenieWorkContractError.sourceMismatch }
        }
    }
    private static func bounded(_ value:String,_ limit:Int)->Bool {value.utf16.count <= limit && !value.contains("\0")}
    static func validSHA(_ value:String)->Bool {value.utf8.count == 64 && value.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil}
}

enum WorkplaceKnowledgeDate {
    static func isISO(_ value:String)->Bool { parse(value) != nil }
    static func parse(_ value:String)->Date? {
        guard value.range(of:"^[0-9]{4}-[0-9]{2}-[0-9]{2}$",options:.regularExpression) != nil else {return nil}
        let formatter = DateFormatter();formatter.calendar = Calendar(identifier:.gregorian)
        formatter.locale = Locale(identifier:"en_US_POSIX");formatter.timeZone = TimeZone(secondsFromGMT:0)
        formatter.dateFormat = "yyyy-MM-dd";formatter.isLenient = false
        guard let date = formatter.date(from:value),formatter.string(from:date) == value else {return nil};return date
    }
    static func iso(_ date:Date,timeZone:TimeZone)->String {
        let formatter = DateFormatter();formatter.calendar = Calendar(identifier:.gregorian)
        formatter.locale = Locale(identifier:"en_US_POSIX");formatter.timeZone = timeZone;formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from:date)
    }
    // Only two complete, unambiguous numeric date formats are recognized.
    // Relative prose, incomplete dates and story days are never converted.
    static func explicitISO(_ value:String)->String? {
        let value = value.trimmingCharacters(in:.whitespacesAndNewlines)
        if isISO(value) {return value}
        guard value.range(of:"^[0-9]{2}\\.[0-9]{2}\\.[0-9]{4}$",options:.regularExpression) != nil else {return nil}
        let p = value.split(separator:".");let iso = "\(p[2])-\(p[1])-\(p[0])"
        return isISO(iso) ? iso : nil
    }
}
struct WorkplaceGenieWorkIntent: Equatable, Sendable {
    var kind: WorkplaceGenieWorkKind?
    var requiresChoice: Bool
    var matchedKinds: [WorkplaceGenieWorkKind]
}
enum WorkplaceGenieWorkIntentParser {
    // This is a transparent command hint, not a semantic model. It never
    // extracts dates, assigns people or changes project data.
    static func parse(_ text:String,selectedKind:WorkplaceGenieWorkKind? = nil)->WorkplaceGenieWorkIntent {
        if let selectedKind {return .init(kind:selectedKind,requiresChoice:false,matchedKinds:[selectedKind])}
        let value = text.folding(options:[.caseInsensitive,.diacriticInsensitive],locale:Locale(identifier:"en_US_POSIX"))
        let rules:[(WorkplaceGenieWorkKind,[String])] = [
            (.analysisReview,["analyse","analysis","auswert","breakdown"]),
            (.shootingPlan,["drehplan","shooting plan","shooting schedule"]),
            (.callSheet,["dispo","call sheet"]),
            (.personalBrief,["fur mich","mein tag","meine aufgaben","personal brief","my day"]),
            (.search,["suche","suchen","search","finde","find "])
        ]
        let matches = rules.filter{rule in rule.1.contains(where:value.contains)}.map(\.0)
        return .init(kind:matches.count == 1 ? matches[0] : nil,requiresChoice:matches.count != 1,matchedKinds:matches)
    }
}
#endif

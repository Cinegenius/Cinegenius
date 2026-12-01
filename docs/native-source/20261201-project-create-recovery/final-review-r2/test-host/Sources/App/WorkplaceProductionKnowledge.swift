#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit

enum WorkplaceKnowledgeDepartmentID {
    // Exact catalog IDs, including its three views. Display names, job titles
    // and catalog aliases do not establish a department assignment.
    static let canonicalIDs:Set<String> = [
        "produktion","regie","kamera","licht","grip","ton","art","kostuem","maske","post","musik",
        "set-logistik","cast","sfx","broadcast","virtual","redaktion","social","foto","ki","drehbuch",
        "public-relations","sicherheit-sanitaetsdienst","catering-setverpflegung","filmtiere-tiertraining",
        "view.aufnahmeleitung","view.vfx","view.script-conti"
    ]
    static func normalized(_ value:String)->String? {
        let literal = value.trimmingCharacters(in:.whitespacesAndNewlines)
        let canonical = literal.lowercased(with:Locale(identifier:"en_US_POSIX"))
        if canonicalIDs.contains(canonical) {return canonical}
        // Preserve the explicit local custom ID; never create an ID from a
        // free-text department name or merge custom departments by their name.
        if literal.utf8.count == 36,UUID(uuidString:literal) != nil {return literal}
        return nil
    }
}

struct WorkplaceKnowledgeSourcePin: Codable, Equatable, Hashable, Sendable {
    var sourceID: String
    var fingerprint: String
}
struct WorkplaceKnowledgeSource: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var fingerprint: String
    var documentID: UUID
    var sourceSHA256: String
    var revision: Int
    var version: String
    var title: String
    var kind: String
    var updatedAt: Date
    var release: WorkplaceKnowledgeRelease
    var pin: WorkplaceKnowledgeSourcePin { .init(sourceID:id,fingerprint:fingerprint) }
    var document: WorkplaceGenieWorkDocument {
        .init(documentID:documentID,sourceSHA256:sourceSHA256,documentRevision:revision,sourceVersion:version,
              documentType:kind,title:title,contentFingerprint:fingerprint)
    }
}
struct WorkplaceKnowledgePersonOccurrence: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var sourceID: String
    var label: String
    var roleText: String?
    var jobText: String?
    var departmentText: String?
    var source: WorkplaceGenieWorkSourceRef
}
enum WorkplaceKnowledgeRelationKind: String, Codable, Sendable {
    case hasRole, hasJob, inDepartment, hasAddress, sceneAtLocation, plannedOnDay
}
struct WorkplaceKnowledgeRelation: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var subjectID: String
    var kind: WorkplaceKnowledgeRelationKind
    var objectID: String?
    var literal: String?
    var sources: [WorkplaceGenieWorkSourceRef]
}
enum WorkplaceKnowledgeIssueCode: String, Codable, Sendable {
    case textCompletenessUnverified, blankExtractedPages, analysisUnavailable, unparsedDate
    case staleCallSheetSnapshot, removedShootDay, staleReportSource, pendingAIReport, conflictingReviews
}
struct WorkplaceKnowledgeIssue: Codable, Equatable, Identifiable, Sendable {
    var code: WorkplaceKnowledgeIssueCode
    var sourceID: String
    var relatedID: String? = nil
    var count: Int? = nil
    var id: String { "\(sourceID):\(code.rawValue):\(relatedID ?? "")" }
}
enum WorkplaceProductionKnowledgeError: Error, Equatable, Sendable {
    case duplicateDocument, invalidSource, tooLarge, projectMismatch, invalidReport
}
struct WorkplaceProductionKnowledgeIndex: Codable, Equatable, Sendable {
    var projectID: UUID?
    var sources: [WorkplaceKnowledgeSource]
    var people: [WorkplaceKnowledgePersonOccurrence]
    var facts: [WorkplaceKnowledgeFact]
    var relations: [WorkplaceKnowledgeRelation]
    var issues: [WorkplaceKnowledgeIssue]
    var staleFactIDs: Set<String>

    // The caller supplies drafts read from this project's scoped store. There
    // is no filesystem search, cross-project fallback, write or release action.
    static func build(projectID:UUID?,drafts:[WorkplaceScreenplayDraft],reports:[WorkplaceGenieWorkReport] = []) throws -> Self {
        guard drafts.count <= 1_000,reports.count <= 1_000 else { throw WorkplaceProductionKnowledgeError.tooLarge }
        guard Set(drafts.map(\.id)).count == drafts.count else { throw WorkplaceProductionKnowledgeError.duplicateDocument }
        var builder = WorkplaceKnowledgeBuilder(index:.init(projectID:projectID,sources:[],people:[],facts:[],relations:[],issues:[],staleFactIDs:[]))
        // Stable ordering changes neither the stored source nor planning order.
        for draft in drafts.sorted(by:{$0.id.uuidString < $1.id.uuidString}) { try builder.add(draft) }
        guard Set(reports.map(\.id)).count == reports.count else {throw WorkplaceProductionKnowledgeError.invalidReport}
        for report in reports.sorted(by:{$0.id.uuidString < $1.id.uuidString}) { try builder.register(report) }
        for report in reports.sorted(by:{$0.id.uuidString < $1.id.uuidString}) { try builder.add(report) }
        return builder.index
    }
    func requestDocuments(includePagesFrom drafts:[WorkplaceScreenplayDraft] = []) -> [WorkplaceGenieWorkDocument] {
        let originals = Dictionary(drafts.map{($0.id,$0)},uniquingKeysWith:{a,_ in a})
        return sources.map { source in
            var document = source.document
            if let draft = originals[source.documentID],draft.document.sha256 == source.sourceSHA256,draft.revision == source.revision {
                document.pages = draft.document.pages.map{.init(number:$0.number,text:$0.text)}
            }
            return document
        }
    }
}

private struct WorkplaceKnowledgeBuilder {
    var index: WorkplaceProductionKnowledgeIndex
    private var factLookup:[String:WorkplaceKnowledgeFact] = [:]
    private let encoder: JSONEncoder = {
        let value = JSONEncoder();value.outputFormatting = [.sortedKeys];value.dateEncodingStrategy = .millisecondsSince1970;return value
    }()
    init(index:WorkplaceProductionKnowledgeIndex) {self.index = index}
    mutating func add(_ draft:WorkplaceScreenplayDraft) throws {
        _ = try draft.document.validated()
        let workspace = draft.workspace ?? .init()
        _ = try workspace.validated(analysis:draft.analysis)
        if let analysis = draft.analysis { _ = try analysis.validated(for:draft.document,allowReviewedEntries:true) }
        guard draft.revision >= 0 else {throw WorkplaceProductionKnowledgeError.invalidSource}
        var semantic = draft
        semantic.revision = 0;semantic.updatedAt = Date(timeIntervalSince1970:0)
        var semanticWorkspace = workspace;semanticWorkspace.schedulePublications = nil
        semantic.workspace = semanticWorkspace
        let fingerprint = Self.sha(try encoder.encode(semantic))
        let source = WorkplaceKnowledgeSource(id:draft.id.uuidString.lowercased(),fingerprint:fingerprint,documentID:draft.id,
            sourceSHA256:draft.document.sha256,revision:draft.revision,version:draft.displayVersion,title:draft.displayTitle,
            kind:draft.effectiveDocumentType.rawValue,updatedAt:draft.updatedAt,release:.draft)
        index.sources.append(source)
        index.issues.append(.init(code:.textCompletenessUnverified,sourceID:source.id))
        let blanks = draft.document.pages.filter{$0.text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty}.count
        if blanks > 0 {index.issues.append(.init(code:.blankExtractedPages,sourceID:source.id,count:blanks))}
        if let analysis = draft.analysis {
            for scene in analysis.scenes {
                let edit = workspace.scene(scene)
                var reference = ref(source,sceneID:scene.id,page:scene.sourcePage,line:scene.sourceLine)
                reference.fieldID = "scene.heading"
                if edit.heading == scene.heading {reference.quote = scene.heading}
                try addFact(source,localID:"scene:\(scene.id)",kind:.scene,text:edit.heading,sceneIDs:[scene.id],
                    statement:edit.heading == scene.heading ? .sourceExplicit : .userEntered,sources:[reference])
                if !edit.synopsis.isEmpty {
                    reference.quote = nil;reference.fieldID = "scene.synopsis"
                    try addFact(source,localID:"synopsis:\(scene.id)",kind:.observation,text:edit.synopsis,sceneIDs:[scene.id],
                        statement:edit.synopsis == scene.synopsis ? .inferred : .userEntered,sources:[reference])
                }
                for entry in workspace.entries(for:scene) where entry.review != .rejected {
                    let refs = entry.evidence.map { evidence -> WorkplaceGenieWorkSourceRef in
                        var r = ref(source,sceneID:scene.id,entryID:entry.id,page:evidence.page)
                        r.quote = evidence.quote;return r
                    }
                    var fallback = ref(source,sceneID:scene.id,entryID:entry.id);fallback.fieldID = "workspace.entry"
                    let statement:WorkplaceKnowledgeStatement = entry.edited || entry.interpretation == nil ? .userEntered : entry.interpretation == .explicit ? .sourceExplicit : .inferred
                    let kind:WorkplaceKnowledgeFactKind = entry.category == .locations ? .location : entry.category == .continuity ? .continuity : .requirement
                    try addFact(source,localID:"entry:\(entry.id)",kind:kind,text:entry.text,
                        departmentID:entry.departmentID ?? Self.department(entry.category),sceneIDs:[scene.id],statement:statement,
                        review:entry.review == .accepted ? .accepted : .pending,sources:refs.isEmpty ? [fallback] : refs)
                }
            }
            for day in workspace.days {
                for (order,sceneID) in day.sceneIDs.enumerated() {
                    var r = ref(source,sceneID:sceneID);r.dayID = day.id;r.fieldID = "workspace.days.sceneIDs"
                    try addFact(source,localID:"day:\(day.id):\(sceneID)",kind:.assignment,text:String(order+1),sceneIDs:[sceneID],statement:.userEntered,sources:[r])
                    index.relations.append(.init(id:stable(source,"relation:day:\(day.id):\(sceneID)"),subjectID:sceneID,kind:.plannedOnDay,objectID:day.id,literal:nil,sources:[r]))
                }
            }
        } else {index.issues.append(.init(code:.analysisUnavailable,sourceID:source.id))}
        for sheet in workspace.callSheets ?? [] {
            _ = try sheet.validated(analysis:draft.analysis)
            let stale = workspace.callSheetNeedsRefresh(dayID:sheet.dayID,analysis:draft.analysis)
            let removed = !workspace.days.contains(where:{$0.id == sheet.dayID})
            if stale {index.issues.append(.init(code:.staleCallSheetSnapshot,sourceID:source.id,relatedID:sheet.dayID))}
            if removed {index.issues.append(.init(code:.removedShootDay,sourceID:source.id,relatedID:sheet.dayID))}
            let date = sheet.date.flatMap(WorkplaceKnowledgeDate.explicitISO)
            if let raw = sheet.date,!raw.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,date == nil {
                index.issues.append(.init(code:.unparsedDate,sourceID:source.id,relatedID:sheet.dayID))
            }
            let fields:[(String,String,WorkplaceKnowledgeTimeKind?)] = [
                ("callTime",sheet.callTime,.generalCall),("shootingStart",sheet.shootingStart,.shootingStart),
                ("lunch",sheet.lunch,.lunch),("wrap",sheet.wrap,.plannedWrap),
                ("meetingPoint",sheet.meetingPoint,nil),("contacts",sheet.contacts,nil),("notes",sheet.notes,nil)]
            for (key,value,timeKind) in fields where !value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {
                var r = ref(source);r.dayID = sheet.dayID;r.fieldID = "callSheet.\(key)"
                try addFact(source,localID:"callSheet:\(sheet.dayID):\(key)",kind:timeKind == nil ? .observation : .time,text:value,
                    sceneIDs:sheet.source.scenes.map(\.id),dateISO:date,
                    time:timeKind.map{.init(kind:$0,scope:.planned,literalValue:value,dateISO:date)},statement:.userEntered,sources:[r],stale:stale || removed)
            }
            // A saved Dispo is its own dated occurrence. Read its preserved
            // snapshot, not today's changed analysis, and retain each proof.
            for scene in sheet.source.scenes {
                var headingRef = ref(source,sceneID:scene.id,page:scene.sourcePage,line:scene.sourceLine)
                headingRef.dayID = sheet.dayID;headingRef.fieldID = "callSheet.scene.heading"
                try addFact(source,localID:"callSheet:\(sheet.dayID):scene:\(scene.id)",kind:.scene,text:scene.heading,
                    sceneIDs:[scene.id],dateISO:date,statement:.userEntered,sources:[headingRef],stale:stale || removed)
                for entry in scene.entries where entry.review != .rejected {
                    var refs = entry.evidence.map { evidence -> WorkplaceGenieWorkSourceRef in
                        var r = ref(source,sceneID:scene.id,entryID:entry.id,page:evidence.page)
                        r.dayID = sheet.dayID;r.quote = evidence.quote;return r
                    }
                    if refs.isEmpty {
                        var r = ref(source,sceneID:scene.id,entryID:entry.id);r.dayID = sheet.dayID;r.fieldID = "callSheet.scene.entry";refs = [r]
                    }
                    let statement:WorkplaceKnowledgeStatement = entry.edited || entry.interpretation == nil ? .userEntered : entry.interpretation == .explicit ? .sourceExplicit : .inferred
                    try addFact(source,localID:"callSheet:\(sheet.dayID):entry:\(entry.id)",kind:.requirement,text:entry.text,
                        departmentID:entry.departmentID ?? Self.department(entry.category),sceneIDs:[scene.id],dateISO:date,
                        statement:statement,review:entry.review == .accepted ? .accepted : .pending,sources:refs,stale:stale || removed)
                }
            }
            for (sceneID,note) in sheet.sceneNotes.sorted(by:{$0.key < $1.key}) where !note.isEmpty {
                var r = ref(source,sceneID:sceneID);r.dayID = sheet.dayID;r.fieldID = "callSheet.sceneNotes"
                try addFact(source,localID:"callSheet:\(sheet.dayID):note:\(sceneID)",kind:.observation,text:note,sceneIDs:[sceneID],dateISO:date,statement:.userEntered,sources:[r],stale:stale || removed)
            }
        }
        if let template = workspace.productionTemplate {try add(template,source:source)}
    }
    mutating func add(_ template:WorkplaceProductionTemplate,source:WorkplaceKnowledgeSource) throws {
        _ = try template.validated()
        let date = template.formValues["shootDate"].flatMap(WorkplaceKnowledgeDate.explicitISO)
        if let raw = template.formValues["shootDate"],!raw.isEmpty,date == nil {index.issues.append(.init(code:.unparsedDate,sourceID:source.id,relatedID:"shootDate"))}
        let fieldTimes:[String:WorkplaceKnowledgeTimeKind] = template.kind == .callSheet ? ["generalCall":.generalCall,"shootingStart":.shootingStart,"lunch":.lunch,"plannedWrap":.plannedWrap] : [:]
        for section in template.definition.sections {
            for field in section.fields {
                guard let value = template.formValues[field.id],!value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {continue}
                var r = ref(source);r.fieldID = field.id
                let kind = fieldTimes[field.id]
                let origin = originValue(template,fieldID:field.id,value:value)
                try addFact(source,localID:"field:\(field.id)",kind:kind == nil ? .observation : .time,text:value,dateISO:date,
                    time:kind.map{.init(kind:$0,scope:.planned,literalValue:value,dateISO:date)},statement:origin?.statement ?? .userEntered,
                    sources:Self.refs((origin?.sources ?? [])+[r]))
            }
        }
        for table in template.definition.tables {
            for row in template.tables[table.id] ?? [] {
                let rowID = row.id.uuidString.lowercased()
                var base = ref(source);base.tableID = table.id;base.rowID = rowID
                let personValue = Self.nonempty(row.values["person"])
                let personOrigin = personValue.flatMap{originValue(template,tableID:table.id,rowID:row.id,fieldID:"person",value:$0)}
                var personID:String? = nil
                if let personValue,personOrigin == nil || personOrigin?.statement == .sourceExplicit || personOrigin?.statement == .userEntered {
                    var personRef = base;personRef.fieldID = "person"
                    let occurrence = WorkplaceKnowledgePersonOccurrence(id:stable(source,"person:\(table.id):\(rowID)"),sourceID:source.id,label:personValue,
                        roleText:Self.nonempty(row.values["role"]),jobText:Self.nonempty(row.values["job"]),departmentText:Self.nonempty(row.values["department"]),source:personRef)
                    index.people.append(occurrence);personID = occurrence.id
                    try addFact(source,localID:"person:\(table.id):\(rowID)",kind:.person,text:personValue,personIDs:[occurrence.id],dateISO:date,
                        statement:personOrigin?.statement ?? .userEntered,sources:Self.refs((personOrigin?.sources ?? [])+[personRef]))
                    for (field,kind) in [("role",WorkplaceKnowledgeRelationKind.hasRole),("job",.hasJob),("department",.inDepartment)] {
                        if let value = Self.nonempty(row.values[field]) {
                            let origin = originValue(template,tableID:table.id,rowID:row.id,fieldID:field,value:value)
                            guard origin == nil || origin?.statement == .sourceExplicit || origin?.statement == .userEntered else {continue}
                            var r = base;r.fieldID = field
                            index.relations.append(.init(id:stable(source,"relation:\(table.id):\(rowID):\(field)"),subjectID:occurrence.id,kind:kind,objectID:nil,literal:value,
                                sources:Self.refs((personOrigin?.sources ?? [])+(origin?.sources ?? [])+[personRef,r])))
                        }
                    }
                }
                let rowDate = row.values["shootDate"].flatMap(WorkplaceKnowledgeDate.explicitISO) ?? date
                for column in table.columns {
                    guard column.id != "person",let value = row.values[column.id],!value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {continue}
                    var r = base;r.fieldID = column.id
                    let origin = originValue(template,tableID:table.id,rowID:row.id,fieldID:column.id,value:value)
                    let timeKind = Self.timeKind(template:template.kind,tableID:table.id,fieldID:column.id)
                    let people = personID.map{[$0]} ?? []
                    let department = Self.nonempty(row.values["department"])
                    // Free-text departments remain literal values. A local
                    // profile filter must select a canonical ID explicitly.
                    let canonicalDepartment = department.flatMap(WorkplaceKnowledgeDepartmentID.normalized)
                    let kind:WorkplaceKnowledgeFactKind = timeKind != nil ? .time : column.id == "location" ? .location : column.id == "role" ? .role : .observation
                    try addFact(source,localID:"row:\(table.id):\(rowID):\(column.id)",kind:kind,text:value,departmentID:canonicalDepartment,
                        personIDs:people,dateISO:rowDate,time:timeKind.map{.init(kind:$0,scope:$0 == .storyTime ? .story : .planned,literalValue:value,dateISO:rowDate)},
                        statement:origin?.statement ?? .userEntered,sources:Self.refs((origin?.sources ?? [])+[r]))
                }
                if let location = Self.nonempty(row.values["location"]),let address = Self.nonempty(row.values["address"]) {
                    var a = base;a.fieldID = "location";var b = base;b.fieldID = "address"
                    index.relations.append(.init(id:stable(source,"location:\(table.id):\(rowID)"),subjectID:stable(source,"location-occurrence:\(table.id):\(rowID)"),kind:.hasAddress,objectID:nil,literal:address,sources:[a,b]))
                    // This is one location occurrence, not a geocoded place or
                    // an alias connecting equal names elsewhere in the project.
                    _ = location
                }
            }
        }
    }
    mutating func register(_ report:WorkplaceGenieWorkReport) throws {
        guard report.projectID == index.projectID,report.result.projectID == index.projectID else {throw WorkplaceProductionKnowledgeError.projectMismatch}
        guard report.revision >= 0,report.result.schemaVersion == 1,
              report.createdAt.timeIntervalSince1970.isFinite,report.updatedAt.timeIntervalSince1970.isFinite,
              report.updatedAt >= report.createdAt,report.inputDocuments.allSatisfy({$0.pages == nil}),
              !index.sources.contains(where:{$0.documentID == report.id}) else {throw WorkplaceProductionKnowledgeError.invalidReport}
        let sourceSHA = Self.sha(try encoder.encode(report.result))
        var semantic = report;semantic.derivedDocumentID = nil;semantic.revision = 0;semantic.updatedAt = Date(timeIntervalSince1970:0)
        let fingerprint = Self.sha(try encoder.encode(semantic))
        index.sources.append(.init(id:report.id.uuidString.lowercased(),fingerprint:fingerprint,documentID:report.id,sourceSHA256:sourceSHA,
            revision:report.revision,version:String(report.revision),title:report.result.sections.first?.title ?? report.result.kind.rawValue,
            kind:"genieWorkReport"+(report.result.templateProposal.map{"."+$0.kind.rawValue} ?? ""),updatedAt:report.updatedAt,release:report.result.release))
    }
    mutating func add(_ report:WorkplaceGenieWorkReport) throws {
        let inputs = Dictionary(report.inputDocuments.map{($0.documentID,$0)},uniquingKeysWith:{a,_ in a})
        guard inputs.count == report.inputDocuments.count else {throw WorkplaceProductionKnowledgeError.invalidReport}
        let current = Dictionary(index.sources.map{($0.documentID,$0)},uniquingKeysWith:{a,_ in a})
        let reportID = report.id.uuidString.lowercased()
        let stale = report.inputDocuments.contains { pin in
            guard let source = current[pin.documentID] else {return true}
            return source.sourceSHA256 != pin.sourceSHA256 || source.revision != pin.documentRevision || source.fingerprint != pin.contentFingerprint
        }
        if stale {index.issues.append(.init(code:.staleReportSource,sourceID:reportID))}
        if report.result.review == .pending {index.issues.append(.init(code:.pendingAIReport,sourceID:reportID))}
        guard let reportSource = index.sources.first(where:{$0.documentID == report.id}) else {throw WorkplaceProductionKnowledgeError.invalidReport}
        if report.result.release == .withdrawn {return}
        for fact in report.result.extractedFacts ?? [] {
            guard fact.release == .draft,fact.statement == .sourceExplicit,
                  fact.personOccurrenceIDs.count == 1,!fact.sources.isEmpty else {throw WorkplaceProductionKnowledgeError.invalidReport}
            for r in fact.sources {guard let doc = inputs[r.documentID],doc.sourceSHA256 == r.sourceSHA256,
                doc.documentRevision == r.documentRevision,doc.sourceVersion == r.sourceVersion else {throw WorkplaceProductionKnowledgeError.invalidReport}}
            if fact.kind == .person,fact.review != .rejected,let reference = fact.sources.first,!index.people.contains(where:{$0.id == fact.personOccurrenceIDs[0]}) {
                index.people.append(.init(id:fact.personOccurrenceIDs[0],sourceID:reference.documentID.uuidString.lowercased(),label:fact.text,
                    roleText:nil,jobText:nil,departmentText:nil,source:reference))
            }
            try append(fact,stale:stale)
        }
        let items = report.result.sections.flatMap(\.items) + report.result.unknowns
        guard items.count <= 10_000 else {throw WorkplaceProductionKnowledgeError.tooLarge}
        for item in items where item.review != .rejected {
            guard !item.id.isEmpty,item.text.utf16.count <= 8_000,!item.text.contains("\0"),!item.sources.isEmpty || item.statement == .open || item.statement == .planningAssumption else {throw WorkplaceProductionKnowledgeError.invalidReport}
            for r in item.sources {
                guard let doc = inputs[r.documentID],doc.sourceSHA256 == r.sourceSHA256,doc.documentRevision == r.documentRevision,doc.sourceVersion == r.sourceVersion else {throw WorkplaceProductionKnowledgeError.invalidReport}
            }
            // Report items retain their base evidence and their report-local
            // identity; they are not promoted to source-explicit facts.
            let id = Self.sha(Data("\(index.projectID?.uuidString ?? "legacy")|report|\(reportID)|\(report.revision)|\(item.id)".utf8))
            var reportRef = ref(reportSource);reportRef.entryID = item.id;reportRef.fieldID = "report.item"
            var refs = item.sources;refs.append(reportRef)
            let baseFacts = item.factIDs.compactMap{factLookup[$0]}
            let dates = Set(baseFacts.compactMap{$0.dateISO ?? ($0.time?.scope == .story || $0.time?.scope == .live ? nil : $0.time?.dateISO)})
            let departments = Set(baseFacts.compactMap(\.departmentID))
            let fact = WorkplaceKnowledgeFact(id:id,kind:item.statement == .open ? .openQuestion : .observation,text:item.text,
                departmentID:departments.count == 1 ? departments.first : nil,
                personOccurrenceIDs:Array(Set(baseFacts.flatMap(\.personOccurrenceIDs))).sorted(),
                sceneIDs:Array(Set(item.sources.compactMap(\.sceneID) + baseFacts.flatMap(\.sceneIDs))).sorted(),
                dateISO:dates.count == 1 ? dates.first : nil,statement:item.statement,review:item.review,release:item.release,sources:refs)
            try append(fact,stale:stale)
        }
        if let proposal = report.result.templateProposal {
            var template = try WorkplaceProductionTemplate.make(kind:proposal.kind)
            for field in proposal.formFields {template.formValues[field.fieldID] = field.value}
            var links:[WorkplaceGenieWorkTemplateRowLink] = []
            for tableID in Set(proposal.tableRows.map(\.tableID)) {template.tables[tableID] = []}
            for row in proposal.tableRows {
                let localID = Self.uuid("\(reportID)|\(row.tableID)|\(row.id)")
                links.append(.init(localRowID:localID,proposalRowID:row.id))
                template.tables[row.tableID,default:[]].append(.init(id:localID,values:Dictionary(uniqueKeysWithValues:row.cells.map{($0.fieldID,$0.value)})))
            }
            template.genieOrigin = .init(reportID:report.id,reportRevision:report.revision,proposal:proposal,rowLinks:links)
            let start = index.facts.count
            try add(template,source:reportSource)
            if stale {index.staleFactIDs.formUnion(index.facts.dropFirst(start).map(\.id))}
        }
    }
    mutating func addFact(_ source:WorkplaceKnowledgeSource,localID:String,kind:WorkplaceKnowledgeFactKind,text:String,
        departmentID:String? = nil,personIDs:[String] = [],sceneIDs:[String] = [],dateISO:String? = nil,time:WorkplaceKnowledgeTime? = nil,
        statement:WorkplaceKnowledgeStatement,review:WorkplaceKnowledgeReview = .pending,sources:[WorkplaceGenieWorkSourceRef],stale:Bool = false) throws {
        let fact = WorkplaceKnowledgeFact(id:stable(source,localID),kind:kind,text:text,departmentID:departmentID,personOccurrenceIDs:personIDs,
            sceneIDs:sceneIDs,dateISO:dateISO,time:time,statement:statement,review:review,release:.draft,sources:sources)
        try append(fact,stale:stale)
    }
    mutating func append(_ fact:WorkplaceKnowledgeFact,stale:Bool) throws {
        if let old = factLookup[fact.id] {
            if old != fact {
                var comparable = old;comparable.review = fact.review
                guard comparable == fact else {throw WorkplaceProductionKnowledgeError.invalidReport}
                var unresolved = old;unresolved.review = .pending
                factLookup[fact.id] = unresolved
                if let position = index.facts.firstIndex(where:{$0.id == fact.id}) {index.facts[position] = unresolved}
                let issue = WorkplaceKnowledgeIssue(code:.conflictingReviews,sourceID:fact.sources.first?.documentID.uuidString.lowercased() ?? "",relatedID:fact.id)
                if !index.issues.contains(issue) {index.issues.append(issue)}
            }
            if stale {index.staleFactIDs.insert(fact.id)};return
        }
        guard index.facts.count < WorkplaceGenieWorkContract.maximumFacts else {throw WorkplaceProductionKnowledgeError.tooLarge}
        index.facts.append(fact);factLookup[fact.id] = fact;if stale {index.staleFactIDs.insert(fact.id)}
    }
    func ref(_ source:WorkplaceKnowledgeSource,sceneID:String? = nil,entryID:String? = nil,page:Int? = nil,line:Int? = nil)->WorkplaceGenieWorkSourceRef {
        .init(documentID:source.documentID,sourceSHA256:source.sourceSHA256,documentRevision:source.revision,sourceVersion:source.version,sceneID:sceneID,entryID:entryID,page:page,line:line)
    }
    func stable(_ source:WorkplaceKnowledgeSource,_ value:String)->String {
        Self.sha(Data("\(index.projectID?.uuidString.lowercased() ?? "legacy")|\(source.id)|\(source.fingerprint)|\(value)".utf8))
    }
    static func sha(_ data:Data)->String {SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
    static func refs(_ refs:[WorkplaceGenieWorkSourceRef])->[WorkplaceGenieWorkSourceRef] {
        var seen = Set<WorkplaceGenieWorkSourceRef>();return refs.filter{seen.insert($0).inserted}
    }
    func originValue(_ template:WorkplaceProductionTemplate,tableID:String? = nil,rowID:UUID? = nil,fieldID:String,value:String)->WorkplaceGenieWorkTemplateValue? {
        guard let origin = template.genieOrigin else {return nil}
        let field:WorkplaceGenieWorkTemplateValue?
        if let tableID,let rowID,let link = origin.rowLinks.first(where:{$0.localRowID == rowID}) {
            field = origin.proposal.tableRows.first(where:{$0.id == link.proposalRowID && $0.tableID == tableID})?.cells.first(where:{$0.fieldID == fieldID})
        } else if tableID == nil {field = origin.proposal.formFields.first(where:{$0.fieldID == fieldID})}
        else {field = nil}
        return field?.value == value ? field : nil
    }
    static func uuid(_ value:String)->UUID {
        let digest = sha(Data(value.utf8));let a = Array(digest)
        let text = String(a[0..<8])+"-"+String(a[8..<12])+"-"+String(a[12..<16])+"-"+String(a[16..<20])+"-"+String(a[20..<32])
        return UUID(uuidString:text)!
    }
    static func nonempty(_ value:String?)->String? {guard let value,!value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else {return nil};return value}
    static func department(_ category:WorkplaceScreenplayCategory)->String {
        switch category {
        case .director:return "regie"
        case .cast,.extras:return "cast"
        case .costume:return "kostuem"
        case .makeup:return "maske"
        case .props,.setDressing:return "art"
        case .locations:return "view.aufnahmeleitung"
        case .vehicles,.transport:return "set-logistik"
        case .animals:return "filmtiere-tiertraining"
        case .sfx:return "sfx"
        case .vfx:return "view.vfx"
        case .camera:return "kamera"
        case .lighting:return "licht"
        case .sound:return "ton"
        case .continuity:return "view.script-conti"
        case .production:return "produktion"
        default:return category.rawValue
        }
    }
    static func timeKind(template:WorkplaceProductionTemplateKind,tableID:String,fieldID:String)->WorkplaceKnowledgeTimeKind? {
        if fieldID == "storyTime" {return .storyTime}
        guard template == .callSheet else {return nil}
        if tableID == "crew" || tableID == "cast" {
            if fieldID == "personalWorkStart" {return .personalWorkStart}
            if fieldID == "personalWorkEnd" {return .personalWorkEnd}
        }
        if tableID == "crew" {return fieldID == "crewCall" ? .personalCall : fieldID == "wrap" ? .plannedWrap : nil}
        guard tableID == "cast" else {return nil}
        return ["pickup":WorkplaceKnowledgeTimeKind.pickup,"arrival":.arrival,"makeupCall":.makeup,"costumeCall":.costume,
                "travel":.travel,"onSet":.onSet,"soundReady":.other,"rehearsal":.rehearsal,"wrap":.plannedWrap][fieldID]
    }
}
#endif

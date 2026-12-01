#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

struct WorkplaceKnowledgeQuery: Codable, Equatable, Sendable {
    var personIDs: Set<String> = []
    var departmentIDs: Set<String> = []
    var dateISO: String? = nil
    var sourcePins: [WorkplaceKnowledgeSourcePin] = []
    var includeUnreviewed: Bool = false
}
enum WorkplaceKnowledgeQueryIssueCode: String, Codable, Sendable {
    case sourceSelectionRequired, sourceUnavailable, sourceChanged, personUnavailable, personSourceNotPinned
    case invalidDate, missingDate, invalidTimeZone, noPersonalWorkStart, noPersonalWorkEnd, noMatchingFacts, stalePlanningExcluded, missingSourceDependency, conflictingReviews
}
struct WorkplaceKnowledgeQueryIssue: Codable, Equatable, Identifiable, Sendable {
    var code: WorkplaceKnowledgeQueryIssueCode
    var sourceID: String? = nil
    var personID: String? = nil
    var id: String {"\(code.rawValue):\(sourceID ?? ""):\(personID ?? "")"}
}
struct WorkplaceKnowledgeConflict: Codable, Equatable, Identifiable, Sendable {
    var id: String
    var kind: String
    var factIDs: [String]
}
struct WorkplaceKnowledgeQueryResult: Codable, Equatable, Sendable {
    var facts: [WorkplaceKnowledgeFact]
    var sources: [WorkplaceKnowledgeSource]
    var missingInputs: [WorkplaceKnowledgeQueryIssue]
    var conflicts: [WorkplaceKnowledgeConflict]
    var staleSources: [WorkplaceKnowledgeSourcePin]
    // Date/time are caller supplied. This is a saved planning projection,
    // never a live position, clock-in record or automatically approved brief.
    var dateISO: String? = nil
    var timeZoneID: String? = nil
    var evaluatedAt: Date? = nil
}

enum WorkplaceProductionKnowledgeQuery {
    static func forToday(index:WorkplaceProductionKnowledgeIndex,personIDs:Set<String>,departmentIDs:Set<String>,date:Date,
        timeZoneID:String,clock:Date,pinnedSources:[WorkplaceKnowledgeSourcePin],includeUnreviewed:Bool = false)->WorkplaceKnowledgeQueryResult {
        guard let zone = TimeZone(identifier:timeZoneID) else {
            return .init(facts:[],sources:[],missingInputs:[.init(code:.invalidTimeZone)],conflicts:[],staleSources:[],evaluatedAt:clock)
        }
        let day = WorkplaceKnowledgeDate.iso(date,timeZone:zone)
        var result = query(index:index,query:.init(personIDs:personIDs,departmentIDs:departmentIDs,dateISO:day,sourcePins:pinnedSources,includeUnreviewed:includeUnreviewed))
        result.timeZoneID = timeZoneID;result.evaluatedAt = clock
        return result
    }
    static func query(index:WorkplaceProductionKnowledgeIndex,query:WorkplaceKnowledgeQuery)->WorkplaceKnowledgeQueryResult {
        var result = WorkplaceKnowledgeQueryResult(facts:[],sources:[],missingInputs:[],conflicts:[],staleSources:[],dateISO:query.dateISO)
        if let day = query.dateISO,!WorkplaceKnowledgeDate.isISO(day) {result.missingInputs.append(.init(code:.invalidDate));return result}
        guard !query.sourcePins.isEmpty else {result.missingInputs.append(.init(code:.sourceSelectionRequired));return result}
        let sources = Dictionary(index.sources.map{($0.id,$0)},uniquingKeysWith:{a,_ in a})
        var validSources = Set<String>()
        for pin in Array(Set(query.sourcePins)).sorted(by:{$0.sourceID < $1.sourceID}) {
            guard let source = sources[pin.sourceID] else {
                result.staleSources.append(pin);result.missingInputs.append(.init(code:.sourceUnavailable,sourceID:pin.sourceID));continue
            }
            guard source.fingerprint == pin.fingerprint else {
                result.staleSources.append(pin);result.missingInputs.append(.init(code:.sourceChanged,sourceID:pin.sourceID));continue
            }
            validSources.insert(pin.sourceID);result.sources.append(source)
        }
        let people = Dictionary(index.people.map{($0.id,$0)},uniquingKeysWith:{a,_ in a})
        var validPeople = Set<String>()
        for id in query.personIDs.sorted() {
            guard let person = people[id] else {result.missingInputs.append(.init(code:.personUnavailable,personID:id));continue}
            guard validSources.contains(person.sourceID) else {result.missingInputs.append(.init(code:.personSourceNotPinned,sourceID:person.sourceID,personID:id));continue}
            validPeople.insert(id)
        }
        // A broken personal binding cannot widen the search to all people.
        if !query.personIDs.isEmpty,validPeople.isEmpty {return result}
        var missingDateSources = Set<String>(),staleSources = Set<String>(),dependencies = Set<String>()
        for fact in index.facts {
            guard fact.review != .rejected,fact.release != .withdrawn,
                  query.includeUnreviewed || fact.review == .accepted || fact.statement == .userEntered else {continue}
            let refSourceIDs = Set(fact.sources.map{$0.documentID.uuidString.lowercased()})
            guard !refSourceIDs.isEmpty,!refSourceIDs.isDisjoint(with:validSources) else {continue}
            guard refSourceIDs.isSubset(of:validSources) else {dependencies.formUnion(refSourceIDs.subtracting(validSources));continue}
            // The pinned source is a whole saved draft, but evidence may refer
            // to an older snapshot/report version. Check every reference too.
            guard fact.sources.allSatisfy({ ref in
                guard let source = sources[ref.documentID.uuidString.lowercased()] else {return false}
                return source.sourceSHA256 == ref.sourceSHA256 && source.revision == ref.documentRevision && source.version == ref.sourceVersion
            }) else {staleSources.formUnion(refSourceIDs);continue}
            if index.staleFactIDs.contains(fact.id) {staleSources.formUnion(refSourceIDs);continue}
            if let time = fact.time,time.scope == .story || time.scope == .live {continue}
            if let time = fact.time,[.personalCall,.personalWorkStart,.personalWorkEnd].contains(time.kind),
               fact.statement != .sourceExplicit && fact.statement != .userEntered {continue}
            let personMatch = !Set(fact.personOccurrenceIDs).isDisjoint(with:validPeople)
            let departmentMatch = fact.departmentID.map{query.departmentIDs.contains($0)} ?? false
            let generalTime = fact.personOccurrenceIDs.isEmpty && fact.time.map{[.generalCall,.shootingStart,.lunch,.plannedWrap].contains($0.kind)} == true
            let generalPlace = fact.personOccurrenceIDs.isEmpty && fact.sources.contains { ref in
                if ref.fieldID == "callSheet.meetingPoint" || ref.fieldID == "generalCallLocation" {return true}
                return sources[ref.documentID.uuidString.lowercased()]?.kind == "callSheet" && ref.tableID == "locations" &&
                    ["locationType","location","address","access","base","techbase","permission","notes"].contains(ref.fieldID ?? "")
            }
            if !query.personIDs.isEmpty || !query.departmentIDs.isEmpty {
                guard personMatch || departmentMatch || generalTime || generalPlace else {continue}
            }
            if let day = query.dateISO {
                guard let factDay = fact.dateISO ?? fact.time?.dateISO else {missingDateSources.formUnion(refSourceIDs);continue}
                guard factDay == day else {continue}
            }
            result.facts.append(fact)
        }
        for source in missingDateSources.sorted() {result.missingInputs.append(.init(code:.missingDate,sourceID:source))}
        for source in staleSources.sorted() {result.missingInputs.append(.init(code:.stalePlanningExcluded,sourceID:source))}
        for source in dependencies.sorted() {result.missingInputs.append(.init(code:.missingSourceDependency,sourceID:source))}
        for issue in index.issues where issue.code == .conflictingReviews && validSources.contains(issue.sourceID) {
            let value = WorkplaceKnowledgeQueryIssue(code:.conflictingReviews,sourceID:issue.sourceID)
            if !result.missingInputs.contains(value) {result.missingInputs.append(value)}
        }
        // General/team calls and on-set appointments never fill either slot.
        for id in validPeople.sorted() {
            if !result.facts.contains(where:{$0.personOccurrenceIDs.contains(id) && $0.time?.kind == .personalWorkStart}) {result.missingInputs.append(.init(code:.noPersonalWorkStart,personID:id))}
            if !result.facts.contains(where:{$0.personOccurrenceIDs.contains(id) && $0.time?.kind == .personalWorkEnd}) {result.missingInputs.append(.init(code:.noPersonalWorkEnd,personID:id))}
        }
        result.conflicts = conflicts(result.facts)
        if result.facts.isEmpty {result.missingInputs.append(.init(code:.noMatchingFacts))}
        return result
    }
    private static func conflicts(_ facts:[WorkplaceKnowledgeFact])->[WorkplaceKnowledgeConflict] {
        var groups:[String:[WorkplaceKnowledgeFact]] = [:]
        for fact in facts {
            guard let time = fact.time,time.scope == .planned || time.scope == .source,
                  let date = fact.dateISO ?? time.dateISO else {continue}
            // Different source versions are displayed side by side. They are
            // never silently replaced with the latest date or release state.
            let teamScope = fact.sources.map{"\($0.documentID.uuidString):\($0.dayID ?? "template")"}.sorted().joined(separator:",")
            let people = fact.personOccurrenceIDs.isEmpty ? ["team:\(teamScope)"] : fact.personOccurrenceIDs.sorted()
            for person in people {
                let key = "\(date)|\(time.kind.rawValue)|\(person)"
                groups[key,default:[]].append(fact)
            }
        }
        return groups.keys.sorted().compactMap { key in
            let values = groups[key] ?? []
            guard Set(values.compactMap{$0.time?.literalValue}).count > 1 else {return nil}
            return .init(id:key,kind:"conflictingPlannedTimes",factIDs:values.map(\.id).sorted())
        }
    }
}
#endif

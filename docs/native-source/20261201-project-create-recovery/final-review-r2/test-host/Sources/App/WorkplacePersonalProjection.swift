#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

// A read-only projection of explicitly pinned local project knowledge. A local
// profile is not a project membership, a name match, or a work-time record.
struct WorkplacePersonalProjection:Equatable,Sendable {
    enum Mode:Equatable,Sendable {case today,mine}
    enum Failure:Error {case wrongProject}
    let mode:Mode
    let dateISO:String?
    let timeZoneID:String?
    let people:[WorkplaceKnowledgePersonOccurrence]
    let personalTimes:[WorkplaceKnowledgeFact]
    let appointments:[WorkplaceKnowledgeFact]
    let generalTimes:[WorkplaceKnowledgeFact]
    let contextFacts:[WorkplaceKnowledgeFact]
    let workFacts:[WorkplaceKnowledgeFact]
    let sources:[WorkplaceKnowledgeSource]
    let issues:[String]
    let conflicts:[WorkplaceKnowledgeConflict]
    let staleSources:[WorkplaceKnowledgeSourcePin]

    static func make(index:WorkplaceProductionKnowledgeIndex,context:WorkplacePersonalContext,projectID:UUID?,mode:Mode,clock:Date,
                     departmentBindings:[WorkplaceTodayDepartmentMapping.ViewBinding] = []) throws -> Self {
        guard index.projectID == projectID else {throw Failure.wrongProject}
        _ = try context.validated()
        let selected=Set(context.personLinks.map(\.personID))
        let pinned=Set(context.sourcePins)
        let sourceMap=Dictionary(index.sources.map{($0.id,$0)},uniquingKeysWith:{a,_ in a})
        let confirmedPeople=index.people.filter { person in
            context.personLinks.contains {link in
                link.personID == person.id && link.source.sourceID == person.sourceID && pinned.contains(link.source) &&
                sourceMap[person.sourceID]?.fingerprint == link.source.fingerprint
            }
        }
        let validPeople=Set(confirmedPeople.map(\.id))
        let departments=WorkplaceTodayDepartmentMapping.sourceKeys(for:context.departmentIDs,bindings:departmentBindings)
        var issues:[String]=[]
        if context.personLinks.isEmpty {issues.append("personNotLinked")}
        if context.functionText == nil {issues.append("functionNotSelected")}
        if context.departmentIDs.isEmpty {issues.append("departmentNotSelected")}
        if context.timeZoneID == nil {issues.append("timeZoneNotSelected")}
        if selected != validPeople {issues.append("personLinkChanged")}
        let result:WorkplaceKnowledgeQueryResult
        if mode == .today {
            guard let zone=context.timeZoneID else {
                return .init(mode:mode,dateISO:nil,timeZoneID:nil,people:confirmedPeople,personalTimes:[],appointments:[],generalTimes:[],contextFacts:[],workFacts:[],sources:[],issues:issues,conflicts:[],staleSources:[])
            }
            result=WorkplaceProductionKnowledgeQuery.forToday(index:index,personIDs:selected,departmentIDs:departments,date:clock,
                timeZoneID:zone,clock:clock,pinnedSources:context.sourcePins,includeUnreviewed:context.includeUnreviewed)
        } else {
            result=WorkplaceProductionKnowledgeQuery.query(index:index,query:.init(personIDs:selected,departmentIDs:departments,
                sourcePins:context.sourcePins,includeUnreviewed:context.includeUnreviewed))
        }
        issues.append(contentsOf:result.missingInputs.map{$0.code.rawValue})
        let generalKinds:Set<WorkplaceKnowledgeTimeKind>=[.generalCall,.shootingStart,.lunch,.plannedWrap]
        let personalKinds:Set<WorkplaceKnowledgeTimeKind>=[.personalCall,.personalWorkStart,.personalWorkEnd]
        let own:(WorkplaceKnowledgeFact)->Bool = {!Set($0.personOccurrenceIDs).isDisjoint(with:validPeople)}
        let general:(WorkplaceKnowledgeFact)->Bool = {$0.personOccurrenceIDs.isEmpty && $0.time.map{generalKinds.contains($0.kind)} == true}
        let commonPlace:(WorkplaceKnowledgeFact)->Bool = {fact in
            guard fact.personOccurrenceIDs.isEmpty else{return false}
            return fact.sources.contains {ref in
                ref.fieldID == "callSheet.meetingPoint" || ref.fieldID == "generalCallLocation" ||
                (sourceMap[ref.documentID.uuidString.lowercased()]?.kind == "callSheet" && ref.tableID == "locations" &&
                 ["locationType","location","address","access","base","techbase","permission","notes"].contains(ref.fieldID ?? ""))
            }
        }
        // A department filter must never turn another person's time into mine.
        // With no explicit personal/craft selection, show common context only.
        let visible=result.facts.filter {fact in
            if !fact.personOccurrenceIDs.isEmpty {return own(fact)}
            return general(fact) || commonPlace(fact) || fact.departmentID.map{departments.contains($0)} == true
        }
        let personalTimes=visible.filter{own($0) && $0.time.map{personalKinds.contains($0.kind)} == true}
        let appointments=visible.filter{own($0) && $0.time != nil && ($0.time.map{!personalKinds.contains($0.kind)} ?? false)}
        let generalTimes=visible.filter(general)
        let contextFacts=visible.filter{$0.time == nil && commonPlace($0)}
        let workFacts=visible.filter{$0.time == nil && !commonPlace($0) && $0.kind != .person && $0.kind != .role}
        if !personalTimes.contains(where:{$0.time?.kind == .personalCall}) {issues.append("noPersonalCall")}
        let visibleIDs=Set(visible.map(\.id))
        return .init(mode:mode,dateISO:result.dateISO,timeZoneID:context.timeZoneID,people:confirmedPeople,
            personalTimes:personalTimes,appointments:appointments,generalTimes:generalTimes,contextFacts:contextFacts,workFacts:workFacts,
            sources:result.sources,issues:Array(Set(issues)).sorted(),conflicts:result.conflicts.filter{Set($0.factIDs).isSubset(of:visibleIDs)},staleSources:result.staleSources)
    }
}
#endif

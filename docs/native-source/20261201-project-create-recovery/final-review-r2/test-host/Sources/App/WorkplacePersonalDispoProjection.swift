#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit
struct WorkplacePersonalDispoProjection:Equatable,Sendable {
    struct ShootingStart:Equatable,Sendable {
        let times:[WorkplacePersonalDispoTime]
        // These are original source labels, never translated or written back
        // into the canonical analysis. An empty list means an explicit start.
        let readinessLabels:[String]
        var usesReadiness:Bool {!readinessLabels.isEmpty}
    }
    enum Issue:String,Codable,Sendable {
        case analysisUnreviewed,sourceDateUnknown,dateConfirmedByUser,personNotSelected,timeZoneUnknown
        case workStartUnknown,shootingStartUnknown,breakUnknown,wrapUnknown,personalCallNotWorkStart
        case unitNotSelected,unclearTimes,unclearLocationRelevance,missingAddress,conflictingTimeValues
    }
    struct Place:Equatable,Identifiable,Sendable {
        let id:String;let name:String;let address:String?;let kind:WorkplacePersonalDispoLocationKind;let order:Int?
        let personalRelevant:Bool;let shootingLocation:Bool;let source:[WorkplacePersonalDispoEvidence]
    }
    let sourceDocumentID:UUID;let sourceSHA256:String;let sourceRevision:Int;let analysisFingerprint:String;let dayID:String
    let dateISO:String?;let sourceDateISO:String?;let dateWasConfirmedByUser:Bool;let shootingDay:String?;let timeZoneID:String?
    let person:WorkplacePersonalDispoPerson?;let department:String?;let role:String?;let unit:String?
    let personalTimes:[WorkplacePersonalDispoTime];let generalTimes:[WorkplacePersonalDispoTime];let unresolvedTimes:[WorkplacePersonalDispoTime]
    let notes:[WorkplacePersonalDispoNote];let contacts:[WorkplacePersonalDispoContact]
    // All operational day places for the map. Coordinates/geocoding are a
    // separate concern; the personal address list has a narrower filter.
    let places:[Place];let issues:[Issue]
    var reviewIssues:[WorkplacePersonalDispoReviewIssue] = []
    var reviewLabels:[String:String] = [:]
    var reviewOriginalPeople:[String:[String]] = [:]
    var correctedTimeIDs:Set<String> = []
    var localReviewConfirmed=false
    var localManualTimeIDs:Set<String> = []
    var origin:WorkplacePersonalDispoAnalysisOrigin? = nil
    var motives:[Place] {
        var result=places.filter(\.shootingLocation)
        let ordered=result.filter{$0.order != nil}.sorted{($0.order ?? 0)<($1.order ?? 0)}
        var next=0
        // Only reorder explicitly ordered slots. Unknown-order locations keep
        // their source-array positions; no original motif number is invented.
        for index in result.indices where result[index].order != nil {result[index]=ordered[next];next += 1}
        return result
    }
    var personalPlaces:[Place] {places.filter{$0.personalRelevant && !$0.shootingLocation}}
    // Weather always belongs to the source-ordered first motive of the selected
    // call sheet. Personal filters never substitute another weather location.
    var weatherMotive:Place? {motives.first}
    var shootingStart:ShootingStart {Self.shootingStart(in:generalTimes)}
    var remainingReadinessTimes:[WorkplacePersonalDispoTime] {
        let selected=shootingStart
        let used=Set(selected.times.map(\.id))
        let explicitMinutes=Set(selected.times.compactMap{WorkplacePersonalDispoTimeTerms.minute($0.literal)})
        return generalTimes.filter {time in
            guard time.kind == .onSet,!used.contains(time.id) else{return false}
            // The same source-supported clock need not occupy a second row.
            // A genuinely different readiness time remains visible as such.
            if !selected.usesReadiness,
               WorkplacePersonalDispoTimeTerms.readinessLabel(time) != nil,
               let minute=WorkplacePersonalDispoTimeTerms.minute(time.literal),explicitMinutes.contains(minute) {return false}
            return true
        }
    }
    private static func shootingStart(in times:[WorkplacePersonalDispoTime])->ShootingStart {
        let explicit=times.filter{$0.kind == .shootingStart && [.general,.units].contains($0.audience.kind)}
        if !explicit.isEmpty{return .init(times:explicit,readinessLabels:[])}
        let ready=times.compactMap{time -> (WorkplacePersonalDispoTime,String)? in
            guard let label=WorkplacePersonalDispoTimeTerms.readinessLabel(time) else{return nil}
            return(time,label)
        }
        var seen=Set<String>()
        return .init(times:ready.map{$0.0},readinessLabels:ready.map{$0.1}.filter{seen.insert($0).inserted})
    }
    static func make(record:WorkplacePersonalDispoStoredAnalysis,document:WorkplaceScreenplayDocument,selection:WorkplacePersonalDispoSelection,projectID:UUID?,timeCorrections:[WorkplacePersonalDispoTimeKindCorrection] = [],localReview:WorkplacePersonalDispoLocalReview? = nil) throws -> Self {
        guard record.projectID == projectID,selection.projectID == projectID else{throw WorkplacePersonalDispoError.wrongProject}
        _ = try selection.validated();_ = try record.analysis.validated(for:document)
        let fingerprint=try record.analysis.fingerprint()
        guard record.sourceRevision>=0,record.updatedAt.timeIntervalSince1970.isFinite,selection.sourceDocumentID == document.id,
              selection.sourceSHA256 == document.sha256,selection.analysisFingerprint == fingerprint,
              let day=record.analysis.days.first(where:{$0.id == selection.dayID}) else{throw WorkplacePersonalDispoError.invalidSelection}
        if let overrides=selection.personalPlaceIDs {guard Set(overrides).isSubset(of:Set(day.locations.map(\.id))) else{throw WorkplacePersonalDispoError.invalidSelection}}
        let person=selection.personID.flatMap{id in day.people.first{$0.id == id}}
        guard selection.personID == nil || person != nil else{throw WorkplacePersonalDispoError.invalidSelection}
        // Only the selected occurrence's explicitly sourced department may
        // be reused; no role/name alias or catalogue mapping is inferred.
        if let unit=selection.unit {guard day.availableUnits.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}) else{throw WorkplacePersonalDispoError.invalidSelection}}
        let department=selection.department ?? person?.department
        let unitApplies:(WorkplacePersonalDispoAudience)->Bool = {audience in
            guard let units=audience.units,!units.isEmpty else{return true}
            return selection.unit.map{selected in units.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,selected)}} ?? false
        }
        let relevant:(WorkplacePersonalDispoAudience)->Bool = {audience in
            guard unitApplies(audience) else{return false}
            switch audience.kind {
            case .general,.units:return true
            case .people:return person.map{audience.personIDs.contains($0.id)} ?? false
            case .departments:return department.map{audience.departments.contains($0)} ?? false
            case .unclear:return false
            }
        }
        let sourceReadiness=WorkplacePersonalDispoTimeTerms.sourceUnclassifiedReadinessTimes(analysis:record.analysis,document:document,dayID:day.id,unit:selection.unit)
        let readinessByID=Dictionary(uniqueKeysWithValues:sourceReadiness.map{($0.id,$0)})
        guard Set(timeCorrections.map(\.timeID)).count == timeCorrections.count else{throw WorkplacePersonalDispoError.invalidSelection}
        for correction in timeCorrections {_ = try correction.validated(for:record);guard correction.dayID == day.id else{throw WorkplacePersonalDispoError.invalidSelection}}
        let overrides=Dictionary(uniqueKeysWithValues:timeCorrections.map{($0.timeID,$0.correctedKind)})
        let sourceAdditions=(WorkplacePersonalDispoTimeTerms.sourceHeaderTimes(analysis:record.analysis,document:document,dayID:day.id)+WorkplacePersonalDispoTimeTerms.sourceUnitReadinessTimes(analysis:record.analysis,document:document,dayID:day.id)).filter{added in
            !timeCorrections.contains{correction in
                let original=correction.originalTime
                return original.literal == added.literal && original.audience.units == added.audience.units && original.evidence.contains{left in added.evidence.contains{right in left.page == right.page && (left.quote.contains(right.quote) || right.quote.contains(left.quote))}}
            }
        }
        let effectiveTimes=day.times.map{original -> WorkplacePersonalDispoTime in
            if let kind=overrides[original.id]{var value=original;value.kind=kind;return value}
            return readinessByID[original.id] ?? original
        }+sourceAdditions
        let personal=effectiveTimes.filter{$0.audience.kind == .people && relevant($0.audience) && $0.kind != .unclear}
        let general=effectiveTimes.filter{$0.audience.kind != .people && relevant($0.audience) && $0.kind != .unclear}
        let unresolved=effectiveTimes.filter{$0.kind == .unclear || $0.audience.kind == .unclear}
        let places=day.locations.map{Place(id:$0.id,name:$0.label,address:$0.address,kind:$0.kind,order:$0.order,personalRelevant:unitApplies($0.audience) && (selection.personalPlaceIDs.map{Set($0)}?.contains($0.id) ?? relevant($0.audience)),shootingLocation:$0.kind == .motive,source:$0.evidence)}
        var issues:[Issue]=[.analysisUnreviewed]
        if person == nil {issues.append(.personNotSelected)}
        if selection.unit == nil,!day.availableUnits.isEmpty {issues.append(.unitNotSelected)}
        if selection.timeZoneID == nil {issues.append(.timeZoneUnknown)}
        let date=selection.confirmedDateISO ?? day.dateISO
        if date == nil {issues.append(.sourceDateUnknown)}
        if selection.confirmedDateISO != nil {issues.append(.dateConfirmedByUser)}
        if !personal.contains(where:{$0.kind == .personalWorkStart}) {issues.append(.workStartUnknown)}
        let start=shootingStart(in:general)
        if start.times.isEmpty {issues.append(.shootingStartUnknown)}
        if !(personal+general).contains(where:{$0.kind == .breakTime}) {issues.append(.breakUnknown)}
        if !general.contains(where:{$0.kind == .plannedWrap}) {issues.append(.wrapUnknown)}
        if personal.contains(where:{$0.kind == .personalCall}),!personal.contains(where:{$0.kind == .personalWorkStart}) {issues.append(.personalCallNotWorkStart)}
        if !unresolved.isEmpty {issues.append(.unclearTimes)}
        if day.locations.contains(where:{$0.audience.kind == .unclear}) {issues.append(.unclearLocationRelevance)}
        if places.contains(where:{$0.address == nil}) {issues.append(.missingAddress)}
        let kinds:[WorkplacePersonalDispoTimeKind]=[.personalWorkStart,.departmentWorkStart,.shootingStart,.breakTime,.plannedWrap]
        if kinds.contains(where:{kind in Set((personal+general).filter{$0.kind == kind}.map(\.literal)).count>1}) || Set(start.times.map(\.literal)).count>1 {issues.append(.conflictingTimeValues)}
        let base=Self(sourceDocumentID:document.id,sourceSHA256:document.sha256,sourceRevision:record.sourceRevision,analysisFingerprint:fingerprint,dayID:day.id,
            dateISO:date,sourceDateISO:day.dateISO,dateWasConfirmedByUser:selection.confirmedDateISO != nil,shootingDay:day.shootingDay,timeZoneID:selection.timeZoneID,
            person:person,department:department,role:selection.role ?? person?.role,unit:selection.unit,personalTimes:personal,generalTimes:general,unresolvedTimes:unresolved,
            notes:day.notes.filter{relevant($0.audience)},contacts:day.contacts.filter{relevant($0.audience)},places:places,issues:issues,
            reviewIssues:(record.analysis.reviewIssues ?? []).filter{$0.dayID == day.id},reviewLabels:record.analysis.reviewLabels,reviewOriginalPeople:record.analysis.reviewOriginalPeople,correctedTimeIDs:Set(overrides.keys),origin:record.origin)
        guard let localReview else{return base}
        guard record.origin == .localRulesV1 else{throw WorkplacePersonalDispoError.invalidSelection}
        _ = try localReview.validated(for:record,document:document)
        guard localReview.dayID == selection.dayID,localReview.personID == selection.personID else{throw WorkplacePersonalDispoError.invalidSelection}
        return try base.applying(localReview,day:day)
    }
    /// Only display values explicitly confirmed by the user. Typed values have
    /// no source evidence; the canonical analysis remains separately readable.
    private func applying(_ review:WorkplacePersonalDispoLocalReview,day:WorkplacePersonalDispoDay)throws -> Self {
        let sourcedPerson=review.personID.flatMap{id in day.people.first{$0.id == id}}
        let person:WorkplacePersonalDispoPerson?
        if let name=review.manualPersonName {
            person = .init(id:"local-person-"+dayID,name:name,role:review.role,department:review.department,evidence:[])
        }else if let original=sourcedPerson {
            person = .init(id:original.id,name:original.name,role:review.role,department:review.department,evidence:review.provenance == .userConfirmed ? original.evidence:[])
        }else{throw WorkplacePersonalDispoError.invalidSelection}
        let personalKinds:[WorkplacePersonalDispoTimeKind]=[.personalWorkStart,.personalWorkEnd,.personalCall,.makeup,.costume,.pickup,.arrival,.onSet,.travel,.rehearsal,.other]
        let times=review.times.map{row -> WorkplacePersonalDispoTime in
            let original=row.sourceItemID.flatMap{id in day.times.first{$0.id == id}}
            let evidence=row.provenance == .userConfirmed ? (original?.evidence ?? []):[]
            let personal=personalKinds.contains(row.kind)
            // An unchanged sourced value keeps its actual daily/person/unit
            // audience. In particular daily readiness stays a daily fallback;
            // personal readiness must never become the global shooting start.
            let audience:WorkplacePersonalDispoAudience
            if row.provenance == .userConfirmed,let original{audience=original.audience}
            else{audience=WorkplacePersonalDispoAudience(kind:personal ? .people:.general,personIDs:personal ? person.map{[$0.id]} ?? []:[],departments:[],evidence:[])}
            return .init(id:row.id.uuidString,kind:row.kind,literal:row.literal,audience:audience,evidence:evidence)
        }
        let personal=times.filter{$0.audience.kind == .people},general=times.filter{$0.audience.kind != .people}
        let places=review.places.enumerated().map{index,row -> Place in
            let original=row.sourceItemID.flatMap{id in day.locations.first{$0.id == id}}
            return Place(id:row.id.uuidString,name:row.label,address:row.address,kind:row.kind,order:row.provenance == .userConfirmed ? original?.order:nil,personalRelevant:true,shootingLocation:row.kind == .motive,source:row.provenance == .userConfirmed ? (original?.evidence ?? []):[])
        }
        let notes=review.notes.map{row -> WorkplacePersonalDispoNote in
            let original=row.sourceItemID.flatMap{id in day.notes.first{$0.id == id}}
            return .init(id:row.id.uuidString,text:row.text,audience:.init(kind:.general,personIDs:[],departments:[],evidence:[]),evidence:row.provenance == .userConfirmed ? (original?.evidence ?? []):[])
        }
        let contacts=review.contacts.map{row -> WorkplacePersonalDispoContact in
            let original=row.sourceItemID.flatMap{id in day.contacts.first{$0.id == id}}
            return .init(id:row.id.uuidString,name:row.name,role:row.role,phone:row.phone,email:row.email,audience:.init(kind:.general,personIDs:[],departments:[],evidence:[]),evidence:row.provenance == .userConfirmed ? (original?.evidence ?? []):[])
        }
        var issues:[Issue]=[]
        if review.dateISO == nil{issues.append(.sourceDateUnknown)}
        if review.dateISO != sourceDateISO{issues.append(.dateConfirmedByUser)}
        if review.timeZoneID == nil{issues.append(.timeZoneUnknown)}
        if !personal.contains(where:{$0.kind == .personalWorkStart}) && !general.contains(where:{$0.kind == .departmentWorkStart}){issues.append(.workStartUnknown)}
        if Self.shootingStart(in:general).times.isEmpty{issues.append(.shootingStartUnknown)}
        if !(personal+general).contains(where:{$0.kind == .breakTime}){issues.append(.breakUnknown)}
        if !general.contains(where:{$0.kind == .plannedWrap}){issues.append(.wrapUnknown)}
        if personal.contains(where:{$0.kind == .personalCall}) && !personal.contains(where:{$0.kind == .personalWorkStart}){issues.append(.personalCallNotWorkStart)}
        if !unresolvedTimes.isEmpty{issues.append(.unclearTimes)}
        if places.contains(where:{$0.address == nil}){issues.append(.missingAddress)}
        if Dictionary(grouping:times,by:{$0.kind.rawValue}).values.contains(where:{Set($0.map(\.literal)).count>1}){issues.append(.conflictingTimeValues)}
        return Self(sourceDocumentID:sourceDocumentID,sourceSHA256:sourceSHA256,sourceRevision:sourceRevision,analysisFingerprint:analysisFingerprint,dayID:dayID,dateISO:review.dateISO,sourceDateISO:sourceDateISO,dateWasConfirmedByUser:review.provenance == .changedByUser,shootingDay:shootingDay,timeZoneID:review.timeZoneID,person:person,department:review.department,role:review.role,unit:review.unit,personalTimes:personal,generalTimes:general,unresolvedTimes:unresolvedTimes,notes:notes,contacts:contacts,places:places,issues:issues,reviewIssues:reviewIssues,reviewLabels:reviewLabels,reviewOriginalPeople:reviewOriginalPeople,localReviewConfirmed:true,localManualTimeIDs:Set(review.times.filter{$0.provenance == .changedByUser}.map{$0.id.uuidString}),origin:origin)
    }
}

/// Source terminology for display, not a new analysis or a general equivalence
/// between crew calls, actor readiness and camera roll. Only a daily/unit-wide
/// ready-to-shoot label may serve as the operator-requested start fallback.
enum WorkplacePersonalDispoTimeTerms {
    private static let clockPattern=#"(?<![0-9])([0-9]{1,2})[.:hH]([0-9]{2})(?![0-9])"#
    private static let nextDayPattern=#"\b(?:VORSCHAU|VORDISPO|VORLÄUFIG|MORGEN|TOMORROW|PRELIMINARY|ADVANCE|NEXT\s+DAY|FOLLOWING\s+DAY|DEMAIN|LENDEMAIN|JOUR\s+SUIVANT|PRÉVISIONNEL|PROVISOIRE|DOMANI|GIORNO\s+SUCCESSIVO|PRELIMINARE|MAÑANA|MANANA|DÍA\s+SIGUIENTE|PRÓXIMO\s+DÍA|PRELIMINAR|ZÍTRA|NÁSLEDUJÍCÍ\s+DEN|PŘEDBĚŽNÝ|PŘEDBĚŽNÁ|PŘEDBĚŽNÉ|HOLNAP|KÖVETKEZŐ\s+NAP|ELŐZETES|VOLGENDE\s+DAG|VOORLOPIG|VOORUITBLIK|IMORGON|I\s+MORGON|NÄSTA\s+DAG|PRELIMINÄR|PRELIMINÄRT)\b"#
    // Explicit phrases only. Bare Start/End/Ready/Call and their translations
    // do not establish a new time kind. The one operator-specified typo is an
    // exact alias, not unrestricted fuzzy matching.
    static let shootingStartLabels=["Drehbeginn","Drehstart","Drehbrginn","Shooting start","Shoot start","Camera start","Start of filming","Inicio de rodaje","Comienzo de rodaje","Inicio de filmación","Inizio riprese","Inizio delle riprese","Začátek natáčení","Zahájení natáčení","Začátek točení","Forgatás kezdete","Forgatási kezdés","Aanvang opnamen","Start opnamen","Start opname","Draaistart","Start draaien","Inspelningsstart","Inspelning startar","Start av inspelning","Début de tournage","Début du tournage","Début des prises de vues"]
    static let readinessLabels=["Drehfertig","Drehbereit","Ready to shoot","Ready for shooting","Listos para rodar","Listo para rodar","Preparados para rodar","Pronti alle riprese","Pronti per le riprese","Pronti a girare","Připraveni k natáčení","Připraveno k natáčení","Připraveni na natáčení","Felvételre kész","Forgatásra kész","Forgatásra készen","Draaiklaar","Klaar voor opname","Klaar voor opnamen","Gereed voor opnamen","Inspelningsklar","Klar för inspelning","Redo för inspelning","Prêt à tourner","Prêts à tourner","Prêt pour le tournage","Prêts pour le tournage"]
    static let plannedWrapLabels=["Geplanter Drehschluss","Voraussichtlicher Drehschluss","Drehschluss","Drehende","Estimated wrap","Planned wrap","Shooting ends","End of shoot","Wrap","Fin previsto de rodaje","Fin de rodaje","Final de rodaje","Fine riprese prevista","Fine riprese","Fine delle riprese","Předpokládaný konec natáčení","Plánovaný konec natáčení","Konec natáčení","Forgatás tervezett vége","Forgatás várható vége","Forgatás vége","Verwacht einde opnamen","Einde opnamen","Draaieinde","Verwachte wrap","Beräknat inspelningsslut","Planerat inspelningsslut","Inspelningsslut","Fin prévue du tournage","Fin de tournage","Fin du tournage","Fin des prises de vues"]
    private static func pattern(_ labels:[String])->String {
        labels.sorted{$0.count>$1.count}.map{NSRegularExpression.escapedPattern(for:$0).replacingOccurrences(of:" ",with:#"\s+"#)}.joined(separator:"|")
    }
    private static let readyPattern="(?:"+pattern(readinessLabels)+#"|PROBEN\s*[-–—]?\s*/\s*DREHFERTIG)"#
    private static func exact(_ labelPattern:String)->NSRegularExpression? {
        try? NSRegularExpression(pattern:#"^\s*("#+labelPattern+#")\s*:?\s*([0-9]{1,2}[.:hH][0-9]{2})\s*(?:Uhr|hrs?|uur|ore)?\s*$"#,options:.caseInsensitive)
    }
    static func minute(_ literal:String)->Int? {
        guard let regex=try? NSRegularExpression(pattern:clockPattern),
              let match=regex.firstMatch(in:literal,range:NSRange(literal.startIndex...,in:literal)),
              regex.numberOfMatches(in:literal,range:NSRange(literal.startIndex...,in:literal)) == 1,
              let h=Range(match.range(at:1),in:literal),let m=Range(match.range(at:2),in:literal),
              let hour=Int(literal[h]),let minute=Int(literal[m]),hour<24,minute<60 else{return nil}
        return hour*60+minute
    }
    static func readinessLabel(_ time:WorkplacePersonalDispoTime)->String? {
        guard time.kind == .onSet,[WorkplacePersonalDispoAudienceKind.general,.units].contains(time.audience.kind),
              let expected=minute(time.literal),
              let mention=try? NSRegularExpression(pattern:readyPattern,options:.caseInsensitive),
              let exact=try? NSRegularExpression(pattern:#"^\s*(.*?)\b("#+readyPattern+#")\s*:?\s*([0-9]{1,2}[.:hH][0-9]{2})\s*(?:Uhr|hrs?|uur|ore)?\s*(.*?)\s*$"#,options:.caseInsensitive),
              let reverse=try? NSRegularExpression(pattern:#"^\s*(.*?)\b([0-9]{1,2}[.:hH][0-9]{2})\s*(?:Uhr|hrs?|uur|ore)?\s+\b("#+readyPattern+#")\s*(.*?)\s*$"#,options:.caseInsensitive) else{return nil}
        guard !(time.evidence+time.audience.evidence).contains(where:{$0.quote.range(of:nextDayPattern,options:[.regularExpression,.caseInsensitive]) != nil}) else{return nil}
        let boundUnit:(String)->Bool = {value in
            let unit=value.trimmingCharacters(in:.whitespacesAndNewlines).trimmingCharacters(in:CharacterSet(charactersIn:":")).trimmingCharacters(in:.whitespacesAndNewlines)
            return unit.isEmpty || (time.audience.units ?? []).contains{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}
        }
        var labels:[String]=[]
        for proof in time.evidence {
            if proof.quote.range(of:nextDayPattern,options:[.regularExpression,.caseInsensitive]) != nil {return nil}
            for line in proof.quote.components(separatedBy:.newlines) {
                let range=NSRange(line.startIndex...,in:line)
                guard mention.firstMatch(in:line,range:range) != nil else{continue}
                // A qualification, several clocks or a conflicting label line
                // is not silently collapsed into a single daily start.
                let forwardMatch=exact.firstMatch(in:line,range:range)
                let reverseMatch=forwardMatch == nil ? reverse.firstMatch(in:line,range:range):nil
                guard let match=forwardMatch ?? reverseMatch,
                      let prefix=Range(match.range(at:1),in:line),let label=Range(match.range(at:forwardMatch == nil ? 3:2),in:line),
                      let value=Range(match.range(at:forwardMatch == nil ? 2:3),in:line),let suffix=Range(match.range(at:4),in:line),
                      boundUnit(String(line[prefix])),boundUnit(String(line[suffix])),minute(line) == expected,
                      minute(String(line[value])) == expected else{return nil}
                labels.append(String(line[label]))
            }
        }
        return labels.first
    }
    /// A display-only source classification for an explicitly labelled unit
    /// readiness line left unclear by extraction. The original saved analysis
    /// and its fingerprint remain unchanged; review issues are never promoted.
    static func sourceUnclassifiedReadinessTimes(analysis:WorkplacePersonalDispoAnalysis,document:WorkplaceScreenplayDocument,dayID:String,unit:String?)->[WorkplacePersonalDispoTime] {
        guard analysis.documentID == document.id,analysis.sourceSHA256 == document.sha256,
              analysis.days.count == 1,let day=analysis.days.first,day.id == dayID,let unit,
              day.availableUnits.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}),
              (try? analysis.validated(for:document)) != nil else{return []}
        let applies:(WorkplacePersonalDispoAudience)->Bool = {audience in
            let units=audience.units ?? []
            return units.isEmpty || units.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}
        }
        // An explicit camera start wins. Other units, people and departments
        // cannot establish this selected unit's daily readiness.
        if day.times.contains(where:{$0.kind == .shootingStart && [.general,.units].contains($0.audience.kind) && applies($0.audience)}) {return []}
        let reviewed=Set((analysis.reviewIssues ?? []).filter{$0.dayID == dayID}.map(\.itemID))
        let candidates=day.times.compactMap{time -> WorkplacePersonalDispoTime? in
            guard time.kind == .unclear,time.audience.kind == .units,!reviewed.contains(time.id),
                  let units=time.audience.units,!units.isEmpty,applies(time.audience) else{return nil}
            var candidate=time;candidate.kind = .onSet
            return readinessLabel(candidate) != nil ? candidate:nil
        }
        let existing=day.times.filter{[WorkplacePersonalDispoAudienceKind.general,.units].contains($0.audience.kind) && applies($0.audience) && readinessLabel($0) != nil}
        guard !candidates.isEmpty,Set((existing+candidates).compactMap{minute($0.literal)}).count == 1 else{return []}
        let byID=Dictionary(uniqueKeysWithValues:candidates.map{($0.id,$0)})
        var augmented=analysis;augmented.days[0].times=day.times.map{byID[$0.id] ?? $0}
        guard (try? augmented.validated(for:document)) != nil else{return []}
        return candidates
    }
    static func sourceHeaderTimes(analysis:WorkplacePersonalDispoAnalysis,document:WorkplaceScreenplayDocument,dayID:String)->[WorkplacePersonalDispoTime] {
        guard analysis.documentID == document.id,analysis.sourceSHA256 == document.sha256,
              analysis.days.count == 1,let day=analysis.days.first,day.id == dayID,day.availableUnits.isEmpty,
              let page=document.pages.first,page.number == 1,
              page.text.range(of:#"unit|einheit|\b(?:unité|unidad|unità|jednotka|egység|eenheid|enhet)\b"#,options:[.regularExpression,.caseInsensitive]) == nil else{return []}
        var additions:[WorkplacePersonalDispoTime]=[]
        for (kind,labels) in [(WorkplacePersonalDispoTimeKind.shootingStart,shootingStartLabels),(.plannedWrap,plannedWrapLabels)] {
            guard !day.times.contains(where:{$0.kind == kind}) else{continue}
            let labelPattern="(?:"+pattern(labels)+")"
            guard let mention=try? NSRegularExpression(pattern:#"^\s*"#+labelPattern+#"\b"#,options:.caseInsensitive),let exact=exact(labelPattern) else{continue}
            var found:[(String,String,Int)]=[],invalid=false
            for line in page.text.components(separatedBy:.newlines) {
                if line.range(of:nextDayPattern,options:[.regularExpression,.caseInsensitive]) != nil {break}
                let range=NSRange(line.startIndex...,in:line)
                guard mention.firstMatch(in:line,range:range) != nil else{continue}
                guard let match=exact.firstMatch(in:line,range:range),let value=Range(match.range(at:2),in:line),let minute=minute(String(line[value])) else{invalid=true;break}
                found.append((line,String(line[value]),minute))
            }
            guard !invalid,Set(found.map{$0.2}).count == 1,let source=found.first else{continue}
            let proof=[WorkplacePersonalDispoEvidence(page:1,quote:source.0)]
            let hash=SHA256.hash(data:Data((document.sha256+"|"+source.0).utf8)).map{String(format:"%02x",$0)}.joined()
            additions.append(.init(id:"source-header-"+kind.rawValue+"-"+hash,kind:kind,literal:source.1,audience:.init(kind:.general,personIDs:[],departments:[],evidence:proof),evidence:proof))
        }
        // Completion is only a display overlay, checked by the same native
        // source validator as a provider result. Source/selection stay pinned.
        var augmented=analysis;augmented.days[0].times += additions
        guard !additions.isEmpty,(try? augmented.validated(for:document)) != nil else{return []}
        return additions
    }
    /// Recover an omitted unit-wide readiness line only inside an explicitly
    /// named work-start block of the selected single-day source. Department or
    /// actor rows are never promoted. The original block is retained as proof.
    static func sourceUnitReadinessTimes(analysis:WorkplacePersonalDispoAnalysis,document:WorkplaceScreenplayDocument,dayID:String)->[WorkplacePersonalDispoTime] {
        guard analysis.documentID == document.id,analysis.sourceSHA256 == document.sha256,
              analysis.days.count == 1,let day=analysis.days.first,day.id == dayID,!day.availableUnits.isEmpty,
              let page=document.pages.first,page.number == 1,
              let header=try? NSRegularExpression(pattern:#"^\s*(?:ARBEITSBEGINN|WORK[ -]?START|WORKING[ -]?START)\s+(?:(?:DER|FÜR|DIE|FOR|THE|SET)\s+)*(.+?)\s*$"#,options:.caseInsensitive),
              let newBlock=try? NSRegularExpression(pattern:#"^\s*(?:ARBEITSBEGINN|WORK[ -]?START|WORKING[ -]?START)\b|\b(?:VORSCHAU|VORDISPO|VORLÄUFIG|MORGEN|TOMORROW|PRELIMINARY|ADVANCE|NEXT DAY|FOLLOWING DAY)\b"#,options:.caseInsensitive),
              let castBlock=try? NSRegularExpression(pattern:#"\b(?:DARSTELLER(?:IN(?:NEN)?)?|SCHAUSPIELER(?:IN(?:NEN)?)?|CAST|ACTOR|ACTORS|ACTRESS|ACTRESSES|ARTISTS)\b"#,options:.caseInsensitive),
              let unitMarker=try? NSRegularExpression(pattern:#"unit|einheit"#,options:.caseInsensitive),
              let ready=try? NSRegularExpression(pattern:readyPattern,options:.caseInsensitive),let exact=exact(readyPattern) else{return []}
        let lines=page.text.split(omittingEmptySubsequences:false,whereSeparator:{$0.isNewline})
        let departments=day.people.compactMap(\.department)+day.times.flatMap{$0.audience.departments}
        var active:(unit:String,index:Int)?,invalid=Set<String>(),found:[String:[WorkplacePersonalDispoTime]]=[:]
        for (index,raw) in lines.enumerated() {
            let line=String(raw),range=NSRange(line.startIndex...,in:line)
            if line.range(of:nextDayPattern,options:[.regularExpression,.caseInsensitive]) != nil {break}
            let trimmed=line.trimmingCharacters(in:.whitespacesAndNewlines)
            let personHeading=day.people.contains{person in
                guard let name=trimmed.range(of:person.name,options:[.anchored,.caseInsensitive]) else{return false}
                let qualifier=String(trimmed[name.upperBound...]).trimmingCharacters(in:.whitespacesAndNewlines)
                return qualifier.isEmpty || (qualifier.first == "(" && qualifier.last == ")" && qualifier.utf16.count<=300 && minute(qualifier) == nil)
            }
            if castBlock.firstMatch(in:line,range:range) != nil || personHeading {active=nil;continue}
            let departmentHeading=departments.contains{$0.compare(line.trimmingCharacters(in:.whitespacesAndNewlines),options:.caseInsensitive) == .orderedSame}
            if unitMarker.firstMatch(in:line,range:range) != nil || newBlock.firstMatch(in:line,range:range) != nil || departmentHeading {
                // Any other unit mention ends the association, including an
                // unknown unit or a unit-manager/person line.
                active=nil
                if let match=header.firstMatch(in:line,range:range),let value=Range(match.range(at:1),in:line) {
                    let unit=String(line[value])
                    if unitMarker.firstMatch(in:unit,range:NSRange(unit.startIndex...,in:unit)) != nil,day.availableUnits.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}) {active=(unit,index)}
                }
                continue
            }
            guard let block=active,index-block.index<=20 else{active=nil;continue}
            guard ready.firstMatch(in:line,range:range) != nil else{continue}
            let key=WorkplacePersonalDispoAnalysis.unitKey(block.unit)
            guard let match=exact.firstMatch(in:line,range:range),let clock=Range(match.range(at:2),in:line),let value=minute(String(line[clock])) else{invalid.insert(key);continue}
            let personallyBound=day.times.contains{time in
                guard [.people,.departments].contains(time.audience.kind),minute(time.literal) == value else{return false}
                return time.evidence.contains{proof in
                    guard proof.page == 1,proof.quote.contains(line) else{return false}
                    var search=page.text.startIndex..<page.text.endIndex
                    while let occurrence=page.text.range(of:proof.quote,range:search) {
                        if occurrence.lowerBound<=raw.startIndex && occurrence.upperBound>=raw.endIndex{return true}
                        guard occurrence.lowerBound<page.text.endIndex else{break}
                        search=page.text.index(after:occurrence.lowerBound)..<page.text.endIndex
                    }
                    return false
                }
            }
            if personallyBound {invalid.insert(key);continue}
            let quote=String(page.text[lines[block.index].startIndex..<raw.endIndex])
            guard quote.utf16.count<=4_000 else{invalid.insert(key);continue}
            let proof=[WorkplacePersonalDispoEvidence(page:1,quote:quote)]
            let hash=SHA256.hash(data:Data((document.sha256+"|"+quote).utf8)).map{String(format:"%02x",$0)}.joined()
            let candidate=WorkplacePersonalDispoTime(id:"source-unit-readiness-"+hash,kind:.onSet,literal:String(line[clock]),audience:.init(kind:.units,personIDs:[],departments:[],evidence:proof,units:[block.unit]),evidence:proof)
            found[key,default:[]].append(candidate)
        }
        var additions:[WorkplacePersonalDispoTime]=[]
        for key in found.keys.sorted() {
            guard !invalid.contains(key),let candidates=found[key],let candidate=candidates.first,
                  Set(candidates.compactMap{minute($0.literal)}).count == 1,
                  let unit=candidate.audience.units?.first else{continue}
            let existing=day.times.contains{time in
                guard [.general,.units].contains(time.audience.kind),time.kind == .shootingStart || readinessLabel(time) != nil else{return false}
                let units=time.audience.units ?? []
                return units.isEmpty || units.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}
            }
            if !existing {additions.append(candidate)}
        }
        var augmented=analysis;augmented.days[0].times += additions
        guard !additions.isEmpty,(try? augmented.validated(for:document)) != nil else{return []}
        return additions
    }
}
#endif

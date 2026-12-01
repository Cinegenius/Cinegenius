#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit

enum WorkplacePersonalDispoError:Error,Equatable,Sendable {case invalidSource,invalidAnalysis,invalidEvidence,invalidSelection,tooLarge,conflict,wrongProject,unavailable,saveFailed}
/// Stable request IDs match the shared workplace department catalogue. Source
/// labels remain untouched inside each extracted audience and evidence quote.
struct WorkplacePersonalDispoAnalysisScope:Codable,Equatable,Hashable,Sendable {
    var departmentIDs:[String]
    static let validDepartmentIDs:Set<String> = ["produktion","regie","kamera","licht","grip","ton","art","kostuem","maske","post","musik","set-logistik","cast","sfx","broadcast","virtual","redaktion","social","foto","ki","drehbuch","public-relations","sicherheit-sanitaetsdienst","catering-setverpflegung","filmtiere-tiertraining","view.aufnahmeleitung","view.vfx","view.script-conti"]
    func validated() throws -> Self {
        guard !departmentIDs.isEmpty,departmentIDs.count<=Self.validDepartmentIDs.count,
              Set(departmentIDs).count == departmentIDs.count,Set(departmentIDs).isSubset(of:Self.validDepartmentIDs) else{throw WorkplacePersonalDispoError.invalidAnalysis}
        return Self(departmentIDs:departmentIDs.sorted())
    }
}
/// A confirmed local preference in the existing project/account archive.
/// Missing preference asks again; a present preference with nil scope means overview.
struct WorkplacePersonalDispoAnalysisPreference:Codable,Equatable,Sendable {
    var scope:WorkplacePersonalDispoAnalysisScope?
    var confirmedAt:Date
    func validated() throws -> Self {
        guard confirmedAt.timeIntervalSince1970.isFinite else{throw WorkplacePersonalDispoError.invalidSelection}
        return .init(scope:try scope?.validated(),confirmedAt:confirmedAt)
    }
}
struct WorkplacePersonalDispoEvidence:Codable,Equatable,Hashable,Sendable {var page:Int;var quote:String}
enum WorkplacePersonalDispoReviewKind:String,Codable,Sendable {case timeClassification,personDepartment,locationAddress,timePersonBinding,notePersonBinding}
enum WorkplacePersonalDispoReviewStatus:String,Codable,Sendable {case unconfirmed}
struct WorkplacePersonalDispoReviewIssue:Codable,Equatable,Identifiable,Sendable {
    var id:String;var dayID:String;var itemID:String;var kind:WorkplacePersonalDispoReviewKind
    // An explicitly unconfirmed provider proposal, not an asserted source fact.
    var originalValue:String;var evidence:[WorkplacePersonalDispoEvidence];var status:WorkplacePersonalDispoReviewStatus
    var originalPersonIDs:[String]? = nil
}

enum WorkplacePersonalDispoAudienceKind:String,Codable,Sendable {case general,people,departments,units,unclear}
struct WorkplacePersonalDispoAudience:Codable,Equatable,Sendable {
    var kind:WorkplacePersonalDispoAudienceKind
    var personIDs:[String]
    // Exact source labels, never inferred catalogue mappings.
    var departments:[String]
    var evidence:[WorkplacePersonalDispoEvidence]
    var units:[String]? = nil
}
struct WorkplacePersonalDispoPerson:Codable,Equatable,Identifiable,Sendable {
    var id:String;var name:String;var role:String?;var department:String?;var evidence:[WorkplacePersonalDispoEvidence]
}
enum WorkplacePersonalDispoTimeKind:String,Codable,CaseIterable,Sendable {
    case departmentWorkStart,personalWorkStart,personalCall,generalCall,shootingStart,breakTime,plannedWrap,personalWorkEnd
    case makeup,costume,pickup,arrival,onSet,travel,rehearsal,unclear,other
}
struct WorkplacePersonalDispoTime:Codable,Equatable,Identifiable,Sendable {
    var id:String;var kind:WorkplacePersonalDispoTimeKind;var literal:String
    var audience:WorkplacePersonalDispoAudience;var evidence:[WorkplacePersonalDispoEvidence]
}
enum WorkplacePersonalDispoLocationKind:String,Codable,CaseIterable,Sendable {case motive,base,techbase,parking,makeup,costume,catering,meetingPoint,other}
struct WorkplacePersonalDispoLocation:Codable,Equatable,Identifiable,Sendable {
    var id:String;var kind:WorkplacePersonalDispoLocationKind;var label:String;var address:String?
    // List sequence is not a newly invented original motif number.
    var order:Int?;var audience:WorkplacePersonalDispoAudience;var evidence:[WorkplacePersonalDispoEvidence]
}
struct WorkplacePersonalDispoNote:Codable,Equatable,Identifiable,Sendable {var id:String;var text:String;var audience:WorkplacePersonalDispoAudience;var evidence:[WorkplacePersonalDispoEvidence]}
struct WorkplacePersonalDispoContact:Codable,Equatable,Identifiable,Sendable {
    var id:String;var name:String;var role:String?;var phone:String?;var email:String?
    var audience:WorkplacePersonalDispoAudience;var evidence:[WorkplacePersonalDispoEvidence]
}
struct WorkplacePersonalDispoDay:Codable,Equatable,Identifiable,Sendable {
    var id:String;var dateISO:String?;var dateLiteral:String?;var shootingDay:String? = nil;var evidence:[WorkplacePersonalDispoEvidence]
    var people:[WorkplacePersonalDispoPerson];var times:[WorkplacePersonalDispoTime];var locations:[WorkplacePersonalDispoLocation]
    var notes:[WorkplacePersonalDispoNote];var contacts:[WorkplacePersonalDispoContact]
    var availableUnits:[String] {
        var values=times.flatMap{$0.audience.units ?? []}
        values += locations.flatMap{$0.audience.units ?? []};values += notes.flatMap{$0.audience.units ?? []};values += contacts.flatMap{$0.audience.units ?? []}
        var seen=Set<String>();return values.filter{seen.insert(WorkplacePersonalDispoAnalysis.unitKey($0)).inserted}
    }
}
struct WorkplacePersonalDispoAnalysis:Codable,Equatable,Sendable {
    var schemaVersion=1;var documentID:UUID;var sourceSHA256:String;var days:[WorkplacePersonalDispoDay]
    var analysisScope:WorkplacePersonalDispoAnalysisScope? = nil
    var reviewIssues:[WorkplacePersonalDispoReviewIssue]? = nil
    var reviewLabels:[String:String] {
        var labels:[String:String]=[:]
        for issue in reviewIssues ?? [] {
            guard let day=days.first(where:{$0.id == issue.dayID}) else{continue}
            switch issue.kind {
            case .timeClassification,.timePersonBinding:labels[issue.id]=day.times.first(where:{$0.id == issue.itemID})?.literal
            case .personDepartment:labels[issue.id]=day.people.first(where:{$0.id == issue.itemID})?.name
            case .locationAddress:labels[issue.id]=day.locations.first(where:{$0.id == issue.itemID})?.label
            case .notePersonBinding:labels[issue.id]=day.notes.first(where:{$0.id == issue.itemID})?.text
            }
        }
        return labels
    }
    var reviewOriginalPeople:[String:[String]] {
        var names:[String:[String]]=[:]
        for issue in reviewIssues ?? [] {
            guard let ids=issue.originalPersonIDs,let day=days.first(where:{$0.id == issue.dayID}) else{continue}
            names[issue.id]=ids.compactMap{id in day.people.first(where:{$0.id == id})?.name}
        }
        return names
    }
    static let maximumBytes=2*1024*1024
    // Exact extraction pin. Selection confirms an occurrence, not semantic
    // completeness, team release, membership or recorded working time.
    func fingerprint() throws -> String {SHA256.hash(data:try encoded()).map{String(format:"%02x",$0)}.joined()}
    /// A narrowly sourced header addition for display, never a stored analysis
    /// rewrite. Readiness, person calls and ambiguous/unit headers stay distinct.
    func sourceHeaderTimes(for document:WorkplaceScreenplayDocument,dayID:String)->[WorkplacePersonalDispoTime] {
        guard documentID == document.id,sourceSHA256 == document.sha256,
              days.count == 1,let day=days.first,day.id == dayID,
              day.availableUnits.isEmpty,!day.times.contains(where:{$0.kind == .shootingStart}),
              let page=document.pages.first,page.number == 1,
              page.text.range(of:"unit|einheit",options:[.regularExpression,.caseInsensitive]) == nil,
              let start=try? NSRegularExpression(pattern:#"^\s*(?:Drehbeginn|Drehstart)\b"#,options:.caseInsensitive),
              let exact=try? NSRegularExpression(pattern:#"^\s*(?:Drehbeginn|Drehstart)\s*:?\s*([0-9]{1,2})[.:]([0-9]{2})\s*(?:Uhr)?\s*$"#,options:.caseInsensitive) else{return []}
        var matches:[(quote:String,literal:String,minute:Int)]=[]
        for line in page.text.components(separatedBy:.newlines) {
            let range=NSRange(line.startIndex...,in:line)
            guard start.firstMatch(in:line,range:range) != nil else{continue}
            // Any additional clock, qualification or conflicting header makes
            // the whole header completion ineligible instead of being skipped.
            guard let match=exact.firstMatch(in:line,range:range),
                  let hours=Range(match.range(at:1),in:line),let minutes=Range(match.range(at:2),in:line),
                  let hour=Int(line[hours]),let minute=Int(line[minutes]),hour<24,minute<60 else{return []}
            matches.append((line,String(line[hours.lowerBound..<minutes.upperBound]),hour*60+minute))
        }
        guard Set(matches.map(\.minute)).count == 1,let source=matches.first else{return []}
        let evidence=[WorkplacePersonalDispoEvidence(page:1,quote:source.quote)]
        let hash=SHA256.hash(data:Data((document.sha256+"|"+source.quote).utf8)).map{String(format:"%02x",$0)}.joined()
        let candidate=WorkplacePersonalDispoTime(id:"source-header-shooting-start-"+hash,kind:.shootingStart,literal:source.literal,
            audience:.init(kind:.general,personIDs:[],departments:[],evidence:evidence),evidence:evidence)
        var augmented=self;augmented.days[0].times.append(candidate)
        guard (try? augmented.validated(for:document)) != nil else{return []}
        return [candidate]
    }
    func validated(for document:WorkplaceScreenplayDocument) throws -> Self {
        _ = try document.validated()
        guard documentID == document.id,sourceSHA256 == document.sha256 else{throw WorkplacePersonalDispoError.invalidSource}
        try validateStructure()
        for day in days {
            try validateEvidence(day.evidence,document)
            if let literal=day.dateLiteral {try supported(literal,day.evidence)}
            if let shootingDay=day.shootingDay {try supported(shootingDay,day.evidence)}
            for person in day.people {
                try validateEvidence(person.evidence,document)
                for text in [person.name,person.role,person.department].compactMap({$0}) {try supported(text,person.evidence)}
            }
            let people=Dictionary(uniqueKeysWithValues:day.people.map{($0.id,$0)})
            for time in day.times {
                try validateEvidence(time.evidence,document);try supported(time.literal,time.evidence)
                try validateAudience(time.audience,people,document,time:time)
                if [.departmentWorkStart,.personalWorkStart,.personalWorkEnd,.personalCall].contains(time.kind) {
                    guard time.audience.personIDs.allSatisfy({id in
                        guard let person=people[id] else{return false}
                        return (time.evidence+time.audience.evidence).contains{Self.contains($0.quote,person.name) && Self.contains($0.quote,time.literal)}
                    }) else{throw WorkplacePersonalDispoError.invalidEvidence}
                    if time.kind == .departmentWorkStart {
                        guard time.audience.departments.allSatisfy({department in (time.evidence+time.audience.evidence).contains{Self.contains($0.quote,department) && Self.contains($0.quote,time.literal)}}) else{throw WorkplacePersonalDispoError.invalidEvidence}
                    }
                    let proofs=time.evidence.map(\.quote)
                    switch time.kind {
                    case .personalWorkStart,.departmentWorkStart:
                        guard proofs.contains(where:{Self.has($0,"AB|Arbeitsbeginn|Dienstbeginn|work[ -]?start|working[ -]?start|inizio lavoro|inicio (?:del )?trabajo|začátek práce|munkakezdés|werkbegin|start werk|arbetsstart") && !Self.has($0,"call")}) else{throw WorkplacePersonalDispoError.invalidEvidence}
                    case .personalWorkEnd:
                        guard proofs.contains(where:{Self.has($0,"AE|Arbeitsende|Einsatzende|Dienstende|work[ -]?end|working[ -]?end|fine lavoro|fin (?:del )?trabajo|konec práce|munka vége|werkeinde|einde werk|arbetsslut")}) else{throw WorkplacePersonalDispoError.invalidEvidence}
                    case .personalCall:
                        guard proofs.contains(where:{Self.has($0,"call|Behívás|Inställelse")}) else{throw WorkplacePersonalDispoError.invalidEvidence}
                    default:break
                    }
                }
            }
            for place in day.locations {
                try validateEvidence(place.evidence,document);try supported(place.label,place.evidence)
                if let address=place.address {try supported(address,place.evidence)}
                try validateAudience(place.audience,people,document)
            }
            for note in day.notes {try validateEvidence(note.evidence,document);try supported(note.text,note.evidence);try validateAudience(note.audience,people,document)}
            for contact in day.contacts {
                try validateEvidence(contact.evidence,document)
                for text in [contact.name,contact.role,contact.phone,contact.email].compactMap({$0}) {try supported(text,contact.evidence)}
                try validateAudience(contact.audience,people,document)
            }
        }
        for issue in reviewIssues ?? [] {
            try validateEvidence(issue.evidence,document)
            if issue.kind == .timeClassification,issue.originalValue == WorkplacePersonalDispoTimeKind.departmentWorkStart.rawValue {
                guard let day=days.first(where:{$0.id == issue.dayID}),let time=day.times.first(where:{$0.id == issue.itemID}),
                      Self.departmentWorkStartReviewEligible(time) else{throw WorkplacePersonalDispoError.invalidEvidence}
            }
        }
        return self
    }
    // Bounded archive shape check. Recheck actual source occurrences before
    // projection or confirming a new personal selection.
    func validateStructure() throws {
        if let analysisScope {guard try analysisScope.validated() == analysisScope else{throw WorkplacePersonalDispoError.invalidAnalysis}}
        guard schemaVersion == 1,Self.validSHA(sourceSHA256),(1...31).contains(days.count) else{throw WorkplacePersonalDispoError.invalidAnalysis}
        var ids=Set<String>(),count=0
        func id(_ value:String) throws {guard Self.validID(value),ids.insert(value).inserted else{throw WorkplacePersonalDispoError.invalidAnalysis}}
        for day in days {
            try id(day.id);try evidenceShape(day.evidence)
            guard day.dateISO.map(Self.validDate) ?? true,day.dateLiteral.map({Self.validText($0,120)}) ?? true,day.shootingDay.map({Self.validText($0,120)}) ?? true,
                  day.people.count<=1_000,day.times.count<=3_000,day.locations.count<=300,day.notes.count<=500,day.contacts.count<=1_000 else{throw WorkplacePersonalDispoError.tooLarge}
            if let date=day.dateISO {guard let literal=day.dateLiteral,Self.dateISO(literal)==date else{throw WorkplacePersonalDispoError.invalidAnalysis}}
            let people=Set(day.people.map(\.id))
            for person in day.people {
                try id(person.id);try evidenceShape(person.evidence)
                guard Self.validText(person.name,200),person.role.map({Self.validText($0,300)}) ?? true,person.department.map({Self.validText($0,200)}) ?? true else{throw WorkplacePersonalDispoError.invalidAnalysis}
            }
            for time in day.times {
                try id(time.id);try evidenceShape(time.evidence);try audienceShape(time.audience,people)
                guard Self.validText(time.literal,300) else{throw WorkplacePersonalDispoError.invalidAnalysis}
                if [.personalWorkStart,.personalWorkEnd,.personalCall].contains(time.kind),time.audience.kind != .people {throw WorkplacePersonalDispoError.invalidAnalysis}
                if time.kind == .departmentWorkStart,time.audience.kind != .departments {throw WorkplacePersonalDispoError.invalidAnalysis}
                if [.generalCall,.shootingStart,.plannedWrap].contains(time.kind),time.audience.kind == .people {throw WorkplacePersonalDispoError.invalidAnalysis}
            }
            var orderedMotives:[WorkplacePersonalDispoLocation]=[]
            for place in day.locations {
                try id(place.id);try evidenceShape(place.evidence);try audienceShape(place.audience,people)
                guard Self.validText(place.label,300),place.address.map({Self.validText($0,1_000)}) ?? true,place.order.map({(1...1_000).contains($0)}) ?? true else{throw WorkplacePersonalDispoError.invalidAnalysis}
                if place.kind == .motive,let order=place.order {
                    guard orderedMotives.allSatisfy({earlier in
                        !Self.orderUnitsOverlap(earlier.audience.units,place.audience.units) || (earlier.order ?? 0)<order
                    }) else{throw WorkplacePersonalDispoError.invalidAnalysis}
                    orderedMotives.append(place)
                }
            }
            for note in day.notes {try id(note.id);try evidenceShape(note.evidence);try audienceShape(note.audience,people);guard Self.validText(note.text,2_000) else{throw WorkplacePersonalDispoError.invalidAnalysis}}
            for contact in day.contacts {
                try id(contact.id);try evidenceShape(contact.evidence);try audienceShape(contact.audience,people)
                guard Self.validText(contact.name,200),contact.role.map({Self.validText($0,300)}) ?? true,contact.phone.map({Self.validText($0,100)}) ?? true,contact.email.map({Self.validText($0,200)}) ?? true else{throw WorkplacePersonalDispoError.invalidAnalysis}
            }
            count += day.people.count+day.times.count+day.locations.count+day.notes.count+day.contacts.count
            guard count<=5_000 else{throw WorkplacePersonalDispoError.tooLarge}
        }
        if let reviewIssues {
            guard (1...32).contains(reviewIssues.count) else{throw WorkplacePersonalDispoError.invalidAnalysis}
            var targets=Set<String>()
            for issue in reviewIssues {
                try id(issue.id);try evidenceShape(issue.evidence)
                guard Self.validID(issue.dayID),Self.validID(issue.itemID),issue.status == .unconfirmed,
                      targets.insert(issue.dayID+"|"+issue.itemID).inserted,
                      let day=days.first(where:{$0.id == issue.dayID}) else{throw WorkplacePersonalDispoError.invalidAnalysis}
                if [.timePersonBinding,.notePersonBinding].contains(issue.kind) {
                    guard let people=issue.originalPersonIDs,(1...100).contains(people.count),Set(people).count == people.count,
                          people.allSatisfy(Self.validID),Set(people).isSubset(of:Set(day.people.map(\.id))),
                          issue.id == issue.itemID+"-review-people" else{throw WorkplacePersonalDispoError.invalidAnalysis}
                }else{guard issue.originalPersonIDs == nil else{throw WorkplacePersonalDispoError.invalidAnalysis}}
                switch issue.kind {
                case .timeClassification:
                    guard let time=day.times.first(where:{$0.id == issue.itemID}),time.kind == .unclear,
                          issue.evidence == time.evidence else{throw WorkplacePersonalDispoError.invalidAnalysis}
                    if issue.originalValue != WorkplacePersonalDispoTimeKind.personalCall.rawValue {
                        guard issue.originalValue == WorkplacePersonalDispoTimeKind.departmentWorkStart.rawValue,
                              time.audience.kind == .departments,time.audience.personIDs.isEmpty,!time.audience.departments.isEmpty,
                              issue.id == issue.itemID+"-review-kind" else{throw WorkplacePersonalDispoError.invalidAnalysis}
                    }
                case .personDepartment:
                    guard Self.validText(issue.originalValue,200),
                          let person=day.people.first(where:{$0.id == issue.itemID}),person.department == nil,
                          issue.evidence == person.evidence else{throw WorkplacePersonalDispoError.invalidAnalysis}
                case .locationAddress:
                    guard Self.validText(issue.originalValue,1_000),
                          let place=day.locations.first(where:{$0.id == issue.itemID}),place.address == nil,
                          issue.evidence == place.evidence else{throw WorkplacePersonalDispoError.invalidAnalysis}
                case .timePersonBinding:
                    guard WorkplacePersonalDispoTimeKind(rawValue:issue.originalValue) != nil,
                          let time=day.times.first(where:{$0.id == issue.itemID}),time.kind == .unclear,
                          time.audience.kind == .unclear,time.audience.personIDs.isEmpty,time.audience.departments.isEmpty,
                          issue.evidence == time.evidence else{throw WorkplacePersonalDispoError.invalidAnalysis}
                case .notePersonBinding:
                    guard issue.originalValue == "people",let note=day.notes.first(where:{$0.id == issue.itemID}),
                          note.audience.kind == .unclear,note.audience.personIDs.isEmpty,note.audience.departments.isEmpty,
                          issue.evidence == note.evidence else{throw WorkplacePersonalDispoError.invalidAnalysis}
                }
            }
        }
        _ = try encoded()
    }
    private func encoded() throws -> Data {
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.withoutEscapingSlashes];let data=try encoder.encode(self)
        guard data.count<=Self.maximumBytes else{throw WorkplacePersonalDispoError.tooLarge};return data
    }
    private func evidenceShape(_ values:[WorkplacePersonalDispoEvidence]) throws {
        guard (1...8).contains(values.count),Set(values).count==values.count,values.allSatisfy({(1...WorkplaceScreenplayDocument.maximumPages).contains($0.page) && Self.validText($0.quote,4_000)}) else{throw WorkplacePersonalDispoError.invalidEvidence}
    }
    private func validateEvidence(_ values:[WorkplacePersonalDispoEvidence],_ document:WorkplaceScreenplayDocument) throws {
        try evidenceShape(values)
        guard values.allSatisfy({$0.page<=document.pages.count && document.pages[$0.page-1].text.contains($0.quote)}) else{throw WorkplacePersonalDispoError.invalidEvidence}
    }
    private func audienceShape(_ audience:WorkplacePersonalDispoAudience,_ people:Set<String>) throws {
        try evidenceShape(audience.evidence)
        guard audience.units.map({$0.count<=20 && Set($0).count==$0.count && $0.allSatisfy{Self.validText($0,200)}}) ?? true else{throw WorkplacePersonalDispoError.invalidAnalysis}
        guard audience.personIDs.count<=100,audience.departments.count<=30,Set(audience.personIDs).count==audience.personIDs.count,Set(audience.departments).count==audience.departments.count,
              Set(audience.personIDs).isSubset(of:people),audience.departments.allSatisfy({Self.validText($0,200)}) else{throw WorkplacePersonalDispoError.invalidAnalysis}
        switch audience.kind {
        case .units:guard audience.personIDs.isEmpty,audience.departments.isEmpty,audience.units?.isEmpty == false else{throw WorkplacePersonalDispoError.invalidAnalysis}
        case .general,.unclear:guard audience.personIDs.isEmpty,audience.departments.isEmpty else{throw WorkplacePersonalDispoError.invalidAnalysis}
        case .people:guard !audience.personIDs.isEmpty,audience.departments.isEmpty else{throw WorkplacePersonalDispoError.invalidAnalysis}
        case .departments:guard audience.personIDs.isEmpty,!audience.departments.isEmpty else{throw WorkplacePersonalDispoError.invalidAnalysis}
        }
    }
    private func validateAudience(_ audience:WorkplacePersonalDispoAudience,_ people:[String:WorkplacePersonalDispoPerson],_ document:WorkplaceScreenplayDocument,time:WorkplacePersonalDispoTime?=nil) throws {
        try validateEvidence(audience.evidence,document)
        for id in audience.personIDs {
            guard let person=people[id] else{throw WorkplacePersonalDispoError.invalidAnalysis};try supported(person.name,audience.evidence)
            let sameName=people.values.filter{$0.id != person.id && $0.name == person.name}
            if !sameName.isEmpty,!duplicateBound(person,peers:sameName,audience:audience,time:time,document:document) {throw WorkplacePersonalDispoError.invalidEvidence}
        }
        for department in audience.departments {try supported(department,audience.evidence)}
        for unit in audience.units ?? [] {try supported(unit,audience.evidence)}
    }
    private func duplicateBound(_ person:WorkplacePersonalDispoPerson,peers:[WorkplacePersonalDispoPerson],audience:WorkplacePersonalDispoAudience,time:WorkplacePersonalDispoTime?,document:WorkplaceScreenplayDocument)->Bool {
        for proof in person.evidence {
            guard let ownRange=uniqueRange(proof,document:document) else{continue}
            let audienceRows=audience.evidence.filter{$0.page == proof.page && $0.quote.contains(proof.quote)}
            guard !audienceRows.isEmpty else{continue}
            let overlapping=peers.filter{peer in peer.evidence.contains{other in
                guard other.page == proof.page else{return false}
                if let range=uniqueRange(other,document:document) {return NSIntersectionRange(range,ownRange).length>0}
                return other.quote.contains(proof.quote) || proof.quote.contains(other.quote)
            }}
            if overlapping.isEmpty {
                let rows=time?.evidence ?? audienceRows
                if rows.contains(where:{row in
                    guard row.page == proof.page,row.quote.contains(proof.quote),uniqueRange(row,document:document) != nil else{return false}
                    if let time,!Self.contains(row.quote,time.literal) {return false}
                    return !peers.contains{peer in peer.evidence.contains{$0.page == row.page && row.quote.contains($0.quote)}}
                }) {return true}
                continue
            }
            // A printed shared roster applies to every listed duplicate only
            // when all occurrences are selected and exactly one time exists.
            guard let time,overlapping.allSatisfy({peer in peer.evidence.contains{$0.page == proof.page && $0.quote == proof.quote}}),
                  ([person]+overlapping).allSatisfy({audience.personIDs.contains($0.id)}) else{continue}
            let required=overlapping.count+1
            let roster=proof.quote.components(separatedBy:.newlines).contains{line in
                guard nameCount(person.name,in:line)>=required else{return false}
                let remaining=Self.clockRegex.stringByReplacingMatches(in:line,range:NSRange(location:0,length:line.utf16.count),withTemplate:"")
                return remaining.range(of:"[0-9@]",options:.regularExpression)==nil
            }
            let clocks=clockValues(time.evidence.map(\.quote).joined(separator:"\n"))
            guard roster,clocks.count==1,clockValues(time.literal)==clocks,
                  time.evidence.contains(where:{$0.page == proof.page && $0.quote.contains(proof.quote) && uniqueRange($0,document:document) != nil}) else{continue}
            return true
        }
        return false
    }
    private func uniqueRange(_ proof:WorkplacePersonalDispoEvidence,document:WorkplaceScreenplayDocument)->NSRange? {
        guard (1...document.pages.count).contains(proof.page) else{return nil}
        let source=document.pages[proof.page-1].text as NSString,first=(document.pages[proof.page-1].text as NSString).range(of:proof.quote,options:.literal)
        guard first.location != NSNotFound else{return nil}
        let next=first.location+1
        if next<source.length,source.range(of:proof.quote,options:.literal,range:NSRange(location:next,length:source.length-next)).location != NSNotFound {return nil}
        return first
    }
    private func nameCount(_ name:String,in text:String)->Int {
        let source=text.precomposedStringWithCanonicalMapping
        let pattern="(?<![\\p{L}\\p{N}])"+NSRegularExpression.escapedPattern(for:name.precomposedStringWithCanonicalMapping)+"(?![\\p{L}\\p{N}])"
        guard let regex=try? NSRegularExpression(pattern:pattern) else{return 0}
        return regex.numberOfMatches(in:source,range:NSRange(location:0,length:source.utf16.count))
    }
    // Only the unconfirmed department-classification proposal uses these guards.
    // Confirmed work-start classification and existing personalCall rules stay unchanged.
    private static let departmentReviewClock=try! NSRegularExpression(pattern:#"(?<![A-Za-z0-9_])([01]?[0-9]|2[0-3])[.:hH]([0-5][0-9])(?![A-Za-z0-9_])"#)
    private static let departmentReviewPlaceholder=try! NSRegularExpression(pattern:#"(?<![A-Za-z0-9_])(?:[01]?[0-9]|2[0-3])[.:hH][0-5][0-9]\s*/\s*[-–—?]{1,}"#)
    // ASCII word classes under Unicode case-folding preserve JS /iu label boundaries.
    private static let departmentReviewWorkStart=try! NSRegularExpression(pattern:#"(?<![A-Za-z0-9_])(?:AB|Arbeitsbeginn|Dienstbeginn|work[ -]?start|working[ -]?start|start\s*of\s*work|inizio\s*lavoro|inicio\s*(?:del\s*)?trabajo|začátek\s*práce|munkakezdés|werkbegin|start\s*werk|arbetsstart)(?![A-Za-z0-9_])"#,options:.caseInsensitive)
    private static func departmentWorkStartReviewEligible(_ time:WorkplacePersonalDispoTime)->Bool {
        let literal=time.literal as NSString
        let values=Set(departmentReviewClock.matches(in:time.literal,range:NSRange(location:0,length:literal.length)).compactMap { m -> Int? in
            guard let hour=Int(literal.substring(with:m.range(at:1))),let minute=Int(literal.substring(with:m.range(at:2))) else{return nil}
            return hour*60+minute
        })
        guard values.count == 1,!time.evidence.contains(where:{departmentReviewWorkStart.firstMatch(in:$0.quote,range:NSRange($0.quote.startIndex...,in:$0.quote)) != nil}) else{return false}
        let proofs=time.evidence+time.audience.evidence
        guard time.audience.departments.allSatisfy({department in proofs.contains{contains($0.quote,department) && contains($0.quote,time.literal)}}) else{return false}
        return !proofs.contains { proof in proof.quote.components(separatedBy:.newlines).contains { line in
            time.audience.departments.contains(where:{contains(line,$0)}) && departmentReviewPlaceholder.firstMatch(in:line,range:NSRange(line.startIndex...,in:line)) != nil
        }}
    }
    private static let clockRegex=try! NSRegularExpression(pattern:"(?<![\\p{L}\\p{N}])([0-2]?[0-9])[.:]([0-5][0-9])(?![\\p{L}\\p{N}])")
    private func clockValues(_ text:String)->Set<Int> {
        let source=text as NSString
        return Set(Self.clockRegex.matches(in:text,range:NSRange(location:0,length:source.length)).compactMap{match in
            guard let hour=Int(source.substring(with:match.range(at:1))),let minute=Int(source.substring(with:match.range(at:2))),hour<24 else{return nil}
            return hour*60+minute
        })
    }
    private func supported(_ value:String,_ evidence:[WorkplacePersonalDispoEvidence]) throws {guard evidence.contains(where:{Self.contains($0.quote,value)}) else{throw WorkplacePersonalDispoError.invalidEvidence}}
    static func contains(_ source:String,_ literal:String)->Bool {normalized(source).contains(normalized(literal))}
    private static func normalized(_ value:String)->String {value.precomposedStringWithCanonicalMapping.components(separatedBy:.whitespacesAndNewlines).filter{!$0.isEmpty}.joined(separator:" ")}
    private static func has(_ value:String,_ alternatives:String)->Bool {value.range(of:"(?i)(?<![\\p{L}\\p{N}])(?:"+alternatives+")(?![\\p{L}\\p{N}])",options:.regularExpression) != nil}
    static func sameUnit(_ a:String,_ b:String)->Bool {unitKey(a)==unitKey(b)}
    // Only order comparison uses this narrowly normalized source-key. The
    // existing explicit unit-choice semantics deliberately stay unchanged.
    private static func orderUnitsOverlap(_ a:[String]?,_ b:[String]?)->Bool {
        guard let a,!a.isEmpty,let b,!b.isEmpty else{return true}
        let key:(String)->String = {$0.precomposedStringWithCanonicalMapping.split(whereSeparator:{$0.isWhitespace}).joined(separator:" ").lowercased()}
        return !Set(a.map(key)).isDisjoint(with:Set(b.map(key)))
    }
    static func unitKey(_ value:String)->String {
        let hyphens=Set<UInt32>([0x2D,0xAD,0x2010,0x2011,0x2012,0x2013,0x2014,0x2212,0xFE63,0xFF0D])
        let text=String(String.UnicodeScalarView(value.precomposedStringWithCanonicalMapping.unicodeScalars.map{hyphens.contains($0.value) ? UnicodeScalar(32)!:$0}))
        return text.folding(options:[.caseInsensitive],locale:Locale(identifier:"en_US_POSIX")).split(whereSeparator:{$0.isWhitespace}).joined(separator:" ")
    }
    static func validID(_ value:String)->Bool {validText(value,160) && !value.contains("|") && !value.contains("\n") && !value.contains("\r") && !value.contains("\t")}
    static func validText(_ value:String,_ maximum:Int)->Bool {!value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && value.utf16.count<=maximum && !value.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0) && $0.value != 10 && $0.value != 13 && $0.value != 9})}
    static func validSHA(_ value:String)->Bool {value.utf8.count==64 && value.utf8.allSatisfy{(48...57).contains($0) || (97...102).contains($0)}}
    static func validDate(_ value:String)->Bool {dateISO(value)==value}
    private static let englishOrdinalDate = try? NSRegularExpression(pattern:#"^([1-9]|[12][0-9]|3[01])(st|nd|rd|th)\s+(?:of\s+)?(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s*,\s*|\s+)([0-9]{4})$"#,options:.caseInsensitive)
    private static let englishMonthFirstOrdinalDate = try? NSRegularExpression(pattern:#"^(January|February|March|April|May|June|July|August|September|October|November|December)\s+([1-9]|[12][0-9]|3[01])(st|nd|rd|th)(?:\s*,\s*|\s+)([0-9]{4})$"#,options:.caseInsensitive)
    // Exact frozen V6 short-month table; never generated from runtime locales.
    private static let shortMonthSymbols:[String:Int] = [
        "abr":4,
        "ago":8,
        "août":8,
        "apr":4,
        "apr.":4,
        "ápr.":4,
        "aug":8,
        "aug.":8,
        "avr.":4,
        "bře":3,
        "čvc":7,
        "čvn":6,
        "dec":12,
        "dec.":12,
        "déc.":12,
        "dez":12,
        "dez.":12,
        "dic":12,
        "dub":4,
        "ene":1,
        "feb":2,
        "feb.":2,
        "febr.":2,
        "févr.":2,
        "gen":1,
        "giu":6,
        "jan":1,
        "jan.":1,
        "janv.":1,
        "juil.":7,
        "juin":6,
        "jul":7,
        "júl.":7,
        "juli":7,
        "jun":6,
        "jún.":6,
        "juni":6,
        "kvě":5,
        "led":1,
        "lis":11,
        "lug":7,
        "mag":5,
        "mai":5,
        "maj":5,
        "máj.":5,
        "mar":3,
        "mär":3,
        "márc.":3,
        "mars":3,
        "märz":3,
        "may":5,
        "mei":5,
        "mrt":3,
        "nov":11,
        "nov.":11,
        "oct":10,
        "oct.":10,
        "okt":10,
        "okt.":10,
        "ott":10,
        "pro":12,
        "říj":10,
        "sep":9,
        "sep.":9,
        "sept":9,
        "sept.":9,
        "set":9,
        "srp":8,
        "szept.":9,
        "úno":2,
        "zář":9
    ]
    // Match ECMAScript whitespace exactly, including BOM and excluding U+0085.
    private static let shortMonthWhitespace = CharacterSet(charactersIn:"\u{0009}\u{000A}\u{000B}\u{000C}\u{000D} \u{00A0}\u{1680}\u{2000}\u{2001}\u{2002}\u{2003}\u{2004}\u{2005}\u{2006}\u{2007}\u{2008}\u{2009}\u{200A}\u{2028}\u{2029}\u{202F}\u{205F}\u{3000}\u{FEFF}")
    private static let shortMonthPatterns:[NSRegularExpression] = {
        let ws=#"[\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]"#
        let token=#"([\p{L}\p{M}]+\.?)"#
        return [#"^([0-9]{1,2})\.?"#+ws+"+"+#"(?:de"#+ws+"+)?"+token+ws+"+"+#"(?:de"#+ws+"+)?"+#"([0-9]{4})$"#,
                "^"+token+ws+"+"+#"([0-9]{1,2}),?"#+ws+"+"+#"([0-9]{4})$"#,
                #"^([0-9]{4})\.?"#+ws+"+"+token+ws+"+"+#"([0-9]{1,2})\.?$"#].compactMap{try? NSRegularExpression(pattern:$0)}
    }()
    static func shortMonthDateISO(_ literal:String)->String? {
        let text=literal.trimmingCharacters(in:shortMonthWhitespace)
        guard shortMonthPatterns.count == 3 else{return nil}
        for (index,pattern) in shortMonthPatterns.enumerated() {
            guard let match=pattern.firstMatch(in:text,range:NSRange(text.startIndex...,in:text)),
                  let first=Range(match.range(at:1),in:text),let second=Range(match.range(at:2),in:text),let third=Range(match.range(at:3),in:text) else{continue}
            let token=String(text[index == 1 ? first:second]).precomposedStringWithCanonicalMapping.lowercased()
            guard let month=shortMonthSymbols[token],
                  let day=Int(text[index == 0 ? first:index == 1 ? second:third]),
                  let year=Int(text[index == 2 ? first:third]),year >= 100,year <= 9999 else{return nil}
            // Date.UTC maps years 0...99 to 1900...1999; those cannot match the
            // requested four-digit year. All other dates use proleptic Gregorian.
            let leap=year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
            let lengths=[31,leap ? 29:28,31,30,31,30,31,31,30,31,30,31]
            guard day >= 1,day <= lengths[month-1] else{return nil}
            return String(format:"%04d-%02d-%02d",year,month,day)
        }
        return nil
    }
    // Mirror the already-existing backend named-date grammar and month aliases.
    // No prefix matching: exact letter token after NFD mark removal and lowercase.
    private static let backendNamedDatePatterns:[NSRegularExpression] = {
        let ws=#"[\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]"#
        let sep="(?:\\.|"+ws+")"
        return [#"^([0-9]{1,2})"#+sep+"*"+#"(?:de"#+ws+"+)?"+#"([\p{L}]+)"#+sep+"*"+#"(?:de"#+ws+"+)?"+#"([0-9]{4})\.?$"#,
                #"^([0-9]{4})"#+sep+"+"+#"([\p{L}]+)"#+sep+"*"+#"([0-9]{1,2})\.?$"#].compactMap{try? NSRegularExpression(pattern:$0)}
    }()
    private static let backendMonthAliases = [
        "januar january enero gennaio leden ledna januari",
        "februar february febrero febbraio unor unora februari",
        "marz maerz march marzo brezen brezna marcius maart mars",
        "april abril aprile duben dubna",
        "mai may mayo maggio kveten kvetna majus mei maj",
        "juni june junio giugno cerven cervna junius",
        "juli july julio luglio cervenec cervence julius",
        "august agosto srpen srpna augusztus augustus augusti",
        "september septiembre settembre zari szeptember",
        "oktober october octubre ottobre rijen rijna",
        "november noviembre novembre listopad listopadu",
        "dezember december diciembre dicembre prosinec prosince"
    ]
    private static func explicitGregorianISO(year:Int,month:Int,day:Int)->String? {
        // The backend Date.UTC rejects years0000...0099 by its exact year check.
        guard year >= 100,year <= 9999,month >= 1,month <= 12 else{return nil}
        let leap=year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
        let lengths=[31,leap ? 29:28,31,30,31,30,31,31,30,31,30,31]
        guard day >= 1,day <= lengths[month-1] else{return nil}
        return String(format:"%04d-%02d-%02d",year,month,day)
    }
    static func backendNamedDateISO(_ literal:String)->String? {
        let text=literal.trimmingCharacters(in:shortMonthWhitespace)
        guard backendNamedDatePatterns.count == 2 else{return nil}
        for (index,pattern) in backendNamedDatePatterns.enumerated() {
            guard let m=pattern.firstMatch(in:text,range:NSRange(text.startIndex...,in:text)),
                  let a=Range(m.range(at:1),in:text),let b=Range(m.range(at:2),in:text),let c=Range(m.range(at:3),in:text),
                  let day=Int(text[index == 0 ? a:c]),let year=Int(text[index == 0 ? c:a]) else{continue}
            let scalars=String(text[b]).decomposedStringWithCanonicalMapping.unicodeScalars.filter {
                ![Unicode.GeneralCategory.nonspacingMark,.spacingMark,.enclosingMark].contains($0.properties.generalCategory)
            }
            let monthToken=String(String.UnicodeScalarView(scalars)).lowercased()
            guard let month=backendMonthAliases.firstIndex(where:{$0.split(separator:" ").contains(Substring(monthToken))}) else{return nil}
            return explicitGregorianISO(year:year,month:month+1,day:day)
        }
        return nil
    }
    static func unambiguousSlashDateISO(_ literal:String)->String? {
        let text=literal.trimmingCharacters(in:shortMonthWhitespace)
        guard let p=try? NSRegularExpression(pattern:#"^([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})$"#),
              let m=p.firstMatch(in:text,range:NSRange(text.startIndex...,in:text)),
              let ar=Range(m.range(at:1),in:text),let br=Range(m.range(at:2),in:text),let yr=Range(m.range(at:3),in:text),
              let a=Int(text[ar]),let b=Int(text[br]),let year=Int(text[yr]) else{return nil}
        if a > 12,(1...12).contains(b){return explicitGregorianISO(year:year,month:b,day:a)}
        if b > 12,(1...12).contains(a){return explicitGregorianISO(year:year,month:a,day:b)}
        return nil
    }
    static func dateISO(_ literal:String)->String? {
        if let existing=legacyDateISO(literal){return existing}
        if let slash=unambiguousSlashDateISO(literal){return slash}
        return shortMonthDateISO(literal)
    }
    private static func legacyDateISO(_ literal:String)->String? {
        let text=literal.trimmingCharacters(in:.whitespacesAndNewlines),iso:String
        if text.range(of:"^[0-9]{4}-[0-9]{2}-[0-9]{2}$",options:.regularExpression) != nil {iso=text}
        else if text.range(of:"^[0-9]{1,2}\\.[0-9]{1,2}\\.[0-9]{4}$",options:.regularExpression) != nil {let p=text.split(separator:".");guard let day=Int(p[0]),let month=Int(p[1]),let year=Int(p[2]) else{return nil};iso=String(format:"%04d-%02d-%02d",year,month,day)}
        else if let match=englishOrdinalDate?.firstMatch(in:text,range:NSRange(text.startIndex...,in:text)),
                let dayRange=Range(match.range(at:1),in:text),let suffixRange=Range(match.range(at:2),in:text),
                let monthRange=Range(match.range(at:3),in:text),let yearRange=Range(match.range(at:4),in:text),
                let day=Int(text[dayRange]),let year=Int(text[yearRange]) {
            let suffix=(11...13).contains(day%100) ? "th":([1:"st",2:"nd",3:"rd"][day%10] ?? "th")
            guard text[suffixRange].lowercased() == suffix else{return nil}
            let months=["january","february","march","april","may","june","july","august","september","october","november","december"]
            guard let month=months.firstIndex(of:text[monthRange].lowercased()) else{return nil}
            iso=String(format:"%04d-%02d-%02d",year,month+1,day)
        }
        else if let match=englishMonthFirstOrdinalDate?.firstMatch(in:text,range:NSRange(text.startIndex...,in:text)),
                let monthRange=Range(match.range(at:1),in:text),let dayRange=Range(match.range(at:2),in:text),
                let suffixRange=Range(match.range(at:3),in:text),let yearRange=Range(match.range(at:4),in:text),
                let day=Int(text[dayRange]),let year=Int(text[yearRange]) {
            let suffix=(11...13).contains(day%100) ? "th":([1:"st",2:"nd",3:"rd"][day%10] ?? "th")
            guard text[suffixRange].lowercased() == suffix else{return nil}
            let months=["january","february","march","april","may","june","july","august","september","october","november","december"]
            guard let month=months.firstIndex(of:text[monthRange].lowercased()) else{return nil}
            iso=String(format:"%04d-%02d-%02d",year,month+1,day)
        }
        else {return backendNamedDateISO(text)}
        let f=DateFormatter();f.locale=Locale(identifier:"en_US_POSIX");f.calendar=Calendar(identifier:.gregorian);f.timeZone=TimeZone(secondsFromGMT:0);f.dateFormat="yyyy-MM-dd";f.isLenient=false
        guard let date=f.date(from:iso),f.string(from:date)==iso else{return nil};return iso
    }
}
struct WorkplacePersonalDispoStoredAnalysis:Codable,Equatable,Sendable {
    var projectID:UUID?;var sourceRevision:Int;var analysis:WorkplacePersonalDispoAnalysis;var updatedAt:Date
    var origin:WorkplacePersonalDispoAnalysisOrigin? = nil
}
/// A manual display correction. The canonical analysis, source clock and audience
/// are immutable; this binding is never reused for a different extraction or unit.
struct WorkplacePersonalDispoTimeKindCorrection:Codable,Equatable,Sendable,Identifiable {
    var documentID:UUID;var sourceSHA256:String;var sourceRevision:Int;var analysisFingerprint:String
    var dayID:String;var timeID:String
    var originalTime:WorkplacePersonalDispoTime
    var correctedKind:WorkplacePersonalDispoTimeKind
    var confirmedAt:Date
    var id:String {analysisFingerprint+"|"+dayID+"|"+timeID}
    static func allowedKinds(for time:WorkplacePersonalDispoTime)->[WorkplacePersonalDispoTimeKind] {
        WorkplacePersonalDispoTimeKind.allCases.filter{kind in
            if kind == time.kind{return true}
            switch kind {
            case .departmentWorkStart:return time.audience.kind == .departments && !time.audience.departments.isEmpty
            case .personalWorkStart,.personalWorkEnd,.personalCall:return time.audience.kind == .people && !time.audience.personIDs.isEmpty
            case .generalCall,.shootingStart,.plannedWrap:return [.general,.units].contains(time.audience.kind)
            case .breakTime:return [.general,.units,.departments].contains(time.audience.kind)
            default:return true
            }
        }
    }
    func validated(for record:WorkplacePersonalDispoStoredAnalysis) throws -> Self {
        guard documentID == record.analysis.documentID,sourceSHA256 == record.analysis.sourceSHA256,
              sourceRevision == record.sourceRevision,analysisFingerprint == (try record.analysis.fingerprint()),
              confirmedAt.timeIntervalSince1970.isFinite,correctedKind != originalTime.kind,
              let time=record.analysis.days.first(where:{$0.id == dayID})?.times.first(where:{$0.id == timeID}),
              time == originalTime,Self.allowedKinds(for:time).contains(correctedKind) else{throw WorkplacePersonalDispoError.invalidSelection}
        return self
    }
}
struct WorkplacePersonalDispoSelection:Codable,Equatable,Sendable {
    var projectID:UUID?;var sourceDocumentID:UUID;var sourceSHA256:String;var analysisFingerprint:String;var dayID:String;var personID:String?
    var department:String?;var role:String?;var confirmedDateISO:String?;var timeZoneID:String?;var confirmedAt:Date
    var personalPlaceIDs:[String]? = nil
    var unit:String? = nil
    func validated() throws -> Self {
        guard WorkplacePersonalDispoAnalysis.validSHA(sourceSHA256),WorkplacePersonalDispoAnalysis.validSHA(analysisFingerprint),WorkplacePersonalDispoAnalysis.validID(dayID),personID.map(WorkplacePersonalDispoAnalysis.validID) ?? true,
              department.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true,role.map({WorkplacePersonalDispoAnalysis.validText($0,300)}) ?? true,
              confirmedDateISO.map(WorkplacePersonalDispoAnalysis.validDate) ?? true,timeZoneID.map({$0.utf8.count<=128 && TimeZone(identifier:$0) != nil}) ?? true,confirmedAt.timeIntervalSince1970.isFinite,unit.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true,personalPlaceIDs.map({$0.count<=300 && Set($0).count==$0.count && $0.allSatisfy(WorkplacePersonalDispoAnalysis.validID)}) ?? true else{throw WorkplacePersonalDispoError.invalidSelection};return self
    }
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
/// Identifies only an explicitly produced local result. Missing origin preserves
/// historical records; it is deliberately outside the sourced analysis hash.
enum WorkplacePersonalDispoAnalysisOrigin:String,Codable,Sendable {case localRulesV1}

/// A deliberately small, deterministic text parser. It recognises explicit
/// DE/EN key/value headers and labelled delimited rows, never OCR, layout guesses,
/// inherited person rows or an inferred date/year. The source validator remains
/// the final gate for every returned fact and quote.
enum WorkplaceLocalDispoParser {
    private struct Line {let page:Int;let number:Int;let quote:String}
    private struct Table {let separator:Character;let keys:[String];let labels:[String];let page:Int;let edged:Bool}
    private static func trim(_ value:String)->String {value.trimmingCharacters(in:.whitespacesAndNewlines)}
    private static func key(_ value:String)->String {trim(value).folding(options:[.caseInsensitive,.diacriticInsensitive],locale:Locale(identifier:"en_US_POSIX")).components(separatedBy:.whitespacesAndNewlines).filter{!$0.isEmpty}.joined(separator:" ")}
    private static func id(_ line:Line,_ suffix:String)->String {"local-p\(line.page)-l\(line.number)-"+suffix}
    private static func proof(_ line:Line)->[WorkplacePersonalDispoEvidence] {[.init(page:line.page,quote:line.quote)]}
    private static func audience(_ line:Line,person:String?=nil,department:String?=nil,unit:String?=nil,unclear:Bool=false)->WorkplacePersonalDispoAudience {
        .init(kind:unclear ? .unclear:(person != nil ? .people:(department != nil ? .departments:(unit != nil ? .units:.general))),personIDs:unclear ? []:person.map{[$0]} ?? [],departments:unclear ? []:department.map{[$0]} ?? [],evidence:proof(line),units:unit.map{[$0]})
    }
    private static let clocks=try! NSRegularExpression(pattern:#"^\s*((?:[01]?[0-9]|2[0-3])[.:][0-5][0-9])\s*(?:Uhr|hrs?)?\s*$"#,options:.caseInsensitive)
    static func clockLiteral(_ value:String)->String? {
        guard let match=clocks.firstMatch(in:value,range:NSRange(value.startIndex...,in:value)),let range=Range(match.range(at:1),in:value) else{return nil};return String(value[range])
    }
    private static func timeKind(_ value:String)->WorkplacePersonalDispoTimeKind? {
        switch key(value) {
        case "ab","arbeitsbeginn","dienstbeginn","work start","work-start","working start":return .personalWorkStart
        case "ae","arbeitsende","dienstende","work end","work-end":return .personalWorkEnd
        case "call","personal call":return .personalCall
        case "general call","crew call","allgemeiner call":return .generalCall
        case "drehbeginn","drehstart","shooting start","shoot start","camera start":return .shootingStart
        case "pause","mittagspause","lunch","break":return .breakTime
        case "drehschluss","geplanter drehschluss","voraussichtlicher drehschluss","planned wrap","estimated wrap","wrap":return .plannedWrap
        case "maske","makeup","make-up":return .makeup
        case "kostum","costume":return .costume
        case "abholung","pickup","pick-up":return .pickup
        case "ankunft","arrival":return .arrival
        case "am set","on set","on-set","drehfertig","drehbereit","ready to shoot","ready for shooting":return .onSet
        case "fahrt","travel":return .travel
        case "probe","rehearsal":return .rehearsal
        default:return nil
        }
    }
    private static func placeKind(_ value:String)->WorkplacePersonalDispoLocationKind? {
        switch key(value) {
        case "motiv","drehort","location","motive":return .motive
        case "base":return .base
        case "techbase","tech base":return .techbase
        case "parken","parkplatz","parking":return .parking
        case "maske","makeup","make-up":return .makeup
        case "kostum","costume":return .costume
        case "catering":return .catering
        case "treffpunkt","meeting point":return .meetingPoint
        case "adresse","address":return .other
        default:return nil
        }
    }
    private static func column(_ value:String)->String {
        if timeKind(value) != nil{return "time:"+key(value)}
        switch key(value) {
        case "name","person","darsteller","actor","schauspieler":return "name"
        case "rolle","funktion","role","position":return "role"
        case "gewerk","abteilung","department":return "department"
        case "unit","einheit":return "unit"
        case "zeit","uhrzeit","time":return "time"
        case "art","typ","type","kind":return "kind"
        case "ort","ortname","location","motiv","drehort":return "place"
        case "adresse","address":return "address"
        case "telefon","telefonnummer","phone","telephone","mobile","mobil":return "phone"
        case "email","e-mail","mail":return "email"
        case "notiz","hinweis","note","notes":return "note"
        default:return "?"+key(value)
        }
    }
    private static func cells(_ line:String,separator:Character,edged:Bool=false)->[String]? {
        var cells:[String]=[],value="",quoted=false,closed=false
        let chars=Array(line);var i=0
        while i<chars.count {
            let c=chars[i]
            if quoted {
                if c == "\"" {if i+1<chars.count,chars[i+1] == "\"" {value.append("\"");i+=1}else{quoted=false;closed=true}}else{value.append(c)}
            }else if c == separator {cells.append(trim(value));value="";closed=false}
            else if c == "\"" {guard trim(value).isEmpty,!closed else{return nil};value="";quoted=true}
            else {guard !closed || c.isWhitespace else{return nil};value.append(c)}
            i+=1
        }
        guard !quoted else{return nil};cells.append(trim(value))
        if edged,cells.first == "",cells.last == "",cells.count>=3{cells.removeFirst();cells.removeLast()}
        guard cells.count<=20 else{return nil};return cells
    }
    private static func table(_ line:Line)->Table? {
        for separator in ["\t","|",";",","] as [Character] where line.quote.contains(separator) {
            let edged=separator == "|" && trim(line.quote).hasPrefix("|") && trim(line.quote).hasSuffix("|")
            guard let labels=cells(line.quote,separator:separator,edged:edged),(2...20).contains(labels.count) else{continue}
            let keys=labels.map(column),known=keys.filter{!$0.hasPrefix("?")}
            guard Set(known).count==known.count,!keys.contains(where:{$0 == "time:"}),
                  keys.contains("name") || (keys.contains("department") && keys.contains(where:{$0.hasPrefix("time:")})) || (keys.contains("place") && keys.contains("address")) || (keys.contains("time") && keys.contains("kind")) else{continue}
            // An arbitrary data row must not become a new table header merely
            // because one cell happens to contain a recognised word.
            guard known.count>=2,known.count==keys.count else{continue}
            return .init(separator:separator,keys:keys,labels:labels,page:line.page,edged:edged)
        }
        return nil
    }
    // Same preview/next-day vocabulary as the existing source-time projection,
    // plus explicit English Preview. A boundary anywhere in the text is kept
    // conservative: this v1 parser does not distribute rows across multiple days.
    private static let nextDayPattern=#"\b(?:PREVIEW|VORSCHAU|VORDISPO|VORLÄUFIG|MORGEN|TOMORROW|PRELIMINARY|ADVANCE|NEXT\s+DAY|FOLLOWING\s+DAY|DEMAIN|LENDEMAIN|JOUR\s+SUIVANT|PRÉVISIONNEL|PROVISOIRE|DOMANI|GIORNO\s+SUCCESSIVO|PRELIMINARE|MAÑANA|MANANA|DÍA\s+SIGUIENTE|PRÓXIMO\s+DÍA|PRELIMINAR|ZÍTRA|NÁSLEDUJÍCÍ\s+DEN|PŘEDBĚŽNÝ|PŘEDBĚŽNÁ|PŘEDBĚŽNÉ|HOLNAP|KÖVETKEZŐ\s+NAP|ELŐZETES|VOLGENDE\s+DAG|VOORLOPIG|VOORUITBLIK|IMORGON|I\s+MORGON|NÄSTA\s+DAG|PRELIMINÄR|PRELIMINÄRT)\b"#
    private static func dateContext(_ line:Line)->String? {
        if let (label,value)=keyValue(line.quote),["datum","date","drehtag datum","shooting date"].contains(key(label)){return value}
        let literal=trim(line.quote)
        if WorkplacePersonalDispoAnalysis.dateISO(literal) != nil{return literal}
        // An incomplete/invalid standalone numeric date is still a possible
        // day boundary, not a reason to inherit an earlier dated header.
        if literal.range(of:#"^(?:[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}|[0-9]{1,2}[./][0-9]{1,2}(?:[./][0-9]{2,4})?\.?)$"#,options:.regularExpression) != nil{return literal}
        return nil
    }
    private static func keyValue(_ value:String)->(String,String)? {
        guard let index=value.firstIndex(where:{$0 == ":" || $0 == "="}) else{return nil}
        let label=trim(String(value[..<index])),body=trim(String(value[value.index(after:index)...]))
        guard !label.isEmpty,!body.isEmpty else{return nil};return(label,body)
    }
    static func parse(document:WorkplaceScreenplayDocument,analysisScope:WorkplacePersonalDispoAnalysisScope?=nil)throws->WorkplacePersonalDispoAnalysis {
        _ = try document.validated();let scope=try analysisScope?.validated()
        guard document.pages.count<=100,document.pages.reduce(0,{$0+$1.text.utf16.count})<=250_000 else{throw WorkplacePersonalDispoError.tooLarge}
        var lines:[Line]=[]
        for page in document.pages {
            for (index,text) in page.text.components(separatedBy:.newlines).enumerated() where !trim(text).isEmpty {
                guard lines.count<20_000 else{throw WorkplacePersonalDispoError.tooLarge}
                if text.utf16.count<=4_000{lines.append(.init(page:page.number,number:index+1,quote:text))}
            }
        }
        guard let first=lines.first else{throw WorkplacePersonalDispoError.invalidSource}
        let dateLines=lines.compactMap{line -> (Line,String)? in dateContext(line).map{(line,$0)}}
        let dayTokens=Set(dateLines.map{WorkplacePersonalDispoAnalysis.dateISO($0.1) ?? "unknown:"+$0.1})
        let futureContext=lines.contains{$0.quote.range(of:nextDayPattern,options:[.regularExpression,.caseInsensitive]) != nil}
        let ambiguousDay=dayTokens.count>1 || futureContext
        let unitContext=lines.contains{line in guard let (label,_)=keyValue(line.quote) else{return false};return ["unit","einheit"].contains(key(label))}
        let dated=ambiguousDay ? nil:dateLines.first.flatMap{entry -> (Line,String,String)? in guard let iso=WorkplacePersonalDispoAnalysis.dateISO(entry.1) else{return nil};return(entry.0,entry.1,iso)}
        var day=WorkplacePersonalDispoDay(id:"local-day-1",dateISO:dated?.2,dateLiteral:dated?.1,evidence:dated.map{proof($0.0)} ?? proof(first),people:[],times:[],locations:[],notes:[],contacts:[])
        var currentTable:Table?
        func note(_ line:Line,_ text:String,unclear:Bool=true){guard text.utf16.count<=2_000,day.notes.count<500 else{return};day.notes.append(.init(id:id(line,"note"),text:text,audience:audience(line,unclear:unclear),evidence:proof(line)))}
        func addTime(_ line:Line,label:String,value:String,personID:String?=nil,department:String?=nil,unit:String?=nil,headerProof:String?=nil) {
            guard value.utf16.count<=300 else{return}
            let clock=clockLiteral(value),mapped=timeKind(label) ?? .unclear
            var kind=clock == nil ? WorkplacePersonalDispoTimeKind.unclear:mapped
            var unclear=ambiguousDay || (unitContext && unit == nil)
            if [.personalWorkStart,.personalWorkEnd,.personalCall].contains(kind),personID == nil {
                if kind == .personalWorkStart,department != nil{kind = .departmentWorkStart}else{kind = .unclear;unclear=true}
            }
            if personID != nil,[.generalCall,.shootingStart,.plannedWrap].contains(kind){kind = .unclear}
            if unclear{kind = .unclear}
            var evidence=proof(line)
            if let headerProof,headerProof != line.quote,!headerProof.isEmpty{evidence.append(.init(page:line.page,quote:headerProof))}
            let suffix="time-"+String(day.times.count+1)
            day.times.append(.init(id:id(line,suffix),kind:kind,literal:clock ?? value,audience:audience(line,person:personID,department:personID == nil ? department:nil,unit:unit,unclear:unclear),evidence:evidence))
        }
        for line in lines {
            try Task.checkCancellation()
            if let header=table(line){currentTable=header;continue}
            if let header=currentTable,header.page==line.page,let values=cells(line.quote,separator:header.separator,edged:header.edged),values.count==header.keys.count {
                guard values.allSatisfy({$0.isEmpty || line.quote.contains($0)}) else{note(line,line.quote);continue}
                let row=Dictionary(uniqueKeysWithValues:zip(header.keys,values))
                if values.allSatisfy({$0.allSatisfy({$0 == "-" || $0 == ":" || $0.isWhitespace})}){continue}
                if ambiguousDay{note(line,line.quote);continue}
                let name=row["name"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,200) ? $0:nil}
                let role=row["role"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,300) ? $0:nil},department=row["department"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,200) ? $0:nil}
                let unit=row["unit"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,200) ? $0:nil}
                let personID=name.map{_ in id(line,"person")}
                if let name,let personID{day.people.append(.init(id:personID,name:name,role:role,department:department,evidence:proof(line)))}
                for (index,column) in header.keys.enumerated() where column.hasPrefix("time:") && !values[index].isEmpty {
                    addTime(line,label:header.labels[index],value:values[index],personID:personID,department:department,unit:unit,headerProof:header.labels[index])
                }
                if let value=row["time"],!value.isEmpty{addTime(line,label:row["kind"] ?? "",value:value,personID:personID,department:department,unit:unit)}
                if let place=row["place"],WorkplacePersonalDispoAnalysis.validText(place,300) {
                    let address=row["address"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,1_000) ? $0:nil}
                    day.locations.append(.init(id:id(line,"place"),kind:placeKind(row["kind"] ?? "") ?? .other,label:place,address:address,order:nil,audience:audience(line,unit:unit,unclear:unitContext && unit == nil),evidence:proof(line)))
                }
                if let name,(row["phone"].map{!$0.isEmpty} ?? false) || (row["email"].map{!$0.isEmpty} ?? false) {
                    let phone=row["phone"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,100) ? $0:nil},email=row["email"].flatMap{WorkplacePersonalDispoAnalysis.validText($0,200) ? $0:nil}
                    if phone != nil || email != nil {day.contacts.append(.init(id:id(line,"contact"),name:name,role:role,phone:phone,email:email,audience:audience(line,unit:unit,unclear:unitContext && unit == nil),evidence:proof(line)))}
                }
                if let text=row["note"],!text.isEmpty{note(line,text)}
                continue
            }
            currentTable=nil
            guard let (label,value)=keyValue(line.quote) else{continue}
            if ["datum","date","drehtag datum","shooting date"].contains(key(label)){continue}
            if ambiguousDay{if timeKind(label) != nil || placeKind(label) != nil{note(line,line.quote)};continue}
            if timeKind(label) != nil{addTime(line,label:label,value:value);continue}
            if ["drehtag","shooting day"].contains(key(label)),WorkplacePersonalDispoAnalysis.validText(value,120){if day.shootingDay == nil{day.shootingDay=value;day.evidence.append(contentsOf:proof(line))};continue}
            if ["name","person"].contains(key(label)),WorkplacePersonalDispoAnalysis.validText(value,200){day.people.append(.init(id:id(line,"person"),name:value,role:nil,department:nil,evidence:proof(line)));continue}
            if let kind=placeKind(label),WorkplacePersonalDispoAnalysis.validText(value,300) {
                day.locations.append(.init(id:id(line,"place"),kind:kind,label:value,address:["adresse","address"].contains(key(label)) ? value:nil,order:nil,audience:audience(line,unclear:unitContext),evidence:proof(line)));continue
            }
            if ["hinweis","notiz","note","notes"].contains(key(label)){note(line,value,unclear:unitContext)}
        }
        // Exact repeated roster rows cannot distinguish person occurrences. Keep
        // those clocks visible but unresolved, rather than binding by the name.
        for index in day.times.indices {
            let time=day.times[index]
            if time.audience.kind == .people,let personID=time.audience.personIDs.first,let person=day.people.first(where:{$0.id==personID}),day.people.contains(where:{$0.id != personID && $0.name==person.name && $0.evidence==person.evidence}) {
                day.times[index].kind = .unclear;day.times[index].audience.kind = .unclear;day.times[index].audience.personIDs=[]
            }
        }
        // Conflicting explicit header clocks are not silently ranked. Table
        // rows retain their own occurrence identity; only same-audience clocks
        // of the same classified kind are demoted together.
        let conflicts=Dictionary(grouping:day.times.filter{$0.kind != .unclear},by:{time in time.kind.rawValue+"|"+time.audience.personIDs.joined(separator:",")+"|"+time.audience.departments.joined(separator:",")+"|"+(time.audience.units ?? []).joined(separator:",")}).filter{Set($0.value.map(\.literal)).count>1}
        for index in day.times.indices {let time=day.times[index],token=time.kind.rawValue+"|"+time.audience.personIDs.joined(separator:",")+"|"+time.audience.departments.joined(separator:",")+"|"+(time.audience.units ?? []).joined(separator:",");if conflicts[token] != nil{day.times[index].kind = .unclear}}
        // Day evidence is bounded too; retain the source shooting-day field only
        // with its own real proof, never duplicate the identical header proof.
        day.evidence=Array(Set(day.evidence)).sorted{($0.page,$0.quote)<($1.page,$1.quote)}
        let result=WorkplacePersonalDispoAnalysis(documentID:document.id,sourceSHA256:document.sha256,days:[day],analysisScope:scope)
        return try result.validated(for:document)
    }
}

enum WorkplacePersonalDispoLocalProvenance:String,Codable,Sendable {case userConfirmed,changedByUser}
struct WorkplacePersonalDispoLocalTime:Codable,Equatable,Identifiable,Sendable {
    var id=UUID();var sourceItemID:String?=nil;var kind:WorkplacePersonalDispoTimeKind;var literal:String;var provenance:WorkplacePersonalDispoLocalProvenance = .changedByUser
}
struct WorkplacePersonalDispoLocalPlace:Codable,Equatable,Identifiable,Sendable {
    var id=UUID();var sourceItemID:String?=nil;var kind:WorkplacePersonalDispoLocationKind;var label:String;var address:String?;var provenance:WorkplacePersonalDispoLocalProvenance = .changedByUser
}
struct WorkplacePersonalDispoLocalContact:Codable,Equatable,Identifiable,Sendable {
    var id=UUID();var sourceItemID:String?=nil;var name:String;var role:String?;var phone:String?;var email:String?;var provenance:WorkplacePersonalDispoLocalProvenance = .changedByUser
}
struct WorkplacePersonalDispoLocalNote:Codable,Equatable,Identifiable,Sendable {
    var id=UUID();var sourceItemID:String?=nil;var text:String;var provenance:WorkplacePersonalDispoLocalProvenance = .changedByUser
}
/// Confirmed user input, NEVER new evidence or a rewrite of the canonical
/// analysis. A draft has no confirmation time and cannot be committed yet.
struct WorkplacePersonalDispoLocalReview:Codable,Equatable,Identifiable,Sendable {
    var projectID:UUID?;var sourceDocumentID:UUID;var sourceSHA256:String;var sourceRevision:Int;var analysisFingerprint:String;var dayID:String
    var personID:String?;var manualPersonName:String?
    var dateISO:String?;var timeZoneID:String?;var department:String?;var role:String?;var unit:String?
    // Coarse scalar provenance is intentionally conservative: typing/clearing
    // ANY scalar, including date/zone, marks this scalar group changedByUser.
    var provenance:WorkplacePersonalDispoLocalProvenance = .userConfirmed
    var scalarProvenance:WorkplacePersonalDispoLocalProvenance {get{provenance}set{provenance=newValue}}
    var times:[WorkplacePersonalDispoLocalTime]=[];var places:[WorkplacePersonalDispoLocalPlace]=[];var contacts:[WorkplacePersonalDispoLocalContact]=[];var notes:[WorkplacePersonalDispoLocalNote]=[]
    var confirmedAt:Date?=nil
    var id:String {analysisFingerprint+"|"+dayID}
    private static func rowID(_ type:String,_ source:String,_ fingerprint:String)->UUID {
        let chars=Array(SHA256.hash(data:Data((fingerprint+"|"+type+"|"+source).utf8)).prefix(16))
        return UUID(uuid:(chars[0],chars[1],chars[2],chars[3],chars[4],chars[5],chars[6],chars[7],chars[8],chars[9],chars[10],chars[11],chars[12],chars[13],chars[14],chars[15]))
    }
    private func relevant(_ audience:WorkplacePersonalDispoAudience)->Bool {
        if let units=audience.units,!units.isEmpty,!(unit.map{selected in units.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,selected)}} ?? false){return false}
        switch audience.kind {
        case .general:return true
        case .units:return unit != nil
        case .people:return personID.map{audience.personIDs.contains($0)} ?? false
        case .departments:return department.map{audience.departments.contains($0)} ?? false
        case .unclear:return false
        }
    }
    static func seed(for record:WorkplacePersonalDispoStoredAnalysis,document:WorkplaceScreenplayDocument,dayID:String,personID:String?=nil,manualPersonName:String?=nil,unit:String?=nil)throws->Self {
        _ = try record.analysis.validated(for:document)
        guard record.sourceRevision>=0,let day=record.analysis.days.first(where:{$0.id==dayID}),personID == nil || manualPersonName == nil else{throw WorkplacePersonalDispoError.invalidSelection}
        let person=personID.flatMap{id in day.people.first{$0.id==id}}
        guard personID == nil || person != nil,manualPersonName.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true,
              unit.map({selected in day.availableUnits.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,selected)}}) ?? true else{throw WorkplacePersonalDispoError.invalidSelection}
        let fingerprint=try record.analysis.fingerprint()
        var review=Self(projectID:record.projectID,sourceDocumentID:document.id,sourceSHA256:document.sha256,sourceRevision:record.sourceRevision,analysisFingerprint:fingerprint,dayID:dayID,personID:personID,manualPersonName:manualPersonName,dateISO:day.dateISO,timeZoneID:nil,department:person?.department,role:person?.role,unit:unit,provenance:manualPersonName == nil ? .userConfirmed:.changedByUser)
        review.times=day.times.filter{review.relevant($0.audience) && $0.kind != .unclear && WorkplaceLocalDispoParser.clockLiteral($0.literal) != nil}.map{.init(id:rowID("time",$0.id,fingerprint),sourceItemID:$0.id,kind:$0.kind,literal:$0.literal,provenance:.userConfirmed)}
        review.places=day.locations.filter{review.relevant($0.audience)}.map{.init(id:rowID("place",$0.id,fingerprint),sourceItemID:$0.id,kind:$0.kind,label:$0.label,address:$0.address,provenance:.userConfirmed)}
        review.contacts=day.contacts.filter{review.relevant($0.audience)}.map{.init(id:rowID("contact",$0.id,fingerprint),sourceItemID:$0.id,name:$0.name,role:$0.role,phone:$0.phone,email:$0.email,provenance:.userConfirmed)}
        review.notes=day.notes.filter{review.relevant($0.audience)}.map{.init(id:rowID("note",$0.id,fingerprint),sourceItemID:$0.id,text:$0.text,provenance:.userConfirmed)}
        return review
    }
    func validated(for record:WorkplacePersonalDispoStoredAnalysis,document:WorkplaceScreenplayDocument)throws->Self {
        _ = try record.analysis.validated(for:document)
        guard sourceDocumentID==document.id,sourceSHA256==document.sha256 else{throw WorkplacePersonalDispoError.invalidSource}
        try validateStructure(for:record);return self
    }
    /// Archive-shape check only. Commit/projection must additionally validate
    /// against the actual original document via validated(for:document:).
    func validateStructure(for record:WorkplacePersonalDispoStoredAnalysis)throws {
        try record.analysis.validateStructure()
        guard projectID==record.projectID,sourceDocumentID==record.analysis.documentID,sourceSHA256==record.analysis.sourceSHA256,sourceRevision>=0,sourceRevision==record.sourceRevision,
              analysisFingerprint == (try record.analysis.fingerprint()),let day=record.analysis.days.first(where:{$0.id==dayID}),
              let confirmedAt,confirmedAt.timeIntervalSince1970.isFinite,confirmedAt.timeIntervalSince1970>=0,
              (personID != nil) != (manualPersonName != nil) else{throw WorkplacePersonalDispoError.invalidSelection}
        let person=personID.flatMap{id in day.people.first{$0.id==id}}
        guard personID == nil || person != nil,manualPersonName.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true,
              dateISO.map(WorkplacePersonalDispoAnalysis.validDate) ?? true,timeZoneID.map({$0.utf8.count<=128 && TimeZone(identifier:$0) != nil}) ?? true,
              department.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true,role.map({WorkplacePersonalDispoAnalysis.validText($0,300)}) ?? true,unit.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true,
              times.count<=64,places.count<=64,contacts.count<=100,notes.count<=100 else{throw WorkplacePersonalDispoError.invalidSelection}
        if provenance == .userConfirmed {
            guard manualPersonName==nil,person != nil,dateISO==day.dateISO,timeZoneID==nil,department==person?.department,role==person?.role,
                  unit.map({selected in day.availableUnits.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,selected)}}) ?? true else{throw WorkplacePersonalDispoError.invalidSelection}
        }
        var ids=Set<UUID>(),sources=Set<String>()
        func row(_ id:UUID,_ source:String?,_ type:String)throws {
            guard ids.insert(id).inserted,source.map({WorkplacePersonalDispoAnalysis.validID($0) && sources.insert(type+"|"+$0).inserted}) ?? true else{throw WorkplacePersonalDispoError.invalidSelection}
        }
        for value in times {
            try row(value.id,value.sourceItemID,"time")
            guard value.kind != .unclear,WorkplacePersonalDispoAnalysis.validText(value.literal,300),WorkplaceLocalDispoParser.clockLiteral(value.literal) != nil else{throw WorkplacePersonalDispoError.invalidSelection}
            let source=value.sourceItemID.flatMap{id in day.times.first{$0.id==id}}
            guard value.sourceItemID == nil || source.map({relevant($0.audience)}) == true else{throw WorkplacePersonalDispoError.invalidSelection}
            if value.provenance == .userConfirmed {guard let source,source.kind==value.kind,source.literal==value.literal else{throw WorkplacePersonalDispoError.invalidSelection}}
        }
        for value in places {
            try row(value.id,value.sourceItemID,"place")
            guard WorkplacePersonalDispoAnalysis.validText(value.label,300),value.address.map({WorkplacePersonalDispoAnalysis.validText($0,1_000)}) ?? true else{throw WorkplacePersonalDispoError.invalidSelection}
            let source=value.sourceItemID.flatMap{id in day.locations.first{$0.id==id}}
            guard value.sourceItemID == nil || source.map({relevant($0.audience)}) == true else{throw WorkplacePersonalDispoError.invalidSelection}
            if value.provenance == .userConfirmed {guard let source,source.kind==value.kind,source.label==value.label,source.address==value.address else{throw WorkplacePersonalDispoError.invalidSelection}}
        }
        for value in contacts {
            try row(value.id,value.sourceItemID,"contact")
            guard WorkplacePersonalDispoAnalysis.validText(value.name,200),value.role.map({WorkplacePersonalDispoAnalysis.validText($0,300)}) ?? true,value.phone.map({WorkplacePersonalDispoAnalysis.validText($0,100)}) ?? true,value.email.map({WorkplacePersonalDispoAnalysis.validText($0,200)}) ?? true else{throw WorkplacePersonalDispoError.invalidSelection}
            let source=value.sourceItemID.flatMap{id in day.contacts.first{$0.id==id}}
            guard value.sourceItemID == nil || source.map({relevant($0.audience)}) == true else{throw WorkplacePersonalDispoError.invalidSelection}
            if value.provenance == .userConfirmed {guard let source,source.name==value.name,source.role==value.role,source.phone==value.phone,source.email==value.email else{throw WorkplacePersonalDispoError.invalidSelection}}
        }
        for value in notes {
            try row(value.id,value.sourceItemID,"note")
            guard WorkplacePersonalDispoAnalysis.validText(value.text,2_000) else{throw WorkplacePersonalDispoError.invalidSelection}
            let source=value.sourceItemID.flatMap{id in day.notes.first{$0.id==id}}
            guard value.sourceItemID == nil || source.map({relevant($0.audience)}) == true else{throw WorkplacePersonalDispoError.invalidSelection}
            if value.provenance == .userConfirmed {guard let source,source.text==value.text else{throw WorkplacePersonalDispoError.invalidSelection}}
        }
    }
}
#endif

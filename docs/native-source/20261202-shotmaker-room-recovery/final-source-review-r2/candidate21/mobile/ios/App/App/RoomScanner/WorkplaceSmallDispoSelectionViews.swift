#if ((CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))) || SMALL_DISPO_SELECTION_TESTS
import Foundation

/// Match source labels to the shared catalogue before applying an analysis
/// scope. An ambiguous job alias never becomes a department merely because it
/// happens to intersect the requested scope. This changes UI choices only.
struct WorkplaceSmallDispoDepartmentChoice:Sendable {
    struct Department:Decodable,Sendable {
        let id:String
        let departmentID:String
        let nameKey:String
        let aliases:[String]
    }
    private struct Catalog:Decodable {let version:Int;let departments:[Department]}
    private struct Locales:Decodable {let supportedLocales:[String]}
    private enum Failure:Error {case invalidCatalog}
    private enum Resolution {case unknown,ambiguous,known(String)}
    private let parents:[String:String]
    private let names:[String:Set<String>]
    private let aliases:[String:Set<String>]
    static let bundled:Self = {
        guard let root=Bundle.main.resourceURL?.appendingPathComponent("public/native-room-scanner"),
              let value=try? Self(resources:root) else{return Self()}
        return value
    }()
    private init(){parents=[:];names=[:];aliases=[:]}
    init(resources:URL)throws {
        let catalog=try JSONDecoder().decode(Catalog.self,from:Data(contentsOf:resources.appendingPathComponent("workplace-preview-catalog.json")))
        let locales=try JSONDecoder().decode(Locales.self,from:Data(contentsOf:resources.appendingPathComponent("locales.json")))
        guard !locales.supportedLocales.isEmpty,locales.supportedLocales.count<=40,
              Set(locales.supportedLocales).count == locales.supportedLocales.count else{throw Failure.invalidCatalog}
        var labels:[[String:String]]=[]
        for locale in locales.supportedLocales {
            guard locale.range(of:"^[A-Za-z]{2}(?:-[A-Za-z]{2})?$",options:.regularExpression) != nil else{throw Failure.invalidCatalog}
            labels.append(try JSONDecoder().decode([String:String].self,from:Data(contentsOf:resources.appendingPathComponent(locale+".json"))))
        }
        try self.init(version:catalog.version,departments:catalog.departments,localizedLabels:labels)
    }
    init(version:Int=1,departments:[Department],localizedLabels:[[String:String]])throws {
        guard version == 1,!departments.isEmpty,departments.count<=80,
              Set(departments.map(\.id)).count == departments.count,!localizedLabels.isEmpty else{throw Failure.invalidCatalog}
        let records=Dictionary(uniqueKeysWithValues:departments.map{($0.id,$0)})
        var parentValues:[String:String]=[:],nameValues:[String:Set<String>]=[:],aliasValues:[String:Set<String>]=[:]
        for department in departments {
            guard !department.id.isEmpty,!department.nameKey.isEmpty,
                  let parent=records[department.departmentID],parent.id == parent.departmentID else{throw Failure.invalidCatalog}
            parentValues[department.id]=department.departmentID
            nameValues[Self.normalize(department.id),default:[]].insert(department.id)
            for catalog in localizedLabels {
                guard let label=catalog[department.nameKey],!Self.normalize(label).isEmpty else{throw Failure.invalidCatalog}
                nameValues[Self.normalize(label),default:[]].insert(department.id)
            }
            for alias in department.aliases where !Self.normalize(alias).isEmpty {
                aliasValues[Self.normalize(alias),default:[]].insert(department.id)
            }
        }
        parents=parentValues;names=nameValues;aliases=aliasValues
    }
    func canonicalIDs(for label:String)->Set<String>? {
        switch resolve(label) {
        case .known(let id):return [id]
        case .ambiguous:return nil
        case .unknown:
            // A declared compound alias wins above. Otherwise every explicit
            // component must resolve independently; unknown parts fail closed.
            let parts=label.components(separatedBy:CharacterSet(charactersIn:"/&+;,|"))
            guard parts.count>1,parts.allSatisfy({!Self.normalize($0).isEmpty}) else{return nil}
            var result=Set<String>()
            for part in parts {
                guard case .known(let id)=resolve(part) else{return nil}
                result.insert(id)
            }
            return result.isEmpty ? nil:result
        }
    }
    func labels(_ source:[String],scopeIDs:[String]?)->[String] {
        let all=Array(Set(source)).sorted()
        guard let scopeIDs else{return all} // Preserve legacy unscoped choices.
        guard !scopeIDs.isEmpty,Set(scopeIDs).count == scopeIDs.count,
              scopeIDs.allSatisfy({parents[$0] != nil}) else{return []}
        let selected=Set(scopeIDs)
        // Parent scopes include their explicit catalogue views. A selected
        // view does not expand back into its whole parent department.
        let permitted=selected.union(parents.compactMap{selected.contains($0.value) ? $0.key:nil})
        return all.filter{label in
            guard let ids=canonicalIDs(for:label) else{return false}
            return ids.isSubset(of:permitted)
        }
    }
    static func initialSelection(saved:String?,allowed:[String],scoped:Bool)->String {
        if let saved,allowed.contains(saved){return saved}
        return scoped && allowed.count == 1 ? allowed[0]:""
    }
    static func canConfirm(_ selection:String,allowed:[String])->Bool {selection.isEmpty || allowed.contains(selection)}
    private func resolve(_ label:String)->Resolution {
        let normalized=Self.normalize(label)
        // A canonical ID/localized department name is stronger than an
        // occupation alias; no matching uses substring or scope intersection.
        guard let candidates=names[normalized] ?? aliases[normalized],!candidates.isEmpty else{return .unknown}
        let specific=candidates.filter{id in !candidates.contains{other in other != id && parents[other] == id}}
        guard specific.count == 1,let id=specific.first else{return .ambiguous}
        return .known(id)
    }
    private static func normalize(_ value:String)->String {
        value.folding(options:[.caseInsensitive,.diacriticInsensitive,.widthInsensitive],locale:Locale(identifier:"en_US_POSIX"))
            .split(whereSeparator:{$0.isWhitespace}).joined(separator:" ")
    }
}

enum WorkplaceSmallDispoUnitChoice {
    static func requiresUnit(_ day:WorkplacePersonalDispoDay)->Bool {
        guard !day.availableUnits.isEmpty else{return false}
        return day.times.contains{$0.audience.units?.isEmpty == false}
            || day.locations.contains{$0.audience.units?.isEmpty == false}
    }
    static func canConfirm(_ unit:String,for day:WorkplacePersonalDispoDay)->Bool {
        if unit.isEmpty{return !requiresUnit(day)}
        return day.availableUnits.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}
    }
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI

/// The opening snapshot deliberately does not follow controller reloads. The
/// archive revision belongs to the form the user actually reviewed.
@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLocalDispoContext {
    let record:WorkplacePersonalDispoStoredAnalysis
    let document:WorkplaceScreenplayDocument
    let revision:Int
    let review:WorkplacePersonalDispoLocalReview
    let preferredDepartmentIDs:[String]?
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallDispoSelectionSheet:View {
    @ObservedObject var model:WorkplaceSmallDispoController
    let draftID:UUID
    let analysisFingerprint:String?
    @ObservedObject var strings:ScannerStrings
    let onSaved:()->Void
    @State private var context:WorkplaceSmallLocalDispoContext?
    private let legacy:Bool
    @Environment(\.dismiss) private var dismiss
    init(model:WorkplaceSmallDispoController,draftID:UUID,strings:ScannerStrings,analysisFingerprint:String?=nil,onSaved:@escaping ()->Void={}){
        self.model=model;self.draftID=draftID;self.strings=strings;self.analysisFingerprint=analysisFingerprint;self.onSaved=onSaved
        let record=model.record(draftID,analysisFingerprint:analysisFingerprint)
        legacy=record != nil && record?.origin == nil
        var opening:WorkplaceSmallLocalDispoContext?
        if let record,record.origin == .localRulesV1,let draft=model.drafts.first(where:{$0.id == draftID}),
           let revision=model.saved?.revision,draft.revision == record.sourceRevision {
            let selected=model.saved?.selection.flatMap{selection -> String? in
                guard selection.sourceDocumentID == draftID,selection.analysisFingerprint == (try? record.analysis.fingerprint()) else{return nil}
                return selection.dayID
            }
            if let day=record.analysis.days.first(where:{$0.id == selected}) ?? record.analysis.days.first {
                var review=model.saved?.localReview(for:record,dayID:day.id) ?? (try? WorkplacePersonalDispoLocalReview.seed(for:record,document:draft.document,dayID:day.id))
                review?.confirmedAt=nil
                if let review{opening = .init(record:record,document:draft.document,revision:revision,review:review,preferredDepartmentIDs:model.saved?.analysisPreference?.scope?.departmentIDs)}
            }
        }
        _context=State(initialValue:opening)
    }
    var body:some View {
        Group {
            if let context {WorkplaceSmallLocalDispoReviewEditor(model:model,context:context,strings:strings,onSaved:onSaved)}
            else if legacy {WorkplaceSmallLegacyDispoSelectionSheet(model:model,draftID:draftID,strings:strings,analysisFingerprint:analysisFingerprint,onSaved:onSaved)}
            else {NavigationStack{Text(strings.text("wpSmallChooseAgain")).padding(20).navigationTitle(strings.text("wpDispoLocalReviewTitle")).toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("done")){dismiss()}.frame(minHeight:44)}}}.tint(WorkplaceTheme.accent)}
        }
    }
    static func dateISO(_ date:Date)->String{WorkplaceSmallLegacyDispoSelectionSheet.dateISO(date)}
}

@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLocalDispoReviewEditor:View {
    @ObservedObject var model:WorkplaceSmallDispoController
    let context:WorkplaceSmallLocalDispoContext
    @ObservedObject var strings:ScannerStrings
    let onSaved:()->Void
    @State private var review:WorkplacePersonalDispoLocalReview
    @State private var baseline:WorkplacePersonalDispoLocalReview
    @State private var manualEntry:Bool
    @State private var chooser:Chooser?
    @State private var pendingChoice:Choice?
    @State private var discarding=false
    @State private var changingSelection=false
    @State private var saving=false
    @State private var saveFailed=false
    @State private var editingDetails=false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize
    private enum Chooser:Identifiable {
        case people,days,units,date,zone,timeKind(UUID),placeKind(UUID)
        var id:String{switch self{case .people:return "people";case .days:return "days";case .units:return "units";case .date:return "date";case .zone:return "zone";case .timeKind(let id):return "time-"+id.uuidString;case .placeKind(let id):return "place-"+id.uuidString}}
    }
    private enum Choice {case person(String),manual,day(String),unit(String?)}
    init(model:WorkplaceSmallDispoController,context:WorkplaceSmallLocalDispoContext,strings:ScannerStrings,onSaved:@escaping ()->Void){
        self.model=model;self.context=context;self.strings=strings;self.onSaved=onSaved
        _review=State(initialValue:context.review);_baseline=State(initialValue:context.review)
        _manualEntry=State(initialValue:context.review.manualPersonName != nil)
    }
    private var day:WorkplacePersonalDispoDay?{context.record.analysis.days.first{$0.id == review.dayID}}
    private var person:WorkplacePersonalDispoPerson?{day?.people.first{$0.id == review.personID}}
    private var dirty:Bool{review != baseline}
    private var hasChosenIdentity:Bool {person != nil || manualEntry}
    private var validationMessage:String? {
        if !hasChosenIdentity || (manualEntry && !(review.manualPersonName.map{WorkplacePersonalDispoAnalysis.validText($0,200)} ?? false)) {return "wpDispoLocalChoosePerson"}
        if !(review.dateISO.map(WorkplacePersonalDispoAnalysis.validDate) ?? false) {return "wpDispoLocalChooseDate"}
        if !(review.timeZoneID.map{TimeZone(identifier:$0) != nil} ?? false) {return "wpDispoLocalChooseZone"}
        return valid ? nil:"wpDispoLocalInvalid"
    }
    private var columns:[GridItem]{Array(repeating:GridItem(.flexible(),spacing:10),count:typeSize.isAccessibilitySize ? 1:2)}
    private var people:[WorkplacePersonalDispoPerson]{
        let values=day?.people ?? []
        guard let scope=context.preferredDepartmentIDs else{return values}
        return values.filter{person in guard let department=person.department else{return false};return !WorkplaceSmallDispoDepartmentChoice.bundled.labels([department],scopeIDs:scope).isEmpty}
    }
    private var valid:Bool {
        let chosenPerson=review.personID.flatMap{id in day?.people.first{$0.id == id}} != nil
        let manual=review.manualPersonName.map{WorkplacePersonalDispoAnalysis.validText($0,200)} ?? false
        guard chosenPerson != manual,let date=review.dateISO,WorkplacePersonalDispoAnalysis.validDate(date),
              let zone=review.timeZoneID,TimeZone(identifier:zone) != nil,let day,
              WorkplaceSmallDispoUnitChoice.canConfirm(review.unit ?? "",for:day) else{return false}
        return review.times.allSatisfy{WorkplacePersonalDispoAnalysis.validText($0.literal,300) && WorkplaceLocalDispoParser.clockLiteral($0.literal) != nil}
            && review.places.allSatisfy{WorkplacePersonalDispoAnalysis.validText($0.label,300) && ($0.address.map{WorkplacePersonalDispoAnalysis.validText($0,1000)} ?? true)}
            && review.contacts.allSatisfy{WorkplacePersonalDispoAnalysis.validText($0.name,200) && ($0.role.map{WorkplacePersonalDispoAnalysis.validText($0,300)} ?? true) && ($0.phone.map{WorkplacePersonalDispoAnalysis.validText($0,100)} ?? true) && ($0.email.map{WorkplacePersonalDispoAnalysis.validText($0,200)} ?? true)}
            && review.notes.allSatisfy{WorkplacePersonalDispoAnalysis.validText($0.text,2000)}
            && (review.department.map{WorkplacePersonalDispoAnalysis.validText($0,200)} ?? true)
            && (review.role.map{WorkplacePersonalDispoAnalysis.validText($0,300)} ?? true)
    }
    var body:some View {NavigationStack {
        ScrollView {
            VStack(alignment:.leading,spacing:18){
                Text(strings.text("wpDispoLocalReviewHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                identitySection
                if hasChosenIdentity {
                    Button {editingDetails.toggle()} label:{
                        Label(strings.text(editingDetails ? "done":"wpDocsMetadata"),systemImage:editingDetails ? "checkmark":"pencil")
                            .frame(maxWidth:.infinity,minHeight:44,alignment:.leading)
                    }.buttonStyle(.plain).foregroundColor(WorkplaceTheme.accent)
                        .accessibilityIdentifier("wp.local.review.edit-details")
                    if editingDetails {
                        timesSection
                        placesSection
                        contactsSection
                        notesSection
                    } else { compactSummary }
                }
                if saveFailed {Text(strings.text("wpDispoLocalSaveFailed")).font(.footnote).foregroundColor(.red).accessibilityIdentifier("wp.local.review.save-failed")}
                if let key=model.noticeKey {Text(strings.text(key)).font(.footnote).foregroundColor(.red)}
            }.padding(16).frame(maxWidth:760,alignment:.leading).frame(maxWidth:.infinity)
        }.scrollDismissesKeyboard(.interactively).disabled(saving || model.busy)
            .workplaceScreenBackground().foregroundColor(WorkplaceTheme.ink)
            .navigationTitle(strings.text("wpDispoLocalReviewTitle")).navigationBarTitleDisplayMode(.inline)
            .toolbar{ToolbarItem(placement:.cancellationAction){WorkplaceModalDismissButton(strings:strings){if dirty{discarding=true}else{dismiss()}}.disabled(saving || model.busy)}}
            .safeAreaInset(edge:.bottom){VStack(spacing:6){
                if let validationMessage{Text(strings.text(validationMessage)).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                Button{Task{await confirm()}}label:{HStack{Spacer();if saving{ProgressView()};Text(strings.text("wpSmallUseToday")).fontWeight(.semibold);Spacer()}.frame(minHeight:48)}.buttonStyle(.borderedProminent).tint(WorkplaceTheme.accent).foregroundStyle(valid && !saving && !model.busy ? Color.black:WorkplaceTheme.secondary).disabled(!valid || saving || model.busy).accessibilityIdentifier("wp.local.review.confirm")
            }.padding(16).workplacePanelBackground()}
            .sheet(item:$chooser,onDismiss:{if pendingChoice != nil{if dirty{changingSelection=true}else{applyPendingChoice()}}}){item in chooserView(item).workplaceWorkspaceProtected(strings:strings)}
            .confirmationDialog(strings.text("discardTitle"),isPresented:$discarding,titleVisibility:.visible){Button(strings.text("discard"),role:.destructive){dismiss()};Button(strings.text("keepEditing"),role:.cancel){}}
            .confirmationDialog(strings.text("wpDispoLocalChangeSelectionTitle"),isPresented:$changingSelection,titleVisibility:.visible){Button(strings.text("wpDispoLocalChangeSelection"),role:.destructive){applyPendingChoice()};Button(strings.text("keepEditing"),role:.cancel){pendingChoice=nil}}message:{Text(strings.text("wpDispoLocalChangeSelectionBody"))}
    }.tint(WorkplaceTheme.accent).interactiveDismissDisabled(dirty || saving || model.busy)}
    private var identitySection:some View {VStack(alignment:.leading,spacing:10){
        title("wpSmallMe",symbol:"person.crop.circle")
        if context.record.analysis.days.count>1{choiceField("wpSmallDispoDay",value:day.map(dayLabel) ?? "",action:{chooser = .days})}
        choiceField("wpDispoLocalChoosePerson",value:person?.name ?? review.manualPersonName ?? "",showCaption:false,action:{chooser = .people}).accessibilityIdentifier("wp.local.review.person")
        if manualEntry{field("wpTemplateFieldPerson",text:scalar(\.manualPersonName)).accessibilityIdentifier("wp.local.review.manual-name")}
        if hasChosenIdentity {
            if !editingDetails {
                let role=[review.department,review.role].compactMap{$0}.filter{!$0.isEmpty}.joined(separator:" · ")
                if !role.isEmpty {Text(role).font(.subheadline).foregroundColor(WorkplaceTheme.secondary)}
            }
            LazyVGrid(columns:columns,spacing:10){
                choiceField("wpCallDate",value:review.dateISO ?? strings.text("wpDispoLocalChooseDate"),action:{chooser = .date}).accessibilityIdentifier("wp.local.review.date")
                if review.timeZoneID == nil {
                    VStack(alignment:.leading,spacing:4){
                        Text(strings.text("wpPersonalProjectZone")).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                        Button {
                            review.timeZoneID=TimeZone.current.identifier;review.scalarProvenance = .changedByUser;review.confirmedAt=nil;saveFailed=false
                        } label:{VStack(alignment:.leading,spacing:3){Text(strings.text("wpDispoLocalDeviceZone"));Text(TimeZone.current.identifier).font(.caption)}.frame(maxWidth:.infinity,minHeight:44,alignment:.leading)}
                            .buttonStyle(.bordered).accessibilityIdentifier("wp.local.review.device-zone")
                        Button(strings.text("wpDispoLocalChooseZone")){chooser = .zone}.font(.caption).frame(minHeight:44)
                    }
                } else {
                    choiceField("wpPersonalProjectZone",value:review.timeZoneID ?? "",action:{chooser = .zone}).accessibilityIdentifier("wp.local.review.zone")
                }
                if editingDetails {
                    field("wpTemplateFieldDepartment",text:scalar(\.department))
                    field("wpTemplateFieldJob",text:scalar(\.role))
                }
            }
            if let day,!day.availableUnits.isEmpty{choiceField("wpSmallUnit",value:review.unit ?? strings.text("wpSmallNotSelected"),action:{chooser = .units}).accessibilityIdentifier("wp.local.review.unit")}
            if let person{originalEvidence(person.evidence,manual:false)}
        }
    }}
    private var compactSummary:some View {VStack(alignment:.leading,spacing:14){
        if review.times.isEmpty {
            title("wpSmallTimes",symbol:"clock")
            Text(strings.text("wpSmallNoTimes")).font(.subheadline).foregroundColor(WorkplaceTheme.secondary)
        }
        if !review.times.isEmpty {
            title("wpSmallTimes",symbol:"clock")
            ForEach(review.times){row in VStack(alignment:.leading,spacing:5){
                if row.provenance == .changedByUser {Text(strings.text("wpDispoLocalManual")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                HStack(alignment:.firstTextBaseline){Text(strings.text(WorkplaceSmallDispoTimeKindLabels.key(row.kind)));Spacer(minLength:8);Text(row.literal).font(.headline)}
                originalEvidence(day?.times.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
            }.padding(12).workplaceCard()}
        }
        if review.places.isEmpty {
            title("wpSmallMyPlaces",symbol:"mappin.and.ellipse")
            Text(strings.text("planFilmNotSpecified")).font(.subheadline).foregroundColor(WorkplaceTheme.secondary)
        }
        if !review.places.isEmpty {
            title("wpSmallMyPlaces",symbol:"mappin.and.ellipse")
            ForEach(review.places){row in VStack(alignment:.leading,spacing:4){
                if row.provenance == .changedByUser {Text(strings.text("wpDispoLocalManual")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                Text(strings.text(placeKey(row.kind))).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                Text(row.label).font(.headline)
                if let address=row.address{Text(address).font(.subheadline)}
                originalEvidence(day?.locations.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
            }.frame(maxWidth:.infinity,alignment:.leading).padding(12).workplaceCard()}
        }
        if !review.contacts.isEmpty {
            DisclosureGroup(strings.text("wpSmallContacts")+" · \(review.contacts.count)") {
                ForEach(review.contacts){row in VStack(alignment:.leading,spacing:4){
                    if row.provenance == .changedByUser {Text(strings.text("wpDispoLocalManual")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                    Text(row.name).font(.headline)
                    if let role=row.role{Text(role)}
                    if let phone=row.phone{Text(phone).textSelection(.enabled)}
                    if let email=row.email{Text(email).textSelection(.enabled)}
                    originalEvidence(day?.contacts.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
                }.frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,6)}
            }
        }
        if !review.notes.isEmpty {
            DisclosureGroup(strings.text("wpSmallHints")+" · \(review.notes.count)") {
                ForEach(review.notes){row in VStack(alignment:.leading,spacing:4){
                    if row.provenance == .changedByUser {Text(strings.text("wpDispoLocalManual")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                    Text(row.text)
                    originalEvidence(day?.notes.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
                }.frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,6)}
            }
        }
    }}
    private var timesSection:some View {VStack(alignment:.leading,spacing:10){
        title("wpSmallTimes",symbol:"clock")
        ForEach(review.times){row in VStack(alignment:.leading,spacing:8){
            rowHeader(row.provenance){review.times.removeAll{$0.id == row.id}}
            LazyVGrid(columns:columns,spacing:10){
                choiceField("wpDispoLocalTimeType",value:strings.text(WorkplaceSmallDispoTimeKindLabels.key(row.kind)),action:{chooser = .timeKind(row.id)})
                field("wpDispoLocalTimeValue",text:rowText(\.times,id:row.id,field:\.literal,provenance:\.provenance)).accessibilityIdentifier("wp.local.review.time."+row.id.uuidString)
            }
            originalEvidence(day?.times.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
        }.padding(12).workplaceCard()}
        addButton("wpDispoLocalAddTime"){review.times.append(.init(kind:.personalWorkStart,literal:""))}.disabled(review.times.count>=64)
    }}
    private var placesSection:some View {VStack(alignment:.leading,spacing:10){
        title("wpSmallMyPlaces",symbol:"mappin.and.ellipse")
        ForEach(review.places){row in VStack(alignment:.leading,spacing:8){
            rowHeader(row.provenance){review.places.removeAll{$0.id == row.id}}
            LazyVGrid(columns:columns,spacing:10){
                choiceField("wpTemplateFieldLocation",value:strings.text(placeKey(row.kind)),action:{chooser = .placeKind(row.id)})
                field("wpTemplateFieldLocation",text:rowText(\.places,id:row.id,field:\.label,provenance:\.provenance))
            }
            field("wpTemplateFieldAddress",text:rowOptionalText(\.places,id:row.id,field:\.address,provenance:\.provenance))
            originalEvidence(day?.locations.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
        }.padding(12).workplaceCard()}
        addButton("wpDispoLocalAddPlace"){review.places.append(.init(kind:.motive,label:"",address:nil))}.disabled(review.places.count>=64)
    }}
    private var contactsSection:some View {VStack(alignment:.leading,spacing:10){
        title("wpSmallContacts",symbol:"person.crop.rectangle")
        ForEach(review.contacts){row in VStack(alignment:.leading,spacing:8){
            rowHeader(row.provenance){review.contacts.removeAll{$0.id == row.id}}
            LazyVGrid(columns:columns,spacing:10){
                field("wpTemplateFieldContact",text:rowText(\.contacts,id:row.id,field:\.name,provenance:\.provenance))
                field("wpTemplateFieldContactRole",text:rowOptionalText(\.contacts,id:row.id,field:\.role,provenance:\.provenance))
                field("wpTemplateFieldPhone",text:rowOptionalText(\.contacts,id:row.id,field:\.phone,provenance:\.provenance))
                field("wpTemplateFieldEmail",text:rowOptionalText(\.contacts,id:row.id,field:\.email,provenance:\.provenance))
            }
            originalEvidence(day?.contacts.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
        }.padding(12).workplaceCard()}
        addButton("wpDispoLocalAddContact"){review.contacts.append(.init(name:"",role:nil,phone:nil,email:nil))}.disabled(review.contacts.count>=100)
    }}
    private var notesSection:some View {VStack(alignment:.leading,spacing:10){
        title("wpSmallHints",symbol:"note.text")
        ForEach(review.notes){row in VStack(alignment:.leading,spacing:8){
            rowHeader(row.provenance){review.notes.removeAll{$0.id == row.id}}
            field("wpTemplateFieldNotes",text:rowText(\.notes,id:row.id,field:\.text,provenance:\.provenance),multiline:true)
            originalEvidence(day?.notes.first{$0.id == row.sourceItemID}?.evidence ?? [],manual:row.provenance == .changedByUser)
        }.padding(12).workplaceCard()}
        addButton("wpDispoLocalAddNote"){review.notes.append(.init(text:""))}.disabled(review.notes.count>=100)
    }}
    private func title(_ key:String,symbol:String)->some View{Label(strings.text(key),systemImage:symbol).font(.headline).padding(.top,3)}
    private func field(_ key:String,text:Binding<String>,multiline:Bool=false)->some View{VStack(alignment:.leading,spacing:4){Text(strings.text(key)).font(.caption).foregroundColor(WorkplaceTheme.secondary);TextField(strings.text(key),text:text,axis:multiline ? .vertical:.horizontal).lineLimit(multiline ? 2...5:1...1).textFieldStyle(.plain).padding(.horizontal,10).frame(minHeight:44).background(WorkplaceTheme.surface,in:RoundedRectangle(cornerRadius:10)).overlay(RoundedRectangle(cornerRadius:10).stroke(WorkplaceTheme.border))}}
    private func choiceField(_ key:String,value:String,showCaption:Bool=true,action:@escaping ()->Void)->some View{VStack(alignment:.leading,spacing:4){if showCaption{Text(strings.text(key)).font(.caption).foregroundColor(WorkplaceTheme.secondary)};Button(action:action){HStack(spacing:6){Text(value.isEmpty ? strings.text(key):value).multilineTextAlignment(.leading);Spacer(minLength:3);Image(systemName:"chevron.down").font(.caption)}.padding(.horizontal,10).frame(maxWidth:.infinity,minHeight:44,alignment:.leading).background(WorkplaceTheme.surface,in:RoundedRectangle(cornerRadius:10)).overlay(RoundedRectangle(cornerRadius:10).stroke(WorkplaceTheme.border))}.buttonStyle(.plain).foregroundColor(WorkplaceTheme.ink)}}
    private func rowHeader(_ provenance:WorkplacePersonalDispoLocalProvenance,remove:@escaping ()->Void)->some View{HStack{Text(strings.text(provenance == .changedByUser ? "wpDispoLocalManual":"wpDispoLocalFromSource")).font(.caption).foregroundColor(WorkplaceTheme.secondary);Spacer();Button(role:.destructive,action:remove){Image(systemName:"trash").frame(width:44,height:44)}.accessibilityLabel(strings.text("delete"))}}
    private func addButton(_ key:String,action:@escaping ()->Void)->some View{Button(action:action){Label(strings.text(key),systemImage:"plus").frame(maxWidth:.infinity,minHeight:44,alignment:.leading)}.buttonStyle(.plain).foregroundColor(WorkplaceTheme.accent)}
    @ViewBuilder private func originalEvidence(_ evidence:[WorkplacePersonalDispoEvidence],manual:Bool)->some View {
        if evidence.isEmpty{Text(strings.text("wpDispoLocalNoSource")).font(.caption2).foregroundColor(WorkplaceTheme.secondary)}
        else{DisclosureGroup(strings.text("wpDispoLocalOriginalValue")){ForEach(Array(evidence.enumerated()),id:\.offset){_,ref in VStack(alignment:.leading,spacing:4){Text(strings.text("wpSmallSourcePage",["page":String(ref.page)])).font(.caption.weight(.semibold));Text(ref.quote).font(.caption).textSelection(.enabled)}.frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,4)}}.font(.caption).foregroundColor(WorkplaceTheme.secondary)}
    }
    private func scalar(_ field:WritableKeyPath<WorkplacePersonalDispoLocalReview,String?>)->Binding<String>{Binding(get:{review[keyPath:field] ?? ""},set:{value in review[keyPath:field]=optional(value);review.scalarProvenance = .changedByUser;review.confirmedAt=nil;detachIrrelevantSources();saveFailed=false})}
    /// A changed department must not leave a source binding that now belongs
    /// to another audience. Kept values become explicitly manual review rows.
    private func detachIrrelevantSources(){
        guard let day else{return}
        func relevant(_ audience:WorkplacePersonalDispoAudience)->Bool{
            if let units=audience.units,!units.isEmpty,!(review.unit.map{selected in units.contains{WorkplacePersonalDispoAnalysis.sameUnit($0,selected)}} ?? false){return false}
            switch audience.kind{case .general:return true;case .people:return review.personID.map{audience.personIDs.contains($0)} ?? false;case .departments:return review.department.map{audience.departments.contains($0)} ?? false;case .units:return review.unit != nil;case .unclear:return false}
        }
        for index in review.times.indices{if let id=review.times[index].sourceItemID,let source=day.times.first(where:{$0.id == id}),!relevant(source.audience){review.times[index].sourceItemID=nil;review.times[index].provenance = .changedByUser}}
        for index in review.places.indices{if let id=review.places[index].sourceItemID,let source=day.locations.first(where:{$0.id == id}),!relevant(source.audience){review.places[index].sourceItemID=nil;review.places[index].provenance = .changedByUser}}
        for index in review.contacts.indices{if let id=review.contacts[index].sourceItemID,let source=day.contacts.first(where:{$0.id == id}),!relevant(source.audience){review.contacts[index].sourceItemID=nil;review.contacts[index].provenance = .changedByUser}}
        for index in review.notes.indices{if let id=review.notes[index].sourceItemID,let source=day.notes.first(where:{$0.id == id}),!relevant(source.audience){review.notes[index].sourceItemID=nil;review.notes[index].provenance = .changedByUser}}
    }
    private func rowText<Row:Identifiable>(_ array:WritableKeyPath<WorkplacePersonalDispoLocalReview,[Row]>,id:UUID,field:WritableKeyPath<Row,String>,provenance:WritableKeyPath<Row,WorkplacePersonalDispoLocalProvenance>)->Binding<String> where Row.ID == UUID {
        Binding(get:{review[keyPath:array].first{$0.id == id}?[keyPath:field] ?? ""},set:{value in guard let index=review[keyPath:array].firstIndex(where:{$0.id == id}) else{return};review[keyPath:array][index][keyPath:field]=value;review[keyPath:array][index][keyPath:provenance] = .changedByUser;review.confirmedAt=nil;saveFailed=false})
    }
    private func rowOptionalText<Row:Identifiable>(_ array:WritableKeyPath<WorkplacePersonalDispoLocalReview,[Row]>,id:UUID,field:WritableKeyPath<Row,String?>,provenance:WritableKeyPath<Row,WorkplacePersonalDispoLocalProvenance>)->Binding<String> where Row.ID == UUID {
        Binding(get:{review[keyPath:array].first{$0.id == id}?[keyPath:field] ?? ""},set:{value in guard let index=review[keyPath:array].firstIndex(where:{$0.id == id}) else{return};review[keyPath:array][index][keyPath:field]=optional(value);review[keyPath:array][index][keyPath:provenance] = .changedByUser;review.confirmedAt=nil;saveFailed=false})
    }
    private func optional(_ value:String)->String?{value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty ? nil:value}
    private func request(_ choice:Choice){
        // Reopening the current choice must never reseed an edited draft.
        let unchanged:Bool
        switch choice {
        case .person(let id):unchanged=review.personID == id && !manualEntry
        case .manual:unchanged=manualEntry && review.personID == nil
        case .day(let id):unchanged=review.dayID == id
        case .unit(let value):unchanged=review.unit == value
        }
        pendingChoice=unchanged ? nil:choice
        chooser=nil
    }
    private func applyPendingChoice(){
        guard let pendingChoice else{return};self.pendingChoice=nil
        var dayID=review.dayID,personID=review.personID,manualName=review.manualPersonName,unit=review.unit,manual=manualEntry
        switch pendingChoice {
        case .person(let id):personID=id;manualName=nil;manual=false
        case .manual:personID=nil;manualName=nil;manual=true
        case .day(let id):dayID=id;personID=nil;manualName=nil;unit=nil;manual=false
        case .unit(let value):unit=value
        }
        do{review=try .seed(for:context.record,document:context.document,dayID:dayID,personID:personID,manualPersonName:manualName,unit:unit);manualEntry=manual;saveFailed=false}catch{saveFailed=true}
    }
    @ViewBuilder private func chooserView(_ item:Chooser)->some View {
        switch item {
        case .people:WorkplaceSmallLocalPersonChoice(people:people,selectedID:review.personID,strings:strings){id in if let id{request(.person(id))}else{request(.manual)}}
        case .days:shortChoices(title:"wpSmallDispoDay",values:context.record.analysis.days.map{($0.id,dayLabel($0))},selected:review.dayID){request(.day($0))}
        case .units:shortChoices(title:"wpSmallUnit",values:[("",strings.text("wpSmallNotSelected"))]+(day?.availableUnits ?? []).map{($0,$0)},selected:review.unit ?? ""){request(.unit($0.isEmpty ? nil:$0))}
        case .date:WorkplaceSmallLocalDateChoice(dateISO:review.dateISO,strings:strings){value in review.dateISO=value;review.scalarProvenance = .changedByUser;review.confirmedAt=nil;chooser=nil}
        case .zone:WorkplaceSmallLocalZoneChoice(selected:review.timeZoneID,strings:strings){value in review.timeZoneID=value;review.scalarProvenance = .changedByUser;review.confirmedAt=nil;chooser=nil}
        case .timeKind(let id):shortChoices(title:"wpDispoLocalTimeType",values:WorkplacePersonalDispoTimeKind.allCases.filter{$0 != .unclear}.map{($0.rawValue,strings.text(WorkplaceSmallDispoTimeKindLabels.key($0)))},selected:review.times.first{$0.id == id}?.kind.rawValue ?? ""){raw in if let index=review.times.firstIndex(where:{$0.id == id}),let kind=WorkplacePersonalDispoTimeKind(rawValue:raw){review.times[index].kind=kind;review.times[index].provenance = .changedByUser};chooser=nil}
        case .placeKind(let id):shortChoices(title:"wpTemplateFieldLocation",values:WorkplacePersonalDispoLocationKind.allCases.map{($0.rawValue,strings.text(placeKey($0)))},selected:review.places.first{$0.id == id}?.kind.rawValue ?? ""){raw in if let index=review.places.firstIndex(where:{$0.id == id}),let kind=WorkplacePersonalDispoLocationKind(rawValue:raw){review.places[index].kind=kind;review.places[index].provenance = .changedByUser};chooser=nil}
        }
    }
    private func shortChoices(title:String,values:[(String,String)],selected:String,choose:@escaping (String)->Void)->some View{WorkplaceSmallLocalShortChoice(titleKey:title,values:values,selected:selected,strings:strings,choose:choose)}
    private func dayLabel(_ day:WorkplacePersonalDispoDay)->String{let values=[day.shootingDay,day.dateLiteral ?? day.dateISO].compactMap{$0};return values.isEmpty ? strings.text("wpSmallUndated"):values.joined(separator:" · ")}
    private func placeKey(_ kind:WorkplacePersonalDispoLocationKind)->String{switch kind{case .motive:return "wpPinShoot";case .base:return "wpPinBase";case .techbase:return "wpPinTechbase";case .parking:return "wpDispoMapParking";case .makeup:return "wpSmallTimeMakeup";case .costume:return "wpSmallTimeCostume";case .catering:return "wpDeptCatering";case .meetingPoint:return "wpCallMeeting";case .other:return "wpDocsKindOther"}}
    private func confirm()async {
        guard valid,!saving,!model.busy else{return};saving=true;saveFailed=false
        let accepted=await model.confirmLocalReview(review,expectedRevision:context.revision)
        saving=false
        if accepted{baseline=review;onSaved();dismiss()}else{saveFailed=true}
    }
}

@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLocalShortChoice:View {
    let titleKey:String;let values:[(String,String)];let selected:String
    @ObservedObject var strings:ScannerStrings
    let choose:(String)->Void
    @State private var query=""
    @State private var more=false
    @Environment(\.dismiss) private var dismiss
    private var filtered:[(String,String)]{let matches=values.filter{query.isEmpty || $0.1.localizedCaseInsensitiveContains(query)};return query.isEmpty && !more ? Array(matches.prefix(8)):matches}
    var body:some View{NavigationStack{List{ForEach(filtered,id:\.0){value in Button{choose(value.0)}label:{HStack{Text(value.1);Spacer();if selected == value.0{Image(systemName:"checkmark")}}.frame(minHeight:44)}.foregroundColor(WorkplaceTheme.ink)};if query.isEmpty,!more,values.count>8{Button(strings.text("wpSmallMoreSettings")){more=true}.frame(minHeight:44)}}.searchable(text:$query).scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text(titleKey)).navigationBarTitleDisplayMode(.inline).toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}.frame(minHeight:44)}}}.tint(WorkplaceTheme.accent)}
}
@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLocalPersonChoice:View {
    let people:[WorkplacePersonalDispoPerson];let selectedID:String?
    @ObservedObject var strings:ScannerStrings
    let choose:(String?)->Void
    @State private var query=""
    @Environment(\.dismiss) private var dismiss
    @State private var limit=20
    private var matching:[WorkplacePersonalDispoPerson]{people.filter{query.isEmpty || [$0.name,$0.department ?? "",$0.role ?? ""].joined(separator:" ").localizedCaseInsensitiveContains(query)}}
    private var filtered:[WorkplacePersonalDispoPerson]{Array(matching.prefix(limit))}
    var body:some View{NavigationStack{List{
        Section{Button{choose(nil)}label:{Label(strings.text("wpDispoLocalManualPerson"),systemImage:"pencil").frame(minHeight:44)}}footer:{Text(strings.text("wpDispoLocalNoPeople"))}
        ForEach(filtered){person in VStack(alignment:.leading,spacing:5){Button{choose(person.id)}label:{HStack{VStack(alignment:.leading,spacing:4){Text(person.name);Text([person.department,person.role].compactMap{$0}.joined(separator:" · ")).font(.caption).foregroundColor(WorkplaceTheme.secondary)};Spacer();if selectedID == person.id{Image(systemName:"checkmark")}}.frame(minHeight:44)}.foregroundColor(WorkplaceTheme.ink)
            if let source=person.evidence.first{Text(strings.text("wpSmallSourcePage",["page":String(source.page)])+" · "+source.quote).font(.caption2).foregroundColor(WorkplaceTheme.secondary).lineLimit(3)}
        }}
        if matching.count>limit{Button(strings.text("wpSmallMoreSettings")){limit += 20}.frame(minHeight:44)}
    }.searchable(text:$query,prompt:strings.text("wpSmallFindPerson")).onChange(of:query){_ in limit=20}.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("wpDispoLocalChoosePerson")).navigationBarTitleDisplayMode(.inline).toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}.frame(minHeight:44)}}}.tint(WorkplaceTheme.accent)}
}
@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLocalDateChoice:View {
    @ObservedObject var strings:ScannerStrings
    let choose:(String)->Void
    @State private var date:Date
    @Environment(\.dismiss) private var dismiss
    init(dateISO:String?,strings:ScannerStrings,choose:@escaping (String)->Void){self.strings=strings;self.choose=choose;let parser=DateFormatter();parser.locale=Locale(identifier:"en_US_POSIX");parser.calendar=Calendar(identifier:.gregorian);parser.timeZone = .current;parser.dateFormat="yyyy-MM-dd";_date=State(initialValue:dateISO.flatMap{parser.date(from:$0)} ?? Date())}
    var body:some View{NavigationStack{Form{DatePicker(strings.text("wpCallDate"),selection:$date,displayedComponents:.date).datePickerStyle(.graphical)}.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("wpDispoLocalChooseDate")).navigationBarTitleDisplayMode(.inline).toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}.frame(minHeight:44)};ToolbarItem(placement:.confirmationAction){Button(strings.text("done")){choose(WorkplaceSmallDispoSelectionSheet.dateISO(date))}.frame(minHeight:44)}}}.tint(WorkplaceTheme.accent)}
}
@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLocalZoneChoice:View {
    let selected:String?
    @ObservedObject var strings:ScannerStrings
    let choose:(String)->Void
    @State private var query=""
    @Environment(\.dismiss) private var dismiss
    private var zones:[String]{let defaults=[TimeZone.current.identifier,"Europe/Berlin","Europe/Vienna","Europe/Zurich","Europe/London","America/New_York","America/Los_Angeles","UTC"];let values=query.isEmpty ? defaults:TimeZone.knownTimeZoneIdentifiers.filter{$0.localizedCaseInsensitiveContains(query.replacingOccurrences(of:" ",with:"_"))};var seen=Set<String>();return Array(values.filter{seen.insert($0).inserted}.prefix(12))}
    var body:some View{NavigationStack{List{Section{Button{choose(TimeZone.current.identifier)}label:{VStack(alignment:.leading,spacing:4){Text(strings.text("wpDispoLocalDeviceZone"));Text(TimeZone.current.identifier).font(.caption).foregroundColor(WorkplaceTheme.secondary)}.frame(minHeight:44)}};ForEach(zones,id:\.self){zone in Button{choose(zone)}label:{HStack{Text(zone);Spacer();if selected == zone{Image(systemName:"checkmark")}}.frame(minHeight:44)}.foregroundColor(WorkplaceTheme.ink)}}.searchable(text:$query).scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("wpDispoLocalChooseZone")).navigationBarTitleDisplayMode(.inline).toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}.frame(minHeight:44)}}}.tint(WorkplaceTheme.accent)}
}

@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallLegacyDispoSelectionSheet:View {
    @ObservedObject var model:WorkplaceSmallDispoController
    let draftID:UUID
    let analysisFingerprint:String?
    @ObservedObject var strings:ScannerStrings
    let onSaved:()->Void
    @Environment(\.dismiss) private var dismiss
    @State private var dayID:String
    @State private var department:String
    @State private var unit:String
    @State private var date=Date()
    @State private var confirmDate=false
    @State private var zone:String
    @State private var places:[String:Bool]
    @State private var changedPlaces:Bool
    @State private var moreSettings=false
    init(model:WorkplaceSmallDispoController,draftID:UUID,strings:ScannerStrings,analysisFingerprint:String? = nil,onSaved:@escaping ()->Void={}){
        self.model=model;self.draftID=draftID;self.analysisFingerprint=analysisFingerprint;self.strings=strings;self.onSaved=onSaved
        let record=model.record(draftID,analysisFingerprint:analysisFingerprint)
        let selection:WorkplacePersonalDispoSelection?=model.saved?.selection.flatMap{value -> WorkplacePersonalDispoSelection? in
            guard let record,value.sourceDocumentID == draftID,value.projectID == model.project.id,
                  value.sourceSHA256 == record.analysis.sourceSHA256,
                  value.analysisFingerprint == (try? record.analysis.fingerprint()) else{return nil}
            return value
        }
        let day=record?.analysis.days.first{$0.id == selection?.dayID} ?? record?.analysis.days.first
        _dayID=State(initialValue:day?.id ?? "")
        let initialDepartments=Self.departmentLabels(for:day,scope:record?.analysis.analysisScope)
        _department=State(initialValue:WorkplaceSmallDispoDepartmentChoice.initialSelection(saved:selection?.department,allowed:initialDepartments,scoped:record?.analysis.analysisScope != nil))
        let initialUnit=selection?.unit.flatMap{selected -> String? in day?.availableUnits.first{WorkplacePersonalDispoAnalysis.sameUnit($0,selected)}} ?? (day?.availableUnits.count == 1 ? day?.availableUnits.first: nil) ?? ""
        _unit=State(initialValue:initialUnit)
        _zone=State(initialValue:selection?.timeZoneID ?? TimeZone.current.identifier)
        if let iso=selection?.confirmedDateISO {
            let formatter=DateFormatter();formatter.locale=Locale(identifier:"en_US_POSIX");formatter.timeZone = .current;formatter.dateFormat="yyyy-MM-dd"
            if let confirmed=formatter.date(from:iso){_date=State(initialValue:confirmed);_confirmDate=State(initialValue:true)}
        }
        let ids=selection?.personalPlaceIDs
        _places=State(initialValue:Dictionary(uniqueKeysWithValues:(day?.locations ?? []).map{($0.id,ids?.contains($0.id) ?? false)}));_changedPlaces=State(initialValue:ids != nil)
    }
    private var analysis:WorkplacePersonalDispoAnalysis? {model.record(draftID,analysisFingerprint:analysisFingerprint)?.analysis}
    private var day:WorkplacePersonalDispoDay? {analysis?.days.first{$0.id == dayID}}
    private static func departmentLabels(for day:WorkplacePersonalDispoDay?,scope:WorkplacePersonalDispoAnalysisScope?)->[String] {
        guard let day else{return []}
        let audiences=day.times.map(\.audience)+day.locations.map(\.audience)+day.notes.map(\.audience)+day.contacts.map(\.audience)
        let source=audiences.flatMap(\.departments)+day.people.compactMap(\.department)
        return WorkplaceSmallDispoDepartmentChoice.bundled.labels(source,scopeIDs:scope?.departmentIDs)
    }
    private var departments:[String] {Self.departmentLabels(for:day,scope:analysis?.analysisScope)}
    private var canConfirmDepartment:Bool {WorkplaceSmallDispoDepartmentChoice.canConfirm(department,allowed:departments)}
    private var units:[String] {day?.availableUnits ?? []}
    private var canConfirmUnit:Bool {day.map{WorkplaceSmallDispoUnitChoice.canConfirm(unit,for:$0)} ?? false}
    var body:some View {
        NavigationStack {
            Form {
                if let analysis {
                    Section{Label(strings.text("wpDispoLocalLegacy"),systemImage:"clock.arrow.circlepath");Text(strings.text("wpDispoLocalLegacyHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}
                    Section {Text(WorkplaceSmallDispoScopeLabels.summary(analysis.analysisScope,strings:strings)).font(.footnote).accessibilityIdentifier("wp.small.dispo.scope-summary")}footer:{if analysis.analysisScope != nil{Text(strings.text("wpSmallScopePartialHelp"))}}
                    if let issues=analysis.reviewIssues,!issues.isEmpty{Section{WorkplaceSmallDispoReviewRows(issues:issues,labels:analysis.reviewLabels,originalPeople:analysis.reviewOriginalPeople,strings:strings)}header:{Text(strings.text("wpSmallReviewCount",["count":String(issues.count)]))}footer:{Text(strings.text("wpSmallReviewIssuesHelp"))}}
                    Section {
                        if analysis.days.count>1{Picker(strings.text("wpSmallDispoDay"),selection:$dayID){ForEach(analysis.days){day in Text(dayLabel(day)).tag(day.id)}}}
                        else if let day{LabeledContent(strings.text("wpSmallDispoDay"),value:dayLabel(day))}
                        if day?.dateISO == nil {Toggle(strings.text("wpSmallConfirmDate"),isOn:$confirmDate);if confirmDate{DatePicker(strings.text("wpCallDate"),selection:$date,displayedComponents:.date)}}
                    }
                    if units.count>1 {
                        Section {
                            Picker(strings.text("wpSmallUnit"),selection:$unit){Text(strings.text("wpSmallNotSelected")).tag("");ForEach(units,id:\.self){Text($0).tag($0)}}
                                .frame(minHeight:44).accessibilityIdentifier("wp.small.dispo.required-unit")
                            if !canConfirmUnit {
                                Label(strings.text("wpSmallUnitRequired"),systemImage:"info.circle")
                                    .font(.footnote).foregroundColor(WorkplaceTheme.accent)
                                    .accessibilityIdentifier("wp.small.dispo.required-unit-help")
                            }
                        }
                    }
                    Section {
                        if analysis.analysisScope != nil,departments.count == 1 {
                            LabeledContent(strings.text("wpTemplateFieldDepartment"),value:departments[0])
                                .accessibilityIdentifier("wp.small.dispo.single-department")
                        }else if !departments.isEmpty{Picker(strings.text("wpTemplateFieldDepartment"),selection:$department){Text(strings.text("wpSmallNotSelected")).tag("");ForEach(departments,id:\.self){Text($0).tag($0)}}}
                        else{Text(strings.text("wpSmallGeneralOnly")).foregroundColor(WorkplaceTheme.secondary)}
                    }footer:{Text(strings.text("wpSmallPersonHelp"))}
                    if let day,!day.times.isEmpty,let record=model.record(draftID,analysisFingerprint:analysisFingerprint),let fingerprint=try? record.analysis.fingerprint(){
                        Section{NavigationLink{WorkplaceSmallDispoTimeReview(model:model,draftID:draftID,dayID:day.id,analysisFingerprint:fingerprint,strings:strings)}label:{Label(strings.text("wpDispoTimeCorrections"),systemImage:"clock").frame(minHeight:44)}.accessibilityIdentifier("wp.small.dispo.times.review")}
                    }
                    Section {
                        DisclosureGroup(strings.text("wpSmallMoreSettings"),isExpanded:$moreSettings){
                    if let day,!day.locations.isEmpty {
                            Text(strings.text("wpSmallMyPlaces")).font(.subheadline.weight(.semibold))
                            ForEach(day.locations){place in
                                Toggle(isOn:Binding(get:{changedPlaces ? (places[place.id] ?? automaticallyRelevant(place)):automaticallyRelevant(place)},set:{value in if !changedPlaces{places=Dictionary(uniqueKeysWithValues:day.locations.map{($0.id,automaticallyRelevant($0))})};places[place.id]=value;changedPlaces=true})){
                                    VStack(alignment:.leading,spacing:3){Text(place.label);if let address=place.address{Text(address).font(.caption).foregroundColor(WorkplaceTheme.secondary)}}
                                }.frame(minHeight:44)
                            }
                            Text(strings.text("wpSmallMyPlacesHelp")).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                    }
                        Picker(strings.text("wpPersonalProjectZone"),selection:$zone){ForEach(Array(Set([TimeZone.current.identifier,"Europe/Berlin","Europe/Vienna","Europe/Zurich","Europe/London","Europe/Prague","Europe/Budapest","Europe/Amsterdam","Europe/Stockholm","UTC"])).sorted(),id:\.self){Text($0).tag($0)}}
                        }
                    }
                    if let key=model.noticeKey {Section{Text(strings.text(key)).foregroundColor(.red)}}
                    Section {
                        Button{Task{await save()}}label:{HStack{Spacer();if model.busy{ProgressView()};Text(strings.text("wpSmallUseToday")).fontWeight(.semibold);Spacer()}.frame(minHeight:48)}.disabled(day == nil || !canConfirmUnit || !canConfirmDepartment || model.busy).accessibilityIdentifier("wp.small.dispo.confirm-person")
                    }footer:{Text(strings.text("wpSmallReviewHelp"))}
                } else {Text(strings.text("wpSmallChooseAgain"))}
            }.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("wpSmallForMe")).navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.cancellationAction){WorkplaceModalDismissButton(strings:strings){dismiss()}.disabled(model.busy)}}
                .onChange(of:dayID){_ in department=WorkplaceSmallDispoDepartmentChoice.initialSelection(saved:nil,allowed:departments,scoped:analysis?.analysisScope != nil);unit=units.count == 1 ? units[0]:"";places=[:];changedPlaces=false;confirmDate=false}
                .onChange(of:department){_ in changedPlaces=false}
                .onChange(of:unit){_ in changedPlaces=false}
        }.tint(WorkplaceTheme.accent).interactiveDismissDisabled(model.busy)
    }
    private func dayLabel(_ day:WorkplacePersonalDispoDay)->String{[day.shootingDay,day.dateLiteral ?? day.dateISO].compactMap{$0}.joined(separator:" · ").isEmpty ? strings.text("wpSmallUndated"): [day.shootingDay,day.dateLiteral ?? day.dateISO].compactMap{$0}.joined(separator:" · ")}
    private func save() async {
        guard canConfirmUnit,canConfirmDepartment else{return}
        let selected=changedPlaces ? (day?.locations.filter{places[$0.id] ?? automaticallyRelevant($0)}.map(\.id) ?? []):nil
        if await model.choose(draftID:draftID,dayID:dayID,personID:nil,dateISO:day?.dateISO == nil && confirmDate ? Self.dateISO(date):nil,zone:zone,personalPlaceIDs:selected,department:department.isEmpty ? nil:department,unit:unit.isEmpty ? nil:unit,analysisFingerprint:analysisFingerprint){onSaved();dismiss()}
    }
    private func automaticallyRelevant(_ place:WorkplacePersonalDispoLocation)->Bool {
        if let units=place.audience.units,!units.isEmpty,!units.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}){return false}
        switch place.audience.kind {case .general:return true;case .people:return false;case .departments:return !department.isEmpty && place.audience.departments.contains(department);case .units:return place.audience.units?.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}) == true;case .unclear:return false}
    }
    static func dateISO(_ date:Date)->String{let f=DateFormatter();f.locale=Locale(identifier:"en_US_POSIX");f.calendar=Calendar(identifier:.gregorian);f.timeZone = .current;f.dateFormat="yyyy-MM-dd";return f.string(from:date)}
}
/// Unconfirmed proposals are presented with their unchanged source quotes.
/// Opening this disclosure does not confirm, repair or clear a review issue.
@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallDispoReviewRows:View {
    let issues:[WorkplacePersonalDispoReviewIssue]
    let labels:[String:String]
    let originalPeople:[String:[String]]
    @ObservedObject var strings:ScannerStrings
    var body:some View {ForEach(issues){issue in
        DisclosureGroup {
            if let names=originalPeople[issue.id]{Text(strings.text("wpSmallReviewOriginal",["value":names.joined(separator:", ")])).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)}
            ForEach(Array(issue.evidence.enumerated()),id:\.offset){_,proof in VStack(alignment:.leading,spacing:4){Text(strings.text("wpSmallSourcePage",["page":String(proof.page)])).font(.caption.weight(.semibold));Text(proof.quote).font(.caption).textSelection(.enabled).frame(maxWidth:.infinity,alignment:.leading)}.foregroundColor(WorkplaceTheme.secondary).padding(.vertical,3)}
        }label:{VStack(alignment:.leading,spacing:5){
            Text(strings.text(fieldTitle(issue.kind))).font(.caption.weight(.semibold)).foregroundColor(WorkplaceTheme.accent)
            if let label=labels[issue.id]{Text(label).font(.subheadline.weight(.semibold)).foregroundColor(WorkplaceTheme.ink)}
            if issue.kind != .notePersonBinding{Text(strings.text("wpSmallReviewOriginal",["value":proposal(issue)])).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)}
            if let names=originalPeople[issue.id]{Text(strings.text("wpSmallReviewPeopleCount",["count":String(names.count)])).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)}
        }.padding(.vertical,4)}.accessibilityIdentifier("wp.small.review."+issue.id)
    }}
    private func fieldTitle(_ kind:WorkplacePersonalDispoReviewKind)->String {
        switch kind {
        case .timeClassification:return "wpSmallReviewTimeKind"
        case .personDepartment:return "wpSmallReviewDepartment"
        case .locationAddress:return "wpTemplateFieldAddress"
        case .timePersonBinding,.notePersonBinding:return "wpSmallReviewPeople"
        }
    }
    private func proposal(_ issue:WorkplacePersonalDispoReviewIssue)->String {
        if issue.kind == .timeClassification || issue.kind == .timePersonBinding{return strings.text("wpSmallTime"+issue.originalValue.prefix(1).uppercased()+issue.originalValue.dropFirst())}
        return issue.originalValue
    }
}

private enum WorkplaceSmallDispoTimeKindLabels {
    static func key(_ kind:WorkplacePersonalDispoTimeKind)->String {"wpSmallTime"+kind.rawValue.prefix(1).uppercased()+kind.rawValue.dropFirst()}
}
@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallDispoTimeReview:View {
    @ObservedObject var model:WorkplaceSmallDispoController
    let draftID:UUID;let dayID:String;let analysisFingerprint:String
    @ObservedObject var strings:ScannerStrings
    private var record:WorkplacePersonalDispoStoredAnalysis? {model.record(draftID,analysisFingerprint:analysisFingerprint)}
    var body:some View {
        List{
            if let record,let day=record.analysis.days.first(where:{$0.id == dayID}) {
                ForEach(day.times){time in
                    let correction=model.saved?.corrections(for:record,dayID:dayID).first{$0.timeID == time.id}
                    NavigationLink{WorkplaceSmallDispoTimeKindEditor(model:model,draftID:draftID,dayID:dayID,analysisFingerprint:analysisFingerprint,time:time,correction:correction,strings:strings)}label:{
                        VStack(alignment:.leading,spacing:4){
                            Text(time.literal).font(.headline.monospacedDigit())
                            Text(strings.text(WorkplaceSmallDispoTimeKindLabels.key(correction?.correctedKind ?? time.kind))).font(.subheadline)
                            if let units=time.audience.units,!units.isEmpty{Text(units.joined(separator:" · ")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                            if correction != nil{Label(strings.text("wpDispoTimeKindConfirmed"),systemImage:"checkmark.circle").font(.caption).foregroundColor(WorkplaceTheme.accent)}
                        }.padding(.vertical,4).frame(minHeight:44)
                    }.accessibilityIdentifier("wp.small.dispo.time."+time.id)
                }
            }else{Text(strings.text("wpSmallChooseAgain"))}
        }.scrollContentBackground(.hidden).workplaceScreenBackground().foregroundColor(WorkplaceTheme.ink)
            .navigationTitle(strings.text("wpDispoTimeCorrections")).navigationBarTitleDisplayMode(.inline)
    }
}
@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallDispoTimeKindEditor:View {
    @ObservedObject var model:WorkplaceSmallDispoController
    let draftID:UUID;let dayID:String;let analysisFingerprint:String
    let time:WorkplacePersonalDispoTime
    let correction:WorkplacePersonalDispoTimeKindCorrection?
    @ObservedObject var strings:ScannerStrings
    @State private var kind:WorkplacePersonalDispoTimeKind
    @Environment(\.dismiss) private var dismiss
    init(model:WorkplaceSmallDispoController,draftID:UUID,dayID:String,analysisFingerprint:String,time:WorkplacePersonalDispoTime,correction:WorkplacePersonalDispoTimeKindCorrection?,strings:ScannerStrings){
        self.model=model;self.draftID=draftID;self.dayID=dayID;self.analysisFingerprint=analysisFingerprint;self.time=time;self.correction=correction;self.strings=strings;_kind=State(initialValue:correction?.correctedKind ?? time.kind)
    }
    private var evidence:[WorkplacePersonalDispoEvidence] {var seen=Set<WorkplacePersonalDispoEvidence>();return (time.evidence+time.audience.evidence).filter{seen.insert($0).inserted}}
    var body:some View {
        Form{
            Section{
                Text(time.literal).font(.title2.monospacedDigit()).textSelection(.enabled)
                Text(strings.text("wpDispoTimeKindOriginal",["kind":strings.text(WorkplaceSmallDispoTimeKindLabels.key(time.kind))])).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                Picker(strings.text("wpDispoTimeKindChange"),selection:$kind){ForEach(WorkplacePersonalDispoTimeKindCorrection.allowedKinds(for:time),id:\.rawValue){value in Text(strings.text(WorkplaceSmallDispoTimeKindLabels.key(value))).tag(value)}}
                if let units=time.audience.units,!units.isEmpty{LabeledContent(strings.text("wpSmallUnit"),value:units.joined(separator:" · "))}
                if !time.audience.departments.isEmpty{LabeledContent(strings.text("wpTemplateFieldDepartment"),value:time.audience.departments.joined(separator:" · "))}
            }footer:{Text(strings.text("wpDispoTimeKindHelp"))}
            if !WorkplacePersonalDispoTimeKindCorrection.allowedKinds(for:time).contains(.departmentWorkStart) || !WorkplacePersonalDispoTimeKindCorrection.allowedKinds(for:time).contains(.personalWorkStart){Section{Text(strings.text("wpDispoTimeKindUnassignedHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}}
            Section{ForEach(Array(evidence.enumerated()),id:\.offset){_,proof in VStack(alignment:.leading,spacing:5){Text(strings.text("wpSmallSourcePage",["page":String(proof.page)])).font(.caption.weight(.semibold));Text(proof.quote).font(.caption).textSelection(.enabled).fixedSize(horizontal:false,vertical:true)}}}
            if correction != nil{Section{Button(strings.text("wpDispoTimeKindReset")){Task{await save(time.kind)}}.frame(minHeight:44).accessibilityIdentifier("wp.small.dispo.time.reset")}}
            if let key=model.noticeKey{Section{Text(strings.text(key)).foregroundColor(.red)}}
        }.disabled(model.busy).scrollContentBackground(.hidden).workplaceScreenBackground().foregroundColor(WorkplaceTheme.ink)
            .navigationTitle(strings.text("wpDispoTimeKindChange")).navigationBarTitleDisplayMode(.inline)
            .safeAreaInset(edge:.bottom){Button{Task{await save(kind)}}label:{HStack{Spacer();if model.busy{ProgressView()};Text(strings.text("wpDispoTimeKindApply")).fontWeight(.semibold);Spacer()}.frame(minHeight:48)}.buttonStyle(.borderedProminent).tint(WorkplaceTheme.accent).foregroundStyle(Color.black).disabled(model.busy || kind == (correction?.correctedKind ?? time.kind)).padding(16).workplacePanelBackground().accessibilityIdentifier("wp.small.dispo.time.apply")}
            .interactiveDismissDisabled(model.busy)
    }
    private func save(_ value:WorkplacePersonalDispoTimeKind)async{if await model.correctTimeKind(value,timeID:time.id,dayID:dayID,draftID:draftID,analysisFingerprint:analysisFingerprint){dismiss()}}
}

@available(iOS 16.0, *)
@MainActor private struct WorkplaceSmallPersonPicker:View {
    let people:[WorkplacePersonalDispoPerson]
    @ObservedObject var strings:ScannerStrings
    @Binding var selection:String
    @State private var query=""
    @Environment(\.dismiss) private var dismiss
    var body:some View {List{
        let duplicateNames=Set(Dictionary(grouping:people,by:{$0.name}).filter{$0.value.count>1}.keys)
        Button{selection="";dismiss()}label:{Label(strings.text("wpSmallGeneralOnly"),systemImage:selection.isEmpty ? "checkmark.circle":"circle").frame(minHeight:44)}
        ForEach(people.filter{query.isEmpty || [$0.name,$0.role ?? "",$0.department ?? ""].joined(separator:" ").localizedCaseInsensitiveContains(query)}){person in
            VStack(alignment:.leading,spacing:6){
                Button{selection=person.id;dismiss()}label:{HStack{VStack(alignment:.leading,spacing:4){Text(person.name).foregroundColor(WorkplaceTheme.ink);Text([person.role,person.department].compactMap{$0}.joined(separator:" · ")).font(.caption).foregroundColor(WorkplaceTheme.secondary)};Spacer();if selection == person.id{Image(systemName:"checkmark").foregroundColor(WorkplaceTheme.accent)}}.frame(minHeight:44)}
                if duplicateNames.contains(person.name),let first=person.evidence.first {
                    DisclosureGroup {
                        ForEach(Array(person.evidence.enumerated()),id:\.offset){_,proof in VStack(alignment:.leading,spacing:4){Text(strings.text("wpSmallSourcePage",["page":String(proof.page)])).font(.caption.weight(.semibold));Text(proof.quote).font(.caption).textSelection(.enabled)}.foregroundColor(WorkplaceTheme.secondary)}
                    }label:{VStack(alignment:.leading,spacing:3){Text(strings.text("wpSmallSourcePage",["page":String(first.page)])).font(.caption.weight(.semibold));Text(first.quote).font(.caption2).lineLimit(2)}.foregroundColor(WorkplaceTheme.secondary)}
                }
            }
        }
    }.searchable(text:$query,prompt:strings.text("wpSmallFindPerson")).scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("wpSmallMe"))}
}
#endif

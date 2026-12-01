#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

enum WorkplaceProductionTemplateKind: String, CaseIterable, Codable, Identifiable, Sendable {
    case callSheet, shootingSchedule, locationList, crewList, castList, costume, makeup, availability, equipment, transport, departmentList, riskAssessment
    var id:String { rawValue }
    var titleKey:String { "wpTemplateKind" + rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
    var documentType:WorkplaceAnalysisDocumentType {
        switch self {
        case .callSheet:return .callSheet
        case .shootingSchedule:return .shootingSchedule
        case .locationList:return .locationList
        case .crewList:return .crewList
        case .castList:return .castList
        case .availability:return .availability
        case .equipment:return .equipment
        case .transport:return .transport
        case .costume,.makeup,.departmentList,.riskAssessment:return .other
        }
    }
}
struct WorkplaceProductionTemplateField: Identifiable, Equatable, Sendable {
    let id:String
    var titleKey:String { "wpTemplateField" + id.prefix(1).uppercased() + id.dropFirst() }
    var isMultiline:Bool { ["notes","changeNotes","safetyNotes","description","access","continuity","scope","conditions","activity","hazard","affected","measures","effectivenessCheck"].contains(id) }
    var isReadOnly:Bool { id == "status" }
}
struct WorkplaceProductionTemplateSection: Identifiable, Equatable, Sendable {
    let id:String
    let fields:[WorkplaceProductionTemplateField]
    var titleKey:String { "wpTemplateSection" + id.prefix(1).uppercased() + id.dropFirst() }
}
struct WorkplaceProductionTemplateTableDefinition: Identifiable, Equatable, Sendable {
    let id:String
    let columns:[WorkplaceProductionTemplateField]
    let isOptional:Bool
    init(id:String,columns:[WorkplaceProductionTemplateField],isOptional:Bool = false) { self.id=id;self.columns=columns;self.isOptional=isOptional }
    var titleKey:String { "wpTemplateTable" + id.prefix(1).uppercased() + id.dropFirst() }
}
struct WorkplaceProductionTemplateDefinition: Equatable, Sendable {
    let kind:WorkplaceProductionTemplateKind
    let sections:[WorkplaceProductionTemplateSection]
    let tables:[WorkplaceProductionTemplateTableDefinition]
    init(kind:WorkplaceProductionTemplateKind) {
        self.kind = kind
        func fields(_ ids:[String])->[WorkplaceProductionTemplateField] { ids.map{.init(id:$0)} }
        func table(_ id:String,_ columns:[String],optional:Bool = false)->WorkplaceProductionTemplateTableDefinition { .init(id:id,columns:fields(columns),isOptional:optional) }
        var detailIDs = ["sourceVersion","changeNotes","notes"]
        var extraSections:[WorkplaceProductionTemplateSection] = []
        switch kind {
        case .callSheet:
            detailIDs = ["shootDate","shootDay","unit","generalCall","generalCallLocation","shootingStart","lunch","plannedWrap"] + detailIDs
            extraSections = [
                .init(id:"sources",fields:fields(["screenplayVersion","shootingScheduleVersion"])),
                .init(id:"conditions",fields:fields(["weatherForecast","sunrise","sunset","weatherCover"])),
                .init(id:"safety",fields:fields(["emergencyContact","emergencyPhone","hospital","medicalPoint","safetyNotes"])),
                .init(id:"nextDay",fields:fields(["nextDayPrelim"]))
            ]
            tables = [
                table("schedule",["phase","start","end","scene","storyTime","location","unit","notes"]),
                table("crew",["department","person","crewCall","personalWorkStart","location","phone","wrap","personalWorkEnd","notes"]),
                table("cast",["role","person","personalWorkStart","pickup","arrival","makeupCall","costumeCall","travel","onSet","soundReady","rehearsal","wrap","personalWorkEnd","notes"]),
                table("locations",["locationType","location","address","contact","phone","access","notes"]),
                table("needs",["department","item","quantity","unitOfMeasure","bookingStatus","notes"]),
                table("contacts",["contactRole","person","phone","location","notes"]),
                table("changeLog",["groupAffected","change","checkState","sourceVersion","notes"]),
                table("attachments",["type","version","shootDay","unit","documentStatus","source","notes"])
            ]
        case .shootingSchedule:
            tables = [table("scenes",["shootDay","shootDate","unit","rowType","scene","scenePart","sourceSecondaryID","episode","storyDay","storyTime","intExt","location","description","scriptPages","screenTime","plannedStart","castIDs","cast","extras","estimatedDuration","dayWorkWindow","dayScriptPages","dayScreenTime","weatherCover","notes"]),table("castLegend",["castID","role","person"],optional:true)]
        case .locationList:
            tables = [table("locations",["shootDay","scene","locationType","location","address","base","techbase","contact","phone","access","power","water","permission","notes"])]
        case .crewList:
            tables = [table("people",["department","job","person","phone","email","unit","notes"])]
        case .castList:
            tables = [table("roles",["role","person","phone","email","agency","bookingStatus","notes"]),table("extras",["role","description","quantity","unitOfMeasure","shootDay","unit","bookingStatus","notes"])]
        case .costume:
            tables = [table("looks",["scene","role","look","storyTime","continuity","quantity","unitOfMeasure","bookingStatus","notes"])]
        case .makeup:
            tables = [table("looks",["scene","role","look","storyTime","continuity","makeupCall","onSet","notes"])]
        case .availability:
            tables = [table("availability",["person","job","fromDate","toDate","availabilityStatus","source","notes"])]
        case .equipment:
            tables = [table("equipment",["department","item","quantity","unitOfMeasure","phase","location","fromDate","toDate","supplier","bookingStatus","notes"])]
        case .transport:
            tables = [table("transport",["shootDay","shootDate","unit","transportType","vehicle","description","passengers","driver","licence","fromLocation","toLocation","pickup","arrival","quantity","unitOfMeasure","bookingStatus","notes"])]
        case .departmentList:
            tables = [table("tasks",["scene","shootDay","location","phase","description","quantity","unitOfMeasure","person","fromDate","toDate","bookingStatus","notes"])]
        case .riskAssessment:
            detailIDs = ["scope","location","shootDate","assessor","reviewDate","riskMethod","conditions","coordinator","emergencyContact","emergencyPhone"] + detailIDs
            tables = [
                table("hazards",["activity","hazard","affected","initialRisk","measures","measureOwner","dueDate","implementationStatus","effectivenessCheck","checkedBy","checkedAt","residualRisk","approvalStatus","notes","source"]),
                table("checks",["check","checkResult","measures","measureOwner","implementationStatus","effectivenessCheck","checkedBy","checkedAt","notes","source"],optional:true),
                table("briefings",["topic","person","briefedAt","briefedBy","acknowledgement","notes"],optional:true)
            ]
        }
        let generalIDs = ["projectName","company","version","status"] + (kind == .departmentList ? ["department"] : [])
        sections = [.init(id:"general",fields:fields(generalIDs)),.init(id:"details",fields:fields(detailIDs))] + extraSections
    }
}
struct WorkplaceProductionTemplateRow: Codable, Equatable, Identifiable, Sendable {
    var id = UUID()
    var values:[String:String] = [:]
}
struct WorkplaceProductionTemplate: Codable, Equatable, Sendable {
    static let maximumRows = 500
    static let maximumValueCharacters = 4_000
    var kind:WorkplaceProductionTemplateKind
    var formValues:[String:String]
    var tables:[String:[WorkplaceProductionTemplateRow]]
    var sourceDraftID:UUID? = nil
    var sourceSHA256:String? = nil
    var genieOrigin:WorkplaceGenieWorkTemplateOrigin? = nil
    var definition:WorkplaceProductionTemplateDefinition { .init(kind:kind) }

    // A supplied source is an explicit caller selection, never an automatic
    // search through personal imports. Only reviewed needs are copied; no
    // booking, availability, address, call or quantity is inferred from prose.
    static func make(kind:WorkplaceProductionTemplateKind,projectName:String = "",company:String = "",sourceDraft:WorkplaceScreenplayDraft? = nil) throws -> Self {
        let definition = WorkplaceProductionTemplateDefinition(kind:kind)
        var values = Dictionary(uniqueKeysWithValues:definition.sections.flatMap(\.fields).map{($0.id,"")})
        values["projectName"] = projectName;values["company"] = company;values["status"] = "draft"
        var result = Self(kind:kind,formValues:values,tables:Dictionary(uniqueKeysWithValues:definition.tables.map{($0.id,[.init()])}))
        if let sourceDraft {
            _ = try sourceDraft.document.validated()
            let workspace = sourceDraft.workspace ?? .init()
            _ = try workspace.validated(analysis:sourceDraft.analysis)
            if let analysis = sourceDraft.analysis { _ = try analysis.validated(for:sourceDraft.document,allowReviewedEntries:true) }
            result.sourceDraftID = sourceDraft.id;result.sourceSHA256 = sourceDraft.document.sha256
            result.formValues["sourceVersion"] = sourceDraft.displayVersion
            try result.seed(sourceDraft,workspace:workspace)
        }
        return try result.validated()
    }
    func validated() throws -> Self {
        let definition = self.definition
        try genieOrigin?.validate(for:self)
        let fieldIDs = Set(definition.sections.flatMap(\.fields).map(\.id))
        let tableIDs = Set(definition.tables.map(\.id))
        let requiredTableIDs = Set(definition.tables.filter{!$0.isOptional}.map(\.id))
        guard Set(formValues.keys).isSubset(of:fieldIDs),formValues["status"] == "draft",
              formValues.values.allSatisfy(Self.bounded),Set(tables.keys).isSubset(of:tableIDs),requiredTableIDs.isSubset(of:Set(tables.keys)),
              tables.values.reduce(0,{$0 + $1.count}) <= Self.maximumRows,
              (sourceDraftID == nil) == (sourceSHA256 == nil),
              sourceSHA256.map({$0.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil}) ?? true else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        var rowIDs = Set<UUID>()
        for table in definition.tables {
            let columnIDs = Set(table.columns.map(\.id))
            for row in tables[table.id] ?? [] {
                guard rowIDs.insert(row.id).inserted,Set(row.values.keys).isSubset(of:columnIDs),row.values.values.allSatisfy(Self.bounded) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                if kind == .shootingSchedule,table.id == "scenes",let rowType = row.values["rowType"],!["","scene","lunch","move","break","note"].contains(rowType) { throw WorkplaceScreenplayModelError.invalidAnalysis }
            }
        }
        return self
    }
    @discardableResult mutating func appendRow(tableID:String) throws -> UUID {
        _ = try validated()
        guard let table = definition.tables.first(where:{$0.id == tableID}),tables[tableID] != nil || table.isOptional,tables.values.reduce(0,{$0 + $1.count}) < Self.maximumRows else { throw WorkplaceScreenplayModelError.tooLarge }
        let row = WorkplaceProductionTemplateRow();tables[tableID,default:[]].append(row);return row.id
    }
    mutating func removeRow(tableID:String,rowID:UUID) throws {
        _ = try validated()
        guard let index = tables[tableID]?.firstIndex(where:{$0.id == rowID}) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        tables[tableID]!.remove(at:index)
    }
    mutating func moveRow(tableID:String,rowID:UUID,to destination:Int) throws {
        _ = try validated()
        guard let rows = tables[tableID],rows.indices.contains(destination),let index = rows.firstIndex(where:{$0.id == rowID}) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        let row = tables[tableID]!.remove(at:index);tables[tableID]!.insert(row,at:destination)
    }
    private static func bounded(_ value:String)->Bool { value.count <= maximumValueCharacters && !value.contains("\0") }
    private mutating func seed(_ draft:WorkplaceScreenplayDraft,workspace:WorkplaceScreenplayWorkspace) throws {
        guard draft.effectiveDocumentType == .screenplay,let analysis = draft.analysis else { return }
        let scenes = Dictionary(uniqueKeysWithValues:analysis.scenes.map{($0.id,$0)})
        if kind == .shootingSchedule {
            var assigned = Set<String>(),rows:[WorkplaceProductionTemplateRow] = []
            for (dayIndex,day) in workspace.days.enumerated() {
                for id in day.sceneIDs {
                    guard let source = scenes[id] else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                    let edit = workspace.scene(source)
                    rows.append(.init(values:["shootDay":String(dayIndex+1),"scene":edit.number,"description":edit.heading]));assigned.insert(id)
                }
            }
            for scene in analysis.scenes where !assigned.contains(scene.id) {
                let edit = workspace.scene(scene);rows.append(.init(values:["scene":edit.number,"description":edit.heading]))
            }
            if !rows.isEmpty { tables["scenes"] = rows }
        } else if kind == .callSheet {
            // A one-day source can prefill scene references. A multi-day source
            // requires choosing a specific day in the separate Dispo workflow.
            let days = workspace.days.filter{!$0.sceneIDs.isEmpty}
            if days.count == 1,let day = days.first {
                formValues["shootDay"] = String((workspace.days.firstIndex(where:{$0.id == day.id}) ?? 0)+1)
                let previous = workspace.callSheets?.first(where:{$0.dayID == day.id})
                if let previous {
                    formValues["shootDate"] = previous.date ?? ""
                    formValues["generalCall"] = previous.callTime
                    formValues["shootingStart"] = previous.shootingStart
                    formValues["lunch"] = previous.lunch
                    formValues["plannedWrap"] = previous.wrap
                    formValues["notes"] = previous.notes
                    if !previous.meetingPoint.isEmpty { tables["locations"] = [.init(values:["location":previous.meetingPoint])] }
                    if !previous.contacts.isEmpty { tables["contacts"] = [.init(values:["notes":previous.contacts])] }
                }
                tables["schedule"] = day.sceneIDs.compactMap { id in
                    guard let scene = scenes[id] else { return nil }
                    let edit = workspace.scene(scene)
                    let notes = previous?.sceneNotes[id].flatMap({$0.isEmpty ? nil : $0}) ?? edit.heading
                    return .init(values:["scene":edit.number,"notes":notes])
                }
            }
        } else {
            let categories:Set<WorkplaceScreenplayCategory>
            let tableID:String,contentID:String
            switch kind {
            case .locationList:categories = [.locations];tableID = "locations";contentID = "location"
            case .castList:categories = [.cast];tableID = "roles";contentID = "role"
            case .costume:categories = [.costume];tableID = "looks";contentID = "look"
            case .makeup:categories = [.makeup];tableID = "looks";contentID = "look"
            case .equipment:categories = [.camera,.lighting,.sound,.props,.sfx,.vfx];tableID = "equipment";contentID = "item"
            case .transport:categories = [.transport];tableID = "transport";contentID = "description"
            default:return
            }
            let table = definition.tables.first(where:{$0.id == tableID})!
            let columns = Set(table.columns.map(\.id))
            var rows:[WorkplaceProductionTemplateRow] = []
            for scene in analysis.scenes {
                for entry in workspace.entries(for:scene) where entry.review == .accepted && categories.contains(entry.category) {
                    var values = [contentID:entry.text]
                    if columns.contains("scene") { values["scene"] = workspace.scene(scene).number }
                    if columns.contains("department"),let id = entry.departmentID { values["department"] = workspace.departments.first(where:{$0.id == id})?.title }
                    rows.append(.init(values:values))
                }
            }
            if !rows.isEmpty { tables[tableID] = rows }
            if kind == .castList {
                let extraRows = analysis.scenes.flatMap { scene in
                    workspace.entries(for:scene).filter{$0.review == .accepted && $0.category == .extras}.map { entry in
                        WorkplaceProductionTemplateRow(values:["description":entry.text])
                    }
                }
                if !extraRows.isEmpty { tables["extras"] = extraRows }
            }
        }
    }
}
#endif

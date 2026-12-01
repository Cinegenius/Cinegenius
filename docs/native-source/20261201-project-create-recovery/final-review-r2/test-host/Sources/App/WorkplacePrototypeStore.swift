#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Combine

struct WorkplacePrototypeDepartment: Codable, Identifiable, Equatable, Sendable {
    let id: String
    let departmentID: String
    let nameKey: String
    let symbol: String
    let aliases: [String]
}
struct WorkplacePrototypeCatalog: Decodable {
    let version: Int
    let departments: [WorkplacePrototypeDepartment]
}
struct WorkplacePrototypePin: Codable, Identifiable, Equatable, Sendable {
    enum Kind: String, Codable, CaseIterable, Sendable {
        case shoot, base, techbase, lift, generator, setTable
        var symbol: String {
            switch self {
            case .shoot: return "mappin.and.ellipse"
            case .base: return "house.fill"
            case .techbase: return "shippingbox.fill"
            case .lift: return "arrow.up.and.down.square.fill"
            case .generator: return "bolt.fill"
            case .setTable: return "table.furniture.fill"
            }
        }
        var titleKey: String {
            switch self {
            case .shoot: return "wpPinShoot"
            case .base: return "wpPinBase"
            case .techbase: return "wpPinTechbase"
            case .lift: return "wpPinLift"
            case .generator: return "wpPinGenerator"
            case .setTable: return "wpPinSetTable"
            }
        }
    }
    enum Status: String, Codable, CaseIterable, Sendable {
        case proposal, confirmed
        var titleKey: String { self == .proposal ? "wpProposal" : "wpConfirmed" }
    }
    let id: String
    let titleKey: String
    let kind: Kind
    let departmentID: String?
    let latitude: Double
    let longitude: Double
    var status: Status
    var note: String
}
struct WorkplacePrototypeNote: Codable, Identifiable, Equatable, Sendable {
    let id: UUID
    var title: String
    var text: String
    var updatedAt: Date
    var departmentID: String?
    var pinID: String?
    var isTask = false
    var completed = false
}
struct WorkplacePrototypeNeed: Codable, Identifiable, Equatable, Sendable {
    enum Kind: String, Codable, CaseIterable, Sendable {
        case crew, equipment, vehicle
        var titleKey: String { self == .crew ? "wpNeedCrew" : self == .equipment ? "wpNeedEquipment" : "wpNeedVehicle" }
        var symbol: String { self == .crew ? "person.2.fill" : self == .equipment ? "camera.fill" : "truck.box.fill" }
    }
    let id: UUID
    var kind: Kind
    var title: String
    var quantity: Int
    var requirements: String
    var date: Date
}
enum WorkplacePrototypeViewMode: String, Codable, CaseIterable, Sendable {
    case project, mine, all, custom
    var titleKey: String {
        switch self {
        case .project: return "wpViewProject"
        case .mine: return "wpViewMine"
        case .all: return "wpViewAll"
        case .custom: return "wpViewCustom"
        }
    }
}
struct WorkplacePrototypeWorkflow: Codable, Equatable, Sendable {
    enum Unit: String, Codable, Sendable { case main }
    enum Phase: String, Codable, Sendable { case preparation }
    enum QuantityUnit: String, Codable, Sendable { case piece }
    struct Version: Codable, Equatable, Sendable {
        let number: Int
        let quantity: Int
        let requiredAt: Date
    }
    enum Action: String, Codable, Sendable {
        case created, clarified, changed, supply, loading, trip
        var titleKey: String {
            switch self {
            case .created: return "wpFlowEventCreated"
            case .clarified: return "wpFlowEventClarified"
            case .changed: return "wpFlowEventChanged"
            case .supply: return "wpFlowSupply"
            case .loading: return "wpFlowLoading"
            case .trip: return "wpFlowTrip"
            }
        }
    }
    struct Event: Codable, Equatable, Identifiable, Sendable {
        let id: UUID
        let action: Action
        let version: Int
        let recordedAt: Date
    }
    let sourceNoteID: UUID
    let needID: UUID
    let departmentID: String
    let pinID: String
    let unit: Unit
    let phase: Phase
    let quantityUnit: QuantityUnit
    let originalTitle: String
    let originalText: String
    var versions: [Version] = []
    var events: [Event] = []
    var currentVersion: Version? { versions.last }
    var versionNumber: Int { currentVersion?.number ?? 0 }
    func confirmedVersion(for action: Action) -> Int? { events.last(where: { $0.action == action })?.version }
    func isConfirmed(_ action: Action) -> Bool { versionNumber > 0 && confirmedVersion(for: action) == versionNumber }
    var nextStepKey: String {
        guard currentVersion != nil else { return "wpFlowNextClarify" }
        if !isConfirmed(.supply) { return "wpFlowNextSupply" }
        if !isConfirmed(.loading) { return "wpFlowNextLoading" }
        if !isConfirmed(.trip) { return "wpFlowNextTrip" }
        return "wpFlowReady"
    }
    func valid(in state: WorkplacePrototypeState) -> Bool {
        guard !originalTitle.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,
              originalTitle.count <= 120, originalText.count <= 8000,
              departmentID == "licht", state.pins.contains(where: { $0.id == pinID }),
              let note = state.notes.first(where: { $0.id == sourceNoteID }),
              note.title == originalTitle, note.text == originalText,
              note.departmentID == departmentID, note.pinID == pinID, !note.isTask,
              versions.count <= 20, events.count <= 100,
              Set(events.map(\.id)).count == events.count,
              events.first?.action == .created, events.first?.version == 0 else { return false }
        for (offset, version) in versions.enumerated() {
            guard version.number == offset + 1, (1...1000).contains(version.quantity),
                  version.requiredAt.timeIntervalSince1970.isFinite else { return false }
        }
        var seen = Set<String>()
        for event in events {
            guard event.recordedAt.timeIntervalSince1970.isFinite,
                  (0...versionNumber).contains(event.version),
                  seen.insert("\(event.action.rawValue):\(event.version)").inserted else { return false }
            if event.action == .created { guard event.version == 0 else { return false } }
            else { guard event.version > 0 else { return false } }
            if event.action == .clarified { guard event.version == 1 else { return false } }
            if event.action == .changed { guard event.version > 1 else { return false } }
            if event.action == .loading { guard seen.contains("supply:\(event.version)") else { return false } }
            if event.action == .trip { guard seen.contains("loading:\(event.version)") else { return false } }
        }
        for version in versions {
            guard seen.contains("\(version.number == 1 ? "clarified" : "changed"):\(version.number)") else { return false }
        }
        if let current = currentVersion {
            guard let need = state.needs.first(where: { $0.id == needID }), need.kind == .equipment,
                  need.title == originalTitle, need.quantity == current.quantity,
                  need.date == current.requiredAt else { return false }
        } else if state.needs.contains(where: { $0.id == needID }) { return false }
        return true
    }
}
struct WorkplacePrototypeState: Codable, Equatable, Sendable {
    var version = 1
    var revision = 0
    var activeDepartments: Set<String> = ["produktion", "view.aufnahmeleitung", "kamera", "licht", "kostuem", "maske"]
    var personalDepartments: Set<String> = ["licht"]
    var customDepartments: Set<String> = ["kamera", "licht"]
    var mode: WorkplacePrototypeViewMode = .project
    var showMap = true
    var showNeeds = true
    var showFiles = true
    var completedTasks: Set<String> = []
    var notes: [WorkplacePrototypeNote] = []
    var needs: [WorkplacePrototypeNeed] = []
    var drawing = Data()
    // Optional so existing version-1 archives decode without this new field.
    var workflow: WorkplacePrototypeWorkflow?
    // Optional preserves version-1 archives; legacy drawing is retained separately.
    var board: WorkplacePrototypeBoardDocument?
    var pins: [WorkplacePrototypePin] = [
        .init(id:"sample-shoot",titleKey:"wpPinShoot",kind:.shoot,departmentID:nil,latitude:52.5186,longitude:13.3762,status:.confirmed,note:""),
        .init(id:"sample-base",titleKey:"wpPinBase",kind:.base,departmentID:nil,latitude:52.5171,longitude:13.3804,status:.confirmed,note:""),
        .init(id:"sample-techbase",titleKey:"wpPinTechbase",kind:.techbase,departmentID:nil,latitude:52.5193,longitude:13.3816,status:.confirmed,note:""),
        .init(id:"sample-lift",titleKey:"wpPinLift",kind:.lift,departmentID:"licht",latitude:52.5189,longitude:13.3772,status:.proposal,note:""),
        .init(id:"sample-generator",titleKey:"wpPinGenerator",kind:.generator,departmentID:"licht",latitude:52.5181,longitude:13.3793,status:.proposal,note:""),
        .init(id:"sample-set-table",titleKey:"wpPinSetTable",kind:.setTable,departmentID:"view.aufnahmeleitung",latitude:52.5182,longitude:13.3774,status:.confirmed,note:"")
    ]
    var valid: Bool {
        let selections = [activeDepartments, personalDepartments, customDepartments]
        // v2 prevents older v1-only builds from silently dropping unknown board data.
        return ((version == 1 && board == nil) || (version == 2 && board != nil)) && revision >= 0 && selections.allSatisfy { $0.count <= 40 && $0.allSatisfy { $0.range(of:"^[a-z0-9][a-z0-9.-]{0,63}$",options:.regularExpression) != nil } }
        && notes.count <= 100 && Set(notes.map(\.id)).count == notes.count
        && notes.allSatisfy { !$0.title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && $0.title.count <= 120 && $0.text.count <= 8000 }
        && needs.count <= 100 && Set(needs.map(\.id)).count == needs.count
        && needs.allSatisfy { !$0.title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && $0.title.count <= 200 && (1...1000).contains($0.quantity) && $0.requirements.count <= 1000 && $0.date.timeIntervalSince1970.isFinite }
        && pins.count <= 50 && Set(pins.map(\.id)).count == pins.count
        && pins.allSatisfy { (-90...90).contains($0.latitude) && (-180...180).contains($0.longitude) && $0.note.count <= 2000 }
        && drawing.count <= 512 * 1024 && completedTasks.isSubset(of:["light","recce"])
        && (workflow?.valid(in:self) ?? true)
        && (board?.valid ?? true)
    }
}
private actor WorkplacePrototypeArchive {
    private let file: URL
    private let authorization:WorkplaceStorageAuthorization?
    init(directory: URL? = nil,authorization:WorkplaceStorageAuthorization?=nil) {
        self.authorization=authorization
        let root = directory ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("CineGeniusDesignPreview/WorkplacePrototype",isDirectory:true)
        file = root.appendingPathComponent("state-v1.json")
    }
    private func read() throws -> WorkplacePrototypeState? {
        guard FileManager.default.fileExists(atPath:file.path) else { return nil }
        let size = try file.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? Int.max
        guard size <= WorkplacePrototypeBoardDocument.maxArchiveBytes else { throw WorkplacePrototypeBoardCapacityIssue.archiveLimit }
        let value = try JSONDecoder().decode(WorkplacePrototypeState.self,from:Data(contentsOf:file))
        guard value.valid else { throw PlanError.invalidArchive }
        return value
    }
    func load() throws -> WorkplacePrototypeState? {
        return try LocalWorkDeletionFence.withAccess(at:file) {
 try authorization?.check();return try read() 
        }
    }
    func save(_ state: WorkplacePrototypeState, replacing revision: Int) throws {
        return try WorkplaceScopedStoreAccess.withWriteAccess(at:file) {

        try authorization?.check()
        guard state.valid, revision < Int.max, state.revision == revision + 1 else { throw PlanError.invalidArchive }
        guard (try read()?.revision ?? 0) == revision else { throw PlanError.conflict }
        let data = try JSONEncoder().encode(state)
        guard data.count <= WorkplacePrototypeBoardDocument.maxArchiveBytes else { throw WorkplacePrototypeBoardCapacityIssue.archiveLimit }
        try PrivatePlanFiles.directory(file.deletingLastPathComponent())
        try PrivatePlanFiles.write(data,to:file)
    
        }
    }
}
@available(iOS 16.0, *)
@MainActor final class WorkplacePrototypeStore: ObservableObject {
    @Published private(set) var state = WorkplacePrototypeState()
    @Published private(set) var ready = false
    @Published private(set) var saving = false
    @Published var noticeKey: String?
    let departments: [WorkplacePrototypeDepartment]
    let projectID: UUID?
    let projectName: String?
    let project:WorkplaceLocalProject?
    var workspaceContext:WorkplaceWorkspaceContext?{project?.workspaceContext}
    let documentsStore: WorkplacePrototypeDocumentsStore
    func displayName(strings: ScannerStrings) -> String { projectName ?? strings.text("wpSampleProject") }
    func preferenceKey(_ suffix:String) -> String { projectID.map { "CineGeniusLocalProject."+$0.uuidString+"."+suffix } ?? "CineGeniusWorkplacePreview."+suffix }
    private static let sharedArchive = WorkplacePrototypeArchive()
    // Every host for the same local directory shares one serial archive actor.
    private static var scopedArchives: [String:WorkplacePrototypeArchive] = [:]
    private static func archive(directory: URL?,authorization:WorkplaceStorageAuthorization?=nil) -> WorkplacePrototypeArchive {
        guard let directory else { return sharedArchive }
        let canonical = directory.resolvingSymlinksInPath().standardizedFileURL
        let key=canonical.path+"#"+(authorization.map{String(describing:ObjectIdentifier($0))} ?? "legacy")
        if let existing = scopedArchives[key] { return existing }
        let created = WorkplacePrototypeArchive(directory:canonical,authorization:authorization)
        scopedArchives[key] = created
        return created
    }
    private let archive: WorkplacePrototypeArchive
    private var started = false
    private var canSave = true
    init(catalogURL: URL? = nil, storageDirectory: URL? = nil, projectID: UUID? = nil, projectName: String? = nil,project:WorkplaceLocalProject?=nil) {
        self.project=project;self.projectID=project?.id ?? projectID;self.projectName=project?.name ?? projectName
        let projectRoot=project?.storageRoot ?? projectID.map{WorkplaceLocalProjectArchive.projectRoot($0)}
        let storageRoot = storageDirectory ?? projectRoot?.appendingPathComponent("Workspace",isDirectory:true)
        archive = Self.archive(directory:storageRoot,authorization:project?.workspaceContext?.authorization)
        documentsStore = projectRoot.map { WorkplacePrototypeDocumentsStore(directory:$0.appendingPathComponent("DocumentsLibrary",isDirectory:true),authorization:project?.workspaceContext?.authorization) } ?? .shared
        if project != nil || projectID != nil {
            var empty = WorkplacePrototypeState()
            empty.activeDepartments = []; empty.personalDepartments = []; empty.customDepartments = []
            empty.pins = []; empty.notes = []; empty.needs = []; empty.completedTasks = []
            empty.drawing = Data(); empty.board = nil; empty.workflow = nil
            _state = Published(initialValue:empty)
        }
        let url = catalogURL ?? Bundle.main.resourceURL!.appendingPathComponent("public/native-room-scanner/workplace-preview-catalog.json")
        if let data = try? Data(contentsOf:url), let catalog = try? JSONDecoder().decode(WorkplacePrototypeCatalog.self,from:data),
           catalog.version == 1, !catalog.departments.isEmpty, Set(catalog.departments.map(\.id)).count == catalog.departments.count {
            departments = catalog.departments
        } else { departments = []; canSave = false }
    }
    func load() async {
        guard !started else { return }; started = true
        do {let value=try await WorkplaceLocalProjectScope.withAccess(project:project){try await archive.load()};if let value{state=value};ready=true}
        catch { canSave = false; noticeKey = (error as? WorkplacePrototypeBoardCapacityIssue)?.titleKey ?? "wpSaveFailed"; ready = true }
        if !canSave && noticeKey == nil { noticeKey = "wpSaveFailed" }
    }
    var pins: [WorkplacePrototypePin] { state.pins }
    var workflow: WorkplacePrototypeWorkflow? { state.workflow }
    var board: WorkplacePrototypeBoardDocument? { state.board }
    var selectedDepartmentIDs: Set<String> {
        switch state.mode {
        case .project, .all: return state.activeDepartments
        case .mine: return state.activeDepartments.intersection(state.personalDepartments)
        case .custom: return state.activeDepartments.intersection(state.customDepartments)
        }
    }
    var visibleDepartments: [WorkplacePrototypeDepartment] { departments.filter { selectedDepartmentIDs.contains($0.id) } }
    var visiblePins: [WorkplacePrototypePin] {
        let selected = selectedDepartmentIDs
        let canonical = Set(visibleDepartments.map(\.departmentID))
        return pins.filter { pin in
            guard let id = pin.departmentID else { return true }
            return selected.contains(id) || canonical.contains(id)
        }
    }
    func departmentName(_ id: String, strings: ScannerStrings) -> String {
        departments.first(where:{$0.id == id}).map { strings.text($0.nameKey) } ?? id
    }
    func setMode(_ mode: WorkplacePrototypeViewMode) async { await change { $0.mode = mode } }
    func setDepartment(_ id: String, selected: Bool, personal: Bool = false, custom: Bool = false) async {
        guard departments.contains(where:{$0.id == id}) else { return }
        await change {
            if personal { if selected { $0.personalDepartments.insert(id) } else { $0.personalDepartments.remove(id) } }
            else if custom { if selected { $0.customDepartments.insert(id) } else { $0.customDepartments.remove(id) } }
            else { if selected { $0.activeDepartments.insert(id) } else { $0.activeDepartments.remove(id) } }
        }
    }
    func setContent(_ key: String, visible: Bool) async {
        await change { if key == "map" { $0.showMap = visible }; if key == "needs" { $0.showNeeds = visible }; if key == "files" { $0.showFiles = visible } }
    }
    func resetView() async { await change { $0.mode = .project; $0.showMap = true; $0.showNeeds = true; $0.showFiles = true } }
    func updatePin(id: String, status: WorkplacePrototypePin.Status, note: String) async -> Bool {
        guard note.count <= 2000, state.pins.contains(where:{$0.id == id}) else { noticeKey = "wpSaveFailed"; return false }
        return await change { value in if let i = value.pins.firstIndex(where:{$0.id == id}) { value.pins[i].status = status; value.pins[i].note = note } }
    }
    func toggleTask(_ id: String) async {
        guard projectID == nil, ["light","recce"].contains(id) else { return }
        await change { if $0.completedTasks.contains(id) { $0.completedTasks.remove(id) } else { $0.completedTasks.insert(id) } }
    }
    func saveNote(id: UUID?, title: String, text: String, departmentID: String? = nil, pinID: String? = nil, isTask: Bool = false) async -> Bool {
        // A stale open editor may update an existing identity, never recreate a
        // note that a confirmed deletion has already removed.
        guard id == nil || state.notes.contains(where:{$0.id==id}) else{noticeKey="wpPermanentDeleteChanged";return false}
        guard id == nil || id != workflow?.sourceNoteID else { noticeKey = "wpFlowSourceLocked"; return false }
        let old = state.notes.first(where:{$0.id == id})
        guard departmentID == nil || departmentID == old?.departmentID || departments.contains(where:{$0.id == departmentID}),
              pinID == nil || state.pins.contains(where:{$0.id == pinID}) else { noticeKey = "wpSaveFailed"; return false }
        let note = WorkplacePrototypeNote(id:id ?? UUID(),title:title.trimmingCharacters(in:.whitespacesAndNewlines),text:text,updatedAt:Date(),departmentID:departmentID,pinID:pinID,isTask:isTask,completed:old?.completed ?? false)
        return await change { if let index = $0.notes.firstIndex(where:{$0.id == note.id}) { $0.notes[index] = note } else { $0.notes.insert(note,at:0) } }
    }
    func toggleNoteTask(_ id: UUID) async { await change { value in if let i = value.notes.firstIndex(where:{$0.id == id}) { value.notes[i].completed.toggle() } } }
    func deleteNote(_ id: UUID) async {
        guard id != workflow?.sourceNoteID else { noticeKey = "wpFlowSourceLocked"; return }
        await change { $0.notes.removeAll { $0.id == id } }
    }
    func addNeed(kind: WorkplacePrototypeNeed.Kind, title: String, quantity: Int, requirements: String, date: Date) async -> Bool {
        let need = WorkplacePrototypeNeed(id:UUID(),kind:kind,title:title.trimmingCharacters(in:.whitespacesAndNewlines),quantity:quantity,requirements:requirements,date:date)
        return await addNeeds([need])
    }
    func addNeeds(_ needs: [WorkplacePrototypeNeed]) async -> Bool {
        guard !needs.isEmpty else { return true }
        let batch = needs.map { value in
            var need = value
            need.title = need.title.trimmingCharacters(in:.whitespacesAndNewlines)
            return need
        }
        return await change { $0.needs.insert(contentsOf:batch,at:0) }
    }
    func saveDrawing(_ data: Data) async -> Bool { await change { $0.drawing = data } }
    func saveBoard(_ document: WorkplacePrototypeBoardDocument, expectedRevision: Int) async -> Bool {
        guard state.revision == expectedRevision else { noticeKey = "wpSaveFailed"; return false }
        guard document.valid else { noticeKey = document.capacityIssue?.titleKey ?? "wpSaveFailed"; return false }
        // Includes all page ink, photos and geometry in one revision; old drawing is untouched.
        return await change(expectedRevision:expectedRevision) { $0.board = document; $0.version = 2 }
    }
    func startWorkflow(title: String, text: String) async -> Bool {
        guard projectID == nil else { return false }
        if workflow != nil { return true }
        guard departments.contains(where: { $0.id == "licht" }), state.pins.contains(where: { $0.id == "sample-shoot" }) else {
            noticeKey = "wpSaveFailed"; return false
        }
        let now = Date(), noteID = UUID()
        let flow = WorkplacePrototypeWorkflow(sourceNoteID:noteID,needID:UUID(),departmentID:"licht",pinID:"sample-shoot",unit:.main,phase:.preparation,quantityUnit:.piece,
            originalTitle:title.trimmingCharacters(in:.whitespacesAndNewlines),originalText:text,
            events:[.init(id:UUID(),action:.created,version:0,recordedAt:now)])
        return await change {
            $0.notes.insert(.init(id:noteID,title:flow.originalTitle,text:text,updatedAt:now,departmentID:flow.departmentID,pinID:flow.pinID),at:0)
            $0.workflow = flow
        }
    }
    func saveWorkflowNeed(quantity: Int, requiredAt: Date, expectedVersion: Int) async -> Bool {
        guard let flow = workflow, flow.versionNumber == expectedVersion, (1...1000).contains(quantity),
              requiredAt.timeIntervalSince1970.isFinite else { noticeKey = "wpSaveFailed"; return false }
        if let current = flow.currentVersion, current.quantity == quantity && current.requiredAt == requiredAt { return true }
        guard flow.versions.count < 20 else { noticeKey = "wpSaveFailed"; return false }
        let number = expectedVersion + 1
        return await change { value in
            var updated = flow
            updated.versions.append(.init(number:number,quantity:quantity,requiredAt:requiredAt))
            updated.events.append(.init(id:UUID(),action:number == 1 ? .clarified : .changed,version:number,recordedAt:Date()))
            let need = WorkplacePrototypeNeed(id:flow.needID,kind:.equipment,title:flow.originalTitle,quantity:quantity,
                requirements:String(flow.originalText.prefix(1000)),date:requiredAt)
            if let index = value.needs.firstIndex(where: { $0.id == flow.needID }) { value.needs[index] = need }
            else { value.needs.insert(need,at:0) }
            value.workflow = updated
        }
    }
    func confirmWorkflow(_ action: WorkplacePrototypeWorkflow.Action, expectedVersion: Int) async -> Bool {
        guard let flow = workflow, flow.versionNumber > 0, flow.versionNumber == expectedVersion,
              [.supply,.loading,.trip].contains(action) else { noticeKey = "wpSaveFailed"; return false }
        if flow.isConfirmed(action) { return true }
        guard action != .loading || flow.isConfirmed(.supply), action != .trip || flow.isConfirmed(.loading) else {
            noticeKey = "wpSaveFailed"; return false
        }
        return await change { value in
            value.workflow?.events.append(.init(id:UUID(),action:action,version:expectedVersion,recordedAt:Date()))
        }
    }
    @discardableResult private func change(expectedRevision: Int? = nil, _ update: (inout WorkplacePrototypeState) -> Void) async -> Bool {
        guard ready, canSave else { if noticeKey == nil { noticeKey = "wpSaveFailed" }; return false }
        guard expectedRevision == nil || expectedRevision == state.revision else { noticeKey = "wpSaveFailed"; return false }
        guard !saving else { return false }
        let previousRevision = state.revision
        var next = state; update(&next)
        guard next != state else { return true }
        guard next.valid, next.revision < Int.max else { noticeKey = "wpSaveFailed"; return false }
        next.revision += 1
        saving = true; noticeKey = nil
        defer { saving = false }
        do {
            try await WorkplaceLocalProjectScope.withAccess(project:project){try await archive.save(next,replacing:previousRevision)}
            state = next
            return true
        } catch { noticeKey = (error as? WorkplacePrototypeBoardCapacityIssue)?.titleKey ?? "wpSaveFailed"; return false }
    }
}
#endif

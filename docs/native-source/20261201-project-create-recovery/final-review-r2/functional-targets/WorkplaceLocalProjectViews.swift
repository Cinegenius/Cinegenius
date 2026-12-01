#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI
import Combine

enum WorkplaceLocalProjectsLoadState: Equatable { case idle, loading, loaded, failed }

@available(iOS 16.0, *)
@MainActor final class WorkplaceLocalProjectsController: ObservableObject {
    @Published private(set) var index = WorkplaceLocalProjectIndex()
    @Published private(set) var ready = false
    @Published private(set) var busy = false
    @Published private(set) var loadState: WorkplaceLocalProjectsLoadState = .idle
    @Published private(set) var hasLoadedIndex = false
    @Published var noticeKey: String?
    private let context: WorkplaceWorkspaceContext?
    private let archive: WorkplaceLocalProjectArchive
    private var canSave = false
    private var loadedGeneration: UUID?
    private var loadingGeneration: UUID?
    private var reloadPending = false
    private var changes: AnyCancellable?
    private var authorizationChanges: AnyCancellable?
    init(archive: WorkplaceLocalProjectArchive? = nil, context:WorkplaceWorkspaceContext? = nil) {
        self.context = context
        self.archive = archive ?? context?.projectsArchive ?? .shared
        changes = NotificationCenter.default.publisher(for:.workplaceLocalProjectsDidChange)
            .receive(on:DispatchQueue.main).sink { [weak self] _ in
                Task { @MainActor [weak self] in await self?.load() }
            }
        if let context {
            authorizationChanges = NotificationCenter.default.publisher(for:.workplaceWorkspaceAuthorizationChanged,object:context.authorization)
                .receive(on:DispatchQueue.main).sink { [weak self] _ in
                    Task { @MainActor [weak self] in
                        guard let self,self.hasLoadedIndex,context.presentationIsAuthorized else{return}
                        let generation=context.authorization.generation()
                        guard self.loadedGeneration != generation,self.loadingGeneration != generation else{return}
                        await self.load()
                    }
                }
        }
    }
    var projects: [WorkplaceLocalProject] { index.activeProjects.sorted { $0.createdAt > $1.createdAt } }
    var trashedProjects: [WorkplaceLocalProject] { index.trashedProjects.sorted { ($0.trashedAt ?? $0.updatedAt) > ($1.trashedAt ?? $1.updatedAt) } }
    var current: WorkplaceLocalProject? { index.activeProjects.first { $0.id == index.currentProjectID } }
    var canSaveReady: Bool { ready && canSave && !busy }
    var canDisplayLoadedProjects: Bool {
        guard hasLoadedIndex, loadState != .failed else { return false }
        guard let context else { return true }
        return context.presentationIsAuthorized && loadedGeneration == context.authorization.generation()
    }
    func load() async {
        guard !busy else { reloadPending = true; return }; busy = true; loadState = .loading
        loadingGeneration = context?.authorization.generation()
        defer { ready = true; loadingGeneration = nil; finishOperation() }
        do {
            return try await WorkplaceStorageOperation.run(context:context) { try await context?.authorize()
                if let context {
                    let deletion=WorkplacePermanentLocalDeletion(registryRoot:context.registryRoot,applicationSupport:context.applicationSupport,accountID:context.accountID,authorization:context.authorization)
                    try await deletion.resumePending()
                }
                index = try await archive.load(); try context?.check(); canSave = true; noticeKey = nil
                loadedGeneration = context?.authorization.generation(); hasLoadedIndex = true; loadState = .loaded
            }
        }
        catch { canSave = false; loadState = .failed; noticeKey = "wpWorkLoadFailed" }
    }
    func create(name: String, company: String, startsAt: Date?, endsAt: Date?, makeCurrent: Bool) async -> WorkplaceLocalProject? {
        guard ready, canSave, !busy else { return nil }
        let now = Date(),project = WorkplaceLocalProject(id:UUID(),name:name.trimmingCharacters(in:.whitespacesAndNewlines),company:company.trimmingCharacters(in:.whitespacesAndNewlines),startsAt:startsAt,endsAt:endsAt,createdAt:now,updatedAt:now)
        guard project.valid else { noticeKey = "wpLocalProjectInvalid"; return nil }
        var next = index; next.projects.append(project)
        if makeCurrent { next.currentProjectID = project.id }
        return await save(next) ? index.projects.first(where:{$0.id == project.id}) : nil
    }
    func setCurrent(_ id: UUID?) async {
        guard id == nil || index.activeProjects.contains(where:{$0.id == id}) else { return }
        var next = index; next.currentProjectID = id
        _ = await save(next)
    }
    func update(_ original: WorkplaceLocalProject, name: String, company: String, startsAt: Date?, endsAt: Date?) async -> Bool {
        await change { try $0.updating(original,name:name,company:company,startsAt:startsAt,endsAt:endsAt) }
    }
    func previewPermanentDeletion(_ original:WorkplaceLocalProject)async->WorkplacePermanentLocalDeletion.Preview? {
        guard canSaveReady,let context else{noticeKey="wpPermanentUnsupported";return nil}
        busy=true;defer{finishOperation()}
        do{return try await WorkplaceStorageOperation.run(context:context){
            try await context.authorize()
            return try await workplacePermanentDeletionArchive(context).previewProject(original,replacing:index.revision)
        }}catch{noticeKey=workplacePermanentDeletionErrorKey(error);return nil}
    }
    func deletePermanently(_ preview:WorkplacePermanentLocalDeletion.Preview)async->Bool {
        guard canSaveReady,let context else{noticeKey="wpPermanentUnsupported";return false}
        busy=true;noticeKey=nil
        let archive=workplacePermanentDeletionArchive(context)
        do{
            try await WorkplaceStorageOperation.run(context:context){try await context.authorize();try await archive.perform(preview)}
            busy=false;reloadPending=false;await load();noticeKey="wpPermanentDeleteComplete";return true
        }catch{
            let outcome=try? await archive.outcome(preview)
            busy=false;reloadPending=false
            if outcome == .completed{await load();noticeKey="wpPermanentDeleteComplete";return true}
            noticeKey=outcome == .pending ? "wpPermanentDeletePending":workplacePermanentDeletionErrorKey(error)
            return false
        }
    }
    func trash(_ original: WorkplaceLocalProject) async -> Bool {
        await change { try $0.trashing(original) }
    }
    func restore(_ original: WorkplaceLocalProject) async -> Bool {
        await change { try $0.restoring(original) }
    }
    private func change(_ transform: (WorkplaceLocalProjectIndex) throws -> WorkplaceLocalProjectIndex) async -> Bool {
        guard canSaveReady else { return false }
        do { return await save(try transform(index)) }
        catch { noticeKey = (error as? WorkplaceLocalProjectError)?.titleKey ?? "wpLocalProjectSaveFailed"; return false }
    }
    private func finishOperation() {
        busy = false
        if reloadPending { reloadPending = false; Task { await load() } }
    }
    private func save(_ next: WorkplaceLocalProjectIndex) async -> Bool {
        guard ready, canSave, !busy else { return false }; busy = true; noticeKey = nil; defer { finishOperation() }
        do {
            return try await WorkplaceStorageOperation.run(context:context) { try await context?.authorize(); index = try await archive.save(next,replacing:index.revision); try context?.check(); return true 
            }
        }
        catch {
            noticeKey = (error as? WorkplaceLocalProjectError)?.titleKey ?? "wpLocalProjectSaveFailed"
            if let fresh = try? await archive.load() { index = fresh }
            return false
        }
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceLocalProjectCreateScreen: View {
    @ObservedObject var controller: WorkplaceLocalProjectsController
    @ObservedObject var strings: ScannerStrings
    let onCreated: (WorkplaceLocalProject) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var company = ""
    @State private var useDates = false
    @State private var startsAt = Date()
    @State private var endsAt = Date()
    @State private var makeCurrent = false
    @State private var discarding = false
    private var dirty: Bool { !name.isEmpty || !company.isEmpty || useDates || makeCurrent }
    private var valid: Bool { !name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && name.count <= 160 && company.count <= 200 && (!useDates || Calendar.current.startOfDay(for:startsAt) <= Calendar.current.startOfDay(for:endsAt)) }
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField(strings.text("wpLocalProjectName"),text:$name).textInputAutocapitalization(.words).autocorrectionDisabled(true).frame(minHeight:44).accessibilityIdentifier("wp.project.name")
                    TextField(strings.text("wpLocalProjectCompany"),text:$company).textInputAutocapitalization(.words).autocorrectionDisabled(true).frame(minHeight:44).accessibilityIdentifier("wp.project.company")
                } footer: { Text(strings.text("wpLocalProjectNameHelp")) }
                Section {
                    Toggle(strings.text("wpLocalProjectDates"),isOn:$useDates).frame(minHeight:44)
                    if useDates {
                        DatePicker(strings.text("wpLocalProjectStarts"),selection:$startsAt,displayedComponents:.date).frame(minHeight:44)
                        DatePicker(strings.text("wpLocalProjectEnds"),selection:$endsAt,displayedComponents:.date).frame(minHeight:44)
                        if Calendar.current.startOfDay(for:startsAt) > Calendar.current.startOfDay(for:endsAt) { Text(strings.text("wpLocalProjectInvalid")).foregroundColor(.red) }
                    }
                }
                Section { Toggle(strings.text("wpLocalProjectMakeCurrent"),isOn:$makeCurrent).frame(minHeight:44).accessibilityIdentifier("wp.project.make-current") }
                if let key = controller.noticeKey {
                    Section {
                        Text(strings.text(key)).foregroundColor(.red)
                        if !controller.canSaveReady {
                            Button(strings.text("retry")) { Task { await controller.load() } }
                                .frame(minHeight:44).disabled(controller.busy).accessibilityIdentifier("wp.project.retry")
                        }
                    }
                }
                Section {
                    Button { Task { if let project = await controller.create(name:name,company:company,startsAt:useDates ? Calendar.current.startOfDay(for:startsAt):nil,endsAt:useDates ? Calendar.current.startOfDay(for:endsAt):nil,makeCurrent:makeCurrent) { dismiss(); onCreated(project) } } } label: {
                        HStack { Spacer(); if controller.busy { ProgressView() }; Text(strings.text("wpLocalProjectSave")).fontWeight(.semibold); Spacer() }.frame(minHeight:44)
                    }.disabled(!valid || !controller.canSaveReady).accessibilityIdentifier("wp.project.save")
                }
            }
            .scrollContentBackground(.hidden).workplaceScreenBackground().tint(WorkplaceTheme.accent)
            .navigationTitle(strings.text("wpEntryCreate")).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement:.cancellationAction) {
                WorkplaceModalDismissButton(strings:strings) { if dirty { discarding = true } else { dismiss() } }.frame(minWidth:44,minHeight:44).disabled(controller.busy)
            } }
            .confirmationDialog(strings.text("discardTitle"),isPresented:$discarding,titleVisibility:.visible) {
                Button(strings.text("discard"),role:.destructive) { dismiss() }
                Button(strings.text("keepEditing"),role:.cancel) {}
            }
        }.interactiveDismissDisabled(dirty || controller.busy).environment(\.locale,Locale(identifier:strings.locale))
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceLocalProjectEditScreen: View {
    @ObservedObject var controller: WorkplaceLocalProjectsController
    @ObservedObject var strings: ScannerStrings
    let onSaved: (WorkplaceLocalProject) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var original: WorkplaceLocalProject
    @State private var name: String
    @State private var company: String
    @State private var useDates: Bool
    @State private var startsAt: Date
    @State private var endsAt: Date
    @State private var emptyDate: Date
    @State private var discarding = false
    @State private var reloadAfterDiscard = false
    init(controller:WorkplaceLocalProjectsController,project:WorkplaceLocalProject,strings:ScannerStrings,onSaved:@escaping (WorkplaceLocalProject)->Void = {_ in}) {
        self.controller=controller;self.strings=strings;self.onSaved=onSaved
        let fallback=Date()
        _original=State(initialValue:project);_name=State(initialValue:project.name);_company=State(initialValue:project.company)
        _useDates=State(initialValue:project.startsAt != nil || project.endsAt != nil)
        _startsAt=State(initialValue:project.startsAt ?? project.endsAt ?? fallback)
        _endsAt=State(initialValue:project.endsAt ?? project.startsAt ?? fallback);_emptyDate=State(initialValue:fallback)
    }
    private var datesChanged:Bool {
        useDates != (original.startsAt != nil || original.endsAt != nil)
        || startsAt != (original.startsAt ?? original.endsAt ?? emptyDate)
        || endsAt != (original.endsAt ?? original.startsAt ?? emptyDate)
    }
    private var proposed:WorkplaceLocalProject {
        var value=original
        value.name=name.trimmingCharacters(in:.whitespacesAndNewlines);value.company=company.trimmingCharacters(in:.whitespacesAndNewlines)
        value.startsAt=useDates ? (datesChanged ? Calendar.current.startOfDay(for:startsAt):original.startsAt):nil
        value.endsAt=useDates ? (datesChanged ? Calendar.current.startOfDay(for:endsAt):original.endsAt):nil
        return value
    }
    private var dirty:Bool {name != original.name || company != original.company || proposed.startsAt != original.startsAt || proposed.endsAt != original.endsAt}
    private var available:Bool {controller.index.activeProjects.contains{$0.id == original.id}}
    var body:some View {
        NavigationStack {
            Form {
                Section {
                    TextField(strings.text("wpLocalProjectName"),text:$name).textInputAutocapitalization(.words).autocorrectionDisabled().frame(minHeight:44).accessibilityIdentifier("wp.project.edit.name")
                    TextField(strings.text("wpLocalProjectCompany"),text:$company).textInputAutocapitalization(.words).autocorrectionDisabled().frame(minHeight:44).accessibilityIdentifier("wp.project.edit.company")
                }footer:{Text(strings.text("wpLocalProjectNameHelp"))}
                Section {
                    Toggle(strings.text("wpLocalProjectDates"),isOn:$useDates).frame(minHeight:44)
                    if useDates {
                        DatePicker(strings.text("wpLocalProjectStarts"),selection:$startsAt,displayedComponents:.date).frame(minHeight:44)
                        DatePicker(strings.text("wpLocalProjectEnds"),selection:$endsAt,displayedComponents:.date).frame(minHeight:44)
                    }
                    if !proposed.valid{Text(strings.text("wpLocalProjectInvalid")).foregroundColor(.red)}
                }
                if controller.ready,!available{Text(strings.text("wpManageProjectUnavailable")).foregroundColor(WorkplaceTheme.secondary)}
                if let key=controller.noticeKey{Text(strings.text(key)).foregroundColor(.red)}
                Section {
                    Button { Task {
                        let value=proposed
                        if await controller.update(original,name:name,company:company,startsAt:value.startsAt,endsAt:value.endsAt),
                           let saved=controller.index.activeProjects.first(where:{$0.id == original.id}) {dismiss();onSaved(saved)}
                    }}label:{HStack{Spacer();if controller.busy{ProgressView()};Text(strings.text("wpManageSave"));Spacer()}.frame(minHeight:44)}
                        .disabled(!dirty || !proposed.valid || !available || !controller.canSaveReady).accessibilityIdentifier("wp.project.edit.save")
                    Button(strings.text("wpTodayReload")){
                        if dirty{reloadAfterDiscard=true;discarding=true}else{Task{await reloadLatest()}}
                    }.frame(minHeight:44).disabled(controller.busy).accessibilityIdentifier("wp.project.edit.reload")
                }
            }.disabled(controller.busy).scrollContentBackground(.hidden).workplaceScreenBackground().tint(WorkplaceTheme.accent)
                .navigationTitle(strings.text("wpManageProjectEdit")).navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.cancellationAction){
                    WorkplaceModalDismissButton(strings:strings){if dirty{reloadAfterDiscard=false;discarding=true}else{dismiss()}}
                        .frame(minWidth:44,minHeight:44).disabled(controller.busy)
                }}
                .confirmationDialog(strings.text("discardTitle"),isPresented:$discarding,titleVisibility:.visible){
                    Button(strings.text("discard"),role:.destructive){if reloadAfterDiscard{Task{await reloadLatest()}}else{dismiss()}}
                    Button(strings.text("keepEditing"),role:.cancel){}
                }
        }.interactiveDismissDisabled(dirty || controller.busy).environment(\.locale,Locale(identifier:strings.locale))
            .task{if !controller.ready{await controller.load()}}
    }
    private func reloadLatest()async {
        await controller.load()
        guard controller.canSaveReady,let value=controller.index.activeProjects.first(where:{$0.id == original.id}) else{return}
        let fallback=Date();original=value;name=value.name;company=value.company;emptyDate=fallback
        useDates=value.startsAt != nil || value.endsAt != nil
        startsAt=value.startsAt ?? value.endsAt ?? fallback;endsAt=value.endsAt ?? value.startsAt ?? fallback
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceLocalProjectsTrashScreen: View {
    @ObservedObject var controller:WorkplaceLocalProjectsController
    @ObservedObject var strings:ScannerStrings
    @Environment(\.dismiss) private var dismiss
    var body:some View {
        NavigationStack {
            List {
                if controller.trashedProjects.isEmpty{Text(strings.text("wpManageTrashEmpty")).foregroundColor(WorkplaceTheme.secondary)}
                ForEach(controller.trashedProjects){project in
                    HStack(spacing:8){
                        VStack(alignment:.leading,spacing:2){Text(project.name).font(.subheadline.weight(.semibold));if !project.company.isEmpty{Text(project.company).font(.caption).foregroundColor(WorkplaceTheme.secondary)}}
                        Spacer(minLength:4)
                        Button{Task{_ = await controller.restore(project)}}label:{Label(strings.text("wpManageRestore"),systemImage:"arrow.uturn.backward").font(.caption).frame(minHeight:44)}
                            .disabled(!controller.canSaveReady).accessibilityIdentifier("wp.project.restore."+project.id.uuidString)
                    }.listRowBackground(WorkplaceTheme.background)
                }
                Text(strings.text("wpManageProjectTrashedHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                if let key=controller.noticeKey{Text(strings.text(key)).foregroundColor(.red);Button(strings.text("retry")){Task{await controller.load()}}.frame(minHeight:44).disabled(controller.busy)}
            }.scrollContentBackground(.hidden).workplaceScreenBackground().tint(WorkplaceTheme.accent)
                .navigationTitle(strings.text("wpPermanentLegacyTrash")).navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.confirmationAction){Button(strings.text("done")){dismiss()}.frame(minWidth:44,minHeight:44).disabled(controller.busy)}}
        }.environment(\.locale,Locale(identifier:strings.locale)).task{await controller.load()}
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceLocalProjectsListScreen: View {
    @ObservedObject var controller: WorkplaceLocalProjectsController
    @ObservedObject var legacyStore: WorkplacePrototypeStore
    @ObservedObject var strings: ScannerStrings
    let openFloorPlans: () -> Void
    @State private var editing:WorkplaceLocalProject?
    @State private var trashVisible=false
    @State private var deletion:WorkplacePermanentDeletePrompt<WorkplacePermanentLocalDeletion.Preview>?
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:16) {
                Text(strings.text("wpLocalProjectOnly")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                if controller.loadState == .loaded, controller.projects.isEmpty { Text(strings.text("wpLocalProjectsEmpty")).foregroundColor(WorkplaceTheme.secondary) }
                ForEach(controller.projects) { project in
                    VStack(alignment:.leading,spacing:8) {
                        NavigationLink { WorkplaceLocalProjectHost(project:project,strings:strings,openFloorPlans:openFloorPlans).id(project.id) } label: {
                            HStack(spacing:14) {
                                WorkplaceApprovedIcon(symbol:"film.stack").frame(width:32,height:32).foregroundColor(WorkplaceTheme.accent)
                                VStack(alignment:.leading,spacing:5) {
                                    Text(project.name).font(.headline).foregroundColor(WorkplaceTheme.ink)
                                    if !project.company.isEmpty { Text(project.company).font(.subheadline).foregroundColor(WorkplaceTheme.secondary) }
                                    if controller.index.currentProjectID == project.id { Text(strings.text("wpLocalProjectCurrent")).font(.caption.bold()).foregroundColor(WorkplaceTheme.accent) }
                                }
                                Spacer(); Image(systemName:"chevron.right").foregroundColor(WorkplaceTheme.secondary)
                            }.frame(minHeight:52).contentShape(Rectangle())
                        }.buttonStyle(.plain).accessibilityIdentifier("wp.project.open."+project.id.uuidString)
                        Button(strings.text(controller.index.currentProjectID == project.id ? "wpLocalProjectUnsetCurrent":"wpLocalProjectSetCurrent")) {
                            Task { await controller.setCurrent(controller.index.currentProjectID == project.id ? nil:project.id) }
                        }.frame(minHeight:44).disabled(controller.busy).accessibilityIdentifier("wp.project.current."+project.id.uuidString)
                        Button(strings.text("wpManageProjectEdit")){editing=project}.frame(minHeight:44).disabled(!controller.canSaveReady)
                        Button(strings.text("wpPermanentDeleteAction"),role:.destructive){Task{if let preview=await controller.previewPermanentDeletion(project){deletion = .init(title:project.name,scope:strings.text("wpPermanentProjectScope",["count":String(preview.planCount+preview.documentCount),"photos":String(preview.photoCount),"links":String(preview.localReferenceCount)]),payload:preview)}}}.frame(minHeight:44).disabled(!controller.canSaveReady)
                    }.padding(16).workplaceCard()
                }
                NavigationLink { WorkplacePrototypeProjectScreen(store:legacyStore,strings:strings,openFloorPlans:openFloorPlans) } label: {
                    WorkplacePrototypeLinkRow(title:strings.text("wpLocalProjectLegacy"),detail:strings.text("wpLocalProjectLegacyHelp"),symbol:"folder")
                }.buttonStyle(.plain).accessibilityIdentifier("wp.project.legacy")
                if let key = controller.noticeKey {
                    Text(strings.text(key)).foregroundColor(.red)
                    Button(strings.text("retry")) { Task { await controller.load() } }.frame(minHeight:44)
                }
            }.padding(20)
        }.workplaceScreenBackground().tint(WorkplaceTheme.accent).navigationTitle(strings.text("wpEntryArchive")).navigationBarTitleDisplayMode(.inline)
            .task { await controller.load() }
            .toolbar{ToolbarItem(placement:.navigationBarTrailing){Button{trashVisible=true}label:{Image(systemName:"trash").frame(width:44,height:44)}.accessibilityLabel(strings.text("wpManageTrash"))}}
            .sheet(item:$editing){project in WorkplaceLocalProjectEditScreen(controller:controller,project:project,strings:strings)}
            .sheet(isPresented:$trashVisible){WorkplaceLocalProjectsTrashScreen(controller:controller,strings:strings)}
            .modifier(WorkplacePermanentDeleteConfirmation(prompt:$deletion,strings:strings){proof in Task{_ = await controller.deletePermanently(proof)}})
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceLocalProjectHost: View {
    let project: WorkplaceLocalProject
    @ObservedObject var strings: ScannerStrings
    let openFloorPlans: () -> Void
    var today = false
    @StateObject private var store: WorkplacePrototypeStore
    @StateObject private var registry:WorkplaceLocalProjectsController
    @State private var preferences = false
    private var latest:WorkplaceLocalProject?{registry.index.projects.first{$0.id == project.id}}
    private var activeProject:WorkplaceLocalProject?{latest.flatMap{$0.isTrashed ? nil:$0}}
    init(project:WorkplaceLocalProject,strings:ScannerStrings,openFloorPlans:@escaping ()->Void,today:Bool=false) {
        self.project=project;self.strings=strings;self.openFloorPlans=openFloorPlans;self.today=today
        _store=StateObject(wrappedValue:WorkplacePrototypeStore(project:project))
        _registry=StateObject(wrappedValue:WorkplaceLocalProjectsController(context:project.workspaceContext))
    }
    var body: some View {
        Group {
            if !registry.ready { ProgressView(strings.text("loading")) }
            else if let latest,latest.isTrashed {
                VStack(spacing:12){
                    Image(systemName:"trash").font(.title2).foregroundColor(WorkplaceTheme.secondary)
                    Text(strings.text("wpManageProjectTrashedTitle")).font(.headline)
                    Text(strings.text("wpManageProjectTrashedHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                    Button(strings.text("wpManageRestore")){Task{_ = await registry.restore(latest)}}.frame(minHeight:44).disabled(!registry.canSaveReady)
                    if let key=registry.noticeKey{Text(strings.text(key)).foregroundColor(.red)}
                }.padding(20)
            }
            else if activeProject == nil {
                VStack(spacing:12){Text(strings.text("wpManageProjectUnavailable"));if let key=registry.noticeKey{Text(strings.text(key)).foregroundColor(.red)};Button(strings.text("retry")){Task{await registry.load()}}.frame(minHeight:44).disabled(registry.busy)}.padding(20)
            }
            else if !store.ready { ProgressView(strings.text("loading")) }
            else if today { todayContent }
            else { WorkplacePrototypeProjectScreen(store:store,strings:strings,openFloorPlans:openFloorPlans) }
        }
        .workplaceScreenBackground().tint(WorkplaceTheme.accent).navigationTitle(today ? strings.text("wpToday"):(latest?.name ?? project.name)).navigationBarTitleDisplayMode(.inline)
        .workplaceGenieScope(projectID:activeProject?.id,projectName:activeProject?.name)
        .toolbar { ToolbarItem(placement:.navigationBarTrailing) {
            Button { preferences = true } label: { Image(systemName:"slider.horizontal.3").frame(minWidth:44,minHeight:44) }.accessibilityLabel(strings.text("wpMyView")).disabled(activeProject == nil)
        } }
        .sheet(isPresented:$preferences) { WorkplacePrototypePreferences(store:store,strings:strings) }
        .task { await registry.load() }
        .task(id:activeProject?.id){if activeProject != nil{await store.load()}}
        .alert(strings.text("errorTitle"),isPresented:Binding(get:{store.noticeKey != nil},set:{if !$0 {store.noticeKey=nil}})) { Button(strings.text("done"),role:.cancel){store.noticeKey=nil} } message: { Text(strings.text(store.noticeKey ?? "wpSaveFailed")) }
    }
    private var todayContent: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:18) {
                Text(activeProject?.name ?? project.name).font(.custom(WorkplaceApprovedFonts.display,size:30))
                WorkplacePersonalTodaySection(strings:strings,projectID:project.id,projectName:activeProject?.name ?? project.name,project:project)
                DisclosureGroup(strings.text("wpTodayDispoTitle")) { WorkplaceTodayDispoSection(strings:strings,projectID:project.id,projectName:activeProject?.name ?? project.name,project:project) }.frame(minHeight:44)
                Text(strings.text("wpPersonalProjectTasks")).font(.headline)
                Text(strings.text("wpLocalProjectOnly")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                let tasks = store.state.notes.filter(\.isTask)
                if tasks.isEmpty { Text(strings.text("wpLocalProjectTodayEmpty")).foregroundColor(WorkplaceTheme.secondary) }
                ForEach(tasks) { note in
                    Button { Task { await store.toggleNoteTask(note.id) } } label: {
                        Label(note.title,systemImage:note.completed ? "checkmark.circle.fill":"circle").frame(maxWidth:.infinity,minHeight:44,alignment:.leading).padding(14).workplaceCard()
                    }.buttonStyle(.plain)
                }
                NavigationLink { WorkplacePrototypeProjectScreen(store:store,strings:strings,openFloorPlans:openFloorPlans) } label: { WorkplacePrototypeLinkRow(title:strings.text("wpLocalProjectOpen"),detail:nil,symbol:"folder") }
            }.padding(20)
        }
    }
}
#endif

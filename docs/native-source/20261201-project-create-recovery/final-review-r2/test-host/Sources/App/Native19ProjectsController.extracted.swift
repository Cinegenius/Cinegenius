#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Combine

@available(iOS 16.0, *)
@MainActor final class Native19ProjectsController: ObservableObject {
    @Published private(set) var index = WorkplaceLocalProjectIndex()
    @Published private(set) var ready = false
    @Published private(set) var busy = false
    @Published var noticeKey: String?
    private let context: WorkplaceWorkspaceContext?
    private let archive: WorkplaceLocalProjectArchive
    private var canSave = false
    private var reloadPending = false
    private var changes: AnyCancellable?
    init(archive: WorkplaceLocalProjectArchive? = nil, context:WorkplaceWorkspaceContext? = nil) {
        self.context = context
        self.archive = archive ?? context?.projectsArchive ?? .shared
        changes = NotificationCenter.default.publisher(for:.workplaceLocalProjectsDidChange)
            .receive(on:DispatchQueue.main).sink { [weak self] _ in
                Task { @MainActor [weak self] in await self?.load() }
            }
    }
    var projects: [WorkplaceLocalProject] { index.activeProjects.sorted { $0.createdAt > $1.createdAt } }
    var trashedProjects: [WorkplaceLocalProject] { index.trashedProjects.sorted { ($0.trashedAt ?? $0.updatedAt) > ($1.trashedAt ?? $1.updatedAt) } }
    var current: WorkplaceLocalProject? { index.activeProjects.first { $0.id == index.currentProjectID } }
    var canSaveReady: Bool { ready && canSave && !busy }
    func load() async {
        guard !busy else { reloadPending = true; return }; busy = true
        defer { ready = true; finishOperation() }
        do {
            return try await WorkplaceStorageOperation.run(context:context) { try await context?.authorize()
                if let context {
                    let deletion=WorkplacePermanentLocalDeletion(registryRoot:context.registryRoot,applicationSupport:context.applicationSupport,accountID:context.accountID,authorization:context.authorization)
                    try await deletion.native19ResumePendingForComparison()
                }
                index = try await archive.load(); try context?.check(); canSave = true; noticeKey = nil 
            }
        }
        catch { canSave = false; noticeKey = (error as? WorkplaceLocalProjectError)?.titleKey ?? "wpLocalProjectSaveFailed" }
    }
    func create(name: String, company: String, startsAt: Date?, endsAt: Date?, makeCurrent: Bool) async -> WorkplaceLocalProject? {
        guard ready, canSave, !busy else { return nil }
        let now = Date(),project = WorkplaceLocalProject(id:UUID(),name:name.trimmingCharacters(in:.whitespacesAndNewlines),company:company.trimmingCharacters(in:.whitespacesAndNewlines),startsAt:startsAt,endsAt:endsAt,createdAt:now,updatedAt:now)
        guard project.valid else { noticeKey = "wpLocalProjectInvalid"; return nil }
        var next = index; next.projects.append(project)
        if makeCurrent { next.currentProjectID = project.id }
        return await save(next) ? index.projects.first(where:{$0.id == project.id}) : nil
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


#endif

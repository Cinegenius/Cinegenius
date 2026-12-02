#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

// Local storage context only, never an online access decision. Reuse actors for
// the same directory so parallel views cannot bypass their serialization.
@MainActor enum WorkplaceLocalProjectScope {
    private static var scopedScreenplayStores:[String:WorkplaceScreenplayStore] = [:]
    static func screenplayStore(project: WorkplaceLocalProject, subdirectory:String = "ScreenplayAnalysis") -> WorkplaceScreenplayStore {
        let root=project.storageRoot.appendingPathComponent(subdirectory,isDirectory:true)
        let key=root.path+"#"+(project.workspaceContext?.id.uuidString ?? "preview")
        if let store=scopedScreenplayStores[key] {return store}
        let store=WorkplaceScreenplayStore(root:root,authorization:project.workspaceContext?.authorization)
        scopedScreenplayStores[key]=store
        return store
    }
    static func withAccess<T>(project:WorkplaceLocalProject?,operation:@MainActor () async throws -> T) async throws -> T {
        try await WorkplaceStorageOperation.run(context:project?.workspaceContext) {
            if let project,let context=project.workspaceContext {
                let owned=try context.authorization.activeProjectRoot(project.id)
                guard !project.isTrashed,owned.standardizedFileURL == project.storageRoot.standardizedFileURL else{throw WorkplaceLocalProjectError.invalid}
            }
            let value=try await operation()
            try project?.workspaceContext?.check()
            return value
        }
    }
    private static var screenplayStores:[URL:WorkplaceScreenplayStore] = [:]
    private static var folderArchives:[URL:WorkplaceAnalysisFoldersArchive] = [:]
    static func root(projectID:UUID?,registryRoot:URL? = nil) -> URL? {
        projectID.map { WorkplaceLocalProjectArchive.projectRoot($0,root:registryRoot).standardizedFileURL }
    }
    static func screenplayStore(projectID:UUID?,registryRoot:URL? = nil) -> WorkplaceScreenplayStore {
        guard let root = root(projectID:projectID,registryRoot:registryRoot)?.appendingPathComponent("ScreenplayAnalysis",isDirectory:true) else { return .shared }
        if let existing = screenplayStores[root] { return existing }
        let store = WorkplaceScreenplayStore(root:root);screenplayStores[root] = store
        return store
    }
    static func analysisFoldersArchive(projectID:UUID?,registryRoot:URL? = nil) -> WorkplaceAnalysisFoldersArchive {
        guard let root = root(projectID:projectID,registryRoot:registryRoot)?.appendingPathComponent("AnalysisFolders",isDirectory:true) else { return .shared }
        if let existing = folderArchives[root] { return existing }
        let archive = WorkplaceAnalysisFoldersArchive(root:root);folderArchives[root] = archive
        return archive
    }
}
#endif

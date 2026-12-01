#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

struct WorkplaceGenieKnowledgeSnapshot:Sendable {
    let drafts:[WorkplaceScreenplayDraft]
    let reports:[WorkplaceGenieWorkReport]
    let index:WorkplaceProductionKnowledgeIndex
}
@MainActor enum WorkplaceGenieKnowledgeLoader {
    static func load(projectID:UUID?,project:WorkplaceLocalProject?=nil) async throws -> WorkplaceGenieKnowledgeSnapshot {
        if let project,project.id != projectID{throw WorkplaceGenieWorkReportError.wrongProject}
        let sourceStore=project.map{WorkplaceLocalProjectScope.screenplayStore(project:$0)} ?? WorkplaceLocalProjectScope.screenplayStore(projectID:projectID)
        let reportStore=project.map{WorkplaceGenieWorkReportStore(directory:$0.storageRoot.appendingPathComponent("GenieWork",isDirectory:true),projectID:$0.id,authorization:$0.workspaceContext?.authorization)} ?? WorkplaceGenieWorkReportStore.scoped(projectID:projectID)
        let drafts=try await sourceStore.loadDrafts()
        let reports=try await reportStore.loadReports()
        let index=try await Task.detached(priority:.userInitiated) {try WorkplaceProductionKnowledgeIndex.build(projectID:projectID,drafts:drafts,reports:reports)}.value
        try Task.checkCancellation()
        return .init(drafts:drafts,reports:reports,index:index)
    }
}
#endif

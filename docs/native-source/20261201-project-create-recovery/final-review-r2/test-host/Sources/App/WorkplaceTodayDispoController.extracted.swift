#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Combine

@available(iOS 16.0, *)
@MainActor final class WorkplaceTodayDispoController:ObservableObject {
    @Published private(set) var sources:[WorkplaceScreenplayDraft] = []
    @Published private(set) var selection:WorkplaceTodaySelection?
    @Published private(set) var projection:WorkplaceTodayProjection?
    @Published private(set) var loading=false
    @Published private(set) var saving=false
    @Published private(set) var noticeKey:String?
    let projectID:UUID?
    let projectName:String?
    private let project:WorkplaceLocalProject?
    let sourceStore:WorkplaceScreenplayStore
    private let selectionStore:WorkplaceTodaySelectionStore
    let catalog:[WorkplacePrototypeDepartment]
    private var generation=UUID()

    init(projectID:UUID?,projectName:String?,sourceStore:WorkplaceScreenplayStore? = nil,selectionStore:WorkplaceTodaySelectionStore? = nil,project:WorkplaceLocalProject?=nil) {
        self.project=project;self.projectID=project?.id ?? projectID;self.projectName=project?.name ?? projectName
        self.sourceStore=sourceStore ?? project.map{WorkplaceLocalProjectScope.screenplayStore(project:$0)} ?? WorkplaceLocalProjectScope.screenplayStore(projectID:projectID)
        let root=project?.storageRoot ?? WorkplaceLocalProjectScope.root(projectID:projectID)
            ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("CineGeniusDesignPreview",isDirectory:true)
        self.selectionStore=selectionStore ?? WorkplaceTodaySelectionStore(directory:root.appendingPathComponent("TodaySelection",isDirectory:true),projectID:project?.id ?? projectID,authorization:project?.workspaceContext?.authorization)
        if let url=Bundle.main.resourceURL?.appendingPathComponent("public/native-room-scanner/workplace-preview-catalog.json"),
           let data=try? Data(contentsOf:url),let value=try? JSONDecoder().decode(WorkplacePrototypeCatalog.self,from:data),value.version == 1 {
            catalog=value.departments
        } else { catalog=[] }
    }
    var viewBindings:[WorkplaceTodayDepartmentMapping.ViewBinding] {
        catalog.filter{$0.id != $0.departmentID}.map{.init(viewID:$0.id,departmentID:$0.departmentID)}
    }
    private func eligible(_ drafts:[WorkplaceScreenplayDraft])->[WorkplaceScreenplayDraft] {
        drafts.filter{$0.workspace?.productionTemplate == nil && $0.workspace?.callSheets?.isEmpty == false}
    }
    private func build(_ selection:WorkplaceTodaySelection,from drafts:[WorkplaceScreenplayDraft]) throws -> WorkplaceTodayProjection {
        guard let draft=drafts.first(where:{$0.id == selection.sourceDraftID}),draft.document.sha256 == selection.sourceSHA256 else { throw WorkplaceTodayProjection.Failure.sourceMismatch }
        let keys=WorkplaceTodayDepartmentMapping.sourceKeys(for:selection.departmentIDs,bindings:viewBindings)
        let mapped=WorkplaceTodaySelection(sourceDraftID:selection.sourceDraftID,sourceSHA256:selection.sourceSHA256,dayID:selection.dayID,departmentIDs:keys)
        return try WorkplaceTodayProjection.make(draft:draft,selection:mapped)
    }
    func reload() async {
        guard !saving,!loading else { return }
        let run=UUID();generation=run;loading=true;noticeKey=nil;projection=nil;sources=[];selection=nil
        defer {if generation == run {loading=false}}
        do {
            let (confirmed,loaded)=try await WorkplaceLocalProjectScope.withAccess(project:project){
                let confirmed=try await selectionStore.load()
                let loaded=eligible(try await sourceStore.loadDrafts())
                return (confirmed,loaded)
            }
            try Task.checkCancellation();guard generation == run else {return}
            sources=loaded;selection=confirmed
            if let confirmed {
                do {projection=try build(confirmed,from:loaded)}
                catch {noticeKey="wpTodaySelectionUnavailable"}
            }
        } catch is CancellationError { }
        catch {if generation == run {noticeKey="wpTodayLoadFailed";projection=nil;sources=[];selection=nil}}
    }
    func cancelReload() {guard !saving else{return};generation=UUID();loading=false}
    func confirm(_ value:WorkplaceTodaySelection) async -> Bool {
        guard !saving,!loading else{return false}
        let run=UUID();generation=run;saving=true;noticeKey=nil
        defer {saving=false}
        do {
            let (fresh,next)=try await WorkplaceLocalProjectScope.withAccess(project:project){
            _ = try value.validated()
            let fresh=eligible(try await sourceStore.loadDrafts())
            try Task.checkCancellation();guard generation == run else{throw CancellationError()}
            let next=try build(value,from:fresh)
            try await selectionStore.save(value)
            return (fresh,next)
            }
            // The explicit choice is committed now. Do not report a failed save
            // merely because presentation changes after the atomic write.
            sources=fresh;selection=value;projection=next;noticeKey=nil
            return true
        } catch is CancellationError {return false}
        catch {noticeKey="wpTodaySaveFailed";return false}
    }
    func source(_ id:UUID?)->WorkplaceScreenplayDraft? {sources.first{$0.id == id}}
    func sheets(sourceID:UUID?)->[WorkplaceCallSheetDraft] {
        guard let source=source(sourceID) else{return []}
        let days=source.workspace?.days ?? []
        return (source.workspace?.callSheets ?? []).sorted { left,right in
            let a=days.firstIndex(where:{UUID(uuidString:$0.id) == UUID(uuidString:left.dayID)}) ?? Int.max
            let b=days.firstIndex(where:{UUID(uuidString:$0.id) == UUID(uuidString:right.dayID)}) ?? Int.max
            return a == b ? left.dayID < right.dayID:a < b
        }
    }
    func dayTitle(_ sheet:WorkplaceCallSheetDraft,sourceID:UUID?,strings:ScannerStrings)->String {
        guard let days=source(sourceID)?.workspace?.days,let index=days.firstIndex(where:{UUID(uuidString:$0.id) == UUID(uuidString:sheet.dayID)}) else{return strings.text("wpCallMissingDay")}
        return strings.text("wpCallDay",["number":String(index+1)])
    }
}


#endif

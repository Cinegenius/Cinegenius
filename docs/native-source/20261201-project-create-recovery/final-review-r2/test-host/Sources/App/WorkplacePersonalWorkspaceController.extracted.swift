#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import Combine
import Combine

@available(iOS 16.0, *)
@MainActor final class WorkplacePersonalWorkspaceController:ObservableObject {
    @Published private(set) var snapshot:WorkplaceGenieKnowledgeSnapshot?
    @Published private(set) var record:WorkplacePersonalContextStore.Record?
    @Published private(set) var loading=false
    @Published private(set) var saving=false
    @Published private(set) var noticeKey:String?
    @Published private(set) var clock=Date()
    let projectID:UUID?
    let projectName:String?
    let project:WorkplaceLocalProject?
    let contextStore:WorkplacePersonalContextStore
    let catalog:[WorkplacePrototypeDepartment]
    private var generation=UUID()
    init(projectID:UUID?,projectName:String?,contextStore:WorkplacePersonalContextStore? = nil,project:WorkplaceLocalProject?=nil) {
        self.project=project;self.projectID=project?.id ?? projectID;self.projectName=project?.name ?? projectName
        let root=project?.storageRoot ?? WorkplaceLocalProjectScope.root(projectID:projectID) ?? FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("CineGeniusDesignPreview",isDirectory:true)
        self.contextStore=contextStore ?? WorkplacePersonalContextStore(directory:root.appendingPathComponent("PersonalContext",isDirectory:true),projectID:project?.id ?? projectID,authorization:project?.workspaceContext?.authorization)
        if let url=Bundle.main.resourceURL?.appendingPathComponent("public/native-room-scanner/workplace-preview-catalog.json"),let data=try? Data(contentsOf:url),let value=try? JSONDecoder().decode(WorkplacePrototypeCatalog.self,from:data),value.version == 1 {catalog=value.departments} else {catalog=[]}
    }
    var bindings:[WorkplaceTodayDepartmentMapping.ViewBinding] {catalog.filter{$0.id != $0.departmentID}.map{.init(viewID:$0.id,departmentID:$0.departmentID)}}
    func projection(_ mode:WorkplacePersonalProjection.Mode)->WorkplacePersonalProjection? {
        guard let snapshot,let context=record?.context else{return nil}
        return try? WorkplacePersonalProjection.make(index:snapshot.index,context:context,projectID:projectID,mode:mode,clock:clock,departmentBindings:bindings)
    }
    func reload() async {
        guard !loading,!saving else{return}
        let run=UUID();generation=run;loading=true;noticeKey=nil
        defer {if generation == run {loading=false}}
        do {
            let (saved,fresh)=try await WorkplaceLocalProjectScope.withAccess(project:project){
                let saved=try await contextStore.load()
                let fresh=try await WorkplaceGenieKnowledgeLoader.load(projectID:projectID,project:project)
                return (saved,fresh)
            }
            try Task.checkCancellation();guard generation == run else{return}
            record=saved;snapshot=fresh;clock=Date()
        } catch is CancellationError {} catch {
            guard generation == run else{return};snapshot=nil;record=nil;noticeKey="wpPersonalLoadFailed"
        }
    }
    func cancelReload(){guard !saving else{return};generation=UUID();loading=false}
    func refreshClock(){clock=Date()}
    func confirm(_ context:WorkplacePersonalContext) async -> Bool {
        guard !loading,!saving else{return false}
        saving=true;noticeKey=nil;defer{saving=false}
        do {
            let (saved,fresh)=try await WorkplaceLocalProjectScope.withAccess(project:project){
            _ = try context.validated()
            let fresh=try await WorkplaceGenieKnowledgeLoader.load(projectID:projectID,project:project)
            try Task.checkCancellation()
            // Unchanged old pins remain visible as stale. Any newly selected
            // version or person must still exist exactly at confirmation.
            let oldPins=Set(record?.context.sourcePins ?? [])
            for pin in context.sourcePins where !oldPins.contains(pin) {
                guard fresh.index.sources.contains(where:{$0.id == pin.sourceID && $0.fingerprint == pin.fingerprint}) else {throw WorkplacePersonalContextStoreError.conflict}
            }
            let oldLinks=record?.context.personLinks ?? []
            for link in context.personLinks where !oldLinks.contains(link) {
                guard fresh.index.sources.contains(where:{$0.id == link.source.sourceID && $0.fingerprint == link.source.fingerprint}),
                      fresh.index.people.contains(where:{$0.id == link.personID && $0.sourceID == link.source.sourceID}) else{throw WorkplacePersonalContextStoreError.conflict}
            }
            let saved=try await contextStore.save(context,replacing:record?.revision)
            return (saved,fresh)
            }
            record=saved;snapshot=fresh;clock=Date();return true
        } catch is CancellationError {return false}
        catch {noticeKey="wpPersonalSaveFailed";return false}
    }
    func departmentTitle(_ id:String,strings:ScannerStrings)->String {
        if let item=catalog.first(where:{$0.id == id}) {return strings.text(item.nameKey)}
        for draft in snapshot?.drafts ?? [] {
            if let item=draft.workspace?.departments.first(where:{$0.id == id}) {return item.title}
        }
        return strings.text("wpTodaySavedFilter")
    }
    func sourceTitle(_ id:String)->String {snapshot?.index.sources.first{$0.id == id}?.title ?? ""}
}


#endif

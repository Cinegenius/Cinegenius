#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI

@available(iOS 16.0, *)
@MainActor final class WorkplaceShotmakerController:ObservableObject {
    let project:WorkplaceLocalProject
    let accountID:String
    private let archive:ShotmakerArchive
    @Published private(set) var library:ShotmakerLibrary
    @Published private(set) var floors:[SavedFloorPlan]=[]
    @Published private(set) var ready=false
    @Published private(set) var busy=false
    @Published var noticeKey:String?
    private var callerID=""
    private var generation=UUID()
    init(project:WorkplaceLocalProject,accountID:String) {
        self.project=project;self.accountID=accountID
        library = .init(ownerID:accountID,projectID:project.id)
        let authorization=project.workspaceContext?.authorization
        archive=ShotmakerArchive(root:project.storageRoot.appendingPathComponent("Shotmaker",isDirectory:true),ownerID:accountID,projectID:project.id,
            access:{try authorization?.check()},writer:{data,url in
                try authorization?.check()
                try WorkplaceScopedStoreAccess.withWriteAccess(at:url){try PrivatePlanFiles.write(data,to:url)}
            })
    }
    var callerMatches:Bool {callerID == accountID && (project.workspaceContext?.accountID == accountID || project.workspaceContext == nil)}
    func setCaller(_ value:String) {if value != callerID {lock();callerID=value}}
    func lock() {generation=UUID();library = .init(ownerID:accountID,projectID:project.id);floors=[];ready=false;busy=false;noticeKey=nil}
    func reload()async {
        guard !busy,callerMatches else{return}
        let run=UUID();generation=run;busy=true
        defer{if generation == run{busy=false}}
        do {
            let values=try await WorkplaceLocalProjectScope.withAccess(project:project) {
                guard self.callerMatches else{throw CancellationError()}
                let lib=try await self.archive.load()
                var plans:[SavedFloorPlan]=[],floorFailed=false
                do{plans=try await PlanArchive(root:self.project.storageRoot.appendingPathComponent("FloorPlans",isDirectory:true)).list()}
                catch is CancellationError{throw CancellationError()}catch{floorFailed=true}
                return (lib,plans.filter{$0.ownerID == self.accountID && $0.locationID == nil},floorFailed)
            }
            guard generation == run,callerMatches,!Task.isCancelled else{return}
            library=values.0;floors=values.1;ready=true;noticeKey=values.2 ? "smFloorUnavailable":nil
        }catch is CancellationError {}catch {if generation == run{noticeKey="loadFailed"}}
    }
    @discardableResult func save(_ document:ShotmakerDocument,replacing expected:ShotmakerDocument? = nil)async->Bool {
        await change { library in
            let current=library.documents.first{$0.id == document.id}
            if current == document{return}
            guard current == expected else{throw PlanError.conflict}
            try library.put(document)
        }
    }
    @discardableResult func remove(_ document:ShotmakerDocument)async->Bool {
        await change {library in
            guard library.documents.first(where:{$0.id == document.id}) == document else{throw PlanError.conflict}
            try library.remove(document.id)
        }
    }
    private func change(_ operation:(inout ShotmakerLibrary)throws->Void)async->Bool {
        guard ready,!busy,callerMatches else{return false}
        let run=generation,expected=library;busy=true
        defer{if generation == run{busy=false}}
        do {
            var proposed=expected;try operation(&proposed)
            let confirmed=try await WorkplaceLocalProjectScope.withAccess(project:project) {
                guard self.generation == run,self.callerMatches else{throw CancellationError()}
                return try await self.archive.commit(proposed,replacing:expected)
            }
            guard generation == run,callerMatches,!Task.isCancelled else{return false}
            library=confirmed;noticeKey=nil;return true
        }catch is CancellationError {return false}catch {if generation == run{noticeKey = error as? PlanError == .conflict ? "smConflict":"saveFailed"};return false}
    }
    func currentFloor(_ id:UUID)async throws->SavedFloorPlan {
        guard callerMatches else{throw CancellationError()}
        return try await WorkplaceLocalProjectScope.withAccess(project:project) {
            let record=try await PlanArchive(root:self.project.storageRoot.appendingPathComponent("FloorPlans",isDirectory:true)).load(id:id)
            guard self.callerMatches,record.ownerID == self.accountID,record.locationID == nil else{throw PlanError.invalidArchive}
            return record
        }
    }
}
#endif

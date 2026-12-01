import XCTest
import CryptoKit
@testable import App

/// Prepared, not executed. Actual App actors/models only; all bytes/paths synthetic.
final class WorkplacePermanentLocalDeletionTests:XCTestCase {
    private struct Fixture {
        let support:URL;let registry:URL;let account:String;let key:String
        let first:WorkplaceLocalProject;let second:WorkplaceLocalProject;let authorization:WorkplaceStorageAuthorization
        var service:WorkplacePermanentLocalDeletion {WorkplacePermanentLocalDeletion(registryRoot:registry,applicationSupport:support,accountID:account,authorization:authorization)}
        func project(_ id:UUID)->URL {registry.appendingPathComponent("data/"+id.uuidString,isDirectory:true)}
        func sibling(_ name:String,_ id:UUID)->URL{registry.deletingLastPathComponent().appendingPathComponent(name+"/"+id.uuidString,isDirectory:true)}
    }
    private func write(_ data:Data,_ path:URL)throws{try PrivatePlanFiles.directory(path.deletingLastPathComponent());try PrivatePlanFiles.write(data,to:path)}
    private func fixture(trashed:Bool=false)throws->Fixture {
        let support=FileManager.default.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent("cg-delete-current-"+UUID().uuidString,isDirectory:true)
        let account="synthetic-delete-test",key=WorkplaceSmallTeamsArchive.key(account)
        let registry=support.appendingPathComponent("CineGeniusAccountWorkspace/"+key+"/LocalProjects",isDirectory:true)
        let now=Date(timeIntervalSince1970:1_800_000_000)
        let first=WorkplaceLocalProject(id:UUID(),name:"Synthetic A",company:"",createdAt:now,updatedAt:now,trashedAt:trashed ? now:nil)
        let second=WorkplaceLocalProject(id:UUID(),name:"Synthetic B",company:"",createdAt:now,updatedAt:now)
        var index=WorkplaceLocalProjectIndex();index.projects=[first,second];index.currentProjectID=trashed ? nil:first.id
        try write(JSONEncoder().encode(index),registry.appendingPathComponent("projects-v1.json"))
        let authorization=WorkplaceStorageAuthorization();authorization.configureDeletionRegistry(registry);try authorization.resume(authorization.generation())
        let f=Fixture(support:support,registry:registry,account:account,key:key,first:first,second:second,authorization:authorization)
        for project in [first,second]{try write(Data(project.name.utf8),f.project(project.id).appendingPathComponent("Workspace/synthetic.txt"))}
        return f
    }
    private func seedContinuity(_ f:Fixture,project:UUID,oldEnvelope:Bool=false)throws {
        let seriesID=UUID(),storageID=UUID(),photoID=UUID(),now=Date(timeIntervalSince1970:1_800_000_000)
        let original=Data("SYNTHETIC ORIGINAL BYTES".utf8),thumb=Data("SYNTHETIC THUMBNAIL BYTES".utf8)
        func hash(_ data:Data)->String{SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
        var index=WorkplaceContinuityIndex(accountKey:f.key,projectID:project)
        index.series=[.init(id:seriesID,projectID:project,title:"Synthetic",departmentID:"kostuem",scene:"12A",subject:"Mara",notes:"",createdAt:now,updatedAt:now,episode:nil,sceneReference:nil,teamDestination:nil,folderID:nil)]
        index.photos=[.init(id:photoID,seriesID:seriesID,ordinal:1,capturedAt:nil,captureLocalDateTime:nil,captureUTCOffsetMinutes:nil,captureSource:.unknown,importedAt:now,originalFilename:"synthetic.jpg",utType:"public.jpeg",mime:"image/jpeg",sha256:hash(original),byteCount:original.count,pixelWidth:1,pixelHeight:1,orientation:1,storageID:storageID,thumbnailSHA256:hash(thumb),thumbnailByteCount:thumb.count,caption:"Synthetic caption")];index.nextOrdinal=2
        XCTAssertTrue(index.valid)
        var data=try JSONEncoder().encode(index)
        if oldEnvelope{var raw=try XCTUnwrap(JSONSerialization.jsonObject(with:data) as? [String:Any]);for key in ["requiredFeatures","deletedCategoryIDs","deletedFolderIDs","deletedSeriesIDs","deletedPhotoIDs"]{raw.removeValue(forKey:key)};data=try JSONSerialization.data(withJSONObject:raw)}
        let base=f.sibling("Continuity",project)
        try write(data,base.appendingPathComponent("index-v1.json"))
        try write(original,base.appendingPathComponent("objects/"+storageID.uuidString.lowercased()+"/original"))
        try write(thumb,base.appendingPathComponent("objects/"+storageID.uuidString.lowercased()+"/thumbnail.jpg"))
        let orphan=UUID().uuidString.lowercased();try write(Data("orphan original".utf8),base.appendingPathComponent("objects/"+orphan+"/original"))
        let queue=f.sibling("ContinuityTransfers",project),payload=UUID().uuidString.lowercased()
        let transfer=WorkplaceContinuityTransferIndex(accountKey:f.key,projectID:project)
        try write(JSONEncoder().encode(transfer),queue.appendingPathComponent("index-v1.json"))
        try write(Data("orphan local queue payload".utf8),queue.appendingPathComponent("objects/"+payload+"/payload"))
    }
    func testFullProjectAlsoRemovesContinuityAndTransferSiblingsOnlyForSelectedID()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        try seedContinuity(f,project:f.first.id,oldEnvelope:true);try seedContinuity(f,project:f.second.id)
        let other=f.sibling("Continuity",f.second.id).appendingPathComponent("index-v1.json"),before=try Data(contentsOf:other)
        let personal=f.support.appendingPathComponent("CineGeniusAccountFloorPlans/"+f.key+"/personal.json");try write(Data("PERSONAL".utf8),personal)
        let service=f.service,preview=try await service.previewProject(f.first,replacing:0)
        XCTAssertEqual(preview.photoCount,1);XCTAssertGreaterThan(preview.fileCount,4)
        try await service.perform(preview)
        for root in [f.project(f.first.id),f.sibling("Continuity",f.first.id),f.sibling("ContinuityTransfers",f.first.id)]{XCTAssertFalse(FileManager.default.fileExists(atPath:root.path))}
        XCTAssertEqual(try Data(contentsOf:other),before);XCTAssertEqual(try Data(contentsOf:personal),Data("PERSONAL".utf8))
        let index=try JSONDecoder().decode(WorkplaceLocalProjectIndex.self,from:Data(contentsOf:f.registry.appendingPathComponent("projects-v1.json")))
        XCTAssertEqual(index.projects.map(\.id),[f.second.id]);XCTAssertNil(index.currentProjectID);XCTAssertEqual(index.version,2);XCTAssertEqual(index.requiredFeatures,["permanent-work-delete-v1"])
        XCTAssertThrowsError(try LocalWorkDeletionFence.withProjectAccess(registry:f.registry,projectID:f.first.id){})
        let outcome=try await service.outcome(preview);XCTAssertEqual(outcome,.completed)
    }
    func testChangedSnapshotDoesNotAcceptIntent()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let service=f.service,preview=try await service.previewProject(f.first,replacing:0)
        try write(Data("CHANGED".utf8),f.project(f.first.id).appendingPathComponent("Workspace/synthetic.txt"))
        do{try await service.perform(preview);XCTFail("Changed scope was deleted")}catch{}
        XCTAssertFalse(FileManager.default.fileExists(atPath:LocalWorkDeletionFence.projectIntent(f.registry,f.first.id).path))
    }
    func testHistoricalTrashNeverAutomaticallyPurged()async throws {
        let f=try fixture(trashed:true);defer{try? FileManager.default.removeItem(at:f.support)}
        try await f.service.resumePending()
        do{_ = try await f.service.previewProject(f.first,replacing:0);XCTFail("Historical trash was adopted")}catch{}
        XCTAssertTrue(FileManager.default.fileExists(atPath:f.project(f.first.id).path))
    }
    func testUnscopedLegacyReportBlocksBeforeIntent()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        try PrivatePlanFiles.directory(f.support.appendingPathComponent("CineGeniusDesignPreview/GenieWork/"+f.first.id.uuidString,isDirectory:true))
        do{_ = try await f.service.previewProject(f.first,replacing:0);XCTFail("Unproven namespace accepted")}catch{}
        XCTAssertFalse(FileManager.default.fileExists(atPath:LocalWorkDeletionFence.projectIntent(f.registry,f.first.id).path))
    }
    func testUnknownProjectChildBlocksWithoutDeletion()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        try write(Data("unknown future feature".utf8),f.project(f.first.id).appendingPathComponent("UnknownFuture/private.bin"))
        do{_ = try await f.service.previewProject(f.first,replacing:0);XCTFail("Unknown path accepted")}catch{}
        XCTAssertTrue(FileManager.default.fileExists(atPath:f.project(f.first.id).path))
    }
    func testDocumentDeletionPreservesOtherOriginal()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let store=WorkplaceScreenplayStore(root:f.project(f.first.id).appendingPathComponent("ScreenplayAnalysis",isDirectory:true),authorization:f.authorization)
        let a=try await store.importText(text:"Synthetic A",title:"A",documentType:.callSheet),b=try await store.importText(text:"Synthetic B",title:"B",documentType:.callSheet)
        let before=try await store.readOriginal(id:b.id),service=f.service,preview=try await service.previewDocument(a,projectID:f.first.id,replacing:0)
        try await service.perform(preview)
        let kept=try await store.readOriginal(id:b.id);XCTAssertEqual(kept,before)
        do{_ = try await store.readOriginal(id:a.id);XCTFail("Deleted source readable")}catch{}
    }
    #if SCREENPLAY_MODEL_TESTS
    private enum Injected:Error {case stop}
    func testInterruptedDeletionResumesOnlyItsApprovedManifest()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        try seedContinuity(f,project:f.first.id)
        let service=f.service,preview=try await service.previewProject(f.first,replacing:0)
        await service.setTestCheckpoint{if $0=="afterProjectEntry"{throw Injected.stop}}
        do{try await service.perform(preview);XCTFail("Injected interruption ignored")}catch{}
        let state=try await f.service.outcome(preview);XCTAssertEqual(state,.pending)
        try await f.service.resumePending();try await f.service.resumePending()
        let complete=try await f.service.outcome(preview);XCTAssertEqual(complete,.completed)
        XCTAssertFalse(FileManager.default.fileExists(atPath:f.sibling("Continuity",f.first.id).path))
    }
    func testNewFileAfterAcceptedIntentIsNeverSweptIntoRetry()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let service=f.service,preview=try await service.previewProject(f.first,replacing:0)
        await service.setTestCheckpoint{if $0=="afterIntent"{throw Injected.stop}}
        do{try await service.perform(preview);XCTFail("Injected interruption ignored")}catch{}
        let foreign=f.project(f.first.id).appendingPathComponent("Workspace/not-approved.txt")
        try Data("NOT APPROVED".utf8).write(to:foreign)
        do{try await f.service.resumePending();XCTFail("Unexpected file was deleted")}catch{}
        XCTAssertEqual(try Data(contentsOf:foreign),Data("NOT APPROVED".utf8))
        let state=try await f.service.outcome(preview);XCTAssertEqual(state,.pending)
    }
    func testRegrantCannotReviveOldDeletionGeneration()async throws {
        let f=try fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let service=f.service,preview=try await service.previewProject(f.first,replacing:0),gate=f.authorization
        await service.setTestCheckpoint{if $0=="afterIntent"{gate.suspend();try gate.resume(gate.generation())}}
        do{try await service.perform(preview);XCTFail("New grant revived old delete task")}catch{}
        XCTAssertTrue(FileManager.default.fileExists(atPath:f.project(f.first.id).path))
        let state=try await f.service.outcome(preview);XCTAssertEqual(state,.pending)
        try await f.service.resumePending()
        let complete=try await f.service.outcome(preview);XCTAssertEqual(complete,.completed)
    }
    #endif
}

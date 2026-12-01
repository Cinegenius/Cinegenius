import XCTest
import RoomScannerCore
@testable import App

/// Synthetic App-host probes. Prepared only; no provider, camera, or user archive.
@MainActor final class WorkplaceProjectFactoryRepairTests:XCTestCase {
    private struct Fixture {
        let support:URL;let context:WorkplaceWorkspaceContext;let project:WorkplaceLocalProject;let catalog:URL
        var legacy:URL{support.appendingPathComponent("CineGeniusDesignPreview/LocalProjects/data/"+project.id.uuidString,isDirectory:true)}
    }
    private func write(_ data:Data,to path:URL)throws {
        try FileManager.default.createDirectory(at:path.deletingLastPathComponent(),withIntermediateDirectories:true)
        try data.write(to:path)
    }
    private func fixture()async throws->Fixture {
        let support=FileManager.default.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent("cg-factory-repair-"+UUID().uuidString,isDirectory:true)
        let account=try JSONDecoder().decode(WorkplaceAccount.self,from:Data(#"{"accountID":"user_FactoryRepair","locations":[],"limited":false}"#.utf8))
        let context=WorkplaceWorkspaceContext(accountID:account.accountID,applicationSupport:support,access:{account},isCurrent:{true},verifiedAccount:account)
        let now=Date(timeIntervalSince1970:1_800_000_000)
        let project=WorkplaceLocalProject(id:UUID(),name:"Synthetic account project",company:"",createdAt:now,updatedAt:now,workspaceContext:context)
        var index=WorkplaceLocalProjectIndex();index.projects=[project];index.currentProjectID=project.id
        try write(JSONEncoder().encode(index),to:context.registryRoot.appendingPathComponent("projects-v1.json"))
        let catalog=support.appendingPathComponent("synthetic-catalog.json")
        try write(Data(#"{"version":1,"departments":[{"id":"licht","departmentID":"licht","nameKey":"wpDeptLicht","symbol":"lightbulb","aliases":[]}]}"#.utf8),to:catalog)
        _ = try await context.authorize()
        return .init(support:support,context:context,project:project,catalog:catalog)
    }
    func testTypedWorkspaceSavesOnlyToItsExistingAccountProject()async throws {
        let f=try await fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let model=WorkplacePrototypeStore(catalogURL:f.catalog,project:f.project)
        await model.load()
        let saved=await model.saveNote(id:nil,title:"Synthetic note",text:"Account scoped")
        XCTAssertTrue(saved)
        let path=f.project.storageRoot.appendingPathComponent("Workspace/state-v1.json")
        let state=try JSONDecoder().decode(WorkplacePrototypeState.self,from:Data(contentsOf:path))
        XCTAssertEqual(state.notes.map(\.title),["Synthetic note"])
        XCTAssertFalse(FileManager.default.fileExists(atPath:f.legacy.path))
    }
    func testInventedProjectIDWithRealContextDoesNotCreateAnArchive()async throws {
        let f=try await fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        var absent=f.project
        absent=WorkplaceLocalProject(id:UUID(),name:absent.name,company:"",createdAt:absent.createdAt,updatedAt:absent.updatedAt,workspaceContext:f.context)
        let model=WorkplacePrototypeStore(catalogURL:f.catalog,project:absent)
        await model.load()
        let saved=await model.saveNote(id:nil,title:"Must fail",text:"")
        XCTAssertFalse(saved)
        XCTAssertFalse(FileManager.default.fileExists(atPath:absent.storageRoot.path))
    }
    func testTypedPersonalContextUsesSameAccountNamespace()async throws {
        let f=try await fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let model=WorkplacePersonalWorkspaceController(projectID:f.project.id,projectName:f.project.name,project:f.project)
        await model.reload()
        let profile=WorkplacePersonalContext(profileID:UUID(),displayName:"Synthetic",functionText:nil,departmentIDs:["licht"],timeZoneID:nil,sourcePins:[],personLinks:[],confirmedAt:Date())
        let saved=await model.confirm(profile)
        XCTAssertTrue(saved)
        XCTAssertTrue(FileManager.default.fileExists(atPath:f.project.storageRoot.appendingPathComponent("PersonalContext/personal-context-v1.json").path))
        XCTAssertFalse(FileManager.default.fileExists(atPath:f.legacy.path))
    }
    func testOldTaskCannotWriteAfterSameAccountRegrant()async throws {
        let f=try await fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let store=WorkplacePersonalContextStore(directory:f.project.storageRoot.appendingPathComponent("PersonalContext"),projectID:f.project.id,authorization:f.context.authorization)
        let profile=WorkplacePersonalContext(profileID:UUID(),displayName:"Before",functionText:nil,departmentIDs:[],timeZoneID:nil,sourcePins:[],personLinks:[],confirmedAt:Date())
        let first=try await WorkplaceLocalProjectScope.withAccess(project:f.project){try await store.save(profile,replacing:nil)}
        let path=f.project.storageRoot.appendingPathComponent("PersonalContext/personal-context-v1.json"),before=try Data(contentsOf:path)
        let old=WorkplaceStorageOperation.Ticket(authorization:f.context.authorization,generation:f.context.authorization.generation())
        f.context.authorization.suspend();try f.context.authorization.resume(f.context.authorization.generation())
        do {
            _ = try await WorkplaceStorageOperation.$ticket.withValue(old){var next=profile;next.displayName="Rejected";return try await store.save(next,replacing:first.revision)}
            XCTFail("Old task wrote after regrant")
        }catch is CancellationError{}catch{XCTFail("Unexpected error: \(error)")}
        XCTAssertEqual(try Data(contentsOf:path),before)
    }
    func testOpeningUnprovenLegacyLibrariesDoesNotCreateDataDirectories()async throws {
        let f=try await fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let documents=f.legacy.appendingPathComponent("DocumentsLibrary"),analysis=f.legacy.appendingPathComponent("AnalysisFolders"),scripts=f.legacy.appendingPathComponent("ScreenplayAnalysis")
        let library=try await WorkplacePrototypeDocumentsStore(directory:documents).load()
        let folders=try await WorkplaceAnalysisFoldersArchive(root:analysis).load()
        let drafts=try await WorkplaceScreenplayStore(root:scripts).loadDrafts()
        XCTAssertTrue(library.records.isEmpty);XCTAssertTrue(folders.folders.isEmpty);XCTAssertTrue(drafts.isEmpty)
        for path in [documents,analysis,scripts]{XCTAssertFalse(FileManager.default.fileExists(atPath:path.path))}
    }
    func testExistingUnprovenDocumentIndexRemainsReadableWithoutExportDirectory()async throws {
        let f=try await fixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let root=f.legacy.appendingPathComponent("DocumentsLibrary"),index=root.appendingPathComponent("index-v1.json")
        try FileManager.default.createDirectory(at:root.appendingPathComponent("originals"),withIntermediateDirectories:true)
        let bytes=try JSONEncoder().encode(WorkplacePrototypeDocumentsIndex())
        try write(bytes,to:index)
        let loaded=try await WorkplacePrototypeDocumentsStore(directory:root).load()
        XCTAssertTrue(loaded.records.isEmpty);XCTAssertEqual(try Data(contentsOf:index),bytes)
        XCTAssertFalse(FileManager.default.fileExists(atPath:root.appendingPathComponent("exports").path))
    }
}

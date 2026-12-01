import XCTest
import CryptoKit
import Darwin
@testable import App

final class RelocatedProjectRegistryTests:XCTestCase {
    private enum Injected:Error {case stop}
    @MainActor private struct Fixture {
        let support:URL;let account:WorkplaceAccount;let context:WorkplaceWorkspaceContext
        let removed:WorkplaceLocalProject;let kept:WorkplaceLocalProject
        var registry:URL {context.registryRoot}
        var service:WorkplacePermanentLocalDeletion {WorkplacePermanentLocalDeletion(registryRoot:registry,applicationSupport:support,accountID:account.accountID,authorization:context.authorization)}
        var marker:URL {LocalWorkDeletionFence.projectIntent(registry,removed.id)}
        var payload:URL {context.projectRoot(kept.id).appendingPathComponent("Workspace/kept.txt")}
    }
    @MainActor private func context(_ support:URL,account:WorkplaceAccount)->WorkplaceWorkspaceContext {
        WorkplaceWorkspaceContext(accountID:account.accountID,applicationSupport:support,access:{account},isCurrent:{true},verifiedAccount:account,presentationVisible:{true})
    }
    private func newRoot()->URL {FileManager.default.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent("cg-registry-relocation-"+UUID().uuidString,isDirectory:true)}
    @MainActor private func fixture(finalize:Bool=true)async throws->Fixture {
        let support=newRoot();try FileManager.default.createDirectory(at:support,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        let account=WorkplaceAccount(accountID:"user_RegistryRelocationSynthetic",locations:[],limited:false),c=context(support,account:account)
        try await c.authorize();let archive=c.projectsArchive;var index=try await archive.load();let now=Date()
        let gone=WorkplaceLocalProject(id:UUID(),name:"Synthetic removed",company:"",createdAt:now,updatedAt:now)
        let kept=WorkplaceLocalProject(id:UUID(),name:"Synthetic retained",company:"",createdAt:now,updatedAt:now)
        index.projects=[gone,kept]
        _ = try await WorkplaceStorageOperation.run(context:c){try await archive.save(index,replacing:0)}
        let f=Fixture(support:support,account:account,context:c,removed:gone,kept:kept)
        for id in [gone.id,kept.id] {
            let url=c.projectRoot(id).appendingPathComponent("Workspace/kept.txt")
            try PrivatePlanFiles.directory(url.deletingLastPathComponent());try PrivatePlanFiles.write(Data("SYNTHETIC PAYLOAD".utf8),to:url)
        }
        if finalize {
            let service=f.service,preview=try await service.previewProject(gone,replacing:1)
            try await service.perform(preview)
        }
        return f
    }
    @MainActor private func relocatedFixture()async throws->Fixture {
        let original=try await fixture();defer{try? FileManager.default.removeItem(at:original.support)}
        let support=newRoot();try FileManager.default.copyItem(at:original.support,to:support)
        let c=context(support,account:original.account);try await c.authorize()
        return Fixture(support:support,account:original.account,context:c,removed:original.removed,kept:original.kept)
    }
    private func raw(_ path:URL)throws->[String:Any] {try XCTUnwrap(JSONSerialization.jsonObject(with:Data(contentsOf:path)) as? [String:Any])}
    private func rewrite(_ value:[String:Any],to path:URL)throws {try JSONSerialization.data(withJSONObject:value,options:.sortedKeys).write(to:path)}
    @MainActor private func rejects(_ f:Fixture,file:StaticString=#filePath,line:UInt=#line)async {
        do {try await f.service.resumePending();XCTFail("Unsafe ledger accepted",file:file,line:line)}catch{}
    }
    @MainActor func testNative19ControllerFailsThenCurrentControllerLoadsCreatesAndReloadsWithoutMarkerMutation()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let before=try Data(contentsOf:f.marker),payload=try Data(contentsOf:f.payload)
        let old=Native19ProjectsController(archive:f.context.projectsArchive,context:f.context)
        await old.load();XCTAssertTrue(old.ready);XCTAssertFalse(old.canSaveReady)
        let current=WorkplaceLocalProjectsController(archive:f.context.projectsArchive,context:f.context)
        await current.load();XCTAssertEqual(current.loadState,.loaded);XCTAssertTrue(current.canSaveReady);XCTAssertEqual(current.projects.map(\.id),[f.kept.id])
        XCTAssertTrue(current.canDisplayLoadedProjects)
        let made=await current.create(name:"New independent project",company:"",startsAt:nil,endsAt:nil,makeCurrent:false)
        XCTAssertNotNil(made);await current.load();XCTAssertEqual(current.projects.count,2)
        XCTAssertEqual(try Data(contentsOf:f.marker),before);XCTAssertEqual(try Data(contentsOf:f.payload),payload)
        XCTAssertThrowsError(try LocalWorkDeletionFence.withProjectAccess(registry:f.registry,projectID:f.removed.id){})
        var index=try await f.context.projectsArchive.load();index.projects.append(f.removed)
        do{_ = try await f.context.projectsArchive.save(index,replacing:index.revision);XCTFail("Deleted UUID was recreated")}catch{}
    }
    @MainActor func testForeignNamespaceGivesOnlyADenyAndNeverReplayAuthority()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        var value=try raw(f.marker);value["namespace"]=String(repeating:"f",count:64);try rewrite(value,to:f.marker)
        let before=try Data(contentsOf:f.marker);try await f.service.resumePending()
        XCTAssertEqual(try Data(contentsOf:f.marker),before)
        XCTAssertThrowsError(try LocalWorkDeletionFence.withProjectAccess(registry:f.registry,projectID:f.removed.id){})
        let c=WorkplaceLocalProjectsController(archive:f.context.projectsArchive,context:f.context);await c.load();XCTAssertTrue(c.canSaveReady)
        XCTAssertEqual(c.projects.map(\.id),[f.kept.id])
    }
    @MainActor func testForeignAccountCopyCannotExposeItsOtherProjectsOrReuseTheMarkerID()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let support=newRoot();defer{try? FileManager.default.removeItem(at:support)}
        try FileManager.default.createDirectory(at:support,withIntermediateDirectories:true)
        let other=WorkplaceAccount(accountID:"user_OtherRegistrySynthetic",locations:[],limited:false),c=context(support,account:other)
        try await c.authorize();var index=try await c.projectsArchive.load();let now=Date()
        let own=WorkplaceLocalProject(id:UUID(),name:"Only this account",company:"",createdAt:now,updatedAt:now);index.projects=[own]
        _ = try await c.projectsArchive.save(index,replacing:0)
        let marker=LocalWorkDeletionFence.projectIntent(c.registryRoot,f.removed.id)
        try FileManager.default.createDirectory(at:marker.deletingLastPathComponent(),withIntermediateDirectories:true)
        let bytes=try Data(contentsOf:f.marker);try bytes.write(to:marker)
        let controller=WorkplaceLocalProjectsController(archive:c.projectsArchive,context:c);await controller.load()
        XCTAssertTrue(controller.canSaveReady);XCTAssertEqual(controller.projects.map(\.id),[own.id])
        XCTAssertFalse(FileManager.default.fileExists(atPath:c.projectRoot(f.kept.id).path))
        XCTAssertEqual(try Data(contentsOf:marker),bytes)
        XCTAssertThrowsError(try LocalWorkDeletionFence.withProjectAccess(registry:c.registryRoot,projectID:f.removed.id){})
    }
    @MainActor func testRelocatedPendingStillCannotReplayUnderANewRoot()async throws {
        let original=try await fixture(finalize:false);defer{try? FileManager.default.removeItem(at:original.support)}
        let service=original.service,preview=try await service.previewProject(original.removed,replacing:1)
        await service.setTestCheckpoint{if $0=="afterIntent"{throw Injected.stop}}
        do{try await service.perform(preview);XCTFail("Interruption ignored")}catch{}
        let support=newRoot();defer{try? FileManager.default.removeItem(at:support)}
        try FileManager.default.copyItem(at:original.support,to:support);let c=context(support,account:original.account);try await c.authorize()
        let moved=Fixture(support:support,account:original.account,context:c,removed:original.removed,kept:original.kept)
        let marker=try Data(contentsOf:moved.marker),payload=try Data(contentsOf:moved.payload)
        await rejects(moved);XCTAssertEqual(try Data(contentsOf:moved.marker),marker);XCTAssertEqual(try Data(contentsOf:moved.payload),payload)
    }
    @MainActor func testIncompleteUnknownOrNonProjectMarkersFailClosed()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let original=try raw(f.marker),kept=try Data(contentsOf:f.payload)
        let mutations:[[String:Any]]=[
            ["cleanupVerified":false],["completed":false],["libraryRecordIDs":[]],["libraryStorageIDs":[]],
            ["requiredFeatures":["future"]],["unexpected":true],["namespace":"unproven"],
            ["planID":UUID().uuidString,"planSHA256":String(repeating:"a",count:64)],
            ["kind":"document","documentID":UUID().uuidString],["kind":"library","documentID":UUID().uuidString]
        ]
        for mutation in mutations {
            var changed=original;mutation.forEach{changed[$0.key]=$0.value};try rewrite(changed,to:f.marker)
            let before=try Data(contentsOf:f.marker);await rejects(f)
            XCTAssertEqual(try Data(contentsOf:f.marker),before);XCTAssertEqual(try Data(contentsOf:f.payload),kept)
        }
    }
    @MainActor func testEmptyReappearedDirectoriesAndTrashedIndexEntriesAreConflicts()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        for base in [f.context.projectRoot(f.removed.id),f.registry.deletingLastPathComponent().appendingPathComponent("Continuity/"+f.removed.id.uuidString),f.registry.deletingLastPathComponent().appendingPathComponent("ContinuityTransfers/"+f.removed.id.uuidString)] {
            try FileManager.default.createDirectory(at:base,withIntermediateDirectories:true);await rejects(f);try FileManager.default.removeItem(at:base)
        }
        let path=f.registry.appendingPathComponent("projects-v1.json");var index=try JSONDecoder().decode(WorkplaceLocalProjectIndex.self,from:Data(contentsOf:path))
        var reappeared=f.removed;reappeared.trashedAt=Date();index.projects.append(reappeared);try JSONEncoder().encode(index).write(to:path)
        await rejects(f)
    }
    @MainActor func testLinksAndUnreadableOrNonDirectoryAncestorsAreNotAbsence()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let data=try Data(contentsOf:f.marker),target=f.support.appendingPathComponent("marker-original")
        try FileManager.default.moveItem(at:f.marker,to:target);try FileManager.default.createSymbolicLink(at:f.marker,withDestinationURL:target);await rejects(f)
        try FileManager.default.removeItem(at:f.marker);try FileManager.default.linkItem(at:target,to:f.marker);await rejects(f)
        try FileManager.default.removeItem(at:f.marker);try FileManager.default.removeItem(at:target);try data.write(to:f.marker)
        let ancestor=f.registry.deletingLastPathComponent().appendingPathComponent("ContinuityTransfers")
        try Data("not a directory".utf8).write(to:ancestor);await rejects(f);try FileManager.default.removeItem(at:ancestor)
        try FileManager.default.createDirectory(at:ancestor,withIntermediateDirectories:false)
        try FileManager.default.setAttributes([.posixPermissions:0o000],ofItemAtPath:ancestor.path)
        if getuid() != 0 {await rejects(f)}
        try FileManager.default.setAttributes([.posixPermissions:0o700],ofItemAtPath:ancestor.path)
    }
    @MainActor func testPreviewRootCannotUseTheDenyOnlyException()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let preview=f.support.appendingPathComponent("CineGeniusDesignPreview/LocalProjects",isDirectory:true)
        try FileManager.default.createDirectory(at:preview.appendingPathComponent(".permanent-deletions"),withIntermediateDirectories:true)
        try Data(contentsOf:f.marker).write(to:LocalWorkDeletionFence.projectIntent(preview,f.removed.id))
        let service=WorkplacePermanentLocalDeletion(registryRoot:preview,applicationSupport:f.support,accountID:f.account.accountID,authorization:f.context.authorization)
        do{try await service.resumePending();XCTFail("Preview got current-account recovery capability")}catch{}
    }
    @MainActor func testExistingReferencesBlockWithoutRewritingThem()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let key=WorkplaceSmallTeamsArchive.key(f.account.accountID),base=f.support.appendingPathComponent("CineGeniusSmallTeams/"+key,isDirectory:true)
        try FileManager.default.createDirectory(at:base,withIntermediateDirectories:true)
        var index=WorkplaceSmallTeamFoldersIndex(accountKey:key)
        index.personalLinks=[.init(projectID:f.removed.id,documentID:UUID(),kind:.dispo,title:"Synthetic reference",linkedAt:Date())]
        XCTAssertTrue(index.valid);let path=base.appendingPathComponent("personal-folders-v1.json"),bytes=try JSONEncoder().encode(index);try bytes.write(to:path)
        await rejects(f);XCTAssertEqual(try Data(contentsOf:path),bytes)
    }
    @MainActor func testActiveExportAndRevokedGenerationNeverGainRecoveryAccess()async throws {
        let f=try await relocatedFixture();defer{try? FileManager.default.removeItem(at:f.support)}
        let lease=WorkplaceContinuityExportSessions.open(accountKey:WorkplaceSmallTeamsArchive.key(f.account.accountID),projectID:f.removed.id,seriesID:UUID())
        await rejects(f);lease.release()
        let c=WorkplaceLocalProjectsController(archive:f.context.projectsArchive,context:f.context)
        await c.load();XCTAssertTrue(c.canDisplayLoadedProjects)
        f.context.suspend();XCTAssertFalse(c.canDisplayLoadedProjects)
        do{try await f.service.resumePending();XCTFail("Revoked generation accepted")}catch{}
        try await f.context.authorize()
        for _ in 0..<50 {
            if c.canDisplayLoadedProjects {break}
            try await Task.sleep(nanoseconds:10_000_000)
        }
        XCTAssertTrue(c.canDisplayLoadedProjects)
        XCTAssertEqual(c.projects.map(\.id),[f.kept.id])
    }
    @MainActor func testMixedPendingAndInvalidLedgersHaveNoPayloadEffectsInEitherSortOrder()async throws {
        for id in [UUID(uuidString:"00000000-0000-4000-8000-000000000001")!,UUID(uuidString:"FFFFFFFF-FFFF-4FFF-8FFF-FFFFFFFFFFFF")!] {
            let f=try await fixture(finalize:false);defer{try? FileManager.default.removeItem(at:f.support)}
            let service=f.service,preview=try await service.previewProject(f.removed,replacing:1)
            await service.setTestCheckpoint{if $0=="afterIntent"{throw Injected.stop}}
            do{try await service.perform(preview);XCTFail("Interruption ignored")}catch{}
            let indexPath=f.registry.appendingPathComponent("projects-v1.json"),target=f.context.projectRoot(f.removed.id).appendingPathComponent("Workspace/kept.txt")
            let index=try Data(contentsOf:indexPath),payload=try Data(contentsOf:target),pending=try Data(contentsOf:f.marker)
            let invalid:[String:Any]=["version":2,"requiredFeatures":["future"],"namespace":String(repeating:"a",count:64),"kind":"project","projectID":id.uuidString,"completed":true,"cleanupVerified":true]
            try rewrite(invalid,to:LocalWorkDeletionFence.projectIntent(f.registry,id))
            await rejects(f);XCTAssertEqual(try Data(contentsOf:indexPath),index);XCTAssertEqual(try Data(contentsOf:target),payload);XCTAssertEqual(try Data(contentsOf:f.marker),pending)
        }
    }
    @MainActor func testForeignOrUnknownEntryScopePlansBlockBeforeAnyPendingReplay()async throws {
        for foreign in [true,false] {
            let f=try await fixture(finalize:false);defer{try? FileManager.default.removeItem(at:f.support)}
            let service=f.service,preview=try await service.previewProject(f.removed,replacing:1)
            await service.setTestCheckpoint{if $0=="afterIntent"{throw Injected.stop}}
            do{try await service.perform(preview);XCTFail("Interruption ignored")}catch{}
            let ledger=LocalWorkDeletionFence.ledger(f.registry)
            let plan=try XCTUnwrap(FileManager.default.contentsOfDirectory(at:ledger,includingPropertiesForKeys:nil).first{$0.lastPathComponent.hasPrefix("scope-plan-")})
            var object=try raw(plan);object["projectID"]=UUID().uuidString
            if foreign {object["namespace"]=String(repeating:"f",count:64)}
            else {
                var entries=try XCTUnwrap(object["entries"] as? [[String:Any]])
                entries[0]["futureUnknownEntryField"]=true;object["entries"]=entries
            }
            try rewrite(object,to:ledger.appendingPathComponent("scope-plan-"+UUID().uuidString+".json"))
            let target=f.context.projectRoot(f.removed.id).appendingPathComponent("Workspace/kept.txt"),index=f.registry.appendingPathComponent("projects-v1.json")
            let payload=try Data(contentsOf:target),metadata=try Data(contentsOf:index),pending=try Data(contentsOf:f.marker)
            await rejects(f);XCTAssertEqual(try Data(contentsOf:target),payload);XCTAssertEqual(try Data(contentsOf:index),metadata);XCTAssertEqual(try Data(contentsOf:f.marker),pending)
        }
    }
}

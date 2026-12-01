#if CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)) || SCREENPLAY_MODEL_TESTS
import Foundation
#if canImport(RoomScannerCore)
import RoomScannerCore
#endif
import CryptoKit
import Darwin
import ImageIO
@_silgen_name("flock") private func workplaceContinuityFlock(_ descriptor:Int32,_ operation:Int32)->Int32

/// Immutable metadata plus generation-bound, integrity-checked reads. Exporters
/// read one original at a time instead of retaining an entire shoot in memory.
struct WorkplaceContinuityExportSnapshot:Sendable {
    let accountKey:String;let projectID:UUID;let revision:Int;let series:WorkplaceContinuitySeries;let photos:[WorkplaceContinuityPhoto]
    let exportLease:WorkplaceContinuityExportLease
    fileprivate let root:URL;fileprivate let authorization:WorkplaceStorageAuthorization;fileprivate let generation:UUID
    fileprivate init(accountKey:String,projectID:UUID,revision:Int,series:WorkplaceContinuitySeries,photos:[WorkplaceContinuityPhoto],root:URL,authorization:WorkplaceStorageAuthorization,generation:UUID){self.accountKey=accountKey;self.projectID=projectID;self.revision=revision;self.series=series;self.photos=photos;self.root=root;self.authorization=authorization;self.generation=generation;self.exportLease=WorkplaceContinuityExportSessions.open(accountKey:accountKey,projectID:projectID,seriesID:series.id)}
    func checkAuthorization()throws {
        try authorization.check();try authorization.check(generation);try exportLease.check()
        let projectRoot=root.deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("LocalProjects",isDirectory:true).appendingPathComponent("data",isDirectory:true).appendingPathComponent(projectID.uuidString,isDirectory:true)
        try LocalWorkDeletionFence.withProjectAccess(registry:projectRoot.deletingLastPathComponent().deletingLastPathComponent(),projectID:projectID){
            try WorkplaceContinuityDeletionIO.assertNoPending(projectRoot:projectRoot)
            guard let bytes=try WorkplaceContinuityDeletionIO.optionalRead(root:root,name:"index-v1.json",maximum:WorkplaceContinuityLimits.maximumIndexBytes),let current=try? JSONDecoder().decode(WorkplaceContinuityIndex.self,from:bytes),current.valid,current.accountKey==accountKey,current.projectID==projectID,
                  !current.deletedSeriesIDs.contains(series.id),Set(photos.map(\.id)).isDisjoint(with:current.deletedPhotoIDs) else{throw CancellationError()}
        }
    }
    func photoData(photoID:UUID)throws->Data {
        try checkAuthorization();guard let photo=photos.first(where:{$0.id==photoID}) else{throw WorkplaceContinuityError.invalidPhoto}
        return try LocalWorkDeletionFence.withProjectAccess(registry:root.deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("LocalProjects",isDirectory:true),projectID:projectID){
            try checkAuthorization();let data=try WorkplaceContinuityStore.readBlob(root:root,photo:photo,thumbnail:false)
            try checkAuthorization();return data
        }
    }
}

/// Volatile project/series-bound export leases. A snapshot and its live share
/// keep one lease; destructive work fails closed until the owning share closes.
final class WorkplaceContinuityExportLease:@unchecked Sendable {
    fileprivate let id:UUID
    fileprivate init(_ id:UUID){self.id=id}
    func check()throws{try WorkplaceContinuityExportSessions.check(id)}
    func release(){WorkplaceContinuityExportSessions.close(id)}
    deinit{release()}
}
enum WorkplaceContinuityExportSessions {
    private struct Entry {let accountKey:String;let projectID:UUID;let seriesID:UUID}
    private final class Registry:@unchecked Sendable {let lock=NSLock();var entries:[UUID:Entry]=[:]}
    private static let registry=Registry()
    static func open(accountKey:String,projectID:UUID,seriesID:UUID)->WorkplaceContinuityExportLease {
        registry.lock.lock();defer{registry.lock.unlock()};let id=UUID();registry.entries[id] = .init(accountKey:accountKey,projectID:projectID,seriesID:seriesID);return .init(id)
    }
    fileprivate static func check(_ id:UUID)throws{registry.lock.lock();defer{registry.lock.unlock()};guard registry.entries[id] != nil else{throw CancellationError()}}
    fileprivate static func close(_ id:UUID){registry.lock.lock();defer{registry.lock.unlock()};registry.entries.removeValue(forKey:id)}
    static func assertNoActive(accountKey:String,projectID:UUID,seriesIDs:Set<UUID>?=nil)throws {
        registry.lock.lock();defer{registry.lock.unlock()}
        guard !registry.entries.values.contains(where:{$0.accountKey==accountKey && $0.projectID==projectID && (seriesIDs?.contains($0.seriesID) ?? true)}) else{throw WorkplaceContinuityError.deletionExportOpen}
    }
}

actor WorkplaceContinuityStore {
    nonisolated let accountKey:String;nonisolated let projectID:UUID
    private let accountID:String;private let projectRoot:URL;private let root:URL
    private let authorization:WorkplaceStorageAuthorization
    private let fm=FileManager.default
    #if SCREENPLAY_MODEL_TESTS
    private var testCheckpoint:(@Sendable(String)throws->Void)?
    func setTestCheckpoint(_ check:(@Sendable(String)throws->Void)?){testCheckpoint=check}
    #endif
    init(accountID:String,projectID:UUID,projectRoot:URL,authorization:WorkplaceStorageAuthorization){
        self.accountID=accountID;self.accountKey=Self.key(accountID);self.projectID=projectID;self.projectRoot=projectRoot
        self.root=projectRoot.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("Continuity",isDirectory:true).appendingPathComponent(projectID.uuidString,isDirectory:true);self.authorization=authorization
    }
    nonisolated static func key(_ accountID:String)->String {SHA256.hash(data:Data(accountID.utf8)).map{String(format:"%02x",$0)}.joined()}
    func load()throws->WorkplaceContinuityIndex {try locked{fd,generation in var value=try readIndex(fd);try inventory(&value);try check(generation);return value}}
    func updateOrganization(_ organization:WorkplaceContinuityOrganization,expectedRevision:Int)throws->WorkplaceContinuityIndex {
        try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision)
            var organization=organization;organization.pruneInvalidDepartmentTargets()
            guard organization.valid,Set(value.organization.categories.map(\.id)).isSubset(of:Set(organization.categories.map(\.id))),Set(value.organization.folders.map(\.id)).isSubset(of:Set(organization.folders.map(\.id))),Set(organization.categories.map(\.id)).isDisjoint(with:value.deletedCategoryIDs),Set(organization.folders.map(\.id)).isDisjoint(with:value.deletedFolderIDs),Set(value.series.compactMap(\.folderID)).isSubset(of:Set(organization.folders.map(\.id))) else{throw WorkplaceContinuityError.invalidSeries}
            guard value.organization != organization else{try check(generation);return value}
            value.organization=organization;return try commit(value,fd:fd,generation:generation)
        }
    }
    func createFolder(categoryID:String,name:String,role:String="",parentID:UUID?=nil,kind:WorkplaceContinuityFolderKind = .record,expectedRevision:Int)throws->WorkplaceContinuityIndex {
        try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision)
            guard value.organization.folders.count<WorkplaceContinuityLimits.maximumFolders else{throw WorkplaceContinuityError.quota}
            if !value.organization.categories.contains(where:{$0.id==categoryID}),!value.deletedCategoryIDs.contains(categoryID),let category=WorkplaceContinuityDepartmentProfile.defaultCategory(id:categoryID){value.organization.categories.append(category)}
            let folder=WorkplaceContinuityFolder(id:UUID(),categoryID:categoryID,name:name.trimmingCharacters(in:.whitespacesAndNewlines),role:role.trimmingCharacters(in:.whitespacesAndNewlines),parentID:parentID,kind:kind)
            guard folder.valid,value.organization.categories.contains(where:{$0.id==categoryID}) else{throw WorkplaceContinuityError.invalidSeries}
            value.organization.folders.append(folder);return try commit(value,fd:fd,generation:generation)
        }
    }
    func updateFolder(_ folder:WorkplaceContinuityFolder,expectedRevision:Int)throws->WorkplaceContinuityIndex {
        try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision)
            guard let i=value.organization.folders.firstIndex(where:{$0.id==folder.id}) else{throw WorkplaceContinuityError.invalidSeries}
            var changed=folder;changed.name=changed.name.trimmingCharacters(in:.whitespacesAndNewlines);changed.role=changed.role.trimmingCharacters(in:.whitespacesAndNewlines)
            guard changed.valid,value.organization.categories.contains(where:{$0.id==changed.categoryID}) else{throw WorkplaceContinuityError.invalidSeries}
            guard changed != value.organization.folders[i] else{try check(generation);return value}
            value.organization.folders[i]=changed;value.organization.pruneInvalidDepartmentTargets();return try commit(value,fd:fd,generation:generation)
        }
    }
    func createSeries(title:String,departmentID:String,scene:String="",subject:String="",notes:String="",episode:String?=nil,sceneReference:WorkplaceContinuitySceneReference?=nil,teamDestination:WorkplaceContinuityTeamDestination?=nil,folderID:UUID?=nil,expectedFolder:WorkplaceContinuityFolder?=nil,expectedRevision:Int)throws->WorkplaceContinuityIndex {
        try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision);guard value.series.count<WorkplaceContinuityLimits.maximumSeries else{throw WorkplaceContinuityError.quota}
            if let expectedFolder{guard value.organization.folders.first(where:{$0.id==expectedFolder.id})==expectedFolder else{throw WorkplaceContinuityError.conflict}}
            let now=Date(),series=WorkplaceContinuitySeries(id:UUID(),projectID:projectID,title:title.trimmingCharacters(in:.whitespacesAndNewlines),departmentID:departmentID,scene:scene,subject:subject,notes:notes,createdAt:now,updatedAt:now,episode:episode,sceneReference:sceneReference,teamDestination:teamDestination,folderID:folderID)
            guard folderID.map({id in value.organization.folders.contains{$0.id==id}}) ?? true else{throw WorkplaceContinuityError.invalidSeries}
            try validSeries(series);value.series.append(series);return try commit(value,fd:fd,generation:generation)
        }
    }
    func updateSeries(_ series:WorkplaceContinuitySeries,expectedRevision:Int)throws->WorkplaceContinuityIndex {
        try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision);guard let i=value.series.firstIndex(where:{$0.id==series.id}) else{throw WorkplaceContinuityError.invalidSeries}
            let prior=value.series[i];guard series.projectID==projectID,series.createdAt==prior.createdAt else{throw WorkplaceContinuityError.invalidSeries}
            var changed=series;changed.title=changed.title.trimmingCharacters(in:.whitespacesAndNewlines);changed.updatedAt=max(Date(),prior.updatedAt)
            guard changed.folderID.map({id in value.organization.folders.contains{$0.id==id}}) ?? true else{throw WorkplaceContinuityError.invalidSeries}
            try validSeries(changed);value.series[i]=changed;return try commit(value,fd:fd,generation:generation)
        }
    }
    func updatePhoto(photoID:UUID,caption:String,seriesID:UUID,expectedRevision:Int)throws->WorkplaceContinuityIndex {
        try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision)
            guard let pi=value.photos.firstIndex(where:{$0.id==photoID}),let destination=value.series.firstIndex(where:{$0.id==seriesID}) else{throw WorkplaceContinuityError.invalidPhoto}
            let prior=value.photos[pi];var changed=prior;changed.caption=caption;changed.seriesID=seriesID
            guard changed.valid else{throw WorkplaceContinuityError.invalidPhoto}
            guard changed != prior else{try check(generation);return value}
            value.photos[pi]=changed;let now=Date()
            value.series[destination].updatedAt=max(now,value.series[destination].updatedAt)
            if let source=value.series.firstIndex(where:{$0.id==prior.seriesID}),source != destination{value.series[source].updatedAt=max(now,value.series[source].updatedAt)}
            return try commit(value,fd:fd,generation:generation)
        }
    }
    func append(_ prepared:[WorkplaceContinuityPreparedPhoto],to seriesID:UUID,caption:String="",expectedRevision:Int)throws->WorkplaceContinuityIndex {
        guard WorkplaceContinuityValidation.text(caption,maximum:240) else{throw WorkplaceContinuityError.invalidPhoto}
        guard prepared.count<=WorkplaceContinuityLimits.maximumBatch else{throw WorkplaceContinuityError.tooLarge}
        guard !prepared.isEmpty,Set(prepared.map(\.id)).count==prepared.count else{throw WorkplaceContinuityError.invalidPhoto}
        return try locked{fd,generation in
            var value=try readIndex(fd);try expected(value,expectedRevision);guard let si=value.series.firstIndex(where:{$0.id==seriesID}) else{throw WorkplaceContinuityError.invalidSeries}
            try inventory(&value)
            var additions:[(WorkplaceContinuityPreparedPhoto,WorkplaceContinuityPhoto)]=[]
            for item in prepared {
                try check(generation);guard !value.deletedPhotoIDs.contains(item.id) else{throw WorkplaceContinuityError.conflict};try validate(item)
                let hash=Self.hash(item.originalData),thumbHash=Self.hash(item.thumbnailData)
                if let existing=value.photos.first(where:{$0.id==item.id}) {
                    guard existing.caption==caption,existing.seriesID==seriesID,existing.sha256==hash,existing.thumbnailSHA256==thumbHash,existing.originalFilename==item.originalFilename,existing.capturedAt==item.capturedAt,existing.captureLocalDateTime==item.captureLocalDateTime,existing.captureUTCOffsetMinutes==item.captureUTCOffsetMinutes,existing.captureSource==item.captureSource,existing.importedAt==item.importedAt,existing.utType==item.utType,existing.mime==item.mime,existing.pixelWidth==item.pixelWidth,existing.pixelHeight==item.pixelHeight,existing.orientation==item.orientation else{throw WorkplaceContinuityError.conflict}
                    continue
                }
                guard value.nextOrdinal<Int.max,value.photos.count+additions.count<WorkplaceContinuityLimits.maximumPhotos else{throw WorkplaceContinuityError.quota}
                let photo=WorkplaceContinuityPhoto(id:item.id,seriesID:seriesID,ordinal:value.nextOrdinal,capturedAt:item.capturedAt,captureLocalDateTime:item.captureLocalDateTime,captureUTCOffsetMinutes:item.captureUTCOffsetMinutes,captureSource:item.captureSource,importedAt:item.importedAt,originalFilename:item.originalFilename,utType:item.utType,mime:item.mime,sha256:hash,byteCount:item.originalData.count,pixelWidth:item.pixelWidth,pixelHeight:item.pixelHeight,orientation:item.orientation,storageID:UUID(),thumbnailSHA256:thumbHash,thumbnailByteCount:item.thumbnailData.count,caption:caption)
                guard photo.valid else{throw WorkplaceContinuityError.invalidPhoto};value.nextOrdinal+=1;additions.append((item,photo))
            }
            guard !additions.isEmpty else{try check(generation);return value}
            let newBytes=additions.reduce(0){$0+$1.0.originalData.count+$1.0.thumbnailData.count}
            guard newBytes<=WorkplaceContinuityLimits.maximumProjectBytes-value.storedBytes else{throw WorkplaceContinuityError.quota}
            let objects=root.appendingPathComponent("objects",isDirectory:true);try makeDirectory(objects)
            for (item,photo) in additions {
                try check(generation)
                let directory=objects.appendingPathComponent(photo.storageID.uuidString.lowercased(),isDirectory:true);try makeDirectory(directory)
                let objectFD=try Self.openDirectory(directory);defer{Darwin.close(objectFD)}
                try writeNew(item.originalData,name:"original",directory:directory,fd:objectFD,generation:generation)
                try checkpoint("afterOriginal")
                try writeNew(item.thumbnailData,name:"thumbnail.jpg",directory:directory,fd:objectFD,generation:generation)
                guard Darwin.fsync(objectFD)==0 else{throw WorkplaceContinuityError.saveFailed}
                try check(generation);value.photos.append(photo)
            }
            value.series[si].updatedAt=max(Date(),value.series[si].updatedAt)
            return try commit(value,fd:fd,generation:generation)
        }
    }
    func photoData(photoID:UUID)throws->Data {try readPhoto(photoID,thumbnail:false)}
    func thumbnail(photoID:UUID)throws->Data {try readPhoto(photoID,thumbnail:true)}
    func snapshot(seriesID:UUID,expectedRevision:Int?=nil)throws->WorkplaceContinuityExportSnapshot {
        try locked{fd,generation in
            let value=try readIndex(fd);if let expectedRevision{try expected(value,expectedRevision)}
            guard let series=value.series.first(where:{$0.id==seriesID}) else{throw WorkplaceContinuityError.invalidSeries};try check(generation)
            return .init(accountKey:accountKey,projectID:projectID,revision:value.revision,series:series,photos:value.orderedPhotos(seriesID:seriesID),root:root,authorization:authorization,generation:generation)
        }
    }
    private func readPhoto(_ id:UUID,thumbnail:Bool)throws->Data {
        try locked{fd,generation in
            let value=try readIndex(fd);guard let photo=value.photos.first(where:{$0.id==id}) else{throw WorkplaceContinuityError.invalidPhoto}
            let data=try Self.readBlob(root:root,photo:photo,thumbnail:thumbnail);try check(generation);return data
        }
    }
    func previewDeletion(_ scope:WorkplaceContinuityDeletionScope,expectedRevision:Int)throws->WorkplaceContinuityDeletionPreview {
        try deletionTransaction{queue,fd,generation in
            try WorkplaceContinuityDeletionIO.assertNoPending(projectRoot:projectRoot)
            var value=try readIndex(fd);try expected(value,expectedRevision);try inventory(&value)
            return try deletionPreview(scope,id:UUID(),value:value,queue:queue.index,queueRoot:queue.root,generation:generation)
        }
    }
    func performDeletion(_ preview:WorkplaceContinuityDeletionPreview)throws->WorkplaceContinuityIndex {
        guard preview.valid,preview.accountKey==accountKey,preview.projectID==projectID else{throw WorkplaceContinuityError.conflict}
        return try deletionTransaction{queue,fd,generation in
            if let journal=try readDeletionJournal(){
                if !journal.completed {guard journal.preview?.id==preview.id else{throw WorkplaceContinuityError.deletionPending};return try finishDeletion(journal,queue:&queue,fd:fd,generation:generation)}
                if journal.completedID==preview.id {var value=try readIndex(fd);try inventory(&value);try check(generation);return value}
            }
            var value=try readIndex(fd);try inventory(&value)
            guard try deletionPreview(preview.scope,id:preview.id,value:value,queue:queue.index,queueRoot:queue.root,generation:generation)==preview else{throw WorkplaceContinuityError.conflict}
            // A pre-intent format barrier prevents installed15 readers from
            // ignoring subsequent deletion metadata. No bytes have been removed.
            if !value.requiredFeatures.contains("local-deletion-v1") {value.schemaVersion=3;value.requiredFeatures=Array(Set(value.requiredFeatures).union(["local-deletion-v1"])).sorted();value=try commit(value,fd:fd,generation:generation)}
            if !queue.index.requiredFeatures.contains("local-deletion-v1") {var next=queue.index;next.schemaVersion=2;next.requiredFeatures=Array(Set(next.requiredFeatures).union(["local-deletion-v1"])).sorted();next.deletionEpoch=UUID();try queue.save(next)}
            let journal=WorkplaceContinuityDeletionJournal(schemaVersion:1,requiredFeatures:["local-deletion-v1"],preview:preview,completed:false)
            try saveDeletionJournal(journal,fd:fd,generation:generation);try checkpoint("deletionAfterIntent")
            return try finishDeletion(journal,queue:&queue,fd:fd,generation:generation)
        }
    }
    /// Replays only an already durably confirmed scope. No trash or orphan scan
    /// can create an intent, and every new invocation requires current authority.
    func resumePendingDeletion()throws->WorkplaceContinuityIndex? {
        try deletionTransaction{queue,fd,generation in
            guard let journal=try readDeletionJournal(),!journal.completed else{return nil}
            return try finishDeletion(journal,queue:&queue,fd:fd,generation:generation)
        }
    }
    func hasPendingDeletion()throws->Bool {
        let registry=try WorkplaceContinuityDeletionIO.registry(accountID:accountID,projectID:projectID,projectRoot:projectRoot)
        return try LocalWorkDeletionFence.withProjectAccess(registry:registry,projectID:projectID){try authorization.check();return try readDeletionJournal().map{!$0.completed} ?? false}
    }
    private func deletionTransaction<T>(_ body:(inout WorkplaceContinuityTransferDeletionAccess,Int32,UUID)throws->T)throws->T {
        let registry=try WorkplaceContinuityDeletionIO.registry(accountID:accountID,projectID:projectID,projectRoot:projectRoot)
        return try LocalWorkDeletionFence.withExclusiveRegistryAccess(registry){
            try LocalWorkDeletionFence.assertProjectActive(registry:registry,projectID:projectID)
            return try WorkplaceContinuityTransferQueue.withDeletionAccess(accountID:accountID,projectID:projectID,projectRoot:projectRoot,authorization:authorization){queue in
                try lockedProject{fd,generation in try body(&queue,fd,generation)}
            }
        }
    }
    private func deletionPreview(_ scope:WorkplaceContinuityDeletionScope,id:UUID,value:WorkplaceContinuityIndex,queue:WorkplaceContinuityTransferIndex,queueRoot:URL,generation:UUID)throws->WorkplaceContinuityDeletionPreview {
        try check(generation);guard value.valid,queue.valid else{throw WorkplaceContinuityError.unavailable}
        guard value.revision<Int.max-2,queue.revision<Int.max-2 else{throw WorkplaceContinuityError.quota}
        var categoryIDs=Set<String>(),folderIDs=Set<UUID>(),seriesIDs=Set<UUID>(),photoIDs=Set<UUID>()
        switch scope {
        case .category(let id):guard !value.deletedCategoryIDs.contains(id),(value.organization.categories.contains(where:{$0.id==id}) || WorkplaceContinuityDepartmentProfile.defaultCategory(id:id) != nil) else{throw WorkplaceContinuityError.conflict};categoryIDs.insert(id);folderIDs=Set(value.organization.folders.filter{$0.categoryID==id}.map(\.id))
        case .folder(let id):guard value.organization.folders.contains(where:{$0.id==id}) else{throw WorkplaceContinuityError.conflict};folderIDs=value.organization.descendantFolderIDs(id)
        case .series(let id):guard value.series.contains(where:{$0.id==id}) else{throw WorkplaceContinuityError.conflict};seriesIDs.insert(id)
        case .photo(let id):guard value.photos.contains(where:{$0.id==id}) else{throw WorkplaceContinuityError.conflict};photoIDs.insert(id)
        }
        seriesIDs.formUnion(value.series.filter{$0.folderID.map{folderIDs.contains($0)} ?? false}.map(\.id))
        photoIDs.formUnion(value.photos.filter{seriesIDs.contains($0.seriesID)}.map(\.id))
        let selectedPhotos=value.photos.filter{photoIDs.contains($0.id)}
        var affectedSeries=seriesIDs.union(selectedPhotos.map(\.seriesID))
        try WorkplaceContinuityExportSessions.assertNoActive(accountKey:accountKey,projectID:projectID,seriesIDs:affectedSeries)
        var jobs:[WorkplaceContinuityTransferJob]=[]
        for job in queue.jobs {
            if seriesIDs.contains(job.seriesID) || (job.kind == .photo && photoIDs.contains(job.itemID)){jobs.append(job);continue}
            if job.kind == .pdf,!photoIDs.isEmpty {
                guard let ids=job.sourcePhotoIDs else{throw WorkplaceContinuityError.deletionLegacyPDF}
                if !Set(ids).isDisjoint(with:photoIDs){jobs.append(job)}
            }
        }
        affectedSeries.formUnion(jobs.map(\.seriesID))
        guard WorkplaceContinuityDeletionPolicy.transfersSettled(queue,seriesIDs:affectedSeries) else{throw WorkplaceContinuityError.deletionTransfersBusy}
        let plans=queue.folderPlans.filter{seriesIDs.contains($0.seriesID)}
        var files:[WorkplaceContinuityDeletionFile]=[]
        for photo in selectedPhotos.sorted(by:{$0.id.uuidString<$1.id.uuidString}) {
            try check(generation)
            let directory=root.appendingPathComponent("objects",isDirectory:true).appendingPathComponent(photo.storageID.uuidString.lowercased(),isDirectory:true)
            guard Set(try fm.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil).map(\.lastPathComponent))==Set(["original","thumbnail.jpg"]) else{throw WorkplaceContinuityError.conflict}
            let original=try WorkplaceContinuityDeletionIO.proof(root:root,area:.continuity,directoryID:photo.storageID,name:"original")
            let thumbnail=try WorkplaceContinuityDeletionIO.proof(root:root,area:.continuity,directoryID:photo.storageID,name:"thumbnail.jpg")
            guard original.sha256==photo.sha256,original.bytes==photo.byteCount,thumbnail.sha256==photo.thumbnailSHA256,thumbnail.bytes==photo.thumbnailByteCount else{throw WorkplaceContinuityError.conflict}
            files.append(contentsOf:[original,thumbnail])
        }
        for job in jobs.sorted(by:{$0.id.uuidString<$1.id.uuidString}) {
            try check(generation)
            let directory=queueRoot.appendingPathComponent("objects",isDirectory:true).appendingPathComponent(job.id.uuidString.lowercased(),isDirectory:true)
            guard Set(try fm.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil).map(\.lastPathComponent))==Set(["payload"]) else{throw WorkplaceContinuityError.conflict}
            let file=try WorkplaceContinuityDeletionIO.proof(root:queueRoot,area:.queue,directoryID:job.id,name:"payload")
            guard file.sha256==job.intent.sha256,file.bytes==job.intent.size else{throw WorkplaceContinuityError.conflict};files.append(file)
        }
        let result=WorkplaceContinuityDeletionPreview(id:id,accountKey:accountKey,projectID:projectID,revision:value.revision,queueRevision:queue.revision,scope:scope,categoryIDs:categoryIDs.sorted(),folderIDs:folderIDs.sorted{$0.uuidString<$1.uuidString},seriesIDs:seriesIDs.sorted{$0.uuidString<$1.uuidString},photoIDs:photoIDs.sorted{$0.uuidString<$1.uuidString},affectedSeriesIDs:affectedSeries.sorted{$0.uuidString<$1.uuidString},queueJobIDs:jobs.map(\.id).sorted{$0.uuidString<$1.uuidString},queuePlanIDs:plans.map(\.id).sorted{$0.uuidString<$1.uuidString},queueItemIDs:Array(Set(jobs.filter{$0.kind == .pdf || photoIDs.contains($0.itemID)}.map(\.itemID))).sorted{$0.uuidString<$1.uuidString},files:files,confirmedOnlineCopies:jobs.filter{$0.state == .confirmed}.count)
        guard result.valid else{throw WorkplaceContinuityError.quota}
        // Capacity is checked before accepting any durable intent. A journal
        // must never strand normal readers behind an impossible quota replay.
        var projected=value
        projected.schemaVersion=3;projected.requiredFeatures=Array(Set(projected.requiredFeatures).union(["local-deletion-v1"])).sorted()
        projected.photos.removeAll{photoIDs.contains($0.id)};projected.series.removeAll{seriesIDs.contains($0.id)}
        projected.organization.folders.removeAll{folderIDs.contains($0.id)};projected.organization.categories.removeAll{categoryIDs.contains($0.id)}
        projected.organization.departmentTargets=projected.organization.departmentTargets.filter{_,target in !(target.folderID.map{folderIDs.contains($0)} ?? false) && !(target.motifID.map{folderIDs.contains($0)} ?? false)}
        if let last=projected.organization.lastFolderID,folderIDs.contains(last){projected.organization.lastFolderID=nil;projected.organization.lastScene=nil;projected.organization.lastEpisode=nil}
        projected.deletedCategoryIDs=Array(Set(projected.deletedCategoryIDs).union(categoryIDs));projected.deletedFolderIDs=Array(Set(projected.deletedFolderIDs).union(folderIDs));projected.deletedSeriesIDs=Array(Set(projected.deletedSeriesIDs).union(seriesIDs));projected.deletedPhotoIDs=Array(Set(projected.deletedPhotoIDs).union(photoIDs))
        var projectedQueue=queue;projectedQueue.schemaVersion=2;projectedQueue.requiredFeatures=Array(Set(projectedQueue.requiredFeatures).union(["local-deletion-v1"])).sorted();projectedQueue.deletionEpoch=UUID()
        projectedQueue.jobs.removeAll{result.queueJobIDs.contains($0.id)};projectedQueue.folderPlans.removeAll{result.queuePlanIDs.contains($0.id)}
        projectedQueue.deletedSeriesIDs=Array(Set(projectedQueue.deletedSeriesIDs).union(seriesIDs));projectedQueue.deletedItemIDs=Array(Set(projectedQueue.deletedItemIDs).union(result.queueItemIDs).union(photoIDs))
        guard projected.valid,projectedQueue.valid else{throw WorkplaceContinuityError.quota}
        let metadataBytes=try JSONEncoder().encode(projected).count,queueBytes=try JSONEncoder().encode(projectedQueue).count
        let journalBytes=try JSONEncoder().encode(WorkplaceContinuityDeletionJournal(schemaVersion:1,requiredFeatures:["local-deletion-v1"],preview:result,completed:false)).count
        guard metadataBytes<=WorkplaceContinuityLimits.maximumIndexBytes,queueBytes<=WorkplaceContinuityTransferLimits.maximumIndexBytes,journalBytes<=WorkplaceContinuityLimits.maximumIndexBytes,
              try WorkplaceContinuityDeletionIO.treeBytes(root:root)+metadataBytes*3+journalBytes*2<=WorkplaceContinuityLimits.maximumProjectBytes,
              try WorkplaceContinuityDeletionIO.treeBytes(root:queueRoot)+queueBytes*3<=WorkplaceContinuityTransferLimits.maximumProjectBytes else{throw WorkplaceContinuityError.quota}
        return result
    }
    private func readDeletionJournal()throws->WorkplaceContinuityDeletionJournal? {
        guard let bytes=try WorkplaceContinuityDeletionIO.optionalRead(root:root,name:"deletion-v1.json",maximum:WorkplaceContinuityLimits.maximumIndexBytes) else{return nil}
        let value=try JSONDecoder().decode(WorkplaceContinuityDeletionJournal.self,from:bytes)
        guard value.valid,value.accountKey==accountKey,value.projectID==projectID else{throw WorkplaceContinuityError.unavailable};return value
    }
    private func saveDeletionJournal(_ value:WorkplaceContinuityDeletionJournal,fd:Int32,generation:UUID)throws {
        guard value.valid else{throw WorkplaceContinuityError.unavailable}
        try WorkplaceContinuityDeletionIO.atomicWrite(try JSONEncoder().encode(value),root:root,fd:fd,name:"deletion-v1.json",maximum:WorkplaceContinuityLimits.maximumIndexBytes,check:{try self.check(generation)})
    }
    private func finishDeletion(_ original:WorkplaceContinuityDeletionJournal,queue:inout WorkplaceContinuityTransferDeletionAccess,fd:Int32,generation:UUID)throws->WorkplaceContinuityIndex {
        try check(generation);guard original.valid,!original.completed,let preview=original.preview,preview.accountKey==accountKey,preview.projectID==projectID else{throw WorkplaceContinuityError.conflict}
        var value=try readIndex(fd)
        guard value.schemaVersion==3,queue.index.schemaVersion==2,WorkplaceContinuityDeletionPolicy.transfersSettled(queue.index,seriesIDs:Set(preview.affectedSeriesIDs)),
              value.revision>=preview.revision,queue.index.revision>=preview.queueRevision else{throw WorkplaceContinuityError.conflict}
        let old=value
        value.requiredFeatures=Array(Set(value.requiredFeatures).union(["local-deletion-v1"])).sorted()
        value.photos.removeAll{preview.photoIDs.contains($0.id)};value.series.removeAll{preview.seriesIDs.contains($0.id)}
        value.organization.folders.removeAll{preview.folderIDs.contains($0.id)};value.organization.categories.removeAll{preview.categoryIDs.contains($0.id)}
        value.organization.departmentTargets=value.organization.departmentTargets.filter{_,target in !(target.folderID.map{preview.folderIDs.contains($0)} ?? false) && !(target.motifID.map{preview.folderIDs.contains($0)} ?? false)}
        if let last=value.organization.lastFolderID,preview.folderIDs.contains(last){value.organization.lastFolderID=nil;value.organization.lastScene=nil;value.organization.lastEpisode=nil}
        func merge<T:Hashable>(_ old:[T],_ new:[T])->[T]{var result=old;for item in new where !result.contains(item){result.append(item)};return result}
        value.deletedCategoryIDs=merge(value.deletedCategoryIDs,preview.categoryIDs);value.deletedFolderIDs=merge(value.deletedFolderIDs,preview.folderIDs);value.deletedSeriesIDs=merge(value.deletedSeriesIDs,preview.seriesIDs);value.deletedPhotoIDs=merge(value.deletedPhotoIDs,preview.photoIDs)
        if value != old{value=try commit(value,fd:fd,generation:generation)}
        try checkpoint("deletionAfterMetadata")
        var next=queue.index
        next.jobs.removeAll{preview.queueJobIDs.contains($0.id)};next.folderPlans.removeAll{preview.queuePlanIDs.contains($0.id)}
        next.deletedSeriesIDs=merge(next.deletedSeriesIDs,preview.seriesIDs);next.deletedItemIDs=merge(next.deletedItemIDs,merge(preview.queueItemIDs,preview.photoIDs))
        if next != queue.index{next.deletionEpoch=UUID();try queue.save(next)}
        try checkpoint("deletionAfterQueue")
        for file in preview.files {try check(generation);try WorkplaceContinuityDeletionIO.unlink(file,root:file.area == .continuity ? root:queue.root,check:{try self.check(generation)});try checkpoint("deletionAfterUnlink")}
        for id in Set(preview.files.filter{$0.area == .queue}.map(\.directoryID)){if let proof=preview.files.first(where:{$0.area == .queue && $0.directoryID==id}){try WorkplaceContinuityDeletionIO.removeEmptyObject(proof,root:queue.root,check:{try self.check(generation)})}}
        for id in Set(preview.files.filter{$0.area == .continuity}.map(\.directoryID)){if let proof=preview.files.first(where:{$0.area == .continuity && $0.directoryID==id}){try WorkplaceContinuityDeletionIO.removeEmptyObject(proof,root:root,check:{try self.check(generation)})}}
        try check(generation)
        for file in preview.files {
            let path=(file.area == .continuity ? root:queue.root).appendingPathComponent("objects",isDirectory:true).appendingPathComponent(file.directoryID.uuidString.lowercased(),isDirectory:true).appendingPathComponent(file.name)
            var info=stat();guard Darwin.lstat(path.path,&info) != 0,errno==ENOENT else{throw WorkplaceContinuityError.conflict}
        }
        guard Set(value.photos.map(\.id)).isDisjoint(with:preview.photoIDs),Set(value.series.map(\.id)).isDisjoint(with:preview.seriesIDs),Set(value.organization.folders.map(\.id)).isDisjoint(with:preview.folderIDs),Set(value.organization.categories.map(\.id)).isDisjoint(with:preview.categoryIDs),Set(queue.index.jobs.map(\.id)).isDisjoint(with:preview.queueJobIDs) else{throw WorkplaceContinuityError.conflict}
        try inventory(&value);try checkpoint("deletionBeforeCompleted")
        let completed=WorkplaceContinuityDeletionJournal(schemaVersion:1,requiredFeatures:["local-deletion-v1"],preview:preview,completed:true);try saveDeletionJournal(completed,fd:fd,generation:generation)
        try check(generation);try inventory(&value);try check(generation);return value
    }
    private func validSeries(_ series:WorkplaceContinuitySeries)throws {
        guard series.valid,series.projectID==projectID,series.teamDestination.map({$0.accountID==accountID}) ?? true else{throw WorkplaceContinuityError.invalidSeries}
    }
    private func expected(_ value:WorkplaceContinuityIndex,_ revision:Int)throws {guard revision>=0,revision<Int.max,value.revision==revision else{throw WorkplaceContinuityError.conflict}}
    private func check(_ generation:UUID)throws {try authorization.check();try authorization.check(generation)}
    private func checkpoint(_ name:String)throws {
        #if SCREENPLAY_MODEL_TESTS
        try testCheckpoint?(name)
        #endif
    }
    private func locked<T>(_ work:(Int32,UUID)throws->T)throws->T {
        let registry=try WorkplaceContinuityDeletionIO.registry(accountID:accountID,projectID:projectID,projectRoot:projectRoot)
        return try LocalWorkDeletionFence.withProjectAccess(registry:registry,projectID:projectID){
            try WorkplaceContinuityDeletionIO.assertNoPending(projectRoot:projectRoot)
            return try lockedProject(work)
        }
    }
    private func lockedProject<T>(_ work:(Int32,UUID)throws->T)throws->T {
        try authorization.check();let generation=authorization.generation();try check(generation)
        guard WorkplaceContinuityValidation.account(accountID) else{throw WorkplaceContinuityError.invalidAccount}
        // Production projects already live below their immutable account hash.
        // A caller cannot silently place another account in that same namespace.
        let dataRoot=projectRoot.deletingLastPathComponent(),registry=dataRoot.deletingLastPathComponent(),accountRoot=registry.deletingLastPathComponent()
        guard projectRoot.isFileURL,projectRoot.path==projectRoot.standardizedFileURL.path,projectRoot.path==projectRoot.resolvingSymlinksInPath().path,
              UUID(uuidString:projectRoot.lastPathComponent)==projectID,dataRoot.lastPathComponent=="data",registry.lastPathComponent=="LocalProjects",accountRoot.lastPathComponent==accountKey else{throw WorkplaceContinuityError.invalidProject}
        // Unique originals live beside the older backup-excluded LocalProjects
        // namespace. No existing project/registry backup flags are modified.
        try makeDirectory(root.deletingLastPathComponent());try makeDirectory(root);let fd=try Self.openDirectory(root);defer{Darwin.close(fd)}
        let lock=Darwin.openat(fd,"continuity.lock",O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard lock>=0 else{throw WorkplaceContinuityError.unavailable};defer{Darwin.close(lock)}
        var info=stat();guard Darwin.fstat(lock,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,workplaceContinuityFlock(lock,LOCK_EX)==0 else{throw WorkplaceContinuityError.unavailable}
        defer{_ = workplaceContinuityFlock(lock,LOCK_UN)}
        try check(generation);return try work(fd,generation)
    }
    private func makeDirectory(_ url:URL)throws {
        guard url.isFileURL,url.path==url.standardizedFileURL.path,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
        try fm.createDirectory(at:url,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        let fd=try Self.openDirectory(url);defer{Darwin.close(fd)};try protect(url,directory:true)
    }
    private func protect(_ url:URL,directory:Bool)throws {
        try fm.setAttributes([.posixPermissions:directory ? 0o700:0o600],ofItemAtPath:url.path)
        var url=url,values=URLResourceValues();values.isExcludedFromBackup=false;try url.setResourceValues(values)
        #if os(iOS)
        try fm.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:url.path)
        #endif
    }
    private func readIndex(_ fd:Int32)throws->WorkplaceContinuityIndex {
        var info=stat();let found=Darwin.fstatat(fd,"index-v1.json",&info,AT_SYMLINK_NOFOLLOW)
        if found != 0 {guard errno==ENOENT else{throw WorkplaceContinuityError.unavailable};return .init(accountKey:accountKey,projectID:projectID)}
        let bytes=try Self.readFile(fd:fd,name:"index-v1.json",maximum:WorkplaceContinuityLimits.maximumIndexBytes)
        guard let value=try? JSONDecoder().decode(WorkplaceContinuityIndex.self,from:bytes),value.valid,value.accountKey==accountKey,value.projectID==projectID else{throw WorkplaceContinuityError.unavailable}
        for series in value.series{try validSeries(series)}
        return value
    }
    private func commit(_ proposed:WorkplaceContinuityIndex,fd:Int32,generation:UUID)throws->WorkplaceContinuityIndex {
        var next=proposed;guard next.revision<Int.max-1 else{throw WorkplaceContinuityError.quota}
        if next.organization.hasDepartmentStructure{next.schemaVersion=3;next.requiredFeatures=Array(Set(next.requiredFeatures).union(["department-organization-v1"])).sorted()}
        next.schemaVersion=max(2,next.schemaVersion);next.revision+=1
        guard next.valid else{throw WorkplaceContinuityError.invalidPhoto}
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys];let bytes=try encoder.encode(next)
        guard bytes.count<=WorkplaceContinuityLimits.maximumIndexBytes else{throw WorkplaceContinuityError.quota}
        var actual=next;try inventory(&actual)
        guard bytes.count<=WorkplaceContinuityLimits.maximumProjectBytes-actual.storedBytes else{throw WorkplaceContinuityError.quota}
        try checkpoint("beforeIndexCommit");try check(generation)
        let name="index-pending-"+UUID().uuidString.lowercased()
        try writeNew(bytes,name:name,directory:root,fd:fd,generation:generation)
        try check(generation)
        guard Darwin.renameat(fd,name,fd,"index-v1.json")==0 else{throw WorkplaceContinuityError.saveFailed}
        guard Darwin.fsync(fd)==0 else{throw WorkplaceContinuityError.saveFailed}
        try check(generation);try inventory(&next);return next
    }
    private func writeNew(_ data:Data,name:String,directory:URL,fd:Int32,generation:UUID)throws {
        try check(generation);let file=Darwin.openat(fd,name,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,S_IRUSR|S_IWUSR)
        guard file>=0 else{throw WorkplaceContinuityError.saveFailed};defer{Darwin.close(file)}
        try data.withUnsafeBytes{buffer in
            guard let base=buffer.baseAddress else{throw WorkplaceContinuityError.saveFailed};var offset=0
            while offset<data.count{try check(generation);let n=Darwin.write(file,base.advanced(by:offset),min(1024*1024,data.count-offset));guard n>0 else{throw WorkplaceContinuityError.saveFailed};offset+=n}
        }
        guard Darwin.fsync(file)==0 else{throw WorkplaceContinuityError.saveFailed};try protect(directory.appendingPathComponent(name),directory:false);try check(generation)
    }
    private func inventory(_ value:inout WorkplaceContinuityIndex)throws {
        var total=0,storageIDs=Set<UUID>(),entries=0
        for url in try fm.contentsOfDirectory(at:root,includingPropertiesForKeys:nil) {
            let name=url.lastPathComponent
            if name=="objects" {
                let objects=root.appendingPathComponent("objects",isDirectory:true)
                let fd=try Self.openDirectory(objects);defer{Darwin.close(fd)}
                for object in try fm.contentsOfDirectory(at:objects,includingPropertiesForKeys:nil) {
                    entries+=1;guard entries<=WorkplaceContinuityLimits.maximumPhotos*2,let id=UUID(uuidString:object.lastPathComponent),object.lastPathComponent==id.uuidString.lowercased() else{throw WorkplaceContinuityError.unavailable}
                    let directory=objects.appendingPathComponent(object.lastPathComponent,isDirectory:true)
                    storageIDs.insert(id);let ofd=try Self.openDirectory(directory);defer{Darwin.close(ofd)}
                    for blob in try fm.contentsOfDirectory(at:directory,includingPropertiesForKeys:nil) {
                        guard ["original","thumbnail.jpg"].contains(blob.lastPathComponent) else{throw WorkplaceContinuityError.unavailable}
                        total+=try Self.fileSize(fd:ofd,name:blob.lastPathComponent,maximum:blob.lastPathComponent=="original" ? WorkplaceContinuityLimits.maximumOriginalBytes:WorkplaceContinuityLimits.maximumThumbnailBytes)
                    }
                }
            }else{
                guard name=="index-v1.json" || name=="continuity.lock" || name=="deletion-v1.json" || name.hasPrefix("index-pending-") else{throw WorkplaceContinuityError.unavailable}
                let rfd=try Self.openDirectory(root);defer{Darwin.close(rfd)}
                total+=try Self.fileSize(fd:rfd,name:name,maximum:WorkplaceContinuityLimits.maximumIndexBytes)
            }
            guard total<=WorkplaceContinuityLimits.maximumProjectBytes else{throw WorkplaceContinuityError.quota}
        }
        guard Set(value.photos.map(\.storageID)).isSubset(of:storageIDs) else{throw WorkplaceContinuityError.unavailable}
        for photo in value.photos {
            let folder=root.appendingPathComponent("objects",isDirectory:true).appendingPathComponent(photo.storageID.uuidString.lowercased(),isDirectory:true)
            let fd=try Self.openDirectory(folder);defer{Darwin.close(fd)}
            guard try Self.fileSize(fd:fd,name:"original",maximum:WorkplaceContinuityLimits.maximumOriginalBytes)==photo.byteCount,
                  try Self.fileSize(fd:fd,name:"thumbnail.jpg",maximum:WorkplaceContinuityLimits.maximumThumbnailBytes)==photo.thumbnailByteCount else{throw WorkplaceContinuityError.unavailable}
        }
        value.orphanedStorageIDs=storageIDs.subtracting(Set(value.photos.map(\.storageID))).sorted{$0.uuidString<$1.uuidString};value.storedBytes=total
    }
    private func validate(_ item:WorkplaceContinuityPreparedPhoto)throws {
        guard item.originalData.count<=WorkplaceContinuityLimits.maximumOriginalBytes,item.thumbnailData.count<=WorkplaceContinuityLimits.maximumThumbnailBytes else{throw WorkplaceContinuityError.tooLarge}
        guard !item.originalData.isEmpty,item.originalData.count<=WorkplaceContinuityLimits.maximumOriginalBytes,!item.thumbnailData.isEmpty,item.thumbnailData.count<=WorkplaceContinuityLimits.maximumThumbnailBytes,WorkplaceContinuityValidation.filename(item.originalFilename),WorkplaceContinuityValidation.imageType(item.utType,mime:item.mime),WorkplaceContinuityValidation.dimensions(item.pixelWidth,item.pixelHeight),(1...8).contains(item.orientation),WorkplaceContinuityValidation.time(item.capturedAt,local:item.captureLocalDateTime,offset:item.captureUTCOffsetMinutes,source:item.captureSource,importedAt:item.importedAt),let source=CGImageSourceCreateWithData(item.originalData as CFData,[kCGImageSourceShouldCache:false] as CFDictionary),CGImageSourceGetCount(source)==1,(CGImageSourceGetType(source) as String?)==item.utType,CGImageSourceGetStatus(source) == .statusComplete,let properties=CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [CFString:Any],(properties[kCGImagePropertyPixelWidth] as? NSNumber)?.intValue==item.pixelWidth,(properties[kCGImagePropertyPixelHeight] as? NSNumber)?.intValue==item.pixelHeight,((properties[kCGImagePropertyOrientation] as? NSNumber)?.intValue ?? 1)==item.orientation,let thumbnail=CGImageSourceCreateWithData(item.thumbnailData as CFData,[kCGImageSourceShouldCache:false] as CFDictionary),(CGImageSourceGetType(thumbnail) as String?)=="public.jpeg",CGImageSourceGetCount(thumbnail)==1,CGImageSourceGetStatus(thumbnail) == .statusComplete,
              let thumbProperties=CGImageSourceCopyPropertiesAtIndex(thumbnail,0,nil) as? [CFString:Any],
              let tw=(thumbProperties[kCGImagePropertyPixelWidth] as? NSNumber)?.intValue,let th=(thumbProperties[kCGImagePropertyPixelHeight] as? NSNumber)?.intValue,
              (1...1600).contains(tw),(1...1600).contains(th) else{throw WorkplaceContinuityError.invalidPhoto}
    }
    nonisolated static func hash(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
    fileprivate nonisolated static func readBlob(root:URL,photo:WorkplaceContinuityPhoto,thumbnail:Bool)throws->Data {
        let objects=root.appendingPathComponent("objects",isDirectory:true),folder=objects.appendingPathComponent(photo.storageID.uuidString.lowercased(),isDirectory:true)
        let rootFD=try openDirectory(root);defer{Darwin.close(rootFD)};let objectsFD=try openDirectory(objects);defer{Darwin.close(objectsFD)};let fd=try openDirectory(folder);defer{Darwin.close(fd)}
        let data=try readFile(fd:fd,name:thumbnail ? "thumbnail.jpg":"original",maximum:thumbnail ? WorkplaceContinuityLimits.maximumThumbnailBytes:WorkplaceContinuityLimits.maximumOriginalBytes)
        guard data.count==(thumbnail ? photo.thumbnailByteCount:photo.byteCount),hash(data)==(thumbnail ? photo.thumbnailSHA256:photo.sha256) else{throw WorkplaceContinuityError.unavailable};return data
    }
    private nonisolated static func openDirectory(_ url:URL)throws->Int32 {
        guard url.isFileURL,url.path==url.standardizedFileURL.path,url.path==url.resolvingSymlinksInPath().path else{throw WorkplaceContinuityError.unavailable}
        let fd=Darwin.open(url.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw WorkplaceContinuityError.unavailable};var info=stat()
        guard Darwin.fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFDIR else{Darwin.close(fd);throw WorkplaceContinuityError.unavailable};return fd
    }
    private nonisolated static func fileSize(fd:Int32,name:String,maximum:Int)throws->Int {
        var info=stat();guard Darwin.fstatat(fd,name,&info,AT_SYMLINK_NOFOLLOW)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_size>=0,info.st_size<=maximum else{throw WorkplaceContinuityError.unavailable};return Int(info.st_size)
    }
    private nonisolated static func readFile(fd:Int32,name:String,maximum:Int)throws->Data {
        let file=Darwin.openat(fd,name,O_RDONLY|O_NOFOLLOW);guard file>=0 else{throw WorkplaceContinuityError.unavailable};defer{Darwin.close(file)}
        var info=stat();guard Darwin.fstat(file,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_size>0,info.st_size<=maximum else{throw WorkplaceContinuityError.unavailable}
        var result=Data(),buffer=[UInt8](repeating:0,count:64*1024)
        while true{let count=Darwin.read(file,&buffer,min(buffer.count,maximum-result.count+1));guard count>=0 else{throw WorkplaceContinuityError.unavailable};if count==0{break};result.append(contentsOf:buffer.prefix(count));guard result.count<=maximum else{throw WorkplaceContinuityError.tooLarge}}
        guard result.count==Int(info.st_size) else{throw WorkplaceContinuityError.unavailable};return result
    }
}
#endif

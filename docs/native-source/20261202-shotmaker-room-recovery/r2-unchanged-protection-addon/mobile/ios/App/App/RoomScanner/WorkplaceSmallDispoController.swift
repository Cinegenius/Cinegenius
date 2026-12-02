#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
import CryptoKit

enum WorkplaceSmallDispoReusePolicy {
    static func canReuse(_ record:WorkplacePersonalDispoStoredAnalysis?,document:WorkplaceScreenplayDocument,sourceRevision:Int,projectID:UUID,original:Data?,analysisScope:WorkplacePersonalDispoAnalysisScope? = nil) -> Bool {
        guard let record,record.origin == .localRulesV1,record.projectID == projectID,sourceRevision>=0,record.sourceRevision == sourceRevision,
              record.analysis.documentID == document.id,record.analysis.sourceSHA256 == document.sha256,
              let original,!original.isEmpty,original.count<=20*1024*1024 else{return false}
        do {guard try record.analysis.analysisScope?.validated() == analysisScope?.validated() else{return false}}catch{return false}
        let hash=SHA256.hash(data:original).map{String(format:"%02x",$0)}.joined()
        guard hash == document.sha256 else{return false}
        return (try? record.analysis.validated(for:document)) != nil
    }
}
enum WorkplaceSmallDispoPinnedSelectionPolicy {
    static func choosingUnit(_ unit:String,selection:WorkplacePersonalDispoSelection,projection:WorkplacePersonalDispoProjection,record:WorkplacePersonalDispoStoredAnalysis,now:Date) throws -> WorkplacePersonalDispoSelection {
        guard record.projectID == selection.projectID,record.sourceRevision == projection.sourceRevision,
              record.analysis.documentID == selection.sourceDocumentID,record.analysis.sourceSHA256 == selection.sourceSHA256,
              projection.sourceDocumentID == selection.sourceDocumentID,projection.sourceSHA256 == selection.sourceSHA256,
              projection.analysisFingerprint == selection.analysisFingerprint,projection.dayID == selection.dayID,
              try record.analysis.fingerprint() == selection.analysisFingerprint,
              let day=record.analysis.days.first(where:{$0.id == selection.dayID}),
              day.availableUnits.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}) else{throw WorkplacePersonalDispoError.invalidSelection}
        var next=selection;next.unit=unit;next.confirmedAt=now
        return try next.validated()
    }
}
/// Navigation does not retire a job. Account boundaries, explicit cancellation
/// and completion do; a later manual Today choice always wins.
struct WorkplaceSmallDispoJobState:Equatable,Sendable {
    struct Ticket:Equatable,Sendable {
        let id:UUID
        let accountID:String
        let projectID:UUID
        let documentID:UUID
        let sourceSHA256:String
        let sourceRevision:Int
        let sourceManagementRevision:Int
        let scope:WorkplacePersonalDispoAnalysisScope?
        let manualChoiceID:UUID
    }
    enum Outcome:String,Sendable {case ready,review,failed,cancelled}
    struct Completion:Equatable,Sendable {let ticket:Ticket;let outcome:Outcome}
    private(set) var accountID:String?
    private(set) var active:Ticket?
    private(set) var completion:Completion?
    private(set) var failedCompletion:Completion?
    private(set) var manualChoiceID=UUID()
    mutating func bind(_ account:String?) -> Bool {
        guard accountID != account else{return false}
        accountID=account;active=nil;completion=nil;failedCompletion=nil;manualChoiceID=UUID();return true
    }
    mutating func begin(account:String,projectID:UUID,document:WorkplaceScreenplayDocument,revision:Int,managementRevision:Int=0,scope:WorkplacePersonalDispoAnalysisScope?) -> Ticket? {
        guard accountID == account,active == nil else{return nil}
        let ticket=Ticket(id:UUID(),accountID:account,projectID:projectID,documentID:document.id,sourceSHA256:document.sha256,sourceRevision:revision,sourceManagementRevision:managementRevision,scope:scope,manualChoiceID:manualChoiceID)
        active=ticket;completion=nil;failedCompletion=nil;return ticket
    }
    func isCurrent(_ ticket:Ticket)->Bool {active == ticket && accountID == ticket.accountID}
    func canSelectToday(_ ticket:Ticket)->Bool {isCurrent(ticket) && manualChoiceID == ticket.manualChoiceID}
    mutating func noteManualChoice(){manualChoiceID=UUID();completion=nil}
    @discardableResult mutating func finish(_ ticket:Ticket,outcome:Outcome)->Bool {
        guard isCurrent(ticket) else{return false}
        active=nil
        failedCompletion=outcome == .failed ? .init(ticket:ticket,outcome:outcome):nil
        completion=outcome != .cancelled && manualChoiceID == ticket.manualChoiceID ? .init(ticket:ticket,outcome:outcome):nil
        return true
    }
    @discardableResult mutating func dismissFailure(_ ticket:Ticket)->Bool {
        guard active == nil,accountID == ticket.accountID,failedCompletion?.ticket == ticket else{return false}
        failedCompletion=nil
        if completion?.ticket == ticket,completion?.outcome == .failed {completion=nil}
        return true
    }
    func preferredProject(account:String)->UUID? {
        guard accountID == account else{return nil}
        if let active,active.manualChoiceID == manualChoiceID{return active.projectID}
        guard let completion,completion.outcome == .ready || completion.outcome == .review else{return nil}
        return completion.ticket.projectID
    }
}

/// Volatile UI receipt from the actual failed completion, with no source text.
struct WorkplaceSmallDispoFailureReceipt:Equatable,Sendable,Identifiable {
    let completion:WorkplaceSmallDispoJobState.Completion
    let noticeKey:String
    let code:String?
    var id:UUID{completion.ticket.id}
    func matches(accountID:String,projectID:UUID)->Bool {
        completion.outcome == .failed && completion.ticket.accountID == accountID && completion.ticket.projectID == projectID
    }
    func matches(_ draft:WorkplaceScreenplayDraft)->Bool {
        let ticket=completion.ticket
        return !draft.isTrashed && draft.id == ticket.documentID && draft.document.sha256 == ticket.sourceSHA256
            && draft.revision == ticket.sourceRevision && draft.managementRevision == ticket.sourceManagementRevision
    }
}

enum WorkplaceSmallDispoAutomaticTodayPolicy {
    static func selection(analysis:WorkplacePersonalDispoAnalysis,document:WorkplaceScreenplayDocument,projectID:UUID,requestedScope:WorkplacePersonalDispoAnalysisScope?,departmentLabels:[String],previous:WorkplacePersonalDispoSelection?,now:Date=Date()) throws -> WorkplacePersonalDispoSelection? {
        _ = try analysis.validated(for:document)
        guard try analysis.analysisScope?.validated() == requestedScope?.validated() else{return nil}
        let fingerprint=try analysis.fingerprint()
        // Reuse only an exact confirmed extraction, never person/place/unit IDs
        // from another fingerprint of the same PDF.
        if let previous,previous.projectID == projectID,previous.sourceDocumentID == document.id,
           previous.sourceSHA256 == document.sha256,previous.analysisFingerprint == fingerprint {
            let record=WorkplacePersonalDispoStoredAnalysis(projectID:projectID,sourceRevision:0,analysis:analysis,updatedAt:now)
            guard (try? WorkplacePersonalDispoProjection.make(record:record,document:document,selection:previous,projectID:projectID)) != nil else{return nil}
            return previous
        }
        guard let requestedScope,requestedScope.departmentIDs.count == 1,
              analysis.days.count == 1,departmentLabels.count == 1 else{return nil}
        let day=analysis.days[0]
        guard day.dateISO != nil,day.availableUnits.count<=1 else{return nil}
        var selection=WorkplacePersonalDispoSelection(projectID:projectID,sourceDocumentID:document.id,sourceSHA256:document.sha256,analysisFingerprint:fingerprint,dayID:day.id,personID:nil,department:departmentLabels[0],role:nil,confirmedDateISO:nil,timeZoneID:nil,confirmedAt:now)
        selection.unit=day.availableUnits.count == 1 ? day.availableUnits[0]:nil
        return try selection.validated()
    }
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI

/// Only the running controller and a scoped handoff live here. Documents and
/// completed results stay in the existing protected project stores.
@available(iOS 16.0, *)
@MainActor final class WorkplaceSmallDispoActivity:ObservableObject {
    static let shared=WorkplaceSmallDispoActivity()
    @Published private(set) var state=WorkplaceSmallDispoJobState()
    @Published private(set) var controller:WorkplaceSmallDispoController?
    @Published private(set) var noticeKey:String?
    @Published private(set) var failureReceipt:WorkplaceSmallDispoFailureReceipt?
    private var owner:ObjectIdentifier?
    private var selectionCancellation:(()->Void)?
    func attach(owner:ObjectIdentifier,accountID:String,ready:Bool){
        if self.owner != owner {invalidate();self.owner=owner}
        update(owner:owner,accountID:accountID,ready:ready)
    }
    func update(owner:ObjectIdentifier,accountID:String,ready:Bool){
        guard self.owner == owner else{return}
        let account=ready && WorkplaceSmallMainProfile.validAccountID(accountID) ? accountID:nil
        if state.accountID != account {invalidate();_ = state.bind(account)}
    }
    func suspend(owner:ObjectIdentifier){guard self.owner == owner else{return};invalidate()}
    func detach(owner:ObjectIdentifier){guard self.owner == owner else{return};invalidate();self.owner=nil}
    private func invalidate(){let running=controller;selectionCancellation?();selectionCancellation=nil;controller=nil;noticeKey=nil;failureReceipt=nil;_ = state.bind(nil);running?.cancel()}
    func begin(accountID:String,controller:WorkplaceSmallDispoController,draft:WorkplaceScreenplayDraft,scope:WorkplacePersonalDispoAnalysisScope?)->WorkplaceSmallDispoJobState.Ticket? {
        guard let ticket=state.begin(account:accountID,projectID:controller.project.id,document:draft.document,revision:draft.revision,managementRevision:draft.managementRevision,scope:scope) else{return nil}
        self.controller=controller;noticeKey=nil;failureReceipt=nil;return ticket
    }
    func finish(_ ticket:WorkplaceSmallDispoJobState.Ticket,outcome:WorkplaceSmallDispoJobState.Outcome,noticeKey:String?){
        guard state.isCurrent(ticket) else{return}
        let diagnostics=controller?.transportMetrics.snapshot(for:.analysis)
        selectionCancellation=nil;controller=nil;self.noticeKey=noticeKey
        guard state.finish(ticket,outcome:outcome) else{return}
        if let completion=state.failedCompletion,completion.ticket == ticket {
            failureReceipt = .init(completion:completion,noticeKey:noticeKey ?? "wpGenieServerFailed",
                code:WorkplaceGenieAnalysisClient.backendDiagnosticCode(from:diagnostics))
        }
    }
    func failure(accountID:String,projectID:UUID)->WorkplaceSmallDispoFailureReceipt? {
        guard state.accountID == accountID,state.active == nil,let failureReceipt,
              failureReceipt.matches(accountID:accountID,projectID:projectID),state.failedCompletion == failureReceipt.completion else{return nil}
        return failureReceipt
    }
    @discardableResult func dismissFailure(_ receipt:WorkplaceSmallDispoFailureReceipt,accountID:String,projectID:UUID)->Bool {
        guard failure(accountID:accountID,projectID:projectID) == receipt,state.dismissFailure(receipt.completion.ticket) else{return false}
        failureReceipt=nil;noticeKey=nil;return true
    }
    func beginSelection(_ ticket:WorkplaceSmallDispoJobState.Ticket,cancel:@escaping ()->Void)->Bool {
        guard state.canSelectToday(ticket) else{return false};selectionCancellation=cancel;return true
    }
    func endSelection(_ ticket:WorkplaceSmallDispoJobState.Ticket){if state.isCurrent(ticket){selectionCancellation=nil}}
    func cancelSelection(controller:WorkplaceSmallDispoController){if self.controller === controller{selectionCancellation?();selectionCancellation=nil}}
    func noteManualChoice(){selectionCancellation?();selectionCancellation=nil;state.noteManualChoice()}
}

/// The current attempt's numeric transport and closed response code. Each attempt
/// owns its own bounded recorder, so late callbacks cannot replace a new run.
/// No source identifiers, text, hashes, credentials or persistence are used.
final class WorkplaceSmallDispoTransportMetrics:@unchecked Sendable {
    private let lock=NSLock()
    private var values:[WorkplaceGenieAnalysisClient.TransportDiagnostics.Phase:WorkplaceGenieAnalysisClient.TransportDiagnostics]=[:]
    func record(_ value:WorkplaceGenieAnalysisClient.TransportDiagnostics) {
        lock.lock();defer{lock.unlock()};values[value.phase]=value
    }
    func snapshot(for phase:WorkplaceGenieAnalysisClient.TransportDiagnostics.Phase)->WorkplaceGenieAnalysisClient.TransportDiagnostics? {
        lock.lock();defer{lock.unlock()};return values[phase]
    }
}

@available(iOS 16.0, *)
@MainActor final class WorkplaceSmallDispoController:ObservableObject {
    let project:WorkplaceLocalProject
    let originals:WorkplaceScreenplayStore
    let archive:WorkplacePersonalDispoStore
    @Published private(set) var drafts:[WorkplaceScreenplayDraft]=[]
    @Published private(set) var trashedDrafts:[WorkplaceScreenplayDraft]=[]
    @Published private(set) var saved:WorkplacePersonalDispoStore.State?
    @Published private(set) var loading=false
    @Published private(set) var busy=false
    @Published private(set) var stage:WorkplaceGenieAnalysisClient.ProgressStage?
    @Published private(set) var analysisStartedUptime:TimeInterval?
    @Published private(set) var completedDocumentID:UUID?
    @Published private(set) var automaticTodayDocumentID:UUID?
    @Published private(set) var reusedImportDocumentID:UUID?
    @Published private(set) var infoKey:String?
    @Published private(set) var projection:WorkplacePersonalDispoProjection?
    @Published var noticeKey:String?
    private(set) var transportMetrics=WorkplaceSmallDispoTransportMetrics()
    private var operation:Task<Void,Never>?
    private var runID:UUID?
    static let changed=Notification.Name("CineGeniusPersonalDispoChanged")
    init(project:WorkplaceLocalProject,originals:WorkplaceScreenplayStore? = nil,archive:WorkplacePersonalDispoStore? = nil) {
        self.project=project
        self.originals=originals ?? WorkplaceLocalProjectScope.screenplayStore(project:project)
        self.archive=archive ?? WorkplacePersonalDispoStore(root:project.storageRoot.appendingPathComponent("PersonalDispo",isDirectory:true),projectID:project.id,authorization:project.workspaceContext?.authorization)
    }
    var selectedDraft:WorkplaceScreenplayDraft? {guard let id=saved?.selection?.sourceDocumentID else{return nil};return drafts.first{$0.id == id}}
    var analysisElapsedSeconds:Int {guard let start=analysisStartedUptime else{return 0};return Int(max(0,ProcessInfo.processInfo.systemUptime-start))}
    func saveAnalysisPreference(scope:WorkplacePersonalDispoAnalysisScope?,reset:Bool = false) async -> Bool {
        guard !busy,!loading else{return false};busy=true;noticeKey=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
                try await project.authorizeStorage()
                let preference=reset ? nil:WorkplacePersonalDispoAnalysisPreference(scope:try scope?.validated(),confirmedAt:Date())
                let next=try await archive.saveAnalysisPreference(preference,expectedRevision:saved?.revision)
                saved=next;infoKey="wpDispoProfileSaved";return true
            }
        }catch is CancellationError{return false}catch{noticeKey=Self.errorKey(error);return false}
    }
    func correctTimeKind(_ kind:WorkplacePersonalDispoTimeKind,timeID:String,dayID:String,draftID:UUID,analysisFingerprint:String) async -> Bool {
        guard !busy,!loading,let draft=drafts.first(where:{$0.id == draftID}),let record=record(draftID,analysisFingerprint:analysisFingerprint),let revision=saved?.revision else{return false}
        busy=true;noticeKey=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
                try await project.authorizeStorage()
                let current=try await originals.loadDrafts()
                guard current.contains(where:{$0.id == draft.id && $0.revision == record.sourceRevision && $0.document == draft.document}) else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
                _ = try await originals.readOriginal(id:draftID)
                let archive=self.archive
                let next=try await originals.withActiveCallSheet(id:draft.id,expectedRevision:draft.revision,expectedManagementRevision:draft.managementRevision){
                    try await archive.setTimeKind(kind,timeID:timeID,dayID:dayID,analysisFingerprint:analysisFingerprint,sourceRevision:record.sourceRevision,document:draft.document,expectedRevision:revision)
                }
                if let selection=next.selection,selection.sourceDocumentID == draft.id,selection.analysisFingerprint == analysisFingerprint {
                    projection=try WorkplacePersonalDispoProjection.make(record:record,document:draft.document,selection:selection,projectID:project.id,timeCorrections:next.corrections(for:record,dayID:selection.dayID),localReview:next.localReview(for:record,dayID:selection.dayID))
                }
                saved=next;NotificationCenter.default.post(name:Self.changed,object:project.id);return true
            }
        }catch is CancellationError{return false}catch{noticeKey=Self.errorKey(error);return false}
    }
    func record(_ id:UUID,analysisFingerprint:String? = nil)->WorkplacePersonalDispoStoredAnalysis? {
        guard drafts.contains(where:{$0.id == id && !$0.isTrashed}) else{return nil}
        if let analysisFingerprint {return saved?.allAnalyses.first{$0.analysis.documentID == id && (try? $0.analysis.fingerprint()) == analysisFingerprint}}
        return saved?.analyses.first{$0.analysis.documentID == id}
    }
    func reload() async {
        guard !loading,!busy else{return};loading=true;defer{loading=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
            try await project.authorizeStorage()
            let source=try await originals.loadDrafts(includeTrashed:true),storedState=try await archive.load()
            let state=storedState?.excludingDocuments(Set(source.filter(\.isTrashed).map(\.id)))
            try Task.checkCancellation()
            let callSheets=source.filter{$0.effectiveDocumentType == .callSheet && $0.workspace?.productionTemplate == nil}
            let nextDrafts=callSheets.filter{!$0.isTrashed}
            var nextProjection:WorkplacePersonalDispoProjection?
            var nextNotice:String?
            if let selection=state?.selection,let draft=nextDrafts.first(where:{$0.id == selection.sourceDocumentID}),let stored=state?.record(for:selection) {
                if stored.sourceRevision != draft.revision{nextNotice="wpSmallSourceChanged"}
                else {
                    _ = try await originals.readOriginal(id:draft.id)
                    do {nextProjection=try WorkplacePersonalDispoProjection.make(record:stored,document:draft.document,selection:selection,projectID:project.id,timeCorrections:state?.corrections(for:stored,dayID:selection.dayID) ?? [],localReview:state?.localReview(for:stored,dayID:selection.dayID))}
                    catch {nextNotice="wpSmallChooseAgain"}
                }
            } else if state?.selection != nil {nextNotice="wpSmallChooseAgain"}
            try Task.checkCancellation()
            // Commit the verified snapshot together, keeping the previous
            // filled view visible while the original is being rechecked.
            drafts=nextDrafts;trashedDrafts=callSheets.filter(\.isTrashed);saved=state;projection=nextProjection;noticeKey=nextNotice
        
            }
        }catch is CancellationError{}catch{noticeKey=Self.errorKey(error);projection=nil}
    }
    func importFile(_ url:URL) async -> WorkplaceScreenplayDraft? {
        guard !busy,!loading else{return nil};busy=true;noticeKey=nil;infoKey=nil;reusedImportDocumentID=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
            try await project.authorizeStorage()
            let imported=try await originals.prepareImport(from:url,documentType:.callSheet)
            guard imported.effectiveDocumentType == .callSheet,imported.workspace?.productionTemplate == nil else{noticeKey="wpSmallWrongType";return nil}
            // Import can return an existing SHA-deduplicated document. Read the
            // actual post-import archive, not the screen's earlier snapshot.
            _ = try await originals.readOriginal(id:imported.id)
            let state=try await archive.load()
            try await project.authorizeStorage()
            let current=try await originals.loadDrafts(includeTrashed:true)
            try Task.checkCancellation()
            guard let draft=current.first(where:{$0.id == imported.id}),!draft.isTrashed,draft.document == imported.document,draft.revision == imported.revision else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
            trashedDrafts=current.filter{$0.effectiveDocumentType == .callSheet && $0.workspace?.productionTemplate == nil && $0.isTrashed}
            drafts=current.filter{$0.effectiveDocumentType == .callSheet && $0.workspace?.productionTemplate == nil && !$0.isTrashed}
            drafts.removeAll{$0.id == draft.id};drafts.insert(draft,at:0);saved=state?.excludingDocuments(Set(trashedDrafts.map(\.id)))
            return draft
        
            }
        }catch is CancellationError{return nil}catch{noticeKey=Self.errorKey(error);return nil}
    }
    enum AnalysisPreparation {case reused,needsAnalysis,failed}
    func prepareAnalysis(_ draft:WorkplaceScreenplayDraft,analysisScope:WorkplacePersonalDispoAnalysisScope?,force:Bool) async -> AnalysisPreparation {
        guard !busy,!loading else{return .failed}
        busy=true;noticeKey=nil;infoKey=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
            let scope=try analysisScope?.validated()
            try await project.authorizeStorage()
            let before=try await originals.loadDrafts(includeTrashed:true)
            guard let current=before.first(where:{$0.id == draft.id}),!current.isTrashed,current.document == draft.document,current.revision == draft.revision,current.managementRevision == draft.managementRevision else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
            let original=try await originals.readOriginal(id:draft.id)
            let state=try await archive.load()
            try Task.checkCancellation()
            saved=state?.excludingDocuments(Set(before.filter(\.isTrashed).map(\.id)))
            guard !force,let reused=state?.allAnalyses.first(where:{WorkplaceSmallDispoReusePolicy.canReuse($0,document:draft.document,sourceRevision:draft.revision,projectID:project.id,original:original,analysisScope:scope)}) else{return .needsAnalysis}
            let archive=self.archive,revision=state?.revision
            saved=try await originals.withActiveCallSheet(id:draft.id,expectedRevision:draft.revision,expectedManagementRevision:draft.managementRevision){
                try await archive.saveAnalysis(reused.analysis,document:draft.document,sourceRevision:draft.revision,expectedRevision:revision,origin:.localRulesV1)
            }
            saved=saved?.excludingDocuments(Set(before.filter(\.isTrashed).map(\.id)))
            reusedImportDocumentID=draft.id;infoKey="wpSmallAnalysisReused"
            return .reused
        
            }
        }catch is CancellationError{return .failed}catch{noticeKey=Self.errorKey(error);return .failed}
    }
    func retryDraft(for receipt:WorkplaceSmallDispoFailureReceipt,accountID:String)->WorkplaceScreenplayDraft? {
        guard !busy,!loading,WorkplaceSmallDispoActivity.shared.failure(accountID:accountID,projectID:project.id) == receipt else{return nil}
        if let context=project.workspaceContext {guard context.accountID == accountID,(try? context.check()) != nil else{return nil}}
        return drafts.first(where:{receipt.matches($0)})
    }
    func matchesRetryTicket(_ ticket:WorkplaceSmallDispoJobState.Ticket,accountID:String)->Bool {
        guard let receipt=WorkplaceSmallDispoActivity.shared.failure(accountID:accountID,projectID:project.id),receipt.completion.ticket == ticket else{return false}
        return retryDraft(for:receipt,accountID:accountID) != nil
    }
    func dismissFailure(_ receipt:WorkplaceSmallDispoFailureReceipt,accountID:String) {
        guard WorkplaceSmallDispoActivity.shared.dismissFailure(receipt,accountID:accountID,projectID:project.id) else{return}
        if noticeKey == receipt.noticeKey {noticeKey=nil}
    }
    func analyze(_ draft:WorkplaceScreenplayDraft,locale:String,analysisScope:WorkplacePersonalDispoAnalysisScope? = nil,accountID:String) {
        guard !busy,!loading else{return}
        let scope:WorkplacePersonalDispoAnalysisScope?
        do{scope=try analysisScope?.validated()}catch{noticeKey=Self.errorKey(error);return}
        let activity=WorkplaceSmallDispoActivity.shared
        guard let ticket=activity.begin(accountID:accountID,controller:self,draft:draft,scope:scope) else{
            noticeKey=WorkplaceGenieAnalysisClient.Failure.analysisBusy.titleKey;return
        }
        WorkplaceGenieAnalysisClient.resetDiagnostics()
        let attempt=WorkplacePersonalDispoAttemptDiagnostics.shared.begin()
        let metrics=WorkplaceSmallDispoTransportMetrics();transportMetrics=metrics
        let run=UUID();runID=run;busy=true;noticeKey=nil;infoKey=nil;completedDocumentID=nil;automaticTodayDocumentID=nil;stage = .preparing
        analysisStartedUptime=attempt.startedUptime
        operation=Task{@MainActor in
            await WorkplaceAnalysisWakeLeasePool.shared.withLease {
                var outcome=WorkplacePersonalDispoAttemptDiagnostics.Outcome.cancelled
                var handoff=WorkplaceSmallDispoJobState.Outcome.cancelled
                var didSave=false
                defer{
                    WorkplacePersonalDispoAttemptDiagnostics.shared.finish(attempt,outcome:outcome)
                    if runID == run{busy=false;stage=nil;operation=nil;runID=nil;analysisStartedUptime=nil}
                    activity.finish(ticket,outcome:handoff,noticeKey:noticeKey)
                    if didSave{NotificationCenter.default.post(name:Self.changed,object:project.id)}
                }
                do {
                    try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
                    try await project.authorizeStorage()
                    try checkJob(ticket)
                    let index=try await (project.workspaceContext?.projectsArchive ?? .shared).load()
                    try checkJob(ticket)
                    guard index.activeProjects.contains(where:{$0.id == project.id}) else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
                    try await project.authorizeStorage()
            let before=try await originals.loadDrafts(includeTrashed:true)
                    try checkJob(ticket)
                    guard let current=before.first(where:{$0.id == draft.id}),!current.isTrashed,current.document == draft.document,current.revision == draft.revision,current.managementRevision == draft.managementRevision else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
                    _ = try await originals.readOriginal(id:draft.id)
                    _ = try await archive.load()
                    try checkJob(ticket)
                    let result=try await WorkplacePersonalDispoClient().analyze(document:draft.document,locale:locale,analysisScope:scope,onProgress:{phase in
                        Task{@MainActor in if self.runID == run,activity.state.isCurrent(ticket){self.stage=phase}}
                    },onDiagnostics:{metrics.record($0)})
                    try checkJob(ticket);stage = .saving
                    guard try result.analysisScope?.validated() == scope else{throw WorkplaceGenieAnalysisClient.Failure.invalidResponse}
                    let after=try await originals.loadDrafts(includeTrashed:true)
                    try checkJob(ticket)
                    guard let current=after.first(where:{$0.id == draft.id}),!current.isTrashed,current.document == draft.document,current.revision == draft.revision,current.managementRevision == draft.managementRevision else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
                    _ = try await originals.readOriginal(id:draft.id)
                    let currentIndex=try await (project.workspaceContext?.projectsArchive ?? .shared).load()
                    try checkJob(ticket)
                    guard currentIndex.activeProjects.contains(where:{$0.id == project.id}) else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
                    let latest=try await archive.load()
                    try checkJob(ticket)
                    let archive=self.archive,revision=latest?.revision
                    var next=try await originals.withActiveCallSheet(id:draft.id,expectedRevision:draft.revision,expectedManagementRevision:draft.managementRevision){
                        try await archive.saveAnalysis(result,document:draft.document,sourceRevision:draft.revision,expectedRevision:revision,origin:.localRulesV1)
                    }
                    try checkJob(ticket);didSave=true;handoff = .review
                    saved=next.excludingDocuments(Set(after.filter(\.isTrashed).map(\.id)))
                    // The local result is a proposal only. Today changes only
                    // through confirmLocalReview after explicit person review.
                    completedDocumentID=draft.id;outcome = .succeeded
                
                    }
                }catch is CancellationError{outcome = Task.isCancelled ? .cancelled:.transportCancelled}
                catch{outcome=Self.attemptOutcome(error);noticeKey=Self.errorKey(error);handoff = .failed}
            }
        }
    }
    private func checkJob(_ ticket:WorkplaceSmallDispoJobState.Ticket)throws {
        try Task.checkCancellation()
        try project.workspaceContext?.check()
        guard WorkplaceSmallDispoActivity.shared.state.isCurrent(ticket) else{throw CancellationError()}
    }
    private enum DispoManagementAction {case rename(String),trash,restore}
    func renameDispo(_ draft:WorkplaceScreenplayDraft,title:String) async -> Bool {
        let value=title.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !value.isEmpty,value.count<=160,!value.unicodeScalars.contains(where:{CharacterSet.controlCharacters.contains($0)}) else{noticeKey="wpManageDispoInvalid";return false}
        return await manageDispo(draft,action:.rename(value))
    }
    func previewPermanentDeletion(_ draft:WorkplaceScreenplayDraft)async->WorkplacePermanentLocalDeletion.Preview? {
        guard !busy,!loading,let context=project.workspaceContext else{noticeKey="wpPermanentUnsupported";return nil}
        busy=true;defer{busy=false}
        do{return try await WorkplaceStorageOperation.run(context:context){
            try await project.authorizeStorage()
            let index=try await context.projectsArchive.load()
            return try await workplacePermanentDeletionArchive(context).previewDocument(draft,projectID:project.id,replacing:index.revision)
        }}catch{noticeKey=workplacePermanentDeletionErrorKey(error);return nil}
    }
    func deletePermanently(_ preview:WorkplacePermanentLocalDeletion.Preview)async->Bool {
        guard !busy,!loading,let context=project.workspaceContext else{noticeKey="wpPermanentUnsupported";return false}
        busy=true;noticeKey=nil
        let archive=workplacePermanentDeletionArchive(context)
        do{
            try await WorkplaceStorageOperation.run(context:context){try await context.authorize();try await archive.perform(preview)}
            completedDocumentID=nil;reusedImportDocumentID=nil;busy=false;await reload();noticeKey="wpPermanentDeleteComplete";return true
        }catch{
            let outcome=try? await archive.outcome(preview);busy=false
            if outcome == .completed{await reload();noticeKey="wpPermanentDeleteComplete";return true}
            noticeKey=outcome == .pending ? "wpPermanentDeletePending":workplacePermanentDeletionErrorKey(error);return false
        }
    }
    func trashDispo(_ draft:WorkplaceScreenplayDraft) async -> Bool {await manageDispo(draft,action:.trash)}
    func restoreDispo(_ draft:WorkplaceScreenplayDraft) async -> Bool {await manageDispo(draft,action:.restore)}
    private func manageDispo(_ draft:WorkplaceScreenplayDraft,action:DispoManagementAction) async -> Bool {
        guard !busy,!loading else{return false};busy=true;noticeKey=nil;infoKey=nil
        defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
            try await project.authorizeStorage()
            switch action {
            case .rename(let title):_ = try await originals.renameCallSheet(id:draft.id,title:title,expectedManagementRevision:draft.managementRevision)
            case .trash:_ = try await originals.trashCallSheet(id:draft.id,expectedManagementRevision:draft.managementRevision)
            case .restore:_ = try await originals.restoreCallSheet(id:draft.id,expectedManagementRevision:draft.managementRevision)
            }
            // The canonical sidecar is committed first. Re-read both stores;
            // hidden results are a view, not removal from analysis history.
            completedDocumentID=nil;reusedImportDocumentID=nil
            busy=false;await reload()
            NotificationCenter.default.post(name:Self.changed,object:project.id)
            return true
        
            }
        }catch is CancellationError{return false}
        catch{noticeKey=(error as? WorkplaceScreenplayStoreError) == .conflict ? "wpManageDispoConflict":"wpManageOperationFailed";return false}
    }
    func cancel(){WorkplaceSmallDispoActivity.shared.cancelSelection(controller:self);operation?.cancel()}
    private static func attemptOutcome(_ error:Error)->WorkplacePersonalDispoAttemptDiagnostics.Outcome {
        if let failure=error as? WorkplaceGenieAnalysisClient.Failure {
            switch failure {
            case .notConfigured:return .notConfigured
            case .localDispoOnly:return .inputInvalid
            case .tooLarge:return .responseTooLarge
            case .invalidResponse:return .responseInvalid
            case .connection:return .connectionFailed
            case .networkTimeout:return .networkTimeout
            case .accessExpired:return .accessExpired
            case .server:return .serverFailed
            case .draftChanged:return .sourceChanged
            case .invalidDocument,.noSourceStructure:return .inputInvalid
            case .providerIncomplete:return .providerIncomplete
            case .providerTimeout:return .providerTimeout
            case .unsupportedQuantity:return .responseInvalid
            case .invalidEvidence:return .invalidEvidence
            case .invalidSchema:return .invalidSchema
            case .sessionBudget:return .sessionBudget
            case .sourceTooLarge:return .sourceTooLarge
            case .analysisBusy,.providerBusy:return .busy
            }
        }
        if let failure=error as? WorkplacePersonalDispoError {
            switch failure {
            case .conflict,.invalidSelection:return .saveConflict
            case .invalidSource,.wrongProject:return .sourceChanged
            case .invalidEvidence:return .invalidEvidence
            case .invalidAnalysis:return .responseInvalid
            case .tooLarge:return .responseTooLarge
            case .saveFailed,.unavailable:return .saveFailed
            }
        }
        if let failure=error as? WorkplaceScreenplayStoreError {
            switch failure {
            case .cancelled:return .cancelled
            case .conflict,.notFound:return .sourceChanged
            case .tooLarge:return .sourceTooLarge
            case .invalidAnalysis,.importFailed,.encrypted,.noText:return .inputInvalid
            case .saveFailed:return .saveFailed
            }
        }
        return .saveFailed
    }
    func confirmLocalReview(_ draftReview:WorkplacePersonalDispoLocalReview,expectedRevision:Int) async -> Bool {
        guard !busy,!loading,saved?.revision == expectedRevision,
              let draft=drafts.first(where:{$0.id == draftReview.sourceDocumentID}),
              let stored=record(draft.id,analysisFingerprint:draftReview.analysisFingerprint),
              stored.origin == .localRulesV1,stored.sourceRevision == draft.revision,
              draftReview.dateISO != nil,draftReview.timeZoneID != nil else{noticeKey="wpDispoLocalInvalid";return false}
        WorkplaceSmallDispoActivity.shared.noteManualChoice()
        busy=true;noticeKey=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
                try await project.authorizeStorage()
                let current=try await originals.loadDrafts()
                guard current.contains(where:{$0.id == draft.id && !$0.isTrashed && $0.revision == draft.revision && $0.managementRevision == draft.managementRevision && $0.document == draft.document}) else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
                _ = try await originals.readOriginal(id:draft.id)
                var review=draftReview;review.confirmedAt=Date()
                _ = try review.validated(for:stored,document:draft.document)
                var selection=WorkplacePersonalDispoSelection(projectID:project.id,sourceDocumentID:draft.id,sourceSHA256:draft.document.sha256,analysisFingerprint:review.analysisFingerprint,dayID:review.dayID,personID:review.personID,department:review.department,role:review.role,confirmedDateISO:review.dateISO,timeZoneID:review.timeZoneID,confirmedAt:review.confirmedAt!)
                if let unit=review.unit,stored.analysis.days.first(where:{$0.id == review.dayID})?.availableUnits.contains(where:{WorkplacePersonalDispoAnalysis.sameUnit($0,unit)}) == true{selection.unit=unit}
                let archive=self.archive,choice=selection,confirmed=review
                let next=try await originals.withActiveCallSheet(id:draft.id,expectedRevision:draft.revision,expectedManagementRevision:draft.managementRevision){
                    try await archive.saveLocalReview(confirmed,selection:choice,document:draft.document,expectedRevision:expectedRevision)
                }
                try project.workspaceContext?.check();try Task.checkCancellation()
                let display=try WorkplacePersonalDispoProjection.make(record:stored,document:draft.document,selection:choice,projectID:project.id,localReview:confirmed)
                saved=next;projection=display;NotificationCenter.default.post(name:Self.changed,object:project.id);return true
            }
        }catch is CancellationError{return false}catch{noticeKey=Self.errorKey(error);return false}
    }
    func choose(draftID:UUID,dayID:String,personID:String?,dateISO:String?,zone:String,personalPlaceIDs:[String]?,department:String? = nil,unit:String? = nil,analysisFingerprint:String? = nil) async -> Bool {
        guard !busy,!loading,let draft=drafts.first(where:{$0.id == draftID}),let stored=record(draftID,analysisFingerprint:analysisFingerprint),let revision=saved?.revision else{return false}
        guard stored.origin != .localRulesV1 else{noticeKey="wpDispoLocalInvalid";return false}
        WorkplaceSmallDispoActivity.shared.noteManualChoice()
        busy=true;noticeKey=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
            try await project.authorizeStorage()
            let current=try await originals.loadDrafts()
            guard current.contains(where:{$0.id == draft.id && $0.revision == stored.sourceRevision && $0.document == draft.document}) else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
            _ = try await originals.readOriginal(id:draftID)
            let person=stored.analysis.days.first{$0.id == dayID}?.people.first{$0.id == personID}
            var selection=WorkplacePersonalDispoSelection(projectID:project.id,sourceDocumentID:draft.id,sourceSHA256:draft.document.sha256,analysisFingerprint:try stored.analysis.fingerprint(),dayID:dayID,personID:personID,department:department ?? person?.department,role:person?.role,confirmedDateISO:dateISO,timeZoneID:zone,confirmedAt:Date())
            selection.unit=unit
            selection.personalPlaceIDs=personalPlaceIDs
            let archive=self.archive,choice=selection
            let next=try await originals.withActiveCallSheet(id:draft.id,expectedRevision:draft.revision,expectedManagementRevision:draft.managementRevision){
                try await archive.saveSelection(choice,document:draft.document,expectedRevision:revision,preservingAnalysisFingerprint:analysisFingerprint)
            }
            let display=try WorkplacePersonalDispoProjection.make(record:stored,document:draft.document,selection:selection,projectID:project.id,timeCorrections:next.corrections(for:stored,dayID:selection.dayID),localReview:next.localReview(for:stored,dayID:selection.dayID))
            saved=next;projection=display;NotificationCenter.default.post(name:Self.changed,object:project.id);return true
        
            }
        }catch is CancellationError{return false}catch{noticeKey=Self.errorKey(error);return false}
    }
    func chooseUnit(_ unit:String,for value:WorkplacePersonalDispoProjection) async -> Bool {
        guard !busy,!loading,let previous=saved?.selection,let revision=saved?.revision,
              previous.sourceDocumentID == value.sourceDocumentID,previous.sourceSHA256 == value.sourceSHA256,
              previous.analysisFingerprint == value.analysisFingerprint,previous.dayID == value.dayID,
              let draft=drafts.first(where:{$0.id == value.sourceDocumentID}),
              let stored=record(value.sourceDocumentID,analysisFingerprint:value.analysisFingerprint),
              stored.sourceRevision == value.sourceRevision else{return false}
        guard stored.origin != .localRulesV1 else{noticeKey="wpDispoLocalInvalid";return false}
        WorkplaceSmallDispoActivity.shared.noteManualChoice()
        busy=true;noticeKey=nil;defer{busy=false}
        do {
            return try await WorkplaceStorageOperation.run(context:project.workspaceContext) {
            try await project.authorizeStorage()
            let current=try await originals.loadDrafts()
            guard current.contains(where:{$0.id == draft.id && $0.revision == stored.sourceRevision && $0.document == draft.document}) else{throw WorkplaceGenieAnalysisClient.Failure.draftChanged}
            _ = try await originals.readOriginal(id:draft.id)
            let selection=try WorkplaceSmallDispoPinnedSelectionPolicy.choosingUnit(unit,selection:previous,projection:value,record:stored,now:Date())
            let archive=self.archive
            let next=try await originals.withActiveCallSheet(id:draft.id,expectedRevision:draft.revision,expectedManagementRevision:draft.managementRevision){
                try await archive.saveSelection(selection,document:draft.document,expectedRevision:revision,preservingAnalysisFingerprint:value.analysisFingerprint)
            }
            let display=try WorkplacePersonalDispoProjection.make(record:stored,document:draft.document,selection:selection,projectID:project.id,timeCorrections:next.corrections(for:stored,dayID:selection.dayID),localReview:next.localReview(for:stored,dayID:selection.dayID))
            saved=next;projection=display;NotificationCenter.default.post(name:Self.changed,object:project.id);return true
        
            }
        }catch is CancellationError{return false}catch{noticeKey=Self.errorKey(error);return false}
    }
    static func errorKey(_ error:Error)->String {
        if let failure=error as? WorkplaceGenieAnalysisClient.Failure{return failure.titleKey}
        if let failure=error as? WorkplaceScreenplayStoreError{return failure.titleKey}
        if let failure=error as? WorkplacePersonalDispoError {
            switch failure {
            case .conflict,.invalidSelection:return "wpSmallChooseAgain"
            case .invalidEvidence,.invalidAnalysis:return "wpSmallInvalidAnalysis"
            case .invalidSource:return "wpSmallSourceChanged"
            case .tooLarge:return "wpGenieSourceTooLarge"
            default:return "wpSmallSaveFailed"
            }
        }
        return "wpSmallSaveFailed"
    }
}
#endif

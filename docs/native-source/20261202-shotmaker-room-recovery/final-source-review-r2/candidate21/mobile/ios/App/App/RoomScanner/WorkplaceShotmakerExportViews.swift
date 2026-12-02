#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI
import PDFKit
import UIKit

@available(iOS 16.0, *)
@MainActor struct ShotmakerExportScreen:View {
    let document:ShotmakerDocument
    let libraryRevision:Int
    let activeSetupID:UUID
    let project:WorkplaceLocalProject
    let accountID:String
    @ObservedObject var strings:ScannerStrings
    let isCurrent:@MainActor()->Bool
    let onSaveDestination:(ShotmakerTeamDestination)async->Bool
    @Environment(\.workplaceTeamWebSession) private var session
    @Environment(\.workplaceSmallAccountID) private var callerID
    @Environment(\.scenePhase) private var systemPhase
    private var phase:ScenePhase {ShotmakerPresentationLifecycle.phase(context:project.workspaceContext,fallback:systemPhase)}
    @Environment(\.dismiss) private var dismiss
    @StateObject private var transfers:WorkplaceShotmakerTransferCoordinator
    @State private var selectedSetups:Set<UUID>
    @State private var selectedShots:Set<UUID> = []
    @State private var prepared:ShotmakerExportPayload?
    @State private var preparedSource:ShotmakerDocument?
    @State private var destination:ShotmakerTeamDestination?
    @State private var panel:Panel?
    @State private var removing:UUID?
    @State private var preparing=false
    @State private var failed=false
    @State private var preparation:Task<Void,Never>?
    @State private var preparationID=UUID()
    @State private var previewing:UUID?
    @State private var previewRequest=UUID()

    private enum Panel:Identifiable {
        case preview(ShotmakerExportPayload),share(ShotmakerExportPayload),target
        var id:String {switch self{case .preview(let p):return "preview-"+p.digest;case .share(let p):return "share-"+p.digest;case .target:return "target"}}
    }
    init(document:ShotmakerDocument,libraryRevision:Int,activeSetupID:UUID,project:WorkplaceLocalProject,accountID:String,strings:ScannerStrings,isCurrent:@escaping @MainActor()->Bool,initialShotID:UUID?=nil,onSaveDestination:@escaping(ShotmakerTeamDestination)async->Bool) {
        self.document=document;self.libraryRevision=libraryRevision;self.activeSetupID=activeSetupID
        self.project=project;self.accountID=accountID;self.strings=strings;self.isCurrent=isCurrent;self.onSaveDestination=onSaveDestination
        _transfers=StateObject(wrappedValue:.init(project:project,accountID:accountID,isCurrent:isCurrent))
        let initial=initialShotID == nil && document.setups.contains{$0.id == activeSetupID} ? Set([activeSetupID]):Set<UUID>()
        _selectedSetups=State(initialValue:initial)
        _selectedShots=State(initialValue:Set(initialShotID.map{document.cameraViews(for:$0).map(\.id)} ?? []))
        _destination=State(initialValue:document.teamDestination.flatMap{$0.valid && $0.accountID == accountID ? $0:nil})
    }
    private var selection:ShotmakerExportSelection {
        .init(setupIDs:document.setups.filter{selectedSetups.contains($0.id)}.map(\.id),shotIDs:document.shots.filter{selectedShots.contains($0.id)}.map(\.id))
    }
    private var sessionIdentity:ObjectIdentifier? {session.map{ObjectIdentifier($0)}}
    private var jobs:[ShotmakerTransferJob] {
        transfers.jobs.filter{$0.documentID == document.id && $0.projectID == project.id && $0.accountID == accountID}
            .sorted{$0.createdAt == $1.createdAt ? $0.id.uuidString<$1.id.uuidString:$0.createdAt>$1.createdAt}
    }
    private var editing:Bool {prepared == nil && !preparing && !transfers.running}
    private func scopeValid()->Bool {
        guard isCurrent(),document.ownerID == accountID,document.projectID == project.id,!project.isTrashed,
              let context=project.workspaceContext,context.accountID == accountID else{return false}
        return (try? context.authorization.check()) != nil
    }
    private func canAct()->Bool {phase == .active && scopeValid()}
    var body:some View {
        NavigationStack {
            List {
                Section {
                    Text(strings.text(prepared == nil ? "smExportHelp":"smExportPreparedHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                    counts(prepared?.selection ?? selection,source:preparedSource ?? document)
                    if prepared == nil{Text(strings.text("smExportSelectionLimits")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                }
                if let payload=prepared {preparedSection(payload)}else{selectionSections}
                if failed {Section{Text(strings.text("smExportFailed")).font(.footnote).foregroundColor(.red).accessibilityIdentifier("sm.export.error")}}
                if let payload=prepared {teamSection(payload)}
                if transfers.running {
                    Section {
                        if let progress=transfers.progress{ProgressView(value:progress)}else{ProgressView()}
                        Text(strings.text("loading")).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                    }
                }
                if let key=transfers.noticeKey {Section{Text(strings.text(key)).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}}
                if !jobs.isEmpty {Section(strings.text("smTransferPending")){ForEach(jobs){job in jobRow(job)}}}
            }
            .scrollContentBackground(.hidden).workplaceScreenBackground()
            .navigationTitle(strings.text("smExportTitle")).navigationBarTitleDisplayMode(.inline)
            .toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("done")){pause();dismiss()}.frame(minHeight:44)}}
        }
        .tint(WorkplaceTheme.accent)
        .environment(\.workplaceWorkspaceContext,project.workspaceContext).workplaceWorkspaceProtected(strings:strings)
        .task(id:sessionIdentity){transfers.bind(session:session);if canAct(){await transfers.load()}}
        .onDisappear{pause()}
        .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in pause()}
        .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspacePresentationBecameVisible)){notification in
            guard systemPhase != .active,let context=project.workspaceContext,
                  notification.object as? WorkplaceWorkspaceContext === context,context.presentationMayRecover else{return}
            transfers.bind(session:session);Task{if canAct(){await transfers.load()}}
        }
        .onChange(of:phase){value in
            if value != .active{pause()}else{transfers.bind(session:session);Task{if canAct(){await transfers.load()}}}
        }
        .onChange(of:callerID){_ in if !scopeValid(){clearPresentation()}}
        .onChange(of:document.id){_ in clearPresentation()}
        .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspaceAuthorizationChanged)){_ in if !scopeValid(){clearPresentation()}}
        .sheet(item:$panel){value in panelContent(value)}
        .alert(strings.text("smTransferRemoveLocal"),isPresented:Binding(get:{removing != nil},set:{if !$0{removing=nil}})){
            Button(strings.text("smTransferRemoveLocal"),role:.destructive){if let id=removing{removing=nil;Task{if canAct(){await transfers.discardLocal(jobID:id)}}}}
            Button(strings.text("cancel"),role:.cancel){removing=nil}
        }message:{Text(strings.text("smTransferRemoveLocalHelp"))}
    }
    @ViewBuilder private var selectionSections:some View {
        Section(strings.text("smExportSetups")) {
            ForEach(document.setups){setup in
                checkRow(setup.title,selected:selectedSetups.contains(setup.id)){
                    if selectedSetups.contains(setup.id){selectedSetups.remove(setup.id)}else{selectedSetups.insert(setup.id)}
                }
            }
        }
        Section(strings.text("smExportShots")) {
            ForEach(document.logicalShots){shot in
                let ids=Set(document.cameraViews(for:shot.id).map(\.id)),chosen=Set(document.cameraViews(for:shot.id).map(\.id)).isSubset(of:selectedShots)
                Button {
                    if chosen{selectedShots.subtract(ids)}else{selectedShots.formUnion(ids)}
                    failed=false
                }label:{HStack(alignment:.top,spacing:10){checkmark(chosen);cameraGroupDescription(document.cameraViews(for:shot.id),source:document)}.frame(maxWidth:.infinity,minHeight:44,alignment:.leading).contentShape(Rectangle())}
                    .buttonStyle(.plain).disabled(!editing || !canAct() || ids.isEmpty).accessibilityAddTraits(chosen ? .isSelected:[])
            }
        }
        Section {
            if preparing{ProgressView(strings.text("smExportPDF"))}
            Button{preparePDF()}label:{Label(strings.text("smExportPDF"),systemImage:"doc").frame(maxWidth:.infinity,minHeight:44)}
                .buttonStyle(.borderedProminent).foregroundColor(WorkplaceTheme.adaptive(0xFFFFFF,0x101115))
                .disabled(!editing || !selection.valid || !canAct()).accessibilityIdentifier("sm.export.prepare")
            if selection.setupIDs.isEmpty && selection.shotIDs.isEmpty {Text(strings.text("smExportEmpty")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}
        }
    }
    @ViewBuilder private func preparedSection(_ payload:ShotmakerExportPayload)->some View {
        let source=preparedSource ?? document
        Section {
            Text(payload.name).font(.caption).foregroundColor(WorkplaceTheme.secondary).textSelection(.enabled)
            Text(strings.text("smTransferRevision",["revision":String(payload.libraryRevision)])).font(.caption).foregroundColor(WorkplaceTheme.secondary)
            ForEach(source.setups.filter{payload.selection.setupIDs.contains($0.id)}){setup in Label(setup.title,systemImage:"square.stack").fixedSize(horizontal:false,vertical:true)}
            let groups=(try? WorkplaceShotmakerExporter.selectedCameraViewGroups(document:source,selection:payload.selection)) ?? []
            ForEach(groups.indices,id:\.self){index in cameraGroupDescription(groups[index],source:source)}
            Button{panel = .preview(payload)}label:{Label(strings.text("smExportPreview"),systemImage:"doc.text.magnifyingglass").frame(minHeight:44)}.disabled(!canAct())
            Button{panel = .share(payload)}label:{Label(strings.text("smExportShare"),systemImage:"square.and.arrow.up").frame(minHeight:44)}.disabled(!canAct())
            Button{prepared=nil;preparedSource=nil;failed=false}label:{Label(strings.text("smExportChangeSelection"),systemImage:"checklist").frame(minHeight:44)}.disabled(transfers.running || !canAct())
        }
    }
    @ViewBuilder private func teamSection(_ payload:ShotmakerExportPayload)->some View {
        Section(strings.text("smTeamTarget")) {
            if let destination {Text(targetName(destination)).font(.subheadline).fixedSize(horizontal:false,vertical:true)}
            else {Text(strings.text("smExportNoTarget")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}
            Button{panel = .target}label:{Label(strings.text("smExportTargetChoose"),systemImage:"folder").frame(minHeight:44)}.disabled(transfers.running || !canAct())
            if let destination {
                let existing=jobs.contains{$0.matchesLogicalSource(payload,destination:destination)}
                if existing {Text(strings.text("smExportExistingAttempt")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}
                Button{Task{guard canAct() else{return};await transfers.send(payload,destination:destination)}}label:{Label(strings.text("smTransferSend"),systemImage:"paperplane").frame(maxWidth:.infinity,minHeight:44)}
                    .buttonStyle(.bordered).disabled(existing || transfers.running || !canAct()).accessibilityIdentifier("sm.export.send")
            }
        }
    }
    private func jobRow(_ job:ShotmakerTransferJob)->some View {
        ShotmakerStoredTransferRow(job:job,strings:strings,busy:transfers.running || previewing != nil,allowed:canAct(),onPreview:{preview(job.id)},onRetry:{Task{guard canAct() else{return};await transfers.retry(jobID:job.id)}},onDiscard:{removing=job.id})
    }
    private func counts(_ value:ShotmakerExportSelection,source:ShotmakerDocument)->some View {
        let count=(try? WorkplaceShotmakerExporter.selectedCameraViewGroups(document:source,selection:value).count) ?? value.shotIDs.count
        return Text(strings.text("smExportSetups")+": "+String(value.setupIDs.count)+" · "+strings.text("smExportShots")+": "+String(count))
            .font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)
    }
    private func checkRow(_ title:String,selected:Bool,action:@escaping()->Void)->some View {
        Button{action();failed=false}label:{HStack(alignment:.top,spacing:10){checkmark(selected);Text(title).foregroundColor(WorkplaceTheme.ink).fixedSize(horizontal:false,vertical:true).frame(maxWidth:.infinity,alignment:.leading)}.frame(maxWidth:.infinity,minHeight:44,alignment:.leading).contentShape(Rectangle())}
            .buttonStyle(.plain).disabled(!editing || !canAct()).accessibilityAddTraits(selected ? .isSelected:[])
    }
    private func checkmark(_ selected:Bool)->some View {Image(systemName:selected ? "checkmark.circle.fill":"circle").foregroundColor(WorkplaceTheme.accent).frame(width:24).accessibilityHidden(true)}
    private func shotDescription(_ shot:ShotmakerShot,source:ShotmakerDocument? = nil)->some View {
        let profile=(source ?? document).cameraProfile(for:shot.cameraProfileID)
        let name=profile?.name ?? (shot.cameraName.isEmpty ? strings.text("planFilmNotSpecified"):shot.cameraName)
        return VStack(alignment:.leading,spacing:4) {
            Text(strings.text("smNumber")+" "+shot.number).font(.subheadline.weight(.medium)).foregroundColor(WorkplaceTheme.ink)
            HStack(spacing:6){
                if let profile{Circle().fill(profile.color.swiftUIColor).frame(width:10,height:10).overlay(Circle().stroke(WorkplaceTheme.ink.opacity(0.6),lineWidth:1))}
                Text(strings.text("planCamera")+" "+name).fixedSize(horizontal:false,vertical:true)
            }.font(.caption).foregroundColor(WorkplaceTheme.secondary).accessibilityElement(children:.ignore)
                .accessibilityLabel(strings.text("planCamera")+" "+name+(profile.map{", "+strings.text($0.color.titleKey)} ?? ""))
            let context=[shot.episode.isEmpty ? "":strings.text("wpContinuityEpisode")+" "+shot.episode,shot.scene.isEmpty ? "":strings.text("wpContinuityScene")+" "+shot.scene].filter{!$0.isEmpty}.joined(separator:" · ")
            if !context.isEmpty{Text(context).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)}
        }.frame(maxWidth:.infinity,alignment:.leading)
    }
    @ViewBuilder private func cameraGroupDescription(_ views:[ShotmakerShot],source:ShotmakerDocument)->some View {
        if let first=views.first {
            if views.count==1 {shotDescription(first,source:source)}
            else {
                VStack(alignment:.leading,spacing:4){
                    Text(strings.text("smNumber")+" "+first.number).font(.subheadline.weight(.medium)).foregroundColor(WorkplaceTheme.ink)
                    ForEach(views){view in
                        let profile=source.cameraProfile(for:view.cameraProfileID),name=source.cameraProfile(for:view.cameraProfileID)?.name ?? view.cameraName
                        HStack(alignment:.firstTextBaseline,spacing:6){
                            if let profile{Circle().fill(profile.color.swiftUIColor).frame(width:10,height:10).overlay(Circle().stroke(WorkplaceTheme.ink.opacity(0.6),lineWidth:1))}
                            Text(strings.text("planCamera")+" "+name).fixedSize(horizontal:false,vertical:true)
                            if let focal=view.cameraSettings?.focalLengthMM{Text(strings.number(focal)+" mm").fixedSize(horizontal:false,vertical:true)}
                        }.font(.caption).foregroundColor(WorkplaceTheme.secondary)
                    }
                    let context=[first.episode.isEmpty ? "":strings.text("wpContinuityEpisode")+" "+first.episode,first.scene.isEmpty ? "":strings.text("wpContinuityScene")+" "+first.scene].filter{!$0.isEmpty}.joined(separator:" · ")
                    if !context.isEmpty{Text(context).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)}
                }.frame(maxWidth:.infinity,alignment:.leading)
            }
        }
    }
    private func targetName(_ target:ShotmakerTeamDestination)->String {
        let value=[target.teamName,target.folderName].filter{!$0.isEmpty}.joined(separator:" / ")
        return value.isEmpty ? strings.text("smTeamTarget"):value
    }
    @ViewBuilder private func panelContent(_ value:Panel)->some View {
        switch value {
        case .preview(let payload):
            NavigationStack{ShotmakerLocalPDFView(payload:payload).workplaceScreenBackground().navigationTitle(strings.text("smExportPreview")).navigationBarTitleDisplayMode(.inline).toolbar{ToolbarItem(placement:.confirmationAction){Button(strings.text("done")){panel=nil}}}}
                .environment(\.workplaceWorkspaceContext,project.workspaceContext).workplaceWorkspaceProtected(strings:strings)
        case .share(let payload):ShotmakerPDFActivitySheet(payload:payload){panel=nil}
        case .target:
            ShotmakerTeamTargetScreen(project:project,accountID:accountID,strings:strings,initial:destination){value in
                guard canAct(),value.valid,value.accountID == accountID else{return false}
                let saved=await onSaveDestination(value)
                guard saved,canAct() else{return false}
                destination=value;return true
            }
        }
    }
    private func preparePDF() {
        guard editing,selection.valid,canAct() else{return}
        let chosen=selection,run=UUID();preparationID=run;preparing=true;failed=false
        preparation=Task { @MainActor in
            defer{if preparationID == run{preparing=false;preparation=nil}}
            await Task.yield()
            guard preparationID == run,!Task.isCancelled,canAct() else{return}
            do {
                let payload=try WorkplaceShotmakerExporter.prepare(document:document,libraryRevision:libraryRevision,projectName:project.name,strings:strings,selection:chosen)
                guard preparationID == run,!Task.isCancelled,canAct() else{return}
                prepared=payload;preparedSource=document
            }catch{if preparationID == run,!Task.isCancelled{failed=true}}
        }
    }
    private func preview(_ id:UUID) {
        guard canAct(),previewing == nil,!transfers.running,let context=project.workspaceContext else{return}
        let generation=context.authorization.generation(),request=UUID();previewRequest=request;previewing=id
        Task {
            defer{if previewRequest == request{previewing=nil}}
            let payload=await transfers.payloadPreview(jobID:id)
            guard previewRequest == request,canAct(),(try? context.authorization.check(generation)) != nil else{return}
            if let payload{panel = .preview(payload)}
        }
    }
    private func pause(){transfers.pause();previewRequest=UUID();previewing=nil;preparationID=UUID();preparation?.cancel();preparation=nil;preparing=false}
    private func clearPresentation(){pause();panel=nil;prepared=nil;preparedSource=nil;removing=nil}
}

/// Project-level history does not require an originating Shotmaker document.
/// Its preserved journal remains reachable even when that shotlist was deleted.
@available(iOS 16.0, *)
@MainActor struct ShotmakerProjectTransfersScreen:View {
    let project:WorkplaceLocalProject
    let accountID:String
    @ObservedObject var strings:ScannerStrings
    let isCurrent:@MainActor()->Bool
    @Environment(\.workplaceTeamWebSession) private var session
    @Environment(\.workplaceSmallAccountID) private var callerID
    @Environment(\.scenePhase) private var systemPhase
    private var phase:ScenePhase {ShotmakerPresentationLifecycle.phase(context:project.workspaceContext,fallback:systemPhase)}
    @Environment(\.dismiss) private var dismiss
    @StateObject private var transfers:WorkplaceShotmakerTransferCoordinator
    @State private var preview:ShotmakerStoredPDFPreview?
    @State private var previewing:UUID?
    @State private var previewRequest=UUID()
    @State private var removing:UUID?
    init(project:WorkplaceLocalProject,accountID:String,strings:ScannerStrings,isCurrent:@escaping @MainActor()->Bool) {
        self.project=project;self.accountID=accountID;self.strings=strings;self.isCurrent=isCurrent
        _transfers=StateObject(wrappedValue:.init(project:project,accountID:accountID,isCurrent:isCurrent))
    }
    private var sessionIdentity:ObjectIdentifier? {session.map{ObjectIdentifier($0)}}
    private var jobs:[ShotmakerTransferJob] {
        transfers.jobs.filter{$0.projectID == project.id && $0.accountID == accountID}
            .sorted{$0.createdAt == $1.createdAt ? $0.id.uuidString<$1.id.uuidString:$0.createdAt>$1.createdAt}
    }
    private func scopeValid()->Bool {
        guard isCurrent(),!project.isTrashed,let context=project.workspaceContext,context.accountID == accountID else{return false}
        return (try? context.authorization.check()) != nil
    }
    private func canAct()->Bool {phase == .active && scopeValid()}
    var body:some View {
        NavigationStack {
            List {
                if jobs.isEmpty && transfers.noticeKey == nil{Text(strings.text("smTransferEmpty")).foregroundColor(WorkplaceTheme.secondary)}
                ForEach(jobs){job in
                    ShotmakerStoredTransferRow(job:job,strings:strings,busy:transfers.running || previewing != nil,allowed:canAct(),onPreview:{openPreview(job.id)},onRetry:{Task{guard canAct() else{return};await transfers.retry(jobID:job.id)}},onDiscard:{removing=job.id})
                }
                if transfers.running || previewing != nil {
                    if let progress=transfers.progress{ProgressView(value:progress)}else{ProgressView(strings.text("loading"))}
                }
                if let key=transfers.noticeKey {
                    Text(strings.text(key)).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                    Button(strings.text("retry")){Task{if canAct(){await transfers.load()}}}.frame(minHeight:44).disabled(transfers.running || !canAct())
                }
            }.scrollContentBackground(.hidden).workplaceScreenBackground()
                .navigationTitle(strings.text("smTransferPending")).navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("done")){pause();dismiss()}.frame(minHeight:44)}}
        }.tint(WorkplaceTheme.accent)
            .environment(\.workplaceWorkspaceContext,project.workspaceContext).workplaceWorkspaceProtected(strings:strings)
            .task(id:sessionIdentity){transfers.bind(session:session);if canAct(){await transfers.load()}}
            .onDisappear{pause()}
        .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in pause()}
        .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspacePresentationBecameVisible)){notification in
            guard systemPhase != .active,let context=project.workspaceContext,
                  notification.object as? WorkplaceWorkspaceContext === context,context.presentationMayRecover else{return}
            transfers.bind(session:session);Task{if canAct(){await transfers.load()}}
        }
            .onChange(of:phase){value in if value != .active{pause()}else{transfers.bind(session:session);Task{if canAct(){await transfers.load()}}}}
            .onChange(of:callerID){_ in if !scopeValid(){pause();preview=nil;removing=nil}}
            .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspaceAuthorizationChanged)){_ in if !scopeValid(){pause();preview=nil;removing=nil}}
            .sheet(item:$preview){value in
                NavigationStack{ShotmakerLocalPDFView(payload:value.payload).workplaceScreenBackground().navigationTitle(strings.text("smExportPreview")).navigationBarTitleDisplayMode(.inline).toolbar{ToolbarItem(placement:.confirmationAction){Button(strings.text("done")){preview=nil}}}}
                    .environment(\.workplaceWorkspaceContext,project.workspaceContext).workplaceWorkspaceProtected(strings:strings)
            }
            .alert(strings.text("smTransferRemoveLocal"),isPresented:Binding(get:{removing != nil},set:{if !$0{removing=nil}})){
                Button(strings.text("smTransferRemoveLocal"),role:.destructive){if let id=removing{removing=nil;Task{if canAct(){await transfers.discardLocal(jobID:id)}}}}
                Button(strings.text("cancel"),role:.cancel){removing=nil}
            }message:{Text(strings.text("smTransferRemoveLocalHelp"))}
    }
    private func openPreview(_ id:UUID) {
        guard canAct(),previewing == nil,!transfers.running,let context=project.workspaceContext else{return}
        let generation=context.authorization.generation(),request=UUID();previewRequest=request;previewing=id
        Task {
            defer{if previewRequest == request{previewing=nil}}
            let payload=await transfers.payloadPreview(jobID:id)
            guard previewRequest == request,canAct(),(try? context.authorization.check(generation)) != nil else{return}
            if let payload{preview = .init(payload:payload)}
        }
    }
    private func pause(){transfers.pause();previewRequest=UUID();previewing=nil}
}

private struct ShotmakerStoredPDFPreview:Identifiable {let payload:ShotmakerExportPayload;var id:String{payload.digest}}

@available(iOS 16.0, *)
@MainActor private struct ShotmakerStoredTransferRow:View {
    let job:ShotmakerTransferJob
    @ObservedObject var strings:ScannerStrings
    let busy:Bool
    let allowed:Bool
    let onPreview:()->Void
    let onRetry:()->Void
    let onDiscard:()->Void
    var body:some View {
        let confirmed=job.deliveryConfirmed
        let notCommitted=job.settledWithoutCommit
        let statusKey=confirmed ? (job.reconciliation?.isCommitted==true ? "wpTeamTransferCommittedReceipt":"smTransferConfirmed") : notCommitted ? "wpTeamTransferNotCommitted":job.state == .prepared ? "smTransferPrepared":"smTransferWaiting"
        let target=[job.destination.teamName,job.destination.folderName].filter{!$0.isEmpty}.joined(separator:" / ")
        VStack(alignment:.leading,spacing:8) {
            Label(strings.text(statusKey),systemImage:confirmed ? "checkmark.circle":notCommitted ? "xmark.circle":"clock").font(.subheadline.weight(.medium))
            Text(target.isEmpty ? strings.text("smTeamTarget"):target).font(.subheadline).fixedSize(horizontal:false,vertical:true)
            Text(strings.text("smTransferRevision",["revision":String(job.libraryRevision)])).font(.caption).foregroundColor(WorkplaceTheme.secondary)
            Text(strings.text("smExportSetups")+": "+String(job.selection.setupIDs.count)+" · "+strings.text("smExportShots")+": "+String(job.selection.shotIDs.count)).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)
            Text(job.name).font(.caption).foregroundColor(WorkplaceTheme.secondary).fixedSize(horizontal:false,vertical:true)
            Button(action:onPreview){Label(strings.text("smExportPreview"),systemImage:"doc.text.magnifyingglass").frame(minHeight:44)}
            if !job.settled{Button(action:onRetry){Label(strings.text("smTransferRetry"),systemImage:"arrow.clockwise").frame(minHeight:44)}}
            if job.canDiscardLocally{Button(strings.text("smTransferRemoveLocal"),role:.destructive,action:onDiscard).frame(minHeight:44)}
        }.padding(.vertical,4).disabled(busy || !allowed)
    }
}

@available(iOS 16.0, *)
@MainActor private struct ShotmakerLocalPDFView:UIViewRepresentable {
    let payload:ShotmakerExportPayload
    func makeCoordinator()->Coordinator {Coordinator()}
    func makeUIView(context:Context)->PDFView {
        let view=PDFView();view.autoScales=true
        view.displayMode = .singlePageContinuous;view.displayDirection = .vertical;view.displaysPageBreaks=true
        view.backgroundColor = .secondarySystemBackground;return view
    }
    func updateUIView(_ view:PDFView,context:Context){
        guard context.coordinator.digest != payload.digest else{return}
        context.coordinator.digest=payload.digest;view.document=PDFDocument(data:payload.data);view.autoScales=true
    }
    static func dismantleUIView(_ view:PDFView,coordinator:Coordinator){view.document=nil}
    final class Coordinator {var digest:String?}
}

@available(iOS 16.0, *)
@MainActor private struct ShotmakerPDFActivitySheet:UIViewControllerRepresentable {
    let payload:ShotmakerExportPayload
    let completion:@MainActor()->Void
    func makeUIViewController(context:Context)->UIActivityViewController {
        let view=UIActivityViewController(activityItems:[ShotmakerPDFActivityItem(payload)],applicationActivities:nil)
        view.completionWithItemsHandler={_,_,_,_ in Task{@MainActor in completion()}}
        return view
    }
    func updateUIViewController(_ view:UIActivityViewController,context:Context){}
}

private final class ShotmakerPDFActivityItem:NSObject,UIActivityItemSource {
    let payload:ShotmakerExportPayload
    init(_ payload:ShotmakerExportPayload){self.payload=payload}
    func activityViewControllerPlaceholderItem(_ activityViewController:UIActivityViewController)->Any {payload.data as NSData}
    func activityViewController(_ activityViewController:UIActivityViewController,itemForActivityType activityType:UIActivity.ActivityType?)->Any? {payload.data as NSData}
    func activityViewController(_ activityViewController:UIActivityViewController,dataTypeIdentifierForActivityType activityType:UIActivity.ActivityType?)->String {"com.adobe.pdf"}
    func activityViewController(_ activityViewController:UIActivityViewController,subjectForActivityType activityType:UIActivity.ActivityType?)->String {payload.name}
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI
import UIKit

/// UIKit-owned Workspace presentations already expose their own current host /
/// window / scene proof through this context. Do not authorize from the SwiftUI
/// scenePhase default, and do not create a second, asynchronously cached proof.
@available(iOS 16.0, *)
@MainActor enum ShotmakerPresentationLifecycle {
    static func phase(context:WorkplaceWorkspaceContext?,fallback:ScenePhase)->ScenePhase {
        guard let context else{return fallback}
        if UIApplication.shared.applicationState == .background {return .background}
        return context.presentationMayRecover ? .active:.inactive
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceShotmakerScreen:View {
    let project:WorkplaceLocalProject
    let accountID:String
    let initialFloorID:UUID?
    @ObservedObject var strings:ScannerStrings
    @Environment(\.workplaceSmallAccountID) private var callerID
    @Environment(\.scenePhase) private var systemPhase
    private var phase:ScenePhase {ShotmakerPresentationLifecycle.phase(context:controller.project.workspaceContext,fallback:systemPhase)}
    @StateObject private var controller:WorkplaceShotmakerController
    @State private var selected:ShotmakerDocument?
    @State private var deleting:ShotmakerDocument?
    @State private var showTransfers=false
    init(project:WorkplaceLocalProject,strings:ScannerStrings,accountID:String,initialFloorID:UUID? = nil) {
        self.project=project;self.strings=strings;self.accountID=accountID;self.initialFloorID=initialFloorID
        _controller=StateObject(wrappedValue:.init(project:project,accountID:accountID))
    }
    var body:some View {
        ScrollView {
            LazyVStack(alignment:.leading,spacing:8) {
                if controller.busy {ProgressView(strings.text("loading")).frame(maxWidth:.infinity,minHeight:44)}
                if controller.callerMatches {
                    ForEach(controller.library.documents) {document in
                        HStack(spacing:8) {
                            NavigationLink {ShotmakerDocumentScreen(initial:document,controller:controller,strings:strings)} label:{
                                HStack(spacing:12) {
                                    Image(systemName:"list.bullet").foregroundColor(WorkplaceTheme.accent).frame(width:24)
                                    VStack(alignment:.leading,spacing:4){Text(document.title).font(.headline);Text("\(document.logicalShots.count) "+strings.text("planShots")).font(.caption).foregroundColor(WorkplaceTheme.secondary)}
                                    Spacer(minLength:0);Image(systemName:"chevron.right").font(.caption)
                                }.frame(maxWidth:.infinity,minHeight:54,alignment:.leading).contentShape(Rectangle())
                            }.buttonStyle(.plain)
                            Menu {
                                Button {Task{if let copy=try? document.duplicated(named:strings.text("planShotListCopyName",["name":String(document.title.prefix(80))])){_ = await controller.save(copy)}}}label:{Label(strings.text("smCopy"),systemImage:"doc.on.doc")}
                                Button(role:.destructive){deleting=document}label:{Label(strings.text("wpPermanentDeleteAction"),systemImage:"trash")}
                            }label:{Image(systemName:"ellipsis").frame(width:44,height:44)}.accessibilityLabel(strings.text("wpManageMore"))
                        }.padding(.horizontal,12).modifier(WorkplaceApprovedSurface(cornerRadius:16))
                    }
                    Button {Task{await create()}}label:{Label(strings.text("planShotListNew"),systemImage:"plus").frame(maxWidth:.infinity,minHeight:48)}
                        .buttonStyle(.bordered).disabled(!controller.ready || controller.busy).accessibilityIdentifier("wp.shotmaker.new")
                }
                if let key=controller.noticeKey {Text(strings.text(key)).font(.footnote);Button(strings.text("retry")){Task{await controller.reload()}}.frame(minHeight:44)}
            }.padding(16).frame(maxWidth:900).frame(maxWidth:.infinity)
        }.workplaceScreenBackground().navigationTitle("Shotmaker").navigationBarTitleDisplayMode(.inline)
            .toolbar{ToolbarItem(placement:.navigationBarTrailing){Button{showTransfers=true}label:{Image(systemName:"tray").frame(width:44,height:44)}.accessibilityLabel(strings.text("smTransferPending"))}}
            .sheet(isPresented:$showTransfers){ShotmakerProjectTransfersScreen(project:project,accountID:accountID,strings:strings,isCurrent:{controller.callerMatches}).workplaceWorkspaceProtected(strings:strings)}
            .task{controller.setCaller(callerID);await controller.reload()}
            .onChange(of:callerID){controller.setCaller($0);Task{await controller.reload()}}
            .onChange(of:phase){if $0 == .background{controller.lock()}else if $0 == .active{controller.setCaller(callerID);Task{await controller.reload()}}}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.didEnterBackgroundNotification)){_ in controller.lock()}
            .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspacePresentationBecameVisible)){notification in
                guard systemPhase != .active,let context=project.workspaceContext,
                      notification.object as? WorkplaceWorkspaceContext === context,context.presentationMayRecover else{return}
                controller.setCaller(callerID);Task{await controller.reload()}
            }
            .navigationDestination(isPresented:Binding(get:{selected != nil},set:{if !$0{selected=nil}})){if let selected{ShotmakerDocumentScreen(initial:selected,controller:controller,strings:strings)}}
            .alert(strings.text("wpPermanentDeleteTitle"),isPresented:Binding(get:{deleting != nil},set:{if !$0{deleting=nil}})) {
                Button(strings.text("wpPermanentDeleteAction"),role:.destructive){if let deleting{Task{_ = await controller.remove(deleting)}}}
                Button(strings.text("cancel"),role:.cancel){}
            }message:{Text(strings.text("smDeleteBody"))}
            .workplaceWorkspaceProtected(strings:strings)
    }
    private func create()async {
        var document=ShotmakerDocument(ownerID:accountID,projectID:project.id,title:strings.text("planShotListNew")+" \(controller.library.documents.count+1)",setupTitle:strings.text("wpContinuitySetup")+" 1")
        try? document.putCameraProfile(.init(name:"A",color:.blue));try? document.putCameraProfile(.init(name:"B",color:.green))
        if let initialFloorID {
            do {let floor=try await controller.currentFloor(initialFloorID);try document.useFloorPlan(floor,for:document.setups[0].id)}
            catch {controller.noticeKey="loadFailed";return}
        }
        if await controller.save(document){selected=document}
    }
}

@available(iOS 16.0, *)
@MainActor private struct ShotmakerDocumentScreen: View {
    let initial: ShotmakerDocument
    @ObservedObject var controller: WorkplaceShotmakerController
    @ObservedObject var strings: ScannerStrings
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var systemPhase
    private var phase:ScenePhase {ShotmakerPresentationLifecycle.phase(context:controller.project.workspaceContext,fallback:systemPhase)}
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var document: ShotmakerDocument
    @State private var persistedDocument: ShotmakerDocument
    @State private var activeSetupID: UUID
    @State private var activeShotID: UUID?
    @State private var showingList = false
    @State private var compare = false
    @State private var panel: Panel?
    @State private var panelBaseline: ShotmakerDocument?
    @State private var editingFloor = false
    @State private var choosingCreatedFloor = false
    @State private var createFloorAfterChoice = false
    @State private var working = false
    @State private var dirty = false
    @State private var saveFailed = false
    @State private var showLeave = false
    @State private var deletingShot: UUID?
    @State private var debounce: Task<Void,Never>?
    // This task is independent of the cancellable debounce timer. Once an
    // archive commit starts, another keystroke cannot cancel its acknowledgement.
    @State private var commitTask: Task<Bool,Never>?
    private enum Panel: Identifiable {
        case shot(ShotmakerShot), shared(UUID), floor, setup, rename, map, cameras, teams, group(UUID), export
        var id: String {
            switch self {
            case .shot(let shot): return "camera-"+shot.id.uuidString
            case .shared(let id): return "shared-"+id.uuidString
            case .group(let id): return "group-"+id.uuidString
            case .floor: return "floor"
            case .setup: return "setup"
            case .rename: return "rename"
            case .map: return "map"
            case .cameras: return "cameras"
            case .teams: return "teams"
            case .export: return "export"
            }
        }
    }
    init(initial: ShotmakerDocument, controller: WorkplaceShotmakerController, strings: ScannerStrings) {
        self.initial=initial; self.controller=controller; self.strings=strings
        _document=State(initialValue:initial); _persistedDocument=State(initialValue:initial)
        _activeShotID=State(initialValue:initial.logicalShots.first?.id)
        _activeSetupID=State(initialValue:initial.logicalShots.first?.setupID ?? initial.setups[0].id)
    }
    private var activeShot: ShotmakerShot? { document.shots.first{$0.id == activeShotID} }
    private var representative: ShotmakerShot? { activeShotID.flatMap{document.logicalShotRepresentative(for:$0)} }
    private var setup: ShotmakerSetup { document.setups.first{$0.id == activeShot?.setupID} ?? document.setups.first{$0.id == activeSetupID} ?? document.setups[0] }
    private var base: ShotmakerBase? { setup.baseID.flatMap{id in document.bases.first{$0.id == id}} }
    private var cameraViews: [ShotmakerShot] { activeShotID.map{document.cameraViews(for:$0)} ?? [] }
    private var usable: Bool { controller.ready && controller.callerMatches && phase == .active }

    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:12) {
                if controller.ready && controller.callerMatches {
                    if base == nil { roomChoices }
                    else {
                        roomHeader
                        HStack(spacing:4) {
                            workspaceTab("smPlan",list:false)
                            workspaceTab("smShotList",list:true)
                        }.padding(4).background(WorkplaceTheme.ink.opacity(0.08),in:RoundedRectangle(cornerRadius:12))
                            .accessibilityIdentifier("wp.shotmaker.workspace-mode")
                        if showingList { shotList }
                        else { planEditor }
                    }
                    if let key=controller.noticeKey {
                        Text(strings.text(key)).font(.footnote).foregroundColor(.red)
                    }
                    if saveFailed {
                        Button(strings.text("retry")){Task{saveFailed=false;_ = await save()}}
                            .frame(minHeight:44).disabled(working || !usable)
                    }
                } else { ProgressView().frame(maxWidth:.infinity,minHeight:120) }
            }.padding(16).frame(maxWidth:1100).frame(maxWidth:.infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .workplaceScreenBackground()
        .navigationTitle(document.title).navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden(true).interactiveDismissDisabled(dirty || working)
        .safeAreaInset(edge:.bottom,spacing:0) {
            if base != nil,!showingList,representative != nil,controller.ready,controller.callerMatches {
                shotActions.padding(.horizontal,16).padding(.vertical,8).background(WorkplaceTheme.surface.opacity(0.98))
                    .disabled(working || !usable)
            }
        }
        .toolbar {
            ToolbarItem(placement:.navigationBarLeading) {
                Button{Task{await leave()}}label:{Image(systemName:"chevron.left").frame(width:44,height:44)}
                    .accessibilityLabel(strings.text("back")).disabled(working)
            }
            ToolbarItem(placement:.navigationBarTrailing) { moreMenu }
        }
        .disabled(working || !usable)
        .overlay {
            if working {
                ProgressView(strings.text("loading")).padding(20)
                    .modifier(WorkplaceApprovedSurface(cornerRadius:16))
            }
        }
        .sheet(item:$panel,onDismiss:afterPanelDismiss) { item in
            panelView(item).workplaceWorkspaceProtected(strings:strings)
        }
        .sheet(isPresented:$editingFloor,onDismiss:{choosingCreatedFloor=false;Task{await controller.reload()}}) {
            ShotmakerFloorBridge(project:controller.project,accountID:controller.accountID,
                planID:choosingCreatedFloor ? nil:base?.id,strings:strings,onUseSavedPlan:useCreatedFloor)
        }
        .confirmationDialog(strings.text("smUnsaved"),isPresented:$showLeave,titleVisibility:.visible) {
            Button(strings.text("save")){Task{saveFailed=false;if await save(){dismiss()}}}
            Button(strings.text("discard"),role:.destructive){debounce?.cancel();dismiss()}
            Button(strings.text("cancel"),role:.cancel){}
        }
        .alert(strings.text("wpPermanentDeleteTitle"),isPresented:Binding(get:{deletingShot != nil},set:{if !$0{deletingShot=nil}})) {
            Button(strings.text("wpPermanentDeleteAction"),role:.destructive) {
                if let id=deletingShot { apply { try $0.removeLogicalShot(id) }; activeShotID=document.logicalShots.first?.id }
            }
            Button(strings.text("cancel"),role:.cancel){}
        }
        .onChange(of:controller.library.revision){_ in reconcileStoredDocument()}
        .onChange(of:controller.ready){ready in if ready{reconcileStoredDocument()}else{debounce?.cancel()}}
        .onChange(of:controller.busy){busy in if !busy,commitTask == nil{reconcileStoredDocument()}}
        .onChange(of:phase){value in if value != .active{debounce?.cancel()}else{reconcileStoredDocument()}}
        .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in debounce?.cancel()}
        .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspacePresentationBecameVisible)){notification in
            guard systemPhase != .active,let context=controller.project.workspaceContext,
                  notification.object as? WorkplaceWorkspaceContext === context,context.presentationMayRecover else{return}
            reconcileStoredDocument()
        }
        .onDisappear{debounce?.cancel()}
        .workplaceWorkspaceProtected(strings:strings)
    }

    private var roomHeader: some View {
        Button{Task{await open(.floor)}}label:{
            HStack(spacing:10) {
                Image(systemName:"map").foregroundColor(WorkplaceTheme.accent)
                Text(base?.snapshot.name ?? strings.text("smRoomChoose")).font(.headline).lineLimit(2)
                Spacer(minLength:8);Image(systemName:"chevron.down").font(.caption)
            }.frame(maxWidth:.infinity,minHeight:44,alignment:.leading).contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityIdentifier("wp.shotmaker.room")
    }
    private var roomChoices: some View {
        VStack(alignment:.leading,spacing:12) {
            Text(strings.text("smRoomChoose")).font(.title2.bold())
            Text(strings.text("smRoomChooseHelp")).font(.subheadline).foregroundColor(WorkplaceTheme.secondary)
            ForEach(controller.floors) { floor in
                Button{Task{await chooseFloor(floor.id)}}label:{
                    VStack(alignment:.leading,spacing:8) {
                        ShotmakerPlanPreview(record:floor,strings:strings).frame(height:190).clipShape(RoundedRectangle(cornerRadius:10))
                        HStack{Text(floor.name).font(.headline);Spacer();Image(systemName:"arrow.right").foregroundColor(WorkplaceTheme.accent)}
                    }.padding(10).contentShape(Rectangle())
                }.buttonStyle(.plain).modifier(WorkplaceApprovedSurface(cornerRadius:14))
            }
            if controller.floors.isEmpty {Text(strings.text("smNoRoom")).foregroundColor(WorkplaceTheme.secondary)}
            Button{Task{await startFloorCreation()}}label:{Label(strings.text("wpSmallMineNewPlan"),systemImage:"plus").frame(minHeight:44)}
        }
    }
    private var planEditor: some View {
        VStack(alignment:.leading,spacing:10) {
            if activeShotID != nil {
                ShotmakerCameraEditor(document:$document,setupID:setup.id,activeShotID:$activeShotID,strings:strings,onChange:changed)
                    .accessibilityIdentifier("wp.shotmaker.inline-plan")
                if let shot=representative {
                    HStack {
                        Button{Task{await open(.shared(shot.id))}}label:{HStack{Text(strings.text("smNumber")+" "+shot.number).font(.headline);Image(systemName:"pencil").font(.caption)}.frame(minHeight:44)}.buttonStyle(.plain)
                        Spacer(minLength:8)
                    }
                    camerasSection
                    ShotmakerEntryField(title:strings.text("smSharedDescription"),text:sharedDescription)

                }
            } else {
                if let base { ShotmakerPlanPreview(record:base.snapshot,strings:strings).frame(height:280).clipShape(RoundedRectangle(cornerRadius:12)) }
                Button{Task{await nextShot()}}label:{Label(strings.text("planAddShot"),systemImage:"plus").frame(maxWidth:.infinity,minHeight:48)}.buttonStyle(.borderedProminent)
            }
        }
    }
    private func workspaceTab(_ key:String,list:Bool)->some View {
        Button{showingList=list;compare=false}label:{
            Text(strings.text(key)).font(.subheadline.weight(.medium)).multilineTextAlignment(.center)
                .fixedSize(horizontal:false,vertical:true).frame(maxWidth:.infinity,minHeight:44)
                .background(showingList == list ? WorkplaceTheme.ink.opacity(0.12):.clear,in:RoundedRectangle(cornerRadius:9))
        }.buttonStyle(.plain).accessibilityAddTraits(showingList == list ? .isSelected:[])
    }
    private var shotActions:some View {
        HStack(spacing:10) {
            Button{if let shot=representative{Task{await copyShot(shot.id)}}}label:{Label(strings.text("smCopy"),systemImage:"doc.on.doc").fixedSize(horizontal:false,vertical:true).frame(maxWidth:.infinity,minHeight:44)}.buttonStyle(.bordered)
            Button{Task{await nextShot()}}label:{Label(strings.text("smNextShot"),systemImage:"plus").fixedSize(horizontal:false,vertical:true).frame(maxWidth:.infinity,minHeight:44)}.buttonStyle(.borderedProminent)
        }
    }
    private var camerasSection: some View {
        VStack(alignment:.leading,spacing:6) {
            HStack {
                Text(strings.text("smCamerasInShot")).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                Spacer(minLength:8)
                Button{Task{await open(.cameras)}}label:{Label(strings.text("smAddCamera"),systemImage:"plus").font(.caption).frame(minHeight:44)}
            }
            ForEach(cameraViews) { view in cameraRow(view) }
            // Existing A/B packages can be activated in one tap, without first
            // navigating through global camera management or a setup chooser.
            let inactive=document.profiles.filter{profile in !cameraViews.contains{$0.cameraProfileID == profile.id}}
            if !inactive.isEmpty {
                ViewThatFits(in:.horizontal) {
                    HStack(spacing:8){ForEach(Array(inactive.prefix(3))){profile in addCameraButton(profile)}}
                    VStack(alignment:.leading,spacing:6){ForEach(Array(inactive.prefix(3))){profile in addCameraButton(profile)}}
                }
            }
        }
    }
    private func addCameraButton(_ profile:ShotmakerCameraProfile)->some View {
        Button{addCamera(profile)}label:{Label(profile.name,systemImage:"plus").frame(minWidth:44,minHeight:44)}
            .buttonStyle(.bordered).tint(profile.color.swiftUIColor)
    }
    private func cameraRow(_ view:ShotmakerShot)->some View {
        let profile=document.cameraProfile(for:view.cameraProfileID)
        return HStack(spacing:8) {
            Button{removeCamera(view.id)}label:{Image(systemName:"checkmark.square.fill").foregroundColor(profile?.color.swiftUIColor ?? WorkplaceTheme.accent).frame(width:44,height:44)}
                .accessibilityLabel(strings.text("smShotCameraRemove")+" "+(profile?.name ?? view.cameraName)).disabled(cameraViews.count<=1)
            Button{activeShotID=view.id}label:{
                Text(profile?.name ?? (view.cameraName.isEmpty ? strings.text("planCamera"):view.cameraName)).font(.headline)
                    .foregroundColor(profile?.color.swiftUIColor ?? WorkplaceTheme.accent).frame(minWidth:36,minHeight:44)
            }.buttonStyle(.plain).accessibilityAddTraits(activeShotID == view.id ? .isSelected:[])
            Button{Task{await open(.shot(view))}}label:{
                HStack(spacing:8) {
                    Text(view.cameraSettings?.focalLengthMM.map{strings.number($0)+" mm"} ?? strings.text("smDetails")).font(.subheadline)
                    Spacer(minLength:4)
                    Text(view.size).font(.subheadline).foregroundColor(WorkplaceTheme.secondary).lineLimit(2)
                    Image(systemName:"chevron.right").font(.caption)
                }.frame(maxWidth:.infinity,minHeight:44,alignment:.leading).contentShape(Rectangle())
            }.buttonStyle(.plain).accessibilityLabel(strings.text("smDetails")+" "+(profile?.name ?? view.cameraName))
        }.padding(.horizontal,6).background(WorkplaceTheme.ink.opacity(activeShotID == view.id ? 0.10:0.05),in:RoundedRectangle(cornerRadius:10))
    }
    private var sharedDescription: Binding<String> {
        Binding(get:{representative?.description ?? ""},set:{value in
            guard let shot=representative else{return}
            apply{try $0.updateSharedFields(for:shot.id,number:shot.number,episode:shot.episode,scene:shot.scene,description:value)}
        })
    }
    private var shotList: some View {
        VStack(alignment:.leading,spacing:10) {
            Text("\(document.logicalShots.count) "+strings.text("planShots")).font(.caption).foregroundColor(WorkplaceTheme.secondary)
            LazyVGrid(columns:compare && !typeSize.isAccessibilitySize ? [GridItem(.flexible(),spacing:8),GridItem(.flexible(),spacing:8)]:[GridItem(.flexible())],spacing:8) {
                ForEach(document.logicalShots){shot in logicalShotRow(shot)}
            }
            Button{Task{await nextShot()}}label:{Label(strings.text("planAddShot"),systemImage:"plus").frame(maxWidth:.infinity,minHeight:48)}.buttonStyle(.borderedProminent)
        }
    }
    private func logicalShotRow(_ shot:ShotmakerShot)->some View {
        HStack(alignment:.top,spacing:10) {
            Button{activeShotID=shot.id;showingList=false;compare=false}label:{
                HStack(alignment:.top,spacing:10) {
                    if let record=try? document.renderedLogicalShot(for:shot.id) {
                        ShotmakerPlanPreview(record:record,strings:strings,colors:document.logicalShotCameraColors(for:shot.id),badges:document.logicalShotCameraBadges(for:shot.id))
                            .frame(width:compare ? 70:88,height:88).clipShape(RoundedRectangle(cornerRadius:8))
                    }
                    VStack(alignment:.leading,spacing:6) {
                        Text(strings.text("smNumber")+" "+shot.number).font(.headline)
                        Text(document.cameraViews(for:shot.id).map{view in
                            [document.cameraProfile(for:view.cameraProfileID)?.name ?? view.cameraName,view.cameraSettings?.focalLengthMM.map{strings.number($0)+" mm"} ?? ""].filter{!$0.isEmpty}.joined(separator:" ")
                        }.joined(separator:" · ")).font(.caption).foregroundColor(WorkplaceTheme.secondary)
                        Text(shot.description.isEmpty ? strings.text("wpTemplateFieldDescription"):shot.description).font(.subheadline).lineLimit(3)
                    }.frame(maxWidth:.infinity,alignment:.leading)
                }.frame(maxWidth:.infinity,alignment:.leading).contentShape(Rectangle())
            }.buttonStyle(.plain)
            Menu {
                Button{Task{await copyShot(shot.id)}}label:{Label(strings.text("smCopy"),systemImage:"doc.on.doc")}
                Button{apply{try $0.moveLogicalShot(shot.id,by:-1)}}label:{Label(strings.text("smMoveUp"),systemImage:"arrow.up")}
                    .disabled(document.logicalShots.first?.id == shot.id)
                Button{apply{try $0.moveLogicalShot(shot.id,by:1)}}label:{Label(strings.text("smMoveDown"),systemImage:"arrow.down")}
                    .disabled(document.logicalShots.last?.id == shot.id)
                Button(role:.destructive){deletingShot=shot.id}label:{Label(strings.text("wpPermanentDeleteAction"),systemImage:"trash")}
            }label:{Image(systemName:"ellipsis").frame(width:44,height:44)}.accessibilityLabel(strings.text("wpManageMore"))
        }.padding(10).modifier(WorkplaceApprovedSurface(cornerRadius:12))
    }
    private var moreMenu: some View {
        Menu {
            Button{Task{await open(.rename)}}label:{Label(strings.text("planShotListRename"),systemImage:"pencil")}
            Button{Task{await open(.cameras)}}label:{Label(strings.text("smCameras"),systemImage:"camera")}
            Button{Task{await open(.teams)}}label:{Label(strings.text("smTeamTarget"),systemImage:"folder")}
            Button{Task{await open(.export)}}label:{Label(strings.text("smExportTitle"),systemImage:"square.and.arrow.up")}
            Button{showingList=true;compare.toggle()}label:{Label(strings.text("smCompare"),systemImage:"square.grid.2x2")}
            if base != nil {
                Button{Task{await editFloor()}}label:{Label(strings.text("smEditFloor"),systemImage:"pencil")}
                Button{Task{await refreshFloor()}}label:{Label(strings.text("smRefreshFloor"),systemImage:"arrow.clockwise")}
            }
            if let id=representative?.id {Button{Task{await open(.group(id))}}label:{Label(strings.text("smSimultaneousTitle"),systemImage:"link")}}
            Button{Task{await open(.setup)}}label:{Label(strings.text("smSetups"),systemImage:"square.stack")}
        }label:{Image(systemName:"ellipsis").frame(width:44,height:44)}.accessibilityLabel(strings.text("wpManageMore"))
    }
    @ViewBuilder private func panelView(_ item:Panel)->some View {
        switch item {
        case .shot(let shot):
            ShotmakerShotForm(initial:shot,setups:document.setups,document:document,cameraOnly:true,strings:strings){value in
                guard panelIsCurrent,document.shots.first(where:{$0.id == value.id}) == shot else{controller.noticeKey="smConflict";return false}
                guard apply({try $0.replaceShot(value)}) else{return false}
                return await save()
            }
        case .shared(let id):
            if let shot=document.logicalShotRepresentative(for:id) {
                ShotmakerSharedShotForm(shot:shot,strings:strings){number,episode,scene in
                    guard panelIsCurrent,let current=document.logicalShotRepresentative(for:id),current == shot else{controller.noticeKey="smConflict";return false}
                    guard apply({try $0.updateSharedFields(for:id,number:number,episode:episode,scene:scene,description:current.description)}) else{return false}
                    return await save()
                }
            }
        case .floor:
            ShotmakerChoiceScreen(title:strings.text("smRoomChoose"),values:controller.floors.map{($0.id,$0.name)},strings:strings,newAction:{createFloorAfterChoice=true},newTitle:strings.text("wpSmallMineNewPlan")){id in guard panelIsCurrent else{controller.noticeKey="smConflict";return};Task{await chooseFloor(id)}}
        case .setup:
            ShotmakerChoiceScreen(title:strings.text("smSetups"),values:document.setups.map{($0.id,$0.title)},strings:strings,newAction:{
                let value=ShotmakerSetup(title:strings.text("wpContinuitySetup")+" \(document.setups.count+1)")
                guard panelIsCurrent else{controller.noticeKey="smConflict";return}
                if apply({$0.setups.append(value);try $0.validate()}){activeShotID=nil;activeSetupID=value.id;showingList=false}
            },onRename:{id,name in guard panelIsCurrent else{controller.noticeKey="smConflict";return};_ = apply{value in guard let i=value.setups.firstIndex(where:{$0.id == id})else{throw PlanError.conflict};value.setups[i].title=name}},onRemove:{id in
                guard panelIsCurrent else{controller.noticeKey="smConflict";return}
                if apply({try $0.removeSetup(id,includingShots:true)}){activeShotID=document.logicalShots.first?.id;activeSetupID=document.setups[0].id}
            }){id in
                activeSetupID=id;activeShotID=document.logicalShots.first{$0.setupID == id}?.id;showingList=false
            }
        case .rename:
            ShotmakerNameForm(name:document.title,title:strings.text("planShotListRename"),strings:strings){value in guard panelIsCurrent else{controller.noticeKey="smConflict";return false};guard apply({$0.title=value})else{return false};return await save()}
        case .cameras:
            ShotmakerCameraProfilesScreen(document:document,strings:strings){value in
                guard panelIsCurrent else{controller.noticeKey="smConflict";return false}
                document=value;changed();return await save()
            }
        case .teams:
            ShotmakerTeamTargetScreen(project:controller.project,accountID:controller.accountID,strings:strings,initial:document.teamDestination){value in
                guard panelIsCurrent else{controller.noticeKey="smConflict";return false}
                document.teamDestination=value;changed();return await save()
            }
        case .map:
            ShotmakerCameraScreen(document:document,setupID:setup.id,strings:strings){value in guard panelIsCurrent else{controller.noticeKey="smConflict";return false};document=value;changed();return await save()}
        case .group(let id):
            ShotmakerGroupingScreen(document:document,shotID:id,strings:strings){value in guard panelIsCurrent else{controller.noticeKey="smConflict";return false};document=value;changed();return await save()}
        case .export:
            ShotmakerExportScreen(document:document,libraryRevision:controller.library.revision,activeSetupID:setup.id,project:controller.project,accountID:controller.accountID,strings:strings,isCurrent:{controller.callerMatches},initialShotID:activeShotID){target in
                guard panelIsCurrent else{controller.noticeKey="smConflict";return false}
                document.teamDestination=target;changed();return await save()
            }
        }
    }
    private func changed() {
        dirty=document != persistedDocument
        scheduleSave()
    }
    @discardableResult private func apply(_ action:(inout ShotmakerDocument)throws->Void)->Bool {
        guard usable else{return false}
        do {var value=document;try action(&value);try value.validate();document=value;changed();return true}
        catch {controller.noticeKey="smInvalid";return false}
    }
    private func scheduleSave() {
        debounce?.cancel()
        guard dirty,!saveFailed,usable else{return}
        debounce=Task{try? await Task.sleep(nanoseconds:300_000_000);guard !Task.isCancelled else{return};_ = await save()}
    }
    private func save()async->Bool {
        // Await one uncancelled writer, then flush any newer local value.
        while let running=commitTask {guard await running.value else{return false}}
        guard usable,!saveFailed else{return false}
        if document == persistedDocument {dirty=false;return true}
        guard !controller.busy else{return false}
        let value=document,expected=persistedDocument
        let task=Task { @MainActor in
            let ok=await controller.save(value,replacing:expected)
            if ok {
                persistedDocument=value;dirty=document != value
                if panelBaseline == expected {panelBaseline=value}
            }
            else {saveFailed=true}
            commitTask=nil
            return ok
        }
        commitTask=task
        guard await task.value else{return false}
        if document != persistedDocument {return await save()}
        return true
    }
    private func reconcileStoredDocument() {
        guard usable,commitTask == nil,let current=controller.library.documents.first(where:{$0.id == document.id}) else{return}
        if current == document {persistedDocument=current;dirty=false;saveFailed=false}
        else if !dirty {document=current;persistedDocument=current;saveFailed=false}
        else if current != persistedDocument {saveFailed=true;controller.noticeKey="smConflict"}
        else if !saveFailed {scheduleSave()}
    }
    private func leave()async {
        working=true;defer{working=false}
        if await save(){dismiss()}else{showLeave=true}
    }
    private func open(_ item:Panel)async {
        working=true;defer{working=false}
        guard await save(),usable,document == persistedDocument else{return}
        panelBaseline=document
        if case .shot(let stale)=item {
            guard let fresh=document.shots.first(where:{$0.id == stale.id}) else{return}
            panel = .shot(fresh)
        } else {panel=item}
    }
    private var panelIsCurrent:Bool {usable && panelBaseline == document && document == persistedDocument}
    private func nextShot()async {
        working=true;defer{working=false}
        guard await save() else{return}
        var id:UUID?
        guard apply({id=try $0.addLogicalShot(setupID:setup.id,following:representative?.id ?? document.logicalShots.last(where:{$0.setupID == setup.id})?.id)}) else{return}
        activeShotID=id;showingList=false;compare=false
        _ = await save()
    }
    private func copyShot(_ id:UUID)async {
        working=true;defer{working=false}
        guard await save() else{return}
        var newID:UUID?
        guard apply({newID=try $0.duplicateLogicalShot(id)})else{return}
        activeShotID=newID;showingList=false;compare=false
        _ = await save()
    }
    private func addCamera(_ profile:ShotmakerCameraProfile) {
        guard let id=representative?.id else{return}
        var viewID:UUID?
        if apply({viewID=try $0.addCameraView(to:id,profileID:profile.id)}){activeShotID=viewID}
    }
    private func removeCamera(_ id:UUID) {
        var surviving:UUID?
        if apply({surviving=try $0.removeCameraView(id)}){activeShotID=surviving}
    }
    private func chooseFloor(_ id:UUID)async {
        working=true;defer{working=false}
        guard await save() else{return}
        let expected=document,targetShot=activeShotID,targetSetup=setup.id
        do {
            let current=try await controller.currentFloor(id)
            guard usable,document == expected,activeShotID == targetShot,setup.id == targetSetup else{throw PlanError.conflict}
            guard apply({value in
                if let targetShot {try value.useFloorPlan(current,forLogicalShot:targetShot)}
                else {try value.useFloorPlan(current,for:targetSetup)}
            }) else{return}
            if activeShotID == nil {
                var next:UUID?
                guard apply({next=try $0.addLogicalShot(setupID:targetSetup)}) else{return}
                activeShotID=next
            }
            showingList=false;_ = await save()
        } catch {controller.noticeKey="loadFailed"}
    }
    private func startFloorCreation()async {
        working=true;defer{working=false}
        guard await save() else{return}
        choosingCreatedFloor=true;editingFloor=true
    }
    private func editFloor()async {
        working=true;defer{working=false}
        guard await save() else{return}
        editingFloor=true
    }
    private func refreshFloor()async {
        working=true;defer{working=false}
        guard let id=base?.id,await save() else{return}
        let expected=document
        do {let current=try await controller.currentFloor(id);guard usable,document == expected else{throw PlanError.conflict};if apply({try $0.refreshFloorPlan(current)}){_ = await save()}}
        catch {controller.noticeKey="loadFailed"}
    }
    private func afterPanelDismiss() {
        panelBaseline=nil
        guard createFloorAfterChoice else{return}
        createFloorAfterChoice=false
        Task{await startFloorCreation()}
    }
    private var useCreatedFloor:((SavedFloorPlan)->Void)? {
        guard choosingCreatedFloor else{return nil}
        return { selected in
            Task {
                guard controller.callerMatches else{return}
                let current=try? await controller.currentFloor(selected.id)
                guard let current,current == selected else{controller.noticeKey="loadFailed";return}
                await chooseFloor(current.id)
                if !dirty && !saveFailed {editingFloor=false}
            }
        }
    }
}

@available(iOS 16.0, *)
@MainActor private struct ShotmakerSharedShotForm: View {
    @State var number:String
    @State var episode:String
    @State var scene:String
    @ObservedObject var strings:ScannerStrings
    let onSave:(String,String,String)async->Bool
    @State private var saving=false
    @State private var failed=false
    @Environment(\.dismiss) private var dismiss
    init(shot:ShotmakerShot,strings:ScannerStrings,onSave:@escaping(String,String,String)async->Bool) {
        _number=State(initialValue:shot.number);_episode=State(initialValue:shot.episode);_scene=State(initialValue:shot.scene)
        self.strings=strings;self.onSave=onSave
    }
    var body:some View {
        NavigationStack {
            Form {
                ShotmakerEntryField(title:strings.text("smNumber"),text:$number)
                ShotmakerEntryField(title:strings.text("wpContinuityEpisode"),text:$episode)
                ShotmakerEntryField(title:strings.text("wpContinuityScene"),text:$scene)
                if failed {Text(strings.text("smInvalid")).font(.footnote).foregroundColor(.red)}
            }.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("smNumber"))
                .toolbar {
                    ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}.disabled(saving)}
                    ToolbarItem(placement:.confirmationAction){Button(strings.text("done")){Task{saving=true;failed = !(await onSave(number,episode,scene));saving=false;if !failed{dismiss()}}}.disabled(saving || !ShotmakerRules.text(number,maximum:40,required:true))}
                }
        }.tint(WorkplaceTheme.accent).interactiveDismissDisabled(saving)
    }
}

@available(iOS 16.0, *)
@MainActor struct ShotmakerPlanPreview:View {
    let record:SavedFloorPlan
    @ObservedObject var strings:ScannerStrings
    var colors:[UUID:UInt32]=[:]
    var badges:[UUID:String]=[:]
    @State private var viewport=PlanViewport()
    @State private var selection:UUID?
    var body:some View {PlanEditorCanvas(plan:record.plan,objects:record.objects,editorState:record.editorState,rotationDegrees:record.rotationDegrees,viewport:$viewport,selection:$selection,strings:strings,editable:false,sourceID:record.id,accountID:record.ownerID,objectColors:colors,objectBadges:badges,commit:{_ in}).accessibilityLabel(record.name)}
}

@available(iOS 16.0, *)
@MainActor struct ShotmakerChoiceScreen:View {
    let title:String
    let values:[(UUID,String)]
    @ObservedObject var strings:ScannerStrings
    var newAction:(()->Void)?
    var clearAction:(()->Void)?
    var onRename:((UUID,String)->Void)?
    var onRemove:((UUID)->Void)?
    var newTitle:String?
    let onSelect:(UUID)->Void
    @State private var query=""
    @State private var renameID:UUID?
    @State private var renameText=""
    @State private var removeID:UUID?
    @Environment(\.dismiss) private var dismiss
    var body:some View {
        NavigationStack {
            List {
                if let clearAction{Button(strings.text("planFilmNotSpecified")){clearAction();dismiss()}.frame(minHeight:44)}
                ForEach(values.filter{query.isEmpty || $0.1.localizedCaseInsensitiveContains(query)},id:\.0){value in
                    HStack {
                        Button{onSelect(value.0);dismiss()}label:{Text(value.1).frame(maxWidth:.infinity,minHeight:44,alignment:.leading)}
                        if onRename != nil || onRemove != nil {Menu {
                            if onRename != nil {Button{renameText=value.1;renameID=value.0}label:{Label(strings.text("planShotListRename"),systemImage:"pencil")}}
                            if onRemove != nil {Button(role:.destructive){removeID=value.0}label:{Label(strings.text("wpPermanentDeleteAction"),systemImage:"trash")}.disabled(values.count<=1)}
                        }label:{Image(systemName:"ellipsis").frame(width:44,height:44)}.accessibilityLabel(strings.text("wpManageMore"))}
                    }
                }
                if let newAction{Button{newAction();dismiss()}label:{Label(newTitle ?? strings.text("smNewSetup"),systemImage:"plus").frame(minHeight:44)}}
                if values.isEmpty {Text(strings.text("planFilmNotSpecified")).foregroundColor(WorkplaceTheme.secondary)}
            }.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(title).navigationBarTitleDisplayMode(.inline)
                .searchable(text:$query).toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}}}
                .alert(strings.text("planShotListRename"),isPresented:Binding(get:{renameID != nil},set:{if !$0{renameID=nil}})) {
                    TextField(strings.text("objectLabel"),text:$renameText)
                    Button(strings.text("save")){if let renameID{onRename?(renameID,renameText)}}.disabled(!ShotmakerRules.text(renameText,maximum:100,required:true))
                    Button(strings.text("cancel"),role:.cancel){}
                }
                .alert(strings.text("wpPermanentDeleteTitle"),isPresented:Binding(get:{removeID != nil},set:{if !$0{removeID=nil}})) {
                    Button(strings.text("wpPermanentDeleteAction"),role:.destructive){if let removeID{onRemove?(removeID)}}
                    Button(strings.text("cancel"),role:.cancel){}
                }message:{Text(strings.text("smDeleteSetup"))}
        }.tint(WorkplaceTheme.accent)
    }
}

@available(iOS 16.0, *)
@MainActor struct ShotmakerNameForm:View {
    @State var name:String
    let title:String
    @ObservedObject var strings:ScannerStrings
    let onSave:(String)async->Bool
    @Environment(\.dismiss) private var dismiss
    @State private var saving=false
    var body:some View {NavigationStack{Form{TextField(strings.text("objectLabel"),text:$name).frame(minHeight:44)}.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(title).toolbar{
        ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){dismiss()}.disabled(saving)}
        ToolbarItem(placement:.confirmationAction){Button(strings.text("save")){Task{saving=true;if await onSave(name){dismiss()};saving=false}}.disabled(saving || !ShotmakerRules.text(name,maximum:100,required:true))}
    }}.tint(WorkplaceTheme.accent)}
}
#endif

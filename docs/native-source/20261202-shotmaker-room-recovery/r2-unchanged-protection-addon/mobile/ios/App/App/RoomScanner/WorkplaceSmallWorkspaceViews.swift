#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
import SwiftUI

private struct WorkplaceWorkspaceContextKey:EnvironmentKey {static let defaultValue:WorkplaceWorkspaceContext? = nil}
private struct WorkplaceShotmakerProjectKey:EnvironmentKey {static let defaultValue:WorkplaceLocalProject? = nil}
private struct WorkplaceSmallAccountKey:EnvironmentKey {static let defaultValue=""}
private struct WorkplaceCommunityShortcutKey:EnvironmentKey {static let defaultValue:((CineGeniusWorkShortcut)->Void)? = nil}
private struct WorkplaceCommunityHeaderKey:EnvironmentKey {static let defaultValue:CineGeniusWorkHeaderPresentation? = nil}
extension EnvironmentValues {
    var workplaceShotmakerProject:WorkplaceLocalProject? {get{self[WorkplaceShotmakerProjectKey.self]}set{self[WorkplaceShotmakerProjectKey.self]=newValue}}
    var workplaceWorkspaceContext:WorkplaceWorkspaceContext? {get{self[WorkplaceWorkspaceContextKey.self]}set{self[WorkplaceWorkspaceContextKey.self]=newValue}}
    var workplaceSmallAccountID:String {get{self[WorkplaceSmallAccountKey.self]}set{self[WorkplaceSmallAccountKey.self]=newValue}}
    var workplaceCommunityShortcut:((CineGeniusWorkShortcut)->Void)? {get{self[WorkplaceCommunityShortcutKey.self]}set{self[WorkplaceCommunityShortcutKey.self]=newValue}}
    var workplaceCommunityHeader:CineGeniusWorkHeaderPresentation? {get{self[WorkplaceCommunityHeaderKey.self]}set{self[WorkplaceCommunityHeaderKey.self]=newValue}}
}


#if DEBUG && !CINEGENIUS_WORKSPACE
enum CineGeniusRecoveryTraceSurface:Equatable {case editor}
private struct CineGeniusRecoveryTraceSurfaceKey:EnvironmentKey {static let defaultValue:CineGeniusRecoveryTraceSurface? = nil}
extension EnvironmentValues {
    var cinegeniusRecoveryTraceSurface:CineGeniusRecoveryTraceSurface? {
        get {self[CineGeniusRecoveryTraceSurfaceKey.self]}
        set {self[CineGeniusRecoveryTraceSurfaceKey.self]=newValue}
    }
}
#endif

/// Apply to each presented sheet as well as its parent. Sheets are separate
/// presentation surfaces and must not remain visible above the parent's lock.
@available(iOS 16.0, *)
private struct WorkplaceWorkspaceProtection:ViewModifier {
    private enum Phase {case checking,ready,unavailable}
    private struct Request:Hashable {let contextID:UUID?;let scannerID:ObjectIdentifier?;let attempt:UUID;let covered:Bool}
    @ObservedObject var strings:ScannerStrings
    var onRootExit:(()->Void)?
    var scanner:ScannerModel?
    @Environment(\.workplaceWorkspaceContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var covered=false
    @State private var phase=Phase.checking
    @State private var errorKey:String?
    @State private var attempt=UUID()
    @State private var forceFresh=false
    @State private var automaticRecovery=false
    #if DEBUG && !CINEGENIUS_WORKSPACE
    @Environment(\.cinegeniusRecoveryTraceSurface) private var diagnosticSurface
    private var diagnosticEvent:CineGeniusRecoveryTraceEvent {
        if covered {return diagnosticSurface == .editor ? .editorProtectionCovered : .workspaceProtectionCovered}
        if diagnosticSurface == .editor {
            return allowed ? .editorProtectionReady : phase == .unavailable ? .editorProtectionDenied : .editorProtectionChecking
        }
        return allowed ? .workspaceProtectionReady : phase == .unavailable ? .workspaceProtectionDenied : .workspaceProtectionChecking
    }
    @MainActor private func traceProtection() {CineGeniusRecoveryTrace.record(diagnosticEvent,owner:scanner?.diagnosticTraceOwner)}
    #endif
    private var request:Request {.init(contextID:context?.id,scannerID:scanner.map(ObjectIdentifier.init),attempt:attempt,covered:covered)}
    private var scannerReady:Bool {scanner.map{$0.accountID == context?.accountID && $0.accountReady && !$0.needsUnlock && !$0.covered} ?? true}
    private var allowed:Bool {context == nil || (phase == .ready && !covered && scannerReady && context?.presentationIsAuthorized == true)}
    func body(content:Content)->some View {
        content.opacity(allowed ? 1:0).accessibilityHidden(!allowed).allowsHitTesting(allowed)
            .overlay {
                if !allowed {
                    ZStack {
                        WorkplaceTheme.background.ignoresSafeArea()
                        if !covered {
                            if phase != .unavailable {ProgressView(strings.text("accountLoading")).padding(24)}
                            else {
                                VStack(spacing:20){
                                    if let errorKey {Image(systemName:"person.crop.circle.badge.exclamationmark").font(.largeTitle);Text(strings.text(errorKey)).multilineTextAlignment(.center)}
                                    Button(strings.text("retry")){beginRenewal()}.frame(minWidth:44,minHeight:44)
                                    if errorKey == "signInRequired" {Button(strings.text("signInAgain")){context?.requestSignIn()}.frame(minWidth:44,minHeight:44)}
                                    Button(strings.text("close")){if let onRootExit{onRootExit()}else{dismiss()}}.frame(minWidth:44,minHeight:44)
                                }.padding(24)
                            }
                        }
                    }
                }
            }
            .task(id:request){let current=request;await authorize(current,forceFresh:forceFresh)}
            .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspaceAuthorizationChanged)){notification in
                guard let gate=notification.object as? WorkplaceStorageAuthorization,gate === context?.authorization else{return}
                if context?.presentationIsAuthorized == true,scannerReady {phase = .ready;errorKey=nil}
                else if phase == .ready {recoverCurrentInterruption()}
            }
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in if context != nil{covered=true;phase = .checking;attempt=UUID()}}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.didEnterBackgroundNotification)){_ in if let context{context.suspend();phase = .checking}}
            .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspacePresentationBecameVisible)){notification in
                guard let resumed=notification.object as? WorkplaceWorkspaceContext,resumed === context,resumed.presentationMayRecover else{return}
                covered=false
                beginRenewal(rearm:false,fresh:false)
            }
            .workplacePresentationTheme()
            #if DEBUG && !CINEGENIUS_WORKSPACE
            .onAppear {traceProtection()}
            .onChange(of:diagnosticEvent) { _ in traceProtection() }
            #endif
    }
    private func beginRenewal(rearm:Bool = true,fresh:Bool = true){
        guard context?.presentationMayRecover ?? true else{covered=true;phase = .checking;errorKey=nil;return}
        if rearm {context?.rearmPresentationRecovery()}
        phase = .checking;errorKey=nil;forceFresh=fresh;automaticRecovery=false;attempt=UUID()
        // Register the shared request before foreground child tasks can issue
        // protected reads; a matching current entry proof needs no second GET.
        if !covered,let context,(try? context.beginPresentationRevalidation(forceFresh:fresh)) == true {forceFresh=false}
    }
    private func current(_ value:Request)->Bool {!Task.isCancelled && value == request && !covered && UIApplication.shared.applicationState == .active}
    private func recoverCurrentInterruption(){
        guard let context else{phase = .ready;errorKey=nil;return}
        guard !covered,context.presentationMayRecover else{covered=true;phase = .checking;errorKey=nil;return}
        if context.presentationHasFreshProof {
            if scannerReady {phase = .ready;errorKey=nil;return}
            phase = .checking;errorKey=nil;forceFresh=false;automaticRecovery=false;attempt=UUID();return
        }
        // Schedule a new managed UI task. A revocation notification may be
        // delivered synchronously by an already cancelled storage operation;
        // that sender's TaskLocal ticket must never become a new UI proof.
        phase = .checking;errorKey=nil;forceFresh=false;automaticRecovery=true;attempt=UUID()
    }

    private func authorize(_ value:Request,forceFresh:Bool)async {
        guard current(value) else{return}
        guard let context else{phase = .ready;return}
        phase = .checking;errorKey=nil
        do {
            if automaticRecovery {
                guard context.presentationMayRecover else{covered=true;return}
                guard try context.beginAutomaticPresentationRecovery() else{phase = .unavailable;errorKey="accountUnavailable";return}
            }
            _ = try await context.revalidateForPresentation(forceFresh:forceFresh)
            guard current(value) else{return}
            guard context.presentationIsAuthorized else{recoverCurrentInterruption();return}
            if let scanner {
                guard scanner.accountID == context.accountID else{throw WorkplaceAccessError.accountChanged}
                // Child scanners own source membership and storage leases. Their
                // existing access closure joins this fresh Context proof before
                // renewing the local lease; no cached identity grants access.
                if !scanner.accountReady || scanner.needsUnlock {
                    guard await scanner.unlock() else{
                        guard current(value),context.presentationIsAuthorized else{throw CancellationError()}
                        throw WorkplaceAccessError(rawValue:scanner.notice ?? "") ?? .accountUnavailable
                    }
                }
            }
            guard current(value),context.presentationIsAuthorized else{throw CancellationError()}
            if let scanner,let notice=scanner.notice,["signInRequired","accountChanged","accountUnavailable"].contains(notice) {scanner.notice=nil}
            phase = .ready
        } catch {
            guard current(value) else{return}
            if error is CancellationError {recoverCurrentInterruption()}
            else {errorKey=(error as? WorkplaceAccessError)?.rawValue ?? "accountUnavailable";phase = .unavailable}
        }
    }

}
@available(iOS 16.0, *)
extension View {
    func workplaceWorkspaceProtected(strings:ScannerStrings,onRootExit:(()->Void)?=nil,scanner:ScannerModel?=nil)->some View {modifier(WorkplaceWorkspaceProtection(strings:strings,onRootExit:onRootExit,scanner:scanner))}
}

/// The host owns both public bars and reserves their real safe areas for
/// every navigation destination. The movable Genie needs no global spacer.
@available(iOS 16.0, *)
struct WorkplaceHostedCommunityBottomNavigation:View {
    @ObservedObject var strings:ScannerStrings
    let onSelect:(CineGeniusCommunityArea)->Void
    var body:some View {
        WorkplaceWorkBottomNavigation(strings:strings,onSelect:onSelect)
            .environment(\.locale,Locale(identifier:strings.locale))
            .workplacePresentationTheme()
            .ignoresSafeArea()
    }
}

/// The one header child owned by the Work hosting controller. It occupies
/// its own 48pt rectangle above the navigation controller's real safe area.
@available(iOS 16.0, *)
@MainActor struct WorkplaceHostedCommunityHeader:View {
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    let onSelect:(CineGeniusWorkHeaderAction)->Void
    @ObservedObject var presentation:CineGeniusWorkHeaderPresentation
    var body:some View {
        WorkplaceCommunityHeader(strings:strings,accountID:accountID,onSelect:onSelect,presentation:presentation)
            .environment(\.locale,Locale(identifier:strings.locale))
            .ignoresSafeArea()
    }
}

/// The same four public actions and dimensions as the Community header.
/// All controls stay present across Work's NavigationStack destinations.
@available(iOS 16.0, *)
private struct WorkplaceCommunityHeader:View {
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    let onSelect:(CineGeniusWorkHeaderAction)->Void
    @ObservedObject var presentation:CineGeniusWorkHeaderPresentation
    var body:some View {
        HStack(spacing:10) {
            HStack(spacing:0) {
                action(.profile,fallback:"wpSmallMainProfile") {
                    WorkplaceHeaderAvatar(accountID:accountID)
                        .scaleEffect(CineGeniusWorkHeaderGeometry.avatarSize/31)
                        .frame(width:CineGeniusWorkHeaderGeometry.avatarSize,height:CineGeniusWorkHeaderGeometry.avatarSize)
                }
                action(.messages,fallback:"wpAccountMessages") {
                    WorkplaceApprovedIcon(symbol:"app-message").frame(width:CineGeniusWorkHeaderGeometry.iconSize,height:CineGeniusWorkHeaderGeometry.iconSize)
                        .overlay(alignment:.topTrailing) {
                            if presentation.unreadCount>0 {
                                let count=presentation.unreadCount
                                Text(count>9 ? "9+":String(count)).font(.system(size:9,weight:.bold))
                                    .foregroundColor(.white).padding(.horizontal,3).frame(minWidth:16,minHeight:16)
                                    .background(Color(red:186/255,green:52/255,blue:71/255),in:Capsule()).offset(x:9,y:-8)
                            }
                        }
                }
                action(.search,fallback:"wpAccountSearch") {WorkplaceApprovedIcon(symbol:"app-search").frame(width:CineGeniusWorkHeaderGeometry.iconSize,height:CineGeniusWorkHeaderGeometry.iconSize)}
                action(.menu,fallback:"wpViewAll") {WorkplaceApprovedIcon(symbol:"app-menu").frame(width:CineGeniusWorkHeaderGeometry.iconSize,height:CineGeniusWorkHeaderGeometry.iconSize)}
            }.padding(.horizontal,CineGeniusWorkHeaderGeometry.horizontalPadding).frame(height:CineGeniusWorkHeaderGeometry.height)
                .modifier(WorkplaceSharedGlassSurface(cornerRadius:CineGeniusWorkHeaderGeometry.height/2,interactive:true))
            if WorkplaceApprovedAppearance.showsHeaderControl {
                WorkplaceApprovedAppearance(strings:strings)
                    .font(.system(size:21,weight:.regular))
                    .frame(width:44,height:44).modifier(WorkplaceSharedGlassSurface(cornerRadius:22,interactive:true))
            }
        }.frame(height:CineGeniusWorkHeaderGeometry.height).frame(maxWidth:CineGeniusWorkHeaderGeometry.maximumWidth).foregroundColor(WorkplaceTheme.ink)
            .accessibilityElement(children:.contain).accessibilityIdentifier("wp.community.header")
    }
    private func action<Label:View>(_ value:CineGeniusWorkHeaderAction,fallback:String,@ViewBuilder label:()->Label)->some View {
        Button {onSelect(value)} label:{label().frame(width:CineGeniusWorkHeaderGeometry.touchSize,height:CineGeniusWorkHeaderGeometry.touchSize).frame(maxWidth:.infinity).contentShape(Rectangle())}
            .buttonStyle(.plain).accessibilityLabel(presentation.labels[value.rawValue] ?? strings.text(fallback))
            .accessibilityIdentifier("wp.community.header."+value.rawValue)
    }
}

@available(iOS 16.0, *)
private struct WorkplaceWorkBottomNavigation:View {
    @ObservedObject var strings:ScannerStrings
    let onSelect:(CineGeniusCommunityArea)->Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorSchemeContrast) private var contrast
    @GestureState private var dragging=false
    @State private var dragPosition:Double?
    @State private var intent=CineGeniusWorkNavigation.Intent.pending
    @State private var ignoreTapsUntil=0.0
    var body:some View {
        GeometryReader { geometry in
            let width=max(1,geometry.size.width),cell=width/5
            ZStack(alignment:.leading) {
                RoundedRectangle(cornerRadius:25,style:.continuous)
                    .fill(WorkplaceTheme.ink.opacity(contrast == .increased ? 0.15:0.09))
                    .overlay(RoundedRectangle(cornerRadius:25,style:.continuous).stroke(contrast == .increased ? WorkplaceTheme.ink:WorkplaceTheme.border,lineWidth:contrast == .increased ? 1.5:0.75))
                    .frame(width:cell,height:52)
                    .offset(x:CGFloat(dragPosition ?? 4)*cell)
                    .allowsHitTesting(false).accessibilityHidden(true)
                HStack(spacing:0) {
                    ForEach(CineGeniusWorkNavigation.areas,id:\.rawValue) {area in
                        Button {
                            guard ProcessInfo.processInfo.systemUptime>=ignoreTapsUntil else{return}
                            choose(area)
                        } label: {
                            VStack(spacing:3) {
                                WorkplaceApprovedIcon(symbol:symbol(area)).frame(width:area == .smart ? 23:24,height:24)
                                Text(label(area)).font(.system(size:width<350 ? 9:10,weight:.semibold)).lineLimit(1).minimumScaleFactor(0.75)
                            }.frame(maxWidth:.infinity,minHeight:52).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                            .foregroundColor(area == .workspace || area == .smart ? WorkplaceTheme.accentText:WorkplaceTheme.secondaryText)
                            .accessibilityLabel(label(area))
                            .accessibilityAddTraits(area == .workspace ? .isSelected:[])
                            .accessibilityShowsLargeContentViewer{Label{Text(label(area))}icon:{WorkplaceApprovedIcon(symbol:symbol(area)).frame(width:24,height:24)}}
                            .accessibilityIdentifier("wp.community.nav."+area.rawValue)
                    }
                }
            }.contentShape(Rectangle())
                .coordinateSpace(name:"CineGeniusWorkBottomTrack")
                .highPriorityGesture(DragGesture(minimumDistance:6,coordinateSpace:.named("CineGeniusWorkBottomTrack"))
                    .updating($dragging){_,active,_ in active=true}
                    .onChanged {value in
                        guard intent != .vertical else{return}
                        let next=CineGeniusWorkNavigation.intent(dx:Double(value.translation.width),dy:Double(value.translation.height))
                        if intent == .pending {intent=next}
                        guard intent == .horizontal,abs(value.translation.height)<=70 else{dragPosition=nil;return}
                        dragPosition=CineGeniusWorkNavigation.position(x:Double(value.location.x),width:Double(width))
                    }
                    .onEnded {value in
                        // GestureState may reset before this callback. Use the
                        // completed drag value rather than a cleared preview.
                        let endedIntent=CineGeniusWorkNavigation.intent(dx:Double(value.translation.width),dy:Double(value.translation.height))
                        let selected=intent != .vertical && endedIntent == .horizontal && abs(value.translation.height)<=70
                            ? CineGeniusWorkNavigation.area(at:CineGeniusWorkNavigation.position(x:Double(value.location.x),width:Double(width))):nil
                        cancelGesture()
                        if let selected {choose(selected)}
                    })
                .animation(reduceMotion ? nil:.spring(response:0.26,dampingFraction:0.88),value:dragPosition == nil)
                .onChange(of:width){_ in cancelGesture()}
        }.frame(height:52).padding(6)
            .modifier(WorkplaceSharedGlassSurface(cornerRadius:32,interactive:true))
            .accessibilityElement(children:.contain)
            .accessibilityIdentifier("wp.community.navigation")
            .onChange(of:dragging){active in if !active {cancelGesture()}}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in cancelGesture()}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.didEnterBackgroundNotification)){_ in cancelGesture()}
            .onChange(of:reduceMotion){_ in cancelGesture()}
            .onDisappear{cancelGesture()}
    }
    private func choose(_ area:CineGeniusCommunityArea) {
        // The relay evaluates the current UIKit host/window state, including
        // sheets and backgrounding. An inherited SwiftUI phase can be stale.
        guard CineGeniusWorkNavigation.canLeaveWork(for:area) else{return}
        ignoreTapsUntil=ProcessInfo.processInfo.systemUptime+0.4
        onSelect(area)
    }
    private func cancelGesture(){
        let suppressTap=intent == .horizontal && dragPosition != nil
        dragPosition=nil;intent = .pending
        if suppressTap {ignoreTapsUntil=ProcessInfo.processInfo.systemUptime+0.4}
    }
    private func label(_ area:CineGeniusCommunityArea)->String {
        switch area {
        case .shots:return strings.text("wpCommunityShots")
        case .news:return strings.text("wpCommunityNews")
        case .smart:return strings.text("wpCommunitySmart")
        case .projects:return strings.text("wpProjects")
        case .workspace:return strings.text("wpCommunityWork")
        default:return ""
        }
    }
    private func symbol(_ area:CineGeniusCommunityArea)->String {
        switch area {
        case .shots:return "app-shots"
        case .news:return "app-news"
        case .smart:return "sparkles"
        case .projects:return "film.stack"
        case .workspace:return "app-work"
        default:return ""
        }
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallWorkspaceRoot:View {
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    let onClose:()->Void
    var closeDisabled=false
    var showsCommunityNavigation=false
    @StateObject private var projects:WorkplaceLocalProjectsController
    let context:WorkplaceWorkspaceContext?
    @State private var proofTodayProject:WorkplaceLocalProject?
    @State private var showProofToday=false
    @State private var proofTodayOpened=false
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.workplaceCommunitySurface) private var communitySurface
    @ScaledMetric(relativeTo:.headline) private var titleSize:CGFloat=17
    init(strings:ScannerStrings,accountID:String,onClose:@escaping()->Void,closeDisabled:Bool=false,showsCommunityNavigation:Bool=false,context:WorkplaceWorkspaceContext?=nil){self.strings=strings;self.accountID=accountID;self.context=context;self.onClose=onClose;self.closeDisabled=closeDisabled;self.showsCommunityNavigation=showsCommunityNavigation;_projects=StateObject(wrappedValue:WorkplaceLocalProjectsController(context:context))}
    var body:some View {
        GeometryReader { geometry in
            ScrollView {
                VStack(spacing:0){
                    Spacer(minLength:24)
                    if showsCommunityNavigation {
                        Text(strings.text("wpCommunityWork")).font(.system(size:24,weight:.semibold)).accessibilityAddTraits(.isHeader)
                        Text(strings.text("workplaceTitle")).font(.system(size:13)).foregroundColor(WorkplaceTheme.secondary).padding(.top,5).padding(.bottom,28)
                    }
                    WorkplaceMenuGrid {
                        NavigationLink {WorkplaceSmallTodayEntry(strings:strings,accountID:accountID,context:context).toolbar(.hidden,for:.navigationBar)} label:{WorkplaceSmallTile(title:strings.text("wpToday"),symbol:"sun.max",opaqueCommunityCard:showsCommunityNavigation)}.accessibilityIdentifier("wp.small.home.today")
                        NavigationLink {WorkplaceSmallMineScreen(strings:strings,accountID:accountID,context:context).toolbar(.visible,for:.navigationBar)} label:{WorkplaceSmallTile(title:strings.text("wpTileMine"),symbol:"person.crop.circle",opaqueCommunityCard:showsCommunityNavigation)}.accessibilityIdentifier("wp.small.home.mine")
                        NavigationLink {WorkplaceTeamsScreen(strings:strings,accountID:accountID,context:context).toolbar(.visible,for:.navigationBar)} label:{WorkplaceSmallTile(title:strings.text("wpSmallTeams"),symbol:"person.2",opaqueCommunityCard:showsCommunityNavigation)}.accessibilityIdentifier("wp.small.home.teams")
                        NavigationLink {WorkplaceSmallToolsScreen(strings:strings,accountID:accountID,context:context).toolbar(.visible,for:.navigationBar)} label:{WorkplaceSmallTile(title:strings.text("wpSmallTools"),symbol:"pencil.and.ruler",opaqueCommunityCard:showsCommunityNavigation)}.accessibilityIdentifier("wp.small.home.tools")
                    }.buttonStyle(.plain).padding(.horizontal,20)
                    Spacer(minLength:24)
                }.frame(maxWidth:680)
                    .frame(maxWidth:.infinity,minHeight:geometry.size.height)
            }
        }.background{WorkplaceMenuBackground()}.foregroundColor(WorkplaceTheme.ink).workplaceGenieScopeHome()
            .toolbar(.hidden,for:.navigationBar)
            .safeAreaInset(edge:.top,spacing:0){if !showsCommunityNavigation {homeHeader}}
            .navigationDestination(isPresented:$showProofToday){if let project=proofTodayProject{WorkplaceSmallTodayScreen(project:project,strings:strings).toolbar(.hidden,for:.navigationBar)}}
            .task{
                await projects.load()
                #if targetEnvironment(simulator)
                let prefix="--cinegenius-small-today="
                if !proofTodayOpened,let argument=CineGeniusDevelopmentArguments.values.first(where:{$0.hasPrefix(prefix)}),let id=UUID(uuidString:String(argument.dropFirst(prefix.count))),let project=projects.projects.first(where:{$0.id == id}){proofTodayOpened=true;proofTodayProject=project;showProofToday=true}
                #endif
            }
    }
    private var homeHeader:some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment:.leading,spacing:6) {
                    HStack(spacing:8) {
                        if !showsCommunityNavigation {homeBack}
                        homeTitle.fixedSize(horizontal:false,vertical:true)
                            .frame(maxWidth:.infinity,alignment:.leading)
                    }
                    if WorkplaceApprovedAppearance.showsHeaderControl {homeActions.frame(maxWidth:.infinity,alignment:.trailing)}
                }
            } else {
                ViewThatFits(in:.horizontal) {
                    HStack(spacing:8) {
                        if !showsCommunityNavigation {homeBack}
                        homeTitle.fixedSize(horizontal:true,vertical:false)
                        Spacer(minLength:0)
                        if WorkplaceApprovedAppearance.showsHeaderControl {homeActions}
                    }
                    VStack(alignment:.leading,spacing:6) {
                        HStack(spacing:8) {
                            if !showsCommunityNavigation {homeBack}
                            homeTitle.fixedSize(horizontal:false,vertical:true)
                                .frame(maxWidth:.infinity,alignment:.leading)
                        }
                        if WorkplaceApprovedAppearance.showsHeaderControl {homeActions.frame(maxWidth:.infinity,alignment:.trailing)}
                    }
                }
            }
        }.padding(.horizontal,20).padding(.vertical,8)
            .frame(maxWidth:680).frame(maxWidth:.infinity)
            .background(communitySurface ? Color.clear : WorkplaceTheme.background)
            .accessibilityIdentifier("wp.small.home.header")
            .workplaceGenieHeaderBounds()
    }
    private var homeTitle:some View {
        Text(strings.text("workplaceTitle"))
            .font(.system(size:titleSize,weight:.semibold))
            .foregroundColor(WorkplaceTheme.ink)
            .accessibilityAddTraits(.isHeader)
    }
    private var homeBack:some View {
        Button(action:onClose){Image(systemName:"chevron.left").frame(width:44,height:44)}
            .font(.system(size:18,weight:.regular)).buttonStyle(.plain)
            .foregroundColor(WorkplaceTheme.secondary)
            .accessibilityLabel(strings.text("back")).disabled(closeDisabled)
            .accessibilityIdentifier("wp.small.home.close")
    }
    private var homeActions:some View {
        HStack(spacing:0) {
            WorkplaceApprovedAppearance(strings:strings).foregroundColor(WorkplaceTheme.accent)
        }.font(.system(size:18,weight:.regular)).buttonStyle(.plain)
            .foregroundColor(WorkplaceTheme.secondary)
            .fixedSize(horizontal:true,vertical:false)
            .modifier(WorkplaceSharedGlassSurface(cornerRadius:24,enabled:communitySurface))
    }
}

/// Static, decorative menu backdrop. One gradient composition per screen;
/// content, forms and editors retain their existing readable surfaces.
@available(iOS 16.0, *)
struct WorkplaceMenuBackground:View {
    @Environment(\.workplaceCommunitySurface) private var communitySurface
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    var body:some View {
        if communitySurface {
            WorkplaceCommunityBackground()
        } else {
        GeometryReader { geometry in
            let size=geometry.size
            ZStack {
                WorkplaceTheme.background
                if !reduceTransparency,contrast != .increased {
                    if scheme == .dark {
                        aurora(size:size)
                    } else {
                        meadow(size:size)
                    }
                }
            }.frame(width:size.width,height:size.height).clipped()
        }.allowsHitTesting(false).accessibilityHidden(true)
        }
    }
    private func meadow(size:CGSize)->some View {
        ZStack {
            field(Color(red:171.0/255,green:204.0/255,blue:155.0/255),opacity:0.46,size:CGSize(width:size.width*1.8,height:size.height*0.9))
                .position(x:size.width*0.05,y:size.height*0.38)
            field(Color(red:187.0/255,green:216.0/255,blue:177.0/255),opacity:0.40,size:CGSize(width:size.width*1.9,height:size.height))
                .position(x:size.width*0.98,y:size.height*0.75)
            field(Color(red:1,green:1,blue:251.0/255),opacity:0.65,size:CGSize(width:size.width*1.25,height:size.height*0.65))
                .position(x:size.width*0.60,y:size.height*0.24)
        }
    }
    private func aurora(size:CGSize)->some View {
        ZStack {
            field(Color(red:65.0/255,green:153.0/255,blue:111.0/255),opacity:0.22,size:CGSize(width:size.width*1.8,height:size.height*0.34))
                .rotationEffect(.degrees(-28))
                .position(x:size.width*0.37,y:size.height*0.32)
            field(WorkplaceTheme.lime,opacity:0.11,size:CGSize(width:size.width*1.55,height:size.height*0.18))
                .rotationEffect(.degrees(-32))
                .position(x:size.width*0.64,y:size.height*0.38)
            field(Color(red:46.0/255,green:121.0/255,blue:96.0/255),opacity:0.19,size:CGSize(width:size.width*1.7,height:size.height*0.36))
                .rotationEffect(.degrees(22))
                .position(x:size.width*0.72,y:size.height*0.76)
        }
    }
    private func field(_ color:Color,opacity:Double,size:CGSize)->some View {
        RadialGradient(stops:[
            .init(color:color.opacity(opacity),location:0),
            .init(color:color.opacity(opacity*0.78),location:0.24),
            .init(color:color.opacity(opacity*0.38),location:0.50),
            .init(color:color.opacity(opacity*0.10),location:0.75),
            .init(color:.clear,location:1)
        ],center:.center,startRadius:0,endRadius:max(1,size.width*0.5))
        .frame(width:max(1,size.width),height:max(1,size.width))
        .scaleEffect(x:1,y:max(1,size.height)/max(1,size.width))
    }
}

/// Two compact columns, or one flexible column for accessibility text sizes.
/// The outer menu container remains at most680pt; normal tiles cap at210pt.
@available(iOS 16.0, *)
struct WorkplaceMenuGrid<Content:View>:View {
    @Environment(\.dynamicTypeSize) private var typeSize
    private let content:Content
    init(@ViewBuilder content:()->Content){self.content=content()}
    var body:some View {
        LazyVGrid(columns:typeSize.isAccessibilitySize ? [.init(.flexible())]:[.init(.flexible(),spacing:16),.init(.flexible())],spacing:16) {
            content
        }.frame(maxWidth:typeSize.isAccessibilitySize ? .infinity:436)
            .frame(maxWidth:.infinity)
    }
}

@available(iOS 16.0, *)
private struct WorkplaceHomeFloatingBrand:ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast
    func body(content:Content)->some View {
        let dark=scheme == .dark
        let elevated=contrast != .increased
        content.compositingGroup()
            .shadow(color:.black.opacity(elevated ? (dark ? 0.42:0.13):0),radius:6,y:4)
            .shadow(color:WorkplaceTheme.accent.opacity(elevated ? (dark ? 0.17:0.12):0),radius:14,y:9)
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallMineScreen:View {
    var context:WorkplaceWorkspaceContext?=nil
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    init(strings:ScannerStrings,accountID:String,context:WorkplaceWorkspaceContext?=nil){self.strings=strings;self.accountID=accountID;self.context=context}
    var body:some View {
        ScrollView {
            VStack(spacing:20){
                WorkplaceSmallProfileTile(accountID:accountID,strings:strings)
                VStack(spacing:0){
                    NavigationLink{WorkplacePersonalFoldersScreen(strings:strings,accountID:accountID,context:context)}label:{WorkplaceSmallMineRow(title:strings.text("wpPersonalFiles"),symbol:"folder")}.accessibilityIdentifier("wp.small.mine.files")
                    rowDivider
                    NavigationLink{WorkplaceSmallMineFloorPlansScreen(accountID:accountID,strings:strings,context:context)}label:{WorkplaceSmallMineRow(title:strings.text("floorPlansTitle"),symbol:"square.dashed")}.accessibilityIdentifier("wp.small.mine.plans")
                    rowDivider
                    NavigationLink{WorkplaceNativeAccountDestination(kind:.settings,accountID:accountID,strings:strings)}label:{WorkplaceSmallMineRow(title:strings.text("wpSmallSettings"),symbol:"slider.horizontal.3")}.accessibilityIdentifier("wp.small.mine.settings")
                    rowDivider
                    NavigationLink{WorkplaceNativeAccountDestination(kind:.saved,accountID:accountID,strings:strings)}label:{WorkplaceSmallMineRow(title:strings.text("wpSmallSaved"),symbol:"bookmark")}.accessibilityIdentifier("wp.small.mine.saved")
                    rowDivider
                    NavigationLink{WorkplaceNativeAccountDestination(kind:.projects,accountID:accountID,strings:strings)}label:{WorkplaceSmallMineRow(title:strings.text("wpProjects"),symbol:"square.stack")}.accessibilityIdentifier("wp.small.mine.projects")
                }.modifier(WorkplaceApprovedSurface(cornerRadius:20))
            }.buttonStyle(.plain).padding(20).frame(maxWidth:680,alignment:.leading).frame(maxWidth:.infinity)
        }.background{WorkplaceMenuBackground()}.foregroundColor(WorkplaceTheme.ink).navigationTitle(strings.text("wpTileMine")).navigationBarTitleDisplayMode(.inline).workplaceGenieScopeHome()
    }
    private var rowDivider:some View {
        Divider().overlay(WorkplaceTheme.border).padding(.leading,56).padding(.trailing,16).accessibilityHidden(true)
    }
}

@available(iOS 16.0, *)
private struct WorkplaceSmallMineRow:View {
    let title:String
    let symbol:String
    @ScaledMetric(relativeTo:.body) private var labelSize:CGFloat=16
    var body:some View {
        HStack(spacing:14){
            WorkplaceRefinedIcon(symbol:symbol).frame(width:22,height:22)
                .foregroundColor(WorkplaceTheme.secondary).accessibilityHidden(true)
            Text(title).font(.system(size:labelSize)).foregroundColor(WorkplaceTheme.ink)
                .fixedSize(horizontal:false,vertical:true)
            Spacer(minLength:8)
            Image(systemName:"chevron.right").font(.system(size:12,weight:.regular))
                .foregroundColor(WorkplaceTheme.secondary).accessibilityHidden(true)
        }.padding(.horizontal,16).padding(.vertical,12)
            .frame(maxWidth:.infinity,minHeight:60,alignment:.leading).contentShape(Rectangle())
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallProjectsScreen:View {
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    @StateObject private var projects:WorkplaceLocalProjectsController
    let context:WorkplaceWorkspaceContext?
    @State private var create=false
    @State private var created:WorkplaceLocalProject?
    @State private var showCreated=false
    init(strings:ScannerStrings,accountID:String,context:WorkplaceWorkspaceContext?=nil){self.strings=strings;self.accountID=accountID;self.context=context;_projects=StateObject(wrappedValue:WorkplaceLocalProjectsController(context:context))}
    var body:some View {
        ScrollView {
            VStack(spacing:16) {
                NavigationLink {
                    if let project=projects.current {WorkplaceSmallProjectFolder(project:project,strings:strings,accountID:accountID)}
                    else {WorkplaceSmallProjectPicker(strings:strings,accountID:accountID,mode:.folder,context:context)}
                } label:{WorkplaceSmallTile(title:strings.text("wpEntryCurrent"),symbol:"film.stack",highlighted:true,preservesAspect:false)}.accessibilityIdentifier("wp.small.projects.current")
                WorkplaceMenuGrid {
                    Button{create=true}label:{WorkplaceSmallTile(title:strings.text("wpSmallNewProject"),symbol:"plus")}.accessibilityIdentifier("wp.small.projects.new")
                    NavigationLink{WorkplaceSmallProjectPicker(strings:strings,accountID:accountID,mode:.folder,context:context)}label:{WorkplaceSmallTile(title:strings.text("wpSmallAllProjects"),symbol:"square.stack")}.accessibilityIdentifier("wp.small.projects.all")
                }
            }.buttonStyle(.plain).padding(20).frame(maxWidth:680).frame(maxWidth:.infinity)
        }.background{WorkplaceMenuBackground()}.navigationTitle(strings.text("wpProjects")).navigationBarTitleDisplayMode(.inline).workplaceGenieScopeHome()
            .task{await projects.load()}
            .sheet(isPresented:$create){WorkplaceLocalProjectCreateScreen(controller:projects,strings:strings){value in created=value;showCreated=true}.workplaceWorkspaceProtected(strings:strings)}
            .navigationDestination(isPresented:$showCreated){if let project=created{WorkplaceSmallProjectFolder(project:project,strings:strings,accountID:accountID)}}
    }
}

enum WorkplaceSmallProjectDestination {case folder,analysis,floorScanner,today,continuity,shotmaker}

private enum WorkplaceSmallProjectPanel:Identifiable {
    case create,edit(WorkplaceLocalProject),trash
    var id:String{switch self{case .create:return "create";case .edit(let value):return "edit-"+value.id.uuidString;case .trash:return "trash"}}
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallProjectPicker:View {
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    let mode:WorkplaceSmallProjectDestination
    @StateObject private var projects:WorkplaceLocalProjectsController
    let context:WorkplaceWorkspaceContext?
    @State private var panel:WorkplaceSmallProjectPanel?
    @State private var deletion:WorkplacePermanentDeletePrompt<WorkplacePermanentLocalDeletion.Preview>?
    @State private var query=""
    @State private var created:WorkplaceLocalProject?
    @State private var showCreated=false
    init(strings:ScannerStrings,accountID:String,mode:WorkplaceSmallProjectDestination,context:WorkplaceWorkspaceContext?=nil){self.strings=strings;self.accountID=accountID;self.context=context;self.mode=mode;_projects=StateObject(wrappedValue:WorkplaceLocalProjectsController(context:context))}
    var body:some View {
        ScrollView {
            LazyVStack(alignment:.leading,spacing:8) {
                if (projects.loadState == .idle || projects.loadState == .loading) && !projects.canDisplayLoadedProjects {ProgressView(strings.text("loading")).frame(maxWidth:.infinity)}
                if projects.loadState == .loaded,projects.projects.isEmpty {WorkplaceSmallEmpty(strings:strings,symbol:"folder",titleKey:"wpLocalProjectsEmpty",detailKey:"wpSmallCreateFirst")}
                ForEach(projects.canDisplayLoadedProjects ? projects.projects.filter{query.isEmpty || $0.name.localizedCaseInsensitiveContains(query)} : []) {project in
                    HStack(spacing:0) {
                        NavigationLink{destination(project)}label:{
                            HStack(spacing:10) {
                                WorkplaceApprovedIcon(symbol:"folder").frame(width:22,height:22).foregroundColor(WorkplaceTheme.accent)
                                VStack(alignment:.leading,spacing:2){Text(project.name).font(.subheadline.weight(.semibold)).lineLimit(2).foregroundColor(WorkplaceTheme.ink);if !project.company.isEmpty{Text(project.company).font(.caption2).lineLimit(1).foregroundColor(WorkplaceTheme.secondary)}}
                                Spacer(minLength:2);Image(systemName:"chevron.right").font(.caption).foregroundColor(WorkplaceTheme.secondary)
                            }.frame(minHeight:44).contentShape(Rectangle())
                        }.buttonStyle(.plain).disabled(projects.busy).accessibilityIdentifier("wp.small.project."+project.id.uuidString)
                        Button{Task{await projects.setCurrent(projects.current?.id == project.id ? nil:project.id)}}label:{Image(systemName:projects.current?.id == project.id ? "pin.fill":"pin").frame(width:44,height:44).foregroundColor(WorkplaceTheme.accent)}.buttonStyle(.plain).accessibilityLabel(strings.text(projects.current?.id == project.id ? "wpLocalProjectUnsetCurrent":"wpLocalProjectSetCurrent")).disabled(projects.busy)
                        Menu{
                            Button{panel = .edit(project)}label:{Label(strings.text("wpManageProjectEdit"),systemImage:"pencil")}
                            Button(role:.destructive){Task{if let preview=await projects.previewPermanentDeletion(project){deletion = .init(title:project.name,scope:strings.text("wpPermanentProjectScope",["count":String(preview.planCount+preview.documentCount),"photos":String(preview.photoCount),"links":String(preview.localReferenceCount)]),payload:preview)}}}label:{Label(strings.text("wpPermanentDeleteAction"),systemImage:"trash")}
                        }label:{Image(systemName:"ellipsis").frame(width:44,height:44).contentShape(Rectangle())}
                            .foregroundColor(WorkplaceTheme.accent).disabled(projects.busy)
                            .accessibilityLabel(strings.text("wpManageMore")+", "+project.name)
                            .accessibilityIdentifier("wp.small.project.actions."+project.id.uuidString)
                    }.padding(.horizontal,12).padding(.vertical,6).modifier(WorkplaceApprovedSurface(highlighted:projects.current?.id == project.id))
                }
                if let key=projects.noticeKey{Text(strings.text(key)).font(.footnote).foregroundColor(.red)}
                if projects.loadState == .failed {
                    Button(strings.text("retry")){Task{await projects.load()}}
                        .frame(maxWidth:.infinity,minHeight:44).disabled(projects.busy)
                        .accessibilityIdentifier("wp.small.projects.retry")
                }
                Button{panel = .create}label:{Label(strings.text("wpSmallNewProject"),systemImage:"plus").frame(maxWidth:.infinity,minHeight:44)}.buttonStyle(.bordered).disabled(!projects.canSaveReady)
            }.padding(20).frame(maxWidth:680).frame(maxWidth:.infinity)
        }.background{WorkplaceMenuBackground()}.navigationTitle(strings.text(mode == .folder ? "wpSmallAllProjects":"wpSmallChooseProject")).navigationBarTitleDisplayMode(.inline)
            .searchable(text:$query,placement:.navigationBarDrawer(displayMode:.always),prompt:strings.text("wpSmallFindProject"))
            .toolbar{ToolbarItem(placement:.navigationBarTrailing){if !projects.trashedProjects.isEmpty{Button{panel = .trash}label:{Image(systemName:"trash").frame(width:44,height:44)}.accessibilityLabel(strings.text("wpPermanentLegacyTrash")).accessibilityIdentifier("wp.small.project.trash")}}}
            .task{await projects.load()}
            .sheet(item:$panel){item in
                Group { switch item{
                case .create:WorkplaceLocalProjectCreateScreen(controller:projects,strings:strings){project in created=project;showCreated=true}
                case .edit(let project):WorkplaceLocalProjectEditScreen(controller:projects,project:project,strings:strings)
                case .trash:WorkplaceLocalProjectsTrashScreen(controller:projects,strings:strings)
                }}.workplaceWorkspaceProtected(strings:strings)
            }
            .modifier(WorkplacePermanentDeleteConfirmation(prompt:$deletion,strings:strings){preview in Task{_ = await projects.deletePermanently(preview)}})
            .navigationDestination(isPresented:$showCreated){if let project=created{destination(project)}}
    }
    @ViewBuilder private func destination(_ project:WorkplaceLocalProject)->some View {
        if let current=projects.projects.first(where:{$0.id == project.id}) {
            switch mode {
            case .folder:WorkplaceSmallProjectFolder(project:current,strings:strings,accountID:accountID)
            case .analysis:WorkplaceSmallDisposScreen(project:current,strings:strings)
            case .floorScanner:WorkplaceSmallFloorScanner(project:current,strings:strings,accountID:accountID)
            case .today:WorkplaceSmallTodayScreen(project:current,strings:strings)
            case .continuity:WorkplaceContinuityScreen(project:current,strings:strings,accountID:accountID)
            case .shotmaker:WorkplaceShotmakerScreen(project:current,strings:strings,accountID:accountID)
            }
        }else{
            ScrollView{VStack(spacing:16){
                WorkplaceSmallEmpty(strings:strings,symbol:"trash",titleKey:"wpManageProjectTrashedTitle",detailKey:"wpManageProjectTrashedHelp")
                if let removed=projects.trashedProjects.first(where:{$0.id == project.id}){
                    Button(strings.text("wpManageRestore")){Task{_ = await projects.restore(removed)}}.frame(minHeight:44).disabled(!projects.canSaveReady)
                }
                if let key=projects.noticeKey{
                    Text(strings.text(key)).font(.footnote).foregroundColor(.red).accessibilityIdentifier("wp.small.project.restore-error")
                    Button(strings.text("retry")){Task{await projects.load()}}.frame(minWidth:44,minHeight:44).disabled(projects.busy).accessibilityIdentifier("wp.small.project.restore-retry")
                }
            }.padding(20)}.workplaceScreenBackground()
        }
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallProjectFolder:View {
    let project:WorkplaceLocalProject
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    @StateObject private var projects:WorkplaceLocalProjectsController
    init(project:WorkplaceLocalProject,strings:ScannerStrings,accountID:String){self.project=project;self.strings=strings;self.accountID=accountID;_projects=StateObject(wrappedValue:WorkplaceLocalProjectsController(context:project.workspaceContext))}
    var body:some View {
        ScrollView {
            VStack(alignment:.leading,spacing:20) {
                WorkplaceMenuGrid {
                    NavigationLink{WorkplaceSmallDisposScreen(project:project,strings:strings)}label:{WorkplaceSmallTile(title:strings.text("wpSmallDispos"),symbol:"doc.text")}.accessibilityIdentifier("wp.small.folder.dispos")
                    NavigationLink{WorkplaceSmallFloorScanner(project:project,strings:strings,accountID:accountID)}label:{WorkplaceSmallTile(title:strings.text("floorPlansTitle"),symbol:"square.dashed")}.accessibilityIdentifier("wp.small.folder.plans")
                }.buttonStyle(.plain)
                NavigationLink{WorkplaceSmallTodayScreen(project:project,strings:strings)}label:{WorkplacePrototypeLinkRow(title:strings.text("wpToday"),detail:nil,symbol:"sun.max")}.buttonStyle(.plain)
                NavigationLink{WorkplaceContinuityScreen(project:project,strings:strings,accountID:accountID)}label:{WorkplacePrototypeLinkRow(title:strings.text("wpContinuityTitle"),detail:nil,symbol:"camera")}.buttonStyle(.plain).accessibilityIdentifier("wp.small.folder.continuity")
                NavigationLink{WorkplaceShotmakerScreen(project:project,strings:strings,accountID:accountID)}label:{WorkplacePrototypeLinkRow(title:"Shotmaker",detail:nil,symbol:"camera")}.buttonStyle(.plain).accessibilityIdentifier("wp.small.folder.shotmaker")
                Button{Task{await projects.setCurrent(projects.current?.id == project.id ? nil:project.id)}}label:{Label(strings.text(projects.current?.id == project.id ? "wpLocalProjectCurrent":"wpLocalProjectSetCurrent"),systemImage:projects.current?.id == project.id ? "pin.fill":"pin").frame(minHeight:44)}.disabled(projects.busy || !projects.ready)
            }.padding(20).frame(maxWidth:680,alignment:.leading).frame(maxWidth:.infinity)
        }.background{WorkplaceMenuBackground()}.navigationTitle(project.name).navigationBarTitleDisplayMode(.inline).workplaceGenieScope(projectID:project.id,projectName:project.name).task{await projects.load()}
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallToolsScreen:View {
    var context:WorkplaceWorkspaceContext?=nil
    @ObservedObject var strings:ScannerStrings
    let accountID:String
    init(strings:ScannerStrings,accountID:String,context:WorkplaceWorkspaceContext?=nil){self.strings=strings;self.accountID=accountID;self.context=context}
    var body:some View {
        ScrollView {
            VStack(spacing:0) {
                NavigationLink{WorkplaceSmallProjectPicker(strings:strings,accountID:accountID,mode:.analysis,context:context)}label:{WorkplaceSmallMineRow(title:strings.text("wpSmallAnalysis"),symbol:"doc.text.magnifyingglass")}.accessibilityIdentifier("wp.small.tools.analysis")
                NavigationLink{WorkplaceSmallProjectPicker(strings:strings,accountID:accountID,mode:.floorScanner,context:context)}label:{WorkplaceSmallMineRow(title:strings.text("wpSmallFloorScanner"),symbol:"square.dashed")}.accessibilityIdentifier("wp.small.tools.scanner")
                NavigationLink{WorkplaceContinuityProjectsScreen(strings:strings,accountID:accountID,context:context)}label:{WorkplaceSmallMineRow(title:strings.text("wpContinuityTitle"),symbol:"camera")}.accessibilityIdentifier("wp.small.tools.continuity")
                NavigationLink{WorkplaceSmallProjectPicker(strings:strings,accountID:accountID,mode:.shotmaker,context:context)}label:{WorkplaceSmallMineRow(title:"Shotmaker",symbol:"camera")}.accessibilityIdentifier("wp.small.tools.shotmaker")
            }.modifier(WorkplaceApprovedSurface(cornerRadius:20))
                .buttonStyle(.plain).padding(20).frame(maxWidth:680).frame(maxWidth:.infinity)
        }.background{WorkplaceMenuBackground()}.navigationTitle(strings.text("wpSmallTools")).navigationBarTitleDisplayMode(.inline).workplaceGenieScopeHome()
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallFloorScanner:View {
    let project:WorkplaceLocalProject
    @ObservedObject var strings:ScannerStrings
    @StateObject private var scanner:ScannerModel
    @Environment(\.dismiss) private var dismiss
    @State private var presented=true
    init(project:WorkplaceLocalProject,strings:ScannerStrings,accountID:String){
        self.project=project;self.strings=strings
        let account=WorkplaceAccount(accountID:accountID,locations:[],limited:false)
        let context=project.workspaceContext
        let lease=context.map{WorkplaceScannerStorageLease(authorization:$0.authorization)}
        _scanner=StateObject(wrappedValue:ScannerModel(strings:strings,account:account,designPreview:context?.isDesignPreview ?? true,archiveRoot:project.storageRoot.appendingPathComponent("FloorPlans",isDirectory:true),localProjectName:project.name,localProjectID:project.id,storageAuthorization:lease.map{lease in {try lease.check()}},access:{
            if let context {let account=try await context.authorize();try lease?.renew();return account}
            return account // Explicit historical preview project only.
        }))
    }
    var body:some View {
        ProgressView(strings.text("loading")).frame(maxWidth:.infinity,maxHeight:.infinity).workplaceScreenBackground()
            .navigationBarBackButtonHidden(true)
            .fullScreenCover(isPresented:$presented,onDismiss:{dismiss()}){
                NativeWorkplaceView(model:scanner,strings:strings,startWithFloorPlans:true,closeOnFloorPlanBack:true,requiresInitialPlanLibraryLoad:true)
                    .environment(\.workplaceShotmakerProject,project)
                    .onAppear{scanner.onClose={presented=false};scanner.onSuspend={presented=false};scanner.onSignIn={project.workspaceContext?.requestSignIn()}}
                    .task{await scanner.loadLibrary()}
            }
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallGenieSheet:View {
    @ObservedObject var strings:ScannerStrings
    let scope:WorkplaceGenieScope?
    var body:some View {
        WorkplaceAssistantScreen(strings:strings,scope:scope)
    }
}

@available(iOS 16.0, *)
@MainActor struct WorkplaceSmallSettings:View {
    @ObservedObject var strings:ScannerStrings
    @AppStorage("CineGeniusWorkplace.smallStart") private var smallStart=true
    @Environment(\.dismiss) private var dismiss
    var body:some View {NavigationStack{Form{
        Section{Toggle(strings.text("wpSmallMode"),isOn:$smallStart)}footer:{Text(strings.text("wpSmallModeHelp"))}
        Section {WorkplaceAppBackgroundPicker(strings:strings)}
    }.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("wpSmallSettings")).toolbar{ToolbarItem(placement:.confirmationAction){Button(strings.text("done")){dismiss()}}}}.tint(WorkplaceTheme.accent)}
}

/// The same device preference remains available under Meins → Einstellungen.
/// Moving its entry point changes no account, privacy or background policy.
@available(iOS 16.0, *)
struct WorkplaceAppBackgroundPicker:View {
    @ObservedObject var strings:ScannerStrings
    @AppStorage(CineGeniusDeviceAppearance.backgroundKey) private var backgroundID=""
    private var selected:CineGeniusAppBackground? {CineGeniusAppBackground.stored(backgroundID)}
    var body:some View {
        DisclosureGroup(strings.text("wpAppBackground")) {
            ForEach(CineGeniusAppBackground.allCases,id:\.rawValue) { background in
                Button {CineGeniusDeviceAppearance.saveBackground(background.rawValue)} label:{
                    HStack(spacing:12) {
                        let hex=background.colors.swatch
                        RoundedRectangle(cornerRadius:6).fill(Color(.sRGB,red:Double((hex>>16)&255)/255,green:Double((hex>>8)&255)/255,blue:Double(hex&255)/255,opacity:1))
                            .frame(width:26,height:26).overlay(RoundedRectangle(cornerRadius:6).stroke(WorkplaceTheme.secondary.opacity(0.5),lineWidth:1)).accessibilityHidden(true)
                        Text(strings.text(background.titleKey)).foregroundColor(WorkplaceTheme.ink)
                        Spacer(minLength:8)
                        if selected == background {Image(systemName:"checkmark").foregroundColor(WorkplaceTheme.accent).accessibilityHidden(true)}
                    }.frame(minHeight:44).contentShape(Rectangle())
                }.buttonStyle(.plain).accessibilityLabel(strings.text(background.titleKey))
                    .accessibilityAddTraits(selected == background ? .isSelected:[])
                    .accessibilityIdentifier("wp.background."+background.rawValue)
            }
        }
    }
}

@available(iOS 16.0, *)
struct WorkplaceSmallTile:View {
    let title:String
    let symbol:String
    var highlighted=false
    var imageData:Data?=nil
    var preservesAspect=true
    var opaqueCommunityCard=false
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo:.body) private var labelSize:CGFloat=16
    var body:some View {
        ZStack {
            if preservesAspect,!typeSize.isAccessibilitySize {
                Color.clear.aspectRatio(1.12,contentMode:.fit)
                    .allowsHitTesting(false).accessibilityHidden(true)
            }
            VStack(spacing:18){
                Group {
                    if let imageData,let image=UIImage(data:imageData){
                        Image(uiImage:image).resizable().scaledToFit()
                            .clipShape(RoundedRectangle(cornerRadius:8,style:.continuous))
                    } else {
                        WorkplaceRefinedIcon(symbol:symbol).foregroundColor(WorkplaceTheme.signal)
                    }
                }.frame(width:imageData == nil ? 32:48,height:imageData == nil ? 32:48)
                    .accessibilityHidden(true)
                Text(title).font(.system(size:labelSize,weight:.medium))
                    .multilineTextAlignment(.center).fixedSize(horizontal:false,vertical:true)
            }.foregroundColor(WorkplaceTheme.ink).padding(20)
                .frame(maxWidth:.infinity,minHeight:144)
        }.modifier(WorkplaceHomeCardSurface(opaque:opaqueCommunityCard,highlighted:highlighted))
            .contentShape(RoundedRectangle(cornerRadius:22,style:.continuous))
    }
}
@available(iOS 16.0, *)
private struct WorkplaceHomeCardSurface:ViewModifier {
    let opaque:Bool
    let highlighted:Bool
    @Environment(\.colorScheme) private var scheme
    @Environment(\.colorSchemeContrast) private var contrast
    func body(content:Content)->some View {
        if opaque {
            content.modifier(WorkplaceSharedGlassSurface(cornerRadius:22,highlighted:highlighted))
        } else {
            content.modifier(WorkplaceApprovedTileSurface(highlighted:highlighted,cornerRadius:22,translucent:true))
        }
    }
}
struct WorkplaceSmallBrand:View {
    var body:some View {WorkplacePrototypeBrand()}
}
struct WorkplaceSmallEmpty:View {
    @ObservedObject var strings:ScannerStrings
    let symbol:String
    let titleKey:String
    let detailKey:String
    var body:some View {VStack(alignment:.leading,spacing:12){WorkplaceApprovedIcon(symbol:symbol).frame(width:34,height:34).foregroundColor(WorkplaceTheme.accent);Text(strings.text(titleKey)).font(.headline);Text(strings.text(detailKey)).font(.subheadline).foregroundColor(WorkplaceTheme.secondary)}.frame(maxWidth:.infinity,alignment:.leading).padding(20).modifier(WorkplaceApprovedSurface(highlighted:true))}
}
#endif

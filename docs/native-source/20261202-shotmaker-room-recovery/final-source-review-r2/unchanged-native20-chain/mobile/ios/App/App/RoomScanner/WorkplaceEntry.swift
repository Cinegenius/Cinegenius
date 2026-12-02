import UIKit
import SwiftUI
import WebKit
import Capacitor

/// Volatile presentation values from the already verified Community shell.
/// These labels and counts never authorize Work or select an account.
@MainActor final class CineGeniusWorkHeaderPresentation:ObservableObject {
    @Published private(set) var labels:[String:String]=[:]
    @Published private(set) var unreadCount=0
    @Published private(set) var geniePosition:CineGeniusGeniePosition?
    func setGeniePosition(_ value:CineGeniusGeniePosition) {if geniePosition != value {geniePosition=value}}
    func updateEntry(_ raw:String?) {
        struct Entry:Decodable {let header:String?;let genie:String?}
        geniePosition=nil
        guard let raw,raw.utf8.count<=4_096,let data=raw.data(using:.utf8),let value=try? JSONDecoder().decode(Entry.self,from:data) else{return}
        update(value.header);geniePosition=CineGeniusGeniePosition.decode(value.genie)
    }
    func update(_ raw:String?) {
        guard let raw,raw.utf8.count<=2_048,let data=raw.data(using:.utf8),
              let value=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
              Set(value.keys)==["labels","unreadCount"],let labels=value["labels"] as? [String:String],
              Set(labels.keys)==["profile","messages","search","menu"],
              labels.values.allSatisfy({!$0.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && $0.count<=120 && !$0.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains)}),
              let count=value["unreadCount"] as? Int,(0...999).contains(count) else{return}
        self.labels=labels;unreadCount=count
    }
    func clear(){labels=[:];unreadCount=0}
    static let readGenieScript = """
    const expected = new URL(expectedURL);
    if (window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href || document.visibilityState === 'hidden') return null;
    const nodes = document.querySelectorAll('[data-native-genie-launcher="v1"]');
    if (nodes.length !== 1) return null;
    const node = nodes[0], rawX = node.getAttribute('data-native-genie-normalized-x'), rawY = node.getAttribute('data-native-genie-normalized-y');
    if (typeof rawX !== 'string' || typeof rawY !== 'string' || !rawX.trim() || !rawY.trim()) return null;
    const x = Number(rawX), y = Number(rawY);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return null;
    return JSON.stringify({x,y});
    """
    static var entryReadScript:String {
        "const header = (() => { \(readScript) })(); const genie = (() => { \(readGenieScript) })(); return JSON.stringify({header,genie});"
    }
    static let returnGenieScript = """
    const expected = new URL(expectedURL);
    if (window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href || document.visibilityState === 'hidden' || typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return false;
    window.dispatchEvent(new CustomEvent('cinegenius:native-genie-position',{detail:{x,y}}));
    return true;
    """
    static let readScript = """
    const expected = new URL(expectedURL);
    if (window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href || document.visibilityState === 'hidden') return null;
    const header = document.querySelector('body > header[data-native-app-navbar="v1"]');
    const nav = header?.querySelector(':scope > nav');
    if (!nav || nav.children.length !== 4) return null;
    const labels = {}, actions = ['profile','messages','search','menu'];
    for (let index = 0; index < actions.length; index += 1) {
      const node = nav.children[index], action = actions[index];
      if (node.getAttribute('data-native-app-action') !== action || !node.matches('button,a[href]')) return null;
      const label = node.getAttribute('aria-label')?.trim();
      if (!label || label.length > 120 || /[\\u0000-\\u001f\\u007f]/.test(label)) return null;
      labels[action] = label;
    }
    const raw = nav.children[1].getAttribute('data-native-app-unread-count') || '0';
    const unreadCount = /^\\d{1,3}$/.test(raw) ? Math.min(999, Number(raw)) : 0;
    return JSON.stringify({labels,unreadCount});
    """
    static let invokeScript = """
    const expected = new URL(expectedURL), actions = ['profile','messages','search','menu'];
    if (!actions.includes(action) || window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href || document.visibilityState === 'hidden') return false;
    const header = document.querySelector('body > header[data-native-app-navbar="v1"]');
    const nav = header?.querySelector(':scope > nav');
    if (!nav || nav.children.length !== 4 || [...nav.children].some((node,index) => node.getAttribute('data-native-app-action') !== actions[index])) return false;
    const node = nav.children[actions.indexOf(action)];
    if (!node.matches('button,a[href]') || node.disabled || node.getAttribute('aria-disabled') === 'true') return false;
    if (node.tagName === 'A') {
      const url = new URL(node.getAttribute('href'), location.origin);
      const allowed = action === 'messages' ? '/messages' : action === 'profile' ? '/sign-in' : null;
      if (!allowed || url.origin !== location.origin || url.pathname !== allowed || url.search || url.hash || url.username || url.password) return false;
    }
    node.click(); return true;
    """
    static func watchScript(origin:String)->String? {
        guard let encoded=try? JSONEncoder().encode(origin),let literal=String(data:encoded,encoding:.utf8) else{return nil}
        return """
        (() => {
          const origin = \(literal);
          if (window.top !== window.self || location.origin !== origin) return;
          let scheduled = false, last = null;
          const sample = () => {
            scheduled = false;
            if (location.origin !== origin) return;
            const expectedURL = location.href;
            const snapshot = (() => { \(readScript) })();
            if (!snapshot || snapshot === last) return;
            last = snapshot;
            window.webkit?.messageHandlers?.cinegeniusWorkHeader?.postMessage({snapshot});
          };
          const schedule = () => { if (!scheduled) { scheduled = true; queueMicrotask(sample); } };
          const observer = new MutationObserver(records => {
            if (records.some(record => record.target?.closest?.('header[data-native-app-navbar="v1"]')
                || [...record.addedNodes].some(node => node.matches?.('header[data-native-app-navbar="v1"]') || node.querySelector?.('header[data-native-app-navbar="v1"]')))) schedule();
          });
          const observe = () => {
            if (!document.documentElement) return;
            observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','data-native-app-unread-count']});
            last = null; schedule();
          };
          window.addEventListener('pagehide',() => observer.disconnect());
          window.addEventListener('pageshow',observe);
          observe();
        })();
        """
    }
}

// Presentation bookkeeping only. It never grants account or archive access.
struct CineGeniusWorkHandoffPolicy {
    enum Phase {case preparing,loading,settling,closed}
    private(set) var phase=Phase.preparing
    private(set) var generation:Int
    mutating func beginNavigation(currentGeneration:Int,validSurface:Bool)->Bool {
        guard phase == .preparing,currentGeneration == generation,validSurface else{close();return false}
        phase = .loading;return true
    }
    mutating func contextChanged(to next:Int,expectedNavigation:Bool,validSurface:Bool)->Bool {
        guard [.loading,.settling].contains(phase),expectedNavigation,validSurface,next == generation &+ 1 else{close();return false}
        generation=next;return true
    }
    mutating func beginReveal(currentGeneration:Int,validSurface:Bool)->Bool {
        guard [.preparing,.loading].contains(phase),currentGeneration == generation,validSurface else{close();return false}
        phase = .settling;return true
    }
    func canReveal(currentGeneration:Int,validSurface:Bool)->Bool {phase == .settling && currentGeneration == generation && validSurface}
    mutating func close(){phase = .closed}
    static func reusesLoadedCommunity(sourceURL:URL?,destinationURL:URL?,isLoading:Bool)->Bool {
        guard let sourceURL,let destinationURL else{return false}
        return !isLoading && sourceURL == destinationURL
    }
    static func needsRetainedSmartReadiness(_ url:URL?)->Bool {
        guard let url,url.path == "/search",let parts=URLComponents(url:url,resolvingAgainstBaseURL:false) else{return false}
        return parts.queryItems?.contains(where:{$0.name == "smart" && $0.value == "1"}) == true
            && parts.queryItems?.contains(where:{$0.name == "q"}) != true
    }
}

/// UIKit owns both controller views throughout this incoming-only fade.
/// The outgoing Community stays live; no view or private Work image is copied.
fileprivate final class CineGeniusWorkEntryTransition:NSObject,UIViewControllerTransitioningDelegate,UIViewControllerAnimatedTransitioning {
    var permitsPresentation:(()->Bool)?
    var onInterruption:(()->Void)?
    var onContainerReady:((UIView)->Void)?
    var onCancelled:(()->Void)?
    private var context:UIViewControllerContextTransitioning?
    private weak var incomingView:UIView?
    private var animator:UIViewPropertyAnimator?
    private var validationLink:CADisplayLink?
    private var observers:[NSObjectProtocol]=[]
    private var deadline:DispatchWorkItem?
    func animationController(forPresented presented:UIViewController,presenting:UIViewController,source:UIViewController)->UIViewControllerAnimatedTransitioning?{self}
    func transitionDuration(using transitionContext:UIViewControllerContextTransitioning?)->TimeInterval {UIAccessibility.isReduceMotionEnabled ? 0:0.16}
    func animateTransition(using transitionContext:UIViewControllerContextTransitioning) {
        guard permitsPresentation?() == true,let controller=transitionContext.viewController(forKey:.to),let view=transitionContext.view(forKey:.to) else{
            onInterruption?();permitsPresentation=nil;onInterruption=nil
            transitionContext.completeTransition(false);return
        }
        context=transitionContext;incomingView=view
        view.frame=transitionContext.finalFrame(for:controller)
        view.alpha=0;view.isHidden=false
        transitionContext.containerView.addSubview(view)
        view.setNeedsLayout();view.layoutIfNeeded()
        onContainerReady?(transitionContext.containerView)
        let center=NotificationCenter.default
        observers.append(center.addObserver(forName:UIApplication.willResignActiveNotification,object:nil,queue:.main){[weak self]_ in self?.interrupt()})
        if let window=view.window {
            observers.append(center.addObserver(forName:UIWindow.didResignKeyNotification,object:window,queue:.main){[weak self]_ in self?.interrupt()})
            if let scene=window.windowScene {observers.append(center.addObserver(forName:UIScene.willDeactivateNotification,object:scene,queue:.main){[weak self]_ in self?.interrupt()})}
        }
        let deadline=DispatchWorkItem{[weak self] in self?.interrupt()};self.deadline=deadline
        DispatchQueue.main.asyncAfter(deadline:.now()+3,execute:deadline)
        let link=CADisplayLink(target:self,selector:#selector(validateFrame));validationLink=link;link.add(to:.main,forMode:.common)
        let animator=UIViewPropertyAnimator(duration:transitionDuration(using:transitionContext),curve:.easeOut){view.alpha=1}
        self.animator=animator
        animator.addCompletion{[weak self]_ in
            guard let self,let context=self.context else{return}
            self.finish(completed:!context.transitionWasCancelled && self.permitsPresentation?() == true)
        }
        animator.startAnimation()
    }
    @objc private func validateFrame(){if permitsPresentation?() != true {interrupt()}}
    private func interrupt(){incomingView?.isHidden=true;animator?.stopAnimation(true);finish(completed:false)}
    private func finish(completed:Bool) {
        guard let context else{return}
        self.context=nil;deadline?.cancel();deadline=nil;validationLink?.invalidate();validationLink=nil
        observers.forEach{NotificationCenter.default.removeObserver($0)};observers=[];animator=nil
        if !completed {incomingView?.isHidden=true;onInterruption?();incomingView?.removeFromSuperview()}
        incomingView?.alpha=1;incomingView=nil;permitsPresentation=nil;onInterruption=nil
        context.completeTransition(completed)
        if !completed {onCancelled?()}
        onContainerReady=nil;onCancelled=nil
    }
}

/// A short-lived, opaque decorative palette surface, never a Work snapshot.
/// It sits in the existing app window while native/WebKit ownership changes.
final class CineGeniusWorkHandoff:NSObject {
    private weak var owner:CineGeniusViewController?
    private weak var window:UIWindow?
    private weak var webView:WKWebView?
    private let sourceURL:URL
    private var destination:URL?
    private var navigation:WKNavigation?
    private var earlyNavigation:WKNavigation?
    private var startingNavigation=false
    private var policy:CineGeniusWorkHandoffPolicy
    private let cover=UIView()
    private var observers:[NSObjectProtocol]=[]
    private var deadline:DispatchWorkItem?
    private var shellReadinessTask:Task<Void,Never>?
    private var clientNavigationTask:Task<Void,Never>?
    private var clientNavigation=false
    private var retainedWakeStarted=false
    private var retainedShellReady=false
    // Presentation readiness only: no account/session values, page text,
    // result data, network calls or writes to the web document.
    static let shellReadinessScript = """
    const expected = new URL(expectedURL);
    const eligible = () => window.top === window.self && location.origin === expected.origin && location.href === expected.href && document.visibilityState !== 'hidden';
    if (!eligible()) return false;
    const sample = () => {
      if (!eligible() || document.readyState === 'loading' || document.documentElement.getAttribute('data-cg-native-community-appearance') !== 'app') return null;
      const header = document.querySelector('[data-native-app-navbar="v1"]');
      const surface = document.querySelector('[data-native-app-surface="v1"]');
      const dock = document.querySelector('nav[data-native-app-bottom-nav="v1"][data-native-app-gesture-ready="v1"]');
      if (!header || !surface || !dock) return null;
      const landing = document.querySelector('[data-native-smart-landing]');
      const expectsLanding = expected.pathname === '/search' && expected.searchParams.get('smart') === '1' && !expected.searchParams.has('q');
      if ((expectsLanding && !landing) || (landing && landing.getAttribute('data-native-route-ready') !== 'v1')) return null;
      const unselectedGroupsDock = expected.pathname === '/messages' && expected.search === '?view=groups' && !expected.hash && dock.getAttribute('data-native-nav-active') === 'false';
      if (!dock.querySelector('[aria-current="page"]') && !unselectedGroupsDock) return null;
      const width = window.visualViewport?.width || window.innerWidth, height = window.visualViewport?.height || window.innerHeight;
      if (!(width > 0 && height > 0)) return null;
      const geometry = [width, height];
      for (const node of [header, surface, dock]) {
        const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
        if (!node.isConnected || style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0 || !(rect.width > 0 && rect.height > 0)) return null;
        if (node !== surface && !(rect.bottom > 0 && rect.top < height && rect.right > 0 && rect.left < width)) return null;
        geometry.push(rect.left, rect.top, rect.width, rect.height);
      }
      return geometry;
    };
    return await new Promise(resolve => {
      let previous = null, frame = 0, finished = false;
      const finish = value => {
        if (finished) return;
        finished = true; cancelAnimationFrame(frame); clearTimeout(timeout);
        document.removeEventListener('visibilitychange', changed); resolve(value);
      };
      const changed = () => { if (!eligible()) finish(false); };
      const step = () => {
        if (!eligible()) { finish(false); return; }
        const current = sample();
        if (previous && current && current.every((value, index) => Math.abs(value - previous[index]) <= 0.5)) { finish(true); return; }
        previous = current; frame = requestAnimationFrame(step);
      };
      const timeout = setTimeout(() => finish(false), 2500);
      document.addEventListener('visibilitychange', changed);
      frame = requestAnimationFrame(step);
    });
    """
    static let clientNavigationScript = """
    const expected = new URL(expectedURL);
    if (window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href || document.visibilityState === 'hidden' || !['shots','news','smart','projects'].includes(area)) return false;
    const nav = document.querySelector('nav[data-native-app-bottom-nav="v1"][data-native-app-gesture-ready="v1"][data-native-app-area-router="v1"]');
    if (!nav || document.documentElement.getAttribute('data-cg-native-community-appearance') !== 'app') return false;
    return !window.dispatchEvent(new CustomEvent('cinegenius:native-area-navigation',{cancelable:true,detail:area}));
    """
    static var retainedSmartReadinessScript:String {
        """
        const target = new URL(expectedURL);
        if (window.top !== window.self || location.origin !== target.origin || location.href !== target.href || document.visibilityState === 'hidden') return false;
        window.dispatchEvent(new Event('cinegenius:app-resume'));
        return await (async () => { \(shellReadinessScript) })();
        """
    }
    init(owner:CineGeniusViewController,window:UIWindow,webView:WKWebView,sourceURL:URL,generation:Int) {
        self.owner=owner;self.window=window;self.webView=webView;self.sourceURL=sourceURL
        policy=CineGeniusWorkHandoffPolicy(generation:generation)
        super.init()
    }
    func install() {
        guard owner != nil,let window else{cancel();return}
        let dark=CineGeniusDeviceAppearance.theme() == "cinema"
        let hex:UInt32=dark ? (CineGeniusDeviceAppearance.background()?.colors.base ?? 0x24232D):0xF1F1EF
        cover.backgroundColor=UIColor(red:CGFloat((hex>>16)&255)/255,green:CGFloat((hex>>8)&255)/255,blue:CGFloat(hex&255)/255,alpha:1)
        cover.isOpaque=true;cover.isUserInteractionEnabled=true;cover.accessibilityViewIsModal=true
        // UIKit can insert its presentation container after this view. Keep
        // only the decorative cover above that container until handoff ends.
        cover.layer.zPosition=10_000
        cover.translatesAutoresizingMaskIntoConstraints=false
        // This window overlay owns no controller view. A child hosting
        // controller here would have a parent whose view is in another branch,
        // which UIKit correctly rejects during window attachment.
        window.addSubview(cover)
        NSLayoutConstraint.activate([cover.topAnchor.constraint(equalTo:window.topAnchor),cover.bottomAnchor.constraint(equalTo:window.bottomAnchor),cover.leadingAnchor.constraint(equalTo:window.leadingAnchor),cover.trailingAnchor.constraint(equalTo:window.trailingAnchor)])
        window.layoutIfNeeded()
        let center=NotificationCenter.default
        observers.append(center.addObserver(forName:UIApplication.willResignActiveNotification,object:nil,queue:.main){[weak self]_ in self?.cancel()})
        observers.append(center.addObserver(forName:UIApplication.didEnterBackgroundNotification,object:nil,queue:.main){[weak self]_ in self?.cancel()})
        if let scene=window.windowScene {observers.append(center.addObserver(forName:UIScene.willDeactivateNotification,object:scene,queue:.main){[weak self]_ in self?.cancel()})}
        // A failed/stalled page must not leave a window-wide touch blocker.
        let deadline=DispatchWorkItem{[weak self] in self?.cancel()};self.deadline=deadline
        DispatchQueue.main.asyncAfter(deadline:.now()+3,execute:deadline)
    }
    private var validSurface:Bool {
        guard let owner,owner.workHandoff === self,let window,let webView,owner.webView === webView,
              cover.window === window,!window.isHidden,window.isKeyWindow,
              UIApplication.shared.applicationState == .active,window.windowScene?.activationState == .foregroundActive,
              let url=webView.url else{return false}
        return url == sourceURL || url == destination
    }
    func contextChanged(to generation:Int) {
        let expected=(navigation != nil || startingNavigation || clientNavigation) && destination != nil
        if !policy.contextChanged(to:generation,expectedNavigation:expected,validSurface:validSurface){cancel();return}
        if clientNavigation,webView?.url == destination {awaitWebShell()}
    }
    func load(_ destination:URL,area:CineGeniusCommunityArea? = nil) {
        guard let owner,let webView else{cancel();return}
        self.destination=destination
        guard policy.beginNavigation(currentGeneration:owner.workplaceAccessGeneration,validSurface:validSurface) else{cancel();return}
        if let area,[CineGeniusCommunityArea.shots,.news,.smart,.projects].contains(area) {
            let sourceGeneration=policy.generation
            clientNavigation=true
            clientNavigationTask=Task { @MainActor [weak self,weak owner,weak webView] in
                guard let self,let owner,let webView else{return}
                let accepted=(try? await webView.callAsyncJavaScript(Self.clientNavigationScript,arguments:["expectedURL":self.sourceURL.absoluteString,"area":area.rawValue],in:nil,contentWorld:.world(name:"CineGeniusWorkHandoff"))) as? Bool
                guard !Task.isCancelled,self.policy.phase == .loading,self.owner === owner,self.webView === webView,
                      self.validSurface,owner.workplaceAccessGeneration == self.policy.generation else{self.cancel();return}
                self.clientNavigationTask=nil
                if accepted == true {
                    if webView.url == destination {self.awaitWebShell()}
                    return
                }
                // Unsupported old Web code keeps the previous document path.
                // Never retry a claimed, blocked or already changed route.
                guard self.policy.generation == sourceGeneration,webView.url == self.sourceURL else{self.cancel();return}
                self.clientNavigation=false
                self.loadDocument(destination,in:webView)
            }
            return
        }
        loadDocument(destination,in:webView)
    }
    private func loadDocument(_ destination:URL,in webView:WKWebView) {
        startingNavigation=true
        let result=webView.load(URLRequest(url:destination))
        navigation=result;startingNavigation=false
        guard let result,earlyNavigation == nil || earlyNavigation === result else{cancel();return}
    }
    func navigationStarted(_ value:WKNavigation?,in view:WKWebView) {
        guard webView === view,policy.phase == .loading,let value else{cancel();return}
        if startingNavigation,navigation == nil {earlyNavigation=value;return}
        guard value === navigation,validSurface else{cancel();return}
    }
    func navigationCommitted(_ value:WKNavigation?,in view:WKWebView) {
        guard webView === view,value != nil,value === navigation,view.url == destination,validSurface else{cancel();return}
        awaitWebShell()
    }
    func navigationFinished(_ value:WKNavigation?,in view:WKWebView) {
        guard webView === view,value != nil,value === navigation,view.url == destination else{cancel();return}
        if policy.phase == .loading {awaitWebShell()}
    }
    func navigationFailed(_ value:WKNavigation?,in view:WKWebView) {
        guard webView === view else{return}
        if value == nil || value === navigation || navigation == nil {cancel()}
    }
    /// Wake the retained Smart once while Work remains covered and authorized.
    /// A failed readiness probe is capped; a changed source/window aborts return.
    @MainActor func prepareRetainedSmart() async -> Bool {
        guard !retainedWakeStarted,policy.phase == .preparing,validSurface,
              let owner,let webView,owner.workplaceAccessGeneration == policy.generation else{cancel();return false}
        retainedWakeStarted=true
        let ready=(try? await webView.callAsyncJavaScript(Self.retainedSmartReadinessScript,arguments:["expectedURL":sourceURL.absoluteString],in:nil,contentWorld:.world(name:"CineGeniusWorkHandoff"))) as? Bool
        guard !Task.isCancelled,policy.phase == .preparing,validSurface,
              self.webView === webView,webView.url == sourceURL,owner.workplaceAccessGeneration == policy.generation else{cancel();return false}
        retainedShellReady=ready == true
        return true
    }
    func finishRetainedReturn() {
        guard retainedWakeStarted,retainedShellReady else{cancel();return}
        reveal()
    }
    private func awaitWebShell() {
        guard shellReadinessTask == nil,policy.phase == .loading,validSurface,let webView,let destination,webView.url == destination else{return}
        let expectedNavigation=navigation
        shellReadinessTask=Task { @MainActor [weak self,weak webView] in
            guard let self,let webView else{return}
            let ready=(try? await webView.callAsyncJavaScript(Self.shellReadinessScript,arguments:["expectedURL":destination.absoluteString],in:nil,contentWorld:.world(name:"CineGeniusWorkHandoff"))) as? Bool
            guard !Task.isCancelled,self.policy.phase == .loading,self.navigation === expectedNavigation,
                  self.webView === webView,webView.url == destination,self.validSurface,
                  let owner=self.owner,owner.workplaceAccessGeneration == self.policy.generation else{self.cancel();return}
            self.shellReadinessTask=nil
            guard ready == true else{self.cancel();return}
            self.reveal()
        }
    }
    func reveal() {
        guard let owner,policy.beginReveal(currentGeneration:owner.workplaceAccessGeneration,validSurface:validSurface) else{cancel();return}
        window?.bringSubviewToFront(cover)
        // The isolated WebKit probe already observed two stable web frames.
        UIView.animate(withDuration:UIAccessibility.isReduceMotionEnabled ? 0:0.15,delay:0,options:[.beginFromCurrentState,.curveEaseOut],animations:{self.cover.alpha=0}){[weak self]_ in self?.cancel()}
    }
    func cancel() {
        policy.close();deadline?.cancel();deadline=nil;shellReadinessTask?.cancel();shellReadinessTask=nil
        clientNavigationTask?.cancel();clientNavigationTask=nil
        observers.forEach{NotificationCenter.default.removeObserver($0)};observers=[]
        cover.layer.removeAllAnimations()
        cover.removeFromSuperview()
        if owner?.workHandoff === self {owner?.workHandoff=nil}
        owner?.finishWorkCommunityPresentationIfVisible()
    }
}

/// Preserve the existing Capacitor/Clerk delegate and forward each event once.
final class CineGeniusWorkHandoffNavigationDelegate:NSObject,WKNavigationDelegate {
    private let original:WKNavigationDelegate
    private weak var owner:CineGeniusViewController?
    init(original:WKNavigationDelegate,owner:CineGeniusViewController){self.original=original;self.owner=owner}
    override func responds(to selector:Selector!)->Bool {super.responds(to:selector) || original.responds(to:selector)}
    override func forwardingTarget(for selector:Selector!)->Any? {original.responds(to:selector) ? original:super.forwardingTarget(for:selector)}
    func webView(_ webView:WKWebView,didStartProvisionalNavigation navigation:WKNavigation!){owner?.workHandoff?.navigationStarted(navigation,in:webView);original.webView?(webView,didStartProvisionalNavigation:navigation)}
    func webView(_ webView:WKWebView,didCommit navigation:WKNavigation!){owner?.workHandoff?.navigationCommitted(navigation,in:webView);original.webView?(webView,didCommit:navigation)}
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){owner?.workHandoff?.navigationFinished(navigation,in:webView);original.webView?(webView,didFinish:navigation)}
    func webView(_ webView:WKWebView,didFail navigation:WKNavigation!,withError error:Error){owner?.workHandoff?.navigationFailed(navigation,in:webView);original.webView?(webView,didFail:navigation,withError:error)}
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){owner?.workHandoff?.navigationFailed(navigation,in:webView);original.webView?(webView,didFailProvisionalNavigation:navigation,withError:error)}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){owner?.workHandoff?.cancel();original.webViewWebContentProcessDidTerminate?(webView)}
}

final class WorkplaceScriptHandler: NSObject, WKScriptMessageHandler {
    weak var owner: CineGeniusViewController?
    init(owner: CineGeniusViewController) { self.owner = owner }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "cinegeniusWorkHeader" {
            guard #available(iOS 16.0, *),let owner,message.webView === owner.webView,
                  let configured=owner.bridge?.config.serverURL,let policy=WorkplaceOriginPolicy(configured:configured),
                  policy.permits(mainFrame:message.frameInfo.isMainFrame,request:message.frameInfo.request.url,current:owner.webView?.url,securityScheme:message.frameInfo.securityOrigin.protocol,securityHost:message.frameInfo.securityOrigin.host,securityPort:message.frameInfo.securityOrigin.port),
                  let host=owner.presentedViewController as? WorkplaceHostingController,
                  host.communityHeaderGeneration == owner.workplaceAccessGeneration,
                  host.communityHeaderURL == owner.webView?.url,
                  let body=message.body as? [String:Any],Set(body.keys)==["snapshot"],let raw=body["snapshot"] as? String else{return}
            host.updateCommunityHeader(raw);return
        }
        guard let owner, message.name == "cinegeniusWorkplace", message.webView === owner.webView,
              let configured = owner.bridge?.config.serverURL, let policy = WorkplaceOriginPolicy(configured:configured),
              policy.permits(mainFrame:message.frameInfo.isMainFrame,request:message.frameInfo.request.url,current:owner.webView?.url,securityScheme:message.frameInfo.securityOrigin.protocol,securityHost:message.frameInfo.securityOrigin.host,securityPort:message.frameInfo.securityOrigin.port),
              let body = message.body as? [String:Any], Set(body.keys).isSubset(of:["action","locale"]),
              body["action"] as? String == "openWorkplace" else { return }
        let strings = ScannerStrings()
        let locale = (body["locale"] as? String).flatMap { strings.valid($0) }
        owner.openWorkplace(locale:locale)
    }
}

@available(iOS 16.0, *)
@MainActor private final class CineGeniusWorkplaceHostVisibility {
    weak var host:WorkplaceHostingController?
    var visible:Bool {host?.permitsPresentationRecovery == true}
}

/// Shared visible geometry for the one native header and its UIKit reservation.
/// Hit regions remain at least 44pt; the compact size changes presentation only.
enum CineGeniusWorkHeaderGeometry {
    static let maximumWidth:CGFloat=264
    static let height:CGFloat=48
    static let touchSize:CGFloat=44
    static let iconSize:CGFloat=20
    static let avatarSize:CGFloat=26
    static let horizontalPadding:CGFloat=6
    static let topSpacing:CGFloat=12
    static let bottomSpacing:CGFloat=12
    static let reservation=topSpacing+height+bottomSpacing
}

@available(iOS 16.0, *)
final class WorkplaceHostingController: UIHostingController<AnyView> {
    let model: ScannerModel
    let communityHeader:CineGeniusWorkHeaderPresentation
    let sharedGenieRelay:CineGeniusWorkGenieRelay?
    var onSharedGenieLayout:(()->Void)?
    var onSharedGenieSuspend:(()->Void)?
    fileprivate var communityHeaderGeneration:Int?
    fileprivate var communityHeaderURL:URL?
    private var workplaceAppearanceObserver:NSObjectProtocol?
    private var commonHeaderController:UIViewController?
    private var makeOwnProfile:(()->UIViewController)?
    private static let commonHeaderReservation=CineGeniusWorkHeaderGeometry.reservation
    private var commonBottomController:UIViewController?
    // 64pt floating dock, 8pt breathing room above and below. This is a
    // reservation, never a crop of the background or scrollable canvas.
    private static let commonBottomReservation:CGFloat = 80
    private var suspendWorkspace: (() -> Void)?
    private var resumeWorkspace: ((String) async -> Bool)?
    private var workspaceBecameVisible:(()->Void)?
    private var startupProofObserver:NSObjectProtocol?
    private var startupProofProvider:(()->CineGeniusStartupAuthorizationProof)?
    var onStartupProofMayBeReady:(()->Void)?
    func makeStartupPresentationProof()->CineGeniusStartupAuthorizationProof? {startupProofProvider?()}
    private var rebindTeamSession:(()->Bool)?
    private let communityNavigation:CineGeniusWorkNavigationRelay
    fileprivate let entryTransition=CineGeniusWorkEntryTransition()
    weak var communityNavigationWindow:UIWindow?
    var onCommunitySelection:((CineGeniusCommunityArea)->Void)? {
        get {communityNavigation.onSelect}
        set {communityNavigation.onSelect=newValue}
    }
    var onCommunityShortcut:((CineGeniusWorkShortcut)->Void)? {
        get {communityNavigation.onShortcut}
        set {communityNavigation.onShortcut=newValue}
    }
    var onCommunityHeaderAction:((CineGeniusWorkHeaderAction)->Void)? {
        get {communityNavigation.onHeaderAction}
        set {communityNavigation.onHeaderAction=newValue}
    }
    var onAppearanceChange: ((Bool) -> Void)?
    init(strings: ScannerStrings, account: WorkplaceAccount, designPreview: Bool = false, workplacePreview: Bool = false, sharedGenie:CineGeniusWorkGenieRelay?=nil, sourceWebView:WKWebView?=nil, configuredURL:URL?=nil, access: @escaping () async throws -> WorkplaceAccount) {
        let navigation=CineGeniusWorkNavigationRelay()
        communityNavigation=navigation
        sharedGenieRelay=sharedGenie
        let header=CineGeniusWorkHeaderPresentation()
        communityHeader=header
        let scanner = ScannerModel(strings:strings, account:account, designPreview:designPreview, access:access)
        model = scanner
        #if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW)))
        let prototype = workplacePreview && scanner.isDesignPreview
        let teamGate=WorkplaceTeamNavigationGate()
        navigation.beforeSelection={ [weak teamGate] action in if let teamGate{teamGate.leave(action)}else{action()} }
        let teamSession:WorkplaceTeamWebSession? = {
            guard !scanner.isDesignPreview,let sourceWebView,let configuredURL else{return nil}
            return WorkplaceTeamWebSession(source:sourceWebView,configured:configuredURL,sourceIsCurrent:{ [weak sourceWebView] opening in
                guard let sourceWebView,sourceWebView.url == opening,!sourceWebView.isLoading,let window=sourceWebView.window else{return false}
                return window.isKeyWindow && window.windowScene?.activationState == .foregroundActive
            })
        }()
        rebindTeamSession={ [weak teamSession] in teamSession?.rebindAfterVerifiedEntry() ?? true }
        let presentation = CineGeniusWorkplacePresentation(accountID:account.accountID)
        let visibility=CineGeniusWorkplaceHostVisibility()
        let context = WorkplaceWorkspaceContext(accountID:account.accountID,isDesignPreview:scanner.isDesignPreview,
            access:access,isCurrent:{ [weak scanner] in presentation.isActive && scanner?.accountReady == true },
            onSignIn:{ [weak scanner] in scanner?.onSignIn?() },verifiedAccount:account,
            renewPresentation:{ [weak scanner] in
                guard let scanner,!Task.isCancelled,UIApplication.shared.applicationState == .active else {throw CancellationError()}
                // This reader binds its result to the current WebKit document,
                // origin, navigation generation, account and scanner generation.
                guard await scanner.unlock() else {
                    try Task.checkCancellation()
                    guard UIApplication.shared.applicationState == .active else {throw CancellationError()}
                    throw WorkplaceAccessError(rawValue:scanner.notice ?? "") ?? .accountUnavailable
                }
                try Task.checkCancellation()
                let renewed=WorkplaceAccount(accountID:scanner.accountID,locations:scanner.locations,limited:scanner.locationsLimited)
                try renewed.validate()
                guard UIApplication.shared.applicationState == .active,scanner.accountReady,
                      presentation.resume(forVerifiedAccount:renewed.accountID) else {throw CancellationError()}
                // A current active presentation proof also ends a synthetic recovery cover.
                scanner.covered = false
                // Foreground proof also completes the existing local unlock
                // state; refreshing identity alone left a false account cover.
                // Retire only prior account notices, preserving edit/save errors.
                if let notice=scanner.notice,["signInRequired","accountChanged","accountUnavailable"].contains(notice) {scanner.notice=nil}
                return renewed
            },presentationVisible:{visibility.visible})
        let content = NativeWorkplaceView(model:scanner,strings:strings,startWithFloorPlans:scanner.isDesignPreview && !prototype,
            showWorkplacePrototype:prototype,showFullWorkspace:!scanner.isDesignPreview,
            onCommunitySelection:{navigation.select($0)},onCommunityHeaderAction:{navigation.selectHeaderAction($0)})
            .environment(\.workplaceWorkspaceContext,context)
            .environment(\.workplaceCommunitySurface,!scanner.isDesignPreview)
            .environment(\.workplaceCommunityHeader,header)
            .environment(\.workplaceSharedGenie,sharedGenie)
            .environment(\.workplaceTeamWebSession,teamSession)
            .environment(\.workplaceTeamNavigationGate,teamGate)
            .environment(\.workplaceCommunityShortcut,scanner.isDesignPreview ? nil:{navigation.selectShortcut($0)})
        super.init(rootView:AnyView(content))
        visibility.host=self
        makeOwnProfile={
            let profile=WorkplaceHeaderProfileDestination(accountID:account.accountID,strings:strings)
                .environment(\.workplaceWorkspaceContext,context)
                .environment(\.workplaceCommunitySurface,true)
            let controller=UIHostingController(rootView:profile)
            controller.modalPresentationStyle = .pageSheet
            return controller
        }
        startupProofProvider={ [weak context,weak scanner] in
            let generation=context?.authorization.generation()
            let current:()->Bool={ [weak context,weak scanner] in
                guard let context,let scanner,let generation else{return false}
                return context.authorization.generation() == generation && scanner.accountID == context.accountID
            }
            return CineGeniusStartupAuthorizationProof(isCurrent:current,isReady:{ [weak context,weak scanner] in
                guard let context,let scanner else{return false}
                return current() && context.presentationHasFreshProof && scanner.accountReady && !scanner.needsUnlock && !scanner.covered
            })
        }
        let startupAuthorization=context.authorization
        startupProofObserver=NotificationCenter.default.addObserver(forName:.workplaceWorkspaceAuthorizationChanged,object:nil,queue:.main) { [weak self] notification in
            guard let authorization=notification.object as? WorkplaceStorageAuthorization,authorization === startupAuthorization else{return}
            Task { @MainActor [weak self] in self?.onStartupProofMayBeReady?() }
        }
        workspaceBecameVisible={ [weak self,weak context] in
            context?.presentationDidBecomeVisible()
            self?.onStartupProofMayBeReady?()
        }
        if !scanner.isDesignPreview {
            let headerView = WorkplaceHostedCommunityHeader(strings:strings,accountID:account.accountID,
                onSelect:{navigation.selectHeaderAction($0)},presentation:header)
                .environment(\.workplaceWorkspaceContext,context)
                .environment(\.workplaceCommunitySurface,true)
            let headerHost=UIHostingController(rootView:AnyView(headerView))
            // These fixed control rectangles sit outside the content safe area.
            // Do not inject that same parent exclusion into their SwiftUI layout.
            if #available(iOS 16.4, *) {headerHost.safeAreaRegions=[]}
            commonHeaderController=headerHost
            let bottomView=WorkplaceHostedCommunityBottomNavigation(strings:strings,onSelect:{navigation.select($0)})
                .environment(\.workplaceCommunitySurface,true)
            let bottomHost=UIHostingController(rootView:AnyView(bottomView))
            if #available(iOS 16.4, *) {bottomHost.safeAreaRegions=[]}
            commonBottomController=bottomHost
            // Assign the reservation once; never add the current safe-area top
            // back into itself when the window or orientation changes.
            additionalSafeAreaInsets.top = Self.commonHeaderReservation
            additionalSafeAreaInsets.bottom = Self.commonBottomReservation
            if isViewLoaded { installCommonHeader();installCommonBottomNavigation() }
        }
        suspendWorkspace = { presentation.suspend(); context.suspend() }
        resumeWorkspace = { [weak scanner] accountID in
            guard let scanner, accountID == scanner.accountID, !Task.isCancelled else { return false }
            do {
                _ = try await context.revalidateForPresentation()
                try Task.checkCancellation()
                return true
            } catch { return false }
        }
        #else
        let prototype = false
        super.init(rootView:AnyView(NativeWorkplaceView(model:scanner,strings:strings,startWithFloorPlans:scanner.isDesignPreview,showWorkplacePrototype:false)))
        #endif
        navigation.permitsSelection = { [weak self] in self?.permitsCommunitySelection == true }
        workplaceAppearanceObserver = NotificationCenter.default.addObserver(forName:UserDefaults.didChangeNotification,object:nil,queue:.main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                let style:UIUserInterfaceStyle = UserDefaults.standard.bool(forKey:"CineGeniusWorkplace.dark") ? .dark : .light
                if self.overrideUserInterfaceStyle != style {
                    self.overrideUserInterfaceStyle = style
                    self.onAppearanceChange?(style == .dark)
                }
                self.setNeedsStatusBarAppearanceUpdate()
            }
        }
        overrideUserInterfaceStyle = UserDefaults.standard.bool(forKey:"CineGeniusWorkplace.dark") ? .dark : .light
        // Keep Community's WKWebView attached to its existing window. Removing
        // and reattaching it changes its viewport/safe-area geometry on return.
        modalPresentationStyle = .overFullScreen
        modalPresentationCapturesStatusBarAppearance = true
        modalTransitionStyle = .crossDissolve
        transitioningDelegate=entryTransition
        isModalInPresentation = true
        model.onClose = { [weak self] in
            let presenter=self?.presentingViewController
            self?.suspendWorkspace?()
            presenter?.dismiss(animated:true) { [weak presenter] in (presenter as? CineGeniusViewController)?.finishWorkCommunityPresentationIfVisible() }
        }
        if model.isDesignPreview && !prototype {
            Task { @MainActor [weak self] in
                guard let self else { return }
                await model.loadLibrary()
                guard model.notice == nil else { return }
                let previous = UserDefaults.standard.string(forKey:ScannerModel.previewLastPlanKey)
                if let record = model.plans.first(where:{$0.id.uuidString == previous}) ?? model.plans.first { model.viewSaved(record) }
                else { model.example() }
                model.editorPresented = true
            }
        }
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        installCommonHeader()
        installCommonBottomNavigation()
    }
    override func viewDidAppear(_ animated:Bool) {
        super.viewDidAppear(animated)
        workspaceBecameVisible?()
    }
    override func viewDidLayoutSubviews() {super.viewDidLayoutSubviews();onSharedGenieLayout?()}
    override func present(_ viewControllerToPresent:UIViewController,animated flag:Bool,completion:(()->Void)?=nil) {
        super.present(viewControllerToPresent,animated:flag){[weak self] in self?.onSharedGenieLayout?();completion?()}
        onSharedGenieLayout?()
    }
    override func dismiss(animated flag:Bool,completion:(()->Void)?=nil) {
        super.dismiss(animated:flag){[weak self] in self?.onSharedGenieLayout?();completion?()}
    }
    private func installCommonHeader() {
        guard let child = commonHeaderController, child.parent == nil else { return }
        addChild(child)
        child.view.backgroundColor = .clear
        child.view.translatesAutoresizingMaskIntoConstraints = false
        child.view.accessibilityIdentifier = "wp.community.header.container"
        view.addSubview(child.view)
        let preferredHeaderWidth=child.view.widthAnchor.constraint(equalToConstant:CineGeniusWorkHeaderGeometry.maximumWidth)
        preferredHeaderWidth.priority = .defaultHigh
        NSLayoutConstraint.activate([
            child.view.topAnchor.constraint(equalTo:view.safeAreaLayoutGuide.topAnchor,constant:CineGeniusWorkHeaderGeometry.topSpacing-Self.commonHeaderReservation),
            child.view.centerXAnchor.constraint(equalTo:view.centerXAnchor),
            child.view.widthAnchor.constraint(lessThanOrEqualToConstant:CineGeniusWorkHeaderGeometry.maximumWidth),
            child.view.leadingAnchor.constraint(greaterThanOrEqualTo:view.leadingAnchor,constant:14),
            child.view.trailingAnchor.constraint(lessThanOrEqualTo:view.trailingAnchor,constant:-14),
            child.view.leadingAnchor.constraint(greaterThanOrEqualTo:view.safeAreaLayoutGuide.leadingAnchor),
            child.view.trailingAnchor.constraint(lessThanOrEqualTo:view.safeAreaLayoutGuide.trailingAnchor),
            preferredHeaderWidth,
            child.view.heightAnchor.constraint(equalToConstant:CineGeniusWorkHeaderGeometry.height)
        ])
        child.didMove(toParent:self)
    }
    private func installCommonBottomNavigation() {
        guard let child=commonBottomController,child.parent == nil else{return}
        addChild(child)
        child.view.backgroundColor = .clear
        child.view.translatesAutoresizingMaskIntoConstraints=false
        child.view.accessibilityIdentifier="wp.community.navigation.container"
        view.addSubview(child.view)
        NSLayoutConstraint.activate([
            child.view.bottomAnchor.constraint(equalTo:view.safeAreaLayoutGuide.bottomAnchor,constant:Self.commonBottomReservation-8),
            child.view.leadingAnchor.constraint(equalTo:view.leadingAnchor,constant:14),
            child.view.trailingAnchor.constraint(equalTo:view.trailingAnchor,constant:-14),
            child.view.heightAnchor.constraint(equalToConstant:64)
        ])
        child.didMove(toParent:self)
    }
    required init?(coder: NSCoder) { return nil }
    fileprivate var permitsPresentationRecovery:Bool {
        guard UIApplication.shared.applicationState == .active,!isBeingDismissed,
              let view=viewIfLoaded,!view.isHidden,let window=view.window,
              !window.isHidden,window.isKeyWindow,window === communityNavigationWindow,
              window.windowScene?.activationState == .foregroundActive,
              presentingViewController?.presentedViewController === self else{return false}
        return true
    }
    private var permitsCommunitySelection:Bool {
        guard let window=viewIfLoaded?.window else{return false}
        return CineGeniusWorkNavigation.HostState(
            applicationActive:UIApplication.shared.applicationState == .active,
            windowSceneActive:window.windowScene?.activationState == .foregroundActive,
            attachedToWindow:!window.isHidden && window === communityNavigationWindow,
            keyWindow:window.isKeyWindow,
            presentedHost:presentingViewController?.presentedViewController === self,
            transitioning:isBeingPresented || isBeingDismissed,
            coveredByPresentation:presentedViewController != nil).permitsSelection
    }
    fileprivate func updateCommunityHeader(_ raw:String) {
        guard permitsCommunitySelection,model.accountReady else{return}
        communityHeader.update(raw)
    }
    /// Open the existing own-profile card without revealing a retained tab.
    func presentOwnProfile() {
        guard permitsCommunitySelection,model.accountReady,
              let profile=makeOwnProfile?() else{return}
        present(profile,animated:true)
    }
    /// Keep the host, editor state and already-started atomic work alive.
    /// Revoked storage generations cannot be revived by an old pending task.
    func suspendForCommunityReturn() {onStartupProofMayBeReady=nil;sharedGenieRelay?.suspend();onSharedGenieSuspend?(); communityHeaderGeneration=nil;communityHeaderURL=nil;communityHeader.clear();suspendWorkspace?() }
    func resumeAfterVerifiedEntry(accountID:String) async -> Bool {
        guard accountID == model.accountID else { return false }
        guard let resumeWorkspace else { return true }
        guard await resumeWorkspace(accountID) else{return false}
        return rebindTeamSession?() ?? true
    }
    func invalidateWorkspaceAccess() {onStartupProofMayBeReady=nil;sharedGenieRelay?.suspend();onSharedGenieLayout?(); communityHeaderGeneration=nil;communityHeaderURL=nil;communityHeader.clear();suspendWorkspace?(); model.lockForBackground() }
    deinit { suspendWorkspace?(); if let workplaceAppearanceObserver { NotificationCenter.default.removeObserver(workplaceAppearanceObserver) };if let startupProofObserver {NotificationCenter.default.removeObserver(startupProofObserver)} }
    override var preferredStatusBarStyle: UIStatusBarStyle { UserDefaults.standard.bool(forKey:"CineGeniusWorkplace.dark") ? .lightContent : .darkContent }
}

extension CineGeniusViewController {
    // A volatile UUID distinguishes consecutive native presentations in the
    // same document. A delayed old clear cannot uncover a new Work visit.
    static let workPresentedScript = """
    const expected = new URL(expectedURL);
    if (window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href || !/^[0-9a-f-]{36}$/i.test(coverToken)) return false;
    document.documentElement.setAttribute('data-native-workspace-covered',coverToken);
    window.dispatchEvent(new Event('cinegenius:native-workspace-presented'));
    return true;
    """
    static let workDismissedScript = """
    const expected = new URL(expectedURL);
    if (window.top !== window.self || location.origin !== expected.origin || location.href !== expected.href) return false;
    const current = document.documentElement.getAttribute('data-native-workspace-covered');
    if (current === null) return true;
    if (current !== coverToken) return false;
    document.documentElement.removeAttribute('data-native-workspace-covered');
    window.dispatchEvent(new Event('cinegenius:native-workspace-dismissed'));
    return true;
    """
    func finishWorkCommunityPresentationIfVisible() {
        guard ownsSceneChrome,!requestsWorkplace,!isOpeningWorkplace,presentedViewController == nil,
              UIApplication.shared.applicationState == .active,let window=viewIfLoaded?.window,
              window.isKeyWindow,window.windowScene?.activationState == .foregroundActive,
              let source=webView,let currentURL=source.url,let token=workplaceWebCoverToken,
              let configured=bridge?.config.serverURL,let origin=WorkplaceOriginPolicy(configured:configured),
              origin.permits(mainFrame:true,request:currentURL,current:currentURL,securityScheme:currentURL.scheme ?? "",securityHost:currentURL.host ?? "",securityPort:currentURL.port ?? 0) else{return}
        Task { @MainActor [weak self,weak source] in
            guard let self,let source,self.webView === source,self.presentedViewController == nil,
                  self.workplaceWebCoverToken == token,source.url == currentURL,
                  UIApplication.shared.applicationState == .active,self.viewIfLoaded?.window === window,
                  window.isKeyWindow,window.windowScene?.activationState == .foregroundActive else{return}
            let cleared=(try? await source.callAsyncJavaScript(Self.workDismissedScript,arguments:["expectedURL":currentURL.absoluteString,"coverToken":token],in:nil,contentWorld:.world(name:"CineGeniusWorkHandoff"))) as? Bool
            if cleared == true,self.workplaceWebCoverToken == token {self.workplaceWebCoverToken=nil}
        }
    }
    func installWorkplaceMenu() {
        guard let webView, workplaceContentController !== webView.configuration.userContentController,
              let url = Bundle.main.resourceURL?.appendingPathComponent("public/workplace-menu.js"), let script = try? String(contentsOf:url,encoding:.utf8) else { return }
        let handler = WorkplaceScriptHandler(owner:self)
        webView.configuration.userContentController.add(handler,name:"cinegeniusWorkplace")
        webView.configuration.userContentController.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentEnd,forMainFrameOnly:true))
        if let configured=bridge?.config.serverURL,let host=configured.host {
            let origin="\(configured.scheme ?? "https")://\(host)"+(configured.port.map{":\($0)"} ?? "")
            if let source=CineGeniusWorkHeaderPresentation.watchScript(origin:origin) {
                let world=WKContentWorld.world(name:"CineGeniusWorkHeader")
                webView.configuration.userContentController.add(handler,contentWorld:world,name:"cinegeniusWorkHeader")
                webView.configuration.userContentController.addUserScript(WKUserScript(source:source,injectionTime:.atDocumentEnd,forMainFrameOnly:true,in:world))
            }
        }
        workplaceContentController = webView.configuration.userContentController
    }
    func openWorkplace(locale: String? = nil) {
        guard !isOpeningWorkplace, presentedViewController == nil, viewIfLoaded?.window != nil,
              UIApplication.shared.applicationState == .active, let openingURL = webView?.url,
              !openingURL.path.hasPrefix("/sign-in"), !openingURL.path.hasPrefix("/sign-up"),
              !openingURL.path.hasPrefix("/profile-setup"), openingURL.path != "/offline.html" else { return }
        let generation = workplaceAccessGeneration
        nativeVoice?.cancelAll()
        isOpeningWorkplace = true
        let strings = ScannerStrings(preference:locale)
        let progress = UIActivityIndicatorView(style:.medium)
        progress.color = communityAppearanceTheme == "pure" ? UIColor(red:50/255,green:110/255,blue:45/255,alpha:1):UIColor(Color.lime)
        progress.translatesAutoresizingMaskIntoConstraints = false
        progress.accessibilityLabel = strings.text("accountLoading")
        view.addSubview(progress)
        NSLayoutConstraint.activate([progress.centerXAnchor.constraint(equalTo:view.centerXAnchor), progress.centerYAnchor.constraint(equalTo:view.centerYAnchor), progress.widthAnchor.constraint(equalToConstant:44), progress.heightAnchor.constraint(equalToConstant:44)])
        progress.startAnimating()
        Task { @MainActor in
            defer { isOpeningWorkplace = false; progress.removeFromSuperview(); resumeStartupAfterWorkplaceAttempt(); finishWorkCommunityPresentationIfVisible() }
            do {
                let account = try await fetchWorkplaceAccount()
                guard startupAllowsWorkplaceAccount(account.accountID) else { failStartupWorkplacePresentation(); return }
                guard workplaceAccessGeneration == generation, webView?.url == openingURL,
                      UIApplication.shared.applicationState == .active else { return }
                if locale == nil, let webView {
                    let preference = try? await webView.callAsyncJavaScript("if (!window.cookieStore) return null; const item = await window.cookieStore.get('cg_locale'); return item ? item.value : null;",arguments:[:],in:nil,contentWorld:.world(name:"CineGeniusPrivateAccount"))
                    if let preference = preference as? String, strings.valid(preference) != nil { strings.select(preference:preference) }
                }
                guard workplaceAccessGeneration == generation, webView?.url == openingURL,
                      UIApplication.shared.applicationState == .active,
                      presentedViewController == nil, viewIfLoaded?.window != nil else { return }
                if #available(iOS 16.0, *) {
                    // Enter Work with the saved device preference, never a
                    // temporary authentication/status-bar fallback from WebKit.
                    recordOpenedWorkplace(forVerifiedAccount: account.accountID)
                    if let suspended = suspendedWorkplaces[account.accountID] as? WorkplaceHostingController {
                        guard await suspended.resumeAfterVerifiedEntry(accountID:account.accountID),
                              workplaceAccessGeneration == generation, webView?.url == openingURL,
                              UIApplication.shared.applicationState == .active,
                              presentedViewController == nil, viewIfLoaded?.window != nil else {
                            suspended.suspendForCommunityReturn()
                            return
                        }
                        suspendedWorkplaces.removeValue(forKey:account.accountID)
                        await presentPreparedWorkplace(suspended,openingURL:openingURL,generation:generation)
                        return
                    }
                    let host = WorkplaceHostingController(strings:strings,account:account,sharedGenie:makeSharedGenieWorkRelay(accountID:account.accountID),sourceWebView:webView,configuredURL:bridge?.config.serverURL) { [weak self] in
                        guard let self else { throw WorkplaceAccessError.accountUnavailable }
                        return try await self.fetchWorkplaceAccount()
                    }
                    host.communityNavigationWindow=viewIfLoaded?.window
                    host.onAppearanceChange = { [weak self] dark in self?.syncWorkplaceAppearance(dark:dark) }
                    host.onCommunitySelection = { [weak self,weak host] area in
                        guard let self,let host else{return}
                        self.returnToCommunity(from:host,selecting:area)
                    }
                    host.onCommunityShortcut = { [weak self,weak host] shortcut in
                        guard let self,let host else{return}
                        self.returnToCommunity(from:host,shortcut:shortcut)
                    }
                    host.onCommunityHeaderAction = { [weak self,weak host] action in
                        guard let self,let host else{return}
                        if action == .profile {host.presentOwnProfile();return}
                        self.returnToCommunity(from:host,headerAction:action)
                    }
                    host.model.onSignIn = { [weak self, weak host] in
                        guard let self, let host else { return }
                        host.suspendForCommunityReturn()
                        self.suspendedWorkplaces[host.model.accountID] = host
                        // Do not let viewDidAppear reopen against the old page
                        // between dismiss completion and the real sign-in load.
                        self.requestsWorkplace = false
                        self.dismiss(animated:true) { [weak self] in
                            self?.requestsWorkplace = true
                            self?.showSignIn()
                        }
                    }
                    host.model.onSuspend = { [weak self, weak host] in
                        guard let self, let host else { return }
                        self.returnToCommunity(from:host)
                    }
                    guard await host.resumeAfterVerifiedEntry(accountID:account.accountID),
                          workplaceAccessGeneration == generation,webView?.url == openingURL,
                          UIApplication.shared.applicationState == .active,
                          presentedViewController == nil,viewIfLoaded?.window != nil else {
                        host.suspendForCommunityReturn();return
                    }
                    await presentPreparedWorkplace(host,openingURL:openingURL,generation:generation)
                } else {
                    let alert = UIAlertController(title:strings.text("workplaceTitle"),message:strings.text("iosRequired"),preferredStyle:.alert)
                    alert.addAction(UIAlertAction(title:strings.text("done"),style:.cancel)); present(alert,animated:true)
                }
            } catch {
                guard workplaceAccessGeneration == generation, webView?.url == openingURL,
                      UIApplication.shared.applicationState == .active else { return }
                if error as? WorkplaceAccessError == .signInRequired {
                    if redirectStartupWorkplaceToSignIn() { showSignIn(); return }
                    requestsWorkplace = true; showSignIn(); return
                }
                if failStartupWorkplacePresentation() { return }
                let alert = UIAlertController(title:strings.text("workplaceTitle"),message:strings.text((error as? WorkplaceAccessError)?.rawValue ?? "accountUnavailable"),preferredStyle:.alert)
                alert.addAction(UIAlertAction(title:strings.text("retry"),style:.default) { [weak self] _ in self?.openWorkplace(locale:locale) })
                alert.addAction(UIAlertAction(title:strings.text("cancel"),style:.cancel))
                if presentedViewController == nil { present(alert,animated:true) }
            }
        }
    }
    func lockWorkplace() {
        if #available(iOS 16.0, *), let host = presentedViewController as? WorkplaceHostingController { host.invalidateWorkspaceAccess() }
    }
    private func beginWorkHandoff(in window:UIWindow?)->CineGeniusWorkHandoff? {
        workHandoff?.cancel()
        guard let window,!window.isHidden,window.isKeyWindow,
              window.windowScene?.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,
              viewIfLoaded?.window === window || presentedViewController?.viewIfLoaded?.window === window,
              let webView,let sourceURL=webView.url,let configured=bridge?.config.serverURL,
              let origin=WorkplaceOriginPolicy(configured:configured),
              origin.permits(mainFrame:true,request:sourceURL,current:sourceURL,securityScheme:sourceURL.scheme ?? "",securityHost:sourceURL.host ?? "",securityPort:sourceURL.port ?? 0) else{return nil}
        let handoff=CineGeniusWorkHandoff(owner:self,window:window,webView:webView,sourceURL:sourceURL,generation:workplaceAccessGeneration)
        workHandoff=handoff;handoff.install();return handoff
    }
    @available(iOS 16.0, *)
    private func presentPreparedWorkplace(_ host:WorkplaceHostingController,openingURL:URL,generation:Int) async {
        guard let window=viewIfLoaded?.window else{host.suspendForCommunityReturn();return}
        host.communityNavigationWindow=window
        if let webView {
            let raw=try? await webView.callAsyncJavaScript(CineGeniusWorkHeaderPresentation.entryReadScript,arguments:["expectedURL":openingURL.absoluteString],in:nil,contentWorld:.world(name:"CineGeniusWorkHeader"))
            guard workplaceAccessGeneration == generation,self.webView === webView,webView.url == openingURL,
                  UIApplication.shared.applicationState == .active,presentedViewController == nil,
                  viewIfLoaded?.window === window,window.isKeyWindow,
                  window.windowScene?.activationState == .foregroundActive else{host.suspendForCommunityReturn();return}
            host.communityHeader.updateEntry(raw as? String)
        }
        // Prepare only the freshly verified host while Community remains
        // visible. UIKit supplies the real presentation container for its fade.
        host.loadViewIfNeeded();host.view.frame=window.bounds;host.view.setNeedsLayout();host.view.layoutIfNeeded()
        guard workplaceAccessGeneration == generation,webView?.url == openingURL,
              UIApplication.shared.applicationState == .active,presentedViewController == nil,
              viewIfLoaded?.window === window,!window.isHidden,window.isKeyWindow,
              window.windowScene?.activationState == .foregroundActive,host.model.accountReady,
              startupAllowsWorkplaceAccount(host.model.accountID),
              let configured=bridge?.config.serverURL,let origin=WorkplaceOriginPolicy(configured:configured),
              origin.permits(mainFrame:true,request:openingURL,current:webView?.url,securityScheme:openingURL.scheme ?? "",securityHost:openingURL.host ?? "",securityPort:openingURL.port ?? 0) else{
            host.suspendForCommunityReturn();return
        }
        prepareSharedGenieWorkplace(host,relay:host.sharedGenieRelay,generation:generation,url:openingURL,permits:{[weak host] in
            guard let host else{return false}
            return host.model.accountReady && !host.model.covered && !host.model.needsUnlock
        })
        host.onSharedGenieLayout = {[weak self] in self?.refreshSharedGenie()}
        host.onSharedGenieSuspend = {[weak self,weak host] in if let host{self?.returnSharedGenieFromWorkplace(host)}}
        host.entryTransition.onContainerReady = {[weak self] in self?.sharedGenieTransitionContainer($0)}
        host.entryTransition.onCancelled = {[weak self,weak host] in if let host{self?.returnSharedGenieFromWorkplace(host)}}
        let restoringStartup = isRestoringWorkplaceAtStartup
        let startupProof=restoringStartup ? host.makeStartupPresentationProof():nil
        var startupHandoffID:UUID?
        if restoringStartup {
            guard let source=webView,let startupProof else{host.suspendForCommunityReturn();return}
            startupHandoffID=registerStartupWorkplaceHandoff(host:host,source:source,window:window,url:openingURL,
                generation:generation,accountID:host.model.accountID,authorization:startupProof,
                hostIsCurrent:{[weak host,weak window] in guard let host,let window else{return false};return host.communityNavigationWindow === window && !host.isBeingDismissed},
                revoke:{[weak host] in host?.invalidateWorkspaceAccess();host?.model.onSuspend?()},
                ready:{[weak host] in host?.onStartupProofMayBeReady?()})
            guard startupHandoffID != nil else{host.suspendForCommunityReturn();return}
        }
        workHandoff?.cancel()
        // The presenting web view stays attached under Work. End only its
        // editing session so its keyboard cannot carry into the native section.
        webView?.endEditing(true)
        host.communityHeaderGeneration=generation
        host.communityHeaderURL=openingURL
        host.entryTransition.permitsPresentation = { [weak self,weak host,weak window] in
            guard let self,let host,let window,self.workplaceAccessGeneration == generation,
                  self.webView?.url == openingURL,host.model.accountReady,
                  self.startupAllowsWorkplaceAccount(host.model.accountID),
                  UIApplication.shared.applicationState == .active,!window.isHidden,window.isKeyWindow,
                  window.windowScene?.activationState == .foregroundActive,host.communityNavigationWindow === window,
                  self.viewIfLoaded?.window === window || host.viewIfLoaded?.window === window,
                  self.presentedViewController == nil || self.presentedViewController === host,
                  host.presentedViewController == nil else{return false}
            return true
        }
        host.entryTransition.onInterruption = { [weak host] in host?.suspendForCommunityReturn() }
        // A restored cold start goes directly from its quiet launch surface
        // to the fully prepared Work view. Explicit later entries keep the fade.
        let animateEntry = !restoringStartup
        guard let presentingWebView=webView else{host.suspendForCommunityReturn();return}
        var transitionCompleted=false
        var finalized=false
        // Only this already verified startup presentation can retry completion.
        // The closure never obtains/replaces an account or starts a GET.
        let finalizePresentation:()->Void = { [weak self,weak host,weak window,weak presentingWebView] in
            guard transitionCompleted,!finalized else{return}
            guard let self else{return}
            guard let host,self.presentedViewController === host else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionHostRejected)}
                #endif
                finalized=true;host?.onStartupProofMayBeReady=nil;host?.suspendForCommunityReturn();return
            }
            guard let presentingWebView,self.webView === presentingWebView else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionSourceRejected)}
                #endif
                finalized=true;host.onStartupProofMayBeReady=nil;host.suspendForCommunityReturn();return
            }
            guard self.workplaceAccessGeneration == generation,self.webView?.url == openingURL else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionNavigationRejected)}
                #endif
                finalized=true;host.onStartupProofMayBeReady=nil;host.suspendForCommunityReturn();return
            }
            guard UIApplication.shared.applicationState == .active else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionSceneRejected)}
                #endif
                finalized=true;host.onStartupProofMayBeReady=nil;host.suspendForCommunityReturn();return
            }
            guard self.startupAllowsWorkplaceAccount(host.model.accountID) else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionContextRejected)}
                #endif
                finalized=true;host.onStartupProofMayBeReady=nil;host.suspendForCommunityReturn();return
            }
            guard let window,host.viewIfLoaded?.window === window,self.viewIfLoaded?.window === window,host.communityNavigationWindow === window,!window.isHidden,window.isKeyWindow,window.windowScene?.activationState == .foregroundActive else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionWindowRejected)}
                #endif
                finalized=true;host.onStartupProofMayBeReady=nil;host.suspendForCommunityReturn();return
            }
            if restoringStartup {
                // A managed current proof may be checking at UIKit completion.
                // Do not revoke that proof merely because it is still pending.
                guard host.model.accountReady else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionAccountNotReady)}
                #endif
                    return
                }
                guard startupProof?.isReady() ?? true else{
                #if DEBUG && !CINEGENIUS_WORKSPACE
                if restoringStartup {self.traceWorkplaceAccount(.startupCompletionProofNotReady)}
                #endif
                    return
                }
            } else {
                guard host.model.accountReady else{host.suspendForCommunityReturn();return}
            }
            if restoringStartup {
                guard let startupHandoffID,self.completeStartupWorkplacePresentation(handoffID:startupHandoffID) else{return}
            }
            finalized=true
            host.onStartupProofMayBeReady=nil
            host.view.layoutIfNeeded()
            self.completeSharedGenieWorkplace(host)
            // Reset only the hidden Community indicator after UIKit completed
            // its real fade. This event contains no account or navigation data.
            let completedWebView=self.webView
            Task { @MainActor [weak self,weak host,weak completedWebView] in
                guard let self,let host,let completedWebView,self.webView === completedWebView,
                      self.presentedViewController === host,self.workplaceAccessGeneration == generation,
                      completedWebView.url == openingURL,host.model.accountReady,
                      UIApplication.shared.applicationState == .active,host.viewIfLoaded?.window === window,
                      window.isKeyWindow,window.windowScene?.activationState == .foregroundActive else{return}
                let token=UUID().uuidString;self.workplaceWebCoverToken=token
                _ = try? await completedWebView.callAsyncJavaScript(Self.workPresentedScript,arguments:["expectedURL":openingURL.absoluteString,"coverToken":token],in:nil,contentWorld:.world(name:"CineGeniusWorkHandoff"))
            }
        }
        var finalProbePending=false
        var finalProbeRequested=false
        let requestFinalization:()->Void={ [weak self,weak host] in
            guard transitionCompleted,!finalized else{return}
            if !restoringStartup {finalizePresentation();return}
            guard let self,let startupHandoffID,startupProof?.isReady() == true else{return}
            if finalProbePending {finalProbeRequested=true;return}
            finalProbePending=true
            Task { @MainActor [weak self,weak host] in
                defer {
                    finalProbePending=false
                    if finalProbeRequested {
                        finalProbeRequested=false
                        if let self,self.isCurrentStartupWorkplaceHandoff(startupHandoffID) {host?.onStartupProofMayBeReady?()}
                    }
                }
                guard let self,await self.validateStartupWorkplaceHandoff(startupHandoffID) else{return}
                finalizePresentation()
            }
        }
        if restoringStartup {host.onStartupProofMayBeReady=requestFinalization}
        host.view.isHidden=false
        present(host,animated:animateEntry) { [weak self] in
            #if DEBUG && !CINEGENIUS_WORKSPACE
            if restoringStartup {self?.traceWorkplaceAccount(.startupCompletionObserved)}
            #endif
            transitionCompleted=true
            requestFinalization()
        }
    }
    @available(iOS 16.0, *)
    private func returnToCommunity(from host:WorkplaceHostingController,selecting area:CineGeniusCommunityArea? = nil,shortcut:CineGeniusWorkShortcut? = nil,headerAction:CineGeniusWorkHeaderAction? = nil) {
        guard presentedViewController === host,
              area == nil || shortcut == nil,
              headerAction == nil || (area == nil && shortcut == nil),
              area.map(CineGeniusWorkNavigation.canLeaveWork(for:)) ?? true else { return }
        let returningWebView = webView
        let returningURL = returningWebView?.url
        let returningWindow = host.communityNavigationWindow
        let returningGeneration = workplaceAccessGeneration
        let returningPresentation=host.communityHeader
        let configured = bridge?.config.serverURL
        // This is only a presentation fast path. Recompute and authorize the
        // fixed destination after dismissal using all the original checks.
        let existingDestination:URL? = configured.flatMap { CineGeniusCommunitySession(configuredURL:$0) }.flatMap { session in
            if headerAction != nil {return returningURL}
            if let shortcut {return session.communityShortcutURL(for:shortcut)}
            if let area {return session.communitySelectionURL(for:area,from:returningURL)}
            return session.communityReturnURL(from:returningURL)
        }
        let reuse=CineGeniusWorkHandoffPolicy.reusesLoadedCommunity(sourceURL:returningURL,destinationURL:existingDestination,isLoading:returningWebView?.isLoading ?? true)
        let retainedSmart=reuse && CineGeniusWorkHandoffPolicy.needsRetainedSmartReadiness(returningURL)
        if reuse && !retainedSmart {workHandoff?.cancel()}
        let handoff=reuse && !retainedSmart ? nil:beginWorkHandoff(in:returningWindow)
        Task { @MainActor [weak self,weak host,weak returningWebView,weak returningWindow,weak handoff] in
        guard let self,let host,let returningWebView,let returningWindow,
              self.presentedViewController === host,self.webView === returningWebView,
              self.workplaceAccessGeneration == returningGeneration,returningWebView.url == returningURL,
              !returningWebView.isLoading,UIApplication.shared.applicationState == .active,
              host.viewIfLoaded?.window === returningWindow,returningWindow.isKeyWindow,
              returningWindow.windowScene?.activationState == .foregroundActive else{handoff?.cancel();return}
        if retainedSmart {
            guard let handoff,await handoff.prepareRetainedSmart() else{return}
        }
        guard self.presentedViewController === host,self.webView === returningWebView,
              self.workplaceAccessGeneration == returningGeneration,returningWebView.url == returningURL,
              !returningWebView.isLoading,UIApplication.shared.applicationState == .active,
              host.viewIfLoaded?.window === returningWindow,returningWindow.isKeyWindow,
              returningWindow.windowScene?.activationState == .foregroundActive else{handoff?.cancel();return}
        requestsWorkplace = false
        suspendedWorkplaces[host.model.accountID] = host
        // Never expose a protection/lock repaint while revoking the Work lease.
        // The already rendered Community is revealed in this same dismissal.
        host.viewIfLoaded?.isHidden=true
        host.suspendForCommunityReturn()
        // Navigate only once Work is no longer presented. Otherwise the URL
        // observer locks its scanner model and cancels unrelated analysis state.
        dismiss(animated:false) { [weak self, weak returningWebView,weak handoff] in
            Task { @MainActor [weak self,weak returningWebView,weak handoff] in
            guard let self, let returningWebView, self.webView === returningWebView,
                  self.workplaceAccessGeneration == returningGeneration,
                  returningWebView.url == returningURL, !returningWebView.isLoading,
                  UIApplication.shared.applicationState == .active,self.presentedViewController == nil,
                  self.viewIfLoaded?.window === returningWindow,
                  returningWindow.isKeyWindow,returningWindow.windowScene?.activationState == .foregroundActive,
                  let configured, let session = CineGeniusCommunitySession(configuredURL:configured) else { handoff?.cancel();return }
            if let position=returningPresentation.geniePosition,let returningURL {
                // The native launcher has disappeared and settled its visible
                // point. Return only its bounded, volatile appearance fraction.
                _ = try? await returningWebView.callAsyncJavaScript(CineGeniusWorkHeaderPresentation.returnGenieScript,arguments:["expectedURL":returningURL.absoluteString,"x":position.x,"y":position.y],in:nil,contentWorld:.world(name:"CineGeniusWorkHeader"))
                guard self.webView === returningWebView,self.workplaceAccessGeneration == returningGeneration,
                      returningWebView.url == returningURL,!returningWebView.isLoading,
                      UIApplication.shared.applicationState == .active,self.presentedViewController == nil,
                      self.viewIfLoaded?.window === returningWindow,returningWindow.isKeyWindow,
                      returningWindow.windowScene?.activationState == .foregroundActive else{handoff?.cancel();return}
            }
            self.refreshSharedGenie()
            let destination:URL
            if headerAction != nil,let returningURL {destination=returningURL}
            else if let shortcut {destination=session.communityShortcutURL(for:shortcut)}
            else if let area {
                guard let selected=session.communitySelectionURL(for:area,from:returningURL) else{handoff?.cancel();return}
                destination=selected
            } else {destination=session.communityReturnURL(from:returningURL)}
            if returningURL != destination {
                if let handoff,self.workHandoff === handoff {handoff.load(destination,area:area)}
                else {returningWebView.load(URLRequest(url:destination))}
            } else {
                if retainedSmart {handoff?.finishRetainedReturn()} else {handoff?.cancel()}
                if let headerAction,let returningURL {
                    Task { @MainActor [weak self,weak returningWebView,weak returningWindow=returningWindow] in
                        guard let self,let returningWebView,let returningWindow,
                              self.webView === returningWebView,self.workplaceAccessGeneration == returningGeneration,
                              returningWebView.url == returningURL,!returningWebView.isLoading,
                              UIApplication.shared.applicationState == .active,self.presentedViewController == nil,
                              self.viewIfLoaded?.window === returningWindow,returningWindow.isKeyWindow,
                              returningWindow.windowScene?.activationState == .foregroundActive,
                              let policy=WorkplaceOriginPolicy(configured:configured),
                              policy.permits(mainFrame:true,request:returningURL,current:returningWebView.url,securityScheme:returningURL.scheme ?? "",securityHost:returningURL.host ?? "",securityPort:returningURL.port ?? 0) else{return}
                        // Only the explicitly selected original control runs.
                        // Its existing dialog, session and draft guards remain.
                        _ = try? await returningWebView.callAsyncJavaScript(CineGeniusWorkHeaderPresentation.invokeScript,arguments:["expectedURL":returningURL.absoluteString,"action":headerAction.rawValue],in:nil,contentWorld:.world(name:"CineGeniusWorkHeader"))
                        self.finishWorkCommunityPresentationIfVisible()
                    }
                    return
                }
                self.finishWorkCommunityPresentationIfVisible()
                // overFullScreen keeps Community appeared, so this return has
                // no viewDidAppear or page-load callback to resume these flows.
                self.resumeCommunityEntryAfterPush()
                CineGeniusNativePush.shared.resumePendingTap()
                CineGeniusNativePush.shared.resumeExistingRegistration()
            }
            }
        }
        }
    }
    private func syncWorkplaceAppearance(dark:Bool) {
        refreshCommunityAppearanceBootstrap()
        guard let webView,let configured=bridge?.config.serverURL,let policy=WorkplaceOriginPolicy(configured:configured),let url=webView.url,
              policy.permits(mainFrame:true,request:url,current:url,securityScheme:url.scheme ?? "",securityHost:url.host ?? "",securityPort:url.port ?? 0) else{return}
        Task { @MainActor in
            _ = try? await webView.callAsyncJavaScript("window.dispatchEvent(new CustomEvent('cinegenius:native-workspace-appearance',{detail:{theme}}));",arguments:["theme":dark ? "cinema":"pure"],in:nil,contentWorld:.world(name:"CineGeniusCommunityAppearance"))
        }
    }
}

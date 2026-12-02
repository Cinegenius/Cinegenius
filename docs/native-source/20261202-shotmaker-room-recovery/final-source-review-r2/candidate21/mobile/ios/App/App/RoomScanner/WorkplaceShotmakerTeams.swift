#if CINEGENIUS_WORKSPACE || SHOTMAKER_TEAM_STORE_TESTS || (DEBUG && (targetEnvironment(simulator) || CINEGENIUS_DEVICE_PREVIEW))
import Foundation
import Darwin
#if canImport(RoomScannerCore)
import RoomScannerCore
#endif
@_silgen_name("flock") private func shotmakerTeamCreationFlock(_ fd:Int32,_ operation:Int32)->Int32

/// Persisted before the first POST. No credentials, URLs or online permission
/// are persisted. A retry reuses exactly the same mutation key and revision.
struct ShotmakerTeamFolderCreation:Codable,Equatable,Sendable {
    let version:Int
    let accountID:String;let projectID:UUID;let teamID:UUID;let teamName:String
    let parentID:UUID?;let name:String;let teamRevision:Int;let key:String;let createdAt:Date
    var confirmedFolderID:UUID?
    init(accountID:String,projectID:UUID,teamID:UUID,teamName:String,parentID:UUID?,name:String,teamRevision:Int,key:String=UUID().uuidString.lowercased()) {
        version=1;self.accountID=accountID;self.projectID=projectID;self.teamID=teamID;self.teamName=teamName
        self.parentID=parentID;self.name=name;self.teamRevision=teamRevision;self.key=key;createdAt=Date()
    }
    static func validName(_ value:String)->Bool {
        !value.isEmpty && value.utf16.count<=160 && value==value.trimmingCharacters(in:.whitespacesAndNewlines) && value != "." && value != ".."
            && !value.unicodeScalars.contains {CharacterSet.controlCharacters.contains($0) || $0=="/" || $0=="\\" || (0x202a...0x202e).contains($0.value) || (0x2066...0x2069).contains($0.value)}
    }
    var valid:Bool {
        version==1 && (try? WorkplaceAccount(accountID:accountID,locations:[],limited:false).validate()) != nil
            && Self.validName(name) && !teamName.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && teamName.utf16.count<=160 && !teamName.unicodeScalars.contains(where:CharacterSet.controlCharacters.contains) && teamRevision>0 && teamRevision<=9_007_199_254_740_991
            && key.range(of:"^[A-Za-z0-9_-]{8,128}$",options:.regularExpression) != nil
            && createdAt.timeIntervalSince1970.isFinite && (confirmedFolderID.map{$0 != parentID} ?? true)
    }
}

/// One protected CAS journal per local project. Creation is never repeated
/// merely because the picker reopens, a process restarts or the user cancels.
actor ShotmakerTeamCreationStore {
    typealias Access=@Sendable ()throws->Void
    typealias Writer=@Sendable (Data,URL)throws->Void
    let root:URL;let accountID:String;let projectID:UUID
    private let access:Access;private let writer:Writer
    private let filename="pending-folder-create-v1.json"
    init(root:URL,accountID:String,projectID:UUID,access:@escaping Access = {},writer:@escaping Writer={try PrivatePlanFiles.write($0,to:$1)}) {
        self.root=root;self.accountID=accountID;self.projectID=projectID;self.access=access;self.writer=writer
    }
    static func decode(_ data:Data,accountID:String,projectID:UUID)throws->ShotmakerTeamFolderCreation {
        guard data.count<=16_384,let object=try JSONSerialization.jsonObject(with:data) as? [String:Any],
              Set(object.keys).isSubset(of:["version","accountID","projectID","teamID","teamName","parentID","name","teamRevision","key","createdAt","confirmedFolderID"]) else{throw PlanError.invalidArchive}
        let value=try JSONDecoder().decode(ShotmakerTeamFolderCreation.self,from:data)
        guard value.valid,value.accountID==accountID,value.projectID==projectID else{throw PlanError.invalidArchive};return value
    }
    func load()throws->ShotmakerTeamFolderCreation? {try locked(create:false){try read($0)}}
    func save(_ value:ShotmakerTeamFolderCreation,replacing expected:ShotmakerTeamFolderCreation?)throws {
        guard value.valid,value.accountID==accountID,value.projectID==projectID else{throw PlanError.invalidArchive}
        try locked(create:true){fd in
            let current=try read(fd);if current==value{return}
            guard current==expected else{throw PlanError.conflict}
            if let expected {
                var unchanged=value;unchanged.confirmedFolderID=expected.confirmedFolderID
                guard unchanged==expected,expected.confirmedFolderID==nil || expected.confirmedFolderID==value.confirmedFolderID else{throw PlanError.conflict}
            }
            let data=try JSONEncoder().encode(value);guard data.count<=16_384 else{throw PlanError.invalidArchive}
            try access();try writer(data,root.appendingPathComponent(filename));try access()
            guard try read(fd)==value else{throw PlanError.conflict}
        }
    }
    func clear(replacing expected:ShotmakerTeamFolderCreation)throws {
        try locked(create:false){fd in
            guard let current=try read(fd) else{return};guard current==expected,fd>=0 else{throw PlanError.conflict}
            try access();guard unlinkat(fd,filename,0)==0 else{throw PlanError.invalidArchive};try access()
        }
    }
    private func locked<T>(create:Bool,_ body:(Int32)throws->T)throws->T {
        try access()
        guard root.isFileURL,root.standardizedFileURL.path==root.path,root.resolvingSymlinksInPath().path==root.path else{throw PlanError.invalidArchive}
        return try LocalWorkDeletionFence.withAccess(at:root) {
            try access()
            if !FileManager.default.fileExists(atPath:root.path) {if create{try PrivatePlanFiles.directory(root)}else{return try body(-1)}}
            let fd=open(root.path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);guard fd>=0 else{throw PlanError.invalidArchive};defer{close(fd)}
            let lock=openat(fd,"pending-folder-create.lock",O_CREAT|O_RDWR|O_NOFOLLOW,S_IRUSR|S_IWUSR)
            guard lock>=0 else{throw PlanError.invalidArchive};defer{close(lock)}
            var info=stat();guard fstat(lock,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid(),fchmod(lock,S_IRUSR|S_IWUSR)==0 else{throw PlanError.invalidArchive}
            guard shotmakerTeamCreationFlock(lock,LOCK_EX|LOCK_NB)==0 else{throw PlanError.conflict};defer{_ = shotmakerTeamCreationFlock(lock,LOCK_UN)}
            try access();return try body(fd)
        }
    }
    private func read(_ directory:Int32)throws->ShotmakerTeamFolderCreation? {
        guard directory>=0 else{return nil}
        let fd=openat(directory,filename,O_RDONLY|O_NOFOLLOW)
        if fd<0 {if errno==ENOENT{return nil};throw PlanError.invalidArchive};defer{close(fd)}
        var info=stat();guard fstat(fd,&info)==0,(info.st_mode&S_IFMT)==S_IFREG,info.st_nlink==1,info.st_uid==getuid(),info.st_size>=0,info.st_size<=16_384 else{throw PlanError.invalidArchive}
        let data=try FileHandle(fileDescriptor:fd,closeOnDealloc:false).readToEnd() ?? Data()
        try access();return try Self.decode(data,accountID:accountID,projectID:projectID)
    }
}

#if !SHOTMAKER_TEAM_STORE_TESTS
import SwiftUI
import UIKit
import WebKit

/// Narrow POST owner: the only mutation available here is create_folder.
/// Foreground/account/browser changes cancel the pending callback and fetch.
@available(iOS 16.0, *)
@MainActor private final class ShotmakerTeamFolderMutation {
    private let context:WorkplaceWorkspaceContext;private let session:WorkplaceTeamWebSession
    private weak var source:WKWebView?
    private let opening:URL;private let authorizationGeneration:UUID
    private let current:@MainActor()->Bool
    private var closed=false;private var job:WorkplaceNativeCallbackJob<Any>?
    private var observers:[NSObjectProtocol]=[]
    private var urlObservation:NSKeyValueObservation?,loadingObservation:NSKeyValueObservation?
    init(context:WorkplaceWorkspaceContext,session:WorkplaceTeamWebSession,current:@escaping @MainActor()->Bool)throws {
        guard session.valid,let source=session.source,let opening=source.url,!source.isLoading else{throw CancellationError()}
        self.context=context;self.session=session;self.source=source;self.opening=opening;self.current=current;authorizationGeneration=context.authorization.generation()
        try check()
        observers.append(NotificationCenter.default.addObserver(forName:UIApplication.willResignActiveNotification,object:nil,queue:.main){[weak self]_ in Task{@MainActor in self?.close()}})
        observers.append(NotificationCenter.default.addObserver(forName:.workplaceWorkspaceAuthorizationChanged,object:context.authorization,queue:.main){[weak self]_ in Task{@MainActor in if (try? self?.check())==nil{self?.close()}}})
        urlObservation=source.observe(\.url,options:[.new]){[weak self]_,_ in Task{@MainActor in self?.close()}}
        loadingObservation=source.observe(\.isLoading,options:[.new]){[weak self]_,change in let loading=change.newValue==true;Task{@MainActor in if loading{self?.close()}}}
    }
    deinit{for observer in observers{NotificationCenter.default.removeObserver(observer)}}
    func close(){guard !closed else{return};closed=true;job?.cancel();job=nil;urlObservation=nil;loadingObservation=nil}
    private func check()throws {
        try Task.checkCancellation();try context.authorization.check(authorizationGeneration)
        guard !closed,current(),session.valid,let source,session.source === source,source.url==opening,!source.isLoading,UIApplication.shared.applicationState == .active,
              WorkplaceOriginPolicy(configured:session.configured)?.permits(mainFrame:true,request:opening,current:opening,securityScheme:opening.scheme ?? "",securityHost:opening.host ?? "",securityPort:opening.port ?? 0)==true else{throw CancellationError()}
    }
    func create(_ intent:ShotmakerTeamFolderCreation)async throws->UUID {
        try check();guard intent.valid,intent.accountID==context.accountID else{throw PlanError.invalidArchive}
        let requestID=UUID().uuidString.lowercased(),job=WorkplaceNativeCallbackJob<Any>();self.job=job
        defer{self.job=nil}
        var parameters:[String:Any]=["teamId":intent.teamID.uuidString.lowercased(),"teamRevision":intent.teamRevision,"key":intent.key,"name":intent.name]
        if let parent=intent.parentID {parameters["parentId"]=parent.uuidString.lowercased()}else{parameters["parentId"]=NSNull()}
        let payload:[String:Any]=["accountId":intent.accountID,"action":"create_folder","p":parameters]
        let raw=try await job.value(timeoutNanoseconds:20_000_000_000,abort:{[weak source] in source?.callAsyncJavaScript("globalThis.__cgShotmakerFolderRequests?.get(id)?.abort();",arguments:["id":requestID],in:nil,in:.world(name:"CineGeniusShotmakerTeams"),completionHandler:{_ in})},start:{[opening,weak source] completion in
            guard let source else{completion(.failure(CancellationError()));return}
            source.callAsyncJavaScript(Self.script,arguments:["id":requestID,"expectedHref":opening.absoluteString,"account":intent.accountID,"body":payload],in:nil,in:.world(name:"CineGeniusShotmakerTeams"),completionHandler:completion)
        })
        try check()
        guard let text=raw as? String,text.utf8.count<=600_000,let data=text.data(using:.utf8),let envelope=try JSONSerialization.jsonObject(with:data) as? [String:Any],Set(envelope.keys)==["id","status","body"],
              envelope["id"] as? String==requestID,WorkplaceContinuityTransferWire.integer(envelope["status"])==200,let body=envelope["body"] as? String,let bytes=body.data(using:.utf8),bytes.count<=524_288,
              let value=try JSONSerialization.jsonObject(with:bytes) as? [String:Any],Set(value.keys)==["version","accountId","teamId","folderId"],
              WorkplaceContinuityTransferWire.integer(value["version"])==1,value["accountId"] as? String==intent.accountID,WorkplaceContinuityTransferWire.uuid(value["teamId"])==intent.teamID,let folder=WorkplaceContinuityTransferWire.uuid(value["folderId"]),folder != intent.parentID else{throw WorkplaceContinuityError.unavailable}
        return folder
    }
    private static let script="""
    if(location.href!==expectedHref)throw Error('scope');
    const url=new URL('/api/work/team-files',location.origin);
    if(url.origin!==location.origin||url.pathname!=='/api/work/team-files')throw Error('scope');
    const controller=new AbortController(),requests=globalThis.__cgShotmakerFolderRequests??=new Map();
    if(requests.has(id))throw Error('changed');requests.set(id,controller);const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(url.href,{method:'POST',cache:'no-store',credentials:'same-origin',redirect:'error',signal:controller.signal,headers:{'X-Team-Account':account,'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(location.href!==expectedHref||response.url!==url.href||!(response.headers.get('content-type')||'').toLowerCase().includes('application/json')||!response.body)throw Error('scope');
      const reader=response.body.getReader(),parts=[];let total=0;
      for(;;){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>524288){await reader.cancel();throw Error('limit');}parts.push(part.value);}
      const all=new Uint8Array(total);let offset=0;for(const part of parts){all.set(part,offset);offset+=part.byteLength;}
      if(location.href!==expectedHref)throw Error('scope');
      return JSON.stringify({id,status:response.status,body:new TextDecoder('utf-8',{fatal:true}).decode(all)});
    }finally{clearTimeout(timeout);requests.delete(id);}
    """
}

@available(iOS 16.0, *)
@MainActor private final class ShotmakerTeamTargetModel:ObservableObject {
    let project:WorkplaceLocalProject;let accountID:String
    @Published private(set) var teams:[WorkplaceContinuityOnlineTeam]=[]
    @Published private(set) var team:WorkplaceContinuityOnlineTeam?
    @Published private(set) var listing:WorkplaceContinuityOnlineFolderListing?
    @Published var selected:UUID?
    @Published private(set) var pending:ShotmakerTeamFolderCreation?
    @Published private(set) var busy=false
    @Published private(set) var failed=false
    private let store:ShotmakerTeamCreationStore
    private var visible=false,generation=UUID()
    private var session:WorkplaceTeamWebSession?
    private var operation:Task<Void,Never>?
    private var mutation:ShotmakerTeamFolderMutation?
    init(project:WorkplaceLocalProject,accountID:String) {
        self.project=project;self.accountID=accountID
        let authorization=project.workspaceContext?.authorization
        store = .init(root:project.storageRoot.appendingPathComponent("Shotmaker",isDirectory:true),accountID:accountID,projectID:project.id,
            access:{try authorization?.check()},writer:{data,url in try authorization?.check();try WorkplaceScopedStoreAccess.withWriteAccess(at:url){try PrivatePlanFiles.write(data,to:url)}})
    }
    var folders:[WorkplaceContinuityOnlineFolder]{listing?.folders ?? []}
    var selectedFolder:WorkplaceContinuityOnlineFolder?{folders.first{$0.id==selected}}
    private var available:Bool{visible && project.workspaceContext?.accountID==accountID && UIApplication.shared.applicationState == .active}
    private func current(_ epoch:UUID)->Bool {available && generation==epoch && !Task.isCancelled}
    func open(session:WorkplaceTeamWebSession?,initial:ShotmakerTeamDestination?) {
        pause();visible=true;self.session=session
        guard project.workspaceContext?.accountID==accountID else{failed=true;return}
        let initial=initial?.accountID==accountID ? initial:nil
        run{epoch in
            do {
                self.pending=try await self.local{try await self.store.load()}
                guard self.current(epoch) else{return}
                guard let session=self.session,session.valid,let context=self.project.workspaceContext else{self.failed=true;return}
                self.teams=try await WorkplaceContinuityTeamReader.teams(context:context,session:session)
                guard self.current(epoch) else{return}
                let teamID=self.pending?.teamID ?? initial?.teamID
                if let teamID,let found=self.teams.first(where:{$0.id==teamID}) {
                    self.team=found;try await self.readFolders(found,epoch:epoch)
                    self.selected=self.pending?.confirmedFolderID ?? self.folders.first{$0.id==initial?.folderID}?.id
                }else if self.pending != nil {self.failed=true}
            }catch {if self.current(epoch){self.failed=true}}
        }
    }
    func pause(){visible=false;generation=UUID();operation?.cancel();operation=nil;mutation?.close();mutation=nil;busy=false;session=nil;teams=[];team=nil;listing=nil;selected=nil;pending=nil;failed=false}
    func chooseTeam(_ value:WorkplaceContinuityOnlineTeam) {
        guard !busy,pending==nil,teams.contains(where:{$0.id==value.id && $0.status=="active"}) else{return}
        team=value;listing=nil;selected=nil
        run{epoch in do{try await self.readFolders(value,epoch:epoch)}catch{if self.current(epoch){self.failed=true}}}
    }
    func back(){guard !busy,pending==nil else{return};team=nil;listing=nil;selected=nil;failed=false}
    func refresh(initial:ShotmakerTeamDestination?) {let session=session;open(session:session,initial:initial)}
    func create(name:String,parentID:UUID?) {
        let name=name.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !busy,pending==nil,let team,ShotmakerTeamFolderCreation.validName(name) else{return}
        run{epoch in
            do {
                let live=try await self.freshTeam(team.id,epoch:epoch)
                try await self.readFolders(live,epoch:epoch)
                guard self.current(epoch),let listing=self.listing,parentID==nil || listing.folders.contains(where:{$0.id==parentID}) else{throw CancellationError()}
                let intent=ShotmakerTeamFolderCreation(accountID:self.accountID,projectID:self.project.id,teamID:live.id,teamName:live.name,parentID:parentID,name:name,teamRevision:listing.teamRevision)
                try await self.local{try await self.store.save(intent,replacing:nil)}
                guard self.current(epoch) else{return};self.pending=intent
                try await self.complete(intent,epoch:epoch)
            }catch {if self.current(epoch){self.failed=true;self.pending=(try? await self.local{try await self.store.load()}) ?? self.pending}}
        }
    }
    func reconcile() {
        guard !busy,let pending else{return}
        run{epoch in
            do {
                let live=try await self.freshTeam(pending.teamID,epoch:epoch)
                try await self.readFolders(live,epoch:epoch)
                // The explicit check action may replay ONLY the persisted exact
                // mutation. Never derive a created UUID from a matching name.
                try await self.complete(pending,epoch:epoch)
            }catch{if self.current(epoch){self.failed=true}}
        }
    }
    func abandon() {
        guard !busy,let pending else{return}
        run{epoch in do{try await self.local{try await self.store.clear(replacing:pending)};guard self.current(epoch) else{return};self.pending=nil;self.failed=false}catch{if self.current(epoch){self.failed=true}}}
    }
    func save(onSave:@escaping(ShotmakerTeamDestination)async->Bool,done:@escaping()->Void) {
        guard !busy,let team,let selectedFolder else{return}
        run{epoch in
            do {
                let live=try await self.freshTeam(team.id,epoch:epoch)
                try await self.readFolders(live,epoch:epoch)
                guard self.current(epoch),let folder=self.folders.first(where:{$0.id==selectedFolder.id}),self.pending==nil || self.pending?.confirmedFolderID==folder.id else{throw CancellationError()}
                let value=ShotmakerTeamDestination(accountID:self.accountID,teamID:live.id,folderID:folder.id,teamName:live.name,folderName:folder.name)
                guard await onSave(value),self.current(epoch) else{if self.current(epoch){self.failed=true};return}
                if let pending=self.pending {
                    try await self.local{try await self.store.clear(replacing:pending)}
                    guard self.current(epoch) else{return};self.pending=nil
                }
                done()
            }catch{if self.current(epoch){self.failed=true}}
        }
    }
    private func complete(_ intent:ShotmakerTeamFolderCreation,epoch:UUID)async throws {
        guard current(epoch),let context=project.workspaceContext,let session,session.valid else{throw CancellationError()}
        var value=intent
        if value.confirmedFolderID==nil {
            try await context.authorize();guard current(epoch) else{throw CancellationError()}
            let client=try ShotmakerTeamFolderMutation(context:context,session:session,current:{[weak self] in self?.current(epoch)==true})
            mutation=client;defer{client.close();if current(epoch){mutation=nil}}
            value.confirmedFolderID=try await client.create(intent)
            guard current(epoch) else{throw CancellationError()}
            let confirmed=value
            try await local{try await self.store.save(confirmed,replacing:intent)}
            guard current(epoch) else{throw CancellationError()};pending=value
        }
        guard let team=teams.first(where:{$0.id==intent.teamID && $0.status=="active"}) else{throw CancellationError()}
        try await readFolders(team,epoch:epoch)
        guard current(epoch),let folder=folders.first(where:{$0.id==value.confirmedFolderID && $0.parentId==value.parentID && $0.name==value.name}) else{throw WorkplaceContinuityError.unavailable}
        self.team=team;selected=folder.id;failed=false
    }
    private func freshTeam(_ id:UUID,epoch:UUID)async throws->WorkplaceContinuityOnlineTeam {
        guard current(epoch),let context=project.workspaceContext,let session,session.valid else{throw CancellationError()}
        let fresh=try await WorkplaceContinuityTeamReader.teams(context:context,session:session)
        guard current(epoch),let team=fresh.first(where:{$0.id==id && $0.status=="active"}) else{throw CancellationError()}
        teams=fresh;self.team=team;return team
    }
    private func readFolders(_ team:WorkplaceContinuityOnlineTeam,epoch:UUID)async throws {
        guard current(epoch),let context=project.workspaceContext,let session,session.valid else{throw CancellationError()}
        let value=try await WorkplaceContinuityTeamReader.folderListing(team:team,context:context,session:session)
        guard current(epoch),self.team?.id==team.id else{throw CancellationError()};listing=value
        if let selected,!value.folders.contains(where:{$0.id==selected}){self.selected=nil}
    }
    private func local<T>(_ operation:@escaping @MainActor()async throws->T)async throws->T {
        try await WorkplaceLocalProjectScope.withAccess(project:project,operation:operation)
    }
    private func run(_ action:@escaping @MainActor(UUID)async->Void) {
        guard !busy else{return};let epoch=generation;busy=true;failed=false
        operation=Task{await action(epoch);if generation==epoch{busy=false;operation=nil}}
    }
}

@available(iOS 16.0, *)
@MainActor struct ShotmakerTeamTargetScreen:View {
    let project:WorkplaceLocalProject;let accountID:String
    @ObservedObject var strings:ScannerStrings
    let initial:ShotmakerTeamDestination?
    let onSave:(ShotmakerTeamDestination)async->Bool
    @Environment(\.workplaceTeamWebSession) private var session
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var systemPhase
    private var phase:ScenePhase {ShotmakerPresentationLifecycle.phase(context:project.workspaceContext,fallback:systemPhase)}
    @StateObject private var model:ShotmakerTeamTargetModel
    @State private var folderName=""
    @State private var creating=false
    @State private var creationParent:UUID?
    @State private var showAbandon=false
    init(project:WorkplaceLocalProject,accountID:String,strings:ScannerStrings,initial:ShotmakerTeamDestination?,onSave:@escaping(ShotmakerTeamDestination)async->Bool) {
        self.project=project;self.accountID=accountID;self.strings=strings;self.initial=initial;self.onSave=onSave
        _model=StateObject(wrappedValue:.init(project:project,accountID:accountID))
    }
    var body:some View {
        NavigationStack {
            List {
                Section{Text(strings.text("smTeamTargetHelp")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)}
                if model.busy{ProgressView(strings.text("loading"))}
                if let pending=model.pending {
                    Section {
                        Text(pending.teamName+" / "+pending.name).font(.subheadline.weight(.medium))
                        Text(strings.text(pending.confirmedFolderID != nil && model.folders.contains(where:{$0.id==pending.confirmedFolderID && $0.parentId==pending.parentID && $0.name==pending.name}) ? "smTeamCreationReady":"smTeamCreationUnknown")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                        Button{model.reconcile()}label:{Label(strings.text("smTeamCheckCreation"),systemImage:"arrow.clockwise").frame(minHeight:44)}
                        Button(strings.text("smTeamAbandon"),role:.destructive){showAbandon=true}.frame(minHeight:44)
                    }
                }
                if let team=model.team {
                    Section {
                        Button{model.back()}label:{Label(team.name,systemImage:"chevron.left").frame(minHeight:44)}.disabled(model.pending != nil)
                        ForEach(model.folders){folder in
                            Button{model.selected=folder.id}label:{HStack(spacing:10){
                                Image(systemName:model.selected==folder.id ? "checkmark.circle.fill":"folder").foregroundColor(WorkplaceTheme.accent)
                                Text(WorkplaceContinuityTeamReader.path(folder,in:model.folders)).foregroundColor(WorkplaceTheme.ink)
                                    .frame(maxWidth:.infinity,minHeight:44,alignment:.leading)
                            }}.accessibilityAddTraits(model.selected==folder.id ? .isSelected:[])
                        }
                        if model.listing != nil && model.folders.isEmpty{Text(strings.text("wpAnalysisNoFolders")).foregroundColor(WorkplaceTheme.secondary)}
                    }
                    if model.listing != nil && model.pending==nil {
                        Section {
                            Button{creationParent=nil;folderName="";creating=true}label:{Label(strings.text("smTeamCreateRoot"),systemImage:"folder.badge.plus").frame(minHeight:44)}
                            if let selected=model.selectedFolder{Button{creationParent=selected.id;folderName="";creating=true}label:{Label(strings.text("smTeamCreateChild"),systemImage:"folder.badge.plus").frame(minHeight:44)}}
                        }
                    }
                    if let folder=model.selectedFolder {
                        Section {
                            Text(team.name+" / "+WorkplaceContinuityTeamReader.path(folder,in:model.folders)).font(.footnote)
                            Button(strings.text("smTeamRemember")){model.save(onSave:onSave,done:{dismiss()})}.frame(maxWidth:.infinity,minHeight:44)
                                .buttonStyle(.borderedProminent).foregroundColor(WorkplaceTheme.adaptive(0xFFFFFF,0x101115))
                                .disabled(model.pending != nil && model.pending?.confirmedFolderID != folder.id)
                        }
                    }
                }else {
                    Section {
                        ForEach(model.teams){team in Button{model.chooseTeam(team)}label:{Label(team.name,systemImage:"person.3").frame(maxWidth:.infinity,minHeight:44,alignment:.leading)}}
                        if !model.busy && model.teams.isEmpty && !model.failed{Text(strings.text("smTeamNoTeams")).foregroundColor(WorkplaceTheme.secondary)}
                    }
                }
                if model.failed {
                    Section {
                        Text(strings.text("smTeamUnavailable")).font(.footnote).foregroundColor(WorkplaceTheme.secondary)
                        Button(strings.text("retry")){model.refresh(initial:initial)}.frame(minHeight:44)
                    }
                }
            }.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle(strings.text("smTeamTarget")).navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.cancellationAction){Button(strings.text("cancel")){model.pause();dismiss()}}}
                .disabled(model.busy).interactiveDismissDisabled(model.busy)
        }.tint(WorkplaceTheme.accent).environment(\.workplaceWorkspaceContext,project.workspaceContext).workplaceWorkspaceProtected(strings:strings)
            .onAppear{model.open(session:session,initial:initial)}.onDisappear{model.pause()}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in model.pause()}
            .onReceive(NotificationCenter.default.publisher(for:.workplaceWorkspacePresentationBecameVisible)){notification in
                guard systemPhase != .active,let context=project.workspaceContext,
                      notification.object as? WorkplaceWorkspaceContext === context,context.presentationMayRecover else{return}
                model.open(session:session,initial:initial)
            }
            .onChange(of:phase){value in if value != .active{model.pause()}else{model.open(session:session,initial:initial)}}
            .alert(strings.text("wpAnalysisNewFolder"),isPresented:$creating){
                TextField(strings.text("wpAnalysisFolderName"),text:$folderName)
                Button(strings.text("save")){model.create(name:folderName,parentID:creationParent)}.disabled(!ShotmakerTeamFolderCreation.validName(folderName.trimmingCharacters(in:.whitespacesAndNewlines)))
                Button(strings.text("cancel"),role:.cancel){}
            }
            .alert(strings.text("smTeamAbandon"),isPresented:$showAbandon){
                Button(strings.text("smTeamAbandon"),role:.destructive){model.abandon()}
                Button(strings.text("cancel"),role:.cancel){}
            }message:{Text(strings.text("smTeamAbandonWarning"))}
    }
}
#endif
#endif

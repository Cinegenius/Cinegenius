import SwiftUI
import UIKit
import Foundation

@main @MainActor struct DispoLocalHarnessApp:App {
    @StateObject private var fixture=SixScreenSyntheticFixture()
    @StateObject private var strings=ScannerStrings(preference:"de")
    @AppStorage("CineGeniusWorkplace.dark") private var dark=false
    var body:some Scene {
        WindowGroup("Dispo Compact R1 · SYNTHETIC / OFFLINE"){
            NavigationStack{
                Group{
                    if let project=fixture.project,let context=fixture.context,fixture.ready {
                        List{
                            Section("ACTUAL DISPO COMPONENTS · SYNTHETIC ORIGINALS"){
                                NavigationLink("Dispo · import/list/local analysis/review"){WorkplaceSmallDisposScreen(project:project,strings:strings).environment(\.workplaceSmallAccountID,context.accountID).workplaceWorkspaceProtected(strings:strings)}
                                NavigationLink("Today · actual confirmed projection"){WorkplaceSmallTodayScreen(project:project,strings:strings).environment(\.workplaceSmallAccountID,context.accountID).workplaceWorkspaceProtected(strings:strings)}
                            }
                            Section("SYNTHETIC DIAGNOSTICS · NO NETWORK"){
                                Button("Write fresh actual store/controller snapshot"){Task{await fixture.writeSnapshot()}}
                                Text(fixture.diagnostic).font(.caption).textSelection(.enabled)
                                Text("To test an already-open review CAS, use the macOS SYNTHETIC menu → Advance own archive revision. This changes only this marked fixture.").font(.caption)
                            }
                        }.scrollContentBackground(.hidden).workplaceScreenBackground().navigationTitle("SYNTHETIC DISPO COMPACT R1")
                    }else if let error=fixture.error {VStack(spacing:12){Text("Synthetic fixture failed").font(.headline);Text(error).font(.caption)}}
                    else{ProgressView("Preparing separate synthetic Dispo originals…")}
                }
                .toolbar{ToolbarItem(placement:.navigationBarLeading){Menu{Button(dark ? "Light preview":"Dark preview"){dark.toggle()};Menu("Preview language"){ForEach(strings.catalog.supportedLocales,id:\.self){locale in Button(locale){strings.select(preference:locale)}}}}label:{Image(systemName:"slider.horizontal.3").frame(width:44,height:44)}}}
                .safeAreaInset(edge:.bottom){Text("SYNTHETIC DISPO COMPACT R1 · LOCAL ONLY · OWN ACCOUNT/PROJECT/CACHE · NO WEB SESSION · NO REAL PROVIDERS").font(.system(size:9,weight:.medium)).multilineTextAlignment(.center).padding(6).frame(maxWidth:.infinity).background(WorkplaceTheme.background)}
            }
            .environment(\.workplaceWorkspaceContext,fixture.context)
            .environment(\.workplaceCommunitySurface,true)
            .preferredColorScheme(dark ? .dark:.light).tint(WorkplaceTheme.accent)
            .task{for scene in UIApplication.shared.connectedScenes.compactMap({$0 as? UIWindowScene}){scene.sizeRestrictions?.minimumSize=CGSize(width:393,height:360)};fixture.prepare()}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.didBecomeActiveNotification)){_ in fixture.noteVisible()}
            .onReceive(NotificationCenter.default.publisher(for:UIApplication.willResignActiveNotification)){_ in fixture.noteCovered()}
        }
        .commands{CommandMenu("SYNTHETIC Dispo"){
            Button("Advance own archive revision (CAS probe)"){Task{await fixture.advanceRevision()}}
            Button("Write fresh actual snapshot"){Task{await fixture.writeSnapshot()}}
        }}
    }
}

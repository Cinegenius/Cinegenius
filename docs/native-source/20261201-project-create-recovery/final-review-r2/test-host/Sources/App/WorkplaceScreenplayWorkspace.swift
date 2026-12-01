#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation
struct WorkplaceScreenplayDepartment: Codable, Equatable, Identifiable, Sendable { var id = UUID().uuidString; var title:String }
struct WorkplaceScreenplaySceneEdit: Codable, Equatable, Sendable { var number:String; var heading:String; var synopsis:String }
struct WorkplaceScreenplayEntryEdit: Codable, Equatable, Sendable { var text:String; var category:WorkplaceScreenplayCategory; var departmentID:String?; var review:WorkplaceScreenplayReview; var hidden = false; var assignmentResolved:Bool? = nil }
struct WorkplaceScreenplayManualEntry: Codable, Equatable, Identifiable, Sendable { var id = UUID().uuidString; var sceneID:String; var text:String; var category:WorkplaceScreenplayCategory; var departmentID:String?; var review:WorkplaceScreenplayReview = .pending }
struct WorkplaceScreenplayDay: Codable, Equatable, Identifiable, Sendable { var id = UUID().uuidString; var sceneIDs:[String] = [] }
struct WorkplaceWorkingCommentTarget: Codable, Equatable, Hashable, Sendable {
    enum Kind:String,Codable,Sendable { case document,scene,day,entry,templateRow }
    var kind:Kind
    var id:String? = nil
    var tableID:String? = nil
    static let document = Self(kind:.document)
    var titleKey:String { "wpWorkCommentTarget"+kind.rawValue.prefix(1).uppercased()+kind.rawValue.dropFirst() }
    var isValid:Bool {
        if kind == .document { return id == nil && tableID == nil }
        guard let id,!id.isEmpty,id.count <= 200,!id.contains("\0") else { return false }
        if kind == .day || kind == .templateRow { guard UUID(uuidString:id) != nil else { return false } }
        if kind == .templateRow { return tableID.map{!$0.isEmpty && $0.count <= 80 && !$0.contains("\0")} ?? false }
        return tableID == nil
    }
}
struct WorkplaceWorkingComment: Codable, Equatable, Identifiable, Sendable {
    var id = UUID()
    var target:WorkplaceWorkingCommentTarget
    var text:String
    var createdAt = Date()
    var updatedAt = Date()
    static let maximumCount = 1_000
    static let maximumCharacters = 4_000
    var isValid:Bool {
        target.isValid && !text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && text.count <= Self.maximumCharacters && !text.contains("\0") && createdAt.timeIntervalSince1970.isFinite && updatedAt.timeIntervalSince1970.isFinite && updatedAt >= createdAt
    }
}
struct WorkplaceScreenplaySceneDrag: Codable, Equatable, Sendable {
    let projectID:UUID?
    let documentID:UUID
    let sourceSHA256:String
    let sceneID:String
    private static let prefix = "cinegenius.scene.v1:"
    var encoded:String? { guard let data = try? JSONEncoder().encode(self) else { return nil };return Self.prefix+data.base64EncodedString() }
    static func decode(_ text:String,projectID:UUID?,documentID:UUID,sourceSHA256:String,sceneIDs:Set<String>)->Self? {
        guard text.count <= 2_048,text.hasPrefix(prefix),let data = Data(base64Encoded:String(text.dropFirst(prefix.count))),let value = try? JSONDecoder().decode(Self.self,from:data),value.projectID == projectID,value.documentID == documentID,value.sourceSHA256 == sourceSHA256,sceneIDs.contains(value.sceneID) else { return nil }
        return value
    }
}
struct WorkplaceScreenplayWorkingEntry: Identifiable {
    let id:String; let sceneID:String; var text:String; var category:WorkplaceScreenplayCategory; var departmentID:String?; var review:WorkplaceScreenplayReview
    let evidence:[WorkplaceScreenplayEvidence]; let interpretation:WorkplaceScreenplayInterpretation?; let edited:Bool
}
struct WorkplaceScreenplayWorkspace: Codable, Equatable, Sendable {
    var title:String?
    var versionLabel:String?
    var departments:[WorkplaceScreenplayDepartment] = []
    var sceneEdits:[String:WorkplaceScreenplaySceneEdit] = [:]
    var entryEdits:[String:WorkplaceScreenplayEntryEdit] = [:]
    var manualEntries:[WorkplaceScreenplayManualEntry] = []
    var days:[WorkplaceScreenplayDay] = []
    var callSheets:[WorkplaceCallSheetDraft]? = nil
    var productionTemplate:WorkplaceProductionTemplate? = nil
    // Export metadata only; older archives have no publication history.
    var schedulePublications:[WorkplaceSchedulePublication]? = nil
    // Optional for older archives. Targets are stable local references; comments
    // survive a removed/hidden row and remain reachable from document comments.
    var comments:[WorkplaceWorkingComment]? = nil
    var entryOrder:[String]? = nil
    func validated(analysis:WorkplaceScreenplayAnalysis?) throws -> Self {
        if let title, !valid(title,200) { throw WorkplaceScreenplayModelError.invalidAnalysis }
        if let versionLabel, versionLabel.count > 60 { throw WorkplaceScreenplayModelError.invalidAnalysis }
        let scenes = Set(analysis?.scenes.map(\.id) ?? [])
        let entries = Set(analysis?.scenes.flatMap { $0.entries.map(\.id) } ?? [])
        guard departments.count <= 100,days.count <= 500,manualEntries.count <= 10_000,Set(departments.map(\.id)).count == departments.count,Set(days.map(\.id)).count == days.count,Set(manualEntries.map(\.id)).count == manualEntries.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        let ids = Set(departments.map(\.id))
        guard departments.allSatisfy({UUID(uuidString:$0.id) != nil && valid($0.title,80)}),Set(departments.map{$0.title.folding(options:[.caseInsensitive,.diacriticInsensitive],locale:Locale(identifier:"en_US_POSIX"))}).count == departments.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        for (id,v) in sceneEdits { guard scenes.contains(id),v.number.count <= 50,valid(v.heading,500),v.synopsis.count <= 2_000 else { throw WorkplaceScreenplayModelError.invalidAnalysis } }
        for (id,v) in entryEdits { guard entries.contains(id),valid(v.text,1_000),v.departmentID.map(ids.contains) ?? true else { throw WorkplaceScreenplayModelError.invalidAnalysis } }
        for v in manualEntries { guard UUID(uuidString:v.id) != nil,!entries.contains(v.id),scenes.contains(v.sceneID),valid(v.text,1_000),v.departmentID.map(ids.contains) ?? true else { throw WorkplaceScreenplayModelError.invalidAnalysis } }
        let assigned = days.flatMap(\.sceneIDs)
        guard days.allSatisfy({UUID(uuidString:$0.id) != nil}),Set(assigned).count == assigned.count,assigned.allSatisfy(scenes.contains) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        if let callSheets {
            guard callSheets.count <= 1_000,Set(callSheets.map(\.dayID)).count == callSheets.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
            for draft in callSheets { _ = try draft.validated(analysis:analysis) }
        }
        if let productionTemplate { _ = try productionTemplate.validated() }
        try WorkplaceSchedulePublication.validateCollection(schedulePublications)
        if let comments { guard comments.count <= WorkplaceWorkingComment.maximumCount,Set(comments.map(\.id)).count == comments.count,comments.allSatisfy(\.isValid) else { throw WorkplaceScreenplayModelError.invalidAnalysis } }
        if let entryOrder { let all = entries.union(manualEntries.map(\.id));guard entryOrder.count <= 35_000,Set(entryOrder).count == entryOrder.count,entryOrder.allSatisfy(all.contains) else { throw WorkplaceScreenplayModelError.invalidAnalysis } }
        return self
    }
    private func valid(_ text:String,_ limit:Int)->Bool { !text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty && text.count <= limit && !text.contains("\0") }
    func scene(_ v:WorkplaceScreenplayScene)->WorkplaceScreenplaySceneEdit { sceneEdits[v.id] ?? .init(number:v.number,heading:v.heading,synopsis:v.synopsis) }
    func entries(for scene:WorkplaceScreenplayScene)->[WorkplaceScreenplayWorkingEntry] {
        ordered(scene.entries.compactMap { entry in
            let edit = entryEdits[entry.id]; guard edit?.hidden != true else { return nil }
            return .init(id:entry.id,sceneID:scene.id,text:edit?.text ?? entry.text,category:edit?.category ?? entry.category,departmentID:edit?.departmentID,review:edit?.review ?? entry.review,evidence:entry.evidence,interpretation:entry.interpretation,edited:edit.map{$0.text != entry.text || $0.category != entry.category || $0.departmentID != nil} ?? false)
        } + manualEntries.filter{$0.sceneID == scene.id}.map { .init(id:$0.id,sceneID:$0.sceneID,text:$0.text,category:$0.category,departmentID:$0.departmentID,review:$0.review,evidence:[],interpretation:nil,edited:true) })
    }
    func ordered(_ entries:[WorkplaceScreenplayWorkingEntry])->[WorkplaceScreenplayWorkingEntry] {
        let positions = Dictionary(uniqueKeysWithValues:(entryOrder ?? []).enumerated().map{($0.element,$0.offset)})
        return entries.enumerated().sorted { (positions[$0.element.id] ?? Int.max,$0.offset) < (positions[$1.element.id] ?? Int.max,$1.offset) }.map(\.element)
    }
    mutating func moveEntry(id:String,before targetID:String?,allIDs:[String]) {
        guard Set(allIDs).count == allIDs.count,allIDs.contains(id),targetID != id,targetID.map(allIDs.contains) ?? true else { return }
        var ids = allIDs.filter{$0 != id};let index = targetID.flatMap{ids.firstIndex(of:$0)} ?? ids.endIndex
        ids.insert(id,at:index);entryOrder = ids
    }
    func needsAssignment(entry:WorkplaceScreenplayWorkingEntry)->Bool { entry.interpretation == .inferred && entry.review == .pending && entryEdits[entry.id]?.assignmentResolved != true }
    mutating func update(_ entry:WorkplaceScreenplayWorkingEntry,text:String?=nil,category:WorkplaceScreenplayCategory?=nil,departmentID:String?=nil,review:WorkplaceScreenplayReview?=nil,hidden:Bool=false) {
        if let i = manualEntries.firstIndex(where:{$0.id == entry.id}) {
            if hidden { manualEntries.remove(at:i);entryOrder?.removeAll{$0 == entry.id};return }
            manualEntries[i].text = text ?? entry.text; manualEntries[i].category = category ?? entry.category; manualEntries[i].departmentID = departmentID; manualEntries[i].review = review ?? .pending
        } else { entryEdits[entry.id] = .init(text:text ?? entry.text,category:category ?? entry.category,departmentID:departmentID,review:review ?? .pending,hidden:hidden,assignmentResolved:true) }
    }
    mutating func assign(sceneID:String,to dayID:String?) {
        guard dayID == nil || days.contains(where:{$0.id == dayID}) else { return }
        for i in days.indices { days[i].sceneIDs.removeAll{$0 == sceneID} }
        if let dayID,let i = days.firstIndex(where:{$0.id == dayID}) { days[i].sceneIDs.append(sceneID) }
    }
    @discardableResult mutating func move(sceneID:String,to dayID:String?,before beforeSceneID:String? = nil)->Bool {
        guard dayID == nil || days.contains(where:{$0.id == dayID}),beforeSceneID != sceneID else { return false }
        if let beforeSceneID { guard let dayID,days.first(where:{$0.id == dayID})?.sceneIDs.contains(beforeSceneID) == true else { return false } }
        let previous = days
        for i in days.indices { days[i].sceneIDs.removeAll{$0 == sceneID} }
        if let dayID,let i = days.firstIndex(where:{$0.id == dayID}) {
            let index = beforeSceneID.flatMap{days[i].sceneIDs.firstIndex(of:$0)} ?? days[i].sceneIDs.endIndex
            days[i].sceneIDs.insert(sceneID,at:index)
        }
        return days != previous
    }
}
#endif

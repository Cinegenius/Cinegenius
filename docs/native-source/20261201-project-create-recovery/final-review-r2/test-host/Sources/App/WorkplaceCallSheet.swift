#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

struct WorkplaceCallSheetEntry: Codable, Equatable, Identifiable, Sendable {
    let id:String
    let category:WorkplaceScreenplayCategory
    let text:String
    let departmentID:String?
    let departmentTitle:String?
    let review:WorkplaceScreenplayReview
    let evidence:[WorkplaceScreenplayEvidence]
    let interpretation:WorkplaceScreenplayInterpretation?
    let edited:Bool
}
struct WorkplaceCallSheetScene: Codable, Equatable, Identifiable, Sendable {
    let id:String
    let number:String
    let heading:String
    let synopsis:String
    let sourcePage:Int
    let sourceLine:Int
    let entries:[WorkplaceCallSheetEntry]
}
struct WorkplaceCallSheetSnapshot: Codable, Equatable, Sendable {
    let sourceSHA256:String
    let scenes:[WorkplaceCallSheetScene]
}
struct WorkplaceCallSheetDraft: Codable, Equatable, Identifiable, Sendable {
    let dayID:String
    var source:WorkplaceCallSheetSnapshot
    var date:String? = nil
    var callTime = ""
    var shootingStart = ""
    var lunch = ""
    var wrap = ""
    var meetingPoint = ""
    var contacts = ""
    var notes = ""
    var sceneNotes:[String:String] = [:]
    var id:String { dayID }

    func validated(analysis:WorkplaceScreenplayAnalysis?) throws -> Self {
        guard UUID(uuidString:dayID) != nil,
              source.sourceSHA256.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil,
              analysis.map({$0.sourceSHA256 == source.sourceSHA256}) ?? true,
              source.scenes.count <= 1_000,Set(source.scenes.map(\.id)).count == source.scenes.count,
              source.scenes.reduce(0,{$0 + $1.entries.count}) <= 35_000,
              date.map({bounded($0,100)}) ?? true,
              [callTime,shootingStart,lunch,wrap].allSatisfy({bounded($0,100)}),
              bounded(meetingPoint,1_000),bounded(contacts,4_000),bounded(notes,4_000),
              sceneNotes.count <= 1_000,sceneNotes.allSatisfy({validSceneID($0.key) && bounded($0.value,2_000)}) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        var entryIDs = Set<String>()
        for scene in source.scenes {
            guard scene.sourcePage > 0,scene.sourcePage <= WorkplaceScreenplayDocument.maximumPages,scene.sourceLine > 0,
                  scene.id == "p\(scene.sourcePage)-l\(scene.sourceLine)",bounded(scene.number,50),
                  bounded(scene.heading,500),!scene.heading.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,
                  bounded(scene.synopsis,2_000),scene.entries.count <= 10_160 else { throw WorkplaceScreenplayModelError.invalidAnalysis }
            for entry in scene.entries {
                guard !entry.id.isEmpty,entry.id.count <= 100,entryIDs.insert(entry.id).inserted,
                      !entry.text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,bounded(entry.text,1_000),
                      entry.review != .rejected,entry.evidence.count <= 5,
                      entry.departmentID.map({UUID(uuidString:$0) != nil}) ?? true,
                      entry.departmentTitle.map({bounded($0,80) && !$0.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty}) ?? true,
                      (entry.departmentID == nil) == (entry.departmentTitle == nil) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                if entry.interpretation == nil {
                    guard entry.edited,entry.evidence.isEmpty else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                } else { guard !entry.evidence.isEmpty else { throw WorkplaceScreenplayModelError.invalidAnalysis } }
                for evidence in entry.evidence {
                    guard (1...WorkplaceScreenplayDocument.maximumPages).contains(evidence.page),
                          !evidence.quote.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,bounded(evidence.quote,1_200) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                }
            }
        }
        return self
    }
    private func bounded(_ value:String,_ maximum:Int)->Bool { value.count <= maximum && !value.contains("\0") }
    private func validSceneID(_ value:String)->Bool { value.range(of:"^p[1-9][0-9]*-l[1-9][0-9]*$",options:.regularExpression) != nil && value.count <= 40 }
}

extension WorkplaceScreenplayWorkspace {
    // Generate only absent, nonempty day proposals. Existing snapshots stay intact.
    mutating func generateMissingCallSheets(analysis:WorkplaceScreenplayAnalysis?) throws {
        guard days.contains(where:{!$0.sceneIDs.isEmpty}) else { return }
        var result = callSheets ?? []
        guard Set(result.map(\.dayID)).count == result.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        for day in days where !day.sceneIDs.isEmpty && !result.contains(where:{$0.dayID == day.id}) {
            result.append(try proposedCallSheet(dayID:day.id,analysis:analysis))
        }
        guard result.count <= 1_000 else { throw WorkplaceScreenplayModelError.tooLarge }
        for draft in result { _ = try draft.validated(analysis:analysis) }
        callSheets = result
    }
    func proposedCallSheet(dayID:String,analysis:WorkplaceScreenplayAnalysis?) throws -> WorkplaceCallSheetDraft {
        guard let analysis,let day = days.first(where:{$0.id == dayID}),UUID(uuidString:day.id) != nil,
              Set(day.sceneIDs).count == day.sceneIDs.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        let sourceScenes = Dictionary(analysis.scenes.map{($0.id,$0)},uniquingKeysWith:{first,_ in first})
        guard sourceScenes.count == analysis.scenes.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        var snapshots:[WorkplaceCallSheetScene] = []
        for id in day.sceneIDs {
            guard let original = sourceScenes[id] else { throw WorkplaceScreenplayModelError.invalidAnalysis }
            let edit = scene(original)
            var copied:[WorkplaceCallSheetEntry] = []
            for entry in entries(for:original) where entry.review != .rejected && !needsAssignment(entry:entry) {
                let department = entry.departmentID.flatMap { id in departments.first(where:{$0.id == id}) }
                guard entry.departmentID == nil || department != nil else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                copied.append(.init(id:entry.id,category:entry.category,text:entry.text,departmentID:entry.departmentID,departmentTitle:department?.title,review:entry.review,evidence:entry.evidence,interpretation:entry.interpretation,edited:entry.edited))
            }
            snapshots.append(.init(id:original.id,number:edit.number,heading:edit.heading,synopsis:edit.synopsis,sourcePage:original.sourcePage,sourceLine:original.sourceLine,entries:copied))
        }
        let source = WorkplaceCallSheetSnapshot(sourceSHA256:analysis.sourceSHA256,scenes:snapshots)
        var proposal = callSheets?.first(where:{$0.dayID == dayID}) ?? .init(dayID:dayID,source:source)
        proposal.source = source
        return try proposal.validated(analysis:analysis)
    }
    // An explicit user/caller action: only source content is refreshed.
    mutating func refreshCallSheet(dayID:String,analysis:WorkplaceScreenplayAnalysis?) throws {
        let proposal = try proposedCallSheet(dayID:dayID,analysis:analysis)
        var result = callSheets ?? []
        if let index = result.firstIndex(where:{$0.dayID == dayID}) { result[index] = proposal }
        else { result.append(proposal) }
        guard result.count <= 1_000,Set(result.map(\.dayID)).count == result.count else { throw WorkplaceScreenplayModelError.invalidAnalysis }
        for draft in result { _ = try draft.validated(analysis:analysis) }
        callSheets = result
    }
    func callSheetNeedsRefresh(dayID:String,analysis:WorkplaceScreenplayAnalysis?) -> Bool {
        guard let existing = callSheets?.first(where:{$0.dayID == dayID}),
              let proposal = try? proposedCallSheet(dayID:dayID,analysis:analysis) else { return true }
        return existing.source != proposal.source
    }
}
#endif

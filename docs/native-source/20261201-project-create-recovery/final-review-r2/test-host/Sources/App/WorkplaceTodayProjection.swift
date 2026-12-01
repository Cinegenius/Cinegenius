#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

// A local view selection, not a person assignment or an access decision. The
// caller loads the draft from the selected project's already scoped store.
struct WorkplaceTodaySelection:Codable,Equatable,Sendable {
    let sourceDraftID:UUID
    let sourceSHA256:String
    let dayID:String
    let departmentIDs:Set<String>

    func validated() throws -> Self {
        guard UUID(uuidString:dayID) != nil,sourceSHA256.utf8.count == 64,
              sourceSHA256.utf8.allSatisfy({(48...57).contains($0) || (97...102).contains($0)}),
              departmentIDs.count <= 100,departmentIDs.allSatisfy(Self.validDepartmentID) else { throw WorkplaceTodayProjection.Failure.invalidSelection }
        return self
    }
    fileprivate static func normalizedDepartmentID(_ value:String)->String { UUID(uuidString:value)?.uuidString ?? value }
    private static func validDepartmentID(_ value:String)->Bool {
        let bytes = Array(value.utf8)
        func alphanumeric(_ byte:UInt8)->Bool { (48...57).contains(byte) || (65...90).contains(byte) || (97...122).contains(byte) }
        guard (1...128).contains(bytes.count),let first = bytes.first,alphanumeric(first) else { return false }
        return bytes.allSatisfy { alphanumeric($0) || $0 == 46 || $0 == 95 || $0 == 45 }
    }
}

// Projection of one SAVED local day snapshot. No clock, parsing of prose,
// provider, publication, refresh or persistence occurs while constructing it.
struct WorkplaceTodayProjection:Equatable,Sendable {
    enum Failure:Error,Equatable,Sendable { case invalidSelection,sourceMismatch,missingCallSheet,invalidSource }
    enum Status:String,Equatable,Sendable { case draft,needsRefresh,removedDay }
    enum PersonalAssignment:String,Equatable,Sendable { case unassigned }
    struct Scene:Equatable,Identifiable,Sendable {
        let id:String
        let number:String
        let heading:String
        let synopsis:String
        let sourcePage:Int
        let sourceLine:Int
        let notes:String?
        let entries:[WorkplaceCallSheetEntry]
    }

    let sourceDraftID:UUID
    let sourceSHA256:String
    let dayID:String
    let sourceTitle:String
    // This is the imported source's label, never a fabricated Dispo version.
    let sourceVersion:String
    let draftRevision:Int
    let sourceUpdatedAt:Date
    let savedDateText:String?
    let departmentIDs:Set<String>
    let generalCall:String?
    let shootingStart:String?
    let lunch:String?
    let plannedShootingEnd:String?
    let meetingPoint:String?
    let contacts:String?
    let notes:String?
    let totalSceneCount:Int
    let scenes:[Scene]
    let needsRefresh:Bool
    let removedDay:Bool
    let status:Status
    let personalAssignment:PersonalAssignment
    let personalCall:String?
    let personalEnd:String?
    var isDraft:Bool { true }
    var requiresDepartmentSelection:Bool { departmentIDs.isEmpty }
    var matchingEntryCount:Int { scenes.reduce(0){$0+$1.entries.count} }

    static func make(draft:WorkplaceScreenplayDraft,dayID:String,departmentIDs:Set<String>) throws -> Self {
        try make(draft:draft,selection:.init(sourceDraftID:draft.id,sourceSHA256:draft.document.sha256,dayID:dayID,departmentIDs:departmentIDs))
    }
    static func make(draft:WorkplaceScreenplayDraft,selection:WorkplaceTodaySelection) throws -> Self {
        _ = try selection.validated()
        guard selection.sourceDraftID == draft.id,selection.sourceSHA256 == draft.document.sha256 else { throw Failure.sourceMismatch }
        let workspace = draft.workspace ?? .init()
        do {
            guard draft.revision >= 0,draft.updatedAt.timeIntervalSince1970.isFinite else { throw Failure.invalidSource }
            _ = try draft.document.validated()
            if let analysis = draft.analysis { _ = try analysis.validated(for:draft.document,allowReviewedEntries:true) }
            _ = try workspace.validated(analysis:draft.analysis)
        } catch { throw Failure.invalidSource }
        let dayUUID = UUID(uuidString:selection.dayID)!
        let matchingSheets = (workspace.callSheets ?? []).filter { UUID(uuidString:$0.dayID) == dayUUID }
        guard let sheet = matchingSheets.first else { throw Failure.missingCallSheet }
        guard matchingSheets.count == 1 else { throw Failure.invalidSource }
        guard sheet.source.sourceSHA256 == draft.document.sha256 else { throw Failure.sourceMismatch }
        // Edited headings/text remain edited. Validate only the retained source
        // anchors and quoted evidence, without inventing semantic certainty.
        var pages:[Int:String] = [:]
        for scene in sheet.source.scenes {
            guard (1...draft.document.pages.count).contains(scene.sourcePage),
                  scene.sourceLine <= WorkplaceScreenplayStructure.lines(draft.document.pages[scene.sourcePage-1].text).count else { throw Failure.invalidSource }
            for entry in scene.entries { for evidence in entry.evidence {
                guard (1...draft.document.pages.count).contains(evidence.page) else { throw Failure.invalidSource }
                if pages[evidence.page] == nil { pages[evidence.page] = normalized(draft.document.pages[evidence.page-1].text) }
                guard pages[evidence.page]?.contains(normalized(evidence.quote)) == true else { throw Failure.invalidSource }
            } }
        }
        let selected = Set(selection.departmentIDs.map(WorkplaceTodaySelection.normalizedDepartmentID))
        let scenes:[Scene] = sheet.source.scenes.compactMap { scene in
            let entries = scene.entries.filter { entry in
                let department = entry.departmentID ?? entry.category.departmentKey
                return selected.contains(WorkplaceTodaySelection.normalizedDepartmentID(department))
            }
            guard !entries.isEmpty else { return nil }
            return .init(id:scene.id,number:scene.number,heading:scene.heading,synopsis:scene.synopsis,sourcePage:scene.sourcePage,sourceLine:scene.sourceLine,notes:present(sheet.sceneNotes[scene.id]),entries:entries)
        }
        let currentDay = workspace.days.first { UUID(uuidString:$0.id) == dayUUID }
        let removed = currentDay == nil
        // Compare source snapshots using the actual workspace ID. UUID casing
        // alone must not masquerade as an edited plan or modify saved input.
        let changed = currentDay.map { day in
            (try? workspace.proposedCallSheet(dayID:day.id,analysis:draft.analysis).source) != sheet.source
        } ?? false
        return .init(sourceDraftID:draft.id,sourceSHA256:draft.document.sha256,dayID:sheet.dayID,sourceTitle:draft.displayTitle,sourceVersion:draft.displayVersion,
                     draftRevision:draft.revision,sourceUpdatedAt:draft.updatedAt,savedDateText:present(sheet.date),departmentIDs:selected,
                     generalCall:present(sheet.callTime),shootingStart:present(sheet.shootingStart),lunch:present(sheet.lunch),plannedShootingEnd:present(sheet.wrap),
                     meetingPoint:present(sheet.meetingPoint),contacts:present(sheet.contacts),notes:present(sheet.notes),totalSceneCount:sheet.source.scenes.count,scenes:scenes,
                     needsRefresh:changed,removedDay:removed,status:removed ? .removedDay : changed ? .needsRefresh : .draft,
                     personalAssignment:.unassigned,personalCall:nil,personalEnd:nil)
    }
    private static func present(_ value:String?)->String? {
        guard let value,!value.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else { return nil };return value
    }
    private static func normalized(_ value:String)->String { value.precomposedStringWithCanonicalMapping.split(whereSeparator:\.isWhitespace).joined(separator:" ") }
}
#endif

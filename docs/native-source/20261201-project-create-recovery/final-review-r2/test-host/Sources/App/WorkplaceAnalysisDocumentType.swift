#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

enum WorkplaceAnalysisDocumentType: String, Codable, CaseIterable, Sendable {
    case screenplay, callSheet, shootingSchedule, locationList, castList, crewList, availability, equipment, transport, other
    var titleKey:String { "wpAnalysisType" + rawValue.prefix(1).uppercased() + rawValue.dropFirst() }

    // Non-screenplay imports expose page/source units only. They do not infer
    // scenes, calls, identities, locations, availability or spreadsheet meanings.
    func structure(document:WorkplaceScreenplayDocument) throws -> WorkplaceScreenplayAnalysis {
        if self == .screenplay { return try WorkplaceScreenplayStructure.split(document:document) }
        _ = try document.validated()
        var units:[WorkplaceScreenplayScene] = []
        for page in document.pages {
            let lines = WorkplaceScreenplayStructure.lines(page.text)
            guard let index = lines.firstIndex(where:{!$0.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty}) else { continue }
            let heading = WorkplaceScreenplayStructure.pageHeading(lines[index])
            units.append(.init(id:"p\(page.number)-l\(index+1)",number:"",heading:heading,synopsis:"",sourcePage:page.number,sourceLine:index+1,entries:[]))
        }
        return try WorkplaceScreenplayAnalysis(sourceSHA256:document.sha256,scenes:units).validated(for:document)
    }
}
#endif

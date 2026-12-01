#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

enum WorkplaceScreenplayCategory: String, Codable, CaseIterable, Sendable {
    case director, cast, extras, costume, makeup, props, setDressing, locations, vehicles, animals
    case stunts, sfx, vfx, camera, lighting, sound, weather, timeOfDay, continuity, production, transport, other
    var titleKey: String { "wpScriptCategory" + rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
}
enum WorkplaceScreenplayInterpretation: String, Codable, CaseIterable, Sendable { case explicit, inferred }
enum WorkplaceScreenplayReview: String, Codable, CaseIterable, Sendable { case pending, accepted, rejected }
enum WorkplaceScreenplayModelError: Error, Equatable, Sendable {
    case invalidDocument, invalidAnalysis, sourceMismatch, invalidScene, invalidEvidence, unreviewedInputRequired, tooLarge
}

struct WorkplaceScreenplayPage: Codable, Equatable, Sendable {
    let number: Int
    let text: String
}
struct WorkplaceScreenplayDocument: Codable, Equatable, Identifiable, Sendable {
    let id: UUID
    let title: String
    let sha256: String
    let pages: [WorkplaceScreenplayPage]
    static let maximumPages = 500
    static let maximumTextCharacters = 1_500_000
    func validated() throws -> Self {
        guard !title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty, title.count <= 200,
              sha256.range(of:"^[a-f0-9]{64}$",options:.regularExpression) != nil,
              !pages.isEmpty, pages.count <= Self.maximumPages else { throw WorkplaceScreenplayModelError.invalidDocument }
        var count = 0
        for (offset,page) in pages.enumerated() {
            count += page.text.count
            guard page.number == offset + 1, page.text.count <= 100_000,
                  count <= Self.maximumTextCharacters, !page.text.contains("\0") else { throw WorkplaceScreenplayModelError.invalidDocument }
        }
        guard pages.contains(where:{!$0.text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty}) else { throw WorkplaceScreenplayModelError.invalidDocument }
        return self
    }
}
struct WorkplaceScreenplayEvidence: Codable, Equatable, Sendable {
    let page: Int
    let quote: String
}
struct WorkplaceScreenplayEntry: Codable, Equatable, Identifiable, Sendable {
    let id: String
    let category: WorkplaceScreenplayCategory
    let text: String
    let evidence: [WorkplaceScreenplayEvidence]
    let interpretation: WorkplaceScreenplayInterpretation
    var review: WorkplaceScreenplayReview
}
struct WorkplaceScreenplayScene: Codable, Equatable, Identifiable, Sendable {
    let id: String
    let number: String
    let heading: String
    var synopsis: String
    let sourcePage: Int
    let sourceLine: Int
    var entries: [WorkplaceScreenplayEntry]
}
struct WorkplaceScreenplayAnalysis: Codable, Equatable, Sendable {
    var schemaVersion = 1
    let sourceSHA256: String
    var scenes: [WorkplaceScreenplayScene]

    // The document hash binds all page/quote anchors to this exact imported source.
    // This verifies grounding, not semantic truth: even quoted AI results remain pending.
    func validated(for document:WorkplaceScreenplayDocument,allowReviewedEntries:Bool = false) throws -> Self {
        _ = try document.validated()
        guard schemaVersion == 1, sourceSHA256 == document.sha256 else { throw WorkplaceScreenplayModelError.sourceMismatch }
        guard scenes.count <= 1_000, scenes.reduce(0,{$0 + $1.entries.count}) <= 25_000 else { throw WorkplaceScreenplayModelError.tooLarge }
        var sceneIDs = Set<String>(), entryIDs = Set<String>()
        var previous = (page:0,line:0)
        for (index,scene) in scenes.enumerated() {
            guard (1...document.pages.count).contains(scene.sourcePage),scene.sourceLine > 0,
                  scene.id == "p\(scene.sourcePage)-l\(scene.sourceLine)",sceneIDs.insert(scene.id).inserted,
                  scene.sourcePage > previous.page || (scene.sourcePage == previous.page && scene.sourceLine > previous.line),
                  scene.number.count <= 50, !scene.heading.isEmpty, scene.heading.count <= 500,
                  scene.synopsis.count <= 2_000,scene.entries.count <= 160 else { throw WorkplaceScreenplayModelError.invalidScene }
            let lines = WorkplaceScreenplayStructure.lines(document.pages[scene.sourcePage-1].text)
            guard scene.sourceLine <= lines.count,
                  (normalized(lines[scene.sourceLine-1]) == normalized(scene.heading) ||
                   (scene.number.isEmpty && scene.heading == WorkplaceScreenplayStructure.pageHeading(lines[scene.sourceLine-1]))) else { throw WorkplaceScreenplayModelError.invalidScene }
            if !scene.number.isEmpty {
                let escaped = NSRegularExpression.escapedPattern(for:scene.number)
                let inHeading = scene.heading.range(of:"(?i)(?<![\\p{L}\\p{N}])"+escaped+"(?![\\p{L}\\p{N}])",options:.regularExpression) != nil
                guard inHeading || WorkplaceScreenplayStructure.adjacentNumber(in:lines,before:scene.sourceLine-1) == scene.number else { throw WorkplaceScreenplayModelError.invalidScene }
            }
            previous = (scene.sourcePage,scene.sourceLine)
            let next = index + 1 < scenes.count ? scenes[index+1] : nil
            for entry in scene.entries {
                guard !entry.id.isEmpty,entry.id.count <= 100,entryIDs.insert(entry.id).inserted,
                      !entry.text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,entry.text.count <= 1_000,
                      (1...5).contains(entry.evidence.count) else { throw WorkplaceScreenplayModelError.invalidAnalysis }
                if !allowReviewedEntries && entry.review != .pending { throw WorkplaceScreenplayModelError.unreviewedInputRequired }
                for evidence in entry.evidence {
                    guard (scene.sourcePage...document.pages.count).contains(evidence.page),
                          !evidence.quote.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,evidence.quote.count <= 1_200 else { throw WorkplaceScreenplayModelError.invalidEvidence }
                    if let next, evidence.page > next.sourcePage { throw WorkplaceScreenplayModelError.invalidEvidence }
                    let pageLines = WorkplaceScreenplayStructure.lines(document.pages[evidence.page-1].text)
                    let lower = evidence.page == scene.sourcePage ? scene.sourceLine-1 : 0
                    let upper = next?.sourcePage == evidence.page ? next!.sourceLine-1 : pageLines.count
                    guard lower <= upper,lower <= pageLines.count,upper <= pageLines.count else { throw WorkplaceScreenplayModelError.invalidEvidence }
                    let allowed = pageLines[lower..<upper].joined(separator:"\n")
                    guard normalized(allowed).contains(normalized(evidence.quote)) else { throw WorkplaceScreenplayModelError.invalidEvidence }
                }
            }
        }
        return self
    }
    static func decodeValidated(_ data:Data,for document:WorkplaceScreenplayDocument,allowReviewedEntries:Bool = false) throws -> Self {
        guard data.count <= 4 * 1024 * 1024 else { throw WorkplaceScreenplayModelError.tooLarge }
        return try JSONDecoder().decode(Self.self,from:data).validated(for:document,allowReviewedEntries:allowReviewedEntries)
    }
}

// Deliberately only a scene-heading splitter. It creates no cast, weather,
// costume, transport, resource quantities, dates or other semantic analysis.
enum WorkplaceScreenplayStructure {
    static func lines(_ text:String) -> [String] {
        text.replacingOccurrences(of:"\r\n",with:"\n").replacingOccurrences(of:"\r",with:"\n").components(separatedBy:"\n")
    }
    // Only the visible page label is shortened. Full source text and evidence
    // offsets remain unchanged, including long PDF table header lines.
    static func pageHeading(_ line:String)->String {
        let heading = line.trimmingCharacters(in:.whitespacesAndNewlines)
        guard heading.utf16.count > 500 else { return heading }
        var prefix = "",length = 0
        for scalar in heading.unicodeScalars {
            let text = String(scalar),count = text.utf16.count
            guard length + count <= 499 else { break }
            prefix += text;length += count
        }
        return prefix + "…"
    }
    private static let numberPattern = #"\d{1,4}[A-Za-z]?(?:[./-]\d+[A-Za-z]?)?"#
    private static let pairRegex = try? NSRegularExpression(pattern:#"^(\#(numberPattern))\s+(\#(numberPattern))$"#)
    private static let taggedRegex = try? NSRegularExpression(pattern:#"^(?:BILD|SZENE|SCENE)\s*[:.]?\s+(\#(numberPattern))\.?$"#,options:.caseInsensitive)
    // PDF text often places the matching left/right scene numbers on their own
    // line. A single bare number may be a page number and is never used here.
    static func adjacentNumber(in lines:[String],before headingIndex:Int)->String {
        guard headingIndex > 0,headingIndex <= lines.count else { return "" }
        var index = headingIndex-1
        if lines[index].trimmingCharacters(in:.whitespacesAndNewlines).isEmpty { index -= 1 }
        guard index >= 0 else { return "" }
        let candidate = lines[index].trimmingCharacters(in:.whitespacesAndNewlines)
        let range = NSRange(candidate.startIndex...,in:candidate)
        if let match = pairRegex?.firstMatch(in:candidate,range:range),
           let first = Range(match.range(at:1),in:candidate),let second = Range(match.range(at:2),in:candidate),
           candidate[first] == candidate[second] { return String(candidate[first]) }
        if let match = taggedRegex?.firstMatch(in:candidate,range:range),let number = Range(match.range(at:1),in:candidate) { return String(candidate[number]) }
        return ""
    }
    static func split(document:WorkplaceScreenplayDocument) throws -> WorkplaceScreenplayAnalysis {
        _ = try document.validated()
        let interior = #"(?:INT\.?|INNEN)"#,exterior = #"(?:EXT\.?|AUSSEN|AUẞEN)"#
        let setting = #"(?:\#(interior)\s*/\s*\#(exterior)|\#(exterior)\s*/\s*\#(interior)|\#(interior)|\#(exterior)|I\.?\s*/\s*A\.?)"#
        let pattern = #"^\s*(?:(?:BILD|SZENE|SCENE)\s+)?(?:(\#(numberPattern))\.?\s+)?\#(setting)(?:\s|[.:-])+\S.*$"#
        let regex = try NSRegularExpression(pattern:pattern,options:.caseInsensitive)
        let alternative = try NSRegularExpression(pattern:#"^(?:SERIES\s+OF\s+(?:FRAGMENTED\s+)?SHOTS|MONTAGE|INSERT)(?:$|(?:\s|[.:–—-])+\S.*$)"#,options:.caseInsensitive)
        var scenes:[WorkplaceScreenplayScene] = []
        for page in document.pages {
            let pageLines = lines(page.text)
            for (offset,line) in pageLines.enumerated() {
                let heading = line.trimmingCharacters(in:.whitespacesAndNewlines)
                guard heading.count <= 500 else { continue }
                let range = NSRange(heading.startIndex...,in:heading)
                let match = regex.firstMatch(in:heading,range:range)
                let special = alternative.firstMatch(in:heading,range:range) != nil
                guard match != nil || special else { continue }
                let adjacent = adjacentNumber(in:pageLines,before:offset)
                // Alternative production headings need an explicit adjacent
                // number marker; dialogue/action mentioning montage is no unit.
                guard match != nil || (!adjacent.isEmpty && special) else { continue }
                let number = match.flatMap { Range($0.range(at:1),in:heading) }.map { String(heading[$0]) } ?? adjacent
                scenes.append(.init(id:"p\(page.number)-l\(offset+1)",number:number,heading:heading,synopsis:"",sourcePage:page.number,sourceLine:offset+1,entries:[]))
                guard scenes.count <= 1_000 else { throw WorkplaceScreenplayModelError.tooLarge }
            }
        }
        return try WorkplaceScreenplayAnalysis(sourceSHA256:document.sha256,scenes:scenes).validated(for:document)
    }
}
private func normalized(_ value:String) -> String {
    value.precomposedStringWithCanonicalMapping.split(whereSeparator:{$0.isWhitespace}).joined(separator:" ")
}

// Unknown keys and enum values are rejected instead of silently widening the API contract.
private struct WorkplaceScreenplayAnyKey: CodingKey {
    let stringValue:String
    var intValue:Int? { nil }
    init?(stringValue:String) { self.stringValue = stringValue }
    init?(intValue:Int) { return nil }
}
private func screenplayKeys(_ decoder:Decoder,_ allowed:[String]) throws {
    let keys = try decoder.container(keyedBy:WorkplaceScreenplayAnyKey.self).allKeys
    if let invalid = keys.first(where:{!allowed.contains($0.stringValue)}) {
        throw DecodingError.dataCorrupted(.init(codingPath:decoder.codingPath+[invalid],debugDescription:"Unknown screenplay field"))
    }
}
extension WorkplaceScreenplayPage {
    enum CodingKeys:String,CodingKey { case number,text }
    init(from decoder:Decoder) throws { try screenplayKeys(decoder,["number","text"]);let c = try decoder.container(keyedBy:CodingKeys.self);number = try c.decode(Int.self,forKey:.number);text = try c.decode(String.self,forKey:.text) }
}
extension WorkplaceScreenplayDocument {
    enum CodingKeys:String,CodingKey { case id,title,sha256,pages }
    init(from decoder:Decoder) throws { try screenplayKeys(decoder,["id","title","sha256","pages"]);let c = try decoder.container(keyedBy:CodingKeys.self);id = try c.decode(UUID.self,forKey:.id);title = try c.decode(String.self,forKey:.title);sha256 = try c.decode(String.self,forKey:.sha256);pages = try c.decode([WorkplaceScreenplayPage].self,forKey:.pages) }
}
extension WorkplaceScreenplayEvidence {
    enum CodingKeys:String,CodingKey { case page,quote }
    init(from decoder:Decoder) throws { try screenplayKeys(decoder,["page","quote"]);let c = try decoder.container(keyedBy:CodingKeys.self);page = try c.decode(Int.self,forKey:.page);quote = try c.decode(String.self,forKey:.quote) }
}
extension WorkplaceScreenplayEntry {
    enum CodingKeys:String,CodingKey { case id,category,text,evidence,interpretation,review }
    init(from decoder:Decoder) throws { try screenplayKeys(decoder,["id","category","text","evidence","interpretation","review"]);let c = try decoder.container(keyedBy:CodingKeys.self);id = try c.decode(String.self,forKey:.id);category = try c.decode(WorkplaceScreenplayCategory.self,forKey:.category);text = try c.decode(String.self,forKey:.text);evidence = try c.decode([WorkplaceScreenplayEvidence].self,forKey:.evidence);interpretation = try c.decode(WorkplaceScreenplayInterpretation.self,forKey:.interpretation);review = try c.decode(WorkplaceScreenplayReview.self,forKey:.review) }
}
extension WorkplaceScreenplayScene {
    enum CodingKeys:String,CodingKey { case id,number,heading,synopsis,sourcePage,sourceLine,entries }
    init(from decoder:Decoder) throws { try screenplayKeys(decoder,["id","number","heading","synopsis","sourcePage","sourceLine","entries"]);let c = try decoder.container(keyedBy:CodingKeys.self);id = try c.decode(String.self,forKey:.id);number = try c.decode(String.self,forKey:.number);heading = try c.decode(String.self,forKey:.heading);synopsis = try c.decode(String.self,forKey:.synopsis);sourcePage = try c.decode(Int.self,forKey:.sourcePage);sourceLine = try c.decode(Int.self,forKey:.sourceLine);entries = try c.decode([WorkplaceScreenplayEntry].self,forKey:.entries) }
}
extension WorkplaceScreenplayAnalysis {
    enum CodingKeys:String,CodingKey { case schemaVersion,sourceSHA256,scenes }
    init(from decoder:Decoder) throws { try screenplayKeys(decoder,["schemaVersion","sourceSHA256","scenes"]);let c = try decoder.container(keyedBy:CodingKeys.self);schemaVersion = try c.decode(Int.self,forKey:.schemaVersion);sourceSHA256 = try c.decode(String.self,forKey:.sourceSHA256);scenes = try c.decode([WorkplaceScreenplayScene].self,forKey:.scenes) }
}
#endif

#if (CINEGENIUS_WORKSPACE || (DEBUG && (targetEnvironment(simulator) || SCREENPLAY_MODEL_TESTS || CINEGENIUS_DEVICE_PREVIEW)))
import Foundation

enum WorkplaceSchedulePublicationKind: String, Codable, CaseIterable, Sendable {
    case chronological, working
}

// One last explicitly prepared export per kind, separate from editable document
// revisions. A content fingerprint must exclude this version and its timestamp.
struct WorkplaceSchedulePublication: Codable, Equatable, Sendable {
    let kind: WorkplaceSchedulePublicationKind
    let major: Int
    let minor: Int
    let contentFingerprint: String
    let createdAt: Date

    var version: String { "\(major).\(minor)" }

    func validated() throws -> Self {
        guard major >= 1, minor >= 0, Self.validFingerprint(contentFingerprint),
              createdAt.timeIntervalSince1970.isFinite else {
            throw WorkplaceScreenplayModelError.invalidAnalysis
        }
        return self
    }

    // Pure calculation. The caller persists this only after preparing a shared
    // export successfully; viewing or editing a plan cannot advance a version.
    func next(fingerprint: String, now: Date) throws -> Self {
        _ = try validated()
        guard Self.validFingerprint(fingerprint), now.timeIntervalSince1970.isFinite else {
            throw WorkplaceScreenplayModelError.invalidAnalysis
        }
        guard fingerprint != contentFingerprint else { return self }
        guard minor < Int.max else { throw WorkplaceScreenplayModelError.tooLarge }
        return Self(kind:kind,major:major,minor:minor + 1,contentFingerprint:fingerprint,createdAt:now)
    }

    static func validateCollection(_ publications: [Self]?) throws {
        guard let publications else { return }
        guard publications.count <= WorkplaceSchedulePublicationKind.allCases.count,
              Set(publications.map(\.kind)).count == publications.count else {
            throw WorkplaceScreenplayModelError.invalidAnalysis
        }
        for publication in publications { _ = try publication.validated() }
    }

    private static func validFingerprint(_ value: String) -> Bool {
        value.utf8.count == 64 && value.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
    }
}

extension WorkplaceScreenplayWorkspace {
    func schedulePublication(for kind: WorkplaceSchedulePublicationKind) -> WorkplaceSchedulePublication? {
        schedulePublications?.first { $0.kind == kind }
    }

    func nextSchedulePublication(kind: WorkplaceSchedulePublicationKind, fingerprint: String, now: Date) throws -> WorkplaceSchedulePublication {
        try WorkplaceSchedulePublication.validateCollection(schedulePublications)
        if let existing = schedulePublication(for:kind) {
            return try existing.next(fingerprint:fingerprint,now:now)
        }
        return try WorkplaceSchedulePublication(kind:kind,major:1,minor:0,contentFingerprint:fingerprint,createdAt:now).validated()
    }
}
#endif

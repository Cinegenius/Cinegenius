import Foundation
import Combine
/// Compile-only UI/localization boundary, never an authorization or storage stub.
/// These15behavioral tests do not call formatting; accidental use fails closed.
@MainActor final class ScannerStrings:ObservableObject {
    func text(_ key:String,_ values:[String:String]=[:])->String {preconditionFailure("Localization is outside this Foundation host: \(key)")}
}

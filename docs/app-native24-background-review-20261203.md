# Native24: Hintergrund unter den gemeinsamen Leisten

Der tatsächliche Native23-Fehlerbefund umfasst zwei getrennte Fehler. Die globale Covered-Ausblendung ist durch die [enge Webkorrektur](app-shared-shell-covered-fix-20261203.md) behoben. Der schwarze native Hintergrundrand benötigt einen eigenen Nachfolger; dieser Bericht dokumentiert ausschließlich dessen Quellen- und Belegnachlese. Keine neue Installation oder physische Abnahme.

## Enger Quellumfang

Alle52 Originalnutzdateien plus Manifest unverändert archiviert; Manifest SHA256 `2fbb81fd6df5e253922640cb103c044d063c74abfd2952e0e88cc7becae1953a`. Die 492 Basisdateien stimmen exakt mit der geprüften Native23-Map überein. Funktional ändern sich nur `WorkplaceEntry.swift` und `WorkplaceViews.swift`,490 Dateien unverändert. Beide vollständigen Patches unabhängig im Speicher gegen die mitgelieferten vollständigen Originale rekonstruiert. Funktionale Map `a481cc61fdfe7a288e320eda499abf93f15f493d04ddcf9626c9f08d12e188c8`; die separate 24-Archivmap hat zusätzlich ausschließlich die zwei Versionsdateien geändert. Vollständiger Archivabschluss bleibt ein eigener späterer Nachweis.

Der Host reicht sein bestehendes Insetsobjekt nur beim gemeinsamen Shellmodus an einen zusätzlichen optionalen Parameter mit Default `nil` weiter. Der bisherige beobachtende Padding-/Accessibility-Modifikator liegt jetzt direkt hinter dem NavigationStack und vor `workplaceScreenBackground`. Dadurch malt der bereits vorhandene Hintergrund über das gepolsterte äußere Fenster, während der interaktive Inhalt zwischen den Leisten bleibt. Der äußere Host umschließt nicht mehr die bereits gemalte Gesamtfläche mit Padding. Alte Aufrufer behalten über `nil` ihr Verhalten. Coordinator, JavaScript, Konto-/Session-/Journalprüfungen, Kataloge und Palette bleiben unverändert. Keine konkreten blockierenden Befunde in diesem engen Quellumfang.

## Tatsächlicher Mac-Prüfumfang

Jeweils elf Before-/After-Harnesseingaben unabhängig byte-/hashgeprüft, einschließlich vollständiger Produktbindungen von Entry, Views und AppDelegate. Coordinator/JS entsprechen Native23. Vollständige ursprüngliche Hintergrundtypen, geschlossene Palette und neuer Wrapper wurden exakt aus den Originaldateien in denProbe übernommen; kein nachgezeichneter Ersatzhintergrund.

Beide Mac-Baulogs belegen Exit 0/BUILD SUCCEEDED und unveränderte Eingaben. Der tatsächlicheUIKit-Composite vor der Korrektur scheitert an beiden Randproben mit RGB 0/0/0. Nachher bestehen 107 Assertions: alle 104 bisherigen R13-Assertions sind namentlich und in ihrer Reihenfolge erhalten, dazu drei Randprüfungen über drei echte WK-Umhängungen. Die getrennte Korrektur von Testnamen und Bilddateinamen ändert weder Pixelbedingung noch Geometrie; ursprünglicher Fehlbeleg erhalten. 107 ersetzt 104, nicht addieren.

Der vollständige UIKit-Composite wurde angesehen. Die reservierten Ränder sind nun gemalt; der synthetische NavigationStack kann weiterhin seine Plattformfüllung zeigen. Das belegt die Randbemalung und Geometrie, **keine vollständige Farbkontinuität des echtenWork-Bereichs**. Root/Konto/Workkörper bleiben kontrollierte Ersatzstellen; Testbundle verwendet Default Mauve. Kein Lesen von privaten Geräteeinstellungen oder Kundendaten, kein übertragener Nutzerscreenshot. Echte Anmeldung, Cloud, iPhonebedienung und manuelle VoiceOver-Abnahme bleiben offen.

Linux hat keine Apple-Kompilierung ausgeführt. Die Mac-Originalnachweise wurden unabhängig gebunden und als Quelle gelesen; keine neue Browsermatrix für unverändertes JavaScript. Vollständiger signierter 24-Archivabschluss und spätere Installation sind getrennte Freigabeschritte; die frühere Home-Bestätigung gilt nach der Nutzerbedienung nicht für ein weiteres Update.

Originale: `/srv/cinegenius/handoffs/20261203-app-shared-shell/native24-source-review-r1/`. Eigener Beleg: `/srv/cinegenius/handoffs/20261203-app-shared-shell/server-native24-source-review-r1/receipt.safe.json`, SHA256 `ebd13fdff11a785ba1f0d23d54abfd2b9f2f9827fa0f301050bd8b6dcf52ef3f`. Keine native Patchanwendung auf die Serverquellen, Geräteaktion, Schema-/Schalteränderung oder native Veröffentlichung.

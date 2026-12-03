# Gemeinsame App-Leisten für Work – Web-Anschluss

Stand: 3. Dezember 2026. Unveröffentlicht auf `codex/app-shared-shell-20261203`, Basis `c94c569959b5350e3b256834adf82c9694fd4aad`. Mac führt den nativen Nachfolger aufgrund der direkten Fortsetzung „dann bau weiter“; daraus folgt keine neue Veröffentlichung oder Geräteinstallation.

## Problem und Umfang

Native22 ist separat installiert, seine nachgebauten Work-Leisten unterscheiden sich sichtbar von News. Der Nachfolger soll dieselbe bestehende Root-WKWebView für originale React-Leisten über dem nativen Work-Inhalt verwenden. Dieser Webanteil liefert nur den engen Dock-Anschluss. Er baut weder einen zweiten Header noch ein natives Profilmenü und greift auf keine Profilbilder oder Kontodaten zu.

Zwei Funktionsdateien: `components/app/NativeAppBottomNav.tsx` und der neue Helfer `lib/native-workspace-shared-shell.ts`. Zwei Testdateien: neuer Helfertest und ergänzte tatsächliche Helferimporte im vorhandenen Gesten-Testadapter. Keine CSS-, Backend-, Sprachkatalog- oder Swiftänderung. Alle 17 Kataloge bleiben unverändert; es gibt keine neue 17-Sprachen-Bedienbehauptung.

## Vertrag

- Das aktualisierte Dock trägt `data-native-shared-shell-router="v1"` als additive Fähigkeit. Native verlangt diese Kennzeichnung zusätzlich zur bereits vorhandenen tatsächlich gesetzten Gestenbereitschaft und seinen aktuellen Quellprüfungen. Das statische Attribut allein ist kein Hydrations-, Identitäts- oder Freigabenachweis; alte Docks ohne neuen Hook müssen geschlossen abgelehnt werden.
- Aktiv nur im HTTPS-Hauptframe, bei vorhandenem Appdarstellungsmarker, `data-cg-native-shared-shell="v1"` und callable `window.webkit.messageHandlers.cinegeniusSharedShell.postMessage`. Diese Fähigkeit ist allein Präsentation, keine Identität oder Berechtigung. SSR-Snapshot ist false.
- Native setzt und entfernt den Marker; der Webhelfer beobachtet ihn und den Appdarstellungsmarker. Unmount entfernt nur seinen Observer. Native Handlerwechsel müssen den Marker entsprechend entwerten; ohne Marker keine Aktivierung.
- Solange aktiv, markiert das vorhandene Dock Work. Ein vorhandener vertrauenswürdiger Dock-Bedienweg dispatcht synchron das abbrechbare Window-Ereignis `cinegenius:native-workspace-area-request`. Detail ist ausschließlich einer der fünf bestehenden Bereichsstrings; keine Objekte, URLs, Tokens oder privaten Nutztexte.
- `preventDefault()` bedeutet nur, dass native den Wunsch übernommen hat. Ohne Übernahme laufen der bestehende Form-Verlassensschutz und Router-/Workweg unverändert. Kein neuer allgemeiner Navigationsaufruf und kein Replay-Bypass.
- Native muss vor dem tatsächlichen Wechsel die Team-Entwurfsentscheidung und frische Quell-/Konto-/Szenen-/Generationsprüfung abschließen. Erst anschließend den Marker entfernen und den bisherigen Vier-Bereiche-Vertrag `cinegenius:native-area-navigation` wiedergeben. Web genehmigt kein Verlassen.
- Die Root-WebView bleibt auf dem Community-Dokument. `/work/teams` und Profileinrichtung besitzen besondere AppChrome-Wege und sind kein Ersatz für diesen Root-Vertrag. Team-Inhalt bleibt getrennt. Darstellung/Geometrie sind kein Berechtigungsnachweis.

## Nachweise

Belegwurzel: `/srv/cinegenius/handoffs/20261203-app-shared-shell/`.

| Prüfung | Tatsächlicher Umfang |
| --- | --- |
| Gezielte Node-Suite | 20 bestanden: Helfer, Community-Vertrag, Navigation, Gesten. `web-r1/unit.log` |
| Browser | 96 Assertions, sechs Kombinationen Chromium/WebKit × 320/393/1280px. Original React-Dock/Helfer/CSS, simulierte native Handler/Router/Formgate. `web-r1/browser-results.json` |
| Design | 22 bestanden, `web-r1/design.log` |
| ESLint | Beide Produktdateien, Exit0 beobachtet |
| TypeScript | Gesamtes Projekt, `--noEmit --incremental false`, 4GB Heap, Exit0 beobachtet. `web-r1/typecheck.log` ist bei Erfolg leer |
| Inline-R3 | Zwei Browser bei393×852: gleiche DOM-Knoten/Geometrie/Descriptor vor Work und nach Rückkehr, geladenes Testbild, sieben Profilaktionen/sieben Palettenoptionen, keine Seitenfehler oder externen Requests |

Browserfälle enthalten fünf Touch-Bereiche, Enter, horizontale Geste, vertikalen Abbruch, modal blockierten Weg, fehlende Übernahme/Handler, bestehenden blockierten Formwechsel, Markerentfernung mit altem Community-Replay, echte Browser-Zurück-Navigation sowie Unmount. Vorbereitungsfehler der Testhülle (fehlender FormDraft-Alias; WebKit ohne vorhandene Hostbibliotheken) wurden nur in der Hülle/Prozessumgebung korrigiert; keine Produktfreigabe daraus. Vorhandenes Browserumgebungsskript verwendet, keine Pakete installiert.

Kein neuer vollständiger Next-Produktionsbau. TypeScript wurde nicht mit einer vorher/nachher gebundenen Gesamteingabekarte gestartet; die Schlussquellkarte ist eine abschließende Bindung, kein nachträglich erfundener vollständiger Buildnachweis. Mac muss seine native Integration mit eigenem SDK-/UIKit-/WK-Nachweis abschließen. Vor Veröffentlichung vollständiger Bau am tatsächlichen kombinierten Kandidaten und übliche saubere Hauptstand-/Projektidentitäts-/Releaseprüfungen.

## Inline-Fixture für die echte Mac-WKProbe

`wk-fixture-r3/fixture.html`,2297207Bytes, SHA256 `cec898c1774ae3560d10dda3ed5a1af99a98bb5bc902aca2cfa439c684307148`.
`inputs.json` SHA256 `bc1cd07ebdfc6ef024864563c22839906a69a2311a821dcc46acccee6ad28fb5`.

Alle JS/CSS/SVG-Bytes inline, CSP `connect-src none`; keine externen Ressourcen. Originale `NativeAppNavbar`, `NativeAppBottomNav`, `NativeProfileContract`, `NativeAppBackgroundPicker` und tatsächliche Hilfsmodule/CSS. Synthetisch: Identität, eigenes SVG-Bild, Router, Formgate, Inbox und Such-/Menüinhalt. Minimale Test-CSS-Grundlage statt vollständigem Produktions-AppChrome/Navbarcontroller. Realer MediaImage-/Clerk-/APIweg nicht geprüft.

R1 bleibt unverändert als Vorbeleg. R2 korrigiert nur den künstlichen Avatarwrapper gemäß Produktion. R3 übernimmt zusätzlich `createRoot(document.body)` und `main.site-main.fixture-content`; Body-Direktheader und Hauptfläche sind tatsächlich selektorgetestet. Das lockert keinen nativen Produktselektor. `cgFixture.installHostStubs()` überschreibt keine vorhandenen WK-Handler. `cgFixture.patch`, `setShared`, `claim`, `blocked` und Ereignisliste dienen ausschließlich der kontrollierten Hülle. In R3 sind alle Originalmenüaktionen erhalten.

`wk-fixture-r3/verification.json` und Screenshots belegen Browser-Komponentenverhalten. Sie beweisen keine echte UIKit-Umbettung, Touchweiterleitung an native Inhalte, Anmeldung, Kontowechsel, Kamera, Teamdatei oder iPhone-Bedienung.

## Status und getrennte Arbeit

Dieser Anschluss ist nicht veröffentlicht und wurde nicht auf ein Gerät installiert. Bestehende native Funktionen unverändert. Der zuvor veröffentlichte App-Projekt-/Profilserverstand ist getrennt belegt. Team-/Account-Löschung bleibt bis zum vollständigen Betriebs-/Anbieter-/Wiederherstellungsnachweis unaktiviert; keine Löschsperren gelockert. Nutzerentscheidung bleibt: kein Produkt-Papierkorb, kein Wiederauftauchen gelöschter Teaminhalte, private Meins-Originale erhalten. Keine Aussage über sofortige Entfernung aller Anbieterrestkopien.

## Additive Routerfähigkeit – R4

Die echte Mac-WK-Gegenprobe benötigt zusätzlich die eindeutige Hookfähigkeit. Nach dem gesicherten Erststand `4ddf38a0` erhält das aktualisierte `nav` deshalb `data-native-shared-shell-router="v1"`. Das statische Attribut allein ist keine Hydrationsbereitschaft: Native verlangt weiterhin die bestehende tatsächliche Gestenbereitschaft und alle aktuellen Quellen-/Konto-/Szenenprüfungen. Alte Docks ohne Hook werden nicht übernommen. Keine API oder Berechtigung ergänzt.

20 gezielte Fälle erneut bestanden (einschließlich statischem Fähigkeitsattribut und weiterhin fehlendem serverseitigem Gestenbereitschaftsmarker), ESLint erneut Exit0. Inline-R4 mit beiden erforderlichen Markern in Chromium und WebKit erneut geprüft, alle bisherigen zwei Fixtureabläufe bestanden. Die96 breiteren Browserprüfungen,22 Designfälle und vollständige TypeScript-Prüfung stammen vom Erststand; dieser Nachtrag ändert Produktcode allein um ein additives nav-Attribut.

Aktuelle Mac-Fixture: `wk-fixture-r4/fixture.html`,2297252Bytes, SHA256 `ad6e446156c0b6b2352ffecffbda98eb7709c243a3d45f0ba3bef23b7cfcd1c6`; `inputs.json` SHA256 `1f6cb4f85d3e46e858aff2d10f74f987afa72b19448c70c4bfd066a0098fe9c7`. R1–R3 unverändert erhalten. Keine tatsächliche UIKit-/Geräteabnahme aus diesen Browserläufen, keine Veröffentlichung.

## Ausschließlich Testdatenkorrektur – R5

Die Mac-WK-Gegenprobe lehnt die künstliche Konto-ID `user_synthetic_shell` wegen des zweiten Unterstrichs unter dem bestehenden nativen Format `^user_[A-Za-z0-9]{1,128}$` korrekt ab. Der Produktvertrag wird nicht gelockert. Fixture-R5 ersetzt allein diese Test-ID durch `user_SyntheticShell`; der vollständige HTML-Bytevergleich gegenR4 bestätigt genau diese eine Substitution. Alle Produkt-/Abhängigkeitseingaben unverändert zu `6b9a9c69`.

Aktuelle Datei: `/srv/cinegenius/handoffs/20261203-app-shared-shell/wk-fixture-r5/fixture.html`,2297251Bytes,SHA256 `ac55919717b25a39766eb1a9f08afcacb1b982d429b3444cd8a6cba5eaebb961`; `inputs.json` SHA256 `81639b6b04bb7b5261059a6995e16e0b66890c0dde3fe61e021c71a10aa8f347`. `correction.safe.json` bindet den genauen Testadapterunterschied. R1–R4 bleiben unverändert.

Beide ursprünglichen Chromium-/WebKit-Komponentenabläufe erneut bestanden, zusätzlich tatsächlich gerenderte Descriptor-Konto-ID auf exakten Wert und natives Format geprüft. Kein echter Konto-/Clerk-/UIKit-/Gerätetest; keine Änderung von Produktquellen, Konto-Policy oder Veröffentlichungsstatus. Vorige React-Tests beweisen dieses strengere native ID-Format nicht nachträglich.

## Nativer R2-Nachfolger unabhängig nachgelesen – finaler SDK offen

Nach menschlicher Pause und ausdrücklicher Fortsetzung vollständig am unveränderten Paket weitergearbeitet.101Originalpayloads geprüft, Manifest `c758177f27d9d5ca0742b7772c70a96f55197d189e525badf3a81cc7f4e4b69d`,492Quellmap `7d0688799527f9223019b10ecfb6c75cf77e0364e538256c00eabc11bc7f527f`. Alle41Deltas gegen archivierteNative22Basis489 unabhängig imSpeicher rekonstruiert. Keine Anwendung nativer Quellen auf den Server.

R1 verlor bei einem Fehler nach dem JS-Wiederaufnehmen die neue Bindung; dessen tatsächlicher JS-Gegenfall und native Quellursache bleiben archiviert. R2 behebt dies mit stabilem Eigentum, frischen Aktionsepochen, Dokument-ID und gemeinsamer steigender Operationsfolge. Der native Rückweg verlangt bestätigte Bereinigung sowie aktuelle Quell-/Konto-/Szenen-/Operationsbedingungen. Späte alte Releasewirkungen dürfen keine neue Epoch abbauen. Team-/Journal-/Serververträge bleiben unverändert.

80eigene Chromium-/WebKitfälle bestanden. Zusätzlich98tatsächliche Mac-UIKit-/WK-Harnessassertions mit vollständigen acht Baueingaben gebunden; Coordinator/JS/OriginPolicy genauProdukt, originaleReact-R5-Fixture bytegleich. Die reale Postenter-/Vorcontinuation-Unterbrechung und verspätete Cleanupwirkung/ACK nach frischem Rebind sind im Harness enthalten. Root/Konto/Workbody dort kontrollierte Adapter; keine echte Anmeldung oder physische iPhone-Abnahme. Kein unabhängigesUIKit-Ausführen aufLinux. Die Quellnachlese findet keinen weiteren konkreten blockierenden Befund; der ursprünglicheR1Fehler ist im geprüften Umfang geschlossen.

Belege `/srv/cinegenius/handoffs/20261203-app-shared-shell/server-review-r2/`, insbesondere `review.md`, `receipt.safe.json`, `source-verification.safe.json`, Browseroriginale; empfangeneMac-Originale unter `native-review-r2-source/`. SDK-Startmanifest entspricht exakt492Quellen, sein finaler Abschlussbeleg steht noch aus. Kein neuer signierterBuild, kein Livegang und keine Installation. Native22 bleibt mit vorher beanstandeter Oberfläche der letzte Installationsstand.

# Gemeinsame Leisten nach dem Work-Wechsel erhalten

## Status

Enger Web-Kandidat auf dem frisch bestätigten Hauptstand `d597facc3541b091171cb734b92a2a3b6e14fa14`, **nicht veröffentlicht**. Eine Produktdatei: `app/globals.css`, eine zusätzliche Selektorbedingung und der zugehörige Kommentar. Schnittstellen, Ereignisse, Kontoprüfungen, Sprache, native Quellen, Datenbank und Schalter unverändert. Der veröffentlichte Webstand bleibt Runtime `4da01700`.

Native **1.0(23)** ist inzwischen tatsächlich installiert und normal gestartet. Markus hat anschließend den Work-Wechsel beanstandet: Work-Inhalt sichtbar, Kopf und Dock fehlen, reservierte Bänder schwarz. **Die physische Abnahme ist damit fehlgeschlagen.** Ein weiterer Kandidat oder Browserbild ersetzt sie nicht. Die native Ausdehnung des Hintergrunds unter die gemeinsamen Glasleisten untersucht der Mac-Root getrennt; dieser CSS-Kandidat korrigiert die Sichtbarkeit der Leisten.

## Ursache und Änderung

Die bestehende globale Regel blendet bei `data-native-workspace-covered` Kopf und Dock mit `visibility:hidden` und `pointer-events:none` aus. Das erhält deren Geometrie. Der tatsächliche Native23-Einstieg ruft nach erfolgreichem Shared-Shell-Mount weiterhin `workPresentedScript` auf und setzt genau diesen Marker. Die ursprüngliche Regel stammt aus dem Ablauf mit eigenständigen nativen Leisten; mit den wiederverwendeten Web-Leisten trifft sie jetzt die sichtbaren Originale.

Die Ausblendung gilt im Kandidaten nur noch, wenn **kein** `data-cg-native-shared-shell="v1"` aktiv ist. Ältere App-Versionen behalten die bisherige Ausblendung. Marker und Presented-/Dismissed-Ereignisse bleiben vollständig erhalten: Nachrichtenleser, Projektabrufe, Smart, Boot-Bereitschaft und Gesten verwenden sie weiterhin für ihre jeweiligen Unterbrechungen. Der Marker ist keine Berechtigung. Native Konto-, Sitzungs-, Revisions- und Herkunftsprüfungen bleiben unverändert.

Die frühere R5-Komponentenprüfung enthielt die globale Ausblendregel nicht; der kontrollierte native Root-Ersatz führte die tatsächliche Finalisierung nicht aus. Auch die bisherigen Liveprüfungen simulierten Ereignis und Shared-Marker getrennt. Deshalb konnten diese Prüfungen bestehen, obwohl der reale Übergang fehlschlug. Künftige Prüfungen dieser Strecke müssen vollständige globale CSS, originale Finalisierung und gemeinsamen Hostzustand zusammen ausführen.

## Tatsächliche Nachweise

- Vollständiger konfigurierter Next-/TypeScript-/Seitenbau erfolgreich in **104,556 Sekunden**. Alle **1837** Eingaben vor/nach identisch; gegenüber dem frischen Hauptstand ausschließlich `app/globals.css` verändert. Das im Browser geprüfte kompilierte CSS ist bytegleich zum abgeschlossenen Bau.
- **52** gezielte Nodefälle bestanden; gemeinsame Designprüfung bestanden. Alle **17** Kataloge mit **12367** Schlüsseln geprüft, keine neuen Texte oder Katalogänderungen.
- **Acht Vorher-/Nachher-Konfigurationen**: Chromium/WebKit, jeweils 320 und 393 px, veröffentlichte Regel und Selektorkandidat. Tatsächlicher `AppChrome`, `Navbar`-Controller, `BottomNav`, native Leisten, Profilvertrag, `MediaImage`, Navigationskontext, Boot- und Inhaltsbereich laufen als Originalmodule. Vollständige veröffentlichte globale CSS plus unverändertes Shared-Shell-JavaScript und aus der vollständigen Native23-Quelldatei extrahiertes Presented-/Dismissed-Skript reproduzieren die verschwundenen Leisten. Mit der einzigen Selektoränderung bleiben sie sichtbar; Geometrie bleibt gleich. Legacy-Covered, Markerentzug bei weiter gesetztem Covered, Dismiss/Reenter und Kontowechsel geprüft.
- **32 zusätzliche Abläufe** am tatsächlich neu kompilierten CSS: Portrait geladen, innere Kopf-Navigation/Dock und Touchflächen sichtbar, mindestens 44×44 px und per Hit-Test erreichbar; alle sieben Profilaktionen und fünf Tabs mit echten Browser-Taps an die unveränderte native Brücke übergeben. Keine vorgezogene Navigation oder Abmeldung. Konto-, Sitzungs-, Sprach-, Profilrevisionswechsel, Hidden/Visible, Freeze und Pagehide entwerten die Bindung; eine frische Bindung bleibt erforderlich. Die äußere Headerhülle hat weiterhin absichtlich `pointer-events:none`; ihre tatsächlichen Bedienelemente haben `auto`.
- Der erste 32er-Nachlauf bestand 28 Fälle. Vier Testeingaben änderten irrtümlich den Clerk-Vornamen, obwohl der echte Navbar korrekt den geladenen Profilnamen verwendet. Der korrigierte Nachlauf löst das originale kontogebundene `cinegenius:profile-updated` aus; alle vier bestehen. Originalharness, Fehlbelege und Korrektur bleiben erhalten. Das ergibt 32 geprüfte Abläufe, keine zusätzlichen 36 Fälle.
- Browser-Plugin nicht verfügbar; bereits installiertes Playwright verwendet. Der erste reine Komponentenlauf startete WebKit ohne vorhandenen Bibliothekspfad nicht; nach Einbindung der bestehenden Browserumgebung bestand WebKit. Keine Installation neuer Pakete und keine Lockerung von TLS. Der erweiterte Controllerlauf verwendete diese Umgebung von Anfang an.

Screenshots des korrigierten Web-Layers wurden angesehen. Sie enthalten synthetisches Portrait und transparente Mitte; **kein** Nachweis des nativen Work-Hintergrunds oder eines vollständigen iPhone-Bildschirms. Clerk, Inbox, Router, Entwurfs-Verlassensprüfung, Next-Bildadapter, Profilabruf, native Nachrichtenannahme und nicht betroffene Seiteninhalte sind kontrollierte Testersatzstellen. Echte Anmeldung, Cloud, vollständiger UIKit-Root, physische Touch-/VoiceOver-Prüfung bleiben offen.

Die unabhängige WEB-Nachlese des unveränderten Produktdeltas fand keine konkreten blockierenden Befunde. Eigene acht Chromium-/WebKit-Konfigurationen bei320/393px mit204Assertions bestanden; der Kandidat verwendet dabei das tatsächlich kompilierte CSS, zusätzlich ist ein nicht unterstützter `v2`-Marker geprüft. Alle44Originalmodulbindungen sind bytegleich. Diese Prüfungen überlappen die APP-Gegenfälle und werden nicht zu einer größeren Gesamttestzahl addiert. Beleg: `/srv/cinegenius/handoffs/20261203-app-shared-shell/independent-covered-review-r1/review.safe.json`, SHA256 `113772a1ae92fc5d18eebf30664c5055a0cf5580616623511e7b49012faf5c40`. Keine weitere Veröffentlichungsfreigabe daraus ableiten.

## Installation 23 separat nachgelesen

Alle **22 Originalnutzdateien plus Manifest** des Mac-Abschlusses byte-/hashgeprüft und unverändert archiviert. Installer, Launcher, Archiv, Quellenmap und gesonderter Archivprüfbeleg passen zur vorher geprüften Vorbereitung; Serverbegleiter passt exakt zur Veröffentlichung. Mac-Belege bestätigen 277 Dateien in sieben Ordnern vor dem ersten Start unverändert, 14 Grundrissarchive erhalten, null Unterschiede. Installation am 3. Dezember 2026 um **18:30:34 Europe/Berlin**, normaler Apple-Start um **18:30:49**, PID 34974. Linux hat keine Apple-Prüfung oder Geräteaktion selbst ausgeführt.

Der enthaltene `CURRENT-STATE.safe.json` ist ausdrücklich der unveränderte frühere Bereitschaftsschnappschuss. Der Abschlussbeleg ersetzt ihn zeitlich; der spätere menschliche Gegenbefund bleibt zusätzlich maßgeblich. Keine weiteren Geräteaktionen aus der früheren Home-Freigabe ableiten.

## Belegorte und Grenzen

- `/srv/cinegenius/handoffs/20261203-app-shared-shell/covered-fix-r1/receipt.safe.json`: Quellen-/Bau-/Browserbindungen und genaue Ersatzstellen.
- `covered-fix-r1/controller-fixture/`: reproduzierbarer Originalcontroller-Harness samt Eingabemapping.
- `covered-fix-r1/controller-browser.mjs`, `controller-followup.mjs`: Vorher-/Nachher- und kompiliertes-CSS-Gegenproben; ursprünglicher Fehlharness separat erhalten.
- `covered-fix-r1/followup-complete.safe.json`: 32 erfolgreiche Fälle mit Verweisen auf ursprünglichen Lauf und vier korrigierte Eingaben.
- `/srv/cinegenius/handoffs/20261203-app-shared-shell/native23-installation-closeout-r1/`: unveränderte Installationsoriginale; Manifest `b848b6e68fd78338b787d3efda8435b888a48e1812eec6879f61a50697adebe2`.

Kein neuer Livegang, keine native Änderung, Signierung oder Installation, keine Migration oder Team-/Account-Aktivierung. Frühere Prüfungen bleiben zeitgebundene Nachweise ihres tatsächlichen Umfangs. Der schwarze Hintergrundrand und die physische Gesamtabnahme sind gesondert offen.

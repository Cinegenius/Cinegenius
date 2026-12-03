# Shots-Fotoeditor · 3. Dezember 2026

## Auftrag und Stand

App-Korrektur nach dem Screenshot mit überdecktem Kopf und Veröffentlichen-Knopf. Markus ergänzt einen verschiebbaren Bildausschnitt mit üblichen Seitenverhältnissen und stellt ausdrücklich klar: Mit „Speichern“ ist **Veröffentlichen für Community oder Homies** gemeint. Kein zusätzlicher privater Entwurf oder Export in die Gerätefotos.

**Veröffentlicht am 3. Dezember 2026, 09:46 UTC (10:46 Uhr Berlin)** nach Markus’ „stell live“ und der ausdrücklichen Scope-Antwort „Beides“. Runtime `7af1620b0a34b0f41e3e9f8b69edfd107b6700a1`, Deployment `dpl_JCKwV3GXzARQo4GkGm7DJFU3imXs`, beide .co-Adressen READY. Die folgenden Kandidatenangaben dokumentieren die Vorbereitung; die physische iPhone-Abnahme bleibt offen.

Historie: Isolierter Kandidat auf `bff58053`; Veröffentlichung und tatsächliche iPhone-Abnahme bleiben getrennt. Die bereits aktivierte Shots-v2-Runtime `cb76b989` und Native **1.0(21)** werden dadurch nicht automatisch ersetzt. Keine Änderungen an Teamdateien, Meins-Speichern, Kontolöschung, Worker, Datenbank, Berechtigungen oder Anbieterzugängen.

## Reproduzierbarer Befund

Der bisherige eigene Editor lag innerhalb der festen App-Inhaltsfläche. Sein lokaler `z-index` hob ihn nicht über die daneben liegenden App-Leisten. Seine Höhe berücksichtigte nur Bildschirmränder, nicht die tatsächlichen Leisten. Die Formatauswahl änderte lediglich die Darstellung; Bilddaten konnten nicht zugeschnitten werden.

Die acht Vorher-Fälle verwenden unveränderte Quellen von `bff58053`, die unabhängig hashgeprüften Appearance-/Motion-Skripte aus Native21 und das tatsächliche Web-Chrome-CSS samt DOM-Vertrag. Safe Areas (59/34px), Konto, Netzwerkantworten und Motiv sind synthetisch. Bei 393×852px endet die obere Leiste bei 127px; der alte Editor-Kopf lag bei 13–69px, sein Fuß bei 774–839px und damit hinter dem unteren Dock (746–810px). Derselbe fehlende Platz gilt bei 320px.

Nach bewusster Audiencewahl wird die vorhandene Veröffentlichung freigegeben. Ein zusätzlicher Server-Speicherfehler ist damit nicht nachgewiesen. Der lesende Betriebscheck vom 3. Dezember, 08:23 UTC, meldet `publishReady=true`, `cleanupReady=true`, keine fälligen Löschfehler. Keine echten Nutzerposts wurden zum Test angelegt.

## Änderung

- Der Editor reserviert den gemessenen Raum zwischen den App-Leisten, folgt dem sichtbaren Viewport und sperrt nur für seine Lebensdauer das äußere Scrollen. Bei kurzer Höhe scrollt der gesamte Dialog; Schließen und Veröffentlichen bleiben erreichbar. Entwurfsabfrage, Kontobindung und echte Navigation bleiben erhalten.
- Original, 16:9, 9:16, 4:3, 3:4 und 1:1: Das Foto lässt sich ziehen, mit zwei Fingern zoomen, per Schieberegler oder Pfeiltasten korrigieren und vollständig zurücksetzen. Die unveränderten normalisierten Ausgangspixel bleiben bis zum Abschluss im Editor.
- Vorschau und JPEG-Export verwenden dasselbe begrenzte Rechteck in Quellpixeln. Looks werden vom normalisierten Original berechnet und beim bloßen Verschieben wiederverwendet. Frühere Berechnungen werden abgebrochen; Veröffentlichen ist erst für den aktuellen Ausschnitt, Look und Körnungswert möglich.
- Community oder Homies bleibt eine bewusste Auswahl. Ein Hinweis am deaktivierten Knopf erklärt die fehlende Wahl; die Auswahl steht vor den weiteren Bearbeitungswerkzeugen. Zoom und Körnung haben explizit zugeordnete zugängliche Beschriftungen.
- Veröffentlichte Karten verwenden die tatsächlichen Bildabmessungen, damit der gewählte Ausschnitt sichtbar bleibt. Bewegte Kartenpaare müssen zusätzlich dasselbe Seitenverhältnis haben.

Videos behalten ihren bestehenden unveränderten Import-/Veröffentlichungsweg; Fotozuschnitt wird nicht als Videozuschnitt ausgegeben. Neue Texte sind in allen 17 Sprachkatalogen enthalten.

## Schnittstellen

Keine neue API, kein Datenbankenum und keine Migration. `cinegenius.shots.v2` sowie `POST /api/shots` bleiben unverändert. Das vorhandene `photo`-Feld enthält das normalisierte, zugeschnittene JPEG; `format` bleibt `portrait`/`landscape`, abgeleitet aus dessen tatsächlichen Abmessungen. `requestId`, Zielgruppe, Look, Körnung, aktuelle Kontoheader, Statusabgleich und Abbruch behalten ihre Verträge. Rechte, 24-Stunden-Sichtbarkeit und eigenes Privatarchiv bleiben serverseitig unverändert.

## Prüfungen und Grenzen

Nachweise unter `/srv/cinegenius/handoffs/20261203-shots-editor/`:

- Geometrie-/Canvasfälle prüfen alle Formate, Grenzen, Ziehrichtung, Reset, ungültige Werte, Abbruch, tatsächliche Exportabmessungen und Freigabe der Bildressourcen. Bestehende Client-/Service-/Kontotrennungstests bleiben erhalten.
- Acht abschließende Komponenten-Browserfälle in Chromium und WebKit bei 320/393px, jeweils Cinema/Pure: freie Bedienelemente, sechs Formate, Verschieben, Tastaturkorrektur, genau eine bewusste Veröffentlichung und pixelgleicher Testexport. Neuer Kopf bei 136–192px, Fußende bei 737px vor dem Dock ab746px.
- Vier zusätzliche Randfallkonfigurationen: Pinch, vollständiger Reset, schnelle Filter-/Formatänderungen, Höhe360px, Homies-Veröffentlichung, Antwortverlust mit Statusprüfung ohne zweiten POST und Kontowechsel während Bearbeitung. Chromium verwendet CDP-Touchevents, WebKit synthetische Pointerereignisse.
- Sprach-, Regressions- und abschließender Bauabschluss werden vor Übergabe gebunden dokumentiert.

Browserprüfungen benutzen die tatsächlichen React-/Client-/Bildhelfer und Native21-Hostskripte mit synthetischer Anmeldung/API sowie nachgebildeten MediaImage-/Entwurfsdialoggrenzen. In Chromium werden echte abgefangene Multipart-Dateibytes gemessen. Der WebKit-Prüfadapter lässt Multipart-Dateibytes aus; dort werden die tatsächlichen vom Client an `fetch` übergebenen Blobbytes geprüft. Das ist kein Beleg für einen echten Providerupload oder eine iPhone-Bedienung. Kein privates Benutzerfoto dient als Testmotiv oder landet in Git.

Die ursprünglichen Prüfversuche bleiben erhalten: Ein unsicherer HTTP-Testorigin verhinderte zunächst `crypto.randomUUID`; danach korrigierter sicherer Prüforigin. Der erste WebKit-Netzwerkadapterversuch lieferte keine Dateibytes; dieser Adapterbefund wurde von Produktverhalten getrennt. Ein anfänglich unbeschrifteter Slider wurde im Produkt korrigiert. Fehlgeschlagene Prüfharness-Durchläufe werden nicht als erfolgreiche Produktabnahme gezählt.

Vor Livegang ist die bestehende ausdrückliche Veröffentlichungsfreigabe einzuhalten. Die Klarstellung zum UI-Knopf ist keine neue Produktionsfreigabe. Echte Anmeldung, privater Bildimport, physische Zweifingerbedienung und tatsächliche Veröffentlichung auf dem iPhone bleiben ausdrücklich offene Abnahmegrenzen.


## Veröffentlichungsnachweis auf aktuellem Hauptstand

Die geprüften Änderungen wurden gezielt auf main `f14d4d55` übernommen, als `056077aa` und `7af1620b`; alle 27 Produktdateien stimmen bytegleich mit dem früher geprüften Kandidaten `8e683287` überein. Firmenübersicht, Einrichtungsstatus, bisherige Shots-v2-Aktivierung und bestehende Kontowege sind erhalten. Freigabe gilt ausdrücklich auch für Team, ersetzt dessen noch offene technische Betriebsprüfung aber nicht.

Nachweise unter `/srv/cinegenius/handoffs/20261203-app-release/`, zusammengefasst in `receipt.safe.json`:

- 103/103 gezielte Regressionen; zwölf aktuelle Komponenten-Browserkonfigurationen mit synthetischem Konto, Motiv und API. Die vorherigen 17-Sprachen-Browserbelege bleiben an unveränderte Produkt-/Katalogdateien gebunden; keine erneute volle Sprach-Browsermatrix behauptet.
- Vollständiger lokaler Next-/TypeScript-Bau (321,73 s), 17 Sprachkataloge, 22 Designfälle. Regulärer gehosteter Produktionsbau über `npm run deploy:production` aus sauberem main=origin/main und geprüfter Projektidentität (162,31 s). 2073 Eingaben unverändert.
- Beide Livealiase READY auf exakter Runtime. Alle 26 Umgebungsmetadaten vor/nach gleich; keine Migration, neuen Schlüssel, Flagänderungen oder native Installation.
- 30 anonyme HTTP-Fälle einschließlich geschützter Privatwege und Scheduler-/Webhook-Ablehnung. Acht echte anonyme Browserfälle in Chromium/WebKit bei 320/393 px: Startseite und geschützter Shots-Einstieg mit sichtbarer eigener Anmeldung. Frischer Kontext je Fall, keine Seitenfehler oder fehlgeschlagenen Requests.
- Tatsächliches Supabase-SDK prüft lesend `publishReady=true`, `cleanupReady=true`, privaten Bucket und null fällige Fehler; Worker zuletzt 09:45:20 UTC. Kein echter Nutzerpost, keine Kontolöschung oder gebührenpflichtige Verarbeitung zum Test.
- Unabhängiger Mac-Root-Readback bestätigt die 2073 Git-Eingaben, 27 Produktdateien sowie Guard-/Provider-/HTTP-Belegbindungen. Die acht nachfolgenden Live-Browserfälle sind getrennt in diesem Receipt gebunden, kein eigener wiederholter Mac-/Providerlauf.

Erste Browserversuche bleiben als Fehlerlogs erhalten: zunächst fehlende lokale TLS-Module, anschließend durch sofortige Seitennavigation abgebrochene Clerk-/Prefetchanfragen. Der erfolgreiche Lauf nutzt funktionierende vorhandene Module und getrennte Kontexte. Er belegt die beiden geöffneten Ziele; daraus folgt keine zusätzliche Abnahme schneller Navigation zwischen ihnen. Ein read-only Management-RPC verweigerte erwartungsgemäß eine privilegierte Healthfunktion; anschließend wurde ausschließlich über den bestehenden SDK-Servicezugang lesend geprüft, ohne Rechteänderung.

Die App verwendet diesen veröffentlichten Webeditor ohne neuen nativen Bau. Native **1.0(21)** bleibt installiert. Echte Anmeldung, iPhone-Medienauswahl, physisches Pinch/Scroll und reale Veröffentlichung bleiben ausdrücklich offen. Der Teamkandidat und die neue zentrale Kontolöschung bleiben unveröffentlicht.

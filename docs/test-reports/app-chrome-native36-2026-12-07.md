# Gemeinsame App-Leisten für Native36 · 7. Dezember 2026

## Auftrag und aktueller Port

Der direkte Humanauftrag „schick raus zu mathias und markus“ im Mac-APP-Turn `01a25035-4a6b-7271-8814-39e09fd3510b` wurde frisch gelesen. Die beauftragte neue TestFlight-Fassung benötigt die bereits separat geprüfte gemeinsame Leistenanpassung. WEB übernimmt ausschließlich diesen Serverrelease; Apple-Verteilung und Geräte bleiben beim Mac-APP.

Basis ist `2c42cd5e44452852c7efd77afdf05b16293763f7`, einschließlich veröffentlichter App-Präsentation `94328377`. Genau zwei Produktdateien aus `a7512ab2d87b8bac48ff93645cc82615d6b65445` sind übernommen; die ursprünglichen CSS-Dateien sind bytegleich zur aktuellen Basis, daher kein Inhaltskonflikt. Alle 30 App-Präsentationsquellen bleiben bytegleich erhalten. Kein altes AGENTS-Dokument übernommen.

- `app/globals.css`: SHA256 `00a3aea8d56d91e4f2f214d0dd0fb9c84b5b34d7e97658780fe60a33cc01da6f`.
- `components/SmartSearchResults.module.css`: SHA256 `176da8b3323aeb4290dadfa89d1253daca382cd9bb3cd772c8037dbed858da87`.

Nur die gewählte App-Darstellung erhält transparentere schwebende Navigations-/Filterleisten mit 28 % Farbanteil und einheitlichem Smart-Material. Inhaltskarten, Dialogmaterial, Geometrie, Bedienlogik und Fallbacks für reduzierte Transparenz, höheren Kontrast und Systemfarben bleiben erhalten. Keine SQL-, Flag-, Rechte-, Daten-, Sprach- oder native Quelländerung.

## Prüfung und Grenzen

Belege: `/srv/cinegenius/handoffs/20261207-work-home-glass/release36/`. Frühere getrennte Vorbereitung und unabhängige 30 statische Fixture-Konfigurationen liegen unter `web-preparation-r1/` bzw. `server-review-r1/`; sie werden nicht als neue aktuelle Ausführung gezählt.

Auf aktuellem gemeinsamen Stand: 32 gezielte Fälle, 22 Designfälle und sechs tatsächliche Komponenten-Konfigurationen in Chromium/WebKit bei 320/393/1280 px bestanden, ohne Seitenfehler. Geprüft sind tatsächliche Navbar/BottomNav/BrowseToolbar/Select/FloatingPanel/ViewControls mit kompiliertem Tailwind: Filterwahl, Listenwechsel, Tastatur/Escape/Fokus, Dialog schließen, Suche und feststehende Filterleiste nach Scrollen. Inhalt und Geometrie bleiben gleich zur separat kompilierten Basis. Ein erster Testaufruf ohne den vorgesehenen Aliasloader wurde getrennt erhalten; korrekter Aufruf bestanden. Drei frühere unveränderte AppChrome-Loaderfälle bleiben ausgeschlossen.

Synthetisches Konto/Router, Inbox und Hintergrundauswahl ausgeklammert. Keine echte Anmeldung, physische iPhone-/Android-/VoiceOver-Abnahme oder Apple-Verteilung aus diesem Beleg. PostHog vor dem Release erneut rein lesend abgefragt: vorhandene `/smart`-/`/work`-Pageviews im Sieben-Tage-Fenster null; native/private Abläufe sind damit nicht nachgewiesen. Keine neue Messung. Vollständiger gemeinsamer Bau und tatsächlicher Liveabschluss sind unten separat belegt.


## Tatsächlicher Bau und Veröffentlichung

Runtime `5af321fd4e4e39a1d5da59f815fb7cadb798d65b`, Deployment `dpl_4biiYLWHqzy2yptvMjtkhUqrwK7B`; Abschlussnachlese am 7. Dezember 2026 um 12:23 Uhr MEZ. Lokaler vollständiger Next-/TypeScript-Bau Exit 0/124,58 Sekunden mit 3380 unveränderten Eingaben. Unabhängiger Port-/Baubeleg bestätigt die beiden unveränderten freigegebenen CSS, alle 30 erhaltenen App-Präsentationsquellen und alle Eingaben; allein die deklarierte CRLF-Repräsentation von `mobile/android/gradlew.bat` unterscheidet sich vom Gitblob.

Sauberes main = origin/main = tatsächlicher Remotehauptstand, Projekt-/Identitätsprüfung und normaler `npm run deploy:production`-Upload. Der lokale Fortschrittsmonitor wurde nach erfolgreichem Upload mit 143 beendet; Ursache nicht belegt. Der bereits laufende Vercelbuild wurde direkt nachgelesen, ohne zweiten Deploy. Sein vollständiges Protokoll bestätigt Compile, TypeScript, Build Completed und Deployment completed (11:21:14 UTC). Frische READY-Metadaten und aktuelle Aliaszuordnung bestätigen denselben Kandidaten. Der lokale CLI-Exit wird ausdrücklich nicht als 0 dargestellt. Alle 3380 Eingaben und 42 Umgebungsmetadaten unverändert.

Zwölf Live-HTTP-Fälle auf beiden .co-Einstiegen bestätigen Homepage, Locations, Marktplatz, Smart-Einstieg, bestehende CINEside-Präsentation und Work-Einstieg. Sechs tatsächlich ausgelieferte CSS-Assets gehasht, neue Materialwerte vorhanden. Sechs anonyme Chromium-/WebKit-Konfigurationen bei 320/393/1280 px mit App-Darstellungsmarker bestanden: Kopf-/Fuß-/Filtermaterial identisch mit 28 % Farbanteil, kein Seitenüberlauf, tatsächlicher Location-Filterdialog öffnet außerhalb der Leiste, Escape/Fokus-Rückkehr und 44-px-Navigation. Abschließend keine Seitenfehler. Kein nativer Host oder angemeldetes Kundenkonto daraus ableiten.

Der erste Livebrowser-Harness erwartete fälschlich eine Quick-Listbox; die unveränderte Locations-Seite verwendet den bestehenden `NativeBrowseFilterPanel`-Dialog. Nur Rollen-/Triggerselektor korrigiert, ursprünglicher Fehler/Screenshot/Prüfskript unter `production/initial-panel-selector/` erhalten. Keine Produktkorrektur oder weitere Veröffentlichung.

PostHog vor/nach mit derselben rein lesenden vorhandenen Smart-/Work-Abfrage weiterhin null; keine neue Messung oder Erfolgsannahme. `.de` nur READY-Metadaten; keine DNS-/TLS-Abnahme. Keine SQL-, Flag-, Rechte-, Kunden-/Gerätedatenänderung. Apple/TestFlight-/native Geräteabnahme bleibt beim APP-Mac.

Abschluss und Originalhashes: `/srv/cinegenius/handoffs/20261207-work-home-glass/release36/production/receipt.safe.json`; tatsächlicher Providerbau und lokaler Abbruch getrennt in `provider-build.log`, `deploy-completion.safe.json` und `local-monitor-interruption.safe.json`.

# Projektarbeit und gemeinsame Quellen · 10. Dezember 2026

## Status und Bindung

Vorbereitet, nicht veröffentlicht. WEB integriert den von Markus beauftragten Projektablauf mit APPs geprüftem Kollaborationsvertrag. Ausgangspunkt `5465ea9490f03c44e7c86c233eb0c8a7d1bae048`; integrierte Vorarbeiten `6c30136c`, `fa650b9a`, `a106d395`, unabhängige Zugriffsprüfungen `8164b049` und APPs Releaseplan `6fbc5fe7`. Der aktuelle Produktionsstand wird weder zurückgesetzt noch durch diese Prüffassung ersetzt. Organisationsfilter sind ein eigener geprüfter Commit `c5b2e00d` in einem anderen Checkout.

## Fachlicher Ablauf

- Work beginnt bei **Projekte**, mit Filtern für eigene/geteilte Projekte und Suche. Eine Einzelperson kann direkt ein Projekt mit optionaler Ordnerstruktur anlegen. Echte Teams bleiben ein eigener optionaler Bereich; bestehende persönliche Projekte, Teamprojekte und virtuelle Sammlungen behalten ihre Identitäten.
- Direkte Projektbeteiligte erhalten ausdrücklich eine Rolle und müssen eine Einladung annehmen. Ein verknüpftes Crew-Profil ist noch keine Mitgliedschaft. Neue Einladungen bleiben auf die bestehenden drei freigeschalteten Konten beschränkt. Die letzte aktive Projektverwaltung kann sich nicht versehentlich selbst entfernen oder herabstufen.
- Crew, Locations und Marktplatzangebote werden anhand ihrer vorhandenen Kennung verknüpft. Titel, Bild, Sichtbarkeit und Verwaltungsrechte werden an der ursprünglichen Quelle nachgelesen. Projektnotizen und projektbezogene Rollen bleiben am Projekt; keine Kopie von Kontakt- oder Profildaten.
- Eigene private Angebote öffnen nur die vorhandene berechtigte Vorschau beziehungsweise den bestehenden Inserat-Editor. Veröffentlichen und Zurückziehen bleiben beim vorhandenen Inserat-/Prüfablauf. Ein Projektlink erteilt kein Veröffentlichungsrecht. Der private Editor kann ein berechtigtes Angebot auch jenseits der ersten geladenen Verzeichnisseite öffnen.
- Moodboards unterstützen mehrere Tafeln pro Projekt, vorhandene private Projektbilder, eigene Notizen, Links, Farben, Gruppen, Kategorien und Quellenangaben. Großansicht und bewusst angeforderter HTML-Export verwenden die aktuell lesbaren Medien. Der Export ist eine gespeicherte Präsentationsdatei, keine automatische öffentliche Website und kein freigegebener Projektzugriff.
- URLs enthalten nur Auswahlkennungen. Projekt, Ordner, Datei und Werkzeugwahl bleiben bei Neuladen und Zurück erhalten. Beim Wiederaufnehmen der Seite werden Projekt-, Quellen- und Mitgliederrechte frisch geprüft; ungespeicherte Notizen werden bei erlaubtem Zugriff erhalten, bei entzogenem Zugriff wird keine alte private Ansicht wieder angezeigt.

## Ordner und Speicherschutz

Nur bei neuen `scope:project`-Projekten wird der vorhandene `templateKey:root` als logische Projektwurzel verwendet. Ein gemeinsamer Resolver steuert sichtbare Kinder, Erstellparent und Breadcrumbs. Physische IDs/Parents, Templates, Entwürfe, Vorschau, Löschung und native Toolordner bleiben unverändert. Ohne angelegten Rootmarker ist die Materialwurzel leer; der bestehende Erstellweg legt den Marker bei Bedarf an. Die ungefilterte Dateiliste ist weiterhin projektweit.

Erst nach bestätigtem Erstspeichern werden Dateikennung und echter Zielordner in der URL nachgeführt. Unklare Upload-/Speicherbestätigungen frieren den ursprünglichen Stand ein und bieten ausdrückliche Wiederaufnahme; keine zweite Datei als scheinbar erfolgreiche Wiederholung. Der bestehende allgemeine Entwurfsschutz bleibt erhalten. Die neue Sources-Ansicht lässt Aktualisieren, Verknüpfen oder Entfernen erst nach Speichern beziehungsweise ausdrücklichem Verwerfen zu.

## Prüfstand

Die ursprünglichen Belege liegen unter `/tmp/cinegenius-platform-unification/`; die abschließende unveränderte Kopie mit Hashmanifest liegt unter `/srv/cinegenius/handoffs/20261210-platform-unification/web/final/`. Frühere Fehlversuche werden nicht als bestanden gezählt.

- 37 unabhängige private Editor-/Entwurfsfälle mit tatsächlichem lokalen SQL: Eigentümer, Firmendelegation, Entzug zwischen Leseoperationen, Pilot-/Flaggrenzen, Ordnerrechte und ältere Angebote außerhalb der ersten 200.
- 17 URL-/Projektwurzel-/Exportfälle, darunter originale v1-Bytes, aktuelle private Exportmedien, unveränderte physische Ordner und alte Mine-/Team-Sichten.
- 15 Browser-Regressionsfälle für Projekterstellung, Notizschutz bei drei Aktionen, Wiederaufnahme, Rollenentzug, Mitgliedschaftsentzug und Kontowechsel.
- 21 Sources-/Mitglieder-Browserfälle: tatsächliche Auswahl und Einladung sowie beide Ansichten in allen 17 Sprachen bei 393 Pixeln.
- 15 tatsächliche Medien-/Ordner-Browserfälle: unklare Speicherbestätigung mit expliziter Wiederaufnahme, Upload mit Wiederholung, Wiederverwendung, Großansicht, selbstenthaltender Export sowie verschachtelte Ordner mit Reload/Breadcrumbs/Browser-Zurück. Ein zusätzlicher enger Gegenlauf prüft unmittelbares Zurück ohne Wartehilfe.
- 19 tatsächliche vollständige Shellkonfigurationen mit globaler Navigation und geschlossenem Genie über alle 17 Sprachen, bei Deutsch zusätzlich 320/1280 Pixel: letzte Board-/Notizaktionen erreichbar, Beteiligte sichtbar, kein KI-/Chataufruf.
- Vier abschließende Browser-/SQL-Gegenfälle: fremdes Entfernen während allein die Notiz oder allein die Rolle lokal geändert ist, sowie Rechteabstufung im Moodboard- und Grundrisseditor. Nur tatsächlich lokal geänderte Felder bleiben in der Konfliktanzeige; gespeicherte alte Angaben und Quelldaten verschwinden. Schreiben bleibt gesperrt, Navigation erfordert eine Entscheidung.
- Zwei zusätzliche abschließende Geometriekonfigurationen bei 320/393 Pixeln prüfen die vollständigen Rechtecke von Notiz-Speichern, Mitgliederrolle, Rollen-Speichern, Entfernen und Projekt-Verlassen oberhalb des unveränderten Genie-Docks samt Schließenknopf. Work erhält dafür ausschließlich unteren Scrollfreiraum.
- Vollständiger abschließender Next-/TypeScript-Bau einschließlich Scrollfreiraum: Exit 0, 123,494 Sekunden, 3586 unveränderte Produkteingaben. Der davor bestandene Funktionsbau mit 145,673 Sekunden bleibt als Versuch 3 erhalten; abschließender Beleg `build-final.safe.json`.
- 17 Kataloge mit 13.260 Schlüsseln geprüft. Die sechs Lintmeldungen in unveränderten Dashboard-Effects bestehen bereits im Ausgangsstand; dessen siebte Meldung im alten Editor-Einstieg entfällt. Kein neuer Lintbefund in den geänderten Produktdateien.

Tatsächliche Komponenten, Browserbedienung, lokale Routen und PGlite-SQL werden verwendet. Anmeldung/Clerk, Framework-Navigation, Objektspeicher und der Browser-Entwurfsadapter sind synthetische Prüfgrenzen; die echten Entwurfsrechte werden unabhängig über den lokalen SQL-Test geprüft. Keine Kundenkonten, Nachrichten, KI-Anfragen oder produktiven Daten verändert. Chromium auf dem Server ist kein Safari-, iPhone- oder nativer Gerätebeleg.

## Erhaltene Gegenbelege und Grenzen

Frühe Testloaderfehler, eine zu breite Formularbeschriftung und ein unvollständiger synthetischer Farbdatensatz sind gesondert erhalten. Die leere Quellensuche traf zunächst unzulässige Legacy-Kennungen ausschließlich aus der Account-Lösch-Testfixture; der Gegenlauf verwendet gültige synthetische Profilkennungen, ohne den Produktvalidator zu lockern. Echte Produktkorrekturen betreffen die bestätigte Notizspeicherung vor Navigation, den logischen Projektordner, das fehlende Nachführen des Zielordners und ein vorübergehend eingeblendetes leeres Erstellformular beim Zurückgehen. Der erste vollständige Bau fand enge TypeScript-Bindungsfehler; sein fehlgeschlagenes Ergebnis bleibt separat erhalten. Der zweite Lauf wurde für den letzten unabhängigen Recovery-Befund bewusst unterbrochen. Der dritte Vollbau bestand; die unabhängige visuelle Nachlese führte danach ausschließlich zu zusätzlichem unteren Scrollfreiraum mit zwei engen Gegenprüfungen. Der private Inserat-GET prüft die vollständige zulässige Feldmenge und Identität zur Laufzeit, anschließend erneut die aktuelle Schreibberechtigung. Die erste Genie-Geometrieprobe las während eines laufenden Scrollvorgangs beziehungsweise nach einer die Scrollposition beeinflussenden Ganzseitenaufnahme; die abschließende Probe prüft den tatsächlichen Endpunkt vor der Bildschirmaufnahme.

PostHog kann weiterhin mangels `error_tracking:read` nicht für eine Fehler-Nachlese verwendet werden. Daraus wird kein fehlerfreier Livebetrieb abgeleitet; täglicher Prüfagent und zusätzliche Erfassung bleiben aus.

## Vor einer Veröffentlichung

Neue menschliche Freigabe für dieses Paket, abschließender aktueller Hauptstandsvergleich, geschützte Veröffentlichung und die von APP dokumentierte kontrollierte Anwendung der exakt geprüften Migration sind erforderlich. Migration `20261210105916_workspace_project_collaboration.sql`, SHA256 `5a21955b9b43c6ff7fab3cb0e43cf58aca44ee963764ffc015021d07ec8b0843`, bleibt in diesem WEB-Schnitt unverändert. Keine Behauptung über schon angewendete produktive Migration, aktive neue Rechte oder echte Drei-Konten-Bedienung.

## Freigegebener Integrationsstand auf aktuellem Main

Markus hat im lokalen APP-Chat unmittelbar auf die konkrete Veröffentlichung einschließlich Datenbankerweiterung für Markus, Mathias und Molo mit „ja“ geantwortet (Turn `01a26005-a334-78b2-b13e-919f636cc3ad`); WEB hat das Original gelesen. Die technische Serverabstimmung mit APP wurde zusätzlich direkt in WEB bestätigt. Work `ac3e24b9` und Operator `cf1db5d7` sind isoliert auf den aktuellen Karten-Hauptstand `14055539` übernommen. Alle 79 Work-Dateien beziehungsweise acht Operator-Dateien stimmen mit den geprüften Quellen überein; aktuelle Kartendateien und Tests bleiben bytegleich. Nur die beiden Statusdokumente wurden additiv zusammengeführt. Öffentliche Folgennummern und Organisationsfilter sind nicht enthalten.

Der vollständige finale Integrationsbau besteht mit Exit 0 nach 341,868 Sekunden; alle 3594 Eingaben unverändert. 120 unterschiedliche lokale Integrationsfälle bestanden, einschließlich der 26 Operatorfälle und zehn Exportfälle. Im ersten Aufruf fehlten nur der Transformmodus für den Exporttest sowie die verpflichtende Operator-Testumgebung; Originalfehler sind erhalten, allein die Aufrufe berichtigt, keine Produktdatei verändert. Zwei tatsächliche integrierte Chromium-Shellkonfigurationen bei 320/393 Pixeln und 22 Designfälle bestanden; 17 Kataloge mit 13.260 Schlüsseln. Die vorherigen ausführlichen Chromium- und zwei unabhängigen WebKit-Konfigurationen sind über unveränderte Produktdateien gebunden, nicht als erneut ausgeführt gezählt.

Belege: `/srv/cinegenius/handoffs/20261210-platform-unification/web-release/`. 44 Produktions-Umgebungsmetadaten und alle Aliasmetadaten stimmen lesend mit dem letzten Kartenrelease überein. Datenbank-/Restoreabschluss und tatsächliche Website-Veröffentlichung werden erst nach ihrem jeweiligen Beleg ergänzt; der bisherige lokale Erfolg bestätigt keine Liveanmeldung.

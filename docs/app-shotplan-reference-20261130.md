# ShotPlan als Referenz für CineGenius Floor

Stand: 30. November 2026. Auftrag von Markus: Die eigenständige, auf seinem iPhone installierte App ShotPlan ansehen und nützliche Struktur-, Bedien- und Werkzeugideen aufnehmen, ausdrücklich auch die Kameraeinstellungen. Dies ist eine Bestandsaufnahme und ein Umsetzungsvorschlag; kein neuer Produktbuild oder Veröffentlichungsauftrag.

**Installierte Referenz:** Die gefilterte reine Geräteabfrage vom 30. November um 10:06 Uhr Europe/Berlin liefert **ShotPlan 1.0 (18)** mit Bundle-ID `com.holgerfleig.ShotPlan`. Keine vollständige App-Inventarliste oder Containerpfade wurden übernommen. Damit ist die untersuchte App eindeutig benannt; ein ähnlich benannter Storeeintrag ist weiterhin kein Ersatzbeleg. Eine ergänzende Suche nach genau dieser Kennung und zugehöriger öffentlicher Hilfe ergab bislang keine eindeutig zugeordnete Anleitung.

## Nachprüfung: tatsächliche Shotliste

Markus hat anschließend ausdrücklich alle zugänglichen Menüs und die Shotliste beauftragt. Die Fernklicks auf dem iPhone wirkten bei dieser Nachprüfung nicht, obwohl das Livebild und native Mac-Menüs reagierten; die Ursache ist ungeklärt. Markus öffnete die Shotliste deshalb selbst und bestätigte dies hier. Der Mac-App-Auftrag las anschließend die tatsächlich offene Ansicht und sicherte sie um 09:46 Uhr Europe/Berlin. Diese neue Beobachtung erweitert die unten dokumentierte erste Inspektion; die damalige Aussage über fehlende Brennweite galt nur für den ersten Shot-Inspector.

- Kopf: Szene 1 – Neue Szene, fünf Shots und fünf Figuren; links Pfeil und Fertig, rechts Kamerasymbol mit Plus und Teilen.
- Fünf farbige Karten mit Shotnummern 1 bis 5 und jeweils Halbnah (MS).
- Vier Karten zeigen **Kamera A · 35 mm · Statisch**, Shot 2 zeigt **Kamera B · 35 mm · Statisch**.
- Beschreibung und Notizen erscheinen darunter.

Damit ist die **Anzeige einer Brennweite in der Shotliste belegt**. Ihre Bearbeitung, Zuordnung zu einem Objektiv, Sensorberechnung oder ein Kameramodell sind damit noch nicht nachgewiesen. Die Zahlen beschreiben das geöffnete vorhandene Dokument, keine allgemeinen Standardwerte der App.

Nach der Bitte, das Kamerasymbol mit Plus zu öffnen, bestätigte Markus einen offenen Dialog. Zwei frische Mac-Ablesungen um 09:49/09:50 Uhr zeigten den normalen Editor mit dem **Szene-Inspector**: Nummer 1, Neue Szene, Motiv/Drehort, Beschreibung sowie fünf Shots/fünf Figuren. Markus bestätigte anschließend ausdrücklich den Titel **Szene** auf seinem iPhone; Telefon und übertragene Ansicht stimmen damit überein. Seit dem zuvor erfolglosen Shotzeilentipp hatte der Mac-Auftrag laut eigenem Protokoll keine weitere Phoneaktion gesendet. Weder Kamerakonfiguration noch Wirkung des Plusknopfs sind durch diesen Ablauf belegt. Keine Ursache und keine neuen Kamera-/Sensorfelder daraus ableiten; der weitere Weg soll über eine vorhandene Kamera erfolgen.

Die unmittelbare Live-Ablesung wurde inzwischen hier anhand des übertragenen Originalbilds bestätigt. `shotplan-shotlist-open.png` im privaten Belegordner hat den geprüften SHA-256 `58a3a2e3887839085956a1e2f41ecf526ebbae38efd0ab3dc228b073fcfb43a0`; die Ablesung steht in `shotlist-followup.safe.json`, die unabhängige Bildprüfung in `server-shotlist-review.safe.json`. Import, Export, Scan, Kartenunterlage, Hilfen und weitere Werkzeugdialoge bleiben offen; die erweiterte Prüfung ist nicht abgeschlossen.

### Unterer Shot-Inspector und begrenzte Eingabediagnose

In der späteren Geräteansicht um 09:55–10:01 Uhr war der Shot-Inspector im unteren Abschnitt geöffnet. Laut unmittelbarer Mac-Ablesung sichtbar:

- Sechs numerische Schnellwerte: 18, 25, 35, 50, 85, 135. Die Feldüberschrift darüber war abgescrollt; die Einheit wird aus dieser Ansicht nicht ergänzt.
- **Bildwinkel (horizontal): 39°** und **Kegellänge: 1,50 m** mit Plus/Minus.
- **Position 1 von 1**, **Ausrichtung: 270°** mit Schieberegler.
- **Im Bild** mit den sichtbaren Namen Ben, Clara und David.
- **Shot duplizieren** und **Shot löschen**; nicht ausgeführt.
- Hilfetext für eine Kamerafahrt durch Ziehen ab der letzten Position; Pluspunkte zum Einfügen von Kurvenpunkten und Rauten zum Verschieben.

Der Hilfetext belegt die angebotene Bedienerklärung, keine selbst ausgeführte Fahrt, Kurvenbearbeitung oder Speicherung. Kegellänge ist nicht mit Fokusdistanz oder Schärfentiefe gleichzusetzen. Objektauswahl und Bildausschnitt dieser Ansicht werden keiner erfolgreich fernbedienten Aktion zugeschrieben; dieser Kausalnachweis fehlt. Ob „Im Bild“ manuell zugeordnet oder automatisch ermittelt wird, ist offen. Die obere Optik-/Kamerakonfiguration einschließlich Modell und Sensor bleibt ungelesen.

Das Original `shotplan-shot-inspector-lower.png` wurde hier angesehen und mit SHA-256 `167ec0186f10f172c177d13c18bea1abefed99631274ab08ad0fbf02c8cff0a6` bestätigt. Die Angaben einschließlich des Hilfetextes sind lesbar; Überschrift/Einheit der numerischen Schnellwerte bleiben außerhalb des Bildes. Bild, `lower-inspector-followup.safe.json`, `device-control-diagnosis.safe.json` und `app-identity.safe.json` sind im privaten Belegordner vollständig übertragen und gegen die vier vom Mac gemeldeten Hashes geprüft. `server-lower-inspector-review.safe.json` dokumentiert die eigene Bildprüfung und trennt diese von der durch den Mac ausgeführten Eingabediagnose.

Markus verlangte nach dem nicht gefundenen Regler ausdrücklich die weitere Bedienung durch den Agenten. Der allein zuständige Mac-Auftrag prüfte daraufhin die nativen Controls, aktivierte das Fenster, schaltete die Tastaturerfassung kurz ein und wieder auf den ursprünglichen Aus-Zustand, prüfte Scrollen und einen gezielten Zug an der freien Sheetkante. Anschließend beendete er ausschließlich die Bildschirmfreigabe, sah den leeren View-Screen-Zustand und verband diese neu. Ein einzelner erneuter Zug bewirkte wiederum keine sichtbare Phone-Reaktion; Livebild und native Mac-Bedienung funktionierten. Kein App-/Gerätereset, Unpairing, Installieren oder Ändern von Sicherheitsfreigaben. Weitere blinde Eingabeversuche wurden beendet. Unter den aktuell für die Mac-Bedienung verfügbaren passenden Apps war nur Device Hub vorhanden; eine bereits eingerichtete funktionierende Alternative wurde nicht bestätigt. Der selbstständige vollständige Menürundgang ist damit aktuell durch die nicht wirksame Fernbedienung blockiert; deren Ursache ist nicht geklärt.

## Erste Inspektion vor der erweiterten Nachprüfung

Der zuständige Mac-App-Auftrag hat die bekannte physische iPhone-Verbindung verwendet. Die ersten beiden Originalbilder wurden mit der Screenshotfunktion von Device Hub gespeichert, auf den Server übertragen und hier angesehen. Der ergänzende Rundgang öffnete den Inspector eines bestehenden Shots sowie Kamera-, Einstellungsgrößen-, Bewegungs- und Ebenenmenüs. Die bestehende Plandatei wurde geöffnet, aber weder bearbeitet noch exportiert. Kein neues Dokument, keine Aufnahme, Installation oder Bestellung.

| Schritt | Gesehen | Aussage und Grenze |
|---|---|---|
| 1. Dokumentübersicht | ShotPlan-Titel, Dokument anlegen, vorhandene Dateien, Suche, Darstellungs- und weitere Aktionen; Verlauf/Geteilt/Durchsuchen | Einstieg ist dateiorientiert. Cloudsymbole und eine Fehlermeldung sind sichtbar; daraus folgt kein Test der Synchronisierung oder Zusammenarbeit. |
| 2. Vorhandenen Plan öffnen | Laut Gerätebeobachtung zunächst iCloud-Wartezustand, anschließend der tatsächliche Editor | Öffnen hat funktioniert. Es wurde keine Ladezeitmessung und kein Offlinevergleich durchgeführt. |
| 3. Editor ansehen | Feines Raster, 10-m-Maßstabsbalken, Grundriss und Möbel, freier roter Umriss, benannte farbige Personen, fünf nummerierte Kameramarker mit Blickkegeln | Die Darstellung ist belegt, nicht die Erzeugung dieser Elemente oder die Richtigkeit ihrer Maße. |
| 4. Bedienflächen ansehen | Oben Zurück, Titelmenü, Rückgängig/Wiederholen und Mehr; unten Auswahl-, Freihand-/Schleifen-, Linien-, Polygon-, Tür-, Fenster-, Sofa- und Personensymbole, weitere Symbole außerhalb des Ausschnitts | Die orange Auswahl kennzeichnet das aktive Werkzeug. Die genaue Bedeutung des Schleifensymbols ist ohne geöffnetes Werkzeug unbestätigt; keine Notizfunktion daraus ableiten. |
| 5. Bestehenden Shot auswählen | Kleine kontextbezogene Leiste: Einstellungsgröße, Bewegung, Duplizieren, Inspector und Löschen | Die Auswahl und das Öffnen des Inspectors sind beobachtet. Duplizieren/Löschen wurden nicht ausgelöst. |
| 6. Kamera-/Shot-Inspector | Eigene Nummer, Kamera A–D, Einstellungsgröße, Bewegung, Beschreibung, Notizen, acht Farben | Felder und Untermenüs gelesen, keine Werte geändert. Speichern und Auswirkungen auf den Plan nicht getestet. |
| 7. Szene und Dokumentmenüs | Szenen-Inspector mit Nummer, Name, Motiv/Drehort, Beschreibung, Shot-/Figurenzählern; Hauptmenü mit Szenen & Shots, LiDAR, Satellitenkarte, Shotliste, Mehr, Inspektor | Live-Beobachtung des Mac-Auftrags. Die Menüeinträge sind keine Funktionsprüfung von Scan, Karte oder Shotliste. |
| 8. Ebenen | Raster, Set & Requisiten, Figuren, Kameras, Bildwinkel, Grundriss-Vorlage, Umgebung (Karte); zusätzlich Wände fixieren | Sieben Sichtbarkeitseinträge waren angehakt. Kein Schalter verändert; Sperr- und Sichtbarkeitswirkung ungetestet. |

Originale, ausschließlich im privaten Belegordner:

- `/srv/cinegenius/handoffs/20261130-shotplan-inspection/shotplan-document-browser.png`, SHA-256 `6dadba8222eaa0ace418608b7c24b64471e4d85c66b4146df6b24e32162c238e`.
- `/srv/cinegenius/handoffs/20261130-shotplan-inspection/shotplan-existing-plan-editor.png`, SHA-256 `3c9b06ad67e6c9cb508db23bcde1f26f6f6a53cd980960662327ae6eebd082c2`.
- `receipt.safe.json` im selben Ordner, SHA-256 `840cec69851f226e59c8ce67be3eeeab717feadefa5580c87eeb68f1b50bba73`.

Die vier ergänzenden Originalbilder und `camera-inspection.safe.json` sind ebenfalls angekommen; ihre Datei-Hashes wurden hier geprüft. Der Kamerabeleg hat SHA-256 `e54355a53f6d5c43d4ff24eae4121f46b1e31207c3c71b8fd8bc9d3151e7d757`. Kamera-Inspector, Bewegungsmenü und Ebenenmenü wurden hier angesehen und als lesbare Ansichten akzeptiert. Das Bild des Einstellungsgrößenmenüs bleibt als Animationsaufnahme erhalten und wird nicht als vollständig lesbarer Screenshotbeleg verwendet. Die vollständige Größenliste ist eine getrennt gekennzeichnete Live-Ablesung des Mac-Auftrags.

Lesbare Zusammenstellungen der unveränderten Originalansichten: `/srv/cinegenius/handoffs/20261130-shotplan-inspection/shotplan-reference-overview.jpg` und `shotplan-camera-tools-overview.jpg` im selben Ordner. Die Originaldateien liegen weiterhin separat vor. Private Planbilder werden nicht in Git übernommen. Device Hub wurde nach dem Rundgang beendet; die Mac-Prozessprüfung fand keinen laufenden Prozess mehr.

App-Entwickler und Version sind in diesen ersten Bildern nicht sichtbar. Die spätere Geräteabfrage oben ergänzt Kennung und Version. Markus' Hinweis auf einen Kameramann als Urheber bleibt ein Nutzerhinweis; die Bundle-ID allein ist kein überprüfter Herausgebernachweis. Ähnlich benannte Web-/App-Store-Angebote wurden nicht mit dieser installierten App identifiziert und sind keine Funktionsbelege.

## Was an der Anordnung nützlich ist

Die Zeichenfläche ist die Hauptansicht. Globale Dokumentaktionen bleiben oben, direkt verwendbare Werkzeuge unten. Kameras sind anhand einer Nummer und ihrer Richtung auffindbar; Personen erhalten zusätzlich zu ihrer Position eine verständliche Beschriftung und Farbe. Ein Maßstabsbalken hilft, die aktuelle Vergrößerung einzuordnen.

Im gezeigten Dokument überschneiden sich mehrere Namen, Möbelbeschriftungen und Linien. Die Werkzeugleiste schneidet rechts weitere Symbole an. Das sind sichtbare Probleme beziehungsweise Auffindbarkeitsrisiken dieser Ansicht, kein Nachweis einer allgemeinen Fehlfunktion. Für CineGenius folgen daraus beschriftete Werkzeuge, klare Auswahlzustände und eine vom Zoom abhängige Beschriftungsdichte. Farbe immer mit Name, Nummer oder Form kombinieren. Echte Tippflächen, VoiceOver, große Schrift, Kontrast und Gesten lassen sich aus diesen Screenshots nicht abschließend prüfen.

## Vergleich mit dem vorhandenen CineGenius-Editor

Grundlage sind die vollständigen Dateien des eingefrorenen Floor-Standes `review3/` unter `/srv/cinegenius/handoffs/20261129-floor-scanner-implementation/`. Die sechs unten genannten untersuchten Dateien stimmen per SHA-256 mit dem vom Mac übergebenen Native15-Quellmanifest überein. Das ist ein Quellvergleich, keine neue physische Abnahme unseres Editors. Die bestehende Floor-Implementierung und ihre Prüfgrenzen beschreibt [app-floor-catalog-20261129.md](app-floor-catalog-20261129.md).

| Thema | In ShotPlan bisher belegt | CineGenius-Quelle bereits vorhanden | Sinnvolle Weiterarbeit |
|---|---|---|---|
| Zeichenfläche | Raster und Maßstabsbalken sichtbar | Raster, Wandmaße, Vergrößern, Zurücksetzen | Ruhige permanente Orientierung; Maßstabsbalken nur bei bestätigtem Maßstab, sonst „ohne Maßstab“. |
| Gesten | Noch nicht bedient | Zweifinger-Verschieben und Pinch, getrennt vom Einfinger-Objektzug | Bestehende Gesten erhalten; Übergang von einem zu zwei Fingern ohne versehentliche Objektverschiebung physisch prüfen. |
| Rückgängig/Wiederholen | Beide Aktionen oben sichtbar | Gemeinsame Änderungshistorie vorhanden | Gut erreichbar halten; eine Ziehbewegung bleibt ein Schritt, Viewportbewegung keine Planänderung. |
| Raum/Zeichnen | Linien, Polygon- und Öffnungssymbole sichtbar | Mehrere Räume/Garten, Rechteck/L/U/T/Freiform, Punktkonturen, Türen/Fenster | Im gleichen Editor weiterführen; Raumkontur, Markierung und Bewegungspfad verständlich unterscheiden. |
| Baukasten | Möbel-/Personen-/Bausymbole sichtbar | 132 Objekte in acht Kategorien, globale Suche | Freigegebenen Katalog erhalten. Häufige Werkzeuge schnell erreichbar, übrige Objekte im durchsuchbaren Baukasten. |
| Kamera | Nummern/Blickkegel sowie Shot-Inspector mit A–D-Zuordnung, Einstellungsgröße, Bewegung, Farbe und Notizen | Kamera, Kran, Stativ, Gimbal, Steadicam, Drohne, Dolly/Schienen/Slider; manuelles Sichtfeld | Kamera-/Shotkennungen stabil halten und direkt zur passenden Shotliste führen; Einstellungsgröße und Bewegungsart als eigene Angaben anbieten. |
| Personen | Unterschiedliche Namen/Farben sichtbar | Benennbarer Personenmarker und Bewegungspfad | Wiedererkennbare Rollenfarbe sowie eindeutige Personen-ID; mehrere Positionen derselben Rolle erst mit eigenem Vertrag ergänzen. |
| Objekt bearbeiten | Kamera-Inspector und kleine kontextbezogene Leiste geöffnet | Detailformular, Drehen, Duplizieren, Notiz, Maße und Ausblenden | Kleine kontextabhängige Aktionen am ausgewählten Objekt; kein zweites allgemeines Werkzeugmenü. |
| Ansichten/Ebenen | Sieben Sichtbarkeitsgruppen und Wände fixieren sichtbar | Kategorieansichten; Bild-/PDF-Vorlagen mit Sperre, Sichtbarkeit und Deckkraft | Kamera, Blickwinkel, Figuren und Grundriss gezielt einblenden; bestehende Kategorien nicht mit frei bearbeitbaren Ebenen gleichsetzen. |
| Shots/Varianten | Szene mit Shot-/Figurenzählern und getrennte Kamera-Zuordnung im Shot-Inspector | Kamera-verknüpfte Shotlisten, Umbenennen und Duplizieren | Eine Liste ist noch kein eingefrorener Kamerastand. Für echte Varianten Position, Richtung und Kameraangaben je Setup erhalten. |
| Import | Menüeintrag gelesen; Formate und Funktion ungeprüft | Foto/PDF als originale Vorlage, bekannte Strecke kalibrieren | Vorlagen unverändert halten; keine vermeintlichen Messwerte aus ungeprüften Bildern. |
| Ausgabe | Menüeintrag gelesen; Formate und Funktion ungeprüft | PDF-/Bildexport mit Titel, Projekt, Ort, Autor, optional Datum/Uhrzeit/Notizen | Lesbare Legende, gewählte Szene und eindeutiger Maßstabsstatus; Ausgaben mit dichter Beschriftung prüfen. |
| Dateien | Dateibrowser sichtbar | Kontogebundene Location-/Planarchive | Work → Locations → eigene Location → Grundriss beibehalten; passende Dateivorschau und sichtbaren Speicherzustand anbieten. |

### Konkreter Quellbefund: Nummern müssen stabil bleiben

`PlanEditorCanvas.swift` vergibt die sichtbare Objektnummer derzeit mit `displayObjects.enumerated()` nach dem Ausblenden. Dadurch kann dasselbe sichtbare Objekt eine andere Nummer bekommen, sobald frühere Objekte ausgeblendet werden. Das ist ein aus dem Code abgeleiteter Befund, noch kein hier reproduzierter Gerätefehler. Persistente Objekt-IDs sind vorhanden. Für kamerabezogene Kennungen sollten wir eine vom sichtbaren Ausschnitt und Filter unabhängige Zuordnung verwenden und dieselbe Zuordnung in Plan, Shotliste und Ausgabe nutzen. Eine bestehende Nummernkonvention darf nicht stillschweigend umgeschrieben werden.

## Kameraeinstellungen: tatsächlich gelesene Felder

Im geöffneten Inspector des bestehenden „Shot 2“ wurden folgende Optionen gelesen, ohne die Auswahl zu verändern:

- **Zuordnung:** eigene Nummer sowie Kamera A, B, C oder D.
- **Einstellungsgröße:** Weit (EWS), Totale (WS), Halbtotale (FS), Amerikanisch, Halbnah (MS), Nah (MCU), Groß (CU), Detail (ECU), Insert.
- **Bewegung:** Statisch, Schwenk, Dolly, Schienenfahrt, Steadicam/Gimbal, Handkamera, Kran, Zoom, Drohne.
- **Freitext:** Beschreibung und Notizen.
- **Farbe:** acht sichtbare Farboptionen; Auswahl nicht verändert.

Die Einstellungsgröße beschreibt den geplanten Bildausschnitt in Filmbegriffen. Sie ist keine gemessene Brennweite. Eine Bewegungsbezeichnung allein belegt weder einen editierbaren Bewegungspfad noch eine Animation. Das gespeicherte Größenmenü-Bild wurde während einer Animation aufgenommen und ist teilweise durchscheinend; die vollständige Optionsliste stammt aus dem vorher stabil geöffneten Menü laut Mac-Gerätebeobachtung, nicht aus einer nachträglichen Vermutung über verdeckte Texte.

| Einstellung | ShotPlan-Nachweis bisher | CineGenius-Quellstand |
|---|---|---|
| Eigene Nummer, Kamera-Zuordnung und Farbe | Nummernfeld, Kamera A–D und acht Farboptionen im Inspector sichtbar | Allgemeines Label/Notiz und laufende Darstellungsnummer; keine frei wählbare eigene Kamerafarbe im untersuchten Objektmodell. |
| Einstellungsgröße | Neun Auswahlwerte von Weit bis Insert gelesen | Kein entsprechendes strukturiertes Feld im untersuchten Kamera-/Shotmodell. |
| Position und horizontale Richtung | Geometrie sowie ein abgesetzter Drehgriff am ausgewählten Shot sichtbar; Bedienung nicht ausprobiert | Position, Drehung und direkte Objektbearbeitung einschließlich Drehgriff. |
| Blickwinkel | Blickkegel; später im unteren Inspector ausdrücklich horizontal 39° und Kegellänge 1,50 m abgelesen. Werte nicht geändert. | Manuelles Sichtfeld von 1 bis 179 Grad. |
| Hersteller und Objektivserie | Im gelesenen Inspector nicht gefunden | Bestehende Linsenserien sowie eigene Angaben; keine Kameragehäuse-/Sensorbibliothek daraus ableiten. |
| Brennweite | Im ersten Inspector nicht gefunden; in der anschließend tatsächlich geöffneten Shotliste steht 35 mm bei allen fünf Shots. Bearbeitungsweg noch offen. | Millimeterangabe; bei Katalogwahl geprüfte Auswahlwerte, eigene Eingabe begrenzt validiert. |
| Objektivart | Nicht belegt | Festbrennweite, Zoom, anamorphotisch. |
| Sensor, Aufnahmemodus, Seitenverhältnis | Sensor im gelesenen Inspector nicht gefunden; weitere Aufnahmeangaben nicht belegt | Kein entsprechender Bestandteil der untersuchten Kameraeinstellungen. |
| Kamerahöhe, Neigung, Schwenkziel | Höhe im gelesenen Inspector nicht gefunden; weitere Raumorientierung nicht belegt | Horizontale Rotation vorhanden; keine Höhen-/Neigungsberechnung im untersuchten Modell. |
| Fokusdistanz, Blende, Schärfentiefe | Offen | Keine entsprechende optische Berechnung im untersuchten Modell. |
| FPS, Verschluss, ISO, Weißabgleich | Offen | Kein entsprechendes strukturiertes Kamera-Setup im untersuchten Modell. |
| Shot-/Szenenverknüpfung | Eigener Szenen-Inspector; nachträglich geöffnete Shotliste mit Szenentitel, Shot-/Figurenzählern und fünf Karten einschließlich Kamera, Brennweite und Bewegung. Bearbeitung/Speicherung ungeprüft. | Shot mit Kamera-ID, Titel, Notiz und optionaler Shotlisten-ID; kein vollständiger Setup-Schnappschuss. |
| Kamerabewegung | Neun Bezeichnungen; später Position 1 von 1, Ausrichtung 270° und Hilfe zu Kamerafahrt/Kurvenpunkten sichtbar. Fahrt nicht ausgeführt. | Dolly-/Schienensymbole und allgemeiner Bewegungspfad, keine daraus belegte zeitliche Animation. |
| Personen je Shot | „Im Bild“ mit drei sichtbaren Namen im unteren Inspector; manuelle Zuordnung oder automatische Ermittlung ungeprüft. | Personenmarker vorhanden; im untersuchten Shotmodell keine eigene Zuordnung von Personen zum Shot. |

„Nicht gefunden“ bezieht sich nur auf den untersuchten Inspector. Weitere Bildschirme, versteckte Gesten oder andere Appversionen wurden damit nicht ausgeschlossen.

## Weitere zugängliche Werkzeuge und Struktur

Im Hauptmenü wurden **Szenen & Shots**, **Raum scannen (LiDAR)**, **Von der Satellitenkarte …**, **Shotliste**, **Mehr** und **Inspektor** gelesen. Unter Mehr stehen **Am Raster einrasten**, **Alles zeigen**, **Ebenen**, **Importieren**, **Exportieren**, **Personen einladen** und **Hilfe**. Die sichtbare Ebenenauswahl unterscheidet Raster, Set & Requisiten, Figuren, Kameras, Bildwinkel, Grundriss-Vorlage und Umgebung (Karte); außerdem gibt es Wände fixieren.

Für CineGenius sind besonders die gezielte Sichtbarkeit von Kamera/Blickwinkel/Figuren, eine geschützte Grundrissbasis, die Szenenübersicht und direkt am Objekt erreichbare Shotangaben nützlich. Rastereinrastung sollte bewusst schaltbar sein und Zeichnen ohne bestätigten Maßstab erhalten. Satellitenunterlage und Einladen sind vorerst Referenzideen: Anbieter, Kosten, Datenschutz, Rechte, Offlinefähigkeit und tatsächliche Funktion wurden hier nicht geprüft. Das Lesen eines Menüpunktes aktiviert keine entsprechende CineGenius-Funktion.

Wichtig für unsere spätere Umsetzung: Im bestehenden CineGenius-Modell sind Brennweite und gezeichneter Blickwinkel unabhängig. Ohne aktiven Sensor-/Aufnahmeausschnitt darf keine automatische optische Genauigkeit behauptet werden. „Manuell geplanter Blickwinkel“ und „aus vollständigen Kameradaten berechnet“ brauchen klar unterschiedliche Zustände. Reine Aufnahmeangaben wie ISO wären zunächst dokumentierte Angaben, keine Steuerung einer echten Kamera.

Als eigener CineGenius-Vorschlag sollten **physische Kamera**, **Shot** und **Setup** unterscheidbar bleiben: Kamera A kann für Shot 12 und Shot 13 an verschiedenen Positionen stehen und andere Optiken nutzen. Die Kamera-ID bezeichnet das Gerät beziehungsweise Rig; Shot-ID und Setup-ID halten die jeweilige Einstellung samt Position fest. Ein späteres Verschieben darf einen bereits gesicherten anderen Shot nicht rückwirkend verändern. Das ist eine empfohlene Erweiterung unseres Datenmodells, keine beobachtete interne Architektur von ShotPlan.

## Empfohlene Reihenfolge für CineGenius

1. **Bedienung und Lesbarkeit:** große Zeichenfläche, eindeutige aktive Werkzeuge, stabile Kamera-/Shotkennungen, Namen ohne Überlagerungen, unveränderte Zweifinger-Navigation, leicht erreichbares Rückgängig/Wiederholen.
2. **Kamera und Blocking:** kompakter Kamera-Inspector, Shotzuordnung, Personen und Bewegungspfade; Details aufklappbar statt Pflichtformular beim Platzieren.
3. **Ansichten und Varianten:** dieselbe Location in mehreren Setups verwenden, Grundriss schützen, Kamera/Licht/Personen gezielt zeigen; archivverträgliche Ergänzung auf der aktuellen Mac-Fassung.
4. **Zusammenarbeit und Ausgabe:** lesbare Planvorschau mit Legende und gewähltem Setup, vorhandenen Export weiterverwenden. Onlinefreigabe bleibt von lokaler Planung getrennt und benötigt die bestehenden Teamrechte.

Die acht freigegebenen Baukastenkategorien bleiben erhalten. Für die spätere Kameramaske bietet sich als Vorschlag „Shot · Optik · Position · Bewegung · Notizen“ an: zunächst Kamera-Zuordnung, Shotkennung, Einstellungsgröße und Bewegung; Optik und technische Angaben bei Bedarf öffnen. Bestehenden CineGenius-Glasstil, verständliche Symbole, mindestens 44pt Bedienflächen und lokalisierte Beschriftungen beibehalten.

## Umsetzung und Abnahme

Diese Bestandsaufnahme ändert keine Appfunktion. Ein späterer Auftrag braucht eine konkrete Vorschau auf dem vorhandenen CineGenius-Editor. Kein zweiter Scanner, keine neue unabhängige Dateiablage und kein Ersatz des neuesten Mac-Quellstandes.

Für eine spätere Implementierung wären insbesondere zu prüfen: Kamera auswählen/ändern/zurücknehmen, kein Verschieben beim Zweifingerwechsel, Blickrichtung nach Planrotation, unveränderte Kennungen beim Ausblenden, Shotvarianten ohne Änderung des Originals, Speichern/Neustart/Altdaten, Kontowechsel und widerrufene Locationrechte, Tastatur und große Schrift auf dem iPhone, PDF-/Bildausgabe derselben Auswahl. Neue Texte in allen 17 gemeinsamen Katalogen; tatsächliche native Vollabdeckung separat ausweisen.

Untersuchte Quellen: `PlanEditor.swift`, `FilmPlanEquipment.swift`, `PlanEditorViews.swift`, `PlanEditorCanvas.swift`, `FilmPlanEquipmentFields.swift`, `ScannerModel.swift`. Die begrenzte Geräteinspektion umfasst jetzt auch die Kamera-/Shotangaben. Export, Import, Scan, Satellitenkarte, Einladungen, versteckte Werkzeuge, Gesten, Speicherung und Barrierefreiheit sind keine vollständig geprüften Abläufe. Es wurde nichts installiert oder veröffentlicht.

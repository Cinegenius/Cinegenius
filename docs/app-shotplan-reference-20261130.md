# ShotPlan als Referenz für CineGenius Floor

Stand: 30. November 2026. Auftrag von Markus: Die eigenständige, auf seinem iPhone installierte App ShotPlan ansehen und nützliche Struktur-, Bedien- und Werkzeugideen aufnehmen, ausdrücklich auch die Kameraeinstellungen. Dies ist eine Bestandsaufnahme und ein Umsetzungsvorschlag; kein neuer Produktbuild oder Veröffentlichungsauftrag.

**Abschluss dieses Erkundungsabschnitts:** Auf Markus’ anschließende Bitte den erreichten Stand behalten und einen Verbesserungsvorschlag erstellen. Fünf zusätzliche Original-Hilfebilder sind unabhängig gelesen und geprüft; die konkrete Sensor-Auswahlliste, ein Kameramodell-Feld und weitere Untermenüs bleiben offen. Der priorisierte Vorschlag steht unter „Konkreter Verbesserungsvorschlag für CineGenius“. Keine vollständige ShotPlan-Abnahme und keine neue CineGenius-Funktion aus dieser Untersuchung.

**Installierte Referenz:** Die gefilterte reine Geräteabfrage vom 30. November um 10:06 Uhr Europe/Berlin liefert **ShotPlan 1.0 (18)** mit Bundle-ID `com.holgerfleig.ShotPlan`. Keine vollständige App-Inventarliste oder Containerpfade wurden übernommen. Damit ist die untersuchte App eindeutig benannt; ein ähnlich benannter Storeeintrag ist weiterhin kein Ersatzbeleg. Eine ergänzende Suche nach genau dieser Kennung und zugehöriger öffentlicher Hilfe ergab bislang keine eindeutig zugeordnete Anleitung.

## Abdeckung des Rundgangs

„Gelesen“ bezeichnet sichtbare Beschriftungen oder Hilfetexte. Daraus folgt keine Prüfung von Berechnung, Speicherung oder Ausgabe. Die erste, später ergänzte Inspektion bleibt unten als Historie erhalten.

| Bereich | Tatsächlich gelesen | Noch zu prüfen |
|---|---|---|
| Kamera und Shot | Nummer, Kamera A–D, neun Einstellungsgrößen, neun Bewegungsarten, Beschreibung, Notizen, acht Farben | Kameramodell und vollständige Sensor-Auswahlliste im tatsächlichen Inspector |
| Optik und Position | 35 mm in der Shotliste; horizontaler Bildwinkel, Kegellänge, Position und Ausrichtung im Inspector; Hilfe beschreibt 12–200 mm und Sensorformatwahl | Tatsächlicher Sensor-Auswahldialog, Bearbeitung der Brennweite und Richtigkeit der beschriebenen Sensor-/Bildwinkelverknüpfung |
| Szenen und Shotliste | Szenenangaben, Shotkarten, getrennte Plusaktionen, Speicherortanzeige | Konfiguration hinter den Plusaktionen und Ausgabeoptionen |
| Referenzbilder | Straßenansicht, Aufnahme, Mediathek und Hilfetext zu Bildnotizen | Bilddialoge und Zuordnung; keine Aufnahme oder Auswahl persönlicher Bilder nötig, um zunächst die Menüs zu lesen |
| Plan und Ebenen | Kontextleiste, sieben Sichtbarkeitsgruppen, Wände fixieren; zusätzliche Werkzeug-, Zeichen- und Wandhilfen | Vollständiger Werkzeug-/Objektkatalog, weitere Objekt-Inspectoransichten |
| Weitere Menüs | Einträge für Import, Export, LiDAR, Satellitenkarte, Einladen; Kamera- und Exporthilfe gelesen | Übrige Hilfekapitel und zugängliche Untermenüs; Lesen getrennt von tatsächlichem Import, Scan, Teilen oder Versand |

## Erneuter Rundgang: Steuerung wiederhergestellt

Markus hat die offenen Punkte Sensor, Kameramodell und weitere Menüs erneut ausdrücklich beauftragt und verlangt, die verfügbaren Device-Hub-Steuerwege zu nutzen. Der Mac-Auftrag hat einen nativen Mac-Menüknopf sowohl über die aktuelle Screenshotposition als auch über das zugehörige Accessibility-Element geöffnet; beide Wege zeigten dasselbe Menü. Ein Koordinatenfehler wurde damit nicht bestätigt.

Anschließend wurde **Device Hub vollständig beendet**, wobei laufende Simulatoren erhalten blieben. Nach bestätigtem Prozessende wurden dieselbe App und die vorhandene Bildschirmverbindung erneut geöffnet. Danach reagierte das iPhone nachweislich auf drei Eingaben: Drei-Punkte-Menü öffnen, **Szenen & Shots** öffnen, über Zurück schließen. Das frühere reine Neuverbinden der Bildschirmfreigabe hatte diese Wirkung nicht gezeigt. Der unten dokumentierte Steuerblocker ist damit für diese drei Übergänge überwunden; keine pauschale Gesten- oder Gesamtabnahme.

Die gelesenen lokalen Versionsdateien nennen Device Hub **27.2 (255.31.3)** und Xcode **27.2 (25400.63.5)**. Apples [Releasehinweise zu Xcode 27.2](https://developer.apple.com/documentation/xcode-release-notes/xcode-27_2-release-notes) beschreiben einen behobenen Eingabeausfall nach Inaktivität, Kennung 182695157/FB23873443. Das war eine Diagnosehinweisspur, **kein Nachweis der Ursache auf diesem Mac**; eine bereits installierte 27.2-Fassung wurde weder aktualisiert noch gegen eine andere Toolchain getauscht.

Vor dem Neustart lag bereits das andere Dokument **Ohne Titel 7** mit null Shots und null Figuren vor; die Ursache dieses Dokumentwechsels ist nicht belegt. Im geöffneten Szenenbereich wurden Szene 1/Neue Szene, Shotliste Szene 1 mit getrennten Plusaktionen, Neuer Shot und die Anweisung zur Platzierung per Kamerawerkzeug gelesen. Darunter zeigt Speicherort & Teilen den Pfad iCloud Drive → ShotPlan und Ändern. Diese Anzeigen sind keine Prüfung einer neuen Szene, Dateiübertragung oder Zusammenarbeit. Danach wurde der frühere vorhandene Plan erneut geöffnet.

### Neue Ablesung und offene Werteabweichung

Der Mac-Auftrag hat im erneut geöffneten **Shot 2 / Kamera B** die Zuordnung A–D wieder als Menü geöffnet. Zusätzlich las er einen **Fotos**-Abschnitt mit **Straßenansicht wählen**, **Foto aufnehmen** und **Fotos aus Mediathek**. Der dortige Hilfetext beschreibt Referenz-/Storyboardbilder in Shotliste/PDF, Zeichnen auf Fotos sowie Apple Karten Umsehen. Das sind abgelesene Funktionen und Hilfen, keine ausgeführten Aufnahmen, Importe, Bildbearbeitungen, Kartenabrufe oder Ausgaben. Die Überschrift **Optik – Position 1** wurde gesehen; die genauen Sensor-/Modellfelder sind weiterhin nicht abgelesen.

Telefon-Taps und mehrere Züge bewegten die Oberfläche jetzt sichtbar. Die kleinen Fernbedienungszüge übersprangen jedoch den gesuchten mittleren Bereich; Radscrollen am Mac zeigte keine sichtbare Phone-Wirkung. Das ist ein enger Bedienbefund, keine geklärte App- oder Geräteursache und kein erneuter vollständiger Touchausfall.

Die Originalaufnahme `shotplan-optics-followup-1037.png` von 10:37 Uhr Europe/Berlin ist hier selbst angesehen und mit SHA-256 `b2dd7b1ef0d6ed6c07c03ce211fdee077b69c966b4ae0a0cef4010a2b938ac61` geprüft. Sie zeigt horizontal 39°, Kegellänge 1,50 m, Position 1 von 1, **Ausrichtung 127°** und **Anna/Ben/Clara** unter Im Bild. Die frühere Aufnahme zeigte **270°** und **Ben/Clara/David**. Der Mac berichtet außerdem aktuell **sechs statt zuvor fünf Kameramarker** im wieder geöffneten Dokument. Laut seiner anschließenden Nachlese waren die sechs Marker bereits in der Planansicht vor den neuen Inspektor-Gesten sichtbar; diese obere Ansicht enthielt keinen Richtungswert. Herkunft der Unterschiede bleibt ungeklärt, 127° ist erst im späteren unteren Bild belegt. Unveränderte Planwerte oder eine erfolgreiche Prüfung automatischer Figurenerkennung werden daraus nicht abgeleitet.

Markus wurde über die Unterschiede informiert. Weitere Gesten im Originalformular wurden gestoppt; vorhandene frühe Aufnahmen sollen den Zeitpunkt eingrenzen. Kein blindes Zurücksetzen auf 270°, Löschen eines unbekannten Markers oder pauschales Rückgängigmachen. Falls weitere experimentelle Bedienung nötig wird, soll sie in einer klar benannten, erhaltenen Testkopie erfolgen. Der Beleg ist `optics-followup-1037.safe.json`, die unabhängige Bildprüfung `server-optics-1037-review.safe.json` im privaten Ordner. Um 10:41 Uhr unterbrach ein Anruf die Geräteansicht; er wurde nicht bedient. Sensor-/Modellprüfung und restliche Menüansichten sind weiterhin offen.

Nach Markus’ erneuter Fortsetzungsanweisung wurde die Appansicht frisch geprüft: **ShotPlan ist wieder sichtbar**. Der zusätzlich geöffnete **Accessibility Inspector** ließ sich laut Mac-Auftrag mit dem physischen iPhone verbinden, lieferte beim begrenzten Versuch am sichtbaren Formularfeld jedoch keine lesbaren Formularelemente. Der Element-Lesemodus wurde wieder beendet. Das ist kein Nachweis, dass ShotPlan generell keine Accessibility-Informationen bereitstellt. Apples [Anleitung zur Elementprüfung](https://developer.apple.com/documentation/accessibility/inspecting-the-accessibility-of-screens) beschreibt diesen alternativen Leseweg; sein Erfolg wurde hier nicht erreicht. Die sichere Sichtprüfung weiterer App-Menüs wird fortgesetzt. Der Anruf ist damit kein fortbestehender Blocker.

### Neu gelesen: integrierte Kamera- und Exporthilfe

Der Mac-Auftrag hat anschließend die tatsächliche Hilfe **Shots, Shotliste & Fotos** geöffnet. Dies erweitert den früheren unvollständigen Inspectorbefund:

- **Brennweite & Sensor:** Die Anleitung nennt 12–200 mm, Schnellwerte von 18 bis 135 und die Wahl des Sensorformats im Inspector. Sie beschreibt den Kegel als Darstellung des echten Bildwinkels; die Kegellänge ist getrennt einstellbar. Das ist eine gelesene Produktbeschreibung, kein eigener Nachweis der Rechenrichtigkeit. Die einzelnen Sensoroptionen und ein Kameramodell sind weiterhin nicht gelesen.
- **Kamerafahrt:** Laut Hilfe hat jede Position eine eigene Richtung und Brennweite; eine Änderung entlang der Fahrt kann damit beispielsweise einen Zoom darstellen. Das ist nicht als Animation oder getesteter Bewegungspfad belegt.
- **Figuren im Bild:** In einem später gelesenen und inzwischen hier anhand des Originalbilds geprüften Teil der Anleitung wird die automatische Anzeige der Figuren im Bildwinkel beschrieben. Damit ist der beabsichtigte Zweck von Im Bild eingegrenzt; geometrische Richtigkeit, Verdeckung, Figurenverschiebung und Speicherung wurden nicht ausprobiert. Die frühere Änderung der Namensliste ist dafür weiterhin kein eigener Verhaltensnachweis.
- **Einstellungsgröße und Bewegung:** Dolly, Schiene und Kran werden laut Hilfe als Schiene dargestellt. Die eigene Shotnummer kann beispielsweise 2A sein; sie ist damit laut Anleitung nicht auf eine laufende Ganzzahl beschränkt.
- **Export & PDF:** Die Anleitung beschreibt die Mehrfachwahl von Szenen, ganzen Plan oder Ausschnitt, Hoch-/Querformat, eine Planseite pro Szene und je Shot Plan/Fotos/Angaben sowie eine Liste. Eine Szenenübersicht ist optional. Die anschließende Vorschau bietet laut Hilfe Seitenreihenfolge, Ausblenden, Layoutvorgaben und Dateiname. Zusätzlich sichtbar sind PNG-Ausgabe und ein Grundrissexport ohne Figuren und Kameras zur Übernahme in eine Grundrissbibliothek anderer ShotPlan-Nutzer. Das Dateiformat dieser Grundrissausgabe ist im sichtbaren Text nicht genannt. Es wurde keine Datei erzeugt oder geteilt.

Die beiden Originalbilder wurden auf den Server übertragen, hier selbst angesehen und mit den gemeldeten Hashes verglichen: `shotplan-help-camera-sensor.png` (`2eaed1223d8e8f28199f8ab4512115bd680ae9a94ebc7eaca41606371ba50a83`) und `shotplan-help-export-pdf.png` (`8ef822bb8169da6d1820c7e0d9038154f1bab89c793cd199bc9a0aec0ce304d3`). Brennweite/Sensorformat, Kamerafahrt, Nummer und die beschriebenen PDF-Optionen sind darin lesbar. Die spätere Aussage zur automatischen Figurenanzeige ist im zusätzlichen Bild unten geprüft. Untere Fortsetzungen zu Fotos beziehungsweise Grundrissbibliothek liegen teilweise außerhalb dieser ersten beiden Bilder und werden daraus nicht ergänzt. `help-camera-export-followup.safe.json` enthält die getrennte Mac-Ablesung; `server-help-camera-export-review.safe.json` die unabhängige Gegenprüfung. Das Original-Inspectorblatt ließ sich inzwischen mit Escape über die vorübergehend aktivierte Tastaturerfassung schließen; diese steht wieder auf Aus. Keine erneuten Reglergesten im Original.

### Weitere Hilfekapitel und Untersuchungskopie

Der anschließende Mac-Rundgang hat folgende zusätzliche Bedienhinweise gelesen. Die drei gesicherten Originalbilder sind inzwischen übertragen, hier angesehen und mit den gemeldeten Hashes geprüft:

- Fotos lassen sich aufnehmen oder auswählen und mit Beschriftung im Vollbild öffnen.
- In der Shotliste wird zum Sortieren links lange gehalten und gezogen. Das Antippen eines Shots wählt laut Hilfe seine Kamera und blendet andere aus.
- Ein Doppeltipp hält ein Werkzeug mit einer Pin-Kennzeichnung aktiv; langes Drücken öffnet seine Hilfe.
- Die Werkzeugleiste liegt laut Hilfe auf dem iPad links, auf dem iPhone unten. Aktives Werkzeug und kurze Bedienhinweise sind sichtbar. Nach einmaligem Benutzen wechselt das Werkzeug normalerweise zurück zur Auswahl.
- Ein zusammenhängender Wandzug lässt sich laut gesonderter Mac-Ablesung am Startpunkt schließen oder offen beenden; die letzte Ecke kann zurückgenommen werden. Weitere gelesene Wand-/Türangaben: genaue Wandlänge und Andocken an Enden, fixierte Wände aus Auswahl/Lasso ausschließen, Türen an Wänden einrasten und Breite/Öffnung im Inspector bearbeiten. Diese Wand-/Türabschnitte sind in den drei übertragenen Bildern nicht enthalten; die gesamte Griffbedienung wurde nicht gelesen.
- Kameras richten sich laut Hilfe zur nächsten Figur aus. Ziehen ab einer Kamera ergänzt eine Fahrt.
- Textgröße sowie Farbe/Stärke von Freihandlinien sind beschrieben; auch abgeschlossene Striche lassen sich laut Anleitung bearbeiten.
- Der sichtbare Schluss des Figurenabschnitts nennt Name, Farbe und Größen Kind/Teen/Erwachsen. Der vorangehende abgeschnittene Teil bleibt offen.

Diese Hinweise sind keine ausgeführten Gesten- oder Speicherungstests. Die genauere Werkzeugliste bleibt vom bereits beobachteten Menü- und Hilfebestand begrenzt.

Die zusätzlichen Originale im privaten Belegordner: `shotplan-help-photos-shotlist.png` (`b27b6c3a31ccc49088662549d302b21a4be53eb323ac40873b7749f493b9d27c`), `shotplan-help-tools-overview.png` (`85e15faf4df82ad28efdfc6aac619ec722e612343ddec672ea4616923e02a9df`), `shotplan-help-tools-camera-text-pen.png` (`16e4bc4af77d7d88d2b5a336fc2456f564986e659fdbf911a1cadfc529e419b8`). `help-tools-photos-closeout.safe.json` trennt Bildinhalte, zusätzliche reine Ablesungen und Gerätegrenzen. `server-help-tools-closeout-review.safe.json` dokumentiert die unabhängige Gegenprüfung.

Für weitere Versuche wurde laut Mac-Rückmeldung das vorhandene Dokument über Duplizieren als **Ohne Titel 8** kopiert und anschließend in **CG-Inspection-20261130** umbenannt. Nach Return steht die neue Datei vorn in der Übersicht; **Ohne Titel** ist getrennt vorhanden. Die Kopie wurde jedoch **nicht erfolgreich geöffnet oder über ihren Editor-Titel verifiziert**. Zwei Öffnungsversuche scheiterten mit `noWindowsAvailable` in der Mac-Steuerung, während die Accessibility-Ansicht weiter lesbar war. Ein veraltetes Ziel hatte ausschließlich einen Mac-Filter geöffnet; dieser wurde mit Escape geschlossen und die Tastaturdurchleitung wieder ausgeschaltet. Keine Sensorprüfung in der Kopie oder unveränderten Originalwerte daraus ableiten. Die frische Appzuordnung und normale Fenstersteuerung zeigten abschließend wieder die Dateiansicht mit der Kopie; vor einem weiteren Öffnungstipp beendete Markus die Erkundung. Ein erfolgreicher neuer Phoneklick und die Ursache der Fensterstörung sind damit nicht belegt. Die Kopie bleibt erhalten.

**Anschließende Betreiberentscheidung:** Markus schrieb im Mac-Auftrag „ok dann lass merken was wir haben“ und verlangte einen Verbesserungsvorschlag für CineGenius. Die weitere Geräteerkundung wird deshalb nicht als Voraussetzung für den Vorschlag fortgesetzt. Der erreichte Stand und die Kopie bleiben erhalten; die konkrete Sensorliste, Kameramodellauswahl und übrige nicht gelesene Untermenüs sind weiterhin offene Referenzfragen. Das ist ein beendeter Erkundungsabschnitt mit Grenzen, keine vollständige Appanalyse oder Abnahme.

## Früherer Prüfstand: tatsächliche Shotliste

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

Markus verlangte nach dem nicht gefundenen Regler ausdrücklich die weitere Bedienung durch den Agenten. Der allein zuständige Mac-Auftrag prüfte daraufhin die nativen Controls, aktivierte das Fenster, schaltete die Tastaturerfassung kurz ein und wieder auf den ursprünglichen Aus-Zustand, prüfte Scrollen und einen gezielten Zug an der freien Sheetkante. Anschließend beendete er ausschließlich die Bildschirmfreigabe, sah den leeren View-Screen-Zustand und verband diese neu. Ein einzelner erneuter Zug bewirkte wiederum keine sichtbare Phone-Reaktion; Livebild und native Mac-Bedienung funktionierten. Kein App-/Gerätereset, Unpairing, Installieren oder Ändern von Sicherheitsfreigaben. Weitere blinde Eingabeversuche wurden damals beendet. Im damaligen namensgefilterten Suchlauf war nur Device Hub gefunden worden; eine bereits eingerichtete funktionierende Alternative war nicht bestätigt. Der vollständige Menürundgang war zu diesem Zeitpunkt durch die nicht wirksame Fernbedienung blockiert. Die spätere Wiederherstellung und erneute Prüfung weiterer Lesewege stehen oben; die ursprüngliche Ausfallursache bleibt ungeklärt.

## Erste Inspektion vor der erweiterten Nachprüfung

Der zuständige Mac-App-Auftrag hat die bekannte physische iPhone-Verbindung verwendet. Die ersten beiden Originalbilder wurden mit der Screenshotfunktion von Device Hub gespeichert, auf den Server übertragen und hier angesehen. Der ergänzende Rundgang öffnete den Inspector eines bestehenden Shots sowie Kamera-, Einstellungsgrößen-, Bewegungs- und Ebenenmenüs. Laut damaligem Bedienprotokoll wurde die bestehende Plandatei geöffnet, ohne beabsichtigte Bearbeitung oder Export. Das ersetzt keinen Dateivergleich; die später festgestellten Unterschiede sind oben dokumentiert. Keine Aufnahme, Installation oder Bestellung wurde ausgeführt.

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
| Brennweite | 35 mm in der Shotliste. Später gelesene Hilfe beschreibt 12–200 mm und Schnellwahl 18–135 im Inspector; tatsächliche Bearbeitung ungeprüft. | Millimeterangabe; bei Katalogwahl geprüfte Auswahlwerte, eigene Eingabe begrenzt validiert. |
| Objektivart | Nicht belegt | Festbrennweite, Zoom, anamorphotisch. |
| Sensor, Aufnahmemodus, Seitenverhältnis | Sensorformatwahl und zugehöriger Bildwinkel in der später gelesenen Hilfe beschrieben. Konkrete Sensoroptionen, Kameramodell und weitere Aufnahmeangaben noch nicht gelesen. | Kein entsprechender Bestandteil der untersuchten Kameraeinstellungen. |
| Kamerahöhe, Neigung, Schwenkziel | Höhe im gelesenen Inspector nicht gefunden; weitere Raumorientierung nicht belegt | Horizontale Rotation vorhanden; keine Höhen-/Neigungsberechnung im untersuchten Modell. |
| Fokusdistanz, Blende, Schärfentiefe | Offen | Keine entsprechende optische Berechnung im untersuchten Modell. |
| FPS, Verschluss, ISO, Weißabgleich | Offen | Kein entsprechendes strukturiertes Kamera-Setup im untersuchten Modell. |
| Shot-/Szenenverknüpfung | Eigener Szenen-Inspector; nachträglich geöffnete Shotliste mit Szenentitel, Shot-/Figurenzählern und fünf Karten einschließlich Kamera, Brennweite und Bewegung. Bearbeitung/Speicherung ungeprüft. | Shot mit Kamera-ID, Titel, Notiz und optionaler Shotlisten-ID; kein vollständiger Setup-Schnappschuss. |
| Kamerabewegung | Neun Bezeichnungen, Positions-/Richtungsfeld und Kurvenhilfe sichtbar; spätere Hilfe beschreibt eigene Richtung/Brennweite je Position und Schienendarstellung für Dolly/Schiene/Kran. Fahrt nicht ausgeführt; die unterschiedlichen Richtungswerte bleiben oben dokumentiert. | Dolly-/Schienensymbole und allgemeiner Bewegungspfad, keine daraus belegte zeitliche Animation. |
| Personen je Shot | „Im Bild“ mit drei sichtbaren Namen; späterer Hilfetext beschreibt die automatische Anzeige im Bildwinkel, inzwischen hier im Originalbild gelesen. Tatsächliche Ermittlung und geometrische Richtigkeit ungeprüft. | Personenmarker vorhanden; im untersuchten Shotmodell keine eigene Zuordnung von Personen zum Shot. |
| Referenzbilder je Shot | Fotos-Abschnitt mit Straßenansicht, Aufnahme und Mediathek laut Mac-Ablesung. Ergänzende Original-Hilfebilder belegen Referenz-/Storyboardbilder, Vollbild mit Beschriftung und Zeichnen auf Fotos. Nicht ausgeführt. | Foto-/PDF-Grundrissvorlagen vorhanden; im untersuchten Shotmodell kein eigenes Referenzbildfeld. |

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

## Konkreter Verbesserungsvorschlag für CineGenius

Auf Wunsch von Markus: ein Vorschlag auf Basis des vorhandenen CineGenius-Editors und der oben getrennt belegten Referenz. **Noch nicht umgesetzt oder zur Installation vorgesehen.** Der Nutzer wählt weiterhin seine berechtigte Location beziehungsweise seinen vorhandenen Plan; es entsteht kein zweiter Scanner oder getrenntes Ablagesystem.

| Reihenfolge | Sichtbares Ergebnis | Einfache Bedienung und Grenze |
|---|---|---|
| 1. Kamera und Shot direkt bearbeiten | Ein Antippen der Kamera öffnet eine kleine Leiste und einen kompakten Inspector: stabile Shotkennung, Kamera-Zuordnung, Farbe, Einstellungsgröße und Bewegung. | Kamera ohne Pflichtformular platzieren. Details nur bei Bedarf ausklappen. Bestehende Zweifinger-Navigation, Drehen und Rückgängig erhalten; keine Umnummerierung beim Ausblenden. |
| 2. Vorhandene Shotliste mit eigenen Einstellungen erweitern | Eine Liste zeigt Vorschaubild, Shotkennung, kurze Beschreibung und Kameraangaben. Antippen führt zum zugehörigen Setup; Reihenfolge lässt sich ändern. | Dieselbe Kamera kann in mehreren Shots vorkommen. Position und Optik eines gesicherten Shots dürfen sich nicht durch Bearbeitung eines anderen ändern. „Nur diesen Shot zeigen“ bleibt eine erkennbare, zurücksetzbare Ansicht. |
| 3. Fotos und Notizen am Shot | Referenz-/Storyboardfoto, Bildunterschrift und einfache Markierungen direkt beim zugehörigen Shot. | Vorhandene Medien- und Kontogrenzen verwenden. Originalbilder erhalten; Markierungen getrennt speichern. Keine automatische Cloudfreigabe oder neue Medienbibliothek. |
| 4. Optik und Bewegung verständlich machen | Bestehende Objektivwahl um einen klaren Sensor-/Aufnahmeausschnitt ergänzen; Blickwinkel bei vollständigen Angaben berechnen. Bewegungspunkte können eigene Richtung/Brennweite erhalten. | Ohne ausreichende Angaben bleibt der Winkel ausdrücklich manuell geplant. Keine erfundenen Sensorwerte, keine automatische Kamera-Hardwaresteuerung. Kameramodellbibliothek, Fokus-/Schärfentiefenrechner und Animation sind separate spätere Erweiterungen. |
| 5. Plan lesen und ausgeben | Kamera, Blickkegel, Personen, Licht und Grundriss einzeln ein-/ausblenden; sauberer Grundriss als wiederverwendbare Basis; PDF mit gewählten Shots und Fotos. | Bestehenden Katalog mit acht Kategorien und 132 Objekten erhalten. Vor der Ausgabe Vorschau mit Szenen-/Shotauswahl und Seitenreihenfolge. Nur gewählte, berechtigte Inhalte ausgeben; vorhandenen Export erweitern. |

**Empfohlener erster umsetzbarer Abschnitt:** Punkt 1 und die vereinfachte Bedienung der vorhandenen Shotliste aus Punkt 2 zusammen entwerfen. Ein vorhandener Plan → Kamera antippen → Shot benennen und einstellen → in der Shotliste wiederfinden → zurück in denselben Planausschnitt. Zuerst diesen kurzen Ablauf auf dem iPhone prüfen, danach Referenzbilder und weitergehende Optik ergänzen. Kamera-/Shotkennungen und bestehende Archive müssen von Anfang an stabil bleiben.

Zusätzlich sinnvoll, aber nachrangig: Werkzeug dauerhaft aktiv halten mit sichtbarer Kennzeichnung, zusammenhängende Wandzüge, wieder editierbare Freihandlinien und eine geometrische Übersicht der Figuren im Blickwinkel. Vor einer Umsetzung jeweils gegen den neuesten Mac-Quellstand prüfen, was bereits vorhanden ist. Die Figurenübersicht darf keine Sichtbarkeit durch Wände oder tatsächliche Bildkomposition behaupten, wenn dafür nur eine einfache Draufsicht ausgewertet wird.

## Umsetzung und Abnahme

Diese Bestandsaufnahme ändert keine Appfunktion. Ein späterer Auftrag braucht eine konkrete Vorschau auf dem vorhandenen CineGenius-Editor. Kein zweiter Scanner, keine neue unabhängige Dateiablage und kein Ersatz des neuesten Mac-Quellstandes.

Für eine spätere Implementierung wären insbesondere zu prüfen: Kamera auswählen/ändern/zurücknehmen, kein Verschieben beim Zweifingerwechsel, Blickrichtung nach Planrotation, unveränderte Kennungen beim Ausblenden, Shotvarianten ohne Änderung des Originals, Speichern/Neustart/Altdaten, Kontowechsel und widerrufene Locationrechte, Tastatur und große Schrift auf dem iPhone, PDF-/Bildausgabe derselben Auswahl. Neue Texte in allen 17 gemeinsamen Katalogen; tatsächliche native Vollabdeckung separat ausweisen.

Untersuchte Quellen: `PlanEditor.swift`, `FilmPlanEquipment.swift`, `PlanEditorViews.swift`, `PlanEditorCanvas.swift`, `FilmPlanEquipmentFields.swift`, `ScannerModel.swift`. Die begrenzte Geräteinspektion umfasst jetzt auch die Kamera-/Shotangaben. Export, Import, Scan, Satellitenkarte, Einladungen, versteckte Werkzeuge, Gesten, Speicherung und Barrierefreiheit sind keine vollständig geprüften Abläufe. Es wurde nichts installiert oder veröffentlicht.

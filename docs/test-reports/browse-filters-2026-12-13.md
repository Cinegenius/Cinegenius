# Vereinfachte Verzeichnisfilter · 13. Dezember 2026

## Auftrag und Verhalten

Markus beschränkt den Umbau auf leichter zugängliche Filter bei Crew/Locations und ergänzt ausdrücklich den Marktplatz. Normale Website: Stadt/Ort, Gewerk beziehungsweise Kategorie, Land und optionaler Umkreis stehen direkt vor der Stichwortsuche. Der bestehende vollständige Dialog bleibt unter „Mehr Filter“ erreichbar. Kleine Handys zeigen Stadt und Kategorie in voller Breite; Land und Umkreis stehen nebeneinander. Ab Tablet/Laptop werden die vier Felder nebeneinander angeordnet.

Städte werden über die bestehende globale Ortssuche bewusst ausgewählt; getippter Text allein wird kein kanonischer Ort. Der Umkreis wird erst bei bekanntem Stadtmittelpunkt verfügbar. Ortswechsel und Zurücksetzen verwerfen einen alten Radius. Zurücksetzen entfernt auch einen lediglich getippten Ortsentwurf. Beim Rückweg vom Detail bleiben die bestehenden Filterzustände erhalten. Crew startet weiterhin weltweit bunt gemischt; keine automatische Standortabfrage hinzugefügt. Bestehende Kategorie-IDs, Karten, Kacheln, Reihenfolge, Hintergrund und weitergehende Fachfilter bleiben erhalten.

Die gemeinsame native Werkzeugleiste bleibt unabhängig. Nur drei Website-Verzeichnisse aktivieren die vorhandene Radius- und lesbare Ortslabel-Logik zusätzlich zur bisherigen nativen Darstellung. Alte Ortswerte werden ohne `legacy:`-Präfix dargestellt. Keine neue Schnittstelle, Datenmigration, Rechtevergabe, KI-Nutzung oder Ereigniserfassung.

## Prüfungen

85 unterschiedliche bestehende Fachfälle aus acht Dateien bestanden (der erste Lauf 84/85, der fehlende Fall nach Korrektur des externen Testloaders in 33 überlappenden Ortssuchfällen bestanden). Die sechs letzten Ortslabel-Fälle sind Teil dieser Menge. 22 gemeinsame Designfälle und 17 Sprachkataloge mit 13.783 Schlüsseln bestanden. Kein neuer Lintbefund gegenüber `8a12e75b`; zwei bestehende Fehler und sechs bestehende Warnungen bleiben ausdrücklich dokumentiert.

19 abschließende tatsächliche Chromium-Konfigurationen für die drei Website-Verzeichnisse: Deutsch bei 320/393/1280 Pixeln sowie alle weiteren 16 Sprachen bei 393 Pixeln. Geprüft sind Ortssuche, Tastaturauswahl, Umkreis, Kategorie/Land, Zurücksetzen, Detail und tatsächliches Zurück, Fehleranzeige/Wiederholung, Scrollfreigabe und horizontale Grenzen. Die tiefen Abläufe laufen in den drei deutschen Größen; die anderen Sprachen prüfen den Grundablauf und die Geometrie. Keine Seiten-/Konsolenfehler in den bestandenen Fällen.

Eine gesonderte Konfiguration bestätigt die bestehende native Leiste und das Ausbleiben der zusätzlichen Web-Felder in allen drei Bereichen. Zwei zusätzliche abschließende Konfigurationen bei 320/1280 Pixeln prüfen Altortanzeige, tatsächliche Ortsauswahl, Mindest-Bedienflächen und Überlauf. Diese letzten Darstellungsprüfungen laden auch die erzeugten CSS-Module, zusätzlich zum gemeinsamen globalen Filterstil. Das ist keine echte native Geräteprüfung. Die Konfigurationen enthalten jeweils mehrere Seiten und werden nicht zu unabhängigen Nutzerfällen addiert.

Vollständiger finaler lokaler Next-/TypeScript-Bau: Exit 0, 270.438 Sekunden, 4046 Eingaben während des Baus unverändert. Reguläres `npm run build`, bestehende 4096-MB-Prozessgrenze, keine ausgeschaltete Prüfung. Danach nur Prüfbericht und Inventarnachträge. Produktdateihashes bleiben identisch.

## Gegenbelege und Grenzen

Die frühen Browserversuche enthielten ausschließlich Fehler der Prüfumgebung: doppelte visuelle/Screenreader-Zähltexte, falsche Profil-Linkerwartung, fehlende kanonische Berufs-ID im Fixture, zu breiter Chipselektor und unverändert erneut gefüllter Altort ohne Eingabeereignis. Ein portugiesischer Tastaturschritt lief parallel zum Gesamtbau in ein Zeitlimit; eine Produktursache wird daraus nicht behauptet. Ein App-Prüfmarker wurde vor Erstellung des HTML-Elements gesetzt; anschließend war ein veralteter CSS-Klassen-Selektor im Test statt des tatsächlichen Toolbar-Datenmerkmals verwendet. Beide Prüfannahmen wurden ausschließlich im Harness berichtigt. Originalprotokolle und Bilder bleiben erhalten.

Der erste Gesamtbau wurde vor der abschließenden Altortkorrektur bewusst beendet; ein weiterer erreichte erfolgreiche Kompilierung, brach bei der Typprüfung mit Terminalstatus 143 und „Killed“ ab. Die genaue Ursache ist nicht belegt. Der zu diesem Checkout gehörende zurückgebliebene Typprüfer wurde anschließend gezielt beendet. Keine Produktionskapazität oder Bauprüfung geändert.

WebKit konnte wegen fehlender Hostbibliotheken nicht starten. Chromium-Komponentenläufe verwenden echte Verzeichnis-/Filter-/Navigationskomponenten mit synthetischer Anmeldung und API sowie ersetzter Karten-Engine; sie sind keine echte angemeldete Live-/Safari-/Geräteabnahme. Locations-/Marktplatzradius bleibt wie bisher kontogebundener Ansichtsstatus; die geteilte URL enthält den Ort, nicht diesen Radius. Keine vollständige Radius-Wiederherstellung auf einem anderen Gerät behaupten.

PostHog wurde erneut lesend angefragt und meldet fehlendes `error_tracking:read`; keine Fehlerfreiheit daraus ableiten. Der tägliche Prüfagent bleibt aus. Keine Liveveröffentlichung in diesem Paket; der separate native Work-Kandidat bleibt unverändert.

## Belege

`/srv/cinegenius/handoffs/20261213-browse-filters/` mit finalen Produktdateihashes, Browserläufen, negativen Vorläufen, Fach-/Sprach-/Designprüfungen, Lint-Vergleich und vollständigem Bau. Ausgangsbasis `8a12e75b`, Arbeitszweig `codex/browse-filters-20261213`.

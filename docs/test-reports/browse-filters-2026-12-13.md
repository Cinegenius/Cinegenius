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

PostHog wurde erneut lesend angefragt und meldet fehlendes `error_tracking:read`; keine Fehlerfreiheit daraus ableiten. Der tägliche Prüfagent bleibt aus. Die Vorbereitung erfolgte ohne Liveveröffentlichung; der folgende gesonderte Liveauftrag ist unten dokumentiert. Der separate native Work-Kandidat bleibt unverändert.

## Belege

`/srv/cinegenius/handoffs/20261213-browse-filters/` mit finalen Produktdateihashes, Browserläufen, negativen Vorläufen, Fach-/Sprach-/Designprüfungen, Lint-Vergleich und vollständigem Bau. Ausgangsbasis `8a12e75b`, Arbeitszweig `codex/browse-filters-20261213`.

## Veröffentlichung nach direktem Liveauftrag

Runtime `5fdbe63c070fd70abe92cf825f49d827301f0263`, Deployment `dpl_AkKFRibTihx44dSxbPcTTVDBmXsY`, 13. Dezember 2026 um 13:35:50 UTC (14:35:50 Uhr MEZ). Sauberes `main == origin/main`, bestätigte bestehende Projektidentität und normaler geschützter `deploy:production`-Aufruf. Vollständiger gehosteter Next-/TypeScript-Bau Exit 0, 197,867 Sekunden; 4047 Releaseeingaben und 44 Umgebungsmetadaten unverändert. Keine Migration, Rechte-/Datenänderung oder Übernahme des separaten Native-Work-Kandidaten.

18 HTTP-Prüfungen auf beiden .co-Einstiegen bestätigen öffentliche Seiten, nur drei neue Filterleisten und die jeweiligen Länder-Schnittstellen. Vier tatsächliche anonyme Chromium-Konfigurationen (beide .co-Einstiege, 320/1280 Pixel) prüfen jeweils Crew, Locations und Marktplatz mit echten öffentlichen Daten: Ortssuche/Berlin, 50-km-Umkreis, Kategorie, Land, Zurücksetzen, Dialog/Escape, Scrollfreigabe, 44-Pixel-Flächen und horizontalen Überlauf. Keine Konsolen-/Seitenfehler, keine fehlgeschlagenen API-Antworten und keine API-Schreibaufrufe im abschließenden Lauf. Zwei ergänzende Größen prüfen fertig geladene Listen und das engere Berlinergebnis: Crew 343/33, Locations 36/8, Marktplatz 172/21 zum Prüfzeitpunkt. Diese Momentaufnahmen sind keine dauerhaften Bestandszahlen.

Erster Live-Harness: ein vorübergehend verborgenes Streamingsegment führte zur doppelten Locator-Auflösung; fünf absichtlich blockierte automatische Übersetzungs-POSTs verursachten fünf Konsolenfehler. Ursprüngliche Belege unter `production/first-browser/`. Nur der Harness wurde auf sichtbare Inhalte begrenzt und die vorhandene Originaltext-Präferenz vor Navigation gesetzt; keine Produktkorrektur oder erneute Veröffentlichung. Alle übrigen APIs und Inhalte blieben echt. Die erste Bildserie erfasste Ladezustände nach Reset; die ergänzende Serie bestätigt fertig geladene Ergebnisse.

Kurze Runtime-Nachlese vom Releaseabschluss bis 13:38:52 UTC ohne Fehler, keine Aussage über dauerhafte Fehlerfreiheit. Der Produktionsbau protokolliert eine unveränderte Startseiten-Empfehlungswarnung; deren Behebung war kein Teil dieses Filterpakets. Weiterhin keine angemeldete Live-/Safari-/physische Geräteabnahme. PostHog meldet fehlendes `error_tracking:read` (Projekt-Skills zudem ohne `llm_skill:read`); keine neue Erfassung, täglicher Agent aus. .de-Zuordnung nur als Provider-Metadatum geprüft. Quellenstand des Livegangs und alle Prüfungen: `/srv/cinegenius/handoffs/20261213-browse-filters/production/receipt.safe.json`.

# Firmen, Marktplatz, Locations und Berufsbegriffe · 1. Dezember 2026

## Veröffentlichung

Nach Markus’ „stell auch live wenn ferig“ veröffentlicht: Runtime `53f1249c` / Deployment `dpl_DeAUG91VUNta9dnDtrCHbcn1Nrkk`, READY und beide .co-Adressen unabhängig geprüft. 46 Firmenkategorien in zehn durchsuchbaren Gruppen, Stunts & Action als 16. Marktplatzbereich mit sieben Ausrüstungs- und fünf ergänzenden Dienstleistungskategorien sowie 24 gemeinsame Locationtypen. Setkostüm-Anzeige und regionale Suchbegriffe bei unveränderten Berufs-IDs. Vollständiger lokaler und gehosteter Next-/TypeScript-Build, 17 Sprachkataloge, 22 Designprüfungen, 38 Komponenten-Browserfälle sowie 20 anonyme Live-HTTP- und 24 Live-Browserfälle bestanden. Metadaten aller 24 Umgebungswerte unverändert; keine Datenbankmigration, Bestandsänderung, Nachricht, zusätzliche KI-Aktivierung oder native Installation. Echte angemeldete Speicherung und native Geräteprüfung bleiben separat. Beleg: `/srv/cinegenius/handoffs/20261201-catalog-expansion/production/receipt.safe.json`.

Die nachfolgenden Abschnitte dokumentieren den Kandidaten vor dem Livegang. Öffentliche Kategorie-Dropdowns zeigen weiterhin nur Bereiche mit tatsächlich veröffentlichten Angeboten; alle neuen Kategorien stehen in der Anlage/Bearbeitung bereit. Die Liveprüfung legt keine künstlichen Stuntangebote an und bestätigt keine echte angemeldete Speicherung. Die neuen Stunt-/Dienstleistungsfilter werden zusätzlich direkt über die öffentliche API geprüft. Der erste öffentliche Browserlauf wartete auf globale Netzwerkruhe und lief in ein Zeitlimit; eine getrennte Diagnose zeigte die sichtbare Firmenliste mit 24 Links, keinen Skriptfehler, keinen Überlauf und eine noch offene Hintergrund-Fetchanfrage. Der abschließende öffentliche Prüfschritt wartet deshalb auf Clerk-Bereitschaft und sichtbare Verzeichnisbedienung; für die Auth-Formulare bleibt der bereits bewährte vollständige Ladevorgang erhalten. Keine Anwendungskorrektur oder Zugriffslockerung dafür. Erstlauf und Diagnose bleiben erhalten. Beim WebKit-Prüfprozess fehlte zunächst das vorhandene lokale GIO-TLS-Modul; es wurde ausschließlich für diesen Prozess eingebunden, ohne Zertifikatsprüfung auszuschalten. Der anschließende Mehrseitenlauf protokollierte abgebrochene Fetch-/Clerk-Ladevorgänge beim Seitenwechsel. Die abschließende WebKit-Prüfung verwendet daher zwölf getrennte direkte Seitenaufrufe und erfasst Fehler während des geladenen Seitenzustands; absichtliches Schließen der Testkontexte wird getrennt behandelt. Das ist kein Nachweis einer fehlerfreien mehrseitigen Navigation oder einer echten Safari-Geräteabnahme. Die zwölf zuvor fehlerfreien Chromium-Fälle bleiben separat dokumentiert.

## Kandidatenstand vor Veröffentlichung

Historischer Status: geprüfter Funktionskandidat auf `codex/company-directions-20261201`; vollständiger Build bestanden, Veröffentlichung folgt. Markus hat inzwischen ausdrücklich „stell auch live wenn ferig“ beauftragt. Ausgangsbasis `bf8824cd5e6dd8ff5a734435243c1549bf9fd203` (aktueller veröffentlichter Hauptstand bei Beginn). Markus beauftragt breite Branchenabdeckung, ausdrücklich Stunts, Requisitenverleih, Setkostüm und Begriffe aus Brasilien, Mexiko und Marokko.

## Umfang

| Bereich | Vorher | Kandidat |
| --- | --- | --- |
| Firmen | 27 Kategorien | 46 stabile Kategorien, in zehn aufklappbaren Gruppen; Suche und Mehrfachauswahl in Einrichtung und Bearbeitung |
| Marktplatz | 15 Bereiche | 16 Bereiche einschließlich Stunts & Action; sieben Stunt-Ausrüstungskategorien und fünf ergänzende Dienstleistungen |
| Locations | neun gemeinsame Grundtypen, sieben im Schnellstart | 24 gemeinsame Typen in Schnellstart, geführter Anlage, normaler Anlage/Bearbeitung und Filtern |
| Berufe | 962 bestehende Rollen | dieselben Rollen/IDs; drei historische Garderobier-Bezeichnungen im deutschen Formular als Setkostüm angezeigt, regionale Suchbegriffe ergänzt |

Firmen decken Produktion/Produktionsservice, Verleih, Studios, Virtual Production, Postproduktion, Schnitt, Color Grading, Tonpost, Synchronisation, Untertitel, Audiodeskription, Animation, VFX, Agenturen, Ausstattung, Kostümfundus, Setbau, SFX, Stunts, Logistik, Transport, Versorgung, Catering, Sanitätsdienst/Brandschutz, Filmtiere sowie Filmverleih/Weltvertrieb ab. Requisitenverleih, Requisitenfundus und internationale Suchbegriffe finden die vorhandene Kategorie `requisite`; keine zweite konkurrierende Funduskategorie. Anbieter können mehrere Richtungen auswählen.

Stunt-Ausrüstung: Matten/Fallschutz, Airbags/Auffangsysteme, Rigging/Seile, Protektoren, Trainings-/Kampfchoreografie-Zubehör, weiche/Bruchrequisiten und weiteres Zubehör. Dienstleistungen: Stunts/Kampfchoreografie, praktische Effekte/Pyrotechnik, Location Scouting/Motivbetreuung, Transport/Setlogistik, Untertitel/Audiodeskription. Bereits vorhandene SFX-, Requisiten-, Kostüm-, Kamera-, Licht-, Ton-, Grip-, Fahrzeug-, Masken-, Bau-, Produktions-, Catering- und Sicherheitsbereiche bleiben erhalten. `stunt-car` bleibt Fahrzeug, `stunt-kostuem` bleibt Kostüm. Dienstleistungsangebote behalten ihren eigenen Preis-/Angebotsvertrag.

Neue Locationtypen: Hotels/Riads/Unterkünfte, historische Gebäude/Paläste, Kultur/Theater/Museen, Bildung, Kliniken/Medizin, Sport/Freizeit, Handel/Märkte, Verkehr/Infrastruktur, Höfe/Landwirtschaft, Strände/Gewässer, Wald/Parks, Berge/Felsen, Wüsten/Dünen, Dächer/Terrassen und Leerstand/Ruinen. Neue Typen bieten die vorhandenen allgemeinen optionalen Raum-/Bereichsfelder. Bestehende freie Kategorien und Raumwerte werden nicht umgeschrieben; alte Naturangebote werden nicht automatisch als Wald oder Strand eingestuft.

## Daten- und Sprachvertrag

- 19 additive Firmen-IDs in `lib/company-directions.ts`; Gruppen sind reine Darstellung und werden nie gespeichert.
- Marktplatz-IDs `stunts-{matten,airbags,rigging,schutz,training,requisiten,other}` und `dienstleistungen-{stunts,sfx,locations,transport,barrierefreiheit}`.
- Locationwerte zentral in `lib/location-categories.ts`. Vorhandene Werte einschließlich Studio/Filmstudio-Alias bleiben lesbar. NativeSmartFilters erhält die Union aus Katalog, Ergebnisfacetten und ausgewählten Altwerten.
- Alle neuen Oberflächentexte in den bestehenden 17 Sprachkatalogen. Kein neuer pt-BR-/Arabisch-Sprachmodus; bestehendes Portugiesisch, Spanisch und Französisch plus regionale Suchbegriffe.
- Setkostüm ändert nur die deutsche Darstellung; vorhandene Berufs-IDs, primäre Rolle und gespeicherte Geschlechtsform bleiben erhalten. Die drei historischen Varianten werden nicht automatisch zusammengeführt. Alte Suchbegriffe bleiben verfügbar.
- Zusätzliche Suchbegriffe sind redaktionelle Zuordnungen zu vorhandenen Kategorien, keine amtliche Gleichsetzung aller nationalen Berufe und keine neue Qualifikationsprüfung.
- Die Firmensuche nutzt die bekannten Kategorie-IDs und bewusst gespeicherten kanonischen Leistungen. Freitextleistungen werden nicht anhand von Synonymen neu klassifiziert.
- Keine Datenbankmigration, keine Bestandsänderung, keine Nachrichten, keine KI-/Provider-Aufrufe, keine Veröffentlichung oder native Installation.

## Regionale Grundlagen

Ausgewählte Primärquellen, als Branchenvokabular geprüft; keine Behauptung einer vollständigen nationalen Berufs-/Rechtsprüfung:

- [São Paulo Film Commission / Spcine](https://spcine.com.br/spfilmcommission/): Firmen-/Dienstleistungskatalog für Produktion, Studios, Vertrieb und Produktionsservice.
- [Sindcine, Branchenvereinbarung 2025/2026](https://www.sindcine.com.br/Store/Arquivos/cct-2025-2026-site.pdf): u. a. Figurinista, Camareiro/Guarda-Roupeiro, Aderecista und Produktionsabteilungen. Camareiro/Camareira und Guarda-roupeiro/Guarda-roupeira sind zusätzliche Suchwege zur vorhandenen Set-Costumer-Rolle.
- [IMCINE, Filmproduktions-/Dienstleistungskategorien](https://imcine.gob.mx/media/comefilm/leyes-filmacion/4800955e5e481ab540eae5f4cd3b3ee6ff650427.pdf): Produktion/Postproduktion, Ton, Animation/VFX, Locations, Verleih, Transport, Ausstattung/Kostüm. Spanische Begriffe wie utilería, renta de vestuario und servicios de producción ergänzen die Suche.
- [Centre Cinématographique Marocain – technische Industrie](https://www.ccm.ma/en/industries-techniques), [Berufsabteilungen](https://www.ccm.ma/carte-professionnelle), [Nachwuchs-/Technikerabteilungen](https://www.ccm.ma/techniciens-stagiaires): französischsprachige Produktions-, Ausstattungs-, Kostüm-, Licht-, Kamera-/Machinerie- und Tonbegriffe. Habilleur/Habilleuse plateau wird zur bestehenden Setkostüm-Rolle ergänzt.

## Prüfungen

Belege unter `/srv/cinegenius/handoffs/20261201-catalog-expansion/`:

- `target-final.log`: 163 bestandene Fälle für Locationräume, geführte Inserate, Kataloge und Angebotsverträge.
- `final-regression.log`: 79 bestandene Fälle für die abschließenden Katalogergänzungen, tatsächlich ausgelieferte Sprachpakete, Firmenleistungsfilter, Marktplatzsuche und Schnellstart. Enthält Überschneidungen mit dem ersten Lauf; nicht zu einer eindeutigen Gesamttestzahl addieren.
- `setup-final.log`: zunächst 142 Fälle mit 28 Fehlern. 27 davon fanden einen echten verbliebenen Aufruf des ausgelagerten Firmensuchfelds beim Weitergehen. Der Aufruf ist entfernt; der anschließende vollständige Typcheck fand denselben alten Aufruf noch im Wechsel der Profilart. Auch dieser zweite Aufruf wurde entfernt. Der weitere Fehler war ein fehlender VM-Import für den unveränderten nativen Filtercontainer; nur diesen Testimport ergänzt.
- `navigation-final.log`: abschließend 34 bestandene Navigationsfälle, einschließlich neuem tatsächlichen Wechsel über alle fünf aktiven Profilarten und anschließendem Weitergehen. Der neue Test erhält vorhandene Abschnitte und lässt den bewusst ergänzten leeren Zielabschnitt zu.
- `setup-recheck.log`: alle 108 Fälle der beiden betroffenen Einrichtungs-/Berufstests bestanden. Die anderen 34 Fälle des Einrichtungs-/Lokalisierungslaufs waren bereits bestanden und unverändert.
- `browser/results.json`: 38 bestandene Chromium-/WebKit-Fälle in allen 17 Sprachen, Deutsch bei 320/393/1280px, zusätzlich 340px kurze Höhe. Tatsächliche Firmen-/Marktplatz-Auswahlkomponenten, Mehrfachauswahl, Suche, Kein-Treffer-Fall, Tastatur, Wechsel zu Stunt-Ausrüstung/Dienstleistung und Erhalt fremder Formularfelder. Kein horizontaler Überlauf, geprüfte neue Firmen-Bedienziele mindestens 44px. Keine Seitenskriptfehler oder zusätzlichen Netzabfragen. Deutsche Screenshots gesichtet. Synthetischer Host mit lokalen Schrift-Fallbacks, kein vollständiger authentifizierter Seitenablauf; Browser-Plugin nicht verfügbar, bestehendes Playwright verwendet.
- `lint-comparison.json`: 19 geänderte Bestandsdateien ohne zusätzliche Befunde gegenüber HEAD, vier neue Quelldateien ohne Befund. Die abschließend erneut angefassten Wizard-/Navigationstestdateien bestehen zusätzlich den Vergleich in `lint-final-followup.json` ohne neue Befunde. Die vorhandenen drei `set-state-in-effect`-Fehler und zehn Warnungen im alten Formularbestand wurden nicht als bereinigt behauptet.
- `design.log`: 22 gemeinsame Design-/Geometrieprüfungen bestanden.
- Sprachprüfung: 17 Kataloge, 11933 Schlüssel, keine neuen unübersetzten Quellliterale. Die geführte Locationauswahl verwendet gemeinsame übersetzte Kategoriebezeichnungen; fünf dadurch ungenutzte alte Texte fehlen nun im Clientpaket, bleiben im Gesamtkatalog.
- Vollständiger Next-/TypeScript-Build: bestanden in 172,42 Sekunden (`build-result.safe.json`). Alle 1574 erfassten Eingaben abgeglichen; während des Laufs änderte sich ausschließlich die Assertion des neuen Navigationstests, der anschließend mit 34/34 Fällen bestand. Keine Laufzeitquelle änderte sich während des Builds. Zwei frühere SIGTERM-Abbrüche und der frühere Typfehler sind separat erhalten und zählen nicht als Erfolg. Die Ursache der Prozessabbrüche ist nicht belegt; der unabhängige Buildprozess lief vollständig durch.


Prüfgrenzen: Browserfälle verwenden echte Auswahlkomponenten und Kandidaten-CSS mit synthetischem Elternformular; kein produktiver angemeldeter Speichervorgang. Veröffentlichung, echte App-/Geräteprüfung und Sprachprüfung durch Muttersprachler sind getrennte Schritte. Der klassische Smart-Freitextresolver ist nicht Gegenstand dieser Erweiterung; neue Synonyme in Verzeichnissen und Formularen bedeuten keine vollständige Smart-Intent-Abdeckung. Die bestehende native Aufteilung der Marktplatzfilter bleibt erhalten. Kategorien sichern eine breite strukturierte Abdeckung; Sonstiges/freie Bestandswerte bleiben für seltene Spezialfälle notwendig.

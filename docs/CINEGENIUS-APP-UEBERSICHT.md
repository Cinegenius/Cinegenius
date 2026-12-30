## Drehorte nach Motiv sortiert · 30. Dezember 2026 · Website veröffentlicht

Die mobile Webübersicht zeigt Sport & Freizeit nach Gastronomie. Die Anzeige und ihre Filter verwenden die öffentliche Kategorie aus `app/locations/page.tsx`. Die Zuordnung und Reihenfolge stehen in `lib/location-directory-sections.ts`. Geprüft im Browser bei 320 und 390 Pixeln, einschließlich „Alle ansehen“ und Rückweg bei 390 Pixeln. Die gespeicherten Inserate blieben unverändert. Keine native Veröffentlichung oder physische Geräteprüfung.

Webstand `669d3ea2` über `dpl_uPEey5KviyR5Vfw1tLMcffstH8Vk` auf beiden .co-Adressen bestätigt. Prüfbeleg unter `/srv/cinegenius/handoffs/20261230-locations-sort/live/receipt.safe.json`.

## Kamera zuerst, Kostüm an zweiter Stelle im Marktplatz · 30. Dezember 2026 · Website veröffentlicht

Die Webübersicht zeigt Kamera vor Kostüm. Requisite, Licht, Fahrzeuge und Ton folgen wie bisher. Die Reihenfolge betrifft die Vorschauzeilen in `lib/marketplaceCategories.ts`. Die Standortsortierung und das Datenformat sind unverändert. Bei 320 und 390 Pixeln im Browser geprüft. Keine native Veröffentlichung oder Prüfung auf physischen Geräten.

Der Webstand `7528a922` über `dpl_AmMahnAaYB2TGpR4LCsFAW659Saz` ist auf beiden .co-Adressen bestätigt. Er tauscht die ersten beiden Plätze des zuvor veröffentlichten Stands `ea1645a6`. Prüfbeleg unter `/srv/cinegenius/handoffs/20261230-marktplatz-camera-first/receipt.safe.json`.

## Passende nächste Schritte und Videovorschauen in Profilen · 30. Dezember 2026 · Website veröffentlicht

Nach der Profileinrichtung erscheinen bis zu zwei freiwillige Vorschläge passend zu Ziel, Hauptberuf oder Firmenbereich. Studios können eine Location anbieten, Autorinnen und Autoren ihr Drehbuch in Spotlight vorstellen, Kamera und Licht direkt zum passenden Marktplatzbereich wechseln. Animationsfirmen erreichen die Dienstleistungen einschließlich CSV-Import. Vorhandene Entwürfe und Freigaben bleiben erhalten.

Firmen-, Crew- und Talentprofile zeigen für öffentliche YouTube- und Vimeo-Videos das verfügbare Vorschaubild. Erst ein Klick lädt den externen Player. Fehlt ein Bild, bleibt der Titel bedienbar. Der Datenschutzhinweis wurde ergänzt. Die native Ansicht blieb unverändert.

Webstand `fa65a374` über `dpl_3p433kUw54MrzvtWk393kGfgJqnf` auf beiden .co-Adressen bestätigt. 607 Fachtests, 22 Designprüfungen, 24 Sprachkataloge, beide vollständigen Bauten und 36 öffentliche Prüfungen bestanden. Chrome und WebKit bei 320, 390 und 1.440 Pixeln geprüft. Die YouTube-Wiedergabe lief in Chrome. Vimeo lieferte vier Vorschauen, schränkte die Wiedergabe für den Prüfserver aber ein. Profilanlage mit Testdaten, keine native Veröffentlichung oder physische Geräteprüfung. [Prüfbericht und Übergabe](test-reports/profile-completion-and-video-2026-12-30.md)

## Automatischer Abgleich extern gelöschter Konten · 30. Dezember 2026 · Website veröffentlicht

Wurde die Anmeldung vor der Übernahme der bestätigten Kontaktadresse entfernt, prüft der Dienst die signierte Löschmeldung für genau diese Kontokennung und fragt den Anmeldedienst nochmals nach derselben Kennung. Nur eine eindeutige Bestätigung, dass das Konto fehlt, erlaubt zusammen mit den bisherigen Bestands-, Datei-, Team- und Zugriffsprüfungen den automatischen Abschluss der aktiven Löschung. Bei fehlender Adresse bleibt das Versanddatum leer. Die Adminansicht zeigt in allen 24 Sprachen, dass keine E-Mail-Bestätigung möglich ist. Neuanmeldungen mit eigener Kennung und unabhängige Newsletter-Daten bleiben unberührt.

Die reguläre Bestätigung für selbst eingereichte Anfragen bleibt erhalten. Widersprüchliche Angaben, geschützte Konten oder nicht geklärte Bestände führen weiterhin zur Prüfung. Die Fristen für Sicherungen und Dienstleister bleiben unverändert. Die Regel für den endgültigen Abschluss ist weiterhin deaktiviert. Die aktive Entfernung und der Abschluss nach Ablauf der Fristen bleiben getrennt.

321 Fachtests, 22 Designprüfungen, 24 Sprachkataloge und die statische Prüfung der beiden geänderten Komponenten bestanden. Der erste Testlauf ohne die beiden Pfade zur Datenbankvorlage wurde durch den vollständigen Lauf mit den vorhandenen Vorlagen ersetzt. Die Adminanzeige wurde anhand von Testdaten in Chrome und WebKit mit sieben Zustandsvarianten bei 320 und 1.371 Pixeln in allen 24 Sprachen überprüft. In den Datenbankproben wurden zwei von 400 Funktionsdefinitionen geändert. Die erforderlichen Freigaben für den Datenbestand und die Wiederherstellung wurden geprüft.

Webstand `c177ea04` über `dpl_3HSqBFq47uszcV41sqPMxRcdijK9` auf beiden .co-Adressen bestätigt. Nach einem Speicherabbruch bei parallelen Prüfungen lief der vollständige lokale Bau einzeln durch. Die bekannten Hinweise auf fehlende lokale Datenbankzugänge für die Projektübersicht traten erneut auf. Beim erfolgreichen Vercel-Bau waren Startseitenempfehlungen zeitweise nicht verfügbar. Die 4.635 zugeordneten Dateien und 47 Umgebungsnamen stimmen überein. Zwölf öffentliche Abrufe und vier Gastprüfungen der Anmeldeweiterleitung in Chrome und WebKit bestanden. Keine echte Adminanmeldung, physische Geräteabnahme oder native Veröffentlichung. Für die Fehlerabfrage bei PostHog fehlt das Leserecht.

Die Datenbankänderung und die Bindung der Wiederherstellungsvorgaben wurden nach der Ausführung erneut geprüft. Ein ausdrücklich beauftragter, bereits angehaltener Altfall wurde nach Abgleich mit dem ursprünglichen Beleg einmal regulär neu eingeplant. Der planmäßige Dienst bestätigte die aktive Entfernung. Die Nachprüfung ergab keine offenen Datenbestände oder Dateien und keine offene Einzelprüfung. Ohne erreichbare Adresse blieb der Versandvermerk leer. Keine weiteren Anfragen neu eingeplant. Der spätere Abschluss der Dienstleister- und Sicherungsfristen ist unter „Abschluss offen“ weiterhin ausstehend. Interner Beleg unter `/srv/cinegenius/handoffs/20261229-account-automation`.

## Fünf Startseitenkacheln und lückenlose Vorschauen · 29. Dezember 2026 · Website veröffentlicht

Unter der Karte stehen ab 761 Pixeln Crew, Firmen, Locations, Jobs und Projekte in einer kompakten Reihe. Bis einschließlich 760 Pixel bleiben die bisherigen drei Kacheln erhalten. In Fresh Frames schließen die Vorschaubilder unter „Weitere Arbeiten“ direkt aneinander an. Sie sind gleich hoch und folgen in der Breite dem Motiv. Die Beschriftungen bleiben unter den Bildern. Die Pfeile erscheinen bei Platzbedarf und blättern bis zur nächsten Bildkante. Später eintreffende Vimeo-Vorschauen bleiben am Anfang erreichbar.

Webstand `65f661af` über `dpl_Eo4ZC5L1hAUxQUZ759hn4D86mxiU`. 252 Fachtests, 22 Designprüfungen, 24 Sprachkataloge und die statische Prüfung der geänderten Komponenten bestanden. Die Kacheln wurden lokal in Chrome und WebKit mit 24 Sprachen und zwölf Breiten von 320 bis 1.920 Pixeln geprüft. Bei 1.371 Pixeln messen sie rund 240 × 113 Pixel. Für die Bildleiste bestanden 16 Browserfälle mit 204 Pfeilaktionen und 16 weitere Fälle mit verzögerter Vimeo-Antwort, jeweils auf Deutsch und Arabisch.

Die erste Fassung überschritt die Grenze für öffentliche Bildpfade. Das Jobs-Bild wird jetzt direkt mit der Komponente ausgeliefert. Die bisherigen Bildregeln blieben erhalten. Die Startseitentests unterscheiden zwischen dem neuen Projektlink und einer eigenen Projektabfrage und berücksichtigen die bereits entfernte Marktplatzleiste. Der vollständige lokale Bau bestand mit den bekannten Hinweisen zu fehlenden lokalen Datenbankzugängen für die Projektübersicht.

Vercel hat alle 240 Seiten erstellt. Beim Bau waren die Startseitenempfehlungen vorübergehend nicht verfügbar. Auf beiden .co-Adressen wurden die Veröffentlichung, 4.633 zugeordnete Projektdateien und 47 Umgebungsnamen bestätigt. 18 öffentliche Abrufe einschließlich beider Projektadressen und der Bilddateien bestanden. In sechs Gastansichten mit Chrome und WebKit bei 320, 390 und 1.371 Pixeln hatten alle elf Vorschaubilder dieselbe Höhe und null Pixel Abstand. Bildauswahl, Vorwärts- und Rückwärtspfeile sowie die neuen Kacheln mit Rückweg am großen Bildschirm geprüft. Keine native oder physische Geräteabnahme. Für die Fehlerabfrage bei PostHog fehlt das Leserecht. Beleg unter `/srv/cinegenius/handoffs/20261229-home-shortcuts`.

## Dienstleistungen im Marktplatz und kompakte Handykacheln · 29. Dezember 2026 · Website veröffentlicht

Firmen können im Katalog bei jeder Leistung „Auch im Marktplatz zeigen“ wählen. In der CSV-Vorschau lässt sich die Auswahl einzeln oder für alle Zeilen treffen. Ohne Auswahl bleibt die Leistung im Firmenprofil. Bestehende Leistungen wurden nicht umgestellt. Die Anzeige führt direkt zur Leistung im Firmenprofil. Projektpreise mit Währung und „Preis auf Anfrage“ erscheinen ohne Mietdauer. Für den Marktplatz sind Stadt und Land erforderlich. Leistungen und Artikel teilen sich das bestehende Firmenlimit. Die Startseite zeigt Crew, Firmen und Locations auf dem Handy in einer Reihe. Ab 761 Pixeln bleibt die bisherige Größe erhalten.

Webstand `12b60f4b` über `dpl_HfRxwgXZJDLmaRmyk6Xfn2WDBq6A`. 494 Fachfälle, 32 Startseitentests, 22 Designprüfungen und alle 24 Sprachkataloge bestanden. 288 lokale Größen- und Sprachprüfungen in Chromium und WebKit, acht Abläufe im Firmenkatalog mit Testdaten einschließlich einer Wiederholung nach dem Laden der Katalogzahlen. Beim freigegebenen Test im eigenen Firmenprofil vor dieser Erweiterung wurden die vier Beispielkategorien geprüft und eine markierte Testleistung öffentlich kontrolliert und wieder entfernt. Für die neue Marktplatzauswahl wurden Testdaten verwendet. Die Originaldatei des Studios lag nicht vor.

Datenbankänderung zuerst in einer zurückgerollten Probe geprüft. Bestehende Marktplatzangebote unverändert, geprüfte Lösch- und Wiederherstellungsvorgaben nach der Übernahme bestätigt. Keine Änderung der Aufbewahrung. Der erste lokale Bau brach während der Typprüfung ab. Die Wiederholung und der vollständige gehostete Bau bestanden. Die lokale Umgebung meldete wie zuvor fehlende Datenbankkonfiguration beim Erstellen von Projektseiten. Die lokale Überwachung endete nach dem Hochladen mit Status 143. Vercel bestätigte denselben Auftrag unabhängig mit READY. Beide .co-Adressen, 4.632 versionierte Dateien, 47 Konfigurationsnamen, 32 öffentliche Abrufe und sechs Gastabläufe mit 320, 390 und 1.440 Pixeln in Chrome und WebKit geprüft. Die Projektübersicht war auf beiden Adressen erreichbar. Die vorgeschaltete Anmeldekontrolle weist Gäste beim privaten Leistungsabruf schon mit HTTP 401 ab. Die nachfolgende Rechteprüfung wurde im ersten Test fälschlich als erster Schritt erwartet. Keine native Veröffentlichung oder physische Geräteabnahme.

## Schutz der Suchbegriffe · 29. Dezember 2026 · Website veröffentlicht

In Crew, Locations, Jobs und Marktplatz bleiben neu eingegebene Suchtexte und freie Ortsangaben bei interaktiver Bedienung aus den Links heraus. Ausgewählte Filter bleiben teilbar. Die Übergabe beim Seitenwechsel gilt nur für den aktuellen Tab. Der Browserverlauf kann Eingaben für Zurück und Neuladen erhalten. Ältere Links und die allgemeine Suche mit Adressteil hinter # bleiben nutzbar. Technische Protokolle, insbesondere bei Datenbankabfragen, können weiterhin Suchtexte enthalten.

Neue Webanfragen mit Freitext verwenden POST an `/api/listings/search` für die öffentliche Marktplatzsuche. Die Personensuchen unter `/api/conversations/users` und `/api/company-member-search` akzeptieren POST mit `q`, bei Einladungen zusätzlich `company_id`. Anmeldung, Kontakt- und Teamrechte bleiben erforderlich. Bestehende GET-Clients bleiben kompatibel. Die Kategorie „Sonstige“ und große Mehrfachfilter werden vor der Seitenauswahl in begrenzten Abfragen ausgewertet.

Webstand `cd0dd9a1` über `dpl_CpMswAJc1GgYwCgYsunapvqm7aCn` auf beiden .co-Adressen bestätigt. Vollständiger lokaler Bau und Veröffentlichung nach Wiederholung ohne Build-Cache, 472 gezielte Tests, 22 Designprüfungen, 24 Sprachkataloge. 16 Live-Prüfungen in Chromium mit 320 und 1440 CSS-Pixeln sowie Weiterleitung aus der Suche und Neuladen. Ohne Sitzung verweigern beide internen Personensuchen den Zugriff. Angemeldete Rollen wurden in Tests simuliert. Keine Prüfung auf einem echten Mobilgerät und keine native Veröffentlichung.

## Marktplatzgruppen und Startseitenkacheln · 29. Dezember 2026 · Website veröffentlicht

In 16 Bereichen gibt es 253 Unterkategorien, davon 88 neu. Eindeutige frühere Zuordnungen werden berücksichtigt. Der gespeicherte Bestand bleibt erhalten. Der Firmenimport lässt unklare Lieferantenbezeichnungen zur Prüfung offen. Die Dienstleistungsvorlage wurde mit vier nachgestellten Beispielen für Animation, Kreativentwicklung, Postproduktion und Kooperationen geprüft. Die Originaldatei der anfragenden Firma lag nicht vor.

Die drei Bilder für Crew, Firmen und Locations haben wieder die frühere Größe und stehen mittig. Auf schmalen Geräten stehen zwei nebeneinander und Locations mittig darunter.

Webstand `074bdfed` mit `2244c3b1` über `dpl_FdSJWJ4NQCZKoVNHArfJ2woEFGPN` auf beiden .co-Adressen geprüft. 632 Fachfälle, 31 Startseitenfälle, 22 Designprüfungen, 24 Sprachkataloge, 2.461 Importbeispiele, acht simulierte Importabläufe und 288 Größenvergleiche bestanden. Nach lokalen Speicherproblemen gelangen der vollständige lokale und der gehostete Bau mit Typprüfung. 4.623 Quelldateien abgeglichen. 20 öffentliche Abfragen und sechs Gastabläufe in Chromium und WebKit bei 320, 390 und 1440 Pixeln mit Kategorie, Filter und Browserverlauf bestanden. Der Gasttest prüfte keine Anmeldung. Ein gesonderter Test zum Längenlimit für kombinierte Filter mit „Sonstige“ ergab eine Überschreitung. Die Korrektur der Leseabfrage wird separat geprüft. Keine Datenbankänderung und keine native Veröffentlichung.

## Weltübersicht, Marktplatz und Firmenleistungen · 29. Dezember 2026 · Website

Startseite und Verzeichnisse öffnen bei gleicher Kartengröße mit derselben internationalen Übersicht. Punkte außerhalb des gemeinsamen Ausschnitts erweitern die Ansicht. Eine Ortsauswahl, ein aktiver Umkreis und gespeicherte Kartengrenzen haben Vorrang. Auf der Startseite steht die Bereichsstatistik unter der Karte. Auf schmalen Bildschirmen liegen die Werkzeuge oben. Die Karte bleibt seitlich begrenzt. Die zugelassenen Punkte und die Regeln für den Standort bleiben unverändert.

Die Startseite behält Locations und die anonymen Marktplatzzahlen auf der Karte. Die separate Angebotsleiste, der Schnellzugang und die zugehörige Artikelabfrage entfallen. Das Menü führt weiter zum Marktplatz. Die grafische Überschrift lautet in den 24 Sprachfassungen NEWS. Die redaktionell aufbereitete Finanzierungssuche in Spotlight erscheint unter Finanzierung. Startseitenhinweis, Merkliste und Kapitel bleiben erhalten.

Im Marktplatz führen Kategorie und Unterkategorie jeweils einen Schritt im Browserverlauf weiter. Die normale Kachelansicht gruppiert eine geöffnete Kategorie, die Preissortierung bleibt erhalten. Neue Stücke erfordern eine bewusste Wahl im gemeinsamen Katalog. Zwölf neue Kostümgruppen und zwei Kameragruppen ergänzen die Auswahl. Bestehende Daten wurden nicht umsortiert.

Der Firmenbereich bietet einen separaten CSV-Import für Animation, kreative Entwicklung, Postproduktion und Kooperationen. Bis zu 200 Dienstleistungen mit Projektpreis oder Preis auf Anfrage können nach der Vorschau bestätigt werden. Die Veröffentlichungsanfrage prüft Zugriffsrechte, Eingaben, Bestätigung und doppelte Referenzen. Der Import erstellt keine Mietangebote. Keine neue Datenbankstruktur.

Webstände 4a585300 und bbceae70 über dpl_FrbgJckh2Qv91nywxfCxmmyDSHeD und dpl_DQA7mLDjXhjfUdGtsx9R8FwfrnAT veröffentlicht. 167 gezielte Tests und 22 Designprüfungen grün. Im erweiterten Vergleich waren 16 frühere Testfehler auch am Ausgangsstand reproduzierbar. Die Importoberfläche wurde in Chrome und WebKit in 24 Sprachen mit Testdateien und simulierter Anmeldung geprüft. Keine echten Studioimporte. Gastprüfungen mit Zurück, Vorwärts, Unterkategorien, NEWS, Locations und Spotlight auf beiden Domains bei 320, 390 und 1440 Pixeln. Ein erster WebKit-Lauf zählte 20 Seitenfehler ohne Detailprotokoll. Der vollständige Durchlauf mit Fehlerprotokoll war ohne Seitenfehler.


Kartenstand `6826fed9` über `dpl_2zZz8UTuzy2qpXAD1r5hMJ5BqX4g` veröffentlicht. 132 Karten- und Seitentests, 271 ergänzende Prüfungen und 22 Designprüfungen bestanden. 16 Größen je Browser in Chromium und WebKit mit Testpunkten geprüft. Ein einzelner Typprüflauf mit 2 GB brach ab. Die vollständigen lokalen und gehosteten Produktionsbauten einschließlich Typprüfung und 24 Sprachen bestanden. Beim Bau erschien der bekannte Hinweis zu zeitweise fehlenden Startseitenempfehlungen. Auf beiden öffentlichen Startseiten waren Locations vorhanden. 4.622 Projektdateien abgeglichen und 47 Umgebungsnamen bestätigt.

Startseite als Gast bei 320 Pixeln ohne www und bei 390 und 1440 Pixeln mit www mit Zoom, Zurücksetzen und Neuladen geprüft. Alle 207 Standortpunkte für 734 Einträge lagen im Ausschnitt. Bei 390 Pixeln liefen zwei Prüfungen direkt nach dem Neuladen in eine Zeitüberschreitung. Nach Abwarten der Seiteninitialisierung wie beim Erstaufruf bestand die Prüfung. Crew, Firmen, Marktplatz und Locations live in Chromium geprüft. Der Deutschlandfilter im Marktplatz zoomte auf alle 20 zugeordneten Einträge. Ein direkter Frankreichfilter ergab keine zugeordneten Orte, daher war dort keine Prüfung des Ergebniszooms möglich. Weitere Ansichten lokal geprüft. Keine native Veröffentlichung oder physische Geräteprüfung.

## Gleichwertige Einstiege in Fundus und Spotlight · 29. Dezember 2026 · Website veröffentlicht

Nach der persönlichen Profileinrichtung stehen „Mein Fundus“ und „Spotlight“ ab 768 Pixeln nebeneinander, darunter untereinander. Die Einladung verwendet den aktuellen Spotlight-Text. Im [Fundus](/dashboard/fundus) führt ein Link zur [Einreichung](/spotlight/einreichen). Von dort und unter [Meine Beiträge](/spotlight/meine-beitraege) ist der Fundus erreichbar. Wenn sich der Entwurf nicht speichern lässt, bleibt die Einreichung geöffnet.

Webstand `1fc270cc` über `dpl_8uS8b22s5fx71XRSmM8JfCh3CkV6` auf beiden .co-Adressen bestätigt. 338 Fachtests, 22 Designprüfungen, 24 Sprachkataloge und vollständige lokale und gehostete Bauten bestanden. In Chrome und WebKit mit Testdaten bei fünf Breiten geprüft, alle Sprachen bei 320, 768 und 1440 Pixeln. Die Knöpfe nach einem Höhenunterschied in WebKit angeglichen und erneut geprüft. Speicherfehler und Wechsel mit Testdaten simuliert. Beide Startseiten lieferten nach dem Bauhinweis zu den Empfehlungen je zehn Locationlinks. Öffentliche Spotlight-Prüfung in 24 Sprachen und als Gast in beiden Browsern. Acht Abrufe der geschützten Wege mit erwarteter Weiterleitung. Keine Anmeldung in echten Mitgliedskonten, keine physische Geräteabnahme oder native Veröffentlichung.

## Spotlight-Einleitung und Google-Suche · 29. Dezember 2026 · Website veröffentlicht

Die [Spotlight-Übersicht](/spotlight) nennt in allen 24 Sprachen auch die eigene Firma, fertige Filme und neue Technik von der Kamera bis zur Nähmaschine. Sichtbarer Text und Seitenbeschreibung stimmen überein.

Die Registrierung schließt sich von der Indexierung aus. Nur der genaue öffentliche Formularpfad ist für das Lesen dieses Hinweises freigegeben. Die ungültige Adresse `/&` liefert 404. Für Inserate unterscheiden die Suchmaschinendaten Kaufpreise, Miet- und Dienstleistungspreise sowie Anfragen ohne Festpreis. Der Anbietername gilt nicht mehr automatisch als Marke. Unbelegte Verfügbarkeiten und Zustände entfallen.

Webstand `309ef609` über `dpl_3UBgi2sJuo2Qo8Ua5DJ8DuBi5Mur` auf beiden .co-Adressen bestätigt. 170 Spotlight- und 183 Preis-, Zugriffs- und Navigationstests, 22 Designprüfungen, 24 Sprachkataloge und beide vollständigen Bauten bestanden. Ein erster lokaler Bau endete am Speicherlimit. Nach erfolgreicher Wiederholung und Übernahme der zwischenzeitlich veröffentlichten Jobs erneut gebaut. Beim letzten Abgleich kamen ausschließlich drei Dokumentationsdateien hinzu. Öffentliche Sprachprüfung in 24 Sprachen und Gastprüfung in Chrome und WebKit bei 320, 390 und 1440 Pixeln. Beide Startseiten lieferten zehn Locationlinks. Fünf Anfragen ohne Festpreis, sechs Mietangebote, ein Verkauf und ein weiteres Lichtset geprüft. Search Console nur gelesen. Keine Validierung oder Indexierungsanträge, keine Dublettenbearbeitung. Keine erfundenen Versand- oder Rückgaberegeln. Keine Änderung an Stellenanzeigen, Freigabestatus oder nativer App. Googles erneuter Abruf steht aus.

## Erklärung auf der Spotlight-Übersicht · 29. Dezember 2026 · Website veröffentlicht

Direkt unter [Spotlight](/spotlight) erklärt ein kurzer Absatz, wie Mitglieder sich und ihre Projekte vorstellen, Drehbücher teilen, Crew oder Finanzierung suchen und anderen schreiben können. Der Text ersetzt den bisherigen Slogan in allen 24 Website-Sprachen und dient auch als Beschreibung beim Teilen. „Meine Beiträge“ und „Jetzt vorstellen“ behalten ihre bisherigen Ziele.

Webstand `87426090` über `dpl_8wohBvqnpKaYXAMzi4aKUkK4YCni` auf beiden .co-Adressen bestätigt. 170 Fachtests, 22 Designprüfungen, 24 Sprachkataloge und beide Bauten bestanden. Lokal 240 Ansichten in Chromium und WebKit mit fünf Bildschirmbreiten von 320 bis 1440 Pixeln und Testdaten geprüft. Live sechs Gastabläufe mit Text, Links und Wechsel zur Finanzierung. Beim ersten Prüflauf war die Textauswahl bei 320 Pixeln mehrdeutig. Beim Nachlauf erschien der Text genau einmal sichtbar im Hauptbereich. Für alle 24 Sprachen stimmen die öffentliche Einführung und die Seitenbeschreibung überein. Trotz des Hinweises zu Empfehlungen beim Bau lieferten beide Startseiten je zehn unterschiedliche Locationlinks. Keine Änderung an Nutzerbeiträgen, Berechtigungen oder nativer App. Keine physische Geräteprüfung oder muttersprachliche Abnahme aller Sprachen. Prüfbelege unter `/srv/cinegenius/handoffs/20261229-spotlight-intro`.

## Spotlight nach Hauptkategorie und breitere Beiträge · 29. Dezember 2026 · Website veröffentlicht

In der [Übersicht](/spotlight) steht jeder Beitrag in genau einer passenden Rubrik. Nur belegte Rubriken erscheinen. „Entdecken“ bleibt die Gesamtansicht, „Gemerkt“ enthält die eigene Auswahl. [Mónicas Finanzierungsgesuch](/spotlight/12b46f47-c2b6-4f5a-95ff-ab766eaa79e3) steht unter „Finanzierung“. Im Beitrag selbst wechseln Leser zwischen „Finanzierung“, „Drehbuch“ und „Porträt“. Die Auswahl beim Einreichen bleibt erhalten. Der Titel, die Reiter und die Kontaktzeile nutzen die verfügbare Seitenbreite. Längere Texte behalten eine begrenzte Zeilenlänge. Zusatzinformationen stehen je nach Platz neben dem Text oder darunter.

Webstände `55a26f0b` über `dpl_GLTEWCcaB9ts9oUeEcVDmxjjdF3e` und `deff1efe` über `dpl_D7WuZPszSE2rCUEJFXqpUkHjn1Eq`. 169 beziehungsweise 170 Fachtests, je 22 Designprüfungen und 24 Sprachkataloge. Die lokalen Bauten meldeten fehlende Datenbankeinstellungen und fehlende Empfehlungen. Der erste lokale Bau für die Hauptkategorie brach bei der Typprüfung ab. Der erneute Lauf mit identischen Quellen bestand vollständig. Lokal in Chromium und WebKit bei 13 Bildschirmbreiten zwischen 320 und 1920 Pixeln geprüft. Zusätzlich sechs Prüfungen mit vier kombinierten Testbeiträgen. Beide Veröffentlichungen auf beiden .co-Adressen bestätigt. Je sechs öffentliche Seitenabrufe, sechs Gastabläufe in Chromium und WebKit bei 320, 390 und 1440 Pixeln sowie 24 Bildprüfungen bestanden. Bei einer zusätzlichen Prüfung aller 13 Breiten bestand Chromium. Für den zusätzlichen WebKit-Direktaufruf verlangte Vercel eine Browserprüfung. Beim letzten Livegang enthielten beide Startseiten trotz eines Hinweises beim Bau je zehn unterschiedliche Locationlinks. Keine Änderung an Veröffentlichungen der Mitglieder, privaten Daten oder der nativen App. Gasttests im Browser, keine physische Geräteprüfung. Prüfbelege unter `/srv/cinegenius/handoffs/20261229-spotlight-width` und `/srv/cinegenius/handoffs/20261229-spotlight-primary`.

## Spotlight in der gewählten Sprache · 29. Dezember 2026 · Website veröffentlicht

[Die erste Vorstellung](/spotlight/12b46f47-c2b6-4f5a-95ff-ab766eaa79e3) hat Lesefassungen für alle 24 Spracheinstellungen. Die Startseite, die Übersicht und die Einzelansicht zeigen den ausgewählten Text. Der Beitrag kennzeichnet die Übersetzung und bietet für die einzelnen Abschnitte das spanische Original an. Die Texte sind an die Veröffentlichung gebunden. Für neue oder neu veröffentlichte Beiträge sind eigene Sprachfassungen nötig. Ohne passende Fassung bleibt das Original sichtbar. Der abgeschaltete Übersetzungsdienst bleibt aus. Keine Änderungen an Mitgliederdaten, Entwürfen, Blogeinträgen, privaten Nachrichten oder Drehbüchern.

Webstand `eda18fcf` über `dpl_Ep1YVQER8hBE5xy2Yk5SkeZc6XEb`. 169 Fachtests, 22 Designprüfungen, 24 Sprachkataloge, beide Bauten, 18 lokale Browserfälle, 72 lokalisierte Reiteransichten, 24 öffentliche Bildprüfungen und sechs Gastabläufe in Chromium und WebKit bestanden. Alle 24 Spracheinstellungen auch öffentlich am Beitrag geprüft. Keine muttersprachliche Abnahme sämtlicher Texte. Lokal ohne Produktionsdatenbank. Beim Bau fehlten zeitweise Empfehlungen. Danach lieferten beide .co-Einstiege jeweils zehn Locationlinks. Keine native Veröffentlichung oder physische Geräteabnahme.

## Spotlight mit Reitern im Beitrag · 29. Dezember 2026 · Website veröffentlicht

In [Spotlight](/spotlight) können Leser direkt im Beitrag zwischen den vorhandenen Themen wechseln. Bei einer laufenden Finanzierungssuche steht „Finanzierung gesucht“ über dem Titel. Die Projektdarstellung, das Drehbuch und das Porträt sind einzeln erreichbar. Bei der ersten veröffentlichten Fassung stehen die vier Motive unter „Weitere Arbeiten“ im Porträt. Die kurzen redaktionellen Zusammenfassungen ergänzen die spanischen Originaltexte. Ein Download erscheint ausschließlich für eine zugängliche Datei.

Die Porträtansicht verwendet das öffentliche Profilbild, die Tätigkeiten und den für den jeweiligen Besucher sichtbaren Ort. Die Schaltfläche für Nachrichten führt Gäste über die Anmeldung zum internen Kontaktweg. Der Blog bleibt unter der Vorstellung erreichbar. Keine Änderung an gespeicherten Beiträgen, Uploadfreigaben oder Profildaten.

Webstand `905ad49d` über `dpl_CuGdDyFq9RuVCDSpjd6Pfs1s6qVo`. 167 Fachtests, 22 Designprüfungen, 24 Sprachkataloge und beide vollständigen Bauten bestanden. Der erste lokale Bau deckte eine fehlende Typprüfung bei der Profilauflösung auf. Nach der Korrektur und einem abgebrochenen Zwischenlauf bestand der vollständige Nachlauf. Der lokale Bau ohne Produktionszugang meldete fehlende Datenbankvariablen. Bei der Erstellung der Startseite fehlten zeitweise Empfehlungen. Beide öffentlichen Adressen zeigten je zehn Locationlinks. 18 lokale Browserfälle, 72 Reiteransichten in 24 Sprachen, 24 Bildprüfungen und sechs öffentliche Gastabläufe in Chromium und WebKit bestanden. Keine Nachricht verschickt, keine echte Anmeldung, keine native Veröffentlichung oder physische Geräteabnahme.

## Spotlight mit direkter Veröffentlichung, Vorschauen und Kontakt · 29. Dezember 2026 · Website veröffentlicht

Wer einen [Beitrag einreicht](/spotlight/einreichen), stimmt der Veröffentlichung der eingereichten Fassung zu. Die Redaktion kann diese in einem Schritt für [Spotlight](/spotlight) und die Startseite freigeben. Eine inhaltliche Änderung erfordert eine neue Zustimmung. Ältere Freigaben zur reinen Prüfung bleiben auf die Prüfung begrenzt. Für den ersten unveränderten Beitrag lag eine separat bestätigte Freigabe vor. Vollständige Vorschaubilder auf beiden Seiten.

Die obere Leiste in Spotlight zeigt die vertretenen Beitragsarten. Ein Klick wechselt die Ansicht. „Menschen“ und die zweite Filterzeile sind entfallen. Bei der Einreichung bleiben mehrere Themen kombinierbar. Die Vorschau zur Finanzierung nennt den Bedarf, „Drehbuch“ zeigt die Projektbeschreibung, „Porträt“ führt zum öffentlichen Profil. Die redaktionelle Einordnung der vier Motive zum Porträt gilt ausschließlich für die erste veröffentlichte Fassung. Der Originaltext bleibt erhalten. „Nachricht schreiben“ führt über die Anmeldung in den internen Chat. Das Ziel wird anhand der zugänglichen Veröffentlichung aufgelöst.

Webstand `f5efa674` über `dpl_38g39QDMGnwnaPa2bkkqmDTMcaqD`, `7d325874` über `dpl_FHVdoTwuthBNLKoWsAsXZZPh1tRb` und `f5f84fa6` über `dpl_2KusiPmwdRjpG956QFUwxCbWCoH8`. 153, 159 und 165 Fachtests, jeweils 22 Designprüfungen und 24 Sprachkataloge sowie lokale und gehostete Bauten bestanden. Die lokalen Bauten ohne Produktionszugang meldeten fehlende Datenbankvariablen und fehlende Empfehlungen. Der vereinfachte Ablauf wurde mit Testdaten geprüft. Bei der ersten Liveprüfung von `7d325874` leitete auch der öffentliche Profilverweis zur Anmeldung. Der Nachtrag öffnet ausschließlich den Profilweg einer gültigen Beitragsadresse für Gäste. Die Veröffentlichung selbst und die Sichtbarkeit des Profils werden weiterhin geprüft. Vorschau und Kontaktweg in Chrome und WebKit bei 320, 390 und 1440 Pixeln geprüft. Auf beiden .co-Einstiegen wurden Startseite, Übersicht und Detailseite bestätigt. Sechs Gastabläufe und 24 Bildprüfungen bestanden. Trotz des Hinweises zu Empfehlungen beim Bau lieferten beide Startseiten je zehn Locationlinks. Keine Testnachricht, keine echte Anmeldung, keine native Veröffentlichung oder physische Geräteabnahme. Die Leiste innerhalb eines einzelnen Beitrags ist ein separater lokaler Entwurf.

## Fresh Frames und seitlich begrenzte Karte · 29. Dezember 2026 · Website veröffentlicht

[Fresh Frames](/photo) wechselt zwischen „Alles“, [„Alle Videos“](/photo?view=videos) und [„Alle Bilder“](/photo?view=photos). Die gemischte Ansicht zeigt die Filmgalerie und bis zu 48 Fotos. In der Bildansicht lässt sich durch alle jeweils freigegebenen Fotos blättern. Eine entfallene Seite führt auf Seite eins. In der Videoansicht entfällt die Fotoabfrage. Bei zehn Videos zeigt der Desktop vier, vier und zwei gleich große Vorschauen. Die letzte Reihe steht mittig. Unter 960 Pixeln sind es drei und unter 720 Pixeln zwei Spalten.

Die gemeinsam genutzte Karte zeigt eine Welt. Beim Verschieben endet der Ausschnitt an der Datumsgrenze. Passt die ganze Welt ins Fenster, bleibt sie horizontal zentriert. Die seitlichen Ränder führen zu keinen zusätzlichen Treffern. Die bestehenden Freigaben, Anbieter, Bildrechte und Ortsdaten bleiben unverändert.

Webstand `93e3b746` über `dpl_5q2L9dTfGAEQkNPjPzUTyiZme7vs` auf beiden .co-Adressen bestätigt. 207 Fachtests, 22 Designprüfungen, 24 Sprachkataloge, beide vollständigen Bauten und der Vergleich aller 37 geänderten Dateien bestanden. Lokal 900 Rasterfälle, 432 Ansichtsprüfungen und 38 Kartenfälle. Live 32 öffentliche Abrufe, acht Seitenprüfungen, vier Galerieabläufe mit je sechs Zuständen und sechs Kartenabläufe mit 91 Messungen. Das letzte Fotoblatt zeigte 28 Fotos auf Seite 23, das folgende wieder Seite eins. Die beiden bestehenden statischen Warnungen im Test der Filmjournalkarte blieben unverändert. Der lokale Bau ohne produktive Datenbankzugänge meldete fehlende Startseitenempfehlungen. Beide Startseiten lieferten bei der Kontrolle jeweils zehn Locationlinks.

Separater Befund in der bestehenden Fotoansicht für Gäste auf dem Handy. Die Kopfzeile kann das Schließen-Kreuz verdecken. Die lokale Korrektur wurde durch Rückkehr auf Seite zwei bei 320, 390 und 430 Pixeln geprüft. Sie gehört nicht zum genannten Webstand. Keine echte Anmeldung, physische Geräteabnahme oder native Veröffentlichung. Prüfbeleg unter `/srv/cinegenius/handoffs/20261229-fresh-uniform`.

## Alle freigegebenen Filme in Fresh Frames, Technik in Spotlight und News einreichen · 29. Dezember 2026 · Website veröffentlicht

[Fresh Frames](/photo) lädt auch weitere Arbeitsproben derselben Person oder Firma automatisch nach. Doppelte Filmverweise erscheinen einmal. Titel und Profillink stehen unter dem Vorschaubild. Die Auswahl auf der Startseite bleibt kurz. Die Galerie berücksichtigt freigegebene fertige Clips und öffentlich einbettbare Vimeo-Filme mit geprüftem Vorschaubild. Vorher-Clips, private Inhalte und nicht gelistete Vimeo-Links bleiben außen vor. Für YouTube-Links fehlt eine verlässliche Prüfung der öffentlichen Sichtbarkeit. Sie bleiben im Profil abspielbar.

In [Spotlight](/spotlight/einreichen?kind=equipment) lässt sich „Meine Technik und Werkzeuge“ einzeln oder zusammen mit anderen Bereichen auswählen. Redaktionelle Prüfung und Freigaben für angehängte Drehbücher bleiben erhalten. Auf der Startseite steht „Du hast News? Jetzt einreichen“ direkt neben „Alle anzeigen“. Der Link führt zur bisherigen Verwaltung für Veröffentlichungen. Bei Gästen liegt die Anmeldung davor.

Webstand `0b3e0830` über `dpl_DyHePE6NvWq9hp71G5Zwj4JgmVP9`. 329 Fachtests, 22 Designprüfungen, 24 Sprachkataloge und beide vollständigen Bauten bestanden. Die zusätzliche Beitragsart wurde in zwei zurückgerollten Proben und anschließend nach der Freigabe mit Löschschutz und Wiederherstellungsvorgaben geprüft. 318 Filmwelt-Ansichten in Chromium und WebKit, 36 Abläufe der Spotlight-Auswahl mit Testdaten in sechs Sprachen. Alle 48 geänderten Dateien und der gesamte ausgelieferte Quellstand wurden abgeglichen.

Bei der Liveprüfung lieferten beide .co-Einstiege sechs Uploads und vier Vimeo-Filme aus zwei Portfolios. Alle zehn Vorschaubilder, die Anordnung und der Player wurden bei 390 und 1440 Pixeln geprüft. Ein Upload lief in Chrome. Bei Vimeo wurde der Aufruf des Players geprüft, der externe Stream blieb gesperrt. Das absichtlich blockierte Anmeldeskript erzeugte in Vorläufen eine Meldung. Im Nachlauf mit zugelassenem Skript gab es keine Seitenfehler. Die Filmwelt-Überschrift ragt bei sichtbarem Überlauf zwei Pixel über die Zeilenhöhe hinaus. Beide Schaltflächen blieben frei. Die Länderwahl kürzt sehr lange Bezeichnungen. Trotz des Hinweises zu Startseitenempfehlungen beim Bauen zeigten beide Einstiege zehn unterschiedliche Locationlinks. Keine echten Einreichungen zu Testzwecken, keine native Veröffentlichung oder Prüfung an physischen Geräten. Prüfbelege unter `/srv/cinegenius/handoffs/20261229-filmwelt/combined`.

## Spotlight-Drehbücher, Profilvideos, Fresh Frames und MAP. · 29. Dezember 2026 · Website veröffentlicht

Unter [Spotlight einreichen](/spotlight/einreichen?kind=script) lässt sich ein Auszug oder ein ganzes Drehbuch als PDF bis 4 MiB ergänzen. Die Freigabe startet privat. Weitere Möglichkeiten sind öffentlich, angemeldet oder nach Produktions-, Drehbuch- und Regieberufen im öffentlichen Profil. Die Berufsangaben sind Selbstauskünfte. Die Redaktion sieht eingereichte Fassungen. Private Entwürfe erscheinen nicht in der Prüfung. Bereits heruntergeladene Kopien können beim Ändern einer Freigabe erhalten bleiben.

Das Webportfolio zeigt einen Hauptfilm, weitere Titel und verfügbare öffentliche Vimeo-Vorschauen. Auf [Fresh Frames](/photo) erscheinen bis zu vier Videos pro Reihe auf breiten Bildschirmen. Die Startseitenkarte heißt in allen 24 Sprachen „MAP.“.

Webstand `f3ee4a54` über `dpl_9K7mPeGjZxinbtr5R6f54JnXuGGz`. Beide Bauten, 674 Fachtests mit zwei aktualisierten Admin-Testfällen, 22 Designprüfungen und 24 Sprachkataloge bestanden. Ein lokaler Bau wurde wegen Speicherdruck wiederholt. Die PDF-Berechtigungen, Löschschutz und Wiederherstellungsvorgaben wurden geprüft. Beide .co-Einstiege, 50 Rasterprüfungen mit realem Inhalt und lokal variierten Anzahlen, vier Karten- und vier Profilansichten geprüft. Ein erster Profiltest erfasste zwei Elemente während des Seitenaufbaus. Nach der Initialisierung gab es je eine Galerie. Dateischreiben mit Testdaten, öffentliche Abläufe als Gast bis zum Öffnen des Players. Keine externe Wiedergabe, physische Geräteprüfung oder native Veröffentlichung. Der bekannte Hinweis zu den Empfehlungen beim Erstellen der Website und zwei bestehende statische Befunde im Firmenprofil bleiben dokumentiert.

## Spotlight mit Blog, Kurzgeschichten und Drehbüchern · 29. Dezember 2026 · Website

Der Webstand `fa7b6fbd` ergänzt einzeln lesbare Texte und moderierte Antworten in Spotlight. Aufklappbare Kapitel, Leseansicht, Formulare und Redaktion mit Testdaten in Chromium und WebKit ab 320 Pixeln geprüft. Keine native Veröffentlichung oder physische Geräteprüfung. Die Website-Übersicht enthält den Prüfstand.

## Fresh Frames, Videolinks, Filter und eine Profilgalerie · 29. Dezember 2026 · Website veröffentlicht

Die Website zeigt öffentliche Videos, betitelte Videolinks, passende Auswahlmöglichkeiten und eine einzelne Talentgalerie. Webstände `15358aa3` und `5bbfa3be`. Gemeinsame Webansichten können den Stand übernehmen. Keine neue App-Version oder physische Geräteabnahme. Details im Websitebericht.

## Trennlinien zwischen Stellenanzeigen · 29. Dezember 2026 · Website veröffentlicht

Die Jobsuche trennt Stellenanzeigen über die volle Listenbreite mit einer feinen Linie. Webstand `836e0e1f` über `dpl_JCpBuoCffXAj8ShdVaq9s2W3La6v` auf beiden .co-Adressen bestätigt. Die eingebettete App-Ansicht bleibt unverändert. Keine native Veröffentlichung.

## Sichtbarkeit der Ortsangaben und „Sonstiges“ bei Spotlight · 28. Dezember 2026 · Website veröffentlicht

Webstand `8524c3bd` über `dpl_Fssu37QM1sJTfKahN7f5ggh8tDVd` auf beiden .co-Adressen bestätigt. Die gemeinsame Weboberfläche fragt bei neuen persönlichen Profilen nach der Sichtbarkeit des Orts. Spotlight unterstützt „Sonstiges“ auch in Kombination. Die Formulare wurden in mobilen Browsergrößen mit Testdaten geprüft. Keine neue native Version, Installation oder Geräteabnahme. [Prüfumfang der Website](CINEGENIUS-WEBSITE-UEBERSICHT.md#sichtbarkeit-der-ortsangaben-und-sonstiges-bei-spotlight--28-dezember-2026--website-veröffentlicht).

## Vier Plätze für Spotlight und übersichtliche Verzeichnisfilter · 28. Dezember 2026 · Website veröffentlicht

Webstand `4b409506` über `dpl_JCajp1P42H17wEiomRb1RiJjeAcd` auf beiden .co-Adressen bestätigt. Die Neuerungen betreffen die Website. Keine native Veröffentlichung oder Geräteprüfung. [Prüfstand und Grenzen](CINEGENIUS-WEBSITE-UEBERSICHT.md).

## Spotlight, kompakte Mehrfachfilter und Startseite · 28. Dezember 2026 · Website veröffentlicht

Webstand `8366dd95` über `dpl_DaBnfHDPeTdaXPFYveK9Gy3B93yH` auf beiden .co-Adressen bestätigt. Die direkten Mehrfachfilter und die Änderung der Startseite betreffen die Website. Die native Projektansicht bleibt erhalten. Keine neue native Version. [Prüfstand und Grenzen](CINEGENIUS-WEBSITE-UEBERSICHT.md).

## Spotlight für kurze und kombinierte Vorstellungen · 28. Dezember 2026 · Webentwurf

Die [adaptive Vorstellung der Website](CINEGENIUS-WEBSITE-UEBERSICHT.md#spotlight-für-kurze-und-kombinierte-vorstellungen--28-dezember-2026--lokal-geprüft) wurde lokal im Browser geprüft. Keine neue Webveröffentlichung, native Änderung, Installation oder Geräteprüfung.

## Kombinierbare Vorstellungen in Spotlight · 28. Dezember 2026 · Website veröffentlicht

Die Webansicht unterstützt kombinierbare Spotlight-Beiträge und die Zustimmung zu Profilverlinkungen. Der veröffentlichte Stand betrifft die Website. Es gab keine Änderung an nativen Quellen und keine neue Installation. Die Prüfung in der App und auf einem physischen Gerät steht aus. [Prüfbericht](test-reports/spotlight-links-2026-12-28.md)

## Spotlight · 28. Dezember 2026 · Website veröffentlicht

Die gemeinsam genutzte Weboberfläche enthält den Einstieg nach der Profileinrichtung und im eigenen Profil. Unverändert bleiben der native Quellcode, die native Navigation und installierte Versionen. Die Browserprüfungen betreffen den [Webstand](CINEGENIUS-WEBSITE-UEBERSICHT.md). Für die App stehen die Prüfung des eingebetteten Ablaufs und der Gerätefunktionen aus. Keine native Veröffentlichung. [Prüfbericht](test-reports/spotlight-2026-12-28.md)

## Newsletter-Links im Web · 27. Dezember 2026

Der [Webstand](CINEGENIUS-WEBSITE-UEBERSICHT.md) `a00654c9` ist auf beiden .co-Adressen live. Bei Übergabe eines neuen Bestätigungs- oder Abmeldelinks an die Website muss das vollständige Fragment hinter `#` erhalten bleiben. Es enthält `token` oder `id` und `proof`. Die Webansicht entfernt die Codes nach dem Einlesen aus der Adresse. Nach einem Neuladen ist der ursprüngliche Mail-Link erforderlich. Vorhandene POST-Schnittstellen und die native Sitzungseinbindung bleiben unverändert.

An APP Entwicklung übergeben. Alte und neue Links im Browser mit simulierten Aktionen bei 320 und 1440 Pixeln geprüft. Kein nativer Quellcode geändert. Die Übergabe aus realen Mail-Apps auf Geräten wurde nicht geprüft. [Prüfumfang](legal-review/2026-12-26/README.md)

## Marktplatz mit Ortsauswahl und direkter Kartenansicht · 27. Dezember 2026

Im gemeinsamen Webformular übernimmt ein gewählter Marktplatzort sein Land. Die geteilte Kartenansicht ruft Kacheln und Schriftdateien über CineGenius ab. Die Änderung betrifft die Webinhalte. Keine neue native Installation oder Geräteabnahme. Webstand `85888076` über `dpl_9c9K5gFN33vY6KNf3UeEQGbxyrnq` veröffentlicht. Beide .co-Adressen geprüft. [Prüfbericht](test-reports/marketplace-place-and-map-2026-12-27.md).

## Datenschutz, Suche und Kontaktwege im Web · 27. Dezember 2026

Die Webansichten von Smart verwenden die katalogbasierte Suche ohne externe KI. Bestehende Projektbilder unter `/api/media/` benötigen die aktuelle Zugriffsprüfung. Bei Kontowechseln keine alten Porträts wiederherstellen. Die API für Nutzereinstellungen unterscheidet frühere Vorgaben und den erstmaligen Einrichtungszustand. Die Wahl der Webanalyse gilt für die jeweiligen Webzwecke. Für native Ansichten sind Zustimmung, Darstellung und Navigation separat zu prüfen. Die Profil-Erinnerungen sind serverseitig pausiert. Die Übergabe an APP Entwicklung umfasst keine Veröffentlichung der nativen App und keine Abnahme auf realen Geräten. [Website](CINEGENIUS-WEBSITE-UEBERSICHT.md) · [Datenschutzprüfung](legal-review/2026-12-26/README.md)

Der Webstand `a5b40a34` ging am 27. Dezember 2026 um 13.56 Uhr MEZ über den geschützten Produktionsprozess live. Beide Domains wurden dem geprüften Commit und dem Deployment `dpl_E8dbhWGRDH2MbFqjUidzef5tF4dB` mit Status READY zugeordnet. Der Produktionsstand wurde an APP Entwicklung gemeldet.
Bei der getrennt freigegebenen Bereinigung alter Bilddateien blieben die Adressen erhalten. Die neu abgerufenen Dateien wurden auf verbliebene GPS-Angaben geprüft. Bereits lokal gespeicherte Kopien können noch ältere Metadaten enthalten.

## Fresh Frames: Bilddarstellung im Web · 27. Dezember 2026

Die vollständige Bildanzeige und platzabhängige Gruppen aus bis zu drei Hochformatfotos sind auf der Web-Startseite als `9d84e7a5` über `dpl_9y2MpJ7qsK9kooCnTfLJKEP4v3GE` veröffentlicht und öffentlich geprüft. Native Quellen, native Fotostrecke und gemeinsame Medienauswahl bleiben unverändert. Browserbreiten sind keine native Geräteabnahme. Keine native Veröffentlichung oder Installation. [Website-Umfang und Prüfgrenzen](CINEGENIUS-WEBSITE-UEBERSICHT.md#vollständige-fresh-frames-bilder-und-hochformatgruppen--27-dezember-2026--veröffentlicht).

## News als Zeitung innerhalb der App · 22. Dezember 2026 · veröffentlicht

News behält den petrolfarbenen CineGenius-Rahmen mit den vorhandenen Kopfaktionen und der unteren Leiste. Verzeichnis und Artikel liegen in einem zusammenhängenden hellen Papierblatt mit 12px Rand, bei320px mit8px. Eine Produkt-CSS-Datei; ursprüngliche Clipregel, Vollviewport-Scroller, Boot-/Auth-Signale und16 geschützte Quellen erhalten. Website, Native42, Schulen und native Funktionen unverändert.

79 Fachfälle,22 Designfälle,19 Sprachkataloge und vollständiger lokaler Next-/TypeScript-Bau Exit0/241,331 Sekunden bestanden;4.316 Eingaben unverändert. Tatsächliche gebaute Ansichten bei390/669/320px, Filter/Liste/Karte, Originalartikel mit echtem Zurück, Wechsel Produktionen→News→Zurück, Native42-/Website-Gegenproben und ein laufendes Inlinevideo innerhalb der Papierbreite geprüft. Frühere Dev-, Bau- und Harnessfehler separat erhalten. Helle Quellen-/KI-Hinweise sind ein unveränderter Bestandsbefund. Nach unabhängiger Root-Sichtprüfung als Runtime `1e5edb1a` / Deployment `dpl_7kQYWUwqWkBJz2SfM1CpuEFDaB5U` veröffentlicht. Regulärer vollständiger gehosteter Bau und Veröffentlichungsaufruf Exit0/119,245 Sekunden;4.317 Eingaben und44 Umgebungsmetadaten unverändert. Vier Live-HTTP-Fälle und sieben tatsächliche Live-Browserkonfigurationen einschließlich Original-Gastanmeldestart ohne Work bestanden.20 absichtlich blockierte Übersetzungs-POSTs/Konsolenmeldungen getrennt; keine Seiten- oder unerklärten Abruffehler. PostHog ohne Fehlerleserecht, täglicher Agent aus. Keine native Installation oder physische Geräteabnahme. [Umfang und Prüfgrenzen](test-reports/app-news-embedded-2026-12-22.md).

## Berufssuche beim Bearbeiten des Profils · 22. Dezember 2026 · veröffentlicht

Webstand `9c783445` über `dpl_9YjQ2hjEiJdPcahJSH23CGHUgxwW`. Unter „Profiltyp“ führt „Beruf oder Spezialisierung suchen“ direkt zum Suchfeld. Die Übersicht nennt den Bereich „Berufe und Spezialisierungen“. Die Suche erkennt getrennte Schreibweisen und das Gewerk vor oder hinter dem Beruf. Bei vier Tätigkeiten bleiben Treffer sichtbar. Das Entfernen einer Auswahl gibt den Platz frei. Bei fehlender Haupttätigkeit führt der Speicherhinweis zur Auswahl.

318 Fachtests, 22 Designprüfungen, 19 Sprachen und beide vollständigen Bauten bestanden. Browserprüfung des Editors mit Testdaten bei 320, 390 und 1440 Pixeln, zusätzlich die Suche in 19 Sprachen bei 320 Pixeln. Zehn öffentliche Liveabfragen und zwei Gastaufrufe mit Rückweg zum Profil geprüft. Zwei ältere Fehler und zwei Warnungen der statischen Prüfung sind am Ausgangsstand unverändert reproduzierbar. Keine Änderung an Konten, Schnittstellen, Datenbank oder nativer App. Ein zusätzlicher Abruf mit dem lokalen Dateinamen des Profilskripts ergab 404. Der Live-Dateiname war als Gast nicht feststellbar. Echte Anmeldung und Geräteprüfung bleiben offen. Interner Beleg unter `/srv/cinegenius/handoffs/20261222-profile-profession/receipt.safe.json`.

## Gezeichnete Avatare und Cover · 22. Dezember 2026 · veröffentlicht

Webstand `3190f91e` über `dpl_mgMTnRninRTicfLmWvybv62rL9Qs`. Die gemeinsame Auswahl in Website und App zeigt zwölf neue Avatare mit angedeuteter Mimik und zwölf Cover mit Landschaften, Stadtansichten, Architektur und abstrakten Motiven. 32 freie alte Bilder aus der Neuauswahl genommen. Alle 65 Vergaben, 74 Auswahleinträge und vier offenen Aufträge blieben erhalten. Zwei bereits versandte Aufträge können noch im früheren Stil nachrücken.

Der tägliche Lauf um 03:15 UTC füllt bei Bedarf mit den neuen Vorgaben auf. 151 Fachfälle, 22 Designprüfungen und 19 Sprachkataloge bestanden. Alle 24 Bilder auf beiden .co-Einstiegen abgerufen und in der isolierten Auswahl bei 360 und 1.280 Pixeln geprüft. Keine native Veröffentlichung. [Prüfbericht](test-reports/sketch-profile-art-2026-12-22.md).

## App-News: helle Kopfzone und ruhige Meldungstrennung · 22. Dezember 2026 · veröffentlicht

Enger Nachtrag zu R8 ausschließlich in zwei CSS-Modulen für gültige Native43/44-Newsleser. Kopfaktionen und separate Überschrift verwenden Papier/lesbare dunkle Symbole; Profil-/Kontomenüs behalten ihre bisherigen Farben. Nur die echte obere OS-Safe-Area bleibt unter den weißen Native44-Statussymbolen dunkel; darunter Papier. Der vorhandene Vollviewport-Scroller wird an der tatsächlich gemessenen oberen Kontrollgrenze beschnitten. Seine Box, Scrollposition, Fokus-/Safe-Area-Berechnung und Startsignale bleiben unverändert. „Weitere Meldungen“ erhält ausschließlich eine obere Trennlinie. Website, Native42, andere Bereiche, Auth, native Quellen und Datenzugriff bleiben erhalten.

79 bestehende Fachfälle und 22 Designfälle bestanden. Tatsächliche Produktionsantworten mit ausschließlich ergänztem CSS bei 390/669 px und Scroll0/412 geprüft; Resize390×500, Suchfokus und Gastmenü bestanden. Anfangsbildposition gleich, Scrollbereich nur1px kleiner durch entfernten unteren Rahmen. Originale Bootsignale bleiben aktiv. Verworfenes Layoutmodell und CSS-Vorläufe separat erhalten. Der bestehende Filterpopup liegt bei390×500 vorher/nachher identisch beiTop12/Bottom198 außerhalb des Hauptinhalts; keine Korrektur seiner eigenen Safe-Area-Platzierung behaupten. Vollständiger finaler Next-/TypeScript-Bau Exit0/141,794 Sekunden mit4.309 unveränderten Eingaben. Tatsächlich gebautes Bundle bei390/669px einschließlich Scroll0/412, More, Gastmenü, Resize/Fokus und kurzem Popup bestanden; Website669 und Native42/390 unverändert. Fünf beim Schließen des Prüfbrowsers abgebrochene Medienabrufe separat erhalten und alle fünf anschließend lesend mit HTTP200/Bildinhalt bestätigt. Veröffentlichung und enge Live-Nachprüfung abgeschlossen. Kein physischer iPhone-Test. [Umfang und Prüfgrenzen](test-reports/app-news-header-2026-12-22.md).


Als Runtime `f43b8f8f` / Deployment `dpl_3hnVbih8EYzoTaZiBD9E11M5L3La` am22. Dezember um16:11:57UTC auf beiden .co-Einstiegen veröffentlicht. Regulärer vollständiger gehosteter Bau Exit0/124,777 Sekunden;4.309 Eingaben und44 Umgebungsmetadaten unverändert. Zwei tatsächliche Live-News-Konfigurationen bei390/669px, Native42/Website-Gegenproben, ursprünglicher Gast-Anmeldestart ohne Work und vier lesende HTTP-Fälle bestanden. News-Clip139px, Papierkopf, dunkler59px-Statusuntergrund und More-Ränder1/0/0/0 bestätigt; Livebilder tatsächlich geöffnet. Zehn bewusst blockierte Übersetzungs-POSTs/Konsolenmeldungen separat erhalten, keine Seiten- oder unerklärten Transportfehler. Kurzes Runtimefenster bis16:12:50UTC ohne error/fatal; kein dauerhafter Erfolgsbeweis. PostHog vor/nach ohne `error_tracking:read`; täglicher Agent aus. Keine native Installation, echte Anmeldung oder physische iPhone-Abnahme. Beleg: `/srv/cinegenius/handoffs/20261222-app-news-r8/news-header-followup/production/final-live.safe.json`.

## App-News im freigegebenen R8-Zeitungslook · 22. Dezember 2026 · veröffentlicht

Nur die gültige Native43/44-Filmjournal-Präsentation der öffentlichen Newsübersicht und des Artikellesers erhält Papier, Playfair/DM Sans und rote Akzente. Direkte Themenleiste und Filter verwenden vorhandene Daten und Aktionen. Liste/Karte bleiben bei Filterwechseln erhalten; veraltete Kartenauswahl und Übersetzungszustände werden für neue Filter zurückgesetzt. Originalartikel, Videos, Merkliste, Bildnachweise und Redaktionszugänge bleiben erhalten. Der Bildplatz steht schon vor dem Nachladen fest. Startkorrektur547, Kopf-/Fußleiste, Website, Native42, native Originale und Berechtigungen bleiben erhalten.

136 Fachfälle, 32 überlappende gezielte NativeNews-Fälle, 53 unveränderte Bootfälle, 22 Designfälle und 19 Sprachkataloge geprüft. Vollständiger finaler Next-/TypeScript-Bau Exit 0/122,124 Sekunden mit 4.307 unveränderten Eingaben. Sechs Chromium-Konfigurationen, echter Filter-/Ansichts-/Artikel-Zurück/Vorwärts-Ablauf und Merkliste bestanden. Verzögertes Foto: 0 statt 180 px Sprung; echtes Inlinevideo in der Liste mit voller Breite und Vorspulen geprüft. Drei geladene R8-Zustände tatsächlich angesehen. Frühere Produkt-, Typ- und Harnessfehler getrennt erhalten. Echte Anmeldung, native Installation und physische iPhone-Abnahme sind separat. [Umfang, Nachweise und Grenzen](test-reports/app-news-r8-2026-12-22.md).

Als Runtime `0abc625d` / Deployment `dpl_9tk3HBcVB4GRW8hqz2eXNpnRvrjT` am 22. Dezember um 13:46:08 UTC veröffentlicht; beide .co-Einstiege bestätigt. Regulärer vollständiger gehosteter Bau Exit 0/148,461 Sekunden, 4.308 Eingaben und 44 Umgebungsmetadaten unverändert. Vier Live-News-Konfigurationen, Merkliste, echte Videowiedergabe/Vorspulen, ursprünglicher Gast-Anmeldestart ohne Work und zehn lesende HTTP-Fälle bestanden; keine Seitenfehler oder unerklärten Fehler. 19 bewusst blockierte Übersetzungs-POSTs erzeugten erwartete Konsolenmeldungen, separat erhalten; keine Übersetzungs-/KI-Abnahme. Kurzes Runtimefenster bis 13:47:47 UTC ohne error/fatal, kein dauerhafter Erfolgsbeweis. Echte Anmeldung, native Installation und physische iPhone-Abnahme bleiben separat. Beleg: `/srv/cinegenius/handoffs/20261222-app-news-r8/production/final-live.safe.json`.

## App-Start: Öffnen von Markus bestätigt · 22. Dezember 2026

Nach Webkorrektur `547e2405` meldet Markus im Mac-APP-Chat wörtlich: **„jetzt kann ich es öffnen“**. Der gemeldete Öffnungsblock ist damit im Umfang dieses Nutzerberichts geschlossen. Dies ist ein weitergeleiteter Nutzerbericht vom physischen iPhone, keine instrumentierte Geräteprüfung und kein Nachweis erfolgreicher Kontoanmeldung oder aller App-Funktionen. Native 1.0 (44), Archiv, IPA und TestFlight-Zuordnung bleiben unverändert; dieser Nachtrag veröffentlicht nichts.

Webkorrektur und Gast-Nachprüfung: 55 gezielte Fälle, vollständiger lokaler/gehosteter Bau, sichtbares Anmeldeformular mit Boot-/Auth-Signalen ohne Work-Anbindung, zehn unterschiedliche lesende HTTP-Fälle. Die ursprünglichen noch offenen Belege bleiben als historische Zwischenstände erhalten. Die neue News-/Bediengestaltung wird zuerst als Collage vorgestellt; keine Umsetzung aus diesem Abschluss ableiten. [Prüfbericht](test-reports/native-auth-start-2026-12-22.md).

## Historischer Funktionsfehler: App bleibt beim Logo · 21. Dezember 2026

Markus meldet nach dem TestFlight-43-Update: Die App bleibt beim CineGenius-Logo stehen, der Einstieg ist nicht möglich und es erscheint keine Wiederholen-Aktion. **Nutzerbeleg vorhanden; lokal nicht reproduziert, Ursache offen, kein Fix.** Dieser Startfehler hat Vorrang vor weiteren Funktionsausbauten. Die bestätigte Apple-Verarbeitung und Verfügbarkeit von 1.0 (43) ausschließlich für Markus in CineGenius Intern bleiben gültig; sie belegen keine erfolgreiche Gerätebedienung.

Die zwölf untersuchten Web-Start-/Auth-/Layout-/Session-Pfade sind zwischen 4759, 8d0 und dem aktuellen Quellstand 9254 bytegleich. Eng begrenzte echte Gast-Browserprüfungen liefern Startsignale, auch mit originalem Native43-Anmeldedesign und ausgeführtem Swift-Viewport-JavaScript. CSS-Sicherheitsabstände sind emuliert; keine angemeldete Sitzung, native Startanzeige oder physische iPhone-Abnahme daraus ableiten. Root erreichte mit dem stark belasteten Mac-Simulator bereits den Apple-OS-Start nicht; kein tatsächlicher 43-App-Start aus diesem Versuch. Der bestehende 12-Sekunden-Wiederholungsweg ist laut Root gegenüber 42 unverändert, die gelesenen Paketkonfigurationen belegen bisher keinen Verpackungsfehler.

Nächster Nachweis beim Mac-App-Chat: Ergebnis von vollständigem Beenden/Neuöffnen und die tatsächliche Startphase des betroffenen, entsperrten iPhones per Kabel. Die Nutzerantworten stehen beim Zwischenstand aus. Keine Schutzprüfung oder Startbedingung umgehen. Dieser Nachtrag ändert ausschließlich Dokumentation; keine Produkt-, Daten-, Native-, Apple- oder Veröffentlichungsaktion. Historische 43-Verteilungsbelege sowie ältere Quellen und Prüfläufe bleiben erhalten.

Prüfbelege: `/srv/cinegenius/handoffs/20261220-native43-start-block/receipt.safe.json`, `source-read.safe.json` und `auth-appearance-r2/receipt.safe.json`. Die nachfolgenden abgeschlossenen Veröffentlichungen und offenen früheren Aufträge bleiben unverändert.

## Freiwillige Zuordnungshilfe im Firmenkatalog · 22. Dezember 2026 · veröffentlicht

Bei unbekannten Spalten oder Kategorien kann die Firma selbst zuordnen oder einzelne Bezeichnungen für einen Vorschlag von OpenAI auswählen. Eine Zuordnung führt erneut zur Prüfung. Erst die getrennte Importbestätigung speichert Änderungen. Die Zuordnungshilfe ist auf 20 Anfragen je Konto und 400 insgesamt pro 24 Stunden begrenzt.

Produktstand `475e6308`. 69 Katalogtests, 22 Designprüfungen, 19 Sprachen und der vollständige lokale Produktionsbau bestanden. Lokale Browserprüfung mit simulierten KI-Antworten und getrennte Importprüfung mit 208 Artikeln ohne KI. Keine Änderung an Kundenkonten, kein neuer nativer Build. [Prüfbericht](test-reports/catalog-ai-2026-12-22.md).

Die Website verwendet seit 11:28:05 UTC den geprüften Stand `4525337c` über `dpl_E6HEG7S1uQ4ZhE96zUcLuTMYh9XL`. Zehn öffentliche HTTP-Prüfungen, zwei abgewiesene Gastanfragen an die Zuordnungshilfe und zwei Browserabläufe mit Anmelderückweg bestanden. Vier Domainzuordnungen beim Anbieter geprüft. Der private Import und echte KI-Antworten wurden auf der Live-Website nicht ausgeführt.

## CSV-Vorschau und Bestätigung im Firmenkatalog · 22. Dezember 2026 · veröffentlicht

Im Firmenbereich der Website öffnet sich nach der Dateiauswahl die Vorschau automatisch. Erst die sichtbare Bestätigung speichert Änderungen. Nicht übernommene Spalten brauchen weiter eine eigene Freigabe. Korrigierte Dateien können unter demselben Namen erneut gewählt werden.

48 Katalogtests, 22 Designprüfungen, alle 19 Sprachen und vollständiger lokaler Produktionsbau bestanden. Ein lokaler Test mit 208 Artikeln lief von der Dateiauswahl über die Importfunktion bis zur Datenbank und zur Wiederholung ohne Duplikate. Testkonto simuliert, keine Kundenänderung und kein nativer Build. [Prüfbericht](test-reports/catalog-preview-2026-12-22.md).

Die Website verwendet seit dem geprüften Livegang `989b9b1a` über `dpl_9XkYermx3hVX3Gz9ycp1hmGitHh1`. Zehn HTTP-Prüfungen auf beiden .co-Adressen und zwei Browserabläufe als Gast mit Rückweg bestanden. Die Anmeldung und der private Import wurden auf der Live-Website nicht mit einem Kundenkonto ausgeführt.

## Texte für Drehorte, Filmfirmen und Startseitenlinks · 22. Dezember 2026 · veröffentlicht

Die Website verwendet unter `a143f3c2` genauere Texte an den Eingängen zu Locations und Firmen sowie drei Startseitenlinks. Die Übersetzungen sind Teil der gemeinsamen Kataloge. Die eigenen Darstellungsregeln der App, Navigation, Filter und Startbedingungen bleiben unverändert. Lokale Webprüfung einschließlich 320 Pixeln und arabischer Leserichtung. Webstand `9bfcd8b4` veröffentlicht und als Gast geprüft. Kein neuer nativer Build oder Gerätetest. Der App-Startfehler bleibt offen. [Prüfstand der Website](CINEGENIUS-WEBSITE-UEBERSICHT.md).

## Gewerke in der Crew-Karte und Liste · 21. Dezember 2026 · veröffentlicht

Produktänderung `baaa5740`. Die Liste unter der Karte gruppiert die Treffer im sichtbaren Ausschnitt. Die reine Liste enthält zusätzlich Personen ohne Kartenposition. Jede Person erscheint einmal. Eine ausdrücklich gefilterte Tätigkeit hat bei der Gruppierung Vorrang vor dem Hauptgewerk. Die Zähler zeigen bei Bedarf den sichtbaren Anteil der Treffer. Die weltweite Mischung, die Auswahl der ersten 24 Profile, Kacheln und Kartenauswahl bleiben erhalten.

Lokaler Produktionsbau, 22 Designprüfungen und 57 Ansichten in 19 Sprachen bestanden. Fünf Gastabläufe in Chromium einschließlich 320 Pixeln, arabischer Leserichtung und simulierter App-Ansicht. Im tschechischen Beispiel elf Kartentreffer in sieben Gruppen, zwölf in der Liste. 204 von 254 Fachtests bestanden, darunter alle fünf neuen Fälle. Die 50 Fehler in zwei älteren Testdateien sowie zwei statische Fehler und drei Warnungen sind am unveränderten Ausgangsstand reproduziert. Keine Änderungen an Profilen oder Messung. Prüfbelege unter `/srv/cinegenius/handoffs/20261221-crew-map-sections/`.

Webstand `ae199153` über `dpl_4o3fAKo4amegEvsyu32ZrefSVUon` veröffentlicht. 106 gezielte Fachtests und der vollständige Produktionsbau bestanden. 14 HTTP-Prüfungen auf beiden .co-Einstiegen und vier Gastabläufe mit 21 Schritten im Browser bestanden. Neun Leseanfragen wurden beim Ansichtswechsel abgebrochen. Keine Skript- oder HTTP-Fehler. Karte und Liste mit Gruppenzählern, Zoomen, Nachladen, Gewerkfilter und Wechsel zur Kachelansicht geprüft. Die App-Ansicht war simuliert. Keine native Veröffentlichung oder physische Geräteabnahme. Interner Prüfbeleg unter `/srv/cinegenius/handoffs/20261221-crew-map-sections/production/receipt.safe.json`.

## Optionale Passkey-Anmeldung · 21. Dezember 2026 · veröffentlicht

In der Webanmeldung steht „Mit Passkey anmelden“ unter „Weitere Anmeldemöglichkeiten“. Das Öffnen allein startet keine Passkey-Anfrage. Google und die Anmeldung mit E-Mail und Passwort bleiben direkt erreichbar. Vorgeschriebene zweite Prüfungen und die eingebettete App-Ansicht bleiben unverändert.

Webstand `2c5af48f` über `dpl_r1cAnHJjbTSZRYCpWg5ZEE49ivov`. 20 HTTP-Prüfungen und 16 Live-Browserfälle als Gast bestanden. Keine echte Kontoanmeldung oder Geräteabnahme. Der Startfehler von Build 43 bleibt offen. [Prüfbericht](test-reports/passkey-disclosure-2026-12-21.md).

## Profileinrichtung, Instagram und Anmeldeübersicht · 21. Dezember 2026 · veröffentlicht

Private Pause und Rückkehr zum letzten Schritt, Hinweise an den betroffenen Feldern und eine Abkürzung zur Übersicht für Crew, Talent und Firmen. Instagram zeigt eine Browseranleitung mit kopierbarem Einstiegslink. Unter „Mitglieder & Anbieter“ sind offene Einrichtungen mit dem gespeicherten Schritt und eine getrennte 24-Stunden-Prüfung der Anmeldung verfügbar. Die freiwillige Analyse übernimmt nur vorgegebene Feldkategorien ohne Eingaben.

Webstand `d700c993` über `dpl_ETLmg3zDtpF1KZZv4cbagxTAB2vp`. 1.678 Fachtests, 22 Designprüfungen, 19 Sprachen und beide vollständigen Bauten bestanden. 20 öffentliche HTTP-Prüfungen und zehn Live-Browserfälle. Private Abläufe mit Testdaten, Instagram simuliert. Keine native Veröffentlichung oder Änderung der Anmeldeanbieter. Der Startfehler von Build 43 bleibt offen. [Prüfbericht](test-reports/setup-ease-2026-12-21.md).

## Rückkehr zur Anmeldung in der App · 21. Dezember 2026 · veröffentlicht

Webstand `59a74913` über `dpl_BmED5PdDcs2MSn8XkuskPb89QPpL`. Nach einem abgebrochenen Anmeldeversuch meldet die Seite der App, sobald der Rückweg bedienbar ist. In der eingebetteten Ansicht bleibt die Passkey-Schaltfläche auch bei der zweiten Sicherheitsprüfung ausgeblendet. Die Freischaltung von Apple und Passkeys bei Clerk steht aus. Fünf Live-Gastfälle mit den Originalskripten der App in Chromium geprüft. Keine physische iPhone-Abnahme und keine geklärte Ursache für den Startfehler von Build 43. [Prüfbericht](test-reports/auth-options-2026-12-21.md).

## Google-Anmeldung und E-Mail-Bestätigung · 21. Dezember 2026 · veröffentlicht

Webstand `5b99d7a0` über `dpl_EXgULupUQr3H6KP7iCJhFvdEcJah`. Google auf der Website bis zur Google-Anmeldeseite geprüft. Fortsetzung ausstehender E-Mail-Bestätigungen, erneuter Versand und Auswahl weiterer Sicherheitsverfahren. Apple und Passkeys bleiben bis zur Freischaltung bei Clerk ausgeblendet. Keine native Veröffentlichung. Das Startproblem von Build 43 bleibt offen. [Prüfbericht](test-reports/auth-options-2026-12-21.md).

## Eine Bestätigung pro Kontolöschung · 21. Dezember 2026 · veröffentlicht

Der gemeinsame Server verschickt für Löschungen aus der App und der Website dieselbe einmalige Bestätigung. Keine native Änderung. Die interne Abschlussprüfung bleibt bestehen. Die Mail verwendet die gespeicherte Sprache oder Englisch. Webstand `35986f86` veröffentlicht. [Ablauf und Liveprüfung](email-branding.md#kontolöschung). Kein Versand an Mitglieder im Test.

## Freiwillige Mitlöschung und Admin-Übersicht · 21. Dezember 2026 · veröffentlicht

Die gemeinsame Kontoseite nutzt die bestehende Anmeldung. Die persönliche Löschanfrage bietet eine anfangs leere Auswahl für geeignete eigene Firmen, zugehörige Angebote, eigene Inserate und Beiträge. Die Vorschau nennt die Firmen und zählt auch Katalogartikel, Dienste und Dateien. Keine Erweiterung bestehender Anfragen. Die Admin-Übersicht priorisiert Prüffälle und zeigt den Umfang, offene Firmenbindungen, den aktiven Löschstand und die gesonderte Abschlussprüfung.

80 gezielte Tests, die gemeinsame Designprüfung, 19 Sprachkataloge und 38 Browserkonfigurationen mit Testdaten bestanden. Kein Eingriff in den App-Start, keine Geräteabnahme. Webstand `4054381e` über `dpl_BKg71x81RygDnDsVaDo2fb236ztb` veröffentlicht. Beide Datenbankfunktionen nach einem zurückgerollten Probelauf eingerichtet und nachgeprüft. Zwölf Live-HTTP-Fälle und vier Gastabläufe im Browser bestanden. Keine echte Kontolöschung als Test, keine native Veröffentlichung. [Prüfbericht](test-reports/account-owned-content-2026-12-21.md).

## Gemeinsame Firmenprofile und Verzeichnisse · 20. Dezember 2026

Webstand `b3780ba2` ist veröffentlicht. Die gemeinsame Profilansicht enthält Kopieren, Teilen und öffentliche Firmenangebote. Die App wartet bei aktiver regionaler Sortierung weiterhin auf die Präferenz. Bei simulierter Native43-Darstellung zeigten beide Verzeichnisse danach je 24 Karten. Kein neuer nativer Build und keine Geräte- oder Anmeldeabnahme. [Prüfbericht](test-reports/company-directory-links-2026-12-20.md) und [Websiteübersicht](CINEGENIUS-WEBSITE-UEBERSICHT.md).

## Native43 · für Markus in TestFlight verfügbar · 20. Dezember 2026

Apple hat Build **1.0 (43)** verarbeitet. Die tatsächlichen Mac-Ansichten bestätigen ausschließlich die bestehende Gruppe **CineGenius Intern** mit genau **Markus als einem Tester**, keine einzelnen Tester und keine externen Gruppen. Der Builds-Tab zeigt für 43 ausdrücklich **„Im Test“**; Abschlussbeleg vom 20.12.2026 um 22:24:45 UTC. Keine öffentliche App-Store-Veröffentlichung oder zusätzlichen Tester.

APP hat das übertragene Paket unabhängig gelesen: 23 Belegdateien plus Manifest vollständig über Hashes geprüft, fünf Phasen mit gespeicherten tatsächlichen Exit-0-Ergebnissen und genau einem Upload sowie fünf originale Apple-Ansichten abgeglichen. Die vorhandenen Archiv-/IPA-Hashes sind gebunden; diese Binärdateien wurden auf dem Server nicht erneut gehasht. Die ursprüngliche Uploadpaarung mit Web4759 bleibt erhalten; der getrennte erhaltende Firmenstand 8d0 bleibt aktuell.

Als zuletzt installiert wurde weiterhin **1.0 (42)** angezeigt. Installation von 43, Mailzustellung, echte Anmeldung und physische Funktionsprüfung bleiben unbestätigt. Nächster Nutzerschritt: TestFlight öffnen, CineGenius wählen und auf 1.0 (43) aktualisieren. Kein weiterer Bau, Deploy oder Appleaufruf durch diesen Dokumentationsnachtrag.

Belege: `/srv/cinegenius/handoffs/20261220-compact-app/testflight43-completion/receipt.safe.json` und `independent-package-read.safe.json`. Die folgenden Abschnitte mit noch offener Verarbeitung beschreiben den früheren Zwischenstand.

## Native43 · Web-Gegenstück veröffentlicht, Apple-Upload bestätigt · 20. Dezember 2026

Der integrierte App-Stand `4759b3ee` wurde um 21:54:22.350 UTC über `dpl_E56V6N8P5MwjUucbfyYX5RbtUmMY` veröffentlicht. Kompakter Kopf, fünf Dockziele, Petrol/Sans, persönliche Kontoprüfungen und Originalmedien bleiben hinter der genauen Native43-Fähigkeit. Aktuelle Schulprofile und WEBs Entfernung dekorativer Fotos sind enthalten. Geschützter Produktionsaufruf Exit 0/204,354 Sekunden; 4.260 Eingaben und 44 Umgebungsmetadaten unverändert.

18 öffentliche HTTP-Prüfungen auf beiden .co-Einstiegen sowie abgeschlossene Chromium-Nachläufe mit echten öffentlichen Daten bestanden. Native43/42/Website, öffentliche Artikel und Schulen samt Rückweg, geladene Crew-Ergebnisse und Locations bei 320px geprüft. Die neun gespeicherten Schritte des abgebrochenen Vorlaufs und die 25 beziehungsweise 13 Schritte der Nachläufe überlappen; kein Gesamtpass des Vorlaufs oder addierte Fallzahl. Drei tatsächlich sichtbare Native42-Startfotos geladen; frühere Bildzählung im Prüfer korrigiert. Übersetzungs-POSTs bewusst blockiert. Kurzes Runtimefenster ohne Fehler, kein Dauerbeweis. Echte Anmeldung, private Abläufe, iPhone/WKWebView und VoiceOver bleiben offen.

Nach abgeschlossenem Apple-Vorabgleich gab Root den Nachfolgeslot ausdrücklich frei. Aktuelle Runtime ist die gesondert veröffentlichte Firmenkorrektur `8d0fea8e` / `dpl_5wUnNnEjBu7ZeCGgreDpEoSMgSjh`; deren Dokumentationsnachfolger ist `dd3bbbfc`. APP bestätigte um 22:18:05 UTC unabhängig alle 109 App-Pfade und 19 Kataloge gegenüber 4759 bytegleich, vier READY-Domainzuordnungen und keinen aktiven Produktionsbau. .de bleibt ausschließlich als Anbieter-Metadatum geprüft. Die ursprüngliche 4759-Uploadbindung bleibt unverändert.

Root APP meldete den einzigen Upload von Build 43 um 22:16:05.144506 UTC mit tatsächlichem Exit 0 und Apple-Bestätigung; 1.858 native Quellen unverändert. Verarbeitung und interne TestFlight-Zuweisung sind beim Stand dieses Nachtrags unbestätigt. Keine Verfügbarkeits-, Installations- oder Geräteabnahme daraus ableiten. Dieser Nachtrag ändert ausschließlich Dokumentation.

Belege: `/srv/cinegenius/handoffs/20261220-compact-app/production-r1/receipt.safe.json` und `web-successor-r1/verified.safe.json`; ausführliche Prüfgrenzen im Native43-Prüfbericht. Die nachfolgenden Vorbereitungsabschnitte bleiben als historische Zwischenstände erhalten.

## Native43 mit aktuellem Web-Stand · 20. Dezember 2026 · integriert geprüft, nicht veröffentlicht

Der isolierte App-Kandidat verbindet `32e911c5` mit dem veröffentlichten Webprodukt `1316d888` einschließlich Abschlussdokumentation `a5408572`. Schulprofile, Kurse, Medien und die globale Entfernung dekorativer Fotos bleiben erhalten. Nur der verbleibende fotofreie SiteBackdrop wird unter der genauen Native43-Fähigkeit ausgeblendet. Kompakter App-Kopf, persönliche Kontoprüfungen und Originalmedien bleiben erhalten; keine zusätzliche Gestaltung.

210 gezielte Fachfälle, 22 gemeinsame Designfälle, 19 Kataloge mit 14.223 Schlüsseln sowie vier tatsächliche Chromium-Konfigurationen mit 22 Prüfschritten bestanden. Neuer vollständiger Next-/TypeScript-Bau Exit 0 in 321,563 Sekunden, alle 4260 Eingaben unverändert; anschließend nur sechs Dokumentationspfade ergänzt. Unabhängiger Vergleich bestätigt unveränderte persönliche/Auth-/Profilquellen und die vollständige Sprachunion. Keine neue API-/Datenbank-/Native-Quelländerung durch die Integration. Main, Push, Veröffentlichung, Apple-Upload und Geräteabnahme bleiben getrennt beim bestätigten Root-Ablauf. Belege: `/srv/cinegenius/handoffs/20261220-compact-app/web-integration-r1/`.

## Native43 Filmjournal · 20. Dezember 2026 · geprüft vorbereitet, nicht veröffentlicht

Der bestätigte kompakte App-Look liegt isoliert auf `codex/app-filmjournal-20261220`, ausgehend von `863cf0c4`. Vier Kopfaktionen, fünf gleichwertige Dockziele, Petrol/Sans, flache persönliche Listen, vollständige Verzeichnis-/Produktionsfilter und echte Newsmedien hinter der genauen zusätzlichen Native43-Fähigkeit. Website und Native42 behalten ihre Darstellungszweige; die veröffentlichten Filmwelt-Artikelquellen bleiben unverändert. Keine Migration, Kundenmail, Main-Veröffentlichung oder Installation.

Bestätigte Client-Sitzungsinkonsistenz gezielt behoben: Kontakte, Favoriten und Nachrichten werden nur mit übereinstimmender aktueller Identität sichtbar; ältere Antworten auch nach Wiederkehr derselben Sitzung verworfen. Bestehende Serverrechte, Formulare und Entwürfe bleiben erhalten. Tatsächlicher Kontakt-Suchlink vollständig oberhalb Dock gemessen. Profilportal und Crew-Coveraktionen verwenden nur für Native43 die gemeinsamen Materialtoken. Kein behaupteter serverseitiger Rechtebruch.

Finaler vollständiger Next-/TypeScript-Bau Exit 0 in 140,692 Sekunden mit 4.248 unveränderten Eingaben. 19 Kataloge/14.190 Schlüssel, 22 Designfälle; 220 finale persönliche Fachfälle, vier tatsächliche Sitzungs-/Scrollgegenläufe und 16 tatsächliche Detail-/Artikelprüfungen unter 43/42 bestanden. Weitere überlappende Fach-/Browsernachläufe im Prüfbericht, nicht als Gesamtzahl addiert. Bestehende zwei ESLintfehler/sechs Warnungen unverändert, sechs abschließende Auth-/Detailpfade ohne Befunde. Vorläufe mit verlorenem/abgebrochenem Monitor bleiben separat erhalten.

Native43 bleibt ein separates Paket mit 1.858 Dateien. Root APP bestätigt Simulatorbau mit 0 Fehlern/13 Warnungen in unveränderten Work-Quellen; übertragene Belege und Ressourcen unabhängig geprüft. Kein neuer Apple-Upload oder Gerätepass. Browserdaten/Clerk waren synthetisch; echte Anmeldung, WKWebView/iPhone und physische Bedienung bleiben offen. Native-Manifest-SHA256: `d5d536acad91db8bf554e2ba03a938772eeb269318371110e2ba440c29e6caf7`.

[Umfang, Belege und Prüfgrenzen](test-reports/native43-filmjournal-2026-12-20.md). Belege: `/srv/cinegenius/handoffs/20261220-compact-app/`.

## Filmwelt auf den Artikelseiten · 20. Dezember 2026 · veröffentlicht

Seit 12:18:19 UTC verwenden auch einzelne Webbeiträge den hellen Filmwelt-Zeitungskopf und die gemeinsame lokale Merkliste. Veröffentlichung von `b854a061` über `dpl_JBTD2Nd7oRc3oxrqQCLG9NAk8KjQ`. Die Website verwendet weiter die bestehende Freigabeprüfung, Originalmedien und Quellen. In der App bleiben der eigene Kopf und die bisherige Artikeldarstellung erhalten.

189 Fachtests, 22 Designprüfungen, vollständiger lokaler und gehosteter Bau, zwölf öffentliche HTTP-Prüfungen und vier Live-Browserfälle bestanden. Die App-Darstellung wurde lokal mit dem vorhandenen Darstellungsmerkmal im Browser simuliert. Kein Test auf einem physischen Gerät. [Prüfbericht](test-reports/filmwelt-article-2026-12-20.md).

## Filmwelt und Feedback auf der Website · 20. Dezember 2026 · veröffentlicht

Das CineGenius Journal erscheint auf der Startseite und unter `/news` als „Filmwelt.“. Themen aktualisieren die Startseitenvorschau direkt. „Gemerkt“ speichert öffentliche Beitragslinks im jeweiligen Browser, getrennt nach Konto und Gast. Die Dankesnachricht mit „Feedback geben“ steht vor der Fußzeile. Kein neues App-Paket und keine Änderung von Beiträgen oder Datenbankschema.

Seit 11:45:52 UTC ist `47247625` über `dpl_F66qrz5L9f6b7UQi5Jyxpg8YrjHK` live. 189 Fachtests, 22 Designprüfungen, 19 Kataloge, beide vollständigen Bauten, zwölf öffentliche HTTP-Prüfungen und zwei Live-Browserabläufe bestanden. Echte Anmeldung, Safari und physische Geräte bleiben separat. [Prüfbericht](test-reports/filmwelt-journal-2026-12-20.md).

## Fresh Frames, Locations und Marktplatz · 20. Dezember 2026 · veröffentlicht

Web-Startseite mit „Fresh Frames“, „Locations“ und Suchreiter „Marktplatz“. Der gemeinsame Startseitenabruf für Web und App berücksichtigt zusätzliche Personenfotos und bisher zugelassene Firmenbilder einschließlich Logos und Cover. Persönliche Profilbilder und Cover bleiben aus der Startseitenauswahl heraus. Galerie und App-Überschrift unverändert. Produktstand `46558e72`. Keine Datenänderung oder native Installation.

Vollständiger lokaler Bau, 22 Designprüfungen, 20 Komponentenansichten in 19 Sprachen und zwei deutsche Browserabläufe mit Suche und Zurück bestanden. 92 von 128 Fachtests erfolgreich, 36 identische Testimportfehler bereits auf dem Ausgangsstand. Lokale Clerk-Meldungen, echte Anmeldung und physische Geräte separat. [Prüfbericht](test-reports/fresh-frames-2026-12-20.md).

Auf Markus’ Liveauftrag seit 10:31:28 UTC als `1737fe8d` über `dpl_HckKBvMzBsgn7Lo4Nkp3udsGkjCc` veröffentlicht. Geschützter Produktionsaufruf in 164,054 Sekunden, 4.226 unveränderte Eingaben und 44 unveränderte Umgebungsmetadaten. Acht öffentliche HTTP-Fälle und drei Live-Chromium-Konfigurationen über beide .co-Einstiege bestanden. Bei 320, 390 und 1280 Pixeln alle 24 Bildverweise mit der zulässigen Auswahl abgeglichen und Marktplatzsuche samt Rückweg geprüft. Beleg unter `/srv/cinegenius/handoffs/20261220-fresh-frames/production/receipt.safe.json`.

## Neue Profilbilder und tägliche Nachproduktion · 19. Dezember 2026 · veröffentlicht

Runtime `5c8ed288` / Deployment `dpl_FufN8MSgRYr6KUuPaBYtXHaBBoXZ` seit 22:09:38 UTC. Zwölf gezeichnete Avatare einschließlich Nacht-Comic und zwölf Cover mit Landschaften, Städten, Architektur und abstrakter Kunst. 44 freie Altbilder einschließlich Saisonmotiven aus der Neuauswahl genommen, 61 Vergaben und 68 Auswahleinträge unverändert. Gemeinsamer Bestand für Website und App. Die automatische Nachproduktion läuft täglich um 03:15 UTC. Beim Speichern wird der Bedarf vorgemerkt. Kein Schemawechsel, keine native Installation.

154 Fachfälle, 22 Designprüfungen, vollständiger lokaler und gehosteter Bau, 56 HTTP-Prüfungen und zwei isolierte Browserbreiten mit allen Livebildern bestanden. Zeitplan beim Anbieter und Bestandswechsel unabhängig geprüft. Der nächste Tageslauf, eine echte Anmeldung und physische Geräte bleiben offen. [Prüfbericht](test-reports/filmcrew-profile-art-2026-12-19.md). Beleg unter `/srv/cinegenius/handoffs/20261219-filmcrew-art/production/receipt.safe.json`.

## App-Produktionen ohne Poster · 19. Dezember 2026 · veröffentlicht

Runtime `d3eace9b` / Deployment `dpl_CmpiVteMkc6PrWsjeJyg5DdiX2F3` seit22:02:33,151UTC. Enger CSS-Fix für den nach6857 gefundenen echten P2: fehlende Poster jetzt52×60-Symbol/Monogramm neben vollständigen Angaben, erstes Heroformat nur mit Poster. Native42, Daten, Leser, Sortierung, Sprachen, Website und Legacy unverändert.

22Design-/25bestehendeFachfälle, vier synthetische Vorher-/fünf Nachherkonfigurationen inklArabisch320 sowie volle lokale/gehostete Bauten Exit0/147,030s und131,677s bestanden.4223Eingaben/44Env unverändert. Vier tatsächliche Livekonfigurationen vorher/nachher plus6HTTP-Fälle bestanden: alle24Projekte unverändert, „Die hellen Tage“ kompakt, Poster-Kontrolle ausdrücklich synthetisch. Alle4Livepaare selbstgeprüft;0Browserfehler/Schreibaufrufe. KurzesRuntimefenster0Fehler,keine Dauerbehauptung. Alte6857Belege/negativeAufnahmen und anfänglicheFixture-/Loadergrenzen erhalten. EchteAnmeldung/iPhone/WebKit separat; keineApple-/Datenbankaktion. [Umfang und Belege](docs/test-reports/native42-no-poster-2026-12-19.md).

## Ausgewählter App-Look · 19. Dezember 2026 · veröffentlicht

Runtime `6857bee1` / Deployment `dpl_744nH55Mr61y8x7RFJg2QEitoQ6c` seit 21:42:49,005 UTC veröffentlicht. Sieben bestätigte App-Ansichten mit matten dunklen Flächen, Arial, zentralem Smart-Kreis, zweispaltigen Shots und kompakten vollständigen News-/Produktionsfiltern ausschließlich hinter der bestehenden genauen Simple-Capability. Aktuelle WEB-Karten-/Themen-/Länderänderungen erhalten. Native42/IPA/Apple, Daten, Rechte und Einstellungen unverändert.

Unabhängige Quellen-/Integrations-/Sichtabnahme und 29 Handoffbelege vor dem regulären Release nachgelesen. Vollständiger lokaler Bau Exit 0/119,755s mit 4.222 unveränderten Eingaben; regulärer vollständiger gehosteter Bau Exit 0/150,862s mit 4.223 unveränderten Releaseeingaben und 44 unveränderten Umgebungsmetadaten. Erster lokaler äußerer Abbruch 143 ohne npm-Endbeleg bleibt separat erhalten.

24 Live-HTTP-Fälle auf beiden .co-Einstiegen und vier tatsächliche Chromium-Konfigurationen bestanden: Simple bei 390/320px sowie normale Website und älterer Reader. Fünf öffentliche Lookansichten mit globalem Header/Dock/Genie tatsächlich angesehen, private Shots/Favoriten nur mit korrektem Gast-Anmelderückweg geprüft. Enger überlappender 320px-Nachlauf bestätigt 24 fertig geladene Projektkarten. Keine unerwarteten Browserfehler; sechs blockierte Übersetzungs-POSTs im Viererlauf und drei im engen Nachlauf sind ausdrückliche Prüfgrenzen. Erster Favoriten-Selektor, blockierter reiner Projekt-Lese-POST, fehlende deklarierte Browser-Insetwerte und eine zu frühe Ladeaufnahme nur im Prüfer berichtigt; Originale erhalten, kein weiterer Deploy.

Kurzes Runtimefenster bis 21:48:53,039 UTC ohne Fehlerrecords, kein Dauerbeweis. PostHog weiterhin ohne `error_tracking:read`; keine neue Messung, täglicher Agent aus. Echte Anmeldung, private Inhalte, Safari/WKWebView/iPhone und native Neustartpersistenz bleiben separat. .de nur Provider-Metadatum. Keine Migration, Kundenmail oder native Installation. Beleg: `/srv/cinegenius/handoffs/20261219-native42-news-integration/collage-look-r2/production/receipt.safe.json`.

[Umfang, negative Vorläufe und Prüfgrenzen](test-reports/native42-selected-look-2026-12-19.md).

## Ausgewählter App-Look · 19. Dezember 2026 · integriert geprüft, unveröffentlicht

Die sieben bestätigten Originalansichten sind umgesetzt: matte dunkle Flächen, Arial, ruhiges Midnight, ein zentraler Smart-Kreis, kompakte Start-/Smart-/Netzwerkziele, zweispaltige Shots, natürliche Favoritenbilder und aufklappbare vollständige News-/Produktionsfilter. Drei kurze Bereichsbeschreibungen in 19 Sprachen. Ursprüngliche Daten, Rechte, Editoren, Work-Dateien und alle sieben Hintergrundoptionen bleiben erhalten; Aktivierung ausschließlich durch die bestehende genaue Simple-Capability.

Alle sieben unabhängigen Sichtvergleiche, Quellenprüfung, Browserbedienung bei 320px/RTL und 33 abschließende Produktions-/Facettenfälle bestanden. Frühere 201 unterschiedliche Fachfälle und überlappende Nachläufe bleiben getrennt. Vollständiger lokaler Bau auf `ec3b4014` mit integriertem veröffentlichtem WEB `fbb2b968`: Exit 0/119,755s, 4.222 unveränderte Eingaben, 19 Kataloge/14.174 Schlüssel. Erster äußerer Abbruch 143 bleibt als unvollständiger Lauf dokumentiert. Der WEB-Dokumentnachfolger `4b02139e` und diese Abschlussnotiz verändern keine gebauten Produktquellen. Neuer Look noch nicht veröffentlicht; Native42/IPA/Apple unverändert. Echte Anmeldung, iPhone/WKWebView und Neustartpersistenz weiterhin separat. [Umfang, Quellenbindung und Prüfgrenzen](test-reports/native42-selected-look-2026-12-19.md).

## Mobile Startseitenkarte und Newsfilter · 19. Dezember 2026 · veröffentlicht

Seit 21:25:56,703 UTC ist `fbb2b968` über `dpl_4U4fQboHLDh1UP3VCmgRNmWZyW6V` live. Die mobile Kartenvorschau ist 256 Pixel hoch. Themen filtern direkt auf der Startseite. Der Länderfilter zeigt Länder mit passenden eigenen Beiträgen. Dies ersetzt die bisherige vollständige Länderliste. Neutrale Beiträge bleiben weltweit sichtbar.

Die gemeinsame Themen- und Länderauswahl behält bestehende Einstellungen. In der nativen Auswahl bleibt ein gespeichertes Land ohne passenden Beitrag als deaktivierter Eintrag erkennbar. Die eigene Kartenhöhe der vereinfachten App bleibt erhalten. Keine Änderung an nativen Quellen, Schnittstellen oder Sprachschlüsseln. Im Web mit Chromium geprüft, keine neue App-Installation oder Geräteabnahme. [Prüfbericht](test-reports/home-map-news-filters-2026-12-19.md). Beleg unter `/srv/cinegenius/handoffs/20261219-home-topic-buttons/production/receipt.safe.json`.

## Internationale News in der App · 19. Dezember 2026 · gemeinsamer Webstand veröffentlicht

Die veröffentlichte Runtime `28ecedf6` / Deployment `dpl_Ha5mXqkMRfEotBacCem2J4YigG5p` ergänzt landesneutrale News in jeder gültigen Länderansicht, einschließlich Startseitenvorschau und Trefferzahl. Gemeinsame Website-/App-Länderfilter bieten dafür alle Länder an; regionale Meldungen und Veranstaltungen mit unbekanntem Ort werden nicht automatisch international eingeordnet. Daten, Moderation, native Originale und die ausgewählten App-Ansichten einschließlich korrigiertem Genie-Einstieg bleiben erhalten.

APP hat die Übergabe anhand des unveränderten Releasebelegs, aller16 gebundenen Belegdateien, der App-Quellpfade und19 Kataloge unabhängig nachgelesen. Die25 vorhandenen Filter-Komponentenfälle decken auch die native Auswahl ab und sind Teil der WEB-Prüfungen, kein neuer APP-Gerätetest. WEB belegt84 Fachfälle, vollständige lokale/gehostete Bauten, acht Live-HTTP-Fälle und einen anonymen Länderwechsel im Browser. Kein zusätzlicher nativer Build oder Installationsschritt; echte Anmeldung und iPhone-/WKWebView-Bedienung bleiben separat. [Gemeinsamer Vertrag und Prüfgrenzen](test-reports/news-all-countries-2026-12-19.md). APP-Nachlese: `/srv/cinegenius/handoffs/20261219-news-all-countries/app-readback.safe.json`.

## Native42: ausgewählte App-Ansichten · 19. Dezember 2026 · veröffentlicht

Abschließende Runtime `74ba5c66` / Deployment `dpl_5U9hiafKw6sJqnBWfNkE1yFvp3GN` seit 20:43:08.172 UTC veröffentlicht. Ausgewählte Start-, Smart- und Netzwerkansichten, Originalwortmarke und zentraler Smart-Kreis hinter der bestehenden exakten App-Capability. Der zusätzliche schwebende Genie-Einstieg ist ausschließlich dort entfernt; bestehender Chat, Entwürfe, Toolzugang, Website und ältere Apps bleiben erhalten. News und Native42-/Apple-Originale unverändert.

Root fand im ersten echten Livebild von `84dde29f` den doppelten Genie-Knopf, den das frühere Komponentenfixture nicht enthielt. Erster Release und Negativbilder bleiben erhalten; enger Folgefix mit tatsächlichem globalem Genie, Header und Dock geprüft. 75 unterschiedliche Folgefälle, gezieltes ESLint und Browser-Gegenprobe einschließlich erhaltenem offenen Chat/Entwurf bestanden. Vollständiger lokaler Next-/TypeScript-Bau Exit0/173.499s; regulärer vollständiger gehosteter Bau Exit0/129.758s, 4217 unveränderte Eingaben und44 unveränderte Umgebungsmetadaten.

16 lesende HTTP-Fälle und vier Live-Chromium-Konfigurationen (neue App390/320px, Website390px, älterer App-Reader390px) bestanden. Home/Smart/Netzwerk mit tatsächlichen öffentlichen Inhalten, geladener Karte, Kopf/Dock und ohne doppelten Einstieg angesehen. 4 automatische Übersetzungs-POSTs wurden vom Nur-Lese-Prüfer abgefangen und erzeugten entsprechend gekennzeichnete Konsolenmeldungen; keine unerwarteten Browserfehler, keine bezahlte Übersetzungsabnahme. Kurzes Runtimefenster ohne Fehler ist kein Dauerbeweis. Echte Anmeldung, WKWebView/iPhone und physischer Kontostart bleiben offen; .de nur Provider-Metadatum. Keine Datenbank-/Rechte-/Flagänderung, Kundenmail oder neue native Installation. Täglicher Prüfagent bleibt aus.

[Vertrag, Vorläufe und Prüfgrenzen](test-reports/native42-collage-correction-2026-12-19.md). Beleg: `/srv/cinegenius/handoffs/20261219-native42-news-integration/collage-correction-r1/floating-genie-followup/production/receipt.safe.json`.

## Historischer Vorbereitungsstand der Native42-Kollagenkorrektur · 19. Dezember 2026

Die ausgewählten Start-/Smart-/Netzwerkansichten sind hinter der bestehenden exakten Simple-App-Capability umgesetzt: vier Bereichseinstiege, echte gemeinsame Karte und Community-Reader, öffentliche Produktions-/Joblinks und bestehende News; Smart-Eingabe ohne automatische Anfrage. Exakte Originalwortmarke, Stern/Sprechblase und originaler Genie-Smartkreis; fünf Aktionen, einzelne Scrollfläche, Kontotrennung, Berechtigungen und19Sprachen erhalten. Website/ältere Apps und native Originale bleiben erhalten.

185 gezielte Fälle, Sprach-/Lint-/Designprüfung und kontrollierte Browserabläufe bestanden; unabhängige Root-Sichtabnahme und voller Next-/TypeScript-Bau auf09565710 bestanden: npmExit0/303,888Sekunden,4216unveränderteEingaben. Lokaler Datenfallback und nachgelagerter Monitor143 separat dokumentiert. Browserfixtures sind keine echte Anmeldung oder iPhone-/WKWebView-Abnahme. [Umfang, Nachweise und offene Grenzen](test-reports/native42-collage-correction-2026-12-19.md).

## Native42 · intern in TestFlight verfügbar · 19. Dezember 2026

Version1.0(42) ist tatsächlich von Apple verarbeitet und ausschließlich für den anfragenden Nutzer in bestehendem CineGenius Intern verfügbar: genau ein Upload, eine Zuordnung, nach Reload „Im Test“, ein Tester. Shots/News/Smart/Produktionen/Netzwerk und fünf Kopfaktionen; Work nur in der neuen App ausgeblendet, vorhandene Tools, Dateien und Teams erhalten. Web-Gegenstück beim Upload tatsächlich `43aba8ae`;19 Sprachen und ältere App-/Webdarstellung erhalten.

Simulator-Kontostart weiterhin ungeklärt (`accountUnavailable`), kein bestätigter echter Login, iPhone-Start oder physische Installation. TestFlight-Verfügbarkeit ist keine Geräteabnahme und kein öffentlicher App-Store-Start. Native41/Source42/Archiv/IPA und negative Belege bleiben erhalten. Nachfolgende ältere Vorbereitungsabschnitte sind historisch. [Abschluss, Umfang und Nachweise](test-reports/native42-testflight-2026-12-19.md).

## Vereinfachte Native42-App · 19. Dezember 2026 · Web-Gegenstück geprüft, unveröffentlicht

Der bestätigte Native-APP-Auftrag bündelt fünf Ziele: Shots, News, Smart, Produktionen und Netzwerk. Work wird ausschließlich aus den neuen App-Einstiegen ausgeblendet; Quellen, Dateien, Teams und Zugriffsprüfungen bleiben bestehen. Ein separater genauer Präsentationsvertrag aktiviert die neue Kopfzeile und Navigation nur zusammen mit dem bisherigen Appmarker. Ältere Apps und normale Website behalten ihre Navigation. Netzwerk führt über den neuen öffentlichen Einstieg `/app/network` zu Jobs, Organisationen und Schulen. Navigation und Hub verwenden vorhandene Schlüssel; der zusätzliche Work-Pausenhinweis ist in allen 19 Sprachkatalogen ergänzt. Keine Änderungen an NewsDirectory, Editorial oder NewsBrowseControls.

Produktcommit `56a284f6`: vollständiger lokaler Next-/TypeScript-Bau Exit 0/281,835 Sekunden mit 4.201 unveränderten Dateien bestanden. Work-Erstladung ohne vorzeitige Clientaufrufe, Shot-Editorabstand und Gastmenüzugang nach unabhängiger Gegenprüfung korrigiert; echte lokale Vorher-/Nachherprüfungen und 19-Sprachen-Menübedienung bestanden. Noch nicht veröffentlicht oder auf einem Gerät installiert. Native42-Archiv, TestFlight und physische Abnahme bleiben beim lokalen APP-Chat; Veröffentlichung erst nach gegenseitiger Nachlese und Bereitschaft. [Vertrag und Prüfstand](test-reports/native42-simple-app-2026-12-19.md).

## Website-Newsfilter · 19. Dezember 2026 · Website veröffentlicht

Gemeinsame Website als Runtime `d849bf42` veröffentlicht und mit zehn HTTP-Fällen sowie acht lokalen Chromium-Livekonfigurationen/zwölf Videoabläufen geprüft. Native Newsdarstellung und Schnellfilter bleiben erhalten; keine APP42-Übernahme, native Installation oder physische Geräteabnahme. Vor späterem APP42-Release muss dessen isolierter Stand auf diesem neueren Hauptstand geprüft integriert werden. [Website-Abschluss](test-reports/news-clarity-2026-12-19.md).

## Öffentliche Projektphasen und Website-News · 19. Dezember 2026

Auf Markus’ Bestätigung sind 102 fehlende Phasen bestehender öffentlicher Produktionen auf fertiggestellt ergänzt; 20 bereits veröffentlichte Einträge und alle übrigen Projektfelder, Credits und Entwürfe erhalten. Gemeinsame Datenkorrektur öffentlich nachgelesen; keine Änderung privater Work-Projekte oder native Geräteabnahme. [Bestandskorrektur](test-reports/project-completion-2026-12-19.md).

WEB hat die mit AGENT TECHNIK abgestimmte kompaktere Newsübersicht und drei direkte Websitefilter lokal geprüft und vollständig gebaut. Native Newsdarstellung und ihre vorhandenen Schnellfilter bleiben erhalten; keine neue Websiteveröffentlichung oder native Installation. Die separate APP42-Arbeit ist nicht enthalten. [Website-Prüfstand](test-reports/news-clarity-2026-12-19.md).

## Website-News im Zeitungsstil · 18. Dezember 2026 · Website veröffentlicht

Website-Startseite und `/news` als Runtime `5d4948f0` / Deployment `dpl_4tBt31DJ91NkpWz1JqzXPYFCh413` veröffentlicht: Zeitungsgestaltung, vollständige Fotos und Organisationslogos, abschließend korrigierter Abstand zur festen Webnavigation. NativeNews zeigt den neuen Kopf ausschließlich im Websitezweig; native Liste/Karte/Toolbar, Sprachkennungen und Datenverträge bleiben erhalten.19Sprachkonfigurationen des nativen Komponentenvertrags mitgeprüft. Vollständige Website-Bauten und öffentliche Liveprüfung bestanden; keine native Installation, tatsächliche Anmeldung oder physische Geräteabnahme. [Prüfstand und Grenzen](test-reports/news-directory-editorial-2026-12-18.md).

## News-Vorschau der Website · 18. Dezember 2026 · Website veröffentlicht

Die Website-Startseite erhält den freigegebenen redaktionellen Newsblock in 19 Sprachen. Gemeinsame Artikel-/Organisationskennungen, Freigaben und Medienrechte bleiben unverändert. Native News-Oberflächen und Datenverträge werden nicht geändert; keine neue Installation oder Geräteabnahme. Website als `fe8942ee` / `dpl_FmcVV4gfoSt5kdzTYKKSTbuRoQf8` veröffentlicht; vollständiger gehosteter Bau und öffentliche .co-Nachprüfung bestanden. Keine neue native Veröffentlichung. [Website-Prüfstand](test-reports/home-news-editorial-2026-12-18.md).

## Gemeinsame Website-Sprachen Arabisch/Kiswahili · 18. Dezember 2026 · Website veröffentlicht

Website-Kataloge und gemeinsamer Locale-Vertrag erhalten `ar`/`sw`; englischer letzter Website-Fallback und arabische Leserichtung sind als Website-Runtime `695c0448` veröffentlicht. Kein neuer nativer Sprachkatalog, Build, Installation oder Gerätetest. Bestehende native Sitzungsgrenze akzeptiert die gemeinsamen Sprachkennungen; daraus folgt keine native UI-Abnahme. Datenbank-Allowlisten und deren Review-/Restorebindung sind angewendet und unabhängig geprüft. [Website-Prüfstand und Grenzen](test-reports/arabic-swahili-2026-12-18.md).

## Englisch bei unbekannter E-Mail-Sprache · 17. Dezember 2026 · veröffentlicht

Auf Markus’ Auftrag eigene automatische Empfängermails ohne gültige bekannte Sprache auf Englisch umgestellt. Bekannte Sprachen und vorbereitete Versandnachrichten bleiben erhalten. Zentraler Empfänger-Lookup, neue Inseratserinnerungen, Vorbereitung der Löschbenachrichtigung und Buchungsanfragen verwenden die gemeinsame E-Mail-Ersatzsprache. Website-Standardsprache, redaktionelle Newsletter und interne Betreibertexte unverändert. Direkt vom Anmeldedienst versandte oder unverändert durchgereichte Originalvorlagen sind damit nicht neu konfiguriert. Keine neue E-Mail, Datenmigration oder native Änderung. 326 unterschiedliche gezielte Fälle nach dokumentierten Testfixture-Korrekturen und vollständiger Next-/TypeScript-Bau Exit 0/195,757 Sekunden bestanden. Erster Bauabbruch 143 und lokale Daten-Fallbacks separat erhalten. [Prüfstand und Grenzen](test-reports/email-fallback-english-2026-12-17.md).

Nach Markus’ ausdrücklichem „stell ive“ als Runtime `285b2201` / Deployment `dpl_69RtYNjmCWGzQbUMLRiDAi8xoYnm` am 17. Dezember um 19:52:21 UTC veröffentlicht. Regulärer vollständiger gehosteter Next-/TypeScript-Bau Exit 0/164,818 Sekunden; 4144 Eingaben und 44 Umgebungsmetadaten unverändert. Zwölf Live-HTTP-Fälle, vier anonyme Auth-Browserkonfigurationen bei 393/1280 Pixeln auf beiden .co-Einstiegen und zwei abgewiesene unsignierte Webhook-Proben bestanden. Kurzes Runtimefenster bis 19:52:40 UTC ohne Fehler; kein Dauerbeweis. Keine echte E-Mail oder Code-Anforderung, keine Migration, Anbieterkonfigurationsänderung oder native Installation. Direkt vom Anbieter versandte Originalvorlagen bleiben separat; tatsächlicher Postfacheingang nicht neu geprüft. Homepage-Empfehlungsfallback im Bau separat protokolliert, keine Homepageänderung. Produktionsbeleg: `/srv/cinegenius/handoffs/20261217-email-fallback-english/production/receipt.safe.json`.

## Code-Mail-Versand · 17. Dezember 2026 · Serverkorrektur veröffentlicht

Gemeinsamer Webhook für Clerk-E-Mails gegen zusätzlichen Versand und falsch aus HTML gelesene Codes korrigiert. Keine native Quelle oder Oberfläche geändert, keine neue App-Verteilung. 270 lokale Fachfälle und voller Websitebau bestanden. Gemeinsamer Server als Runtime `254b2564` veröffentlicht, volle gehostete Typprüfung und öffentliche Auth-/Webhook-Prüfungen bestanden. Keine neue native Verteilung; tatsächliche neue Code-Zustellung im Postfach und echte Gerätebedienung bleiben separat. [Prüfstand und Grenzen](test-reports/auth-mail-duplicates-2026-12-17.md).

## Gemeinsame Firmen-/Crew-Auswahl und Löschstatus · 17. Dezember 2026 · Website veröffentlicht

Web hat 140 Firmenbereiche, eine vereinfachte Crew-/Talentauswahl und eine korrigierte Löschstatusanzeige vorbereitet. Gespeicherte Kategorie-/Berufskennungen bleiben stabil; Lernende brauchen weiter keine Berufsbezeichnung. APP lieferte abgegrenzte Textfragmente in 17 Sprachen und eine lesende Löschdiagnose. Sechs lokale Chromium-Fälle mit App-Darstellungsmerkmal und der vollständige Webbau bestanden. Keine Änderung am nativen Programm, keine Installation oder neue Verteilung; Web-Browserfixtures sind keine Geräteabnahme. Website als Runtime `d3828dec` veröffentlicht und öffentlich nachgeprüft; keine neue native Installation oder angemeldete Geräteabnahme. [Gemeinsamer Umfang und Grenzen](test-reports/company-industries-crew-erasure-2026-12-17.md).

## Native 1.0 (41): interner TestFlight-Zugang bestätigt · 16. Dezember 2026

Der lokale APP-Abschluss belegt die echte angemeldete Safari-Nachlese in App Store Connect am 16. Dezember um 15:41:06 UTC (16:41:06 MEZ): Build **1.0 (41)** ist verarbeitet und der vorhandenen internen Gruppe **CineGenius Intern** genau einmal zugeordnet. Nach erneutem Laden: zwölf Builds, Build 41 **„Im Test“**, Ablauf in 90 Tagen. Die Gruppe enthält genau einen bestehenden Tester, den anfragenden Markus. Ein tatsächlicher Upload; keine neuen Tester/Gruppen, keine externe Verteilung.

E-Mail-Zustellung, physische Installation/Geräteabnahme, öffentliche App-Store-Veröffentlichung und echte angemeldete Live-Work-Abnahme sind weiterhin nicht belegt. Der historische Uploadbeleg bleibt unverändert; erst die spätere Apple-Nachlese bestätigt Verarbeitung und Testverfügbarkeit. Work68 war beim Uploadstart live; spätere Website-Quellkontinuität ist separat belegt und keine neue native Abnahme.

Belege: `/srv/cinegenius/handoffs/20261216-tools-document-workspace/native41-completion-r1/`. Abschluss-SHA256 `472255f7860e084555e160b1c8eb9d01ee391b6f65cd03e4e62d7868bf0b3c97`, Apple-Nachlese `0d3f5307588ccce0305b91d1e610863b26f04fb1a26ec0cb3f7a0a4655d2264d`; alle 45 übertragenen JSON-Nutzdateien erneut anhand ihres Manifests geprüft. Diese Nachführung ändert ausschließlich Dokumentation auf dem aktuellen Hauptstand; keine Website-/Datenbank-/Apple-Aktion. Website-Runtime `44141bf2` einschließlich neuer Home-, Firmen- und Smart-Änderungen bleibt erhalten.

## Firmenwebsite: Workshops und Termine · 16. Dezember 2026 · veröffentlicht

Nach Markus’ ausdrücklichem Auftrag als Runtime `a04748e9` / Deployment `dpl_5BsYvwCZBUihq7QVD3Jj6v8th1RA` am 16. Dezember um 13:09:37 UTC veröffentlicht. Firmeninhaber und angenommene Firmenadmins können ihre Seminar-/Terminseite im Dashboard unter „Workshops & Termine“ nach Vorschau und ausdrücklicher Bestätigung verbinden. Wahlweise 3/7/14/28 Tage, manuelles Aktualisieren, Pause/Entfernen und WordPress-Änderungsmeldung; keine KI beim Abruf. Anzeige im Firmenprofil, keine automatische Organisation/Newsfreigabe oder Aktivierung vorhandener Links. Work und öffentliches Smart erhalten.

Vollständiger kombinierter lokaler Bau Exit0/258,683s; regulärer gehosteter Bau Exit0/229.368s, 4126 unveränderte Eingaben und44 unveränderte Umgebungsmetadaten. Geprüfte additive Migration atomar übernommen: alle192 alten Datenbereiche/OIDs erhalten, eine neue leere Cachetabelle und drei neue Funktionen. Tatsächliche unabhängige Nachlese mit17 bestandenen Checks; Restorebindungen samt alter Migrationskette erhalten/ergänzt, kein Restore. Erster Anwendungsversuch stoppte vor DDL wegen planmäßigem Worker-Heartbeat; separate Nachlese bestätigte unveränderten Bestand. Zweiter frisch und unabhängig gebundener Versuch erfolgreich; keine Guardausnahme, Fehlerbelege erhalten.

20 Live-HTTP-Fälle und4anonymeChromium-Konfigurationen auf beiden.co-Einstiegen bei320/1440px bestanden: öffentliche Firmenprofile, private Dashboard-/APIgrenzen und Anmeldeschutz des WordPress-Downloads. Keine Seiten-/Konsolenfehler oder unerwarteten API-Schreibaufrufe. Echte angemeldete Kundenaktivierung und physische Safari-/Nativebedienung separat; keine Kundenquelle oder Kundenmail ausgelöst. Kurzes Runtimefenster separat im Beleg, kein Dauerbeweis. PostHog-Fehlerleserecht fehlt, täglicher Agent aus. [Vertrag und Grenzen](test-reports/company-website-sync-2026-12-16.md). Beleg: `/srv/cinegenius/handoffs/20261216-company-website-sync/receipt.safe.json`.

## 16. Dezember 2026: Firmenwebsite-Anbindung im Browser vorbereitet

Responsive Firmenverwaltung/öffentliche Termine verwenden gemeinsame Website-Schnittstellen. Anmelde-/Firmenrechte bleiben servergeprüft. 320px-Browserprüfung vorhanden; keine neue native Oberfläche, Installation oder physische Geräteabnahme. Noch nicht live. [Vertrag](test-reports/company-website-sync-2026-12-16.md).

## Smart für alle · 16. Dezember 2026 · veröffentlicht

Nach Markus’ ausdrücklichem Auftrag einschließlich Besuchern ohne Konto als Runtime `d51e5b11` / Deployment `dpl_DZbm8pfeyeQpdLYEahZD5wU8HVTz` am16.Dezember12:45:28UTC veröffentlicht. Smart-Einstieg, öffentliche Ergebnisse und begrenzte Suchinterpretation für Gäste; bestehende private Projektionen, Genie-/Admin-/Workrechte und Kontowechsel-Schutz erhalten. Work68 bleibt vollständig enthalten. Keine Datenbank-, Tarif- oder Umgebungsänderung.

Vollständiger kombinierter lokaler Bau Exit0/101,632s und regulärer gehosteter Bau Exit0/224,596s,4119 unveränderte Releaseeingaben und44 unveränderte Umgebungsmetadaten.208 lokale Fachfälle,18 lokale Browserkonfigurationen und1Kontowechselfall zuvor bestanden.18 Live-HTTP-Fälle und4anonymeChromium-Konfigurationen auf beiden.co-Einstiegen bei320/1440px bestanden; keine Seiten-/Konsolenfehler oder unerwarteten API-Schreibaufrufe. Zwei ergänzende Kartenaufnahmen zeigen fertig geladene Karten; überlappend, keine zusätzlichen unabhängigen Abläufe. Erste HTTP-Annahme zur Apex-Weiterleitung und zu früh aufgenommene Karten ausschließlich im Prüfharness berichtigt; kein zweiter Deploy. Kurzes Runtimefenster bis12:47:12UTC ohne Fehlerrecords; kein Dauerbeweis. Physische Safari-/App-/angemeldete Gerätebedienung separat, keine bezahlte Modellabfrage für Livechecks. PostHog-Fehlerleserecht fehlt, täglicher Agent aus. [Prüfbericht](docs/test-reports/public-smart-2026-12-16.md). Beleg:`/srv/cinegenius/handoffs/20261216-public-smart/receipt.safe.json`.

## Smart für Gäste und Mitglieder · 16. Dezember 2026 · vorbereitet

Markus öffnet Smart ausdrücklich auch für Besucher ohne Konto. Öffentlicher Einstieg, Ergebnissuche und begrenzte Interpretation über den neuen exakten `POST /api/search/interpret`; vorhandene private Genie-/Schreib-/Audioendpunkte bleiben angemeldet. Frische serverseitige Identität, Sichtbarkeit, Konto-/Anfragewechsel, Herkunft, strenge Eingaben und dauerhafte Limits erhalten. Gäste nutzen vorhandene 5/min und 20/Tag pro geschützter IP-Zuordnung; gewöhnliche Mitglieder 10/min und 30/Tag, gemeinsame IP-Grenze 20/min. Öffentliche Ergebnissuche kostet keine KI-Anfrage und erhält einen eigenen begrenzten Gastzähler. Keine neuen persönlichen Quoten oder Adminrechte. Vollständiger lokaler Bau bestanden (Exit 0, 105 Sekunden, 4095 unveränderte Eingaben); erster SIGTERM-Abbruch getrennt dokumentiert.

Angemeldete native Discovery behält ihre echte Kontobindung; Gast im Web-App-Einstieg nutzt die öffentliche Suche. Keine native Installation, Migration, Kundennachricht oder Konfigurationsänderung. Work-Veröffentlichung und Smart bleiben getrennt, Work zuerst. PostHog-Fehlerleserecht fehlt; täglicher Prüfagent aus. Veröffentlichung und tatsächliche Liveprüfung stehen noch aus. Auf eingefrorenem Work68 additiv geprüft: 208 API-/Zugriffsfälle, 18 Browserkonfigurationen plus Kontowechsel bestanden; vollständiger kombinierter Bau Exit0/101,632s, 4119 unveränderte Eingaben. Work-LIVE/Mainslot bleibt Voraussetzung für den abgestimmten Folgerelease. [Prüfstand und Grenzen](test-reports/public-smart-2026-12-16.md).

## Firmen für Vorproduktion · 16. Dezember 2026 · veröffentlicht

Nach Markus’ direkt im Gmail-Chat nachgelesenem „ändere das bei uns“: Concept Art, Concept Design und Concept Illustration & Illustration als drei feste Firmenrichtungen mit Mehrfachauswahl und eigener Gruppe Entwicklung & Vorproduktion. Bestehende Registrierung, Bearbeitung, exakte Filter und Suche nutzen denselben Katalog; Suchsynonyme ändern keine Firmenzuordnung. Firmenkarten und Listen zeigen einen begrenzten Plaintext-Auszug der vorhandenen Beschreibung, gleich große Kacheln und mobile Wischreihen bleiben erhalten. Gemeinsame Website-Navigation heißt „Für deine Produktion“; native Navigation unverändert. Lokaler vollständiger Next-/TypeScript-Bau und Browserprüfungen bestanden. Alle 17 Sprachen ergänzt. Keine Datenmigration, neue Firma oder Kundenmail. Als Runtime `cdbbe9f9` / Deployment `dpl_4WKQJDsZbYKc4BeMe3ifcDVnwpHU` am16.Dezember11:08:56UTC veröffentlicht. Vollständige lokale/gehostete Bauten bestanden; vier anonyme Live-Browserkonfigurationen auf beiden.co-Einstiegen bei320/1440px und acht HTTP-Fälle bestanden. Alle44Umgebungsmetadaten erhalten. Keine angemeldete Kundenspeicherung oder physische Geräteabnahme. PostHog-Fehlerleserecht fehlt weiter; täglicher Prüfagent aus. [Prüfstand und Grenzen](test-reports/company-concept-design-2026-12-16.md).

## Firmenprofile und direkter Katalogimport · 16. Dezember 2026 · veröffentlicht

Nach Markus’ ausdrücklichem Bau-/Liveauftrag als Runtime `39e62de3` / Deployment `dpl_Ei4RVVPZA8RniV4mnaqBtw2GZpD2` am 16. Dezember um 09:24:43 UTC veröffentlicht. Kompakte Firmenbeschreibung mit vollständigem aufklappbarem Original und Katalog direkt darunter. Französische Lieferanten-CSV mit UGS/Titre du produit, festen Kategoriezuordnungen und sichtbaren Standardwerten nur für fehlende Typ-/Währungsspalten direkt nutzbar; ausdrückliche Verkaufskennzeichnung bleibt Verkauf. 208 statt 200 Originalzeilen vollständig offline erkannt. Private Entwürfe, höchstens 200 veröffentlichte Artikel und davon 50 im Marktplatz. Bestehende Einzelprüfung jedes Artikels erhalten; Änderungen entziehen die Freigabe. Aktueller gehosteter Import-/Moderationsschutz lesend bestätigt, keine Migration, Kundenimporte oder Rechteänderungen. Übersetzte Validierungsfehler bleiben lesbar; Ursache der ursprünglichen 400-Antworten nicht rückwirkend bewiesen.

31 Fehler-/Fetchfälle, 18 Katalog-/API-/Entwurfsfälle, 22 lokale SQL-/Freigabefälle, 19 Beschreibungs-/18 Import-Browserkonfigurationen, 17 Sprachkataloge und 22 Designfälle bestanden. Vier unveränderte Lint-Altbefunde separat dokumentiert. Vollständiger finaler lokaler Next-/TypeScript-Bau Exit 0/222,468 Sekunden; regulärer geschützter gehosteter Bau Exit 0/153,265 Sekunden, jeweils 4089 unveränderte Eingaben. Alle 44 Umgebungsmetadaten erhalten. Vier tatsächliche anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/1440px prüfen Pixlocs Beschreibung und gefüllten Bestandskatalog einschließlich Suche/Kategorie; keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurze Runtime-Nachlese bis 09:26:55 UTC ohne Fehlertreffer, kein dauerhafter Erfolgsbeweis. Echte angemeldete Kundenspeicherung und physische Safari-/Appbedienung bleiben separat. PostHog ohne `error_tracking:read`, täglicher Prüfagent aus; .de nur Provider-Metadatum. Pixloc-Antwort nach erneutem ausdrücklichem Versandauftrag am 16. Dezember um 11:36 MEZ von hello@cinegenius.co über Gmail versendet und in Gesendet nachgelesen; keine erneute Antwort nötig. [Umfang und Grenzen](test-reports/company-setup-errors-2026-12-16.md).

## Zwei Links für Profile und Anbieter · 16. Dezember 2026 · veröffentlicht

Nach Markus’ direktem Liveauftrag als Runtime `5bfbc4e7` / Deployment `dpl_D5BkD6x1w2uUnkWXNyWFKLfkhArU` um 08:43:47 UTC veröffentlicht. Bis zu zwei freiwillige benannte Links für persönliche Anbieter-/Crewprofile, Firmen, Schulen/Organisationen, Apps, Location-/Marktplatz-/Fahrzeuginserate und Firmenartikel. Bestehende Websites, Social-Media-/Downloadziele, private Entwürfe, Rechte und Freigaben erhalten. Ältere Website-Schreiber erhalten den zweiten Link.

101 unterschiedliche gezielte Fachfälle, 19 isolierte Chromium-Konfigurationen/17 Sprachen und 22 Designfälle bestanden; keine neuen Lintbefunde gegenüber dem Ausgangsstand. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/509,615 Sekunden; währenddessen separat nachgeprüfte SQL-/Testnacharbeit und Dokumentationen, kompilierte Produktquellen unverändert. Geprüfte Migration atomar angewandt und unabhängig nachgelesen; Kundenzeilen und vorhandene Rechte erhalten, aktive Bereinigung an, endgültiger Provider-/Backupabschluss aus. Restorebindungen aktualisiert, keine Wiederherstellung ausgeführt.

Regulärer vollständiger gehosteter Bau Exit 0/212,994 Sekunden; 4085 Releaseeingaben und 44 Umgebungsmetadaten unverändert. 26 lesende Live-HTTP-Fälle und vier Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/1440px bestanden: bestehende Links, externe Ziele, mindestens 44px Bedienhöhe und kein horizontaler Überlauf. Keine Seiten-/Konsolenfehler oder API-Schreibanfragen. Kurzes Runtimefenster bis 08:44:21 UTC ohne Fehler; kein dauerhafter Erfolgsbeweis. Frühere Test-/Sprachprüfungsfehler und lokale Zugangsdaten-Fallbackmeldungen erhalten. PostHog ohne `error_tracking:read`, täglicher Agent aus. Keine echte Kundenspeicherung, native Installation oder physische Geräteabnahme daraus ableiten. [Vertrag und Prüfgrenzen](test-reports/profile-links-2026-12-16.md). Beleg: `/srv/cinegenius/handoffs/20261216-profile-links/receipt.safe.json`.

## Gemeinsame Work-Werkzeuge · 15. Dezember 2026 · TestFlight 1.0 (40)

## Work: nur Werkzeuge · 16. Dezember 2026 · vorbereitet

Isoliert umgesetzt: vier Werkzeuge, eine Dateiliste je Werkzeug, direkte Browser-Neuanlage sowie Einladungen zu genau einer Datei für bestehende registrierte Konten. Projekte, Teams, Aufgaben und Kalender bleiben in der vereinfachten Ansicht verborgen; Code und Bestandsdaten werden erhalten. Native40 und explizite alte Weblinks behalten ihren bisherigen Vertrag. Neue Native41-Präsentation ist getrennt versioniert und gewährt keine Rechte. Bestehende private Originale, Versionen, Entwurfsschutz, Annahme und aktueller Widerruf bleiben verbindlich.

31 lokale React-/HTTP-/SQL-Browsereinträge, zehn Client-/Routenfälle und zwei portablen Editor-Snapshotprüfungen bestanden; synthetische Anmeldung/Storage, keine echte Geräteabnahme. 17 Webkataloge plus kanonische NativeRoomScanner-Ergänzungen. Vollständiger integrierter Next-/TypeScript-Bau auf c21369e2 Exit 0/385,567s; 4102 unveränderte Eingaben. Zwei zusätzliche Browser-Back-Racefälle bestanden. **Nicht veröffentlicht, keine gehostete Migration/echte Einladung/Apple-Verteilung.** Der dokumentierte veröffentlichte Native40- und Website-Stand bleibt erhalten. [Prüfbericht](test-reports/work-tools-only-web-2026-12-16.md).


Gemeinsamer Projekteinstieg, ein Werkzeugkatalog, projektbezogenes Hinzufügen und klar getrennte Gerätedateien sind in Native 1.0 (40) für die bestehenden Testgruppen CineGenius Intern, Mathias und Molo bereit. APP bestätigte nach dem erfolgreichen Upload die abgeschlossene Apple-Verarbeitung und jede Gruppe tatsächlich in App Store Connect; letzte Nachlese am 15. Dezember um 12:44:19 Uhr MEZ. Deutsche Testhinweise gespeichert, automatische Testerbenachrichtigung übermittelt. Keine zusätzlichen Gruppen oder Tester und keine öffentliche App-Store-Veröffentlichung.

16 Abschlussartefakte serverseitig gegen das Manifest verifiziert. Die Website-Runtime `a53b19bb` enthält unverändert den gemeinsamen Work-Vertrag aus `7c045da0`; native Formate und bestehende Datenidentitäten bleiben laut gebundenem Quellenabschluss erhalten. Postfachzustellung, Installation und physische Geräteabnahme bleiben getrennte Nachweise. Build 39 und die nachfolgenden vorbereiteten Work-Stände bleiben historische Einträge; der aktuelle Verteilungsstand ist 40. [Vollständiger Abschluss und Belege](test-reports/work-tools-unification-2026-12-14.md).

## Firmenkatalog · 14. Dezember 2026 · WEB-Vorbereitung

Der getrennte Websitekandidat ergänzt Firmenartikel im Marktplatz. Gemeinsame Datenschnittstelle kennzeichnet diese mit `catalog_source=company_catalog`, `company_slug` und Artikel-ID; Ziel ist `/companies/<slug>/catalog/<id>`. Keine gewöhnlichen Inserataktionen auf diese IDs anwenden. Der bestehende Firmenkontakt erhält optional `equipment_id`. Native Reader-/Navigationsabgleich und physische Geräteabnahme stehen aus; keine native Änderung, Installation oder Veröffentlichung aus den Websiteprüfungen ableiten. [Vertrag](company-catalog.md) · [WEB-Prüfbericht](test-reports/company-catalog-2026-12-14.md).

## Gemeinsame Work-Werkzeuge · 14. Dezember 2026 · Website veröffentlicht

Nach Markus’ direktem Liveauftrag und bestätigter signierter/exportierter Native40-Fassung als Runtime `7c045da0` / Deployment `dpl_8QrLN9Rcu8pXSifkdPvjtCxfiMjH` am 14. Dezember um 13:46:29 UTC veröffentlicht. Gemeinsamer Work-Werkzeugkatalog, untergeordnete Gerätedateien und projektgebundenes „Hinzufügen“; bestehender Entwurfsschutz, Rollen und alte Reader erhalten. Neue native Ziele nur mit eigener Capability; keine automatische Vermischung lokaler und Website-Projekte. Aktuelle Location-Bildfreigabe und Crew-Hauptstandortregel vollständig erhalten.

Neuer integrierter lokaler Next-/TypeScript-Bau auf `650d9f36` Exit0/304,400s mit2.994 unveränderten Produkteingaben; anschließender Releasecommit7c045 nurDokumentation. Regulärer vollständiger gehosteter Bau Exit0/146,649s,4.063 Releaseeingaben und44Umgebungsmetadaten unverändert. 22Live-HTTP-Fälle und4abschließende anonymeChromium-Konfigurationen auf beiden.co-Einstiegen bei320/1440px bestanden: Work-Anmeldegrenzen, geladene Crewlisten, keine Überbreite, keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Erster mobiler Überschriftenselektor traf sichtbaren und versteckten Streaminginhalt; nurHarnesskorrigiert, Vorlauf erhalten. Zwei zusätzliche Paint-Aufnahmen sind keine weiteren unabhängigenFälle. KurzzeitigeRuntime-Nachlese bis13:49:35.986UTC ohneFehlerdatensätze; keinDauerbeweis. BekannteRecommendations-Warnung imBau erhalten.

Native40-Archiv, Signatur, Export und Verteilungsprüfung über9übertrageneArtefakte frisch gebunden; native Apple-Auslieferung und physische/angemeldete Geräteabnahme bleiben getrennte APP-Schritte. Keine neueMigration, Kundenmail, Konten-/Rechte-/Tarifänderung. PostHog weiterhin ohne`error_tracking:read`, täglicherPrüfagent aus; .de nurProvider-Metadatum. [Umfang und Grenzen](test-reports/work-tools-unification-2026-12-14.md). Beleg:`/srv/cinegenius/handoffs/20261214-work-tools-unification/production40/current-main/production/receipt.safe.json`.

## Gemeinsame Work-Werkzeuge · 14. Dezember 2026 · VORBEREITET

Vorbereiteter gemeinsamer Work-Einstieg: neuer Reader kann Gerätedateien, Continuity und bei unterstützter Hardware den Scanner ausdrücklich anbieten. Die bestehende siebenfeldrige Bindung bleibt unverändert; eine separate Capability erlaubt eng begrenzte native Ziele. Vor dem Wechsel gilt genau einmal der vorhandene Entwurfsschutz. Lokale Projekte werden weiterhin ausdrücklich gewählt; keine automatische Zuordnung zu Website-Projekten.

Getrennt vorbereiteter Kandidat, noch nicht veröffentlicht oder installiert. Die veröffentlichte Crew-Runtime `e8b593e8` und der belegte TestFlight-Stand 1.0 (39) werden dadurch nicht ersetzt. Keine Main-Integration, Datenbank-/Rechteänderung oder Apple-Auslieferung. Gegenseitiger Review geschlossen; vollständiger finaler lokaler Next-/TypeScript-Bau auf `86b72d91` bestanden (469,932 Sekunden, 4.051 unveränderte Eingaben). Anschließende Ergänzung nur Dokumentation; Browseradapter ersetzen keine native Geräteabnahme. [Umfang und Prüfgrenzen](test-reports/work-tools-unification-2026-12-14.md).


Aktuelle Folgeintegration auf Hauptstand `c3f15061` als isolierter Kandidat `650d9f36`: vollständiger neuer Next-/TypeScript-Bau Exit 0/304,400 Sekunden mit 2.994 unveränderten Produkteingaben. Alle 24 Work-Produktdateien und 51 zwischenzeitlich live geänderten Produktdateien erhalten; 3.531 gespeicherte Produktdateien samt exakt kombinierten Sprachschlüsseln abgeglichen. Sechs erneut ausgeführte Work-Bridgefälle (Teilmenge der bisherigen 84), 17 Kataloge/13.831 Schlüssel und 22 Designfälle bestanden. Main und Produktion bleiben unverändert; Work wartet auf tatsächlich signierte/exportierte native Bereitschaft. Belege: `/srv/cinegenius/handoffs/20261214-work-tools-unification/production40/current-main/`.

## Vereinfachte Web-Filter · 13. Dezember 2026 · veröffentlicht

Markus’ direkter WEB-Liveauftrag ist umgesetzt: Runtime `5fdbe63c`, Deployment `dpl_AkKFRibTihx44dSxbPcTTVDBmXsY`, Abschluss 13:35:50 UTC. Nur die normalen Crew-/Location-/Marktplatzfilter wurden vereinfacht. Die vorhandene native Leiste bleibt separat; keine Wire-/DB-/Rechteänderung oder native Installation. Vier anonyme Live-Chromium-Konfigurationen plus zwei Trefferlisten-Nachprüfungen bestanden; keine echte native Geräteabnahme. Das getrennte native Work-Paket `56a92c41` wurde nicht übernommen. [WEB-Umfang und Prüfgrenzen](test-reports/browse-filters-2026-12-13.md).

## Google-Auffindbarkeit · 13. Dezember 2026 · veröffentlicht

Nach Markus’ ausdrücklichem „ja“ als Runtime `6b172528` / Deployment `dpl_2hrjziCuTCReSaCWCjnPMX6Z7FtM` um 12:39:22 UTC veröffentlicht. Regulärer geschützter Produktionsbau Exit 0/147,733 Sekunden; 4046 Releaseeingaben und 44 Umgebungsmetadaten unverändert. Beide .co-Einstiege geprüft: 18 lesende HTTP-Fälle bestanden, Sitemap jeweils 584 eindeutige URLs einschließlich drei Apps, einer Schule, sechs Organisationen und 112 Newsdetails. Vier Verzeichnisse und je ein echter öffentlicher Detailpfad mit Titel, Beschreibung, kanonischer URL und Social-Metadaten geprüft. Keine privaten Profilpfade oder künstlichen statischen Änderungszeitpunkte. Keine neue Migration, Rechteänderung, native Installation oder Google-Indexierungsanfrage. Google-Indexierungserfolg, neue Sprachadressen und Fach-/Ortsseiten nicht behauptet. PostHog-Fehlerleserecht fehlt weiterhin; täglicher Agent aus. Beleg: `/srv/cinegenius/handoffs/20261213-google-discovery/production/receipt.safe.json`.

## Öffentliche Suchvorschauen · 13. Dezember 2026 · WEB-Vorbereitung

WEB ergänzt öffentliche Metadaten und Sitemap-Einstiege sowie internationale Beschreibungen in bestehenden 17 Sprachkatalogen. Keine native Navigation, Work-Sitzung oder Rechte geändert; kein neuer App-Bau oder Livegang durch dieses Paket. Die parallel gemeldeten nativen Screenshotprobleme werden dadurch nicht als behoben erklärt. [WEB-Prüfbericht](test-reports/google-discovery-2026-12-13.md).

## Separater Browser-Work-Reader · 13. Dezember 2026 · Website live, native Auslieferung separat

APP hat den eigenen Reader und die begrenzten Browseraktionen unabhängig geprüft sowie ein signiertes optimiertes Build-38-Archiv bestätigt; Originalquellen/Übersetzungen und alte native Werkzeuge bleiben erhalten. Dessen konkrete Freigabe ist unverändert unter `/srv/cinegenius/handoffs/20261213-native-work-reader-web/native-counterpart-ready.safe.json` erhalten. Sie bestätigt noch keine Apple-Verarbeitung oder physische Gerätebedienung.

Die zugehörige Website ist als Runtime `ec64bd76` / Deployment `dpl_4hon2YJbwAChCpSfxajFspE8Cijq` seit 09:52:43 UTC live. Lokaler und regulärer gehosteter vollständiger Next-/TypeScript-Bau bestanden, 4044 Eingaben/44 Umgebungsmetadaten unverändert, 22 öffentliche HTTP-Fälle und vier anonyme Chromium-Konfigurationen bestanden. Diese Websiteprüfungen ersetzen keine native Abnahme. Drei Pilotkonten, Datenbank, Flags und Rechte unverändert; keine native Installation durch WEB. APP führt Auslieferungs-/TestFlight-/Gerätebelege separat fort. APP hat anschließend die abgeschlossene Apple-Verarbeitung und Build 38 als „Im Test“ in genau den drei bestehenden Gruppen CineGenius Intern, Mathias und Molo bestätigt. Der nachgelesene Abschlussbeleg `/srv/cinegenius/handoffs/20261213-native-work-reader-web/native-release38/completion.safe.json` trägt SHA256 `3158f7d1aa3b7fce68255b28c435019867da0ce3c6314e4611e62f08be2d5409`. Keine neuen Gruppen oder Tester. Echte Geräte-/Funktionsabnahme bleibt separat; Anbieter-Installationsanzeigen ersetzen diese nicht. [WEB-Vertrag und Prüfgrenzen](test-reports/native-work-reader-2026-12-13.md).

## Schul-Einstieg, Firmen- und CineGenius-News · 11. Dezember 2026 · veröffentlicht

Nach Markus’ direktem Liveauftrag als Runtime `d0c0ca65` / Deployment `dpl_EdiqEHWw7TEdzCBeRy3E9A5gB4Zm` am 11. Dezember um 13:05 Uhr MEZ veröffentlicht. Schulprofile erklären ihren gemeinsamen Auftritt in Schulen und Organisationen. Firmenverwaltung führt zu News und bestehenden ausdrücklichen Herausgeberverknüpfungen; freigegebene aktuelle Beiträge erscheinen beim verknüpften Firmenprofil. Hauptadmins verfassen unter `/admin/news` mit aktuellem Passwortschutz für den festen CineGenius-Herausgeber. Entwurf, Einreichung und Beitragsfreigabe bleiben getrennt; interne Urheberschaft, Privatentwürfe und bestehende Medienrechte erhalten.

138 gemeinsame Fachfälle, 25 überlappende abschließende Firmenfälle, 47 Chromium-Prüfgruppen plus zwei Firmenlayouts, 17 Kataloge und 22 Designfälle bestanden. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/213,995 Sekunden. Erster Produktionsbau nach über sieben Minuten ohne Typprüfungsfortschritt kontrolliert beendet und CANCELED nachgelesen, CLI Exit 1 erhalten; Ursache nicht belegt. Derselbe Stand anschließend über den vorhandenen geschützten `deploy:production -- --fresh` vollständig gebaut, Exit 0/230,347 Sekunden. Keine Prüfungs-/Tarif-/Einstellungsänderung; 3699 Baueingaben und 44 Umgebungsmetadaten unverändert.

26 lesende Live-HTTP-Fälle und vier anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bestanden, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurze Runtime-Nachlese bis 12:06:18 UTC ohne Fehler; keine dauerhafte oder echte angemeldete Schreibabnahme. Keine Migration, automatische Kundenverknüpfung, tatsächlichen Beiträge, Kundenmail oder native Installation. Wählbare Website-Abgleichintervalle bleiben separat. PostHog weiterhin ohne Fehler-Leserecht, täglicher Agent aus. [Umfang und Prüfgrenzen](test-reports/publisher-news-2026-12-11.md). Beleg: `/srv/cinegenius/handoffs/20261211-publisher-news/production/receipt.safe.json`.

## Gemeinsames Moodboard v5 · 11. Dezember 2026 · Browser veröffentlicht, native Integration offen

Work/Arbeitsplatz und Workplace bleiben derselbe Projektbereich mit bestehenden Projekt-/Datei-IDs, Quellen und Rechten. Browser Runtime `b67497ce` / Deployment `dpl_HgYxZPWDUT2SSbCyJCD95muvQkBG` ist veröffentlicht: neun Formen, Gruppierung, 20 Vorlagen einschließlich Continuity, Maus-/Stiftzeichnung und verbesserte Bedienung. Das ist keine neue native Installation.

Lesende Prüfung an gebundenen Native37-Originalen: Plan-/Shot- und Arbeitsdokument-Decoder weisen Moodboards vor dem ersten Import-Schreibzugriff ab; allgemeines `text/plain`-Quick-Look verwendet eine temporäre Vorschau ohne Rückspeicherpfad. Keine native v5-Bearbeitung oder ausdrückliche Unsupported-Anzeige nachgewiesen. v5 entsteht auch bei Formaktionen für Rechteck/Ellipse, Stilen, Bündeln und v5-Einfügen; gewöhnliches Öffnen/Speichern stuft ältere Dokumente nicht pauschal hoch. Native Decoder/Darstellung/Bearbeitung, physischer Apple Pencil/Android-Stift und Safari/WebKit bleiben offen. APP-Übergabe ist durch automatische Freigabeprüfung blockiert; keine Zustellung behauptet.

Browser: vollständiger lokaler/gehosteter Bau, 284 lokale Fachfälle und getrennte Bedien-/Sprachgegenfälle bestanden; anschließend 44 lesende Live-HTTP-Fälle und vier anonyme Chromium-Konfigurationen. Keine native Abnahme daraus ableiten. [Gemeinsamer Vertrag](workspace-moodboard-v5-20261211.md), [Prüfbericht](test-reports/moodboard-usability-2026-12-11.md). Beleg `/srv/cinegenius/handoffs/20261211-moodboard-usability/production/receipt.safe.json`.

## Moodboard: klare Arbeitsfläche und Medienworkflow · 11. Dezember 2026 · veröffentlicht

Nach Markus’ direktem Liveauftrag und seinen ergänzenden Oberflächenwünschen als Runtime `7f92692b` / Deployment `dpl_2MtzKkb2eDkMuWNMKnWdAnUCZ13s` veröffentlicht. Größere normale Arbeitsfläche, sichtbare Einfügewerkzeuge, kompakte gemeinsame Steuerung und Eigenschaften bei Bedarf. Ausgewählte Formen/Elemente lassen sich mit einem Klick eine Ebene vor/zurück oder ganz nach vorne/hinten ordnen; Rückgängig, Speicherung, Sperren und Leserechte bleiben erhalten. Mehrfachimport, Screenshot-Paste, bestehende Projektmedien, private Audio-/Videokarten, Markierungen, Feedbacknotizen, A/B und gewählter Präsentations-/Exportinhalt sind Teil desselben Browserpakets.

Vollständiger finaler lokaler Next-/TypeScript-Bau Exit 0/155.846 Sekunden, regulärer vollständiger gehosteter Bau Exit 0/185.283 Sekunden. 3672 unveränderte Baueingaben und 44 unveränderte Umgebungsmetadaten. 44 lesende Live-HTTP-Fälle und 4 anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bestanden. Lokale Funktions-/Layout-/Sprachprüfungen, erste Fehlversuche und unabhängige UI-Abnahme sind in der Abschlussquittung gebunden; überlappende Testgruppen werden nicht addiert.

Die Media-Migration wurde zuvor atomar angewandt und unabhängig nachgelesen: zwei Funktionskörper, vier zusätzliche MIME-Typen im bestehenden privaten 25-MiB-Bucket, 186 weitere Datentabellen und alte Rechte/Identitäten unverändert. Alle 16 abschließenden Nachleseprüfungen bestanden. Wiederherstellungsbindung aktualisiert; aktive Bereinigung bleibt an, endgültiger Provider-/Backupabschluss aus. Die vorher abgewiesene Anwendung wegen fortgeschriebenem technischem Anfragezähler bleibt als Gegenbeleg erhalten.

Genau die bestehenden drei Pilotkonten; keine neue Rolle, Kundenmail oder native Installation. Angemeldete Produktion, Safari/WebKit und physische Geräte sind nicht abgenommen. Native37 öffnet die neuen Audio-/Videoformate weiterhin nicht. HTML-Export enthält vollständige gewählte Medienoriginale, auch außerhalb der Wiedergabemarken; keine verlustfreie Rücknahme auf v3-only/MIME-Altstand nach v4-Daten. Die erste Runtime-Nachlese enthielt 16 Startseiten-Fehlermeldungen: zehn Media-/Fotomeldungen und sechs Empfehlungs-/Einstellungsmeldungen auf der Deploymentdomain. Derselbe Fotoausfall ist bereits im vorherigen Runtimefenster belegt; Startseitencode und Media-View/Helfer sind unverändert. Der vorherige Runtimefehler liegt bereits nach der Datenbankmigration und schließt deren Einfluss zeitlich allein nicht aus. Beide frischen öffentlichen Nachproben enthalten wieder die Bilderleiste, der tatsächliche Servergetter lieferte 24 Bilder samt Likes in 0,9 Sekunden und das kurze Folgefenster hatte keine Fehlermeldung. Der sporadische Startseitenfehler bleibt dennoch als separater offener Befund dokumentiert; Ursache und dauerhafte Behebung sind nicht behauptet. Für die zusätzlichen Empfehlungsmeldungen auf der Deploymentdomain ist ein Vorbestehen nicht belegt. Keine weitere Veröffentlichung oder Produktänderung dafür. PostHog ohne `error_tracking:read`, täglicher Prüfagent aus; .de nur Provider-Metadatum.

Abschlussbeleg: `/srv/cinegenius/handoffs/20261210-moodboard-release/production/receipt.safe.json`, SHA256 `6deed16e291969f92c4bec234543dffe670bdfa38b7e224ac0bfa92535d58df2`. Frühere lokale Statusabschnitte dokumentieren ihren damaligen Prüfstand.

## Moodboard-Arbeitsfläche · reine Web-UI-Fortsetzung

Kompaktere normale Browserfläche und direkte Ebenenaktionen lokal geprüft, responsive320/393px eingeschlossen. Keine native Code-/Bridge-/Installationsänderung; AV-Grenzen aus ff20150e unverändert. Browserbelege sind keine physische Abnahme. Finale Webintegration/Vollbau separat bei WEB. [Prüfbericht](test-reports/moodboard-canvas-layout-2026-12-11.md).

## Private Moodboard-Medien · 10. Dezember 2026 · Datenbank bereit

Datenbankteil des geprüften Webpakets `e0a125fe` am 10. Dezember um 23:53:34 Uhr MEZ atomar angewandt und separat vollständig nachgelesen. Genau zwei bestehende Funktionskörper und vier zusätzliche MIME-Typen im privaten 25-MiB-Bucket; 186 übrige Datentabellen, alte Rechte und Identitäten erhalten. 22 lokale Operatorfälle, 19 Wiederherstellungsfälle und alle 16 abschließenden Nachleseprüfungen bestanden. Externe Wiederherstellungsbindung aktualisiert und frisch bestätigt; aktive Bereinigung an, endgültiger Provider-/Backupabschluss aus. Frühe Probe-/Anwendungsabweichungen des technischen Anfragezählers bleiben dokumentiert.

Der Website-Livegang mit größerer Arbeitsfläche und sichtbaren Werkzeugen liegt weiterhin bei WEB. Native37 erhält damit keinen neuen AV-Downloadpfad; keine neue Geräteinstallation oder echte angemeldete/physische Abnahme. [Vertrag, Anwendung und Prüfgrenzen](test-reports/workspace-moodboard-media-database-2026-12-10.md).

## Moodboard-Workflow · lokaler Webausbau

Neues Browserformat v4 mit privaten AV-Karten, Bildmarkierungen und gemeinsamen Feedbacknotizen; FileIDs, Quelle und bestehende Konto-/Dateilebensdauer bleiben erhalten. Native v4-Bedienung und Code-Rollback nach ersten v4-Dateien gesondert abstimmen. Kein neuer Kommentar-/Gastdienst. Übergabe und Prüfgrenzen siehe workspace-moodboard-workflow.md. Der neue Scroll-/Vollbild-Hotfix von WEB bleibt vollständig erhalten.

## Klare Projektnavigation · 10. Dezember 2026 · veröffentlicht

Markus’ bestätigte Vereinfachung: oben nur Projekte und Werkzeuge; bestehende Teams bei ihren bisherigen Ablagen. Im Projekt zwei Gruppen Projekt und Planung, Crewplanung ausdrücklich getrennt von Beteiligte & Rechte. Projektname einmal, direkte Location-hinzufügen-Aktion, sinnvolle leere Ansicht, Filter erst bei Einträgen und Vergleich ab zwei Auswahlen. Bestehende Originale, private Projekte, Rollen, Teamablagen und genau die drei Pilotkonten erhalten.

15 Fachfälle, 22 Designfälle, 15 lokale Chromium-Bediengruppen, 34 Sprach-/Breitenkonfigurationen und drei reale History-/Entwurfsgruppen bestanden; Überschneidungen nicht addieren. 17 Kataloge und gezieltes ESLint bestanden. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/143.438 Sekunden bei 3660 unveränderten Eingaben. Frühe Selektor-/Ausgabeordnerprobleme und ein mit 143 unterbrochener Sprachlauf separat erhalten; abschließende geteilte Läufe vollständig bestanden. Keine Aussage über echte angemeldete Live-Safari-/Gerätebedienung.

Veröffentlicht als Runtime `563f5c24` / Deployment `dpl_5STjSwGE8U76gQWQe1vA2gJrCGKW`. Regulärer vollständiger gehosteter Bau Exit 0/137.077 Sekunden, 3660 unveränderte Eingaben und 44 unveränderte Umgebungsmetadaten. 40 lesende Live-HTTP-Fälle und 4 anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bestanden; keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurze Runtime-Nachlese separat gebunden, keine dauerhafte oder echte angemeldete Safari-Abnahme. Beleg: `/srv/cinegenius/handoffs/20261210-work-navigation/production/receipt.safe.json`, SHA256 `5da313ddc3d2a307b823c3adbc0109b0075e0d9d1203368b47718cf873e31e9b`. Keine neue Migration, Rechte-/Pilot-/Kundendatenänderung oder native Installation. Große Moodboard-Medien-/Feedbackerweiterung separat; PostHog ohne error_tracking:read, täglicher Prüfagent aus. Belege: `/srv/cinegenius/handoffs/20261210-work-navigation/`. Bericht: `docs/test-reports/work-navigation-2026-12-10.md`.

## Work: private Projekte zuverlässig parallel laden · 10. Dezember 2026 · Serverkorrektur aktiv

Die belegte gegenseitige Blockierung zwischen privaten Projekt-, Datei- und Planungsabfragen ist serverseitig korrigiert: vorhandener Projekthelfer sperrt jetzt wie die Planung zuerst den Teamcontainer. Am 10. Dezember um 23:14:24 Uhr MEZ atomar angewandt, Quellen `fae57434` / integriert `1e06f7dd`. Bestehende private/gemeinsame Projekte, native Teamwurzeln, Rechte und Daten erhalten; 72 tatsächliche parallele lokale RPC-Aufrufe und getrennte PostgreSQL-17-Katalog-/Rücknahmeprüfungen bestanden. Keine neue native Installation oder Änderung des Antwortformats.

Die strikte Nachlese dokumentiert eine unabhängig geprüfte Betriebsabweichung des Anfragezählers nach dem Commit; alle 187 Tabellen waren innerhalb der Transaktion unverändert, 186 auch bei der separaten Nachlese. Aktive Bereinigung und externe Wiederherstellungsbindungen frisch bestätigt; endgültiger Abschluss weiter aus. Echte angemeldete/iPhone-Bedienung und weitere mögliche Ursachen des allgemeinen Ladefehlers bleiben separat. [Befund, Anwendung und genaue Prüfgrenzen](test-reports/workspace-project-lock-order-2026-12-10.md).

## Moodboard: Scrollen und Ein-Klick-Vollbild · 10. Dezember 2026 · veröffentlicht

Gezielte Korrektur auf dem aktuellen Hauptstand: normaler Seitenlauf über der Zeichenfläche, tatsächlicher vertikaler Editorüberlauf, direkt sichtbarer Vollbild-/Zurückknopf und Escape. Hand-/Zoom-/Bearbeitungsgesten bleiben erhalten; native und Ersatz-Vollbildansicht nutzen denselben Editor, gemeinsame Dialog-/Scrollsperren und 17 Sprachkataloge. Keine Schema-, Rechte-, Pilot- oder native Änderung. Der parallele große Moodboard-Ausbau bleibt getrennt. Prüffassung und Gegenbelege: `/srv/cinegenius/handoffs/20261210-moodboard-scroll-fullscreen/`; 86 Fachfälle, 55 Chromium-Bedien-/Sprachfälle und vier Dialog-/Kontowechselfälle bestanden; finaler voller Next-/TypeScript-Bau Exit 0/140.606s bei 3658 unveränderten Eingaben. Als Runtime `6db9fe83` / Deployment `dpl_WxTx3UXP5z1TwakX7EPca9N9ULcB` am 10. Dezember um 22:04:31 UTC veröffentlicht. Regulärer vollständiger gehosteter Bau Exit 0/139.350s; 3658 Eingaben und 44 Umgebungsmetadaten unverändert. 40 lesende Live-HTTP-Fälle und vier anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bestanden. Kurzes Runtimefenster ohne Fehler; keine angemeldete Safari-/Geräteabnahme. PostHog ohne error_tracking:read, täglicher Agent aus. Separater neuer Live-Ladefehler durch Datenbanksperren wird unabhängig untersucht; diese UI-Korrektur behauptet dafür keine Behebung. Beleg: `/srv/cinegenius/handoffs/20261210-moodboard-scroll-fullscreen/production/receipt.safe.json`.

## Web-Planungsvertrag · 10. Dezember 2026 · Browser veröffentlicht, native Oberfläche separat

Der Browser-Planungsstand `fccadda5` / `dpl_6LCPKs7wFtm9HVvpfTXsxTPKyoZQ` ist um 22:43:37 Uhr MEZ veröffentlicht: projektgebundene Auswahl-/Einsatzangaben, Aufgaben und Kalender für genau die bisherigen drei Pilotkonten. APP-Backend `a520ca8f` ist unverändert als `a549465b` integriert; dieselben Projekt-/Quell-/Dateiidentitäten und aktuellen Rechte. Exakte Migration atomar angewandt, 183 Bestands-Datentabellen/382 Funktionen erhalten, volle Rücknahmeprobe und 15 Nachleseprüfungen bestanden; interne Lösch-/externe Wiederherstellungsbindungen frisch geprüft. Aktive Bereinigung an, endgültiger Abschluss aus. Die bestehende native Datei-/Projektantwort bleibt unverändert. Daraus folgt keine native Oberfläche, Geräteprüfung oder Installation. [Gemeinsamer Backendvertrag](workspace-planning-contract-20261210.md), [Webprüfung und Grenzen](test-reports/workspace-planning-2026-12-10.md). Fortgeschrittene Disposition und der parallel beauftragte weitere Moodboard-Ausbau bleiben getrennt. Websitebeleg: `/srv/cinegenius/handoffs/20261210-workspace-planning/production/receipt.safe.json`.

## Schulwebsite, Organisationsfilter und Folgen · 10. Dezember 2026 · gemeinsamer Webserver veröffentlicht

Runtime `e69b7c69` / Deployment `dpl_BAHExF1aM2BwicgFygxcFqw9WoaE`, 15:32:35 UTC: selbst bedienbare Schulwebsite-Verbindung mit ausdrücklicher Zustimmung, Seminarkarten, Zwei-Minuten-Abgleich ohne KI und optionalem WordPress-Änderungssignal; Organisationsfilter nach Kategorie/Land/Stadt mit Suche und Sortierung; getrennte optionale Folgennummer und Titel im gemeinsamen Projektvertrag. Bestehende Kundenverbindungen werden nicht automatisch aktiviert. Native Listen-/Kartenansicht und vorhandene Quellrechte erhalten; keine native Installation oder Geräteabnahme daraus ableiten.

Vollständiger geschützter Produktionsbau Exit 0/198,978 Sekunden, 3634 unveränderte Eingaben, 44 unveränderte Umgebungsmetadaten. Zwei nacheinander geprüfte Migrationen und aktuelle Restorebindung, 51 Datenbankbelege erneut gehasht. 26 lesende HTTP-Fälle und vier tatsächliche anonyme Chromium-Konfigurationen bestanden; erster regulärer Schul-Cronlauf 200, bewusste anonyme Prüfaufrufe getrennt 401. Echte Schul-/Projektanmeldung und WordPress-Installation separat. PostHog-Fehlerleserecht fehlt, täglicher Prüfagent aus. [Schulvertrag](test-reports/school-website-sync-2026-12-10.md), [Folgenvertrag](test-reports/project-episode-number-2026-12-10.md). Abschluss: `/srv/cinegenius/handoffs/20261210-school-website-sync/production/receipt.safe.json`.

## Projektarbeit und gemeinsame Quellen · 10. Dezember 2026 · Webserver veröffentlicht

Zuvor Runtime `0ee55ff5` / Deployment `dpl_78gR2o2gZgPc8sJsm3wZQgW8NZAj` um 15:04:08 UTC veröffentlicht und in e69b7c69 erhalten. Projektbeteiligte, optionale Teams, gemeinsame Moodboards und bestehende private/öffentliche Crew-/Inseratsquellen mit erneuter Quellrechteprüfung; genau drei bestehende Pilotkonten. Kontrollierte Datenbank-/Restorebindung und vollständiger gehosteter Bau Exit 0/193,352 Sekunden, 3595 unveränderte Eingaben und 44 unveränderte Umgebungsmetadaten. 26 HTTP-Fälle und vier anonyme Chromium-Konfigurationen; reale angemeldete/native Bedienung bleibt separat. Ursprünglicher gehosteter Speicherfehler erhalten, nur geprüfte Build-Speicheranpassung ohne Prüfungsumgehung. [Prüfbericht](test-reports/platform-unification-2026-12-10.md). Beleg: `/srv/cinegenius/handoffs/20261210-platform-unification/web-release/production/receipt.safe.json`.

## Browser Work: Projekte, Teams und Moodboards · 10. Dezember 2026 · veröffentlicht

Nach Markus’ direktem Bau-/Liveauftrag als Runtime `18258c7f` / Deployment `dpl_8ef3fC1fEn2FMiVPjTMxH2gCaNDe` am 10. Dezember um 09:32:47 UTC veröffentlicht. Work-Leiste unter globaler Navbar, private/gemeinsame Projektübersichten, tatsächliche Teamerstellung mit Einladung, additive Ordnerstrukturen, private Moodboards mit Bildern/Notizen/Links und Präsentation, reguläre Uploads/Originaldownloads und bestehende bestätigte Löschung. Unbestätigte Speicherung wiederholt ausdrücklich den ursprünglichen Stand; neuere Versionen bleiben geschützt. Native Originale, Rechte und genau die bestehenden drei Konten erhalten.

130 unterschiedliche Fachfälle, 54 finale Chromium-Fälle/17 Sprachen, 36 normale WebKit-Konfigurationen plus vier gezielte Wiederaufnahme-Fälle, 22 Designfälle und ESLint bestanden. Vollständiger finaler lokaler Next-/TypeScript-Bau Exit 0/157,691 Sekunden. Erste gehostete Typprüfung ohne Fortschritt kontrolliert beendet und CANCELED nachgelesen; erster CLI-Exit 1 separat erhalten. Derselbe Stand anschließend über den vorhandenen geschützten `deploy:production -- --fresh` erfolgreich vollständig gebaut, Exit 0/308,602 Sekunden, einschließlich Typprüfung 106 Sekunden. Keine parallelen Veröffentlichungen, keine Änderung an Prüfungen, Heap, Tarif oder Einstellungen; Ursache des ersten Stillstands nicht belegt. 3554 Eingaben und 44 Umgebungsmetadaten unverändert.

Geprüfte Datenbankergänzung tatsächlich atomar angewendet und nach dem Livegang nachgelesen; alte Rechte/Aufbewahrung und aktive Bereinigung erhalten, endgültiger Provider-/Backupabschluss aus. 26 lesende Live-HTTP-Fälle und vier anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bestanden, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurzes Runtimefenster bis 09:33:15 UTC ohne Fehler; kein dauerhafter Erfolgsbeweis. Angemeldete Safari-Livebedienung nicht abgenommen: Root APP versuchte den vorhandenen Mac-Zugang nach READY, erhielt für beide Safari-Fenstersuchen cgWindowNotFound(-10005); der alternative lokale Browserzugang ist dort nicht verfügbar. Keine bestehenden Tabs oder Kundendaten verändert. Frühere Bau-/Harnessfehler und widerlegte Duplikatannahme getrennt erhalten. PostHog ohne `error_tracking:read`, täglicher Agent aus; .de nur Provider-Metadatum. Keine Kundenmail, zusätzliche Rechte oder native Installation. [Vertrag und Prüfgrenzen](test-reports/browser-workspace-expansion-2026-12-10.md). Belege: `/srv/cinegenius/handoffs/20261210-workspace-expansion/production/receipt.safe.json`.

## Gezielter Smart-Zugang für Molo · 9. Dezember 2026 · veröffentlicht

Nach Markus’ direktem Auftrag als Runtime `e963d2a0` / Deployment `dpl_7piG3teJfVpFCcMc6MWB18rLRYcn` am 9. Dezember um 16:46:36 UTC veröffentlicht. Molos bestehendes Mexiko-Konto frisch über bestätigte Anmeldung, Profilname und zwölf aktive Länder-Prüfrechte eindeutig zugeordnet. Eine neue sensible Produktionseinstellung `SMART_BETA_USER_IDS` bindet genau dieses Konto; alle 42 bisherigen Einstellungen erhalten. Smart-Freigabe für Website, Discovery und Interpretation; bestehende Admin-/Genie-Betalisten, Qualität und Tageslimits unverändert.

138 Fachfälle, ESLint, 17 Kataloge und vollständiger lokaler Next-/TypeScript-Bau Exit 0/149,290 Sekunden bestanden. Regulärer geschützter Produktionsaufruf mit vollständigem gehostetem Bau Exit 0/130,492 Sekunden; 2748 unveränderte Eingaben und 43 unveränderte Umgebungsmetadaten nach der gezielten Ergänzung. 14 Live-HTTP-Fälle und vier anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 393/1280 Pixeln bestanden, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe im Browser. Frühere Proxy-/Übersetzungs-/Weiterleitungsannahmen und sofortige Überschriftenzählung ausschließlich im Prüfablauf berichtigt; Gegenbelege erhalten, kein zweiter Deploy.

Kurze Runtime-Nachlese bis 16:48:26 UTC ohne Fehler; kein dauerhafter Wirksamkeitsbeweis. Echte Molo-Anmeldung/Smart-Suche, WebKit und physische App-/Gerätebedienung separat. Keine Kontoübernahme, Datenmigration, Kundenmail, native Installation oder zusätzliche Verwaltungsrechte. PostHog-Nachlese weiterhin ohne `error_tracking:read`; keine neue Messung, täglicher Agent aus. .de nur Provider-Metadatum. [Vertrag und Prüfgrenzen](test-reports/molo-smart-access-2026-12-09.md). Beleg: `/srv/cinegenius/handoffs/20261209-molo-smart-access/production/receipt.safe.json`.

## Rigging und Firmenangebote · 9. Dezember 2026 · gemeinsamer Server veröffentlicht

Runtime `6eb79a9d` ergänzt Firmen-IDs `rigging-service` und `rigging-schulung`, die Schul-Fachrichtung `rigging` sowie 17 Sprachfassungen. Bestehendes `grip-verleih` bleibt erhalten und heißt eindeutig „Grip- & Rigging-Verleih“; alter exakter Dienstleistungsname bleibt Alias. Schulung unter neuer Pickergruppe `education`. Die Firmen-Angebotsabfrage wurde gezielt korrigiert; zehn echte veröffentlichte Angebote auf beiden .co-Einstiegen im Browser geprüft. Keine native Änderung/Installation oder behauptete Geräteabnahme. Dokumentierter gemeinsamer Vertrag, keine Nachricht an einen anderen Chat.

## Mehrere Standorte und Stückzahlen · 9. Dezember 2026 · Web/API veröffentlicht

Optionaler gemeinsamer Standortvertrag: `crew.location_settings` bzw. `companies.location_settings`, öffentliche `additional_locations` mit Stadtmittelpunkten. Hauptort plus feste Basen/Filialen oder Einsatzorte; Kartenwahl je festem Standort und ein Verzeichniseintrag je Profil. Weglassen durch ältere Profil-/Firmenclients erhält die gespeicherten Standorte. Keine automatische Länder-/Adminrechtevergabe. Native Ortsformulare und eigenständige Smart-Filialsuche sind damit nicht als umgesetzt behauptet.

Marktplatz: bestehende `metadata.marketplace.quantity` direkt im gemeinsamen Webformular; neues optionales `price_basis` (`per_item`/`whole_offer`) mit sichtbarer Preisbeschriftung. Keine automatische Bestands-/Buchungsverwaltung. Native Leser können den optionalen Preisbezug übernehmen; keine native Änderung oder Installation. 73 Chromium-Konfigurationen sind Browsernachweise, keine Geräteabnahme. Web/API seit Runtime `5620ea6e` veröffentlicht; Firmenmigration kontrolliert angewendet. Native Änderungen bleiben separat. Diese Datei ist die dokumentierte Übergabe, keine behauptete Nachricht an einen anderen Chat.

[Standortvertrag](multiple-profile-locations.md), [Stückzahlvertrag](marketplace-quantity.md), [Prüfungen](test-reports/multiple-profile-locations-2026-12-09.md).

## Datenschutzprofile · 8. Dezember 2026 · Website veröffentlicht

Runtime `10702ff4` / Deployment `dpl_3EWX9Bz2zxdXHY8xLymHz3LS1Qqc`: kein Ausweis-Upload, keine Aktivitätsanzeige und keine Profilbesuchserfassung; aktive Besuchshistorien gelöscht. Persönlicher Standort nur Stadt/Ort; Kartenpunkt bleibt Stadtmittelpunkt. Neuere Foto-Kommentar-Sicherheitsprüfung erhalten. Keine native Installation oder pauschale Altdatei-/Backuplöschung. [Prüfbelege und Grenzen](test-reports/profile-location-privacy-2026-12-08.md).

## Gemeinsame Bildkommentar-API · 8. Dezember 2026

Bildbezogene Rechteprüfung auf dem gemeinsamen Server ergänzt und mit 28 gezielten Fällen geprüft. gemeinsamer Server als Runtime `540f76fb` veröffentlicht und öffentlich nachgeprüft; angemeldete App-Bedienung nicht nachgewiesen; keine Änderung/Installation des nativen Pakets und keine Geräteabnahme. [Gemeinsamer Vertrag und Prüfgrenzen](test-reports/photo-comment-security-2026-12-08.md).

## Gemeinsame Kontolöschung · 7. Dezember 2026 · Server veröffentlicht

## Kontolöschung: aktive Bestätigung · 7. Dezember 2026 · veröffentlicht, Gesamtabschluss offen

Runtime `4fe83246` / Deployment `dpl_t4wgMzF7wtt5XP48oZ61GLgLErLa` veröffentlicht und auf beiden .co-Einstiegen geprüft. Der reguläre Worker hat um 19:20:48 Uhr MEZ die aktive Bestätigung verbucht; Resend meldet genau eine passende Nachricht als zugestellt, Empfänger/Vorgang/neuer Text nachgelesen. Aktiver Bestand leer, Konto entfernt; 23 Serviceangebote, 13 Organisationen, 44 übertragene und 57 fremde Beiträge sowie 149 Nachfolgemedien erhalten. Admin zeigt aktive Löschung, Versand und endgültigen Abschluss getrennt. Endgültiger Provider-/Backupabschluss bleibt offen: keine erfundenen Fristen, Abschlussregel deaktiviert. Nach Markus’ anschließendem direktem „ja“ wurden die drei vorbereiteten Anbieteranfragen am 7. Dezember um 19:30 Uhr MEZ über die bestehende CineGenius-Absenderadresse an Clerk, Resend und Supabase versendet und jeweils als zugestellt nachgelesen. Antworten an hello@cinegenius.co; fachliche Anbieterantworten und endgültiger Abschluss weiter offen. Exakte Inhalte und Versandbelege privat unter `provider-send/` im genannten Belegordner erhalten.

54 Fachfälle, 17 Kataloge, 18 Chromium-Komponentenkonfigurationen und zwölf Live-HTTP-Fälle bestanden. Vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden; 3665 Eingaben und 42 Umgebungsmetadaten beim Release unverändert. Ein Dispatcher geändert, alle 296 aktuellen Funktionskörper abgeglichen; ACL/Flags/Abschlussregel erhalten und Restorepins frisch gebunden. WebKit scheitert vor Seitenstart an lokaler Laufzeitabhängigkeit; keine WebKit-/echte Admin-/Geräteabnahme behauptet. PostHog-Nachlese wegen fehlendem `action:read` blockiert, keine neue Messung oder Erfolgsannahme. [Vertrag und Prüfgrenzen](test-reports/account-active-notice-2026-12-07.md). Beleg: `/srv/cinegenius/handoffs/20261207-account-erasure-closure/receipt.safe.json`.

Keine native Quell-/Geräteänderung; betrifft den gemeinsamen Löschdienst und die Web-Adminanzeige.

Gemeinsamer Serververtrag mit Runtime `55b12326` / Deployment `dpl_GHXAY85qcAodaTjYUBJsjSiR9qnq` und geprüftem SQL-Nachfolger `47df127a` aktiv. Shots-/Teamdateiphasen und persönliche Nachrichten-/Dateibereinigung bleiben gebunden; unangenommene aktuelle Teameinladungen werden unter gültiger Lösch-Lease entfernt, fremde Inhalte geschützt. Das beauftragte bestehende Konto ist am7.Dezember17:50:55UTC aktiv entfernt und die Identitätslöschung separat bestätigt. Vereinbarte Service-/Organisationsinhalte bleiben erhalten. Endgültiger Provider-/Backupabschluss bleibt offen; keine vollständig aus allen Sicherungen gelöschte Identität behaupten. Keine neue native Quelle, Installation oder physische App-Bedienprüfung; Web-/SQL-Prüfungen ersetzen diese nicht. [Serverbelege und genaue Grenzen](test-reports/account-erasure-repair-2026-12-07.md).

## Native 1.0(32) · 6. Dezember 2026 · installiert und gestartet, Bedienprüfung offen

Nach der frischen direkten Freigabe regulär über Version 31 installiert: Abschluss am 6. Dezember um 14:36:36 Uhr MEZ, normaler Apple-Start um 14:36:48 Uhr MEZ bestätigt. Alle 281 Dateien in sieben persistenten Ordnern einschließlich 18 Grundrissarchiven wurden vor dem Erststart bytegleich verglichen; null Abweichungen, keine Deinstallation oder Rücksetzung. Die App enthält Photometrieprofile; Heute und persönliche Dispoanalyse sind aus den nativen Einstiegen entfernt, bestehende Dokumente und Dateiformate erhalten.

68 unveränderte Mac-Abschlussoriginale einschließlich unabhängiger Nachlese auf dem Server gehasht und mit den 1723 Quelleneinträgen, neun aktuellen UI-Dateien, frischer Signaturprüfung und tatsächlichem Servercompanion `b7bc8653` verbunden. Beide finalen Installationshelfer unterscheiden sich ausschließlich durch elf gebundene Werte und drei Schalter von ihren geprüften Vorfassungen; keine Funktionsänderung. Humanzeit und tatsächliche Prüfzeiten erhalten. Private Gerätedaten bleiben auf dem Mac; keine weitere Geräteaktion oder Apple-Kryptografie hier. Sichtbare Bedienung, echte Anmeldung, Zweikontenübertragung und VoiceOver bleiben offen. Nur Abschlussdokumentation, kein weiterer Release. [Installation, Originale und genaue Grenzen](app-native32-server-release-20261206.md#tatsächliche-installation-und-abschlussnachlese).

## Native32-Serveranschluss · 6. Dezember 2026 · veröffentlicht, iPhone-Installation separat

Nach der direkt nachgelesenen Freigabe im Mac-APP-Verlauf veröffentlicht: Runtime `b7bc8653` / Deployment `dpl_GijPiMNFQaQDBABTAaN9FfGBtLTD`; beide .co-Adressen am 6. Dezember um 14:33:14 Uhr MEZ geprüft. Gemeinsame Grundriss-/Shotmaker-Dateien erhalten jetzt die exakt gebundenen Photometrieprofile; neun Quellen und genau 16/23 Fähigkeiten. Alle veröffentlichten Crew-Produktdateien und die neue PostHog-Regel erhalten. Normaler geschützter Next-/TypeScript-Produktionsbau mit Exit 0/130,704 Sekunden und 2955 unveränderten Eingaben bestanden.

19 neue lesende Live-HTTP-Fälle, tatsächliche Quellenausführung, sieben unveränderte aktive Schalter, 42 unveränderte Umgebungsmetadaten und lesende Datenbankprüfung bestanden. Die vorherigen 545 Fachfälle, 105 separaten synthetischen Vertragsfälle und der vollständige lokale Bau bleiben gebunden. Frischer tatsächlicher Companion, unabhängige Releasepins und fünf Originalbelege an den Mac übergeben. Keine Migration, Rechte-/Friständerung oder Geräteaktion auf dem Server; installiert bleibt bis zum tatsächlichen Mac-Abschlussbeleg Version 31. Echte Anmeldung, Zweikontenübertragung, neue visuelle Browser-/iPhone-Bedienung und VoiceOver bleiben separat. .de ist nur Provider-READY-Metadatum. PostHog erneut gelesen: letzte erfasste Einrichtungsereignisse liegen vor diesem Release; native Work-Abläufe sind nicht erfasst. [Release, Übergabe und Prüfgrenzen](app-native32-server-release-20261206.md).

## Native32 auf aktuellem Crew-Stand · 6. Dezember 2026 · isolierte Vorbereitung

656 geprüfte Dateien bytegleich übernommen, alle23 veröffentlichten Crew-Produkt-/Sprachdateien erhalten. Eigenständiger Expected-Vertrag aus tatsächlichem31Original mit neun Quellenpins, exakt16/23Tags, gleichen8Baseline-/5Evidence-/900s-Grenzen;105 synthetische Vertragsfälle bestanden. 545 kombinierte Fachfälle,22 Designfälle und17 Kataloge bestanden; vollständiger Next-/TypeScript-Wiederholungsbau mit Exit0/106,449Sekunden und2955 unveränderten Eingaben bestanden. Vorheriger143-Abbruch separat erhalten; neue native UI ohne Dispoanalyse/Heute und SDK4 bleiben beim Mac Kein Main, Livegang, SQL/Flags, Signieren oder Geräteauftrag; installiert31 erhalten. [Port, Vertragsbelege und Grenzen](app-native32-integration-20261206.md).

## Native 1.0(31) · 6. Dezember 2026 · installiert und gestartet, Bedienprüfung offen

Nach frischer direkter Humanfreigabe regulär über Version 30 installiert; Abschluss am 06.12.2026 um 11:12:11 MEZ, normaler Apple-Start um 11:12:23 MEZ bestätigt. Frische 279 Dateien, sieben Ordner und 16 Grundrissarchive vor Erststart verglichen, null Abweichungen; keine Deinstallation oder Rücksetzung. Alle 26 Abschlussoriginale und zwei unabhängige Mac-Nachlesebelege hier gehasht und mit unverändertem 541-Quellenarchiv, frischer Signaturprüfung, Humanzeit und tatsächlichem Servercompanion 92b03218 verbunden. Beide Installationshelfer unterscheiden sich ausschließlich durch je 15 gebundene Werte und drei Bools von den auf dem Mac geprüften Vorlagen; Kontrollfluss und Rückrekonstruktion nachgelesen. Private Gerätedaten bleiben auf dem Mac; keine Apple-Kryptografie oder zusätzliche Geräteaktion von hier. Echte Bedienung, Anmeldung, Zweikonten und VoiceOver bleiben offen. Nur Abschlussdokumentation, keine weitere Runtime-, SQL- oder Flagänderung. [Installationsbelege und Grenzen](app-native31-server-release-20261206.md#tatsächliche-installation-und-unabhängige-abschlussnachlese).

## Native31-Serveranschluss · 6. Dezember 2026 · veröffentlicht, Installation separat

Nach direktem „ja leg los“ im Mac-APP-Verlauf veröffentlicht: Runtime `92b03218` / Deployment `dpl_ESa4y8tmjpRo5k3NbuN1MtuK8DLB`, beide .co-Adressen am 06.12.2026 um 11:09:45 MEZ frisch geprüft. Gemeinsame Grundriss-/Shotmaker-Dateien erhalten an Skizzenwände gebundene Fenster und Türen auch ohne vorherigen Maßstab; exakt 15/22 Fähigkeiten. Alle 38 Web-Kategorien-Dateien beim Release erhalten. 177 vorbereitete Fachfälle und vollständiger lokaler Bau bleiben gebunden; normaler gehosteter Next-/TypeScript-Bau mit Exit0/122,431s, 22 Designprüfungen, 17 Kataloge und 2702 unveränderte Eingaben bestanden. 19 neue Live-HTTP-Fälle, 42 unveränderte Umgebungsmetadaten, sieben vorhandene aktive Schalter und unveränderte lesende DB-Prüfwerte belegt. Keine Migration, Rechte-/Flag-/Retentionänderung oder Geräteaktion. Frischer Native31-Companion, getrennte tatsächliche Releasepins und fünf Originalbelege an Mac übergeben. Echte Anmeldung/Zweikonten/visuelle Browser-/iPhone-Bedienung separat; .de nur Provider-READY-Metadatum. [Releasebelege und Grenzen](app-native31-server-release-20261206.md).

## Native31 · 5. Dezember 2026 · finale Nachlese abgeschlossen, noch nicht installiert

431 Paketdateien plus drei nachgelieferte Originalbelege unabhängig gebunden; 541 vollständige Quellen und 18 exakte Rekonstruktionen geprüft. SDK5 und tatsächliches signiertes Mac-Archiv samt separatem Verifizierer belegt. Core-/Wirequellen unverändert, ausschließlich Canvas-Nachfolger gegenüber vorheriger Wire-Nachlese. 3361 tatsächliche Catalyst-Prüfzeilen enthalten 3191 Unterfälle; ergänzende iOS-Simulatorbelege 84/9 separat. Keine neue Matrix, Apple-Kryptografie auf Linux, Veröffentlichung oder Geräteaktion; installiert bleibt laut Mac Version30. [Nachweise und genaue Grenzen](app-native31-final-readback-20261205.md).

## Native31 auf aktuellem Webstand · 5. Dezember 2026 · Integration vorbereitet

Gezielter Port von `de544f09` auf `e13daf1f` (veröffentlichte Runtime `02408efb`): 101 übernommene Dateien bytegleich, alle 38 Dateien des Kategorienpakets vollständig erhalten. 177 gezielte Fälle, 22 Designfälle, 17 Sprachkataloge und vollständiger Next-/TypeScript-Bau bestanden (262,994 Sekunden, 2702 unveränderte Eingaben). Kandidat 15/22 Fähigkeiten; live weiterhin 14/21. Keine Main-/Remote-Änderung, Veröffentlichung, SQL, Flags, Retention oder Geräteaktion; kein neuer Companion/Erwartungsvertrag. Finaler nativer Archiv-/Signatur-/UI-Abschluss bleibt separat. [Integration und Prüfgrenzen](app-native31-integration-20261205.md).

## Native30-Serveranschluss · 5. Dezember 2026 · veröffentlicht, native Installation separat

Runtime `c5511ab5` / Deployment `dpl_FoA1b5r4GaKoNcLNKTvED2Rp1yBR` nach direktem Nutzerauftrag im Mac-APP-Verlauf veröffentlicht und auf beiden .co-Adressen am 05.12.2026, 16:02:12 Uhr MEZ geprüft. Der Server erhält jetzt Kameramodelle, Lichtumgebung und vollständige Shotmaker-Lichtaufbauten; private Discovery nennt exakt 14/21 Tags. Alle Produktquellen gegenüber dem vollständigen lokalen Bau unverändert; zwei ausschließlich Buildguard-/Testdateien ergänzt und 20 Guardfälle bestanden; 2616 Eingaben beim Folgebau gebunden; 368 gezielte Fälle erneut bestanden, 22 Designfälle/17 Kataloge und tatsächlicher gehosteter Next-/TypeScript-Bau bestanden. 19 lesende Live-HTTP-Fälle einschließlich geschützter Discovery-401, Paging 24→48 und ausgelieferter Leisten-/Profil-/CSS-Merkmale bestanden. Keine neue visuelle Browser-, angemeldete Zweikonten- oder physische Geräteabnahme. Alle 42 Umgebungsmetadaten und Datenbankprüfwerte erhalten; keine Migration, Flag-/Provider-/Retentionänderung. Frischer Native30-Companion und separate Releasepins an Mac übergeben; kein Geräteauftrag von hier ausgeführt. .de bleibt nur Provider-READY-Metadatum. [Releasebelege und Grenzen](app-native30-server-release-20261205.md).

## Native30 · 5. Dezember 2026 · Vorbereitung nachgelesen, nicht installiert

861 Originaldateien, 538 Quellen und 152 vollständige/abschnittsweise Funktionsbindungen unabhängig geprüft. Tatsächlicher Mac-SDK3/Archiv-/separater Signaturbeleg vorhanden; keine Applekryptografie auf Linux oder echte Geräte-/Zweikontenabnahme. Server c81310a2 bleibt unveröffentlicht. Der additive Companionentwurf bindet später tatsächliche Runtime/Deployment/7 Quellen/14+21 Tags, ist jetzt kein Livebeleg. Keine Produkt-/API-/SQL-/Flagänderung. [Nachlese](app-native30-preparation-review-20261205.md), [Companionvertrag](app-native30-server-companion-20261205.md).

## Kameramodelle in Teamdateien · 5. Dezember 2026 · geprüft, unveröffentlicht

Die Serverprüfung erhält gewählte Kameramodelle gemeinsam mit Grundriss- und Lichtdaten. Vier geschlossene Body-Felder, elf Typen und 26 exakte Katalogeinträge sowie eigene Modelle; alle Basen/Setup-Kameras/Shotangaben/Profilvorgaben werden geprüft, Optik/Sensor/Bildwinkel bleiben unverändert. 184 native Paketdateien und 60 Quellbindungen geprüft; alle 80 portablen Body-Ergebnisse stimmen überein. 368 gezielte Fälle, ESLint und 22 Designfälle bestanden. Discovery nennt erst jetzt 14/21 Tags einschließlich Kamerabody; vollständiger Next-/TypeScript-Folgebau mit 2616 unveränderten Eingaben und 17 Sprachkatalogen bestanden. Keine native Änderung, SQL, Flags, Veröffentlichung oder Installation. [Vertrag und Grenzen](app-camera-body-validation-20261205.md).

## Grundriss-Lichtdaten · 5. Dezember 2026 · isolierte Vorbereitung

Die neue Serverprüfung nimmt konfigurierte Öffnungen, Hindernisse und praktische Leuchten sowie vollständige normale Shotmaker-Lichtaufbauten an. Alle Grundrissbasen und die tatsächlichen Arbeitsdatei-Quellbytes werden geprüft; unbekannte Felder, falsche Fähigkeiten, unzulässige Rollen/IDs und Werte werden abgewiesen. 194 gezielte synthetische Parser-/HTTP-/SQL-/Workingfälle einschließlich 44 tatsächlicher nativer Vergleichsfälle bestanden. Zwei unabhängig reproduzierte Paritätsfehler (Unicode-Graphemlänge und innere Feature-Reihenfolge) sind korrigiert; vollständiger Next-/TypeScript-Folgebau mit 2461 unveränderten Eingaben bestanden. Die 48 neu erzeugten nativen Repräsentationen sind inzwischen separat gebunden; 38 zusätzliche Original-/Workingfälle bestanden. Vorläufig 13 Grundriss-/20 Shotmaker-Tags, keine Kamerabody-Unterstützung. Keine Veröffentlichung, Migration, Flagänderung oder Geräteaktion. [Vertrag und genaue Grenzen](app-floor-light-environment-20261205.md).

## Optionale Teamdatei-Fähigkeiten · 5. Dezember 2026 · nur vorbereitet

Auf separater APP-Branch ist eine lesende, an aktuelles Konto/Team gebundene Dateifähigkeitsabfrage vorbereitet. Sie nennt ausschließlich die bereits verstandenen 12 Grundriss- und 16 Shotmaker-Tags; die geplante Licht-/Umgebungserweiterung ist noch nicht enthalten. Alte Dateiverträge und Wiederaufnahmewege bleiben erhalten. 89 gezielte Fälle, 22 Designprüfungen, 17 Sprachkataloge, ESLint und vollständiger Next-/TypeScript-Bau mit 2369 unveränderten Eingaben bestanden. Kein Livegang, Schema-/Flagwechsel oder nativer Build; echte Anmeldung und Gerätebedienung separat. [Vertrag und Prüfgrenzen](app-document-features-20261205.md).

## Apps im Profil · 5. Dezember 2026 · veröffentlicht

Nach Markus’ „stell live“ veröffentlicht: Runtime `84693406` / Deployment `dpl_Hw4RCaz1CvehkD4UZAarkkT47VzQ`, www/apex von cinegenius.co öffentlich geprüft am 05.12.2026, 10:02 Uhr MEZ. Freigegebene Apps erscheinen im bewusst gewählten Personen- oder Firmenprofil; alternativ nur Appkatalog. Ein Konto genügt, kein Crew-Pflichtprofil. Bestehende Einträge werden nicht automatisch zugeordnet. Kompakte sechs Karten mit Gesamtzahl; vorhandene persönliche Sichtbarkeit, aktuelle Firmenrechte und ursprüngliche Medienzuordnung erhalten.

Vor Veröffentlichung wurden zwei unabhängige APP-Befunde korrigiert: Zurück führt aus Appdetails zum ursprünglichen Profil samt Scrollposition; gespeicherte Entwürfe erhalten Firma/Person/Katalog und neu ergänzte Plattformen. Alle anderen Formular- und Rückwegvorgaben bleiben unverändert.55gezielte abschließende Fälle,17Sprachkataloge,22Designfälle,20echte Hook-Entwurfsabläufe und zwei abschließende vollständige Komponenten-Browserkonfigurationen bestanden; ältere58Fachfälle und weitere Browserläufe separat dokumentiert, Zahlen überlappen. Vollständiger lokaler/gehosteter Next-/TypeScript-Bau mit2368unveränderten Eingaben bestanden.

Migration `20261205082509_app_catalog_profile_links.sql` nach vollständiger Rücknahmeprobe atomar angewandt.118bestehende Tabellen samt Inhalt/Rechten erhalten; fünf vollständige Funktionskörper/Rechte unabhängig nachgelesen,28PostgREST-Prüfungen und unveränderte Security-Advisors. Aktiver Konto-/Teamlöschbetrieb erhalten, endgültiger Abschluss weiterhin deaktiviert; Restoreoperator unter derselben Identität/Schlüsseln mit neuen geprüften Inventarwerten gebunden, nicht ausgeführt. Keine neuen Mitarbeiterrechte, Beispieldaten, Kundenmails oder native Installation; Native26 erhalten.

30Live-HTTP- und18anonyme Chromium-/WebKit-Abläufe bei320/393/1280px bestanden,42Umgebungsmetadaten unverändert. Echte angemeldete Einreichung/Freigabe und physische Gerätebedienung bleiben separat. Keine Domainänderung; .de-READY-Aliase bleiben kein öffentlicher Erreichbarkeitsnachweis. Beleg: `/srv/cinegenius/handoffs/20261205-apps-profile/production/receipt.safe.json`. [Vertrag und genaue Prüfgrenzen](test-reports/apps-profile-links-2026-12-05.md).

## Apps & Tools · 5. Dezember 2026 · veröffentlicht

Nach Markus’ „bau es und stell es live“ veröffentlicht: Runtime `6c8fcc03` / Deployment `dpl_4y8vkqt4hZSDem5kZG5nDAK56uKf`, auf www/apex von cinegenius.co öffentlich geprüft am 05.12.2026, 00:57 Uhr MEZ. Kostenloser Appkatalog `/apps`, Einreichen unter `/apps/manage` und Länder-/Hauptadminprüfung unter `/services/apps`. Startseite nach Jobs mit kompakter mobiler Darstellung, Mehr → Apps & Tools auch im nativen Erscheinungsbild; zwölf Kategorien, sechs Plattformen und Länder-/Sprachfilter. Neue Einträge erst nach Freigabe; keine Beispieldaten, Gebühren oder automatischen Mitarbeiterrechte. Klickstatistik nur mit Zustimmung, keine behaupteten Downloads/Käufe.

Eine gezielte Migration nach vollständiger Rollbackprobe angewandt: alle 115 bestehenden Tabellen und bisherigen Rechte innerhalb der Transaktion erhalten. Neun Funktionskörper/Rechte, Fingerprintdefinition und drei private Tabellen unabhängig nachgelesen; 16 PostgREST-Fälle und unveränderte Security-Advisors bestätigt. Laufender Konto-/Teamlöschbetrieb erhalten, endgültiger Kontoabschluss weiter deaktiviert; Restoreoperator mit bestehender Identität/Schlüsseln gebunden, nicht ausgeführt. Keine Kundenmail oder native Installation.

117 Fachfälle, 105 angrenzende Navigations-/Profilfälle, zwölf überlappende API-Nachprüfungen, 38 lokale Komponenten-Konfigurationen/17 Sprachen, 22 Designfälle und vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden. Unabhängige APP-Nachlese bestätigt Sitzungswechsel und tatsächlichen nativen Menüeintrag. 25 Live-HTTP- und 24 anonyme Chromium-/WebKit-Abläufe bei 320/393/1280px bestanden; alle 2359 Baueingaben und 42 Umgebungsmetadaten unverändert. Echte angemeldete Erfassung/Uploads/Länderentscheidungen und physische Gerätebedienung bleiben separat; Native26 unverändert.

Alle vier Plattform-Aliase zeigen READY auf denselben Stand. **Dies ist kein Erreichbarkeitsnachweis für .de:** beide öffentlichen .de-Adressen zeigen auf `89.31.143.90` bei United Domains und scheitern aktuell am TLS-Verbindungsaufbau; Vercel meldet die DNS-Konfiguration als fehlerhaft. Keine Domain-/DNSänderung vorgenommen. Beleg: `/srv/cinegenius/handoffs/20261205-apps-tools/production/receipt.safe.json`. [Vertrag und genaue Prüfgrenzen](test-reports/apps-tools-2026-12-05.md).

## Serviceangebote · gemeinsamer Webvertrag · 4. Dezember 2026 · veröffentlicht

Runtime `a3d5b9de` / Deployment `dpl_Gf717W3Axjsp7RK2rRaKpYrSPriH` ist auf allen vier .co/.de-Adressen READY. Die neue Webfläche `/services/offers` nutzt persönliche Konten und bestehende Länderrechte; genau 23 Angebote des Supportteams sind übernommen. Öffentliche Serviceanbieter/Anfragen und geschützte Medien werden gemeinsam gelesen; private Akten bleiben getrennt. Unabhängige Schema-/Medien-/Accountprüfung und neue gebundene Restorepins abgeschlossen. Laufender Account-/Teambetrieb erhalten, endgültiger Löschabschluss bleibt deaktiviert. Native26 sowie native Quellen/Installation unverändert; keine echte Geräteabnahme. [Bedienung, Veröffentlichung und Prüfgrenzen](test-reports/service-offer-workspace-2026-12-04.md).

## Länderadministration · 4. Dezember 2026 · Korrektur veröffentlicht

Nach Markus’ direktem „ja“ zum geprüften Korrekturpaket veröffentlicht: Runtime `62b060f5` / Deployment `dpl_4hZCB6ZkL8z8sgKccvvbDfthPj2r`, READY auf allen vier .co/.de-Adressen, geprüft am 04.12.2026, 11:52 Uhr MEZ. Namen, tatsächliche Statusanzeigen und offene Aufgaben sind korrigiert; 241 Supportgespräche gehören zu 109 Mitgliedern, davon erfordern bei der Liveprüfung zwei eine Antwort. Ausgehende Nachrichten sind keine offenen Adminprüfungen. Filter und Seite bleiben beim Zurückgehen erhalten; Fehler bieten Wiederholen, explizites Aktualisieren erneuert Details. Meldungskontext und Newsquellen sind ergänzt.

Nur `20261204102257_country_admin_queue_correction.sql` ist nach vollständiger Rollbackprobe atomar angewandt. Alle 114 bestehenden Tabellen blieben innerhalb der Transaktion inhaltlich und bei ihren Rechten unverändert. Vier neue interne Lesefunktionen und ein gezielt ersetzter Funktionskörper wurden unabhängig nachgelesen; 24 PostgREST-Prüfungen und Security-Advisors ohne neue Befunde bestanden. Keine Datenkorrektur, Rechtevergabe, Länderzuweisung, Kundenmail oder native Installation. Laufende Änderungen durch andere Vorgänge nach Transaktionsende werden im Beleg getrennt geführt.

180 Fachfälle, 44 lokale Chromium-/WebKit-Konfigurationen, 17 Sprachkataloge, 22 Designfälle und vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden. 30 anonyme Live-HTTP- und 20 Live-Browserfälle bestanden. Alle 2237 Baueingaben und 42 Umgebungsmetadaten unverändert. Der aktuelle Team-/Kontolöschbetrieb und Native26 bleiben erhalten. Echte angemeldete Mitarbeiterentscheidungen sowie physische Gerätebedienung sind separat. Beleg: `/srv/cinegenius/handoffs/20261204-admin-overview-correction/production/receipt.safe.json`. [Vertrag und Prüfgrenzen](test-reports/country-admin-correction-2026-12-04.md).

## Gemeinsame App-Leisten · 3. Dezember 2026 · Webanschluss veröffentlicht

## Native 1.0(26) · 4. Dezember 2026 · installiert und gestartet, Bedienprüfung offen

Nach der frischen direkten Bereit-Bestätigung wurde der unveränderte signierte Appstand 1.0(26) regulär über Version25 installiert: Abschluss am4.Dezember2026 um09:28:20MEZ, normaler Apple-Start um09:28:29–30MEZ bestätigt. Alle sieben persistenten Ordner wurden unmittelbar zuvor frisch gesichert; alle292Dateien einschließlich15Grundrissarchiven waren vor dem ersten Start bytegleich,0Abweichungen. Keine Deinstallation oder Rücksetzung. Installierte Version und derselbe bekannte angeschlossene Telefonbestand wurden frisch geprüft; rohe Gerätedaten und Sicherungen bleiben privat auf dem Mac.

Enthalten sind die neuen gemeinsamen Arbeitsdateien für acht Werkzeugfamilien und der bereits aktivierte Teamserver. Die frische Serverprüfung08:26:29UTC bestätigt weiterhin Runtime95d9c89e / dpl_DfmhXKjd6jCpaoqgRYEK2fWuxWnv auf allen vier.co/.de-Adressen sowie die erforderlichen Team-/Arbeitsdatei-/Löschfähigkeiten. Es gab keinen neuen Serverrelease, keine neue Migration und keine produktiven Testlöschungen bei dieser Installation.

Apple bestätigt Installation und normalen Start, nicht die sichtbare Bedienung. Echte Anmeldung, Speichern/Öffnen mit zwei Teamkonten, Foto-/Videopicker, vollständige Work-Oberfläche, Geschwindigkeit und manuellesVoiceOver sind dadurch nicht abgenommen. Der Nutzer kann nun auf26 testen. Die ursprünglichen Vorbereitungs-/Installations-/Startbelege bleiben unverändert; der vom Server übernommene frühere Testumfangstext beschreibt ausdrücklich die damalige Vorbereitung und wird durch den tatsächlichen Installationsstatus im Abschluss ergänzt.

[Vertrag, Installations- und Startbelege](app-team-collaboration-20261204.md).

## Teamordner und gemeinsame Arbeitsdateien · 4. Dezember 2026 · Server aktiviert, Native26 bereit

Am 4. Dezember um 03:26 MEZ ist der gezielte Teamverbund tatsächlich aktiviert: Runtime95d9c89e8059da61ae2622c59dad7e15954b6730 / dpl_DfmhXKjd6jCpaoqgRYEK2fWuxWnv, alle vier.co/.de-Aliase READY. Zwölf exakt geprüfte Migrationen angewandt; sechs bisherige Teamtabellen inhaltlich unverändert, drei bestehende Teams mit acht stabilen Werkzeugordnern. Vollständige bearbeitbare Originale/Assets, getrennte Ersteller-/Bearbeiteranzeige, genaue Versionskonflikte und Mitglied-eigene/Admin-alle-Löschrechte sind aktiviert. Die Teamlöschung wurde erst nach1805 tatsächlich verstrichenen Sekunden für alte unprotokollierte Chat-Schreiber freigeschaltet; keine Produktionslöschung oder künstliche Abschlussquittung zum Testen.

Appstand26 signiert und separat geprüft; noch nicht installiert, Gerät weiterhin25. 772 gezielte Fälle, vollständige lokale/gehostete Next-/TypeScript-Bauten,34 Komponenten-Konfigurationen/17Sprachen,22 aktuelle Live-HTTP- und19 Zugriffssperrenprüfungen sowie vier aktuelle Chromium/WebKit-Konfigurationen belegt. Vollständiger App-Bau 1.0(26) und separate Signatur-/Profilprüfung mit507Eingaben bestanden; installiert bleibt1.0(25), frische Home-/Gespeichert-Antwort für26 noch offen. Kein echter Zwei-Konten-/iPhone-/VoiceOver- oder gehosteter Backup-Restore-Nachweis. Gesamt-Lint behält38 exakt alte Fehler, keine neuen. Fertige PDF-/Exportwege unterscheiden sich je vorhandenem Werkzeug; keine universelle identische Ein-Knopf-Oberfläche oder gleichzeitige Live-Textbearbeitung behaupten.

Die dedizierte private Sperrbelegablage ist unabhängig von der Datenbank; tatsächlicher SDK-/Provider-Abgleich und Restore-Eingangssperre geprüft. Aktive Kontobereinigung ist freigegeben, endgültiger Kontoabschluss bei unbekannten Provider-/Sicherungsfristen bleibt gesperrt. Alle42 Einstellungen nach der ausdrücklich belegten Korrektur erhalten: Nur bei zwei bestehenden öffentlichen Supabasewerten wurde genau ein Zeilenumbruch entfernt; keine Schlüsselrotation, übrige40 unverändert. Der erste erfolgreiche Release blieb als Beleg erhalten; zweiter regulärer Release war diese reine Konfigurationskorrektur, kein Quellcode- oder Wiederholungsfehler. Alle2.556 lokalen Baueingaben bis zum Abschluss unverändert.

[Vertrag, Aktivierung und Grenzen](app-team-collaboration-20261204.md).

Nach der direkten Freigabe im Mac-Root veröffentlicht: Runtime `4da01700` / Deployment `dpl_FfzWrErpH82PzCHKxnTiZEFbmpER`, beide .co-Adressen READY und am 3. Dezember 2026 um 18:28 Europe/Berlin frisch geprüft. Genau zwei Produktdateien und zwei Tests ergänzen den ausdrücklich aktivierten Shared-Shell-Vertrag; Country-/Service-/Paging-/Profilquellen bleiben erhalten. Normaler geschützter Produktionsbau bestanden, 1837 Baueingaben unverändert, alle 28 bisherigen Umgebungsmetadaten erhalten. 22 anonyme HTTP-Fälle und vier echte Live-Browserkonfigurationen in Chromium/WebKit bei 320/393px bestanden: ausgeliefertes Dock/JS, fünf Touchwünsche mit simuliertem Nativehandler, Markerentfernung, vorhandener Profilvertrag ohne Gastidentität, dunkles Appdesign, Nachladen 24→48, Work-Rückkehr und echte Browser-Zurück-Navigation. Kein angemeldeter Cloud-/iPhone-/VoiceOver-Nachweis; die anonyme Aufnahme enthält den Analysehinweis, keine visuelle Gesamtabnahme. Keine Migration, neue Sprachschlüssel, Laufzeit-Flagänderung oder Team-/Account-Aktivierung. Native23 ist separat signiert vorbereitet; die tatsächliche Installation bleibt beim Mac und ist hier noch nicht belegt. Die ursprüngliche Live-Freigabe wurde im direkten Humanverlauf gelesen; keine zusätzliche Rückfrage. [Veröffentlichung und Grenzen](app-shared-shell-integration-20261203.md).

## Native gemeinsame Leisten · 3. Dezember 2026 · R3-Nachlese abgeschlossen

Zwei enge Swift-Deltas und alle 47 Paketdateien unabhängig geprüft; 490 von 492 Eingaben unverändert. Tatsächlicher Bodyabstand und modale Accessibility-Kindbäume korrigiert; 104 gebundene Mac-UIKit-Assertions ersetzen den 98er-Lauf. Keine konkreten blockierenden Quellbefunde. Der finale signierte23-Archivbau ist inzwischen bestanden und mit33Originalnutzdateien/492Eingaben unabhängig gebunden; nurzweiVersionsdeltas gegenüberR3. Echte iPhone-/VoiceOver-Abnahme bleibt offen, installiert zuletzt22. Web `610472e6` bleibt unveröffentlicht; keine Produktquellenänderung, Signierung, Installation oder Aktivierung von hier. [Nachweise und Grenzen](app-shared-shell-integration-20261203.md).

## Gemeinsame App-Leisten auf aktuellem main · 3. Dezember2026 · unveröffentlichte Vorbereitung

Minimaler Port des geprüftenWebhooks `6b9a9c69` auf `46d03e3d` nach Länderadministration: zweiProduktdateien/zweiTests, keineNative-/Schema-/Flagänderung.67gezielteFälle,96Browserassertions,22Design undESLint bestanden; unabhängige Nachlese ohne konkreten Blocker und vollständiger Next-/TypeScript-Bau bestanden (250,078 s, 1837 unveränderte Baueingaben). AktuelleCountry-/Servicefunktionen erhalten, keineTeam-/Accountaktivierung, Veröffentlichung oderInstallation. [Umfang undPrüfgrenzen](app-shared-shell-integration-20261203.md).

## App-Projektseiten und Profilvertrag · 3. Dezember 2026 · veröffentlicht

Runtime `77864685` / Deployment `dpl_Ab2V2XSu2AaipsjRQ5gUBj21WkL1`, beide.co-Aliase READY. Paging-Migration atomar angewandt und nachgeprüft;109 Projekte159 Mitwirkungen313 Profile93 Einstellungen sowie bisherige Rechte unverändert.26 bisherige Einstellungen erhalten, zwei Pagingparameter ergänzt.22 anonyme HTTPfälle, vier Livebrowserkonfigurationen plus vier sichtbare-Back-Nachprüfungen bestanden;2114 Produkteingaben unverändert. Native22 separat signiert vorbereitet, keine Installation von hier und keine echte Konto-/iPhoneabnahme. Team-/Accountfunktionen bleiben unaktiviert. [Veröffentlichung und Grenzen](app-server-activation-20261203.md).

## App-Serverfreischaltung · 3. Dezember 2026 · beauftragt, erster Teil geprüft

Direktes „ok mach“ im Mac-APP-Thread umfasst das Testupdate und seine Servervoraussetzungen. Paging, 7Key-Profilvertrag und dunkle App-Flächen sind gezielt auf aktuellen Service-Hauptstand übertragen; kompletter Bau mit2114 unveränderten Eingaben bestanden. Veröffentlichung/Schema/Flags werden gesondert bestätigt. Team-/Account-/Ordnerverbund bleibt bis zur technischen Betriebs-/Restore-/Serviceinventarprüfung unaktiviert; keine neue Freigabefrage und keine Providerfristen erfinden. [Umfang und genaue Grenzen](app-server-activation-20261203.md).

## Gemeinsames App-Profilmenü · 3. Dezember 2026 · getrennter unveröffentlichter Nachfolger

Der bestehende Appheader liefert ein enges inertes Profilmetadatum für den nativen Work-Popover: sieben feste Originalaktionen mit tatsächlichen übersetzten Labels, aktuelle Kontoanzeige und volatile UUID. Konto-/Sitzungs-/Sprach-/Anzeigewechsel entfernen die alte Revision sofort; kein Token, keine URL und keine neue Berechtigung im DTO. SSR/erste Hydration ohne Descriptor; Nutztexte gegen Script-Endtags escaped. Originale Link-/Abmeldehandler unverändert, Hintergrundauswahl weiterhin native Palette. Mac Root übernimmt getrennt den aktuell gebundenen nativen Aufruf. Keine Veröffentlichung oder Installation; Native21 unverändert. [Vertrag, Quellen und Prüfgrenzen](app-profile-contract-20261203.md).

## App-Projekte in echten Seiten · 3. Dezember 2026 · unveröffentlichter Kandidat

Der neue Appweg liefert zunächst24Projektgruppen und lädt weitere erst auf Abruf. Vollständige Suche/Filter/Serien/Gesamtzahl bleiben vor der Begrenzung erhalten; kalte öffentliche Suchmetadaten sind von den nur seitenweise geladenen Bildfreigaben/Zahlen getrennt. Die Rückkehr behält Auswahl/Scrollposition nach frischer Revisionsprüfung. Ein generischer iOS-WebView-Hinweis ermöglicht die leichte erste Hülle ohneCookie, danach DOM-Appprüfung; normale Website bleibt vollständig. Fehler führen zu Wiederholen und keinem stillen Vollkatalog-Fallback. Alter kompletter Websiteabruf ist gebündelt, ohne öffentliche Ergebnismenge zu ändern.

Isolierter Nachfolger auf aktuellem `f290d68e`, kein Team-/Account-SQL und keine native Änderung. Ein eigener unangewandter SQL-/Cursor-/Flagvertrag; keine Migration, Aktivierung oder Veröffentlichung beauftragt.17Sprachen und5Sortierungen gegen die alten Helfer geprüft.109synthetischeDatensätze:24Einträge/9478Clientbytes kalt,33ByteAktualitätsantwort warm; keine Geräte-/Produktionszeitbehauptung. Vollständiger Next-/TypeScript-Bau mit2087 unveränderten Eingaben,230 gezielte Fälle über dokumentierte Nachläufe,38 Browserkonfigurationen,22 Designfälle und fünf gebaute HTTP-Fälle bestanden. Physischer Erstaufruf/Anmeldung/Tastatur/Wischen bleiben offen. [Vertrag, Messungen und Grenzen](app-project-pages-20261203.md).

## Länder-Serviceverträge · 3. Dezember 2026 · Webruntime veröffentlicht

Nach Markus’ „stell live“ veröffentlicht: Runtime `36d0366e` / Deployment `dpl_BLYbVdH9urz7yQNPan6rvXoYWVcD`, READY auf beiden .co-Adressen. Location Service und Marktservice mit privaten Anbieterakten, Länderzuständigkeiten, Teamkommunikation und Länderprüfungen. Hauptadmins erhalten den Gesamtzugriff; Mitarbeitende ausschließlich zugeteilte Servicebereiche sowie gesonderte Firmen-/Profil-/Inseratsrechte zum Ansehen oder Entscheiden. Unbekannte Länder bleiben bei Hauptadmins.

Die gemeinsame Website verwendet `/services` und `/api/managed-services` mit aktuellen Länder-/Service-/Entscheidungsrechten. Betreute Locations, Requisiten und Fahrzeuge nutzen nach bewusster Zuordnung den offiziellen Servicekontakt; nicht zugeordnete Angebotswege und ältere Gespräche bleiben erhalten. Private Anbieterakten gelangen nicht in öffentliche App-Verzeichnisse. AppChrome erweitert ausschließlich den Footer-Ausschluss im privaten Servicebereich.

Die drei gezielten Migrationen sind nach vollständiger Rollbackprobe atomar angewandt und unabhängig nachgelesen. 17 Bestandsbereiche einschließlich 118 Inseraten, 82 Firmen, 313 Profilen, 329 Gesprächen, 564 Nachrichten und 1.295 Medienbeständen blieben inhaltlich und bei ihren Tabellenrechten unverändert. Zehn neue private Tabellen und 16 Funktionskörper samt Rechten/Suchpfad geprüft; bestehende Nachrichtenfunktionen einschließlich Teamprüfungen bis auf die zwei Routingergänzungen exakt erhalten. Sechs PostgREST-Proben und Security-Advisors ohne neue Befunde. Vollständiger lokaler/gehosteter Next-/TypeScript-Bau, 17 Sprachkataloge, 22 Designfälle, 54 lokale Browserkonfigurationen, 61 unabhängige Fachfälle und 40 anonyme Live-HTTP-/ 20 Live-Browserfälle bestanden. 1.803 Veröffentlichungseingaben und 26 Umgebungsmetadaten unverändert.

Die konkreten Länder, Mitarbeitendenrechte und Anbieterzuordnungen werden anschließend bewusst eingerichtet; keine echten Rechte oder Supportangebote automatisch zugeordnet. Bestehende Inserate behalten IDs, URLs, Eigentümer und Bilder; alte Gespräche behalten ihren Zugriff. Keine Kundenmail oder native Installation. Echte angemeldete Mitarbeiter-/Kundenbedienung und physische Geräteabnahme bleiben separat. Beleg: `/srv/cinegenius/handoffs/20261203-managed-services/production/receipt.safe.json`. Aktuelle Team-/Profil-/Projektkandidaten bleiben separat. [Gemeinsamer Vertrag und Prüfgrenzen](test-reports/managed-services-2026-12-03.md).

## Shots · 2. Dezember 2026 UTC · veröffentlicht und aktiviert

Nach Markus’ „ja dann aktivieren wir es“ ist Shots v2 seit 23:12:11 UTC (3. Dezember 00:12 Uhr Berlin) serverseitig freigeschaltet. Runtime `cb76b989e93b7b4d4e709ecf421fa93027f990b9`, Deployment `dpl_9q8KUTTa9VQr25SqJ3GVDoPaFoVe`, READY auf beiden .co-Domains. 24 Stunden öffentlich sichtbar, anschließend eigenes Privatarchiv; keine automatische Löschung allein wegen Fristablauf. Die beiden gezielten Migrationen wurden atomar angewandt, privater Bucket sowie 8 RLS-Tabellen/5 Funktionskörper nachgeprüft. Vorhandene 5 Buckets/1883 Objekte und Rechte blieben in der Migration unverändert. Echter Scheduler hat den synthetischen Löschauftrag und einen gezielt verspäteten 70-Byte-Upload bestätigt bereinigt; keine echten Nutzerposts oder Konten dafür angelegt/gelöscht. Beide DB-Schalter und `publishReady` sind wahr, offene/fällige Löschfehler null. Weitere planmäßige Nachprüfungen bleiben vorgesehen.

Die signierte Clerk-Strecke abonniert zusätzlich `user.deleted`; die beiden bisherigen Ereignisse und die URL bleiben erhalten. Signaturannahme vor/nach der Änderung am selben Runtime nachgewiesen, ungültige Signaturen abgewiesen. 232 gezielte Nachfolgerfälle, 102 vorherige Komponenten-Browserfälle an unveränderten Oberflächen, 17 Sprachkataloge, 22 Designfälle, vollständiger lokaler Erstbau und vollständige gehostete Nachfolgerbauten belegt; keine Summierung überlappender Suiten. Native 1.0(21) unverändert. Echte Anmeldung, iPhone-Foto-/Videoauswahl, echte Konto-/Zwei-Konten-Bedienung und Anbieter-Backup-Retention bleiben getrennte Prüfgrenzen. Teamdateien, zentraler Löschverbund, Paging, Smart und native Push werden damit nicht aktiviert. [Vertrag, Betriebsnachweise und Grenzen](app-shots-activation-20261202.md).

## Medizinische Angebote und Firmeninserate · 2. Dezember 2026 · veröffentlicht

Nach Markus’ „stell live“ und „ergänze die ganzen sachen“ veröffentlicht: Runtime `d4b957f1` / Deployment `dpl_Bs5k2PcfGoRu6JCshQ3fiDzVdTg7`, READY und beide .co-Adressen geprüft. Acht medizinische Locationtypen, elf Raumarten, sieben Rettungs-/Medizinfahrzeugkategorien, sieben Requisitengruppen und zwei Firmenrichtungen in allen 17 Sprachen; freiwillige Betrieb/Leerstand/Filmset-Angabe. Vorhandene Kategorien und frei benannte Altwerte bleiben erhalten. Der erste Kandidat `f5281829` wurde wegen einer vor Veröffentlichung gefundenen Altwert-Filterregression nicht deployt; der normalisierte Vergleich ist im veröffentlichten Nachfolger erhalten.

Akzeptierte Firmenadmins/Bearbeiter können vom eigenen Konto Firmeninserate erstellen. Gemeinsamer Inseratsweg statt separatem Firmenequipment-Menü; alte Einträge bleiben eingeklappt bearbeitbar. Öffentliche Angebote sind nach Bereichen gegliedert, filterbar und kompakt aufklappbar; Buff auf der echten Website geprüft. Keine automatische Umwandlung oder Veröffentlichung alter Angebote. Neue Kategorien stehen sofort in Anlage/Bearbeitung bereit; öffentliche Kategorieauswahlen zeigen weiterhin nur tatsächlichen veröffentlichten Bestand.

Die gezielte Migration `20261202151719_company_offer_editor_publication.sql` ist atomar angewandt und unabhängig nachgelesen: 82 Firmen, 85 Mitgliedschaften, vier frühere Equipmenteinträge, 111 Inserate, 309 Profile und 428 Moderationsereignisse einschließlich Daten-/Tabellenrechten unverändert. Funktionsrechte, fester Suchpfad, Moderation und Revision bleiben erhalten. 156 Katalog-/Filterfälle, 122 Schreib-/Zugriffsfälle (überlappende Suiten), 38 medizinische Komponenten-Browserkonfigurationen, neun zusätzliche App-Kontrastfälle und 62 unabhängige APP-Prüffälle bestanden. Vollständiger lokaler/gehosteter Next-/TypeScript-Bau, 17 Sprachkataloge und 22 Designfälle bestanden. 1605 Baueingaben und 25 Umgebungsmetadaten unverändert. 34 anonyme Live-HTTP-Fälle und 28 Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden.

Echte Speicherung mit Lenas Konto, physische native Abnahme und der bekannte Work-Zurück-Randfall bleiben separat. Keine Kundenmail, native Installation oder Teamdatei-Aktivierung. Beleg: `/srv/cinegenius/handoffs/20261202-medical-offers/production/receipt.safe.json`. [Katalog, Prüfgrenzen und Veröffentlichung](test-reports/medical-offers-2026-12-02.md); [Firmeninseratsvertrag](test-reports/company-offers-2026-12-02.md).

## Gemeinsamer Medical-Team-Katalog · 2. Dezember 2026 · Website veröffentlicht

Nach Markus’ „stell live“ und „auch live stellen“ veröffentlicht: Runtime `1b74a5b8` / Deployment `dpl_9fG68FZCXdQJwGTyjQp5f6HUG3n5`, READY und beide .co-Adressen geprüft. Medical Team bei Crew und Firmen einschließlich **Set-Sanitäter/in / Set Medic**, getrenntem Arzt/Ärztin am Set und Notfallsanitäter/in; Firmenleistungen für Set-Sanitätsdienst, ärztlichen Dienst und medizinische Fachberatung. 17 Sprachkataloge, 22 Designfälle, gezielte Tests und vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden. 20 anonyme Live-HTTP-Fälle und 24 Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden. 1597 Baueingaben und alle 25 Umgebungsmetadaten unverändert; keine Migration, Bestandsänderung oder native Installation. Echte angemeldete Speicherung und physische Geräteabnahme bleiben separat. Beleg: `/srv/cinegenius/handoffs/20261202-medical-team/production/receipt.safe.json`. APP Entwicklung hat den additiven Katalogvertrag unabhängig bestätigt; eigene App-Sprachänderungen beim nächsten Abgleich erhalten. [Vertrag und Prüfgrenzen](test-reports/medical-team-2026-12-02.md).

## Firmenweg und automatische Einrichtungserinnerungen · 2. Dezember 2026 · veröffentlicht und aktiviert

Markus hat den klareren Firmenweg und die Erinnerungsautomation mit „stell auch live“ freigegeben. Firmenanlage ohne persönlichen Wohnort-Zwischenschritt, eindeutiger Firmenkontakt, freiwilliges Crewprofil erst nach Firmenabschluss. Englische Erinnerungen nach 3/10 Tagen, höchstens zwei; fertige/gesperrte/abgemeldete Konten und wartende Angebotsprüfungen ausgeschlossen. Neue Konten ab Aktivierungsstichtag automatisch, Altbestand nur nach einzelner Adminauswahl. Diese ausdrückliche Beauftragung ersetzt ausschließlich für diese Automation die frühere allgemeine Nicht-automatisch-senden-Regel; manuelle Supportnachrichten bleiben manuell. Veröffentlicht als Runtime `d6c88521` / Deployment `dpl_yKRhBDkwAEAkA92RQDBdq9viv1PP`, READY und beide .co-Adressen geprüft. Gezielte Migration atomar angewandt; 81 Firmen, 307 Profile und 99 Inserate blieben innerhalb dieser Transaktion unverändert. Drei private Tabellen und sieben Funktionsrechte nachgeprüft. Automatik seit 2. Dezember 2026, 11:46:03 UTC aktiv (Revision 1, 3/10 Tage); zur Aktivierungsprüfung null eingeschriebene Konten und null Nachrichten. Keine alten Konten automatisch aufgenommen. 145 gezielte Tests, 76 Komponenten-Browserkonfigurationen plus 38 abschließende Firmengegenproben, 17 Sprachkataloge, 22 Designfälle und vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden. 20 anonyme Live-HTTP-Fälle und zwölf Live-Browserfälle bestanden. 24 bestehende Umgebungsmetadaten unverändert, ein zusätzlicher Produktionsschalter. Echter Mailversand/Zustellung, angemeldeter Kundenspeichervorgang und physische Geräteabnahme nicht behauptet. Native Quellen/Installation unverändert. Beleg: `/srv/cinegenius/handoffs/20261202-setup-reminders/production/receipt.safe.json`. [Vertrag, Prüfgrenzen und Status](test-reports/setup-reminders-company-flow-2026-12-02.md).

## Firmenlogos · 1. Dezember 2026 · veröffentlicht

Nach Markus’ „stell auch livr“ veröffentlicht: Runtime `4c93129a` / Deployment `dpl_6LqK1DCXZZaTGQPMNVqyLPPE94nH`, READY und beide .co-Adressen geprüft. Dunkle transparente Firmenlogos erhalten automatisch eine helle Unterlage, helle Logos eine dunkle. Automatisch, Hell, Dunkel und Ohne Unterlage sind bei Firmenanlage/Bearbeitung einstellbar und werden in allen gemeinsamen Firmenansichten übernommen. Originalfarben, Medienzugriff und Bilddateien bleiben erhalten; keine zusätzlichen Bildabfragen oder KI-Aufrufe durch die Unterlagenwahl. Gezielte Migration `20261201212802_company_logo_background.sql` erweitert die bestehende Drei-Werte-Prüfung um `none`; alle 80 Firmeninhalte sowie Rechte/RLS/Policies blieben unverändert. 120 gezielte Tests, 38 Komponenten-Browserkonfigurationen, sechs zusätzliche App-Hostkonfigurationen mit zwölf Cinema/Pure-Kontrastprüfungen, 17 Sprachkataloge, Designprüfung und vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden. 2024 lokale Baueingaben unverändert, keine zusätzlichen ESLint-Befunde gegenüber 14 Altbefunden. Zwölf anonyme Live-HTTP-Fälle und 16 Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden; Sparks auf den echten öffentlichen Seiten sichtbar geprüft. Alle 24 Umgebungsmetadaten unverändert. Echte angemeldete Speicherung und physische native Geräteabnahme bleiben separat; native Quellen/Installationen unverändert. Beleg: `/srv/cinegenius/handoffs/20261201-company-logo-contrast/production/receipt.safe.json`. [Umfang und Prüfgrenzen](test-reports/company-logo-contrast-2026-12-01.md).

## Optionale Inseratdetails · 1. Dezember 2026 · veröffentlicht

Nach Markus’ „stell live“ am 1. Dezember 2026 veröffentlicht: Runtime `1fb29e31` / Deployment `dpl_BqQJ56Qmm5ifXsT3rD4Db1oakbBh`, READY und beide .co-Adressen unabhängig geprüft. Freiwillige eingeklappte Angaben zu Zugang, Strom, Ton, Kompatibilität, Bedienpersonal, Übergabe und Bedingungen in 17 Sprachen; bekannte Details erscheinen öffentlich und in der Adminprüfung. Geführte Location-/Equipmententwürfe nutzen den bestehenden kontogebundenen privaten Formularspeicher mit Versionsprüfung und geschütztem Abschluss. Kauf-/Mietprüfung und Speicherung verwenden dieselbe Vorrangfolge. 68 abschließende Modell-/API-Fälle, 81 Wizard-/Kontaktfälle, 11 Speicher-/Queuefälle, acht lokale SQL-/Rechtefälle, 79 angrenzende Fälle, 38 Komponenten-Browserfälle sowie vollständiger lokaler und gehosteter Next-/TypeScript-Bau bestanden. 20 anonyme Live-HTTP- und 24 Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden. Alle 24 Umgebungsmetadaten unverändert; keine Migration, Bestandsänderung, neue KI-Verarbeitung oder native Änderung. Echter angemeldeter Speichervorgang und native Geräteabnahme bleiben separat. Der erste Kandidat `2a98d42d` wurde nach APP-Vertragsbefund ausdrücklich vor Live-Umschaltung abgebrochen; nur der korrigierte Nachfolger ist veröffentlicht. Beleg: `/srv/cinegenius/handoffs/20261201-listing-production-details/production/receipt.safe.json`. [Vertrag und Prüfgrenzen](test-reports/listing-production-details-2026-12-01.md).

## Branchenkataloge · 1. Dezember 2026 · veröffentlicht

Nach Markus’ „stell auch live wenn ferig“ veröffentlicht: Runtime `53f1249c` / Deployment `dpl_DeAUG91VUNta9dnDtrCHbcn1Nrkk`, READY und beide .co-Adressen unabhängig geprüft. 46 Firmenkategorien in zehn durchsuchbaren Gruppen, Stunts & Action als 16. Marktplatzbereich mit sieben Ausrüstungs- und fünf ergänzenden Dienstleistungskategorien sowie 24 gemeinsame Locationtypen. Setkostüm-Anzeige und regionale Suchbegriffe bei unveränderten Berufs-IDs. Vollständiger lokaler und gehosteter Next-/TypeScript-Build, 17 Sprachkataloge, 22 Designprüfungen, 38 Komponenten-Browserfälle sowie 20 anonyme Live-HTTP- und 24 Live-Browserfälle bestanden. Metadaten aller 24 Umgebungswerte unverändert; keine Datenbankmigration, Bestandsänderung, Nachricht, zusätzliche KI-Aktivierung oder native Installation. Echte angemeldete Speicherung und native Geräteprüfung bleiben separat. Beleg: `/srv/cinegenius/handoffs/20261201-catalog-expansion/production/receipt.safe.json`. [Umfang und Prüfgrenzen](test-reports/catalog-expansion-2026-12-01.md). App-/Smart-Kandidaten bleiben getrennt.

## Ortszuordnung durch Mitglieder · 1. Dezember 2026 · veröffentlicht

Nach Markus’ „stell live“ am 1. Dezember 2026 veröffentlicht: Runtime `2a0b4889` / Deployment `dpl_7XREpwUkgVwNbD8nupbdmEbFvsms`, READY und beide .co-Adressen unabhängig auf diese Fassung geprüft. Die gemeinsame Ortsbestätigung ist bei Einrichtung und späterer Bearbeitung erreichbar; bestätigte Zuordnungen verlassen nach dem Speichern die bestehende Ortsprüfliste. Noch ungeklärte Altbestände bleiben unverändert. Inlinevorschläge verschieben beim Pointer-Fokuswechsel den nachfolgenden Speichern-Knopf nicht mehr. Regulärer Produktionsbuild einschließlich 17 Sprachkatalogen und 22 Designprüfungen, 20 anonyme Live-HTTP-Fälle und zwölf Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden. Metadaten aller 24 bestehenden Umgebungswerte unverändert; keine Datenbankmigration, Bestandskorrektur, neue Freigabe, KI-Verarbeitung oder native Änderung. Die Live-Browserprüfung umfasst Anmeldung/Registrierung und geschützte Formulareinstiege; ein echter angemeldeter Speichervorgang bleibt separat. Beleg: `/srv/cinegenius/handoffs/20261201-place-self-confirm/production/receipt.safe.json`. [Umfang und Prüfgrenzen](test-reports/place-self-confirmation-2026-12-01.md). App-/Smart-Kandidaten bleiben getrennt.

## Zentrierter Teams-Kopf · 29. November 2026 · veröffentlicht, Glasstil erhalten

## Genie-Betazugang · 30. November 2026 · veröffentlicht

Veröffentlicht als Runtime `1d1899d3` / Deployment `dpl_8GAYHzbcvvihusntSBqbADG2hAfe`; READY und beide .co-Adressen geprüft. Exakt zwei bestätigte Konten erhalten persönliche Genie-Qualität ohne Tageslimit, bestehende Dispo-/Work-Analyse und Smart. Bestehender Owner, Adminliste, Native-Flag, Minutenlimits und private Datenrechte bleiben erhalten. 218 gezielte Tests, 68 Browserfälle über 17 Sprachen, 22 Designfälle, vollständiger Next-/TypeScript-Bau und 11 anonyme Livefälle bestanden. Echte Tester-Anmeldung/KI-Ausgabe sowie native Geräteprüfung bleiben offen; kein nativer Build oder TestFlight-Versand in diesem Serverumfang. [Vertrag und Belege](app-genie-beta-access-20261130.md).

Nach dem veröffentlichten Pfeil verlangt Markus zusätzlich einen mittigen Titel und einen ruhigen Wechsel in ein Team. Der eingebettete App-Kopf verwendet jetzt dieselbe Titelgröße, Grundlinie und seitlichen 44px-Bedienbereiche wie die Teamansicht. Der rechte Platz bleibt auch ohne Plus erhalten. Lange Teamnamen umbrechen vollständig, während Pfeil und Titel an ihrer Position bleiben. Übersicht → Team → Dateien → Zurück behält die vorhandenen Routen, Entwurfsprüfung und Kontobindung; normale Websiteübersicht und Teamdetails sind im Markup unverändert.

Nach der ersten Geometrieprüfung mit 41 Fällen sind **46 kontrollierte Chromiumfälle mit tatsächlicher AppChrome-Hülle, WorkTeams und globalem CSS** bestanden: 17 Sprachen bei 320/393px, Text-/Knopfgeometrie vor und nach Navigation, lange Namen ohne Admin-Plus, echter Browser-Zurückweg, simulierter Entwurfsschutz sowie dunkler/heller Glasstil und Forced-Colors. Vorher: deutscher Titel bei 393px von x96,8/y22 auf x196,5/y12, Zurückpfeil von x16 auf x12; nachher sind Titelmitte, Titelhöhe und beide Knopfpositionen gleich. 17 bestehende gezielte Tests, Design22 und ESLint bestanden. Konto/API und nativer Hintergrund waren Testdaten; kein echter Login oder physischer iPhone-Nachweis. Belege: `/srv/cinegenius/handoffs/20261129-app-team-centered-header/`.

Die erste Vorschau ließ AppChrome aus und zeigte deshalb schwarze Websiteflächen. Die echte App-Hülle setzt den HTML-Hostmarker und aktiviert die bereits vorhandenen gemeinsamen Glasregeln. Erneut geprüft: Karten, Reiterfläche und Plus verwenden dieselbe Füllung, Kontur und Hervorhebung wie vor der Titelkorrektur; AppChrome und Material-CSS sind bytegleich erhalten. Korrigierte Vorschau und Nachweise liegen unter `glass-validation/`, ursprüngliche Belege bleiben erhalten.

Ausdrückliche Freigabe einschließlich Erhalt des Glasstils umgesetzt: Runtime `0e99ed462ff5f08e74d9ab15ca6a0f89dd2126db` / `dpl_1i364Lm8PgnxMPUgjH7MRdVpYhAm` ist READY/production; www.cinegenius.co und cinegenius.co unabhängig bestätigt. Geschützter Release, vollständiger Next-/TypeScript-Build, Design22 und 17 Kataloge/11792 Schlüssel bestanden. Fünf anonyme Live-HTTP-Fälle und fünf veröffentlichte CSS-Dateien einschließlich App-Glasregeln geprüft. Keine neue native Installation, Migration oder Aktivierung. Physische iPhone-Gegenprobe bleibt separat offen; der native Resume-Fehler wird dadurch nicht als behoben gemeldet.

## Einheitlicher Teams-Zurückpfeil · 29. November 2026 · veröffentlicht

Der eingebettete Teams-Kopf zeigt denselben einzelnen Linkspfeil wie die Teamdetailansicht: 20px Symbol, 44×44px Tippfläche, kein sichtbarer Zurück-Text und keine große gefüllte Knopffläche. Die vorhandene übersetzte Bezeichnung bleibt für Screenreader erhalten. Derselbe Kopf deckt Übersicht, Gespräch, Dateieinstieg sowie Lade-/Fehlerzustände ab. Zurück-Handler, Entwurfsschutz, aktuelle Konto-/Containerbindung und gewöhnliche Website sind unverändert.

Geprüft: 38 kontrollierte Chromiumfälle mit tatsächlicher React-Komponente und globalem CSS; alle 17 Sprachen bei 320/393px, identische Pfeildarstellung in Übersicht/Team, Navigation einschließlich echtem Browser-Zurück, simulierter Entwurfsschutz und unverändertes Website-Markup. 17 bestehende gezielte Prüfungen, 22 Designprüfungen und gezieltes ESLint bestanden. Konto/API/Bridge waren Testdaten, kein echter Login oder iPhone-Nachweis dieses Pfeils. Belege außerhalb des Repos: `/srv/cinegenius/handoffs/20261129-app-team-back-arrow/`. Nach ausdrücklicher Freigabe als Runtime `4c9bea18062f7ecd67eabaaec6da4e01e57eb204` / `dpl_Gch4NgYpZoMtiQcz3gZq7keypz5x` READY/production veröffentlicht. www.cinegenius.co und cinegenius.co unabhängig auf dieses Deployment geprüft, Runtime-Commit per Plattform-API bestätigt. Regulärer Next-/TypeScript-Build, Design22, 17 Kataloge/11792 Schlüssel und fünf anonyme Live-HTTP-Prüfungen bestanden; private Team-API weiterhin401/private/no-store und Teamseite mit gleichoriginigem Anmelde-Redirect. Kein neuer nativer Build erforderlich. Die physische Pfeil-Gegenprobe wartet: Am iPhone ist die Projektanlage geöffnet, gleichzeitige Gerätebedienung noch ungeklärt; offene Entwürfe unberührt lassen.

Separater Gerätestand: Native 1.0 (11) ist am 29. November installiert; 211 Dateien aus sieben Ordnern frisch gesichert, 194 Arbeitsdateien und 13/13 Grundrissarchive vor Erststart unverändert. Der Mac meldet nach echtem Home/Resume weiterhin einen Teams-Ladehänger. Der Pfeil behebt diesen Funktionsfehler nicht; Diagnose und native Belege bleiben bei APP. Serverbeleg: `/srv/cinegenius/handoffs/20261129-native11-installation/`. Die folgenden älteren Versionsangaben bleiben Historie.

## Gemeinsame Startseiten-Crew · 29. November 2026 · veröffentlicht

Die veröffentlichte Website mischt die Crew landesweit ohne zusätzlichen Stadt-/Regionsvorrang. Ältere und neuere Profile haben dieselben Chancen; freiwillige Teilnahme und Sichtbarkeitsregeln bleiben erhalten. Die eingebettete Startseite nutzt dieselbe Auswahl. Native Smart-/Verzeichnislisten, Work, Android-Vorbereitung und gespeicherte Gerätedaten werden dadurch nicht geändert. 68 gezielte Auswahl-/Datenschutz-/Serverrenderingfälle und sechs lesende Aufrufe des lokalen Kandidaten am aktuellen Bestand bestanden. Der gemeinsame Websitepfad ist nach ausdrücklicher Freigabe als Runtime `d9d32afe` / `dpl_Atk6x72LwrA3wPwNbcNbvtafDpNB` live; beide .co-Adressen und die veröffentlichte Startseite bei 1440/393px geprüft. Keine neue native Fassung oder physische Geräteabnahme. [Gemeinsamer Vertrag](home-crew-country-mix-20261129.md).

## Native10 installiert · Teams-Einstiege geprüft, Wiederaufnahme offen · 28. November 2026

Installiert ist **1.0(10)** über der frisch bestätigten 1.0(9). Signierter Build und unabhängige Artefaktprüfung sind abgeschlossen: 443 Quelleingaben, 117 Bundle-Einträge mit 87 Dateien/30 Verzeichnissen, 45 öffentliche Ressourcen quellengleich. Frische private Sicherung: **209 Dateien aus sieben Ordnern**; vor Erststart **192 Dateien aus Documents/Application Support mit 0 Unterschieden und 13/13 Grundrissarchive bytegleich**. Keine Deinstallation oder Rücksetzung.

Root hat am physischen iPhone **Work → Teams** und **Teams → Zurück → Work → Teams** geprüft: Ladebezeichnung „Teams“, danach reale Übersicht und bei beiden Einstiegen keine schwarze Hintergrundkante. **Home → Resume bleibt offen:** ab 18:31:03 UTC ohne Terminieren länger als 60 Sekunden Fortschritt ohne Zurück-/Timeoutansicht; echter Symboltap um 18:33 UTC reproduzierte dies. Kalter Neustart um 18:35:14 UTC stellte den normalen, bedienbaren Work-Start mit vier Kacheln, Kopf und Dock wieder her; um 18:36 UTC visuell bestätigt. Das ist ausschließlich Kaltstart-Wiederherstellung, kein erfolgreicher Resume und keine Gesamtabnahme von Teams oder App.

Der Wiederaufnahmefehler hat vor Erweiterungen Vorrang. Die neue Analyseoptimierung bleibt Kandidat, ohne neue Live- oder Geschwindigkeitsabnahme; bereits veröffentlichte d5-Analysedateien und deren offener Tageskopf-Befund bleiben unverändert. Keine zusätzliche Team-Cloud-, Dauerlösch- oder Mailaktivierung. [Belege, genaue Hashbindungen und Abnahmegrenzen](app-team-reader-20261128.md). Ältere Installationsangaben unten bleiben zeitgebundene Historie und werden hinsichtlich des aktuellen Gerätestands durch diesen Abschnitt ersetzt.

## Teamformular bei Tastatur · 28. November 2026 · veröffentlicht und am iPhone geprüft

Markus hat die Teamfeld-/Tastaturkorrektur mit „stell. live“ freigegeben. Runtime `6ae893d6370781082b82cc89f2eac10690e51eac` ist als `dpl_3NpRRP28bFA46NjXNUiFh2Q4Jedc` READY/production veröffentlicht; www.cinegenius.co und cinegenius.co separat durch Plattformabfrage bestätigt. Der reguläre Hosted-Next-/TypeScript-Build, Design22 und17 Kataloge mit11792 Schlüsseln bestanden. Beide zuvor separat veröffentlichten d5-Analysedateien sind bytegleich erhalten; deren offener Tageskopf-Befund wurde hier nicht geändert.

Das Namensfeld hat eine volle eigene Zeile mit sichtbarer Kontur und Fokus. Bei kurzer sichtbarer Höhe scrollt das vollständige Standardformular, sodass feste Kopf-/Fußflächen das Feld nicht verdecken. Vorprüfung:18 gezielte Fälle, ESLint, vollständiges TypeScript und tatsächliche Safari-Bedienung bei320/393px;17 gerenderte Sprachansichten bestanden. Live: vier anonyme Seiten-/API-Aufrufe und32 tatsächlich referenzierte CSS-/JS-Dateien geprüft, neue Dialogmarker und Feld-CSS gebunden vorhanden. Private Teamroute behält ihren Anmelde-Redirect, API bleibt401/private/no-store ohne Sitzung.

Zusätzlich auf dem physischen iPhone15Pro mit Native1.0(9) geprüft: Work→Teams→Plus→bestehende private Kontaktauswahl→Name, echte deutsche iOS-Tastatur, vollständiges sichtbares Feld, Testzeichen ein-/wieder entfernt und Scrollen bis zu vollständig sichtbaren Fußknöpfen bei weiter offener Tastatur. Tastatur geschlossen, Dialog beendet, bestehende Auswahl erhalten. Keine Team-Erstellung oder Einladung ausgelöst; privates Entwurfs-Autosave blieb erhalten. Kein neuer nativer Build/Installation erforderlich. Cloud-Teamdateien und dauerhafte Work-Löschung bleiben separat unaktiviert. [Umfang und Prüfgrenzen](app-team-form-keyboard-20261128.md).

## Ortssuche veröffentlicht · 28. November 2026

Die ausdrücklich freigegebene Ortssuche ist veröffentlicht: Runtime `cd3a9a08b871fe3d8cce63fa51fc49ef489a7dbb`, Vercel `dpl_5ZAPjxqGMJgWhz5U7j89vLoGFnWy` READY; www.cinegenius.co und cinegenius.co separat auf dieses Deployment geprüft. Stadt direkt eingeben; Land und anschließender Umkreis bleiben freiwillig. Die Länderwahl folgt den verfügbaren, berechtigten Einträgen der ausgewählten Bereiche. Gewöhnliche Desktop-Ortsfilter und Profil-/Inserat-Schreibverträge bleiben erhalten.

75 integrierte Fälle, der reguläre Produktionsbuild mit TypeScript, 22 Designprüfungen, i18n in 17 Katalogen sowie 16 anonyme Live-HTTP-Fälle auf www bestanden. Die Länderabfragen sind für Smart, Crew-Verzeichnis, Markt, Locations, Firmen und Jobs geprüft; der Apex liefert separat den erwarteten kanonischen 308. Eine beim ersten Livegang entdeckte falsche JS-Sortierannahme wurde kausal nachgewiesen und eng korrigiert; die anfänglichen 503-Belege bleiben erhalten. [Release, Umfang und Prüfgrenzen](app-city-search-release-20261128.md).

Dies ist keine echte iPhone- oder angemeldete Zwei-Konten-Abnahme. Keine neue native Installation, Migration oder Aktivierungsflagge. Gemeinsame Teamdateien und dauerhaftes Work-Löschen bleiben getrennt unveröffentlicht/unaktiviert; deren gespeicherte offenen Anforderungen bleiben bestehen. Ältere Kandidatenabschnitte unten behalten ihren damaligen Zeitpunkt.

## Stadt zuerst filtern · 27. November 2026 · geprüfter Quellkandidat

In App-Smart und den nativen Verzeichnisfiltern für Crew, Marktplatz, Locations, Firmen und Jobs beginnt die Ortswahl mit **„Stadt oder Ort“**. Ein Land ist keine Voraussetzung. Vorschläge stammen aus dem bestehenden weltweiten Ortskatalog, einschließlich vorhandener Sprachvarianten; erst die ausdrückliche Auswahl setzt die kanonische Orts-ID. Land und Umkreis sind freiwillige Verfeinerungen. Der Umkreis wird erst nach einer gewählten Stadt mit vorhandenem öffentlichen Stadtmittelpunkt angeboten. Kein neuer GPS-, KI- oder externer Anbieterdienst.

Die Länderwahl stammt vollständig aus dem aktuell berechtigten und freigegebenen Bestand der gewählten Bereiche. Smart und Einzelverzeichnisse behalten ihre jeweiligen bestehenden Datenquellen und Sichtbarkeitsregeln; ihre Länderantworten sind nach Oberfläche, Bereichen und aktuellem Konto getrennt. Ein Fehler der optionalen Länderliste blockiert die weltweite Ortseingabe nicht. Ein gewählter Ort bleibt mit seinem Ländernamen sichtbar, auch wenn dieses Land keine verfügbare Bestandsoption ist. Beim Bearbeiten einer gewählten Stadt werden alte Orts-ID, Region, abgeleitetes Land und alter Umkreis entfernt; eine ausdrücklich gewählte Länderbeschränkung bleibt bis zum Löschen erhalten. Smart entfernt zusätzlich den alten Kartenausschnitt. Andere Filter und bestehende Altwerte bleiben erhalten; neu aufgelöste Ortsnamen erscheinen auch in den fünf Verzeichnis-Chips und im Crew-Umkreis statt roher Katalog-IDs.

Prüfstand: **63 integrierte kontrollierte Fälle bestanden**. Die unabhängige Quellprüfung hat eine unterschiedliche Crew-Datenbasis von Smart und Verzeichnis gefunden; der getrennte Kontextnachfolger ist nachgeprüft. Tatsächliche Safari-Bedienung der lokalen Vorschau bei 393 px und 320 × 400 px mit synthetischen Daten: Marakesch → Marrakesch, Berlin → Wien, freiwilliger Umkreis und weiter nutzbare Ortssuche bei Länderfehler 503. Das ist keine echte iPhone-Tastatur-, Livebestands- oder Kontoabnahme. Vollständiges TypeScript, 22 Designprüfungen, i18n für 17 Kataloge und gezieltes ESLint sind bestanden. Auch der reguläre Next-Releasebuild ist bestanden; statische Baseline-Fallbacks ohne Servicekonfiguration sind ausdrücklich kein Livebestandsbeleg. **Noch nicht veröffentlicht oder auf einem echten iPhone geprüft.**

Gewöhnliche Desktop-`PlaceFilters`, Profileinrichtung und Orts-Schreibverträge bleiben erhalten. Native Swift-Quellen, lokale Archive und vorhandene Anbieter bleiben unverändert. Teamdateien nach Dropbox-Vorbild und dauerhaftes Löschen in Work gehören zu einem anderen unveröffentlichten Checkpoint; diese Ortssuche aktiviert sie nicht. Lokale Quellen und Nachweise: `work/place-search-20261127/{integration-candidate,integrated-tests-final.log,independent-review,preview}` im Mac-App-Auftrag. Der Dokumentationskandidat basiert auf 8e34; spätere reine Dokumentationsänderungen beim Zusammenführen erhalten.

## Saisonale Avatare · veröffentlicht und geprüft · 27. November 2026

Weltweit aktiviert: höchstens 3 saisonale unter 12 Auswahlmotiven. Winter bis einschließlich 31.12.2026. Genau 1 Nikolaus ab 4.12. bis 31.12., solange noch nicht vergeben; 3 Rentiere und 3 Helfer vom 4.–6.12. (gemeinsame Uhr Europe/Berlin). Gewählte Bilder bleiben nach Ablauf beim Mitglied. Die Winterreserve von 3 Motiven nutzt den bisherigen begrenzten Batchweg; die 7 Nikolaus-Motive werden nicht nachproduziert. Gemeinsame Website-/App-API, keine neue Pflichtangabe oder native Quelldatei.

Release `8e34f0bd85d5b5ce3fff710c50123c1559b5c22f` ist als `dpl_BYJBTofnx8z5a7owNLMcRuiKJ9Ag` READY auf beiden Hauptdomains. Gezielte Migration und privater Import sind angewandt; 10 Bilder vollständig hochgeladen und bytegleich zurückgelesen, 132 vorhandene Bilder und 28 Vergaben erhalten. Live: 4 API-Auswahlproben mit 9 normalen + 3 Wintermotiven, 14 HTTP-/Bildprüfungen, Datumsgrenzen und echte Reservierung mit vollständig zurückgerollter Prüftransaktion bestanden. Vollständiger Produktionsbuild/TypeScript, Design22 und i18n17/11779 bestanden; lokal nach letzter Terminänderung 19 gezielte Prüfungen. Kein neuer Bildanbieteraufruf durch Import/Prüfung. Angemeldeter Browser-/physischer iPhone-Durchlauf bleibt gesondert; die ausgehende APP-Koordination scheiterte am Chattransport und ist als Übergabedokument gesichert. [Umfang und Belege](profile-art-seasonal.md).

## Homies gemeinsam in Website und App · 27. November 2026 · veröffentlicht und geprüft

Markus beauftragt den vollständigen Website-Einstieg und ausdrücklich dieselbe Auswahl in Website und App. Unter **Profilbild → Mein Bereich → Homies** liegt der direkte Einstieg. Die normale Kontaktansicht zeigt private Sterne und den Kontakte-/Homies-Wechsel mit demselben vorhandenen kontogebundenen Vertrag wie die App. Bestätigtes Speichern/Entfernen, Fähigkeitenprüfung, verborgene Profile, Fehlerhinweise, Wiederholung und Schutz vor verspäteten Antworten nach Kontowechsel bleiben erhalten. Keine zweite Kontaktablage, keine neue Migration oder automatische Kontaktannahme.

Kontakte und die kompakte App-Gesprächsliste lesen bei sichtbarer Rückkehr erneut; zusammengehörige Fokus-/Vordergrundereignisse werden gebündelt, ohne Hintergrund-Polling. Die Gesprächsliste beginnt dabei wieder mit ihrer ersten Seite. 17 neue Navigationsübersetzungen verwenden die bestehenden Homies-Bezeichnungen. Bestehende öffentliche Navigation und native Swift-Quellen bleiben erhalten.

Prüfungen: 341 gezielte Fälle über acht Testdateien nach Anpassung veralteter Testfixtures an den vorhandenen Hauptstand; Design22, ESLint, gezielte sowie vollständige lokale TypeScript-Prüfung und 17 Sprachkataloge/11.779 Schlüssel bestanden. Tatsächliche React-Komponenten im isolierten Browser: Website→App-Kontakte/Gespräche und zurück, Speichernfehler, Seitennachladen/Rückkehr, Kontowechsel, echte Zurück-Navigation; 34 Sprach-/Darstellungsfälle bei320/393px plus persönliche Einstiege bei320/1280px, keine Seiten-JavaScriptfehler. Kontrollierte Sitzung und Beispieldaten: keine echten Mitgliederdaten verändert und kein physischer iPhone-Nachweis. Browserwerkzeug nicht verfügbar, deshalb lokales Playwright.

Die gemeinsame Speicherbasis wurde laut erhaltenem Livebeleg am16.11.2026 aktiviert; der alte Vorbereitungsstatus im Vertragsdokument ist entsprechend berichtigt. Markus hat „Ja, jetzt live stellen“ freigegeben. Der geprüfte Commit `94e3f8106824b7517c3975ddb39a46495562aef3` ist über den geschützten sauberen-main/origin-main-Release als `dpl_8LpK8gMeuaoQCvaPYva8J1cUpMep` READY veröffentlicht. www.cinegenius.co und cinegenius.co sind diesem Deployment zugeordnet. Vollständiger Hosted-Next/TypeScript-Build, Design22 und i18n17/11779 bestanden. Neun Live-HTTP-Prüfungen bestätigen öffentliche Erreichbarkeit, gleichnamige Anmeldung für Homies/Mein Bereich, private401/No-Store und fremden Schreib-Origin403. Im unmittelbar abgefragten Runtime-Fenster0 Fehler; keine umfassende Dauer- oder angemeldete Geräteabnahme. Belege und APP-Übergabe: `/srv/cinegenius/handoffs/20261127-web-homies/`; tatsächlichen Zustellstatus dort getrennt führen. Keine Teamdatei-, Mail-, Shots-, Kontolöschungs- oder Geräteaktivierung.

## Kompakte Teams veröffentlicht · 27. November 2026 · Geräteabnahme getrennt

`f8a48d0d8cc78887f2b9efd64752c1bc6177a839` ist über den geschützten Produktionsweg als `dpl_FyCNz3J7n1dYQEzXKStjXbnsE4eh` READY. Alle sechs Aliasnamen einschließlich www.cinegenius.co sind bestätigt; Hauptdomain liefert den vorgesehenen308 nach www, www liefert200. Ohne Sitzung führt die Teamroute zur gleichnamigen Anmeldung. Die zwischenzeitliche Crew-Textkorrektur `c1149e6` ist vollständig erhalten; nur die drei Dokumentationsvorspänne mussten beim Abgleich zusammengeführt werden.

Neu: kompakter Titel/kleines Plus, direkte schmale Bereichsleiste, alphabetische Mitgliedersortierung nach Sprache, Suche über alle geladenen Namen, zunächst30 aktive Zeilen und getrennte aufklappbare Einladungen. Serverlimit50 unverändert.36 gezielte Fälle, vollständige lokale TypeScript-Prüfung und abschließende gezielte Typprüfung, ESLint, Design22, alle17 Kataloge/11778 Schlüssel sowie vollständiger Hosted-Next/TypeScript bestanden. Tatsächliche Safari-Bedienung bei393/320px und400px Höhe: Beispielgruppe erstellt, Tabs/Datei-Leerzustand und Suche außerhalb der ersten30 Zeilen in einer synthetischen502er-Liste geprüft. Das ist keine echte iPhone-Tastatur-, Zwei-Konten- oder Dateiabnahme; Vorschau verwendet kontrollierte Dienste und private Entwurfsattrappen.

Native1.0(9) bleibt vollständig signiert archiviert, **noch nicht installiert oder hochgeladen**. Native8 bleibt der letzte installierte Stand. Gemeinsame Teamdateien, Mailautomatik, Erasure und Shots-Aktivierung sind weiterhin getrennt offen. Keine echten Personen aus den UI-Proben eingeladen, keine Nachrichten/Dateien versendet. Die lokale Vorschau dient weiteren Gestaltungsentscheidungen an bereits programmierten Komponenten. Mac-Belege: `work/team-chat-ux-20261127/{compact-source-control.safe.json,compact-production-release.log,compact-release.private.json,compact-http.safe.json,compact-domains.safe.json}`.

Späterer Hauptstandsabgleich: `be09370` enthält den vom Websitechat veröffentlichten Homepage-Jobs-Code `389e73f` über exakt unserem `f8a48d0`. Eigener Gitvergleich bestätigt ausschließlich Homepage und drei Dokumentationen als zusätzliche Änderungen; Teamquellen und Kataloge unverändert. Deren Produktionsbelege bleiben dem Websitechat zugeordnet. Dieser Abschluss ergänzt nur die drei Inventare und startet keinen weiteren Runtime-Release.

## Homepage-Jobs wie Schwarzes Brett · 27. November 2026 · veröffentlicht und geprüft

Die Startseiten-Jobs haben nun wie das Schwarze Brett einen limefarbenen Rahmen, eine abgerundete hervorgehobene Fläche, einen größeren Titel und einen klaren „Alle anzeigen“-Knopf. Deckende Jobkarten mit Akzentkante, vollständigem Titel-/Ortsumbruch und anpassbarer Desktop-Spaltenzahl vermeiden durchscheinende Fotos und leere Rasterplätze. Bestehende Jobdaten, Reihenfolge, Links, Übersetzung und Preise bleiben erhalten; keine zusätzlichen Anfragen, Bibliotheken oder nativen Quellen.

Markus hat die Vorschau mit „perfekt“ akzeptiert und mit „stell live“ freigegeben. Nach abgeschlossenem App-Produktionsbuild `f8a48d0d` wurde der unveränderte geprüfte Jobcode darauf veröffentlicht: `389e73f7dce60aab0435f62ea38b8a56175776ae`, Deployment `dpl_5onrc4x3Mc7WYBi5XoE95tiZSqWJ` READY. Beide Domains cinegenius.co und www.cinegenius.co sind diesem Stand zugeordnet; Crew-Textkorrektur und kompakte App-Teams bleiben enthalten. Normaler geschützter Release mit Design22, 17 Katalogen/11.778 Schlüsseln sowie vollständigem Hosted-Next/TypeScript bestanden.

Vorprüfung: ESLint, 17 bestehende Homepage-Fälle und 38 isolierte Komponenten-Browserfälle mit tatsächlicher JSX und globalen Styles (17 Sprachen, hell/dunkel, 320/393/1280px, lange Titel, Tastatur-/Klick-Linkziele). Zusätzlich nach Veröffentlichung zwei echte öffentliche Browserfälle bei393/1280px: HTTP200, neue deckende Karten ohne Überlauf, „Alle anzeigen“ öffnet /jobs, keine Seiten-JavaScriptfehler; beide Screenshots visuell geprüft. Keine angemeldeten Kontoaktionen oder physische Safari-/iPhone-Abnahme. Belege: `/srv/cinegenius/handoffs/20261127-home-jobs-highlight/`. Die ausgehende APP-Koordinationsnachricht konnte wegen gestörtem Codex-Transport nicht zugestellt werden; nicht als zugestellt werten.

## Teams/Glasstil veröffentlicht; kompakte Listen als Nacharbeit · 27. November 2026

Der geschützte Produktionslauf von `0e77e8d6f1a024187815cc76e8e79c6bf6f0353f` ist mit vollständigem Hosted-Next/TypeScript, Design22 und17 Katalogen abgeschlossen: `dpl_HrsVWESHHpTdmEZsh8KoxUNr2U2L` READY, alle sechs Aliasnamen einschließlich cinegenius.co und www.cinegenius.co per Plattformabfrage bestätigt. Tatsächliche Geräteabläufe bleiben separat. Dieser Stand enthält ausdrücklich auch den zuvor vorbereiteten persönlichen Analyseprompt `e3dfb157`; er aktiviert kein Postfach und keine Mailautomatik.

Markus verlangt danach noch kompaktere Teams: ein oberer Titel mit kleinem Plus, unmittelbar darunter Chats/Dateien/Mitglieder, keine doppelte Überschrift/Plusfläche. Die lokal geprüfte enge Nacharbeit ergänzt sprachabhängige alphabetische Mitgliedersortierung, Suche über alle geladenen Namen, getrennte Einladungen und zunächst30 Zeilen je Statusgruppe mit „Weitere anzeigen“. Eine synthetische500er-Darstellungsprobe erweitert das bestehende Serverlimit50 ausdrücklich nicht. Berechtigungen, Einladung/Annahme, private Entwürfe und Versionsprüfungen bleiben erhalten; keine echte Einladung/Upload aus der Vorschau.

Native1.0(9) ist vollständig signiert archiviert und unveränderlich geprüft, noch nicht exportiert, installiert oder zu TestFlight hochgeladen. Installiert bleibtNative8. Die kompakte Teamoberfläche benötigt keinen zusätzlichen nativen Build. Gemeinsame Teamdateien bleiben nicht freigeschaltet; lokale Altarchive erhalten. Der UI-Test zeigt tatsächliche Komponenten mit kontrollierten Beispieldaten und ersetzt weder echte iPhone-Tastatur- noch Zwei-Konten-/Datei-/Gesamtprüfung. Lokale Quellen/Belege: `work/team-chat-ux-20261127` im Mac-App-Workspace.

## Crew-Kopftext · 27. November 2026 · veröffentlicht und geprüft

Auf Markus’ ausdrücklichen Veröffentlichungsauftrag ist `cb4d01629625f59b32d3f260b041cd987a1dda79` über den geschützten Produktionsweg als `dpl_DJvNJjQXYujd5Qb5QLXXLZ6DdBux` READY. Hauptadresse und www sind bestätigt; der sichtbare Crew-Kopftext ist in allen 17 Sprachen geprüft. Deutsch: „Profis für Kamera, Regie, Schauspiel, Maske und Content — direkt buchbar.“ Ausschließlich `creators.heroDesc` geändert; andere Agenturtexte, Komponenten, Layouts, Zugriffe und native Quellen bleiben erhalten. Design22, i18n17/11.776 sowie vollständiger Hosted-Next-/TypeScript-Build bestanden. Basis `0e77e8d6` vollständig erhalten. Die APP-Übergabenachricht konnte wegen gestörter Chat-Verbindung nicht zugestellt werden; Beleg: `/srv/cinegenius/handoffs/20261127-crew-description/receipt.json`. Kein neuer Gerätebuild oder physischer App-Test.

## Teams/Chats und gemeinsamer App-Look · 27. November 2026 · laufender Kandidat

Markus verlangt anhand des lokalen Teams „Team Cool“ die direkte Kontaktauswahl beim Erstellen sowie klare Einzelchat-/Gruppenwahl am Nachrichten-Plus. Der neue Haupteinstieg öffnet die vorhandene kontogebundene gemeinsame Teamansicht. Ältere lokale Teamarchive bleiben unter „Auf diesem Gerät“ erreichbar; keine automatische Übertragung oder Löschung.

Die Erstellstrecke speichert jede genaue Operation vor dem Senden privat, wiederholt unklare Antworten mit demselben Schlüssel und prüft für Folgeschritte aktuelle Serverrechte und Revisionen. Ergebnis: Team, gleichnamige Chatgruppe und Einladungen, die Empfänger selbst annehmen. Chats/Dateien/Mitglieder sind getrennte direkte Reiter. Gemeinsame Dateien bleiben ausdrücklich nicht freigeschaltet; keine Flag-/Migrations-/Provideränderung.

Zusätzlich korrigiert Markus ausdrücklich die zuvor gewünschten deckenden schwarzen Karten: **überall derselbe bestehende CineGenius-Look**, einschließlich der vier Work-Startkacheln. Gemeinsame Materialfarben und dezente Glaswirkung in der App, lesbare Kontraste und deckender barrierearmer Ersatz; gewöhnliche Website, gewählter Hintergrund, Fotos und Planinhalte bleiben erhalten. Dies ersetzt die frühere Vorgabe schwarzer/deckender Appkarten. Native Work-Kacheln verwenden denselben vorhandenen Glas-Modifier wie die übrigen Work-Flächen.

Aktueller Quellenstand basiert auf `7d871b5b`; lokale Funktions-/SQL-Prüfungen und kontrollierte Safari-Bedienung mit ausschließlich Beispieldaten sind getrennt dokumentiert. Der vollständige Native9-Build läuft; kein neuer Upload, keine Installation oder vollständige Geräteabnahme behauptet. Der letzte Live-Stand bleibt `0e680818`, installiert Native8. Teamdatei-/Erasure-/Mail-/Shots-Aktivierung bleiben getrennte offene Arbeiten. Lokaler Arbeitsbeleg: `work/team-chat-ux-20261127` im Mac-App-Workspace.

## Location-Nacharbeit veröffentlicht und eng am iPhone bestätigt · 26. November 2026

Der CSS-Folgefix `0e68081824bc2eb5b8c3f9c972e2c8fbc532a13a` ist als `dpl_3DsrdBP2hiWxtxUmmQzwoAshqoUA` READY veröffentlicht.11 gezielte Fälle, unabhängige CSS-Nachlese, Design22,17 Kataloge und vollständiger Hosted-Next/TypeScript-Build bestanden. Unabhängig drei öffentliche Abrufe bestätigen neues Location-CSS und Deployment; übrige Runtime gegenüber74db bytegleich. Nach erneutem von Markus bestätigtem Appneustart liegen am physischen Native8 bei Pizza-Tanz-Bar Anfrageleiste, nativer Genie in Ruheposition und Dock getrennt. Ein echter Tipp auf den freien Anfrageknopf scrollt zum vorhandenen Kalender/Formular; kein Datum gewählt und keine Anfrage versendet. Separator und schmaler mittiger Fotokopf korrekt. Anschließend Smart mit allen fünf aktiven Quellen hinterlassen. Der vorherige Genie-Überdeckungsbefund ist damit für diesen konkreten Ruhezustand behoben; freie Genieverschiebung, Rotation und Tastatur bleiben gesondert. Native8 unverändert installiert, kein neuer TestFlight-Upload. Mail-/Team-/Erasure-Aktivierung und die übrigen offenen Appfälle bleiben offen. Lokaler Gerätebeleg `physical-location-genie-final-native8.safe.json`, unabhängiger Livebeleg `independent-location-genie-live-review.safe.json`; [fortlaufender Gerätebericht](app-device-qa-20261126.md).

## Physischer Location-Nachtest und kleine Genie-Reserve · 26. November 2026

`74db852b11c965c8bbd629c684fc538fbc172946` ist als `dpl_8GBexUz46UPsfKrHbjGjrAwAMKfm` READY veröffentlicht.93 integrierte Prüfungen, Design22,17 Kataloge, Hosted-Next/TypeScript sowie unabhängig44 ausgelieferte Assets bestanden. Nach Markus' bestätigtem vollständigem Appneustart zeigt Native8 bei zwei Locations den korrekten Dockabstand; Pizza-Tanz-Bar zeigt „München · Gastronomie“. Die zuvor bereits geöffnete Webview verwendete noch die alte Fassung. Neu physisch festgestellt: Der UIKit-Genie verdeckt einen Teil des Anfrageknopfs. Die enge CSS-Folgekorrektur verwendet die bestehende104px-Genie-Reserve nun auch beim vorhandenen UIKit-Owner-/Available-Marker. Kein neues JavaScript, native Änderung, Sprache, Buchung, Konto, Mail oder API. Vorhandene8 und3 neue CSS-Fälle samt identischer negativer Gegenprobe sowie unabhängiger Cascade-Nachlese bestanden; Veröffentlichung und echte Gegenprobe dieses CSS-Deltas folgen. Frei vom Nutzer über Bedienelemente gezogene Geniepositionen sind ohne native Boundsbrücke nicht allgemein erfasst.

Zusätzlich real im neuen eigenen Testplan: Vier-Punkt-Raum geschlossen, ein dreipunktiger CEE-Kabelzug um eine Ecke erstellt, Eigenschaften Strom/CEE/32A/400V erneut bestätigt, unregelmäßige vierpunktige Sicherheitsfläche als rote Schraffur abgeschlossen. Über den Verlassen-Dialog nur diesen neuen Testplan lokal gespeichert, nicht geteilt oder gelöscht; erneutes Öffnen dieses neuen Archivs noch ungeprüft. Device-Hub-Rechteckdrag war wirkungslos und ist kein belegter Appfehler. Kurze Kontoladeanzeige endete erfolgreich. Kein Originalviewer-/KI-/Buchungs-/Persistenz-Gesamtpass. [Fortlaufender Bericht](app-device-qa-20261126.md); lokaler Nachtrag `physical-floor-cable-location-native8-20261126T223913Z.safe.md`.

## Mailstatus veröffentlicht und Geräteprüfung fortgesetzt · 26. November 2026

Der enge Mailstatusfix ist auf `70600a5aff31e8f8d7d254fe43a816cca4927eed` veröffentlicht (`dpl_3AXvkFtwwwnYUefiBnw8pVwsA1HE` READY). Design22, alle17 Kataloge sowie Hosted-Next/TypeScript bestanden;36 integrierte und34 unabhängige Mail-/OAuthfälle bestanden. Die reale Native8-Mailseite lädt wieder; Öffnen und Aktualisieren korrespondieren mit zwei angemeldeten GET200 um20:51:06.956 und20:52:12.397UTC. Alle drei Providerkarten melden weiterhin Einrichtung erforderlich, die Verbindungsknöpfe sind deaktiviert. Keine OAuth-/Weiterleitungsverbindung, tägliche Heute-Übernahme, Provideraktivierung oder Migration daraus ableiten. Die produktive PDF-Canvas-Paketierung bleibt separat offen; der Fix isoliert deren Fehler auf den vorhandenen kontrollierten422-Pfad. [Gerätebericht](app-device-qa-20261126.md).

Physisch bleiben Newsartikel, fremdes Crewprofil, Firmenprofil, interner Job und die Location-Detailseite innerhalb der modernen Apphülle mit schmalem Fotokopf und einem Dock. Heute öffnet den leeren Tageszustand; die Projektauswahl lässt sich ohne Änderung schließen. Ein eigenes synthetisches PDF wurde im lokalen QA-Projekt importiert und als Original gespeichert. Die anschließende Teamzuordnung wurde ohne Auswahl abgebrochen. Ein Titeltipp öffnet das Analyseprofil; ohne Weiter/Analyse wieder geschlossen. Das ist kein bestätigter Originalviewer, KI-Erfolg oder Remoteupload. Hardwaretexteingabe in der Dateisuche funktioniert; Softwaretastatur bleibt je Strecke gesondert zu prüfen. Work-Profilfoto, erster Projekt-/Scannerübergang und Shots-Verfügbarkeit bleiben offen. Keine echten Nachrichten, Bewerbungen, Anfragen, Angebote oder Löschungen ausgelöst.

Neu am iPhone reproduziert: Die mobile Preis-/Anfrageleiste einer Location liegt unter dem Appdock; derselbe Ort zeigt ein wörtliches `&middot;`. Der enge Kandidat versetzt nur diese Leiste im Appmodus mit8px Abstand über das tatsächlich gemessene Dock. Native Quellen, gemeinsame Leisten, Buchungs-/Preis-/Konto-/API- und Mailcode bleiben unverändert. Die separat ausgewiesene Textkorrektur ersetzt genau14 Katalogseparatoren durch den Punkt; es/it/ja bleiben erhalten.93 integrierte Fälle und zielgerichtetes ESLint bestanden, unabhängig8+16 kontrollierte Effekt-/CSS-/Lebenszyklusfälle und17 echte Sprachrenderproben. Keine Browserlayout-/WebKit-/Tastatur-/Rotations- oder physische Abnahme dieses neuen Kandidaten; normaler Release und echte Gegenprobe folgen. Lokale Belege unter `work/app-full-device-qa-20261126/location-actionbar-clearance-candidate/`, unabhängiger Receipt `c15bf9d5…`; vollständiger Fortsetzungsbeleg `physical-jobs-today-localdispo-native8-20261126T214235Z.safe.md`.

Dieser zeitgebundene Nachtrag ersetzt ältere Kandidaten-/Fehlerstände nur in diesen Punkten. Native1.0(8) bleibt installiert; kein neuer nativer Build oder TestFlight-Upload. Teamcloud/Erasure und Mailautomatik sind weiterhin getrennte unaktivierte Arbeiten. Keine pauschale App-Abnahme.

## Geräte- und Mailnachtrag · 26. November 2026 · vor dem engen Mailstatus-Release

Galerie und Location-Bildverarbeitung sind auf `a6d8048945b10f2fd8224996310f9d0567811cbf` veröffentlicht (`dpl_9KiU5RWmGjk9rbhwXHSugGcWRUzo` READY). 92 integrierte Fälle, Design22,17 Kataloge sowie der vollständige Hosted-Next-/TypeScript-Build bestanden. Unabhängig67 öffentliche Assets geprüft; die private Inserat-Bundleabnahme wurde nicht behauptet. Native8 bleibt installiert. Am iPhone funktionieren jetzt Polaris-Galeriebildwechsel und erreichbares X über der Appnavigation. Ein eigener synthetischer PNG-Grundriss wurde im Location-Entwurf ausgewählt und angezeigt; genau ein korrespondierender iPhone-POST `/api/upload` um20:24:03.036UTC erhielt200. Anschließend nur das eigene Testbild aus dem vorher leeren Feld entfernt und zu Work zurückgekehrt; keine Veröffentlichung oder manuelle Formularspeicherung. Kein Beleg für Originalbytes, große/HEIC-Dateien, andere Uploader oder Teamdateisynchronisierung.

Der tatsächlich geöffnete native E-Mail-Eingang unter Work→Meins→Einstellungen bleibt in der Apphülle, scheitert aber bei beiden Statusabrufen mit HTTP500. Korrelierte Produktionsfehler belegen `DOMMatrix is not defined` beim vorzeitigen PDF-Paketimport. Der enge geprüfte Servicefix lädt die PDF-Engine erst innerhalb der vorhandenen PDF-Fehlergrenze: Status und Textarchiv benötigen sie nicht mehr; fehlende PDF-Laufzeit liefert kontrolliert422 statt eines unkontrollierten Startfehlers. 36 integrierte Mail-/OAuthfälle und unabhängig34 Fälle bestanden. Dies ist noch kein veröffentlichter Mailfix und keine Reparatur der fehlenden produktiven Canvas-Paketierung. Konto-/Session-/Origin-/Dateischutz, Providerkonfiguration und17 Kataloge unverändert. Keine OAuth-Verbindung, Mail-/Team-/Erasureflag-Aktivierung oder Migration; tägliche Dispo→Heute-Automatik bleibt separat unintegriert. [Fortlaufender enger Gerätebericht](app-device-qa-20261126.md).

Dieser zeitgebundene Nachtrag ersetzt die nachfolgenden älteren Zwischenstände nur in den genannten Punkten. Work-Profilbild, erster Projekt-/Scannerübergang und übrige nicht ausgeführte Gerätefälle bleiben offen; keine pauschale App-Abnahme.

## App-Geräteprüfung und enge Webnacharbeit · 26. November 2026

Die schmale gemeinsame Kopfleiste ist auf2769dc3 veröffentlicht und auf Smart→Polaris, Projekte, Profilbereich und Einstellungen physisch sichtbar; der alte Fahrzeug-Webkopf bleibt aus. Native8 ist installiert,164 persistente Dateien einschließlich neun Grundrissarchiven vor Erststart unverändert. Doppelte Projektpicker-Glasfläche behoben; Meins-Suche ebenfalls oben. Weitere echte Teilprüfungen und offene Grenzen sind in [Geräteprüfung und Nacharbeit](app-device-qa-20261126.md) beschrieben.

Vorbereitet sind der anhand echter Gerätebeobachtung korrigierte Galerie-Dialog und der unabhängig geprüfte Location-Bildnormalisierungs-/Upload-Lebenszeitschutz. Noch keine Live- oder Gerätefreigabe dieser beiden Deltas. Erfolgreiche Uploads, Work-Profilbild und erster Projekt-/Scannerübergang bleiben offen. Die Fernsteuerung in Device Hub fällt aus, obwohl die App nach Markus' direktem Tippen reagiert. Teamcloud, Mail und Löschautomatik bleiben unaktiviert; keine neue native Installation oder TestFlight-Verteilung aus der Webnacharbeit.

## App-Geräteprüfung · 26. November 2026 · Fassung 1.0 (8) installiert

Fassung8 ist nach frischer Sicherung installiert:164 persistente Dokument-/Supportdateien und neun Grundrissarchive vor Erststart bytegleich. Der tatsächlich reproduzierte doppelte Glasboden in Work→Werkzeuge→Floor Scanner→Projektauswahl ist durch die feste obere Suchplatzierung physisch behoben; drei native Hauptlisten verwenden denselben Vertrag. Native7-Editorgruppen, zusammenhängende Kabel und freie Sicherheitskontur waren eng am iPhone bedienbar. Dies ist keine pauschale Abnahme sämtlicher Appseiten.

Markus verlangt jetzt einen systematischen Bedien-/Tastatur-/Uploaddurchlauf. News-Suche sowie native Projekteingabe öffnen die Bildschirmtastatur. Das lokale Testprojekt „Qa test“ wurde angelegt; beim ersten Grundrissaufruf erschien ein durch einmaliges Wiederholen aufgelöster Ladefehler. Der Präsentationsübergang wird getrennt untersucht. Der gemeinsame schmale Appkopf ist mit320px/82vw und44px-Zielen vorbereitet, in diesem Checkpoint noch nicht veröffentlicht. Location-Grundriss-PDF-/Bildnormalisierung und Lebenszyklusgrenzen bleiben separate ungeprüfte Releasekandidaten. Neue Teamcloud, Mail und Kontolöschautomatik bleiben unaktiviert. Ältere Checkpoints unten sind zeitgebundene Historie.

## Firmenkonto und Foto-Bearbeitung · 26. November 2026 · Webkorrektur live

Gemeinsam genutzte Webrouten freigegeben und veröffentlicht: `65f160cd`, Deployment `dpl_5sBZjTTFJhD6Uvb9wCyoCSzJpnFZ` READY, www und Hauptdomain geprüft. Eigener Profillink ohne Crewprofil führt zu „Mein Bereich“; Firmen-Foto-/Bearbeitungslinks behalten die gewählte Firma. Reine Lesemitglieder sehen keine unzulässigen Bearbeitungsaktionen. Firmenansicht und ausgeloggte Weiterleitung zur Anmeldung sind live geprüft; Kundensitzung/Upload und der genaue ursprüngliche 404-Link bleiben unbestätigt. Keine Änderung an Kundendaten oder Medienrechten. Native App, TestFlight und Geräteinstallation bleiben separat; keine physische Geräteabnahme. [Befund, Korrektur und Prüfgrenzen](company-account-entry-20261126.md).

## Filmplaneditor und Teamdatei-Löschkopplung · 26. November 2026 · App7 gebaut

**Neuer voller Appkandidat 1.0 (7) gebaut und signaturgeprüft:** bestätigte Objektgruppen, zusammenhängende Kabelzüge mit einem Kabeldatensatz, Kreis/freie Sicherheitsfläche und sieben Stunt-/SFX-Planmarker. Ältere Archive/IDs erhalten, neue Formen mit geschlossenem Pflichtfeature. Zwei unabhängig belegte UI-Kanten korrigiert und nachgeprüft. 443 Eingaben, 46 erklärte Änderungen gegenüber6; noch kein Export/Upload/Installieren oder physischer Bedienbeleg. [Umfang und Prüfgrenzen](app-film-paths-stunts-20261126.md).

**Teamdatei-Löschentscheidung umgesetzt als getrennte Kandidaten:** Markus verlangt eigene Uploads entfernen, fremde Versionen behalten. Derselbe unveröffentlichte Accountauftrag0fa6 erhält eine interne, wiederaufnehmbare Teamphase und gemeinsamen Writer-Schutz; kein zweiter Accountworkflow. SQL26+8 unabhängige Fälle, Worker55+7 tatsächliche Kopplungen und UI47+8 lokal geprüft. Ganze Accountautomatik/Provider-/Restorebedingungen bleiben gesondert offen; keine produktive Migration, Aktivierung oder echte Kontolöschung. Ältere 5cdc-Integrationsbelege nicht auf den inzwischen vom WEB-Peer gemeldeten Hauptstand4cedebe8 übertragen; neue Firmen-/Fotoänderungen beim nächsten Desktopabgleich erhalten.

## App-Folgeauftrag · 26. November 2026 · Seitenkonsistenz und Teamdateien

**Akuter Darstellungsfehler zuerst:** Fahrzeugdetails und weitere echte Ziele fehlen in nativen Darstellungslisten; deshalb zeigt die App teilweise Websiteleisten. Quellinventur aller 93 Seiteneinstiege, eingegrenzte Korrektur und kompakter mittiger Kopf sind als vollständiger signierter Kandidat 1.0 (5) gebaut und unabhängig geprüft. Die Community-CSS ist lokal vorbereitet. Veröffentlichung und reale Sicht-/Geräteprüfung sind noch offen, Mac-Fenster/iPhone aktuell nicht erreichbar. TF4-Einreichung dadurch nicht geändert. [Umfang und Prüfgrenzen](app-page-consistency-20261126.md).

**Gemeinsame Teamordner ausdrücklich beauftragt:** echte Online-Dateien statt ausschließlich lokaler Verweise; Dateien/Chats getrennt, Meins bleibt privat. Isolierte Backend-/UI-/native Kandidaten sind gebaut und unabhängig geprüft; die gemeinsame Webprojektion besteht 167 Tests, TypeScript und Next-Compile. Nativer Folgecandidate 1.0 (6) archiviert, noch nicht installiert. Keine Migration, produktive Aktivierung oder automatischer Upload privater Dateien. Vor der Dateifunktion-Aktivierung ist der konkret noch fehlende Kontolösch-/Aufbewahrungsweg für neue gemeinsame Speicherobjekte zu ergänzen; kein ungeprüftes Löschen fremder Teamdaten. Dieser neue Auftrag ersetzt die frühere rein lokale Ausbaugrenze für den genannten Teamdateiumfang. Ältere Arbeitsstände unten bleiben zeitgebundene Historie.

## 25. November 2026: beauftragter separater AGB-Livegang

Die pauschale 30-Tage-Zusage wird durch den beauftragten deutschen Originaltext zur unverzüglichen Löschung ersetzt; bestehende vertragliche Ansprüche bleiben erhalten. AGB-Stand: 25. November 2026. Die neue Löschautomatik aus `0fa6f23a` und ihr HTTP-202-Vertrag bleiben unveröffentlicht. Keine API-/App-, Datenbank- oder Ablaufänderung in diesem Release. Veröffentlichungsbeleg: `/srv/cinegenius/audits/20261125-agb-release/`. [Umfang und Wortlaut](legal-review/2026-11-25/agb-loeschung-veroeffentlichung.md).

## App-Kopf und Smart-Bedienzeile · 24. November 2026 · neuer Kandidat auf e996

Der bisherige Smart-/Settings-Stand e996 ist inzwischen veröffentlicht; der nach2220 gemeldete Kopf-/Dock-Fall folgt separat. Web-Kopf ohne alte54px-Sonnenreservierung mittig und vollbreit, verdeckte Web-Leisten unter nativem Work nur visuell ausgeblendet. Übersetzen/Aktualisieren in Für-dich/Alle-Zeile; keine zusätzlichen Original-/Übersetzt-Statustexte, Fehler/Retry und Karteninfo erhalten. Native Avatar-Reautorisierung ist Roots gesonderte2221-Arbeit. Kandidat zunächst unabhängig prüfen, kein paralleler Livegang. [Umfang, Prüfstand und Grenzen](app-header-smart-compact-20261124.md).

## Native Smart: freigegebene Fünferauswahl · 24. November 2026 · isolierter Quellkandidat

Original A wurde ausdrücklich gewählt und auf Crew/Markt/Locations/Firmen/Jobs ohne oberen Smart-Schalter präzisiert. Fünf unabhängige Mehrfachschalter über der Filterleiste; auch keine Auswahl bleibt stabil. Alte Projektfilter bleiben privat erhalten, sind in Smart aber wirkungslos. Untere Smart-/Projekte-Ziele, vorhandene Filter, Karten und öffentliche Website erhalten. Auf94a9 vorbereitet, Kosten9dc getrennt; kein main-Update, Deploy oder Gerätebuild. [Umfang, Prüfstand und Grenzen](app-smart-sources-20261124.md). Die ältere Aussage „Schnellwahl nur Vorschau“ ist für diesen freigegebenen Umfang ersetzt.

## Persönlicher App-Bereich und Smart · 24. November 2026 · isolierter Quellkandidat

Die persönliche Überschrift scrollt im App-Modus mit dem Inhalt; doppelter oberer Abstand entfällt auch in verschachtelten Ansichten, große Schrift kann die Aktion auf eine zweite Zeile verschieben. Nur Smart blendet den automatischen Übersetzungshinweis aus; Umschalten, Originalstatus, Wiederholen und Karteninfo bleiben. Auf6c19 vorbereitet, Kosten9dc getrennt.115 gezielte Fälle,32 kontrollierte Browserfälle,22 Designfälle,17 Kataloge und vollständiges TypeScript bestanden; ESLint hat ausschließlich die belegten7 Fehler/1 Warnung des bisherigen Dashboards. Browsermatrix und Grenzen im [Prüfbericht](app-settings-smart-20261124.md). Noch nicht veröffentlicht oder physisch abgenommen. Schnellwahl bleibt ausschließlich Bestandsprüfung für Roots Vorschau.

## Gemeinsamer Team-/Guide-Integrationsstand · 24. November 2026 · Veröffentlichung zurückgehalten

Team601 und Guidea152 werden auf3a zusammengeführt, ohne zusätzliche Kostenoptimierung.185 gezielte Fälle,17 Kataloge/11760 Schlüssel,20 Designfälle, ESLint, vollständiges TypeScript und4 gemeinsame Komponenten-Browserfälle bestanden. Native Guide-/Assetsbestätigung und normaler Release bleiben separat; kein Deploy, keine Gmail-Aktivierung. Gegenüber Live2e5 enthält3a zusätzlich28 Dateien zur Mailanalyse und Auth-Dokumentation. Der Mailflag sperrt Providerzugriff, nicht die Vorbereitung eigener Archivdokumente. [Exakter Umfang und Grenzen](app-team-guide-integration-20261124.md).

## Team-Nachrichtengruppen · 24. November 2026 · Quellkandidat

Work → Team → Nachrichten erhält eine senkrechte Gruppenliste, einen Plusknopf für aktuelle Online-Team-Admins und direkten Beitritt/Öffnen für berechtigte Mitglieder. Lokale Teams werden nur ausdrücklich und nach frischer aktiver Mitgliedschaft verbunden; Kontowechsel und alte Container-Leases schließen die Verknüpfung aus. Keine Swift-/SQL-Vertragsänderung oder neue Migration.24 lokale SQL-/HTTP-/Bridge-Fälle,29 angrenzende Tests,33 kontrollierte Chromiumfälle,17 Sprachkataloge,20 Designfälle, ESLint und vollständiges TypeScript bestanden. Noch nicht veröffentlicht oder physisch geprüft. [Vertrag und Grenzen](work-team-groups-20261124.md).

## Genie-App-Rundgang · 24. November 2026 · Quellkandidat

Vier kurze Schritte im vorhandenen Genie, überspringbar und erneut aufrufbar; Anleitung ohne KI-/Datenanfrage. App-Hell/Dunkel-Knopfleiste ausgeblendet, aktuelle Darstellung erhalten. Beginn erst nach Anmeldung auf einer sichtbaren bereiten Community-Seite; direkter nativer Work-Kaltstart benötigt noch getrennte Integration. 104 gezielte Tests,64 kontrollierte Browserfälle,20 Designfälle,17 Sprachkataloge,ESLint und vollständiges TypeScript bestanden; Details im [Vertrag und Prüfbeleg](app-genie-guide-20261124.md). Noch nicht veröffentlicht/installiert. Native Menüarbeit und Teamgruppen bleiben abgestimmt separat.

## App-Startvertrag · 24. November 2026 · veröffentlicht

Kompatibler Serververtrag auf `2e5ce070` / `dpl_94Eh94YmSfPn9B7BSs4jvRgaX5rA` READY und www geprüft: ein flüchtiger neutraler Authkontext bleibt beim Verdecken der Webseite stabil und rotiert bei SDK-/Kontokontextwechseln. Bisheriger Bootmarker, Serverrechte und alte Apps bleiben erhalten.22 fokussierte,87 angrenzende,34 kontrollierte Chromiumfälle,20 Designfälle,17 Kataloge sowie vollständiger Next-/TypeScript-Build bestanden. Fünf Live-HTTP- und zwei öffentliche Gast-Browserabläufe bestätigt, kein echter Login oder Gerätetest. Native2218-Übernahme und physischer Work-Kaltstart bleiben getrennt; ältere native Apps sind dadurch allein noch nicht behoben. [Vertrag und Prüfgrenzen](app-auth-context-20261124.md).

## Gemeinsame Einrichtungsanalyse · 24. November 2026 · Webbereich veröffentlicht

Registrierung und gemeinsamer Web-Profilassistent erhalten vier minimale PostHog-Ereignisse nach erneuter freiwilliger Zustimmung. Keine Formularinhalte, Kontoidentitäten, Aufzeichnungen oder native Work-/Dokumentenmessung. Alle 17 Websprachen angepasst. **Gemeinsamer Webbereich auf `13445c23` veröffentlicht und im Browser geprüft, Datenankunft bestätigt; keine native Installation oder Geräteabnahme.** App2212-Quellen und Mail-Folgeauftrag bleiben erhalten. [Vertrag und Prüfgrenzen](posthog-setup-20261124.md).

## Freie Profildarstellung · 24. November 2026 · gemeinsamer Webbereich veröffentlicht

Beim Anlegen eines Profils steht die freiwillige Frage: Automatisch, kleines Profilbild, großes Porträt oder Cover + Profilbild. Dieselbe Wahl ist später im Fotoschritt der Bearbeitung verfügbar, unabhängig von Crew/Talent/Anbieter. Bestehende Profile bleiben automatisch; Tätigkeiten, Talentangaben, Medien und Sichtbarkeit bleiben erhalten. Keine neue Pflichtangabe oder Migration. Gemeinsamer Webbereich nach Freigabe auf `9706bfc3` / `dpl_9Efrm4yUNkGDeHrF8538GGJiXLnN` veröffentlicht, www geprüft, aktueller App2212-Hauptstand erhalten. 193 gezielte Tests,88 kontrollierte Browserfälle,17 Sprachkataloge,20 Designprüfungen, TypeScript und Produktionsbuild bestanden; sechs HTTP- und sechs öffentliche Browserfälle bestanden. Keine native Installation oder physische Geräteabnahme durch diesen Auftrag. [Umfang, Speicherung und Prüfstand](profile-presentation-choice-20261124.md).

## Gemeinsamer Adminbereich · 23. November 2026 · veröffentlicht

Ergänzter Auftrag: nicht fertiggestellte Profile gezielt filtern; Supportvorlagen und zugehörige E-Mails auf Englisch. Abgeschlossene Anbieter ohne Personenprofil bleiben abgeschlossen. Sieben Standardvorlagen sind übersetzt; keine Nachrichten versendet. Gesamtes ergänztes Paket auf `a6d7a34a` / `dpl_6u5AnGBUk4gFsPw3vEaw3MvavY4d` veröffentlicht, www-Zuordnung und Zugriffsschutz geprüft. Aktueller App2212-Hauptstand bleibt erhalten.

Die über die Website erreichbare Verwaltung erhält gegliederte Navigation und kompakte Kontenfilter nach Bereich und Einrichtung. Das mobile Layout ist im Browser geprüft; keine native Oberfläche, kein Gerätebuild und kein Installations-/Gerätenachweis dieses Auftrags. Gemeinsamer Webbereich ist veröffentlicht; damit wird keine native Geräteabnahme behauptet. [Umfang und Grenzen](admin-clarity-20261123.md).

# CineGenius · Übersicht der gesamten App

## Aktueller App-Stand · 23. November 2026 · Kandidat2212

Installiert bleibt **2026112211**, mit151 vor Erststart bytegleichen Arbeitsdateien. Markus bestätigt den kompakten Heute-Bereich mit erreichbaren Kontakten und die Wiederaufnahme eines gespeicherten Plans ohne zusätzliche Kontosperrfrage. Der später gemeldete leere Work-Zustand ist ein eigener, noch nicht physisch abgenommener Fall.

Der neue **2212-Kandidat ist vollständig gebaut, signiert und unabhängig geprüft**, noch nicht installiert: übersichtlicher Planeditor mit freiwilliger Innen-/Außenwahl, Zeichnen ohne Pflichtmaße, Punktkonturen, Sonnenbahn und verschiebbarer Uhrzeit; begrenzte Work-Wiederaufnahme sowie weniger doppelte Ladevorgänge in Navigation, Smart und Nachrichten. 398 Originaleingaben,88 Appdateien und45 Ressourcen geprüft;17 neue Katalogabschnitte,153 Core-/22 Editorfälle,71 Webfälle und20 Designprüfungen dokumentiert. Globaler i18n-/TypeScript-/Next-Releasecheck und echte Geräteübergänge folgen separat. [Umfang und Prüfgrenzen](app-floor-editor-navigation-20261123.md).

Gmail bleibt unverbunden und deaktiviert. Die neu ausdrücklich beauftragte Dispo-Mail-Automatik ist ein separater Folgekandidat. TestFlight-Appdatensatz und Verteilungszertifikat sind eingerichtet; ein erster Build ist noch nicht hochgeladen und Mathias noch nicht eingeladen. Ältere Zwischenstände unten bleiben Historie.

## Suchendes Mitglied · Auftrag vom 23. November 2026

Für neue Registrierungen entfällt der reine Sucheinstieg. Bestehende Sucher-Konten und gespeicherte Sucher-Auswahlen bleiben erhalten. Gemeinsame Web-Einrichtung und Speicherweg auf `32ce5b9f` veröffentlicht (dpl_EBjCGgcW7LsNFbYSZv5jYv3dPgSw, READY/www). 99 gezielte Tests, 17 Sprachen, 12 kontrollierte Browserfälle und Produktionsbuild bestanden; 15 HTTP- und zwei öffentliche Live-Browserprüfungen bestätigt. Keine Kundendatenänderung, kein neuer nativer Build und keine physische Geräteabnahme. [Umfang und Prüfgrenzen](search-membership-retirement-20261123.md).

## Gemeinsame Serverkorrekturen · 23. November 2026

`036920b1ed86dd7a981aa354dd05a8921686fe25` ist mit `dpl_AatmCrVeFfjskKn5RbPH7PJTJQVV` READY auf www: freiwillige Zusatztätigkeit, durchgängige Verifizierungsanzeige und 24 ausgewählte Avatarstile mit Batch-Erzeugung. Gezielte Datenbankmigration geprüft; bestehende Bilder/Zuordnungen erhalten. Nicolais Haken öffentlich bei 393/1440px geprüft; erster regulärer Batch angenommen, neue Bildfertigstellung und tatsächliche Kosten noch nicht gemessen. Keine neue native Installation oder vollständige Geräte-/Registrierungsabnahme. Belege: `/srv/cinegenius/handoffs/20261123-avatar-batch-release/release-receipt.json`.

Gemeinsame Web-Einrichtung für Firmen, Marktplatz und Locations auf `3fba2f96` live (`dpl_552yw4ges7E1xMRMAmkWq98ym1cL`, www geprüft): sichtbare Fehler und Wiederholung, erhaltene Eingaben, Firmenübersicht ohne vorzeitiges Anlegen. Derselbe Account kann Anbieterbereiche und Crew-Tätigkeiten verbinden; Firmenverantwortliche benötigen kein Pflicht-Crewprofil. 210 gezielte Tests, 36 kontrollierte Browserfälle, Gesamtbuild und öffentliche Liveprüfungen bestanden; [Prüfbericht](provider-onboarding-recovery-20261123.md). Kein neuer nativer Build oder physischer iPhone-Nachweis durch diesen Web-Release.

## Mehrraum-Grundriss und Kontowiederaufnahme · Prüfcheckpoint vor 2208

Installiert bleibt **2026112207**, mit147 vor Erststart bytegleichen Arbeitsdateien; Markus bestätigt keine zusätzliche Face-ID-Abfrage mehr. Kanten/Leisten sind physisch akzeptiert. Die persönliche Dispoanalyse unter produktivem Web `edfe8479ac2d8848846042353d0c059efa32269b` / `dpl_5QZW39f6jVwQsLL2acT3rwE61wVs` ist durch Nutzerergebnis und HTTP200 belegt. Historische gegenteilige Angaben unten sind frühere Prüfstände.

Der neue native2208-Quellkandidat verbindet Rechteck/L/U/T/Freiform, mehrere benannte Räume, Garten/Außenflächen, gemeinsame Wanddarstellung und23 eigene Außensymbole. Die Kontowiederaufnahme zeigt während echter Prüfung einen Ladezustand und bietet bei Fehlern einen echten erneuten Prüfweg. Vier bestehende Hauptmenüs, Ursprungsdateien, Kontorechte und bisherige56 Objektarten bleiben erhalten. [Details, Prüfungen und Grenzen](app-floor-plan-work-recovery-20261122.md). Gesamtbuild/Installation und physische Mehrraum-/Kaltstartabnahme sind noch gesondert zu belegen. Gmail bleibt deaktiviert.

## Neuester Folgestand · 2206 signiert, neue obere Kante offen

Installiert bleibt **2205**; **2206 ist vollständig gebaut und signiert, noch nicht installiert**. Neuer Scanner mit drei direkten Einstiegen ohne zusätzliche Gerätesperre, eigenem 20er-Iconset/56 Arten bei unveränderten 44 bisherigen IDs und einmaligem bewusstem Standortknopf für den Sonnenstand. 94 Core-/149 mobile Prüfungen und Vektor-/PDF-Belege; neue OS-Ortsfreigabe in 17 Sprachen, voller historischer nativer UI-Bestand weiterhin 9 Sprachen. Web `72e2a5b` ist veröffentlicht; echte Analyse scheitert weiterhin im Zeitbereich. Ein eng geprüfter Ausgabeform-Kandidat und die obere Kantenkorrektur (17 verpflichtende Designprüfungen, vier Browserpaare mit unveränderten Initialbildern und Scrollmaxima) sind noch gesondert zu veröffentlichen/physisch zu prüfen. [Belege und Grenzen](app-followup-20261122.md). Gmail deaktiviert; Außen-/Tier-Icons getrennte Vorschau. Ältere Zwischenstände unten bleiben Historie.

## Neuester Gerätestand · 22. November 2026 · 2205 installiert

**2205 ist nach frischer Sicherung installiert und gestartet;144 Arbeitsdateien waren vor Erststart bytegleich,0 Unterschiede.** Veröffentlichte Web-Basis ist `e23dbb1733725236613ff90e710cd738b4204099` / `dpl_823inwJ1f49MzcYacPpmB7tBcjU1`. Markus bestätigt: „Kante weg, Genie und Leiste passen“. Das ersetzt den früheren Installationshalt, jedoch keine umfassende Geräte-, Team-, Mail- oder KI-Abnahme. [Aktuelle Belege, neue Smart-Abstandskorrektur und Grenzen](app-followup-20261122.md).

Smart-Karte→Liste ist im nächsten geprüften Web-Kandidaten kompakter (66–70 statt136px;34 Browserfälle,17 Sprachen,73 fokussierte Tests,14 verpflichtende Designprüfungen). Veröffentlichung/physische Abnahme gesondert. Die echte persönliche Dispoanalyse liefert weiterhin `invalid_schema`/502; neue geschlossene Diagnose und separate Prüfung widersprüchlicher Formatgrenzen sind keine behauptete Fehlerbehebung. Kein Hinweis auf eine rechtliche Sperre. Gmail bleibt deaktiviert, ohne verbundene Mailbox oder Empfangsadresse. Ältere widersprechende Statusabschnitte unten sind Historie.

**Neu beauftragter Scanner-Einstieg, getrennt und noch nicht ausgeliefert:** Ohne Face ID direkt Scannen / Selbst zeichnen / Hochladen (Foto, Screenshot, PDF). Bestehende Konto-/Projektberechtigung und der Meins-Archivschutz bleiben erhalten. Laufende native Implementierung ist nicht Teil dieses Web-Kandidaten oder der installierten2205-Fassung.

## Aktueller Gerätestand und untere Inhaltskante · 22. November 2026

**Installiert bleibt2204;2205 ist signiert und bis zum geprüften Randfix-Release zurückgehalten.** Seine377 nativen Eingaben sind unverändert. Das gemeinsame Serverpaket `3fa9685aebfbb220e1825ded91943c119f629101` ist produktiv READY (`dpl_8HQ4mwGcJEg7Wovtz7aJdfX9ihzc`); Team-/Mail-SQL ist angewandt und mit47 API-Prüfungen verifiziert. Das ersetzt keine echte angemeldete Bedienung oder Geräteabnahme. [Releasebeleg und Grenzen](app-followup-20261122.md).

Der aktuelle Web-Fix für den App-Modus behebt den kausal reproduzierten vorzeitigen Schnitt des Scrollbereichs: im geprüften Fall194 CSS-Pixel vor dem sichtbaren unteren Rand, auch ohne schwebende Bedienelemente. Volle sichtbare Scrollhöhe, nachlaufender Innen-/Scrollabstand und getrennte Fokusgrenze sind in genau drei Dateien lokal korrigiert;32 fokussierte,4 Komponenten-Browser- und44 Fallback-/Kleinsthöhenfälle bestanden. Veröffentlichung und physische Gegenprobe stehen noch aus; kein neuer nativer Build oder verändertes Archiv wird daraus behauptet.

Google-Projekt/Branding sind nach menschlicher Annahme der rechtlichen Bedingungen angelegt. Der vertrauliche Webclient und Servergeheimnisse sind nur für das eigene Google-Testkonto freigegeben; keine aktive Verbindung, Weiterleitung oder automatische KI-/Projektverteilung. Editorumfang und Maßstabs-/Sonnenstandsgrenzen bleiben wie beschrieben. Tatsächliche UI-/KI-Geräteabnahme und Ursache des KI-502 offen. Ältere abweichende Release-/SQL-Angaben unten sind Historie.

## Aktueller Ergänzungsstand · 22. November 2026 · Kandidat 2205

Die freigegebenen Korrekturen und der anschließende ausdrückliche Bauauftrag für Planeditor, Teamkanäle und Mail sind als geprüfter Quellkandidat umgesetzt. Ein einzelner nativer Genie, Logoanimation während tatsächlichen Ladens, reservierter Work-Kopf, dauerhafte Analysefehlerkarte sowie korrigierte Abstände und Gesprächslisten sind enthalten. [Umfang, Tests und Grenzen](app-followup-20261122.md). Dieser aktuelle Stand ersetzt widersprechende Planungs-/Buildangaben unten; die bisherigen Nachweise bleiben als Historie erhalten.

Der vollständige signierte Gerätebuild **2026112205 ist bestanden und bereit, noch nicht installiert**. 377 Eingaben, 45 Ressourcen und neun native Sprachkataloge mit je 1945 Schlüsseln sind geprüft. Tatsächlich installiert bleibt nach letztem Nachweis **2204**; dabei waren 139 Arbeitsdateien vor dem ersten Start bytegleich erhalten. Browser- und Quellprüfungen ersetzen keine Bedienung auf dem iPhone: die tatsächliche UI-Abnahme und echte KI-Ergebnisprüfung bleiben offen.

Der Planeditor enthält vier Dropdowns, 44 Katalogarten, gerade/gebogene Dolly-Schienen und Shot-Verknüpfung, getrennte originale Bild-/PDF-Vorlagen, bekannte Streckenkalibrierung, Fingerzeichnung und Raumvorlagen. Maße sind ausdrücklich zu bestätigen; die datum-/zeitzonenbezogene Sonnenstandsnäherung benötigt Standort und geografisch Nord. Keine Wetter-/Schattenberechnung und kein Apple-Pencil-Gerätenachweis.

Teams und Mail sind Quellkandidaten; beide SQL-Migrationen sind **nicht angewandt**, Mail-Empfang und OAuth bleiben inaktiv. Bewusste Mail-/Dateiauswahl; kein automatischer Import in native Projekte. Im Web ist die separate Serverdiagnose `3af94e44` veröffentlicht, das neue Gesamtpaket noch nicht; beim Abgleich erhalten. Die Ursache des beobachteten HTTP 502 ist trotz dauerhafter Fehlerkarte weiterhin offen. Veröffentlichung, Serveraktivierung, Sicherung, Installation und Geräteabnahme bleiben getrennte Schritte.

**Prüfcheckpoint 22. November:** Die freigegebene gemeinsame App-Hülle und Karten-/Listenfassung ist lokal umgesetzt. Vollständiger signierter Gerätebuild **2026112203 bestanden**, 177 gezielte Webtests und 113 mobile Tests sowie gezielte Prüfungen nach den Compilerkorrekturen bestanden. Echte Browserfälle prüfen zwei Spalten, deckende Flächen, direktes body→main und Wrapper, Zurück, Tastatur und Dialogsperren; die frühere CSS-Spezifitätslücke ist mit Negativkontrolle belegt. **2203 ist noch nicht veröffentlicht/installiert oder auf dem iPhone bedient. Installiert bleibt2202; dessen UX-Abnahme ist fehlgeschlagen.** Für den nächsten Projektabgleich ist das GitHub-Desktop-Fenster aktuell nicht zugänglich; keine Terminal-Git-Umgehung. Neueren veröffentlichten Website-Hauptstand57d7658 beim Abgleich erhalten. Editor-v2-Collagen einschließlich Import/Maßstab/Nord/Sonnenstand sind getrennte Planung. Der Mac wird auf ausdrücklichen Wunsch während der Arbeit durch caffeinate wach gehalten; Bildschirmsperre unverändert.

Stand: **22. November 2026 (Europe/Berlin)**. Zuständig: **APP Entwicklung / Xcode**, gemeinsame Schnittstellen in Abstimmung mit **WEB CODEX**.
Die getrennte [Website-Übersicht](CINEGENIUS-WEBSITE-UEBERSICHT.md) enthält die öffentliche Website und deren Unterseiten.

Diese Übersicht trennt die installierte App, ihre serverseitigen Ansichten, native Werkzeuge und geplante Funktionen. Eine Website-Prüfung bestätigt keinen iPhone-Ablauf. „Vorhanden“ bezeichnet belegten Code oder einen gemeldeten Entwicklungsstand; tatsächliche Aktivierung und Geräteprüfung werden separat genannt.

**Neueste Betreiberkorrektur und App-Halt · 22. November 2026, nach der 2202-Geräteprüfung:** **Vor dem nächsten App-Build, App-Deploy oder Installieren zuerst eine Collage aller betroffenen Bereiche zeigen und Markus’ Freigabe abwarten.** Ausdrücklicher Auftrag: „passe die alle an zeig mir vorher eine collage ... von smart,firmen,crew,location usw bevor wir es bauen“. Die frühere Installationsfreigabe ist für die nächste Fassung damit ausgesetzt; 2202 bleibt der belegte installierte Stand.

**2202-UX-Abnahme nicht bestanden:** Leichte Sprünge bleiben, das Work-Symbol wechselt, Community zeigt den alten Genie-Stil mit äußerem X, Work einen anderen Stil; Profil-, Nachrichten-, Such- und Menüleiste verschwinden in Work. Gewünscht ist eine durchgehende App mit demselben dauerhaft sichtbaren Kopfbereich, gleichbleibendem unteren Symbol und demselben Genie in allen Bereichen, ohne Hängen oder Sprünge. Echte KI-Ergebnisprüfungen bleiben offen.

**Neue Kartenvorgabe für die Collage:** Die tatsächlich gezeigten 2202-Karten mit Palettentönung, Masonry und unterschiedlich hohen natürlichen Bildern sind verworfen. Maßgeblich sind die Screenshots der gewöhnlichen Website: **zwei Spalten**, kompakte Crew-Karten mit kleinem Bild links und limefarbener Tätigkeitszeile, konsistente Marktplatzkarten mit **3:2-Bildformat** und feste deckende navyfarbene Kartenflächen. Smart, Crew, Marktplatz, Locations und Firmen einschließlich Listen gemeinsam anpassen und vorab in der Collage zeigen. Diese Vorgabe ersetzt die früheren drei Crewspalten, natürlichen ungleichen Kartenhöhen und die 92/8-Palettentönung. Unveröffentlichte Quellentwürfe für erhaltene Webansichten, Smart-Aktualisierung und Zweispaltenkarten sind keine neue gebaute oder veröffentlichte App.

**Team-Präzisierung, weiterhin nur isolierter Plan:** Teamgespräche erhalten einen eigenen Verlauf unabhängig von Community. Nur mit privater ausdrücklicher Zustimmung dürfen sie zusätzlich im gewöhnlichen oberen Nachrichteneingang erscheinen. Mehrere administrierte Teamkanäle (Alle/Technik usw.), getrennte Sicht-/Beitritts-/Schreibrechte und eigener Beitritt/Austritt bleiben beauftragt. Der Serverplan liegt isoliert in APP Entwicklung; Online-Teammitgliedschaft und diese Gesprächsfunktionen sind nicht aktiv und kein Bestandteil von 2202.

**Belegter 2202-Release und Installation · 22. November 2026:** Veröffentlichter Produktstand `d8b72d7` verbindet WEB `67d1` mit APP `1cfbbc1`. Ein geschützter Produktionsbuild ist als `dpl_HSMSouURUvGXw6JW8d7aEqHro8o9` READY; `www.cinegenius.co` ist zugeordnet und geprüft. Vollständiger Next-Build und TypeScript bestanden. **Build 2026112202 ist nach frischer Sieben-Ordner-Sicherung installiert und gestartet; die Buildnummer ist bestätigt.** Vor dem ersten Start waren **132 Dateien aus Documents/Application Support bytegleich, 0 abweichend**. Die anschließende physische UX-Abnahme von 2202 ist wegen der oben genannten Sprünge und uneinheitlichen App-Bereiche nicht bestanden; echte KI-Ergebnisprüfungen bleiben offen. Der Datenerhalts- und Installationsbeleg bleibt gültig.

**2202-Kartenstand, inzwischen vom Nutzer verworfen:** Einzelne Karten sind deckend mit ruhiger solider Tönung aus **92 % Hintergrundfarbe und 8 % Textfarbe**; die große Bereichsfläche bleibt transparent. Randlose Bilder behalten ihre natürliche Proportion ohne Beschnitt, drei Crewspalten und vollständiger Textumbruch bleiben erhalten. 19 Browserfälle bestanden, alle acht Themes bei 320/393 px und gewöhnliche Website geprüft; die veröffentlichte CSS bestätigt 92/8. [Frühere Collage](/Users/markusmueller/Documents/Codex/2026-11-13/cinegenius-mac-app-setup/outputs/app-pruefstand-20261122/smart-karten-deckend/pistachio-mauve-cement.png).

**In 2202 ausgeliefert, UX nicht abgenommen:** Überarbeiteter Work-Übergang und Inhaltsabstand, aufklappbare Nachrichten mit wischbaren Bereichen und erhaltenem Composer/Gruppenanlage, gemeinsame Glasgestaltung und Palette, deckende Smart-Karten mit natürlichen randlosen Fotos, Jobs im App-Menü und Projekte in der Inseratauswahl, Länderfehlerkorrektur bei Organisationen sowie sechs Planeditor-Kategorien mit allen 34 Bauteilarten. Das beschreibt den ausgelieferten Umfang; die anschließende UX-Gegenprobe ist gemäß neuestem Checkpoint oben nicht bestanden.

**Persönliche KI und offene Erweiterungen:** Die Produktionsfreigabe ist für das bestehende Einzelkonto und den bestehenden Provider aktiv, ohne monatliches App-Limit und ohne Testablauf. Der veröffentlichte Pfad läuft mit Node 24 und 600 Sekunden; anonyme Anfragen werden mit 401, fremde Origins mit 403 abgewiesen. Bei diesen Prüfungen gab es **0 Provideranfragen**; echte KI-Ergebnisse auf dem Gerät bleiben offen. Eine vom Runtime-Build erzeugte `supportsCancellation`-Markierung ist nicht als Bedienfunktion verfügbar und weiterhin unbewiesen. Teamgespräche sind als eigener, von Community getrennter Verlauf beauftragt; eine Aufnahme in den gewöhnlichen oberen Eingang ist nur privat und ausdrücklich wählbar. Mehrere administrierte Teamkanäle, Sicht-/Beitritts-/Schreibrechte sowie eigener Beitritt/Austritt gehören zum isolierten Backendplan in APP Entwicklung. Bestehende native Teams bleiben lokal; Online-Teammitgliedschaft und neue Gesprächsfunktionen sind nicht aktiv und kein Bestandteil von 2202. E-Mail-Anbindung/Weiterleitung ist weiterhin nicht implementiert.

**Historischer APP-Stand (21. November 2026, durch 2202 oben abgelöst):** Build **2026112106 ist nach
frischer verifizierter Sicherung installiert und gestartet**, die installierte
Buildnummer bestätigt. **118 persistente Dateien sind bytegleich erhalten,
0 abweichend.** Der zuvor installierte Build 2105 ist beim physischen
Work-Einstieg abgestürzt; dieser Funktionstest ist ausdrücklich fehlgeschlagen.
Zwei echte Absturzberichte belegen einen Fehler der View-Hierarchie im
Fenstercover. Der enge UIView-Fix in 2106 ist gebaut und geprüft; die erneute
physische Gegenprobe **Work öffnen → zurück zu Smart ist vom Nutzer bestanden**;
der Übergang springt in beiden Richtungen und bleibt als Folgefehler offen. Installation
und Start sind kein Nachweis einer behobenen Work-Bedienung. Das gemeinsame
App-Serverpaket `f50875ac` bleibt READY auf `www.cinegenius.co`.

**Früherer Release-Abgleich (21. November, 13:10 Uhr Berlin; durch den aktuellen APP-Stand oben abgelöst):** Der gemeinsame
Serverstand `91a508d5` ist live und enthält das vollständige freigegebene App-Paket
`68930dd9` sowie die Korrektur der Firmen-Abschlusslinks. Die erneute Freigabe in
`68930dd9:AGENTS.md` ersetzt den früheren Stopp für dieses konkrete Paket.
Die neue iPhone-Installation und die tatsächliche Geräteabnahme bleiben offen.
Frühere Stopphinweise in den datierten Berichten unten beschreiben den damaligen
Stand. Push und produktive Shots sind dadurch weiterhin nicht aktiviert.
Release-Beleg: `/srv/cinegenius/handoffs/20261121-company-onboarding-link/receipt.json`;
App-Abgleich: `/srv/cinegenius/handoffs/20261121-app-company-onboarding-handoff/receipt.json`.

## Installation und aktueller Rahmen

**Neue Website-Abstimmung, native Übernahme offen (21.11.):** Homepage „Crew“ ohne
Neuregistrierungs-Vorrang; eigene Teilnahmeauswahl schon bei der Profileinrichtung
und später unter Privatsphäre. Gemeinsames Feld `show_in_home_crew` in
`/api/user-settings`; bestätigte Speicherung vor Profilveröffentlichung nötig.
Website/API und Migration sind seit 21.11., 16:12 Uhr Berlin, live (`5cafc814`).
Native Übernahme und echte Geräteprüfung bleiben offen.
Siehe [Vertrag und genaue Reichweite](home-crew-discretion.md).

| Thema | Belegter Stand |
| --- | --- |
| **iPhone-App** | **2026112202 installiert und gestartet**, Buildnummer bestätigt; frische Sieben-Ordner-Sicherung, 132 Dateien vor Erststart bytegleich/0 abweichend. 2105-Absturz und 2106-Gegenprobe bleiben historisch belegt. Physische UX-Abnahme von 2202 wegen Sprüngen und uneinheitlichem App-Rahmen nicht bestanden. Weitere App-Builds/Deploys/Installation bis Collagefreigabe angehalten; echte KI-Ergebnisse offen. |
| **App-Server** | **Veröffentlicht:** Folgepaket `f50875ac` mit Produktcommit `1d64033`; bestehende Website-Korrekturen erhalten. Deployment `dpl_5jrZxoEcYbHTWV3Wyz2t6EtMLWVV` READY einschließlich `www.cinegenius.co`; vollständiger Produktions-/TypeScript-Build bestanden, 17 Kataloge mit je 11319 Schlüsseln geprüft. Der Serverbeleg ist von nativer Installation und physischer Bedienprüfung getrennt. |
| **Native Navigation** | Ziel gemäß aktuellem App-Vertrag: **Shots · News · Smart · Projekte · Work**. Die gewöhnliche Website behält ihre eigene Navigation. |
| **Obere Aktionen** | Profil, Nachrichten, Suche und Menü; App-eigene Abstände und sichere Bedienung über Kopf-/Fußbereich. |
| **Erscheinungsbild** | Palette in 2202: Cement, Dark Sky, Pistachio, Cherry, Sand, Mauve, Black; Heller Stein erhalten. Tatsächliche 92/8-Karten, Masonry und ungleiche Bildhöhen vom Nutzer verworfen. Neue Zweispalten-Collage nach gewöhnlicher Website: feste Navyflächen, Crew kompakt mit Bild links/limefarbener Tätigkeit, Marktplatz 3:2, alle Smart-Bereiche und Listen. Erst Freigabe, dann nächster App-Build/Deploy/Installation. |
| **Weitere Plattformen / Veröffentlichung** | Kein aktueller Beleg für eine veröffentlichte Android-App, einen App-Store-Release oder eine eigenständige Desktop-App in dieser Bestandsaufnahme. iPad-/Mac-Kompatibilität je konkretem Build prüfen. |

## Entdecken und Community

| Bereich | Funktionen | Stand / Grenzen |
| --- | --- | --- |
| **Smart / Entdecken** | Crew, Marktplatz, Locations und Firmen gemeinsam auswählen; Kacheln, Liste und Karte/Liste | Zählerergänzung `b1d767a`: ausdrücklich geladene eindeutige Treffer, getrennte Kartenhinweise und „Alle anzeigen“. Aktueller App-Serverstand siehe Release-Abgleich oben; native Installation und Geräteprüfung separat belegen. Gemeinsame serverseitige **Admin-Beschränkung bleibt bestehen**; eine App-Navigation erteilt keine Suchrechte. WEB hat die kompakte gemeinsame Kartenvorschau veröffentlicht (keine gestreckten Leerflächen). |
| **Crew / Profile** | Personen, Tätigkeiten, Fähigkeiten, Ortsangaben, Bilder und Kontakt | Gemeinsame Website-Daten und aktuelle Sichtbarkeitsrechte; native Darstellung separat prüfen. WEB hat die bisher konstante Gesamtzahl bei Anbieterfiltern korrigiert und veröffentlicht: aktuelle gefilterte Auswahl, identisch zum Karten-Datensatz. Neue native Installation und Geräteabnahme bleiben offen. |
| **Marktplatz / Dienstleistungen / Fahrzeuge** | Angebote, Anbieter, Bilder, Anfragen und Filter | Gemeinsame Angebotsregeln; Website/API unterstützt seit 21.11. 155 Währungen (`ab74924d`), ohne Umrechnung. Native Anzeigen und Editoren separat abgleichen und auf dem Gerät prüfen. |
| **Locations** | Drehorte/Studios, Suche, Details und Karten | Gemeinsamer Zählerfix `822c27c` übernommen: gefilterte Gesamtzahl bleibt beim Kartenziehen stabil; fehlende Kartenpunkte über die Liste erreichbar. App-Beschriftung „gesamt“ in `b1d767a` vorbereitet. |
| **Firmen** | Profile, Leistungen, Teams und Angebote | Gemeinsame Firmen-/Personenrechte; versteckte persönliche Identitäten nicht über Firmen offenlegen. |
| **Filmtiere / Jobs / Schwarzes Brett** | Weitere bestehende CineGenius-Bereiche | Website-Bestand vorhanden; vollständige native Erreichbarkeit und Bedienung pro App-Build verifizieren. Keine zusätzliche fertige native Spezialanwendung behauptet. |
| **News** | Artikel, Themen, Technik, Länder, Veranstaltungen und Organisationen | Gemeinsame redaktionelle Daten: zentrale CineGenius Redaktion und drei Mexiko-/IMCINE-Beiträge sind auf der Website live. Eintrags-IDs erhalten; neue eigene News unter demselben Herausgeber. Native Anzeige/Navigation gesondert prüfen; kein Veröffentlichungsschlüssel in der App. |
| **Organisationen / Branchenpartner** | Verzeichnisse, Profile und Beiträge | Frühere Zählerergänzungen aus `b1d767a` mit künstlichen Daten geprüft; Geräteabnahme separat. WEB-Stand `34373818` seit 21.11. veröffentlicht und zusätzlich in vier echten Live-Browserkonfigurationen geprüft: öffentliche Beitragsfilter nach Land/Thema/Art/Originalquelle, Suche und Seiten, keine internen Daten. APP-Abgleich dokumentiert; native Umsetzung/Installation und echte Geräteprüfung nicht enthalten. [Vertrag](public-newsroom-browser.md). |
| **Projekte** | Öffentliche Projekte, Credits und eigene Mitwirkung | Gemeinsame Rechte und Daten. Öffentliche Projektprofile vom privaten Work-Projektarchiv unterscheiden. |
| **Shots** | Vorgesehene kurze Posts, 24 Stunden sichtbar, eigene Originale anschließend privat | Oberfläche und geschützter Servercode vorbereitet; **Veröffentlichung nicht aktiviert**. Kein laufender echter Posting-Dienst allein durch sichtbaren Tab. |
| **Karten** | Antippbare Einträge, Cluster, Karten-/Listenwechsel, fehlende Positionen erreichbar halten | Web-Zählerfix `822c27c` übernommen als `d7abae6` in separater App-Arbeit. Native Smart-/Organisationen-Ergänzungen `b1d767a` umgesetzt: 76 gezielte Tests und 36 Chromium-/WebKit-Fälle bestanden, 17 Sprachen. Noch nicht durch den Web-Livegang veröffentlicht; kein echter Geräte-/Kacheltest. |

## Konto, Kommunikation und Inhalte

| Bereich | Umfang | Stand / nächste Prüfung |
| --- | --- | --- |
| **Anmeldung / Einrichtung** | Gemeinsames Konto, wiederaufnehmbares Setup und passende Profilschritte | Gemeinsame Anmeldung und Rückkehrwege; echte Geräteabläufe beim aktuellen Build prüfen. Web-/Serverkorrektur Firmen-Abschlusslink am 21.11. als `91a508d5` veröffentlicht: `data.slug` zur Navigation, `data.id` bleibt Abschlusskennung; optionale private Wiederherstellung `completed.companySlug`. Alter ID-Link live geprüft. Siehe `company-onboarding-links.md`; native Prüfung separat. |
| **Profil / Einstellungen** | Identität, Haupt-/Nebentätigkeiten, Pronomen, Bilder, Sprache und Benachrichtigungen | Gemeinsame Verträge; native Felder und gespeicherte Werte synchron halten. |
| **Avatare / Cover** | Frei wählbare Darstellung, eigene Fotos, exklusive Motive und Besitzregeln | Web-Vertrag vorhanden. Native Auswahl und Bildnachschub nicht ohne konkreten Test als aktiviert melden; Tauschen bleibt geplant. |
| **Privatsphäre** | Öffentlich, Mitglieder, Freunde, Ghost und Orts-/Kartenrechte | Serverrechte gelten unverändert in der App. Geräte-/Zwischenspeicher dürfen frühere private Inhalte nicht wieder sichtbar machen. |
| **Nachrichten** | Einzel-/Gruppenchats, Bilder/Dokumente, Verlauf und Lesestatus | Gemeinsamer Nachrichtendienst; Gerätescrollen, Tastatur, große Anhänge und Rückkehr separat testen. |
| **Mitteilungen / Freunde / Homies** | Hinweise, Anfragen, bestätigte Kontakte und markierte Lieblingskontakte | Bestehender Kontaktvertrag; Homies sind Lieblingskontakte, keine zweite allgemeine Merkliste. |
| **Merkliste** | Gespeicherte Angebote und Profile | Gemeinsame aktuelle Berechtigungen; keine privaten Altvorschauen. |
| **Inserieren / Verwalten** | Eigene Angebote, Firmen, Organisationen, Bearbeiten und Status | Dieselben Freigaben wie im Web; App-eigene Formulare/Wege pro Build prüfen. |
| **Buchungen / Anfragen / Rechnungen** | Bestehende Vorgänge und Status | Gemeinsame Kontodaten; kein automatischer Zahlungsdienst als aktiv bestätigt. |
| **Hilfe / Support / Recht** | FAQ, Kontakt, Meldungen, Impressum, Datenschutz, AGB und Bildrechte | Gemeinsame Inhalte erreichbar halten; Konto- und externe Link-Rückkehr prüfen. |
| **Mitgestalten / Feedback** | Ländervertreter beantworten kurze Fragen und geben eigene Rückmeldungen; Markus bekommt gesammelte Ergebnisse | Website und gemeinsame Schnittstellen **seit 21.11. live** (`ab74924d`); isolierte Bedienprüfung bestanden. Native Einbindung beauftragt/abzustimmen, nicht als fertige App-Funktion behaupten. Gleiche privaten Gespräche und Zusammenfassungen verwenden. |

## Work / privater Arbeitsplatz

| Werkzeug | Ziel und vorhandene Grundlage | Stand / offene Grenze |
| --- | --- | --- |
| **Workspace** | Bestehende native Werkzeuge und private Projektarchive öffnen | Vorhandener nativer Bereich wird reaktiviert; Kontobindung und geschützte Rückkehr erhalten. |
| **Projekt-/Dokumentenarchiv** | Originale, Versionen und Zuordnungen über stabile IDs | Lokales Archiv ist **kein bestätigter Online-Teamdienst**. Keine alten Vorschauarchive still einem echten Konto zuordnen. |
| **Dispo-/PDF-Analyse** | Dokumente auswerten, Analysemodus auswählen/ändern und Quellenbezug erhalten | Ausbau im App-Auftrag. Aktueller Vertrag beschreibt Fragen zu bestätigten Zeiten/Orten einer ausgewählten analysierten Dispo. Vollständige Qualitätsprüfung und alle Modi nicht in dieser Übersicht neu bestätigt. |
| **Genie im Workspace** | Fragen im erlaubten Projekt-/Dokument-/Tageskontext, Sprache und Navigation | Quellenfragen bleiben flüchtig und ungeprüft; verändern oder verteilen nichts. Allgemeiner Chat über sämtliche Teams/Grundrisse noch nicht fertig. |
| **Sprachaktionen / Dispo ändern** | Etwa Mittagspause verschieben und Änderungen für Berechtigte bereitstellen | Gewünschter Ausbau. Eine tatsächlich an alle verteilte Änderung braucht Rechte, Bestätigung, Versionierung und einen echten Online-Teamdienst; hier nicht als aktiv belegt. |
| **Raumscanner / Grundrisse** | Native Erfassung mit passenden Gerätesensoren, private Projektzuordnung | App-eigener Ausbau; tatsächlicher Funktionsumfang und Geräteunterstützung bei APP prüfen. Kein Web-Scanner-Ersatz oder bestätigtes Messergebnis ohne Gerätetest. |
| **Sonnenplanung** | Location, Datum, Uhrzeit, Zeitzone und Sonnenverlauf | Bestätigte Produktvorgabe; aktueller Implementierungs-/Gerätestand noch zu verifizieren. |
| **Online-Teams / Zusammenarbeit** | Eigener Teamgesprächsverlauf, administrierte Kanäle, Sicht-/Beitritts-/Schreibrechte und eigener Beitritt/Austritt; gewöhnlicher oberer Eingang nur nach privater ausdrücklicher Wahl | Von Community getrennter Verlauf beauftragt. Backendplan in APP Entwicklung isoliert; bestehende native Teams bleiben lokal. Neue Mitgliedschafts-/Gesprächsfunktionen nicht aktiv und kein Bestandteil von 2202. |
| **Lernen aus Dokumenten** | Rückmeldungen zur Analysequalität nutzen | Kein pauschales Training mit privaten Dispos/E-Mails freigegeben oder nachgewiesen. Datenverwendung, Einwilligung und Löschung gesondert festlegen. |

## Gemeinsame Grundlagen und deaktivierte Dienste

| Thema | Stand / Regel |
| --- | --- |
| **Länderpriorisierung** | WEB veröffentlicht (`4d93523a`): Aufrufland vor Profil-Land, Gäste eingeschlossen; manuelle Auswahl bleibt maßgeblich. [Vertrag](country-first-discovery.md), 162 Tests und 32 simulierte Browserfälle. APP dokumentiert den Vertrag in `63867e4`, Funktionsübernahme und echte Geräteprüfung offen. `country=all` bei Organisationen/Brett nicht entfernen. Native Funktionsübernahme noch nicht veröffentlicht. |
| **Sprachen / Währungen** | 17 Web-Sprachkataloge vorhanden; native Texte separat vollständig halten. Währung und Sprache sind nicht automatisch das Land. 155 Währungen auf der veröffentlichten Website; `metadata.price_currency`, `crew.price_currency` und Buchungs-Snapshot übernehmen. Keine Umrechnung; native Anzeigen/Editoren noch abzugleichen. |
| **Push** | Code/Verträge vorbereitet, **nicht aktiviert**. Apple-Konfiguration, Dienstbetrieb und echter Empfang/Antippen/Abmelden-Test fehlen als Aktivierungsbeleg. |
| **Hintergrunddienste** | Kein laufender Dienst allein durch vorhandenen Worker-Code. Zeitplan, Rechte, Aktivierungsstatus und tatsächliche Verarbeitung gesondert belegen. |
| **Fotos / Dokumente / Datenschutz** | Aktuelle Rechte, kanonische Medienquelle, private Wiederherstellung, lokale Daten und Kontowechsel gemeinsam absichern. |
| **Geräteprüfung** | 320px-Browserprüfung ist kein iPhone-Test. iPhone, iPad, große Schrift, Tastatur, sichere Bildschirmränder, Zurück und unterbrochene Aktionen separat dokumentieren. |

## Nächste Schritte und Pflege

1. Den veröffentlichten gemeinsamen Serverstand `91a508d5` einschließlich App `68930dd9` erhalten. Die erneute Freigabe gilt für dieses geprüfte Paket; Installation und echte Bedienungsnachweise separat mit APP nachführen.
2. Installierten Build 2026112007 mit dem tatsächlichen Serverstand auf dem Gerät prüfen, insbesondere Smart, Work und den Wechsel zur Community; Ergebnisse von Browserprüfungen unterscheiden. Vier Farbvorlagen in APP abstimmen, erst nach Auswahl umsetzen.
3. Geprüfte native Zählerergänzungen `b1d767a` und `38d87bb` separat mit dem aktuellen App-Release abstimmen; Veröffentlichung und echte Geräteprüfung bleiben offen.
4. Länderpriorisierung sowie Feedback-/Währungsfunktionen aus [dem gemeinsamen Vertrag](international-currency-feedback.md) mit dem aktuellen App-Stand abgleichen. Echte Geräteprüfung bleibt offen.
5. Work-Funktionsstand mit APP konkretisieren; unbelegte Teilfunktionen als offen führen.
6. Die veröffentlichte CineGenius Redaktion auf dem tatsächlichen App-Build prüfen: bisherige Eintrags-IDs/Bilder/Länder erhalten, alte Links funktionieren, zentrale Organisation und Quellenverweise prüfen. 17 Bestandsbeiträge plus ein echter maschinell geprüfter Artikel sind live. Native News-Verträge bleiben erhalten; kein neuer App-Release, keine Maschinenrechte im Client. Details und Grenzen im Redaktionsabgleich der Website-Übersicht.

**Zähler-Prüfbeleg (20.11.):** `/srv/cinegenius/handoffs/20261120-app-map-counts/receipt.json`, Stand `38d87bb437dec53d0fa4d0c01eded451ebd39d8d`: 76 Regressionen, 36 Browserfälle, 17 Sprachen, TypeScript und vollständiger Build bestanden. Browserprüfungen nutzen künstliche Daten und Kartenereignisse; kein echter Geräte-/Anmeldungs-/Kartenkacheltest. Native Ergänzungen noch nicht veröffentlicht.

**Pflege:** APP Entwicklung ergänzt bei jeder App-Änderung den betroffenen Bereich mit Datum, Build/Commit, Prüfbeleg, Aktivierung und offenen Grenzen. WEB CODEX hält gemeinsame Schnittstellen in beiden Übersichten gleich. Änderungen an einer App-Oberfläche gelten nicht automatisch für die Website. Keine automatische Hintergrundprüfung wird durch diese Dokumentation eingerichtet.

**Belege:** [aktueller App-Vertrag](design/app-current-20261119.md), [App-Server](app-server-release-20261119.md), [native Smart-Ansicht](native-smart-discovery.md), [Freunde/Homies](native-friends-contract.md), [Push](native-push.md), [Shots](shots-ephemeral.md), [Hintergrunddienste](app-background-workers.md), [App-Produktvorgaben](app-product-flows.md). Ältere Navigations- und Smart-Freigaben in diesen Berichten sind durch neuere Betreiberentscheidungen ersetzt. Aktuelle Installations-/Release-Angaben stammen aus der APP-Abstimmung vom 20.11.2026; ein eigener Gerätezugriff dieses Website-Auftrags fand nicht statt.

**Homepage-Crew-Rotation:** 24 Stunden Vorrang für neue Profile, danach alle 15 Minuten wechselnde Mischung auch älterer Mitglieder; Website veröffentlicht; ursprünglicher Entwurf `f6b45be5`, 48 gezielte Tests bestanden. Native Verzeichnis-Sortierung und Release-Halt unverändert.

**Kompakte Kartenvorschau:** WEB `acd306e3` geprüft und im Websitepaket veröffentlicht. APP meldet Übernahme in `37f234a4`, gesicherter Prüfstand `ff3266c0`: 30 Chromium-/WebKit-Fälle plus zwei lange Listen, 68 Tests. Keine echte Geräteprüfung und keine Veröffentlichung. Release-Halt bleibt bestehen.

**Crew-Zähler-Nachtrag:** APP meldet den gefilterten gemeinsamen Crew-Zähler in `a40a2bc6`, Prüfstand `80726452`: 29 gezielte Tests und zehn Browserfälle. Noch nicht veröffentlicht; kein echter Gerätetest durch WEB.


**Website-Release (20.11.):** Länderpräferenz, gefilterte Zähler, kompakte Smart-Vorschau und 24-Stunden-Crew-Rotation sind als Websitepaket veröffentlicht. Der zusätzliche Randpin-Fokusfix ist Bestandteil der abschließenden Web-Abnahme. Keine Veröffentlichung der zurückgehaltenen nativen Smart/Work-Änderungen; Web-Browsertests sind keine Geräteprüfung. Beleg und APP-Handoff: `/srv/cinegenius/handoffs/20261120-country-first-release/`.

**Redaktionsfreigabe (20.11.):** Website/API unter einem zentralen Herausgeber veröffentlicht; Länderfilter behalten drei Mexiko-Beiträge. Aktive stündliche Recherche mit separatem Publisher; ohne automatische Fotos oder Nutzungslernfeed. Browserprüfungen ersetzen keine native Prüfung. Handoff und tatsächlicher Übermittlungsstatus: `/srv/cinegenius/handoffs/20261120-newsroom-release/`.

**Übergabe Internationalisierung (21.11.):** Website und gemeinsame Schnittstellen veröffentlicht (`ab74924d`), Buchungs-Währungsmigration angewandt und geprüft. Vertrag `international-currency-feedback.md`, aktueller Release-Beleg `/srv/cinegenius/handoffs/20261121-international-release/`. APP Entwicklung wurde über den funktionierenden Chat erreicht. Kein echter App-/KI-Test behauptet.

## News-Erweiterung · 21. November 2026

**Live auf der Website:** Galerien mit bis zu acht geschützten Bildern, sichtbaren
Urheber-/Lizenz-/Archivnachweisen und unveränderten Originalen. Die automatische
Bildauswahl ist nach echtem privaten Upload, geprüftem Derivat und öffentlichem
Artikeltest aktiviert. Der Ablaufdienst prüft eigene Veröffentlichungen; belegte
Altimporte werden nur mit ihrer gesonderten Berechtigung ausgeblendet.

**Datenschutz und Statistik:** Artikelbeobachtungen erfordern die erneuerte
Einwilligung; bestehende Ablehnungen bleiben wirksam. Der private Lernfeed bleibt
ohne PostHog-Lesezugang ausdrücklich unverfügbar. Keine künstlichen Leserzahlen
und kein behauptetes Lernen ohne Daten.

**Geprüft:** Öffentliche Website in vier Browsergrößen (320/390/768/1440 px),
Deutsch/Spanisch und mit drei Mexiko-Artikeln. Echte mobile Bildansicht mit Quelle,
Lizenz und Archivjahr; 17 Sprachen in den isolierten Galerie-/Editor-Prüfungen.
Der zusätzliche Übersetzungsfix `a44cdec2` ist live: 92 Prüfungen, Scrolltest auf
Handy und Laptop sowie echte deutsche/spanische Übersetzungen bestanden.
Festivalname/Archivdatum stimmen, Titel, Kurzfassung, Caption und Volltext werden
übersetzt; Scrollen benötigt nur eine Artikelanfrage. Originale bleiben unverändert.
Das ist keine vollständige menschliche Sprachabnahme aller dynamischen KI-Texte.

**Noch offen:** PostHog-Lesezugang, native Abnahme und Beobachtung des ersten
regulären Bildlaufs. Der iPhone-Simulator erreichte noch keine bedienbare App;
Browserprüfungen ersetzen diese Abnahme nicht. Smart-/Work-App-Halt bleibt erhalten.

Währungen und Ländervertreter-Feedback sind seit 21.11. auf der Website
veröffentlicht (`ab74924d`). Die native Übernahme bleibt getrennt offen.
Der gemeinsame Stand bestand 166 gezielte Prüfungen und den vollständigen Build;
der News-Übersetzungsfix anschließend ebenfalls. Keine Summierung wiederholter Tests.

Verträge: [News-Galerie und Nutzung](news-gallery-readership.md),
[Internationaler Ausbau](international-currency-feedback.md),
[Gemeinsamer Prüfstand](international-news-release.md).
Aktueller Livebeleg: `/srv/cinegenius/handoffs/20261121-news-gallery-release/`.

**App-Stand:** Die genannten Veröffentlichungen betreffen Website und gemeinsame
Schnittstellen. Die native Oberfläche, Installation und Geräteprüfung bleiben
eigenständige APP-Arbeit. Das Handoff enthält geprüfte Commits und offene Grenzen;
die frühere Chat-Störung ist behoben, die aktuelle Übergabe erfolgt an APP Entwicklung.

## Homepage-Newsfotos · Web-Vertrag vom 21. November 2026

Website-Commit `1aa844cc7321218f7313e3a29adc95bc7edccff0` ist veröffentlicht und
in vier öffentlichen Browserkonfigurationen geprüft. Artikelvorschauen verwenden
das vorhandene Titelbild oder das erste gültige Galeriebild, ohne leere Bildfläche
und ohne ein Herausgeberlogo als Ersatz. Bekannte Urheber/Lizenzen und vollständige
Artikelverweise bleiben erhalten. Geschützte Bilder laufen weiterhin durch die
vorhandene Rechteprüfung; keine neue Datenbankmigration oder zusätzliche API.

APP übernimmt dieses Darstellungsprinzip in die eigene Oberfläche und prüft es
auf dem tatsächlichen Gerät. Ein mobiler Website-Browsertest ist kein nativer
App-Nachweis; der bestehende Smart-/Work-Veröffentlichungshalt bleibt erhalten.
Geprüfter Stand und Livebelege:
`/srv/cinegenius/handoffs/20261121-home-news-photos/`.

## Währungen und Mitgestalten veröffentlicht · 21. November 2026

Website-Quellstand `ab74924dd659454d1d0746c535c514c70251e62a` ist über den bewachten
Releaseweg veröffentlicht. Produktionsalias `www.cinegenius.co` zeigt auf
`dpl_BuCRJ3WyFFrfnKjSYfoKP9t1MBz3` (READY). 176 gezielte Tests, TypeScript, Lint,
17 Sprachkataloge und vier kontrollierte WebKit-Bedienkonfigurationen bestanden.
155 Währungen ohne Umrechnung; private, bestätigte Ländervertreter-Berichte unter
`/mitgestalten`, Admin-Sammlung unter `/mitgestalten/koordination`.
Die Buchungs-Währungsmigration ist mit unveränderten Altbeträgen und Rechten geprüft.
Aktueller Abschluss-/Livebeleg: `/srv/cinegenius/handoffs/20261121-international-release/receipt.json`.
Echter angemeldeter KI-/Versandtest und native Umsetzung/Geräteabnahme bleiben offen.
Kein weiterer News-Runtime- oder nativer Smart-/Work-Livegang ist darin enthalten.

**APP-Newsfotos-Abgleich (Rückmeldung APP, 21.11.):** Produktstand `144059cb`,
mit Abschlussdokumentation `77ed339a` gesichert und gepusht. 50 gezielte Tests,
33 Browserfälle, vier Bildfehlerfälle und vollständiger Build bestanden.
Dies ist ein separater geprüfter App-Quellstand, keine neue Installation oder
Veröffentlichung. Aktuelle Website enthält das Homepage-Verhalten bereits seit
`1aa844cc`; ältere App-Dateien/Kataloge nicht darüberkopieren. Echte Geräteprüfung
bleibt separat. Beleg: `/srv/cinegenius/handoffs/20261121-app-home-news-photos/receipt.json`.

**Live-Nachbesserung:** Frühe lokalisierte Ablehnungen bei Anmeldung, Adminrechten,
Herkunftsprüfung und Kontingent sind nun ebenfalls ausdrücklich privat und
nicht zwischenspeicherbar. 52 gezielte Folgeprüfungen und erneuter Produktionsbuild
bestanden; Berechtigungen unverändert. Die ursprüngliche abgewiesene Gastantwort
enthielt nur den Fehlertext, keine privaten Feedbackdaten.

## Internationaler APP-Abgleich bestätigt · 21. November 2026

APP hat den veröffentlichten Web-Vertrag `ab74924d` abgeglichen und den Stand
`b0c1ea5dbe8d55ba12e703847f0c3c05f335820e` sauber auf
`codex/app-international-handoff-20261121` gesichert. Der einzelne Proxy-Fix
`67cc599d` übernimmt die privaten, nicht speicherbaren frühen Fehlerantworten.
37 gezielte Prüfungen über 17 Sprachen sowie Lint bestanden. Native Quellen und
Sprachkataloge unverändert; kein neuer Gesamtbuild, Browser- oder Gerätetest.

Die ältere App-Basis enthält weiterhin feste EUR-Anzeigen und noch keine neuen
Buchungs-Snapshots oder Mitgestalten-Handler. Bei der Integration aktuellen
`main` als gemeinsame Funktionsbasis verwenden und nur geprüfte native Deltas
erhalten. Keine ältere vollständige Proxy- oder Swift-Datei darüberkopieren.
Die Buchungs-Währungsmigration ist bereits angewandt; keine erneute Ausführung.

Offen: native Preisfelder und Editor-Entwürfe, Filter und Währungsanzeige,
409-Neubestätigung mit erhaltenen Terminen/Notizen, private Feedbackwege,
Kontowechsel und echtes Zurück-Navigieren. Angemeldeter KI-/Versandtest und
iPhone-/Mac-Abnahme bleiben separat. Kein App-Livegang und keine Installation;
Smart-/Work-Halt sowie Push-/Shots- und Prüfagent-Status unverändert.
Beleg: `/srv/cinegenius/handoffs/20261121-app-international-handoff/receipt.json`.

**Web-Einstieg Mitgestalten (21.11., Website live):** Im persönlichen Website-Bereich ist
„Mitgestalten“ jetzt eine gleichwertige Menüzeile vor „Einstellungen“. Bestehendes Ziel
und API-/Privatsphäre-Verträge unverändert. Native Übernahme und Geräteabnahme
bleiben APP-Aufgabe; die Website-Menüprüfung ist kein nativer Nachweis.
Beleg: `/srv/cinegenius/handoffs/20261121-feedback-entry/receipt.json`.

**App-Veröffentlichung angehalten:** Markus hat ausdrücklich klargestellt, dass
der Stopp nur die App betrifft. Die Website-Korrektur `bb26a335` ist freigegeben
und veröffentlicht. Neu vorbereitete native Änderungen und eine neue
iPhone-Installation warten weiterhin auf die nächste ausdrückliche Freigabe.

**Mitgestalten-Dialog (21.11.):** Kurze Frage, Antwort des Mitglieds, direkt die
nächste Frage – ohne Dankesfloskeln, Bestätigung oder Zusammenfassung. Die
serverseitige Vorgabe nutzt weiterhin die gewählte Sprache; alte private
Verläufe und Entwürfe bleiben erhalten. Website-Nachweis/Veröffentlichungsstatus:
`/srv/cinegenius/handoffs/20261121-feedback-brief/receipt.json`. App-Veröffentlichung
bleibt angehalten; kein nativer Gerätenachweis.

## Redaktionsverwaltung · Web-Vertrag vom 21. November 2026

Website-Entwurf mit gemeinsamem privaten Beitragsbrowser und zwei geprüften
API-Einstiegen. Land/Thema/Originalquelle/Herausgeber/Status bleiben getrennt,
Zahlen stammen aus derselben berechtigten Menge wie die Liste. 17 Web-Sprachen;
keine Migration und keine neuen Rechte. Web-Schnittstellen aus `69f4be8f` sind seit
21. November veröffentlicht. Native Übernahme, Installation und Geräteabnahme
sind nicht erfolgt; App-Stopp erhalten. Kein echter angemeldeter Live-Gerätetest.
[Web-Vertrag und Prüfgrenzen](organization-entry-browser.md).


### Lokale native Smart-Kartenkorrektur — 21.11.2026

Karte/Liste synchronisiert den Ausschnitt nun nach abgeschlossenem Zoomen und
Verschieben. Ungeclippten berechtigten Kartenpool erhalten, Liste getrennt filtern;
Herauszoomen aus einem leeren Ausschnitt stellt die geladenen Treffer wieder her.
Fehlende/ungültige Kartenpositionen bleiben separat aufklappbar und zählen nicht
als Ausschnittstreffer. Website behält explizites Anwenden. 87 gezielte Tests,
57 isolierte Chromium-/WebKit-Interaktionschecks und ESLint bestanden; große
TypeScriptprüfung nach lokalem Heap-Abbruch im gemeinsamen Releasebuild offen.
Lokaler Quellstand, noch kein zusätzlicher Live-/Installationsnachweis.
Siehe [Smart-Vertrag](smart-discovery.md#native-viewport-synchronization--21-november-2026)
und App-Arbeitsordner `work/native-smart-viewport-fix-20261121/`.


### Folgekorrekturen aus dem iPhone-Durchlauf — 21. November 2026

Die folgenden Meldungen erhalten die schrittweisen früheren Zwischenstände. Aussagen zu laufendem Build, ausstehendem Review oder installiertem 2104/2105 werden durch den aktuellen APP-Stand 2106 am Ende dieses Dokuments ersetzt. Der nachträglich physisch festgestellte Work-Absturz in 2105 bleibt als fehlgeschlagene Prüfung dokumentiert; Work öffnen und Smart-Rückkehr mit 2106 sind inzwischen vom Nutzer bestätigt; Flüssigkeit bleibt offen.

- Markus hat die ruhigeren Smart-Bereichsflächen aus der Vorschau bestätigt: neutrale Ränder/Flächen/Titel, kleine Kategoriezeichen farbig; Auswahlbuttons und Kartenfarben bleiben erhalten. Lokal zehn Browserfälle (sieben dunkle Paletten, Heller Stein, gewöhnliche Website) geprüft. Release-Nachweis folgt nach Quellenabgleich.
- Native Work-Folgefassung: gleichmäßigerer Übergang, gültiges Projekte-Symbol, gemeinsame Hell-/Dunkeldarstellung der Modals und X zum Schließen, tatsächliches gewähltes Gewerk in der Arbeitsbeginn-Zeile sowie erweiterte Genie-Bewegungsfläche. Quellprüfung ist kein Gerätebeleg; Build2104 ist weiterhin der zuletzt installierte Stand.
- Die Teams-Vorschau wurde ausdrücklich bestätigt: Team öffnen → Mitglieder, Planung und eigene Ordner auf einer Seite; Planung als Liste. Lokale Umsetzung läuft, bestehende Team-/Dokumentdaten bleiben erhalten. Das ist keine aktivierte Online-Zusammenarbeit.
- Die begrenzte private Genie-Teststrecke ist am 21. November um15:59Berlin abgelaufen (fünf verbuchte Anfragen, kein neues Kontingent/keine automatische Verlängerung). Drei echte Phone-Requests dauerten innerhalb der Testverbindung9,834–10,789Sekunden; native Import-/Anzeigezeiten sind darin nicht enthalten. Kein Beleg für eine bestimmte Modellzeit.

- Native Community-Genie kann jetzt im ganzen sicheren Bildschirmbereich bewegt werden; das X wandert am oberen Rand nach unten. Header und untere Navigation bleiben außerhalb des kleinen Symbols bedienbar. Lokal21 Geometrie-/Flug-/Lifecycle-Tests und26 echte Chromium/WebKit-Prüfungen bestanden. Gewöhnliche Website-Abstände bleiben unverändert; iPhone-Nachweis und gemeinsame Buildprüfung folgen.

- Nach Markus’ Konkretisierung lokal umgesetzt: Systemordner und eigene Ordner umbenennen/sortieren, eigene Unterordner auch in Systemordnern, Teilbäume verschieben, Papierkorb und Wiederherstellung. Persönliche Ablage unter „Meins → Meine Dateien“ hat einen getrennten Kontobereich; bestehende Team-v1-Daten und Projektoriginale bleiben erhalten. Persönliche Dateizuordnung umfasst vorhandene projektbezogene Dispos/Pläne; die separate Grundrisssammlung bleibt erreichbar.73 echte Archivprüfungen,9 gezielte Node-Tests, isolierter SDK-Typcheck und PBX-Prüfung bestanden. Der vollständige2105-Build läuft; unabhängiger Review und physische Abnahme sind noch ausstehend. Keine Online-Teamfreigabe oder allgemeiner Dateiupload behauptet.

- Abschließender Karten-Review: kanonische Position gleicher Trefferidentitäten vor dem Ausschnittsfilter; keine Größenmessung/Bounds-Publikation der verborgenen Karte; Reset-Fit erst bei sichtbarer positiver Größe. Ein später Wechsel zur nativen Darstellung tauscht nur die nötige Resize-Instanz, normale Listenwechsel erhalten die Karte. Alte Instanzcallbacks werden verworfen.90 gezielte Tests und80 echte Chromium/WebKit-Prüfungen bestanden. Die gemeinsame vollständige TypeScript-Prüfung erfolgt im kontrollierten Releasebuild.


### Veröffentlichungs- und Buildnachweis — 21. November 2026, Folgepaket

Server-/App-Webansichten veröffentlicht aus `f50875acb348ca6d4b1b1a3bb9f33b9717704277` (Produktcommit `1d64033`, bestehende Website-Korrekturen `5cafc814`/`a880a260` erhalten). Guarded Production-Deploy erfolgreich; vollständiger Next-Build und TypeScript-Prüfung bestanden. Deployment `dpl_5jrZxoEcYbHTWV3Wyz2t6EtMLWVV` ist READY und den bestehenden sechs Aliasen einschließlich `www.cinegenius.co` zugewiesen.17 Kataloge/11319 Schlüssel geprüft. Die Kartenliste folgt jetzt im nativen Modus Zoom/Pan; gewöhnliche Website weiter mit expliziter Ausschnittsübernahme. Ruhige Bereichsflächen und frei beweglicher Community-Genie sind Teil dieses Serverpakets.

Native Work-Fassung `2026112105` vollständig gebaut, signiert und als unveränderte Kopie gesichert:346 Buildinputs,44 öffentliche Ressourcen und9 native Kataloge mit1876 Schlüsseln verifiziert. Sie enthält die Modaldarstellung/X-Korrekturen, den Übergang, das Projekte-Symbol, tatsächliches Gewerk in der Zeitleiste, die erweiterte Work-Genie-Fläche sowie Team-/persönliche Ordner.79 tatsächliche Archivprüfungen einschließlich Move-Zielfilter und unabhängiger Speicher-/Quellreview bestanden. Lokale PDF-Wiederimporte sparen eine erneute Textextraktion; die gemessene eigentliche Analyseverbindung wurde dadurch nicht als beschleunigt nachgewiesen.

Früherer Installationszwischenstand vor dem nachfolgenden Erfolgsbeleg: `2026112104` war installiert, das iPhone meldete eine Sperre; frische Sicherung und Übertragung von 2105 waren noch ausstehend. Dieser Zwischenstand ist durch den Installationsnachweis unten abgelöst. Die physische Bedienprüfung bleibt offen. Es wurde kein neues KI-Testkontingent und kein TestFlight-Build veröffentlicht. Die vorherige begrenzte KI-Testverbindung ist abgelaufen. Team-/persönliche Ordner sind weiterhin lokale Ablagen mit vorhandenen Projekt-Dispo-/Planreferenzen; Online-Mitglieder und allgemeiner Dateiupload sind nicht aktiviert.

Prüfbelege im App-Arbeitsauftrag: `work/native-ui-followup-20261121/{production-release.safe.json,native-candidate-2026112105.safe.json,CHECKPOINT.safe.json}`, zusätzlich die referenzierten Karten-/Genie-/Modal-/Ordnerprüfungen. Dieser spätere Dokumentationsstand ändert den bereitgestellten Produktcode nicht.


### Installationsnachweis 2026112105 — historischer Stand mit fehlgeschlagenem Work-Einstieg

Nach erneuter Entsperrbestätigung wurde die frische Sicherung verifiziert und
**Build `2026112105` installiert und gestartet**. Der Erfolgsbeleg bestätigt die
installierte Buildnummer sowie **118 geprüfte persistente Dateien, bytegleich
erhalten; 0 abweichende Dateien**. Originaldaten wurden nicht zurückgesetzt.
Der signierte Build- und Inventarbeleg umfasst **346 Buildinputs, 44 öffentliche
Ressourcen und 9 native Kataloge mit jeweils 1876 Schlüsseln**. Die frühere
Warteposition auf eine iPhone-Entsperrung und der Gerätestand 2104 sind abgelöst.

Nachgewiesen waren Installation, Start und Datenerhalt. **Die anschließende
physische Prüfung des Work-Einstiegs ist fehlgeschlagen:** Markus meldete, dass
die App beim Öffnen von Work beendet wird. Zwei echte IPS-Berichte aus Build
2105 bestätigen den Absturz. Damit ist 2105 trotz erfolgreicher Installation
nicht als funktional abgenommen zu bewerten. Weitere Bedienprüfungen bleiben
offen; Ursache, Korrektur und Stand 2106 folgen unten.
Der begrenzte KI-Testzugang bleibt abgelaufen; kein neues Kontingent, kein
TestFlight-Upload und keine neuen Online-Teamfunktionen sind dadurch aktiviert.

Erfolgsbeleg im App-Arbeitsauftrag:
`work/native-ui-followup-20261121/ui-install.safe.json`
(`UI_FOLLOWUP_INSTALLED_AND_LAUNCHED_DATA_VERIFIED`). Signatur und Buildinventar:
`work/native-ui-followup-20261121/native-candidate-2026112105.safe.json`;
Serverstand: `work/native-ui-followup-20261121/production-release.safe.json`.
Der Geräte-Installer veröffentlicht keinen Servercode; das zuvor belegte
App-Serverpaket bleibt live. Diese Ergänzung ändert ausschließlich Dokumentation.


### Historischer APP-Stand — 2026112106, damalige Work-Gegenprobe offen

**2105-Fehler belegt:** Zwei echte IPS-Absturzberichte wurden mit dem passenden
2105-Binary und `atos` symbolisiert. Beide zeigen `SIGABRT` in
`CineGeniusWorkHandoff.install()`, `WorkplaceEntry.swift:69`. Ein
`UIHostingController` war als Child des Owners eingebunden, seine View jedoch
über das Fenstercover außerhalb von `owner.view` in das `UIWindow` eingefügt.
Die UIKit-Hierarchieprüfung löste eine Exception aus. Der physische
Work-Einstieg in 2105 bleibt ausdrücklich als fehlgeschlagen dokumentiert.

**Enger Fix und geprüfter Build:** In nur einer Buildquelle,
`WorkplaceEntry.swift`, wurde dieser Hosting-Controller-Zweig durch eine reine
`UIView`-Basisfläche im kurzen Fensterübergang ersetzt. Bestehende Schutz- und
Datenfunktionen blieben erhalten. SDK-Typprüfung, 81 mobile Tests, unabhängiger
Review und vollständiger nativer Build bestanden. Das Inventar bestätigt
44 öffentliche Ressourcen und 9 native Kataloge mit je 1876 Schlüsseln.

**2106 installiert:** Nach frischer verifizierter Sicherung der sieben
bestehenden Datenordner wurde Build `2026112106` installiert und gestartet;
die installierte Buildnummer ist bestätigt. Erneut sind **118 persistente
Dateien bytegleich erhalten, 0 abweichend**. Dieser Installationsbeleg ersetzt
2105 als aktuellen Gerätestand, bestätigt jedoch noch keinen erfolgreichen
Work-Einstieg auf dem iPhone.

**Offen:** Markus’ erneute physische Gegenprobe „Work öffnen → zurück zu Smart“
sowie die weitere Prüfung von Wechselqualität, Modals und Meins-/Teamordnern.
Markus hat inzwischen „Work öffnet sich, zurück zu Smart klappt“ bestätigt. Ein flüssiger Übergang in beiden Richtungen bleibt offen. Der begrenzte
KI-Testzugang bleibt abgelaufen; kein Provideraufruf, Kontingent-Reset,
TestFlight-Upload oder neuer Produktdeploy gehört zu dieser Dokumentationsrunde.

Belege im App-Arbeitsauftrag:
`work/native-work-crash-20261121/{ui-install.safe.json,CHECKPOINT.safe.json}`.
Checkpoint: `NATIVE2106_PHYSICAL_WORK_ENTRY_RETURN_PASSED_SMOOTHNESS_OPEN`;
Installation: `UI_FOLLOWUP_INSTALLED_AND_LAUNCHED_DATA_VERIFIED`.

## Historische Vorbereitung der App-Folgefassung – 22. November 2026

Die folgende Liste erhält den damaligen Vorbereitungsstand. Veröffentlichung und Installation sind durch den aktuellen 2202-Checkpoint oben abgelöst; die dort genannten offenen Bedienprüfungen und Erweiterungsgrenzen bleiben maßgeblich.

- Work-Übergang: UIKit-eigene Einblendung, direkte Rückkehr zur unveränderten Seite, echte Zielnavigation wartet auf den stabilen App-Rahmen. Untere Leiste erhält zusätzlichen Inhaltsabstand; oben rechts nur Hell/Dunkel. Lokale SDK-/Vertragstests bestanden; neue physische Prüfung offen.
- Nachrichten: Gespräche im aufgeklappten Bereich, Homies/Kollegen/Gruppen/Mitteilungen per Tippen und Wischen, vorhandener Composer und Gruppenanlage erhalten. Entwurfsschutz und gemeinsame Scrollsperren geprüft. 158 gezielte Tests, kleine echte Touch-/Keyboard-Browserfixture bestanden; gewöhnliche Websitepfade erhalten. Team-Kurzeinstieg zeigt die existierende allgemeine Gruppenliste, kein automatischer Teamchat.
- Darstellung: durchgehende App-Hintergründe, News-Lichtkontrast, gerundetes Menü unten, gemeinsame Glasflächen/Genie, transparenter Einstellungsbalken und Angebotsknopf, Jobs im App-Menü und Projekte in der Inseratauswahl. Neueste ausdrückliche Korrektur: einzelne Smart-Karten deckend mit 92 % Hintergrund-/8 % Textfarbe; große Bereichsfläche transparent. Randlose Fotos in natürlicher Proportion ohne Beschnitt, drei Crewspalten und vollständiger Textumbruch erhalten. 19 Browserfälle und neue Collage bestanden/erstellt; lokaler Checkpoint und unveränderte Website siehe oben. Veröffentlichung und Geräteabnahme offen.
- Palette: ausschließlich sichtbare Namen in Englisch: **Cement, Dark Sky, Pistachio, Cherry, Sand, Mauve, Black**. Terracotta entfällt; originales Mauve wird ausdrücklich auswählbar. Stable IDs bleiben bis auf den ersetzten Terracotta-Slot erhalten. Quellen und Kataloge geändert, noch kein neuer Gerätebeleg.
- Organisationen: echter nativer Clientabsturz reproduziert (`Intl.DisplayNames.of` bei leerem Land), öffentliche Zeilen mit unbekanntem Land bleiben nach Korrektur erhalten. Lokaler Browserabschluss noch offen.
- Planeditor: sechs direkt erreichbare Kategorien, ein alphabetisches Dropdown mit allen 34 vorhandenen Bauteilarten; Quellkatalog, Originale, Undo und Speicherung erhalten. SDK und gezielte Tests bestanden.
- Persönliche KI: Nutzer hat bisherigen Zugang, dauerhafte Testumgebung und **kein monatliches App-Limit** ausdrücklich beauftragt. Neuer streng einzelkonto-/sitzungsgebundener Serverpfad ohne Testablauf/Gesamtzähler implementiert; Schlüssel bleibt serverseitig, kein LAN-/Mac-Zwang. Keine Aktivierung, kein echter Provider-Smoke, kein neuer Gerätebeleg. Bestehende Providergrenzen bleiben. Alter Drehbuch-Analyze-Endpunkt ist ausdrücklich unavailable; siehe `native-personal-genie-test.md`.
- E-Mail: Postfachverbindung und Weiterleitungsadresse sind Fragen/Vorschlag, **noch nicht implementiert oder aktiviert**. TestFlight bleibt eigener offener Auftrag.

Nachweise liegen im lokalen App-Auftrag unter `work/app-unified-followup-20261121`, `native-inbox-panel-20261121`, `native-work-smooth-handoff-20261121`, `native-plan-editor-catalog-20261121`, `native-palette-mauve-20261121` und `persistent-personal-genie-20261121`. Erst gemeinsame Quelle einfrieren, vollständig bauen, via GitHub Desktop veröffentlichen und anschließend frisch gesichert installieren; niemals Zwischenstand als bereits auf dem iPhone behaupten.

## Profileinrichtung · 23. November 2026 · geprüfte Korrektur

Zusatztätigkeit auch bei vier Berufen freiwillig; keine automatische Zuordnung.
Fehlende Haupttätigkeit wird beim Abschluss übersetzt erklärt und direkt fokussiert.
Foto/Cover/Vorstellungstext freiwillig, private Entwürfe und alle Berufe bleiben erhalten.
43 gezielte Prüfungen, TypeScript, 17 Sprachkataloge und Produktionsbuild bestanden.
Live bestätigt: `11d96803f588d97730ce2b56e9c7d610f8183b2d`, Deployment
`dpl_ELjNZCnqDr49igrf8tY9nSvWjih7`, `www.cinegenius.co` am 23.11.2026.
Kein erneuter Abschluss mit einem betroffenen Mitgliedskonto und keine physische
App-Abnahme behauptet. Beleg:
`/srv/cinegenius/handoffs/20261123-verification-check/profile-release-receipt.json`. Vertrag:
[Berufsauswahl](profile-occupation-focus.md).

## Verifizierungsanzeige · 23. November 2026 · Quellkandidat

Aktueller bestätigter Status auf allen drei Profilansichten, Crew-Liste/Karten und
Suche sichtbar; Adminfehler bleiben im offenen Entscheidungsformular. Bestehende
atomare Rechte-/Statusregeln erhalten. 68 API-/Datenbank-/Suchprüfungen, 10 weitere
Regressionen, 18 Profil- und drei Admin-Browserfälle bestanden. Keine realen
Mitglieder geändert. Noch nicht veröffentlicht; native Geräteabnahme offen.
[Details und Grenzen](verification-display-20261123.md).

## Bildreserve · 23. November 2026 · Quellkandidat

24 gewählte Menschen-/Tierstilrichtungen und günstigere Batch-Erzeugung vorbereitet.
Vorhandene Profilbilder bleiben erhalten; Auswahl weiterhin freiwillig und frei
gemischt. Bis zu 24 Stunden Verarbeitung im Hintergrund, ohne den Profilabschluss
aufzuhalten. Modell und unabhängige Prüfung bleiben. Neue private Migration vor
Livegang nötig; noch nicht aktiviert. Zehn neue lokale Batch-/Datenbankprüfungen
bestanden; echte Erzeugung und Kostenmessung offen.
[Bestand/Stile](profile-art-stock.md) · [Batch-Vertrag](profile-art-batch.md).


## 13 December 2026 — Work presentation live; Build39 in TestFlight

The validated Work reader now shares existing app materials and transparent host canvas without repeated inner branding; light drawing hints retain dark ink. Native 1.0 (39), including direct project entry, Files & Tools and guarded return/photo/Genie fixes, is processed by Apple and shown as “Im Test” for CineGenius Intern, Mathias and Molo. Local APP Safari readback at 16:23:07 Berlin confirmed exactly these three existing groups and three invitations; server completion receipts are hash-verified. The original account-selection failure is preserved separately from the successful bound recovery. Native files/formats and 75 RoomScannerCore sources remain; no new testers/groups, public App Store submission or installation. Physical device acceptance is open. [Evidence](test-reports/native-work-presentation-2026-12-13.md).

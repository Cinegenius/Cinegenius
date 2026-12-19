# Produktionsbilder: Recherche und eng begrenzte Ergänzung

Stand: 19. Dezember 2026. Markus beauftragt die Übernahme rechtlich nutzbarer Filmplakate bzw. Bilder für vorhandene Produktionen.

## Aktuelle Korrektur

Markus hat das Kalev-Setfoto als unpassendes Titelbild zurückgewiesen. Unsere Cover- und Galerieergänzung wurde am 19. Dezember 2026 um 11:08:47 UTC über denselben auditierten Projektweg zurückgenommen und der vorherige Medienfreigabestand wiederhergestellt. Alle 121 anderen Projekte sowie Filmdaten, Creator und Crew-Credit unverändert. Beide .co-Seiten liefern das Setfoto nicht mehr aus. Kein neues offizielles Filmplakat ist hinzugekommen. Die responsive Darstellung bleibt veröffentlicht. `cover-correction.safe.json` und `cover-correction-http.safe.json` im Belegordner dokumentieren die Korrektur; der folgende ursprüngliche Ablauf bleibt als Historie erhalten.

## Ergebnis

122 vorhandene Produktionen inventarisiert. 119 ohne gespeichertes Poster, drei Altbilder ohne dokumentierte Medienfreigabe. Keine vorhandenen Bilder gelöscht oder öffentlich freigeschaltet. 117 unterschiedliche Titel auf Wikimedia Commons gesucht, zusätzlich 22 alternative/originale Titel und ausgewählte offizielle Pressebedingungen geprüft. Keine Behauptung einer vollständigen weltweiten Rechteklärung.

Für **Kalev (2022), Ove Musting** ist ein konkret zugeordnetes Setfoto von **Aednikud.ee**, aufgenommen am 22. Mai 2021, unter **CC BY-SA 4.0** dokumentiert. Die Erlaubnis umfasst kommerzielle Verwendung bei Einhaltung von Namensnennung, Lizenz-/Quellenangabe und Änderungshinweis. Es handelt sich ausdrücklich nicht um ein offizielles Filmplakat. Keine werbliche Empfehlung durch die abgebildeten Personen behauptet.

- Quelle: https://commons.wikimedia.org/wiki/File:KALEV_v%C3%B5te.jpg
- Gesicherte Dateiseitenrevision: https://commons.wikimedia.org/w/index.php?title=File:KALEV_v%C3%B5te.jpg&oldid=1219763707
- Lizenz: https://creativecommons.org/licenses/by-sa/4.0/
- CineGenius: https://www.cinegenius.co/projects/ee31ab28-bd87-45b9-808d-515db8996e24

Bestehender auditierter Projektentwurf-/Publikationsweg benutzt; tatsächlichen konfigurierten Markus-Admin über aktuelles persönliches Profil und verifizierte Clerk-Identität zugeordnet. Keine Browsersitzung behauptet oder erzeugt, keine Identität des ursprünglichen Einreichers übernommen. Exakte aktuelle Projektrevision gebunden. Ein Foto als Vorschaubild und zusätzlich in der Galerie; voller Quellen-/Lizenznachweis öffentlich. Bestehende RPC-Normalisierung ergänzt `project_details.verified=false`; keine inhaltliche Verifizierung des Films behauptet. Alle 121 übrigen Projekte vollzeilengleich, vorhandener Creator und ein Crew-Credit unverändert. Audit succeeded und veröffentlichter Entwurf nachgelesen.

Wikimedia-Vorschau mit 960 Pixeln/145.382 Bytes, öffentliche bestehende Next-Bildoptimierung: 640px/19.680 Bytes AVIF, HTTP 200. Kein zusätzlicher öffentlicher Storage-Bucket, kein Geheimnis oder privates Original veröffentlicht.

## Nicht übernommene Treffer

- Die drei gespeicherten Altbilder (22 Bahnen, Das Gewisse Etwas, ZOMA) bleiben unverändert hinter der vorhandenen Rechteprüfung.
- Allgemeine Google-/TMDB-Auffindbarkeit ist keine dokumentierte Freigabe. TMDB beschreibt gesonderte kommerzielle Lizenzbedingungen und besitzt nicht automatisch die zugrunde liegenden Bildrechte: https://developer.themoviedb.org/docs/faq
- Constantin-Pressebedingungen sind zeitlich und sachlich begrenzt, daher keine pauschale dauerhafte Verzeichnisfreigabe: https://presse.constantin.film/nutzung/
- ZDF-Pressebedingungen erlauben keine freie dauerhafte Bildarchivierung: https://presseportal.zdf.de/service-links/nutzungsbedingungen
- Premierenbilder, Logos, verlassene Drehorte und nicht eindeutig zugeordnete Eventfotos nicht als Filmplakate eingesetzt.

## Darstellungsnacharbeit

Die tatsächliche Handyprüfung zeigte einen bestehenden 96px-breiten Bildnachweis, der den Filmtitel weit nach unten schob. Nur drei Darstellungszeilen in `components/ProjectDetail.tsx` angepasst: Bild und vollständiger Nachweis teilen sich am Handy die verfügbare Breite; natürliche Bildproportionen statt festem Beschnitt im Profil. Desktop mit bestehender 160px-Bildspalte. Keine neue Übersetzung oder UI-Beschriftung, kein Berechtigungs-/API-/Schemawechsel. Karten behalten ihre bestehenden Vorschauformate; die Galerie bietet die ganze Aufnahme.

## Prüfung und Grenzen

Elf vorhandene Medienrechtefälle, ESLint und 22 gemeinsame Designfälle bestanden. Öffentlicher Iststand: Bild und Lizenznachweis bei 1280/393px sichtbar, Galerie bei393px nach Bilddekodierung vollständig geladen/contain; keine horizontale Überbreite. Drei tatsächliche lokale Chrome-Layoutprüfungen bei320/393/1280px bestanden: vollständige Bildproportionen und Quellenangabe, kein Überlauf; Titel bei393px nun328px statt rund650px unter dem Seitenanfang. Lokaler Clerk-Client meldet erwartbar die fehlende Freigabe der localhost-Domain; keine angemeldete lokale Bedienung behauptet. Kein zusätzlicher vollständiger lokaler Bau für drei Darstellungszeilen; der reguläre gehostete Releasebau prüft den endgültigen Quellstand einschließlich Typen und Sprachen. Die abschließende Liveprüfung wird separat ergänzt. Keine physische iPhone-/Safari-/Nativeprüfung behauptet. Keine Rechteanfrage oder sonstige Kundenmail verschickt; keine kostenpflichtige Lizenz gekauft.

Vorläufe separat erhalten: erster Identitätslookup unter früherer Support-/Testadresse ohne Treffer, danach bestehendes Adminprofil frisch aufgelöst; erste Nachprüfungsroutine behandelte den gespeicherten Datenbankantwortcontainer fälschlich als Array. Die Veröffentlichung war bereits erfolgreich; ausschließlich lesend abgeglichen, kein zweiter Datenupdate. Erster lokaler Turbopack-Start scheiterte am vorhandenen externen node_modules-Link; lokaler Webpack-Start verwendet vorhandene Abhängigkeiten. Sofortige Großbildmessung vor dem Bildladen und ungültiger `scroll top`-Prüfbefehl korrigiert; kein Produktfehler daraus abgeleitet.

Private Belege: `/srv/cinegenius/handoffs/20261218-project-artwork/`. Weiterpflegbare Übersicht aller122Produktionen: `Produktionsbilder-Pruefung.csv`. Das Prüfergebnis ersetzt keine individuelle Freigabe ungeklärter Bilder.

## Veröffentlichter Abschluss

Runtime `57248160a7c53678c4a6a7afc551fffbbe522077`, Deployment `dpl_GpE5k1PcMJrvydYhZaqS3g14x5kX`, READY am 19. Dezember 2026 öffentlich nachgelesen. Regulärer geschützter Produktionsaufruf mit vollständigem gehostetem Next-/TypeScript-Bau: Exit0,132,783Sekunden.4166verfolgteDateien unverändert;44Umgebungsmetadaten zwischen Bau und Abschluss identisch. Alle19Sprachkataloge mit14126Schlüsseln bestanden.

Vier öffentlicheHTTP-Fälle auf beiden.co-Einstiegen sowie drei tatsächlicheChrome-Breiten(320/393/1280px) am veröffentlichtenProfil bestanden. Bild vollständig in natürlichenProportionen, Quellen-/Lizenzangabe sichtbar, kein horizontalerÜberlauf. Bei393px beginnt derFilmtitel bei328px. Vorschau imProjektverzeichnis und vollständigeGalerieaufnahme ebenfalls öffentlich geladen. .de nurProvider-Metadatum. Kein weitererProduktdiff nach derLiveprüfung. Beleg:`/srv/cinegenius/handoffs/20261218-project-artwork/receipt.safe.json`.

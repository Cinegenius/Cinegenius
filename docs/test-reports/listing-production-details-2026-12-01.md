# Optionale Produktionsangaben für Inserate · 1. Dezember 2026

Status: veröffentlicht als Runtime `1fb29e31fa8aa632cdae343149c2cd05f3b23228` / Deployment `dpl_BqQJ56Qmm5ifXsT3rD4Db1oakbBh` nach Markus’ ausdrücklichem „stell live“. Ausgangspunkt `c7a360f4e11a0ad288f203bfccbc2358d2b87da3`, Zweig `codex/listing-production-details-20261201`. Markus bestätigt nach den erweiterten Branchen-/Locationkategorien zusätzliche Angaben zum tatsächlichen Angebot. Die vorherige Katalogveröffentlichung ist abgeschlossen; diese Erweiterung wurde als eigener geprüfter Umfang veröffentlicht.

## Bedienung und Umfang

Normale Inseraterstellung, geführte Location-/Marktplatzerstellung und spätere Bearbeitung enthalten freiwillige eingeklappte Gruppen. Locations: Zufahrt/Transport, Strom/Generator, Ton/Umgebung und Mietbedingungen/Kosten. Marktplatz: Kompatibilität/Zubehör, Bedienpersonal/Aufbau, Übergabe und Bedingungen; Kauf und Dienstleistungen zeigen nur passende Angaben. Leere Gruppen erscheinen auf der öffentlichen Detailseite nicht. Admins sehen die bekannten Produktionsangaben lokalisiert innerhalb ihrer bestehenden Inhaltsprüfung. Die kurze Profilersteinrichtung erhält keine zusätzlichen Pflichtfragen.

Bestehende Preis-, Mengen-, Raum-, Kalender-, Liefer- und Verfügbarkeitsfelder bleiben erhalten. Das sind Anbieterangaben, keine geprüften Zusagen oder neue Buchungsfunktion. Neue Detailfilter und ein Marktplatz-Belegungskalender sind nicht Bestandteil dieses Kandidaten. Kein zusätzlicher KI-Aufruf.

## Gemeinsamer Web-/App-Vertrag

Additives Objekt `metadata.production_details` an vorhandenen Listings (`location`, `prop`, `vehicle`). Keine Migration, Bestandsumschreibung oder neue Rechte. Die bestehenden POST-/PATCH-Endpunkte, Authentifizierung, Verantwortlichenprüfung und Veröffentlichungsregeln bleiben maßgeblich. Das bestehende Location-Versionsverfahren schützt weiterhin vor parallelen Standortänderungen.

`productionContext` bestimmt Location direkt, Dienstleistung über die kanonische Kategorie, reinen Verkauf über `marketplace.mode=sale`, sonst Ausrüstung/Miete (auch `both`). Bei alten Angeboten zählt `rental_type=kauf`, sofern kein aktueller Modus vorliegt. Sonstige Inseratarten akzeptieren dieses Objekt nicht.

| Schlüssel | Anzeige / Einheit | Kontext | Werte |
| --- | --- | --- | --- |
| `floor` | Etage / Geschoss | Location | Text bis 400 Zeichen |
| `door_width` | Nutzbare Türbreite (cm) | Location | Text bis 400 Zeichen |
| `entrance_height` | Nutzbare Einfahrtshöhe (cm) | Location | Text bis 400 Zeichen |
| `freight_lift` | Lastenaufzug: Maße und Traglast | Location | Text bis 400 Zeichen |
| `truck_access` | LKW-Zufahrt möglich | Location | yes / no / arrangement / unknown |
| `unloading_distance` | Entfernung vom Entladen zum Motiv (m) | Location | Text bis 400 Zeichen |
| `power_connections` | Anschlüsse, Spannung und Absicherung | Location | Text bis 400 Zeichen |
| `generator_space` | Generatorstellplatz vorhanden | Location | yes / no / arrangement / unknown |
| `generator_conditions` | Bedingungen für Generatorbetrieb | Location | Text bis 400 Zeichen |
| `noise_level` | Geräuschpegel | Location | quiet / variable / loud / unknown |
| `noise_sources` | Lärmquellen und ruhige Zeitfenster | Location | Text bis 400 Zeichen |
| `ventilation_switchable` | Lüftung abschaltbar | Location | yes / no / arrangement / unknown |
| `compatibility` | Kompatibilität / Anschlüsse | Miete + Kauf | Text bis 400 Zeichen |
| `required_accessories` | Zusätzlich benötigtes Zubehör | Miete + Kauf | Text bis 400 Zeichen |
| `operator` | Bedienpersonal | [equipment, service] | included / extra / unavailable / arrangement / unknown |
| `setup` | Auf- und Abbau | [equipment, service] | included / extra / unavailable / arrangement / unknown |
| `pickup_hours` | Abhol- und Rückgabezeiten | Miete + Kauf | Text bis 400 Zeichen |
| `delivery_area` | Liefergebiet | Miete + Kauf | Text bis 400 Zeichen |
| `minimum_hire` | Mindestmietdauer | Location | Text bis 400 Zeichen |
| `deposit_conditions` | Kaution: Betrag, Währung und Bedingungen | Location | Text bis 400 Zeichen |
| `setup_days` | Auf- und Abbautage: Berechnung | Location + Miete + Dienstleistung | Text bis 400 Zeichen |
| `cleaning_costs` | Reinigung: Kosten und Währung | [location, equipment] | Text bis 400 Zeichen |
| `overtime_costs` | Mehrstunden: Kosten und Währung | Location + Miete + Dienstleistung | Text bis 400 Zeichen |
| `cancellation` | Stornierungsbedingungen | Location + Miete + Dienstleistung | Text bis 400 Zeichen |
| `insurance` | Versicherung: Anforderungen oder enthaltene Leistungen | alle vier | Text bis 400 Zeichen |

Textwerte sind bewusst Freitext, keine ungeprüften Zahlenkonvertierungen. Tür-/Einfahrtshöhe tragen cm, Entladedistanz m im Label; Lastenaufzug verlangt Maße/Traglast, Strom Spannung/Absicherung, Kosten ausdrücklich Währung. Texte werden beim Speichern außen getrimmt, nicht übersetzt. Alle 17 Sprachkataloge enthalten dieselben 46 neuen Schlüssel.

- Ausgelassenes Objekt und ausgelassener Schlüssel: vorhandene Werte erhalten.
- `{}`: keine Löschung. Explizit `""` oder leerer Text: genau dieses bekannte Feld entfernen.
- Nicht angegeben ist weder Nein noch kostenlos/verfügbar. `unknown`, `no` und `arrangement` bleiben eigenständige Werte.
- POST/PATCH akzeptieren nur passende bekannte Schlüssel, Strings und definierte Auswahlwerte; null, Arrays, falsche Typen, Fremdschlüssel und zu lange Texte werden abgewiesen. Fehlermeldung ist lokalisiert.
- Unbekannte Bestandsfelder bleiben beim serverseitigen Zusammenführen erhalten; öffentlich werden ausschließlich bekannte gültige Felder des aktuellen Kontexts ausgegeben. Frontendzusammenfassungen prüfen nochmals defensiv.
- Private Marktplatzentwürfe behalten bekannte Werte beim Modus-/Kategorie-Wechsel. Gesendet und angezeigt wird nur der aktuelle Kontext. Bereits gespeicherte inaktive Werte werden beim Wechsel nicht gelöscht.
- Exakte Adresse, Zugangsdaten und private Kontakte gehören weiterhin in die gesonderten geschützten Wege. Diese neuen Felder sind ausdrücklich öffentliche Anbieterangaben. Die bestehenden öffentlichen Datenprojektionen bekommen keine ungefilterte Metadatenkopie.

## Geführte Entwürfe: bisherige Größenhürde beseitigt

Die bisherigen geführten Entwürfe mussten mit allen Angaben in das 7.000-Byte-Onboardingfeld passen. Neue Texte können diesen Grenzwert überschreiten. Nur `guided:location` und `guided:equipment` verwenden deshalb den bereits vorhandenen privaten Formularspeicher (250.000 Byte, unveränderte Sicherheitsfilter), keine neuen Tabellen oder API-Rechte.

`GET /api/form-drafts?key=guided%3Alocation` / `guided%3Aequipment` mit `X-Draft-Account`; `PUT /api/form-drafts` mit `{key, account, revision, data}`. Erst ein erfolgreich gelesener Stand erlaubt Schreiben. Nur bei `revision=0` und `data=null` wird der alte eigene `/api/onboarding`-Entwurf gelesen. Ein positiver leerer Versionsstand verhindert das Wiederaufleben eines abgeschlossenen Altentwurfs. Alte Daten werden nicht pauschal migriert oder beim Öffnen gelöscht. Die Warteschlange bestätigt nur die tatsächlich geschriebene Fassung; Konflikte, Kontowechsel und alte Lifecycle-Antworten dürfen keine andere Fassung überschreiben. Ein Konflikt erklärt, dass der andere gespeicherte Stand in einem neuen Tab verglichen werden soll.

Abschlussreihenfolge: privaten stabilen Anlageschlüssel speichern → Inserat erfolgreich erstellen → Autosave/Verlassensschutz für diesen Abschluss beenden → Formularstand versioniert leeren → alten Onboardingentwurf bereinigen. Unterbrochene Bereinigung bleibt sichtbar und erzeugt kein zweites Inserat. Veröffentlichung bleibt eine separate bewusste Aktion. Profil-, Firmen- und alte normale Location-Formularwege werden nicht pauschal umgestellt. Native Work-Projekte/Grundrisse sind davon getrennt.

## Prüfungen und Grenzen

Nachweise außerhalb des Repositories: `/srv/cinegenius/handoffs/20261201-listing-production-details/`. Ausschließlich synthetische Daten für Schreibtests und Browserprüfungen; keine echten Angebote, Buchungen, Nachrichten oder Freigaben erzeugt.

- Modell/Angebots-API und tatsächliche Formularhandler: 143 Fälle vor der Speichererweiterung bestanden; abschließend 81 Wizard-/Kontaktfälle einschließlich Kontowechsel während Autosave und Erstellung, verspäteter Antwort und unterbrochener Bereinigung bestanden. Die ursprünglichen Größenfehler-Assertions wurden für den neuen größeren privaten Speicher aktualisiert; der obere Grenzwert bleibt separat geprüft.
- Neuer Speichercontroller und vorhandene Queue: 11 Fälle, plus acht echte lokale SQL-/Rechte-/Versionsfälle des bestehenden Formularspeichers bestanden. Umfangreiche UTF-8-Locationangaben über 7.000 Byte bleiben vollständig erhalten.
- 79 angrenzende Fälle für Preis, Ortsänderungen, parallele Standortänderung, Privatsphäre, Adminprüfung und bisherige Einrichtung bestanden.
- 38 tatsächliche Chromium-/WebKit-Fälle: alle 17 Sprachen bei 320px, zusätzlich Deutsch bei 393/1280px. Jeweils Location, Miete/Ausrüstung, Kauf und Dienstleistung; eingeklappter Start, Tastatur, mindestens 44px Bedienziele, Wiederherstellung, explizites Leeren, Unbekannt/Nein, privater Kontextwechsel und lange Texte ohne seitliches Überlaufen. Zwei zusätzliche kurze 340px-Höhenfälle innerhalb dieser Durchläufe. Keine externen Browseranfragen oder Seitenfehler.
- 22 verpflichtende Designfälle bestanden. ESLint wird gegen die unveränderte Ausgangsfassung verglichen: 16 vorhandene Befunde in den großen alten Formularen/Seiten, keine zusätzlichen Befunde. Keine globale Regel abgeschaltet und keine fremde Formularlogik nur für einen grünen Baselinewert geändert.
- Vollständiger abschließender Next-/TypeScript-Bau: Exit 0 in 163.58 Sekunden, alle 1580 erfassten Eingaben unverändert (`build-result.safe.json`). 181 statische Seiten generiert. Die lokale Umgebung hat keine Supabase-Produktionszugänge; zwei bestehende Meldungen beim lokalen Projekt-Prerendern sind im Log erhalten. Der Bau ist daher kein Nachweis produktiver Datenabfragen oder Live-Inhalte.

Frühere Zwischenläufe: fehlender neuer Import im isolierten Testharness korrigiert; Browserprüfung machte eine unpräzise zugängliche Auswahlbezeichnung sichtbar, die mit explizitem Labelbezug korrigiert wurde. Die lokalen Bauversuche protokollieren fehlende Supabase-Zugänge beim Projekt-Prerendern; sie wurden nicht als erfolgreiche Live-Datenabfragen gewertet. Der reguläre abschließende Bau verwendet die vorhandene Entwicklungsumgebung ohne neue/geänderte Geheimnisse. Ein Zwischenlauf stoppte wegen einer veralteten Clienttextauswahl, anschließend aktualisiert und erneut geprüft. Zwei nicht mehr verwendete Clienttexte wurden aus der Browserauswahl entfernt, die Sprachkataloge behalten sie.

Die Browserfälle prüfen die tatsächlichen Komponenten in einem isolierten synthetischen Harness mit gemeinsamen Styles; keine vollständige angemeldete Live-Sitzung, kein echter iPhone-/Android-Speichervorgang. Übersetzungen wurden strukturell und auf Layout geprüft, nicht von Muttersprachlern abgenommen. Die nachfolgende Veröffentlichung ist gesondert belegt; eine echte angemeldete Live-Gegenprobe bleibt offen.


## Veröffentlichung beauftragt, POST-Vertrag nachgeprüft

Markus hat am 1. Dezember 2026 ausdrücklich „stell live“ beauftragt. In der letzten APP-Gegenprüfung fiel eine Inkonsistenz bei alten Kauf-/Mietanfragen auf: Die Detailprüfung berücksichtigte den Top-Level-Override `rental_type` noch nicht, die Speicherung dagegen schon. Die enge Korrektur übernimmt dieselbe Priorität: kanonischer `metadata.marketplace.mode`, sonst vorhandenes Top-Level-`rental_type`, sonst `metadata.rental_type`. PATCH bleibt unverändert. Neue tatsächliche POST-Handlerfälle decken beide Wechselrichtungen für Requisiten und Fahrzeuge sowie den kanonischen Vorrang ab. Vor der Korrektur scheiterten die beiden Legacy-Fälle wie erwartet (62/64 bestanden); Nach der Korrektur bestehen alle 68 Modell-/Angebots-API-Fälle einschließlich der drei neuen Handlerfälle; gezieltes ESLint für die geänderte POST-Route ist fehlerfrei. Der vollständige korrigierte Next-/TypeScript-Neubau bestand mit Exit 0 in 206,89 Sekunden; alle 1580 Eingaben blieben unverändert (`build-corrected-result.safe.json`). Die bekannten lokalen Supabase-Meldungen und ihre oben genannten Grenzen gelten weiterhin. APP hat die konkrete Vorrangkorrektur und Testdefinitionen separat nachgelesen, ohne eigene Testausführung zu behaupten.

Der erste Veröffentlichungsversuch von `2a98d42d` wurde wegen dieses Befunds angehalten. Der gehostete Build `dpl_84ZmW2xv4pgQB26UNxhsiFrt6p6Y` hatte bereits begonnen und wurde um 21:08:41 UTC ausdrücklich per Vercel-API mit Status CANCELED abgebrochen. Der erste Stopp des übergeordneten Prozesses allein hatte den entkoppelten Unterprozess nicht beendet; die anfängliche Aussage „vor Upload“ war daher unzutreffend. Die nachfolgende unabhängige Prüfung `production/confirmed-canceled.safe.json` bestätigt unveränderte Live-Aliase auf `53f1249c` und keinen laufenden Produktionsbuild. Keine Datenbankänderung oder produktive Inseratschreibprobe erfolgte. Der korrigierte Nachfolger nutzt weiterhin ausschließlich den regulären geschützten Veröffentlichungsweg.


## Tatsächliche Veröffentlichung und Liveprüfung

Nach Markus’ „stell live“ am 1. Dezember 2026 veröffentlicht: Runtime `1fb29e31` / Deployment `dpl_BqQJ56Qmm5ifXsT3rD4Db1oakbBh`, READY und beide .co-Adressen unabhängig geprüft. Freiwillige eingeklappte Angaben zu Zugang, Strom, Ton, Kompatibilität, Bedienpersonal, Übergabe und Bedingungen in 17 Sprachen; bekannte Details erscheinen öffentlich und in der Adminprüfung. Geführte Location-/Equipmententwürfe nutzen den bestehenden kontogebundenen privaten Formularspeicher mit Versionsprüfung und geschütztem Abschluss. Kauf-/Mietprüfung und Speicherung verwenden dieselbe Vorrangfolge. 68 abschließende Modell-/API-Fälle, 81 Wizard-/Kontaktfälle, 11 Speicher-/Queuefälle, acht lokale SQL-/Rechtefälle, 79 angrenzende Fälle, 38 Komponenten-Browserfälle sowie vollständiger lokaler und gehosteter Next-/TypeScript-Bau bestanden. 20 anonyme Live-HTTP- und 24 Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden. Alle 24 Umgebungsmetadaten unverändert; keine Migration, Bestandsänderung, neue KI-Verarbeitung oder native Änderung. Echter angemeldeter Speichervorgang und native Geräteabnahme bleiben separat. Der erste Kandidat `2a98d42d` wurde nach APP-Vertragsbefund ausdrücklich vor Live-Umschaltung abgebrochen; nur der korrigierte Nachfolger ist veröffentlicht. Beleg: `/srv/cinegenius/handoffs/20261201-listing-production-details/production/receipt.safe.json`.

Die Live-Browserprüfung verwendet vorhandene öffentliche Location-, Requisiten- und Fahrzeugdetailseiten sowie die geschützten Einstiege `guided-listing?type=location`, `guided-listing?type=equipment` und `inserat`. Chromium und WebKit jeweils bei 393/1280px, pro Fall frischer Kontext. Inhalt, Seitentitel, sichtbare Formularfelder, Eingabe ohne Absenden, kein horizontales Überlaufen und keine erfassten Seitenskriptfehler geprüft. Geschützte Einstiege führen auf demselben Host zur Anmeldung. Das ersetzt keine angemeldete Speicherung oder Prüfung nativer Webviews. Playwright wurde verwendet, weil das Browser-Plugin nicht verfügbar ist. Frühere synthetische Schreibtests und die Live-Leseprüfung werden ausdrücklich getrennt. Screenshots und maschinenlesbare Einzelbelege liegen im Produktionsnachweis.

Die erste HTTP-Prüfung erwartete bei anonymen POST/PATCH-Aufrufen für Listings irrtümlich JSON/401. Die unveränderte vorgelagerte Clerk-Sperre verwendet dort einen privaten Not-found-Rewrite, der als gestreamtes HTML mit Status 200 ausgeliefert wird. Nachprüfung bestätigt `signed-out`, `protect-rewrite`, `/_not-found` und no-store statt eines JSON-Speichererfolgs. Der Prüfvertrag wurde auf dieses tatsächliche bestehende Verhalten präzisiert; `proxy.ts` ist gegenüber der Ausgangsfassung unverändert. Private Formularentwürfe liefern unverändert JSON/401. Kein produktiver Schreibvorgang wurde ausgeführt.

Der erste Live-Browserprozess endete mit Status 143 nach 23 abgeschlossenen, fehlerfreien Fällen; die Ursache dieses Prozessendes ist nicht belegt. Der noch fehlende Fall WebKit/1280px/Inseraterstellung bestand anschließend in einem frischen separaten Browser. Der zusammengeführte Nachweis enthält 24 eindeutige Fälle, die beiden ursprünglichen Ergebnisdateien bleiben erhalten. Keine pauschale Aussage über einen unterbrechungsfreien Gesamtlauf.

# Schulen, Navigation und Adminteam · 8. Dezember 2026

## Auftrag und Umfang

Markus hat die Erweiterung der Schulprofile, Fachrichtungen, Schülerprojekte und die Veröffentlichung ausdrücklich beauftragt. Zusätzlich: verfügbare Breite der oberen Navigation nutzen, überdeckte Schulverwaltung korrigieren, Adminseiten übersichtlicher gruppieren, Länderfeedback im Adminrahmen halten und Hauptadmins einschließlich Mathias in einer Rechteübersicht zeigen.

Der erste Schulstand `e54f246e` wurde mit `dpl_84dJ8nReisD7jKfZHSZU2x3jJEUa` veröffentlicht. Die anschließende anonyme Browserprüfung fand die noch geschützte öffentliche Route `/schools`; die damaligen drei fehlgeschlagenen Browserläufe bleiben erhalten. Die erste Veröffentlichung ist kein Nachweis eines funktionierenden öffentlichen Schuleinstiegs. Dieses Folgepaket öffnet ausschließlich das öffentliche Verzeichnis und einzelne Schulprofile; Verwaltung und verschachtelte Pfade bleiben geschützt.

## Verhalten

* Der Desktopheader misst die tatsächliche Breite der übersetzten Links und übrigen Aktionen. Passende öffentliche Links stehen direkt oben; verbleibende Ziele unter Mehr. Mobile Navigation und persönliche Kontoziele bleiben getrennt. Die Schulverwaltung berücksichtigt den festen Kopfbereich auch nach Scrollen nach oben.
* 28 feste Fachrichtungen decken Film, TV, Journalismus, Radio/Podcast, Kamera, Licht, Ton, Filmmusik, Musikproduktion, Animation, VFX, virtuelle Produktion, Games/XR, Schauspiel, Kostüm, Maske, Szenenbild, Stunts und Produktionsberufe ab. Mehrfachauswahl speichert stabile IDs; zusätzliche Freitexte erzeugen keine neuen Kategorien. Die öffentliche Suche berücksichtigt Varianten, Akzente und einzelne Tippfehler. Kategorienfilter beruhen ausschließlich auf der tatsächlichen Auswahl, nicht auf einer automatischen Deutung von Beschreibungen.
* Alte Schulangaben bleiben lesbar. Eine ältere Bearbeitung ohne das neue Feld erhält vorhandene Fachrichtungen; eine ausdrücklich leere Auswahl kann sie entfernen. Vorhandene Moderation, Medienherkunft und Revisionsprüfung bleiben erhalten.
* Schulbeschreibungen unterstützen die bestehende sichere Formatierung mit Überschriften, Listen, Hervorhebungen und farbigen Abschnitten. Eine vollständige Vorschau zeigt Fachrichtungen, Kurse und Darstellung. Externe Links werden vor Ausgabe validiert.
* Schulprojekt, Semesterfilm und Abschlussfilm sind in Anlage und Bearbeitung wählbar und im Filmbereich auffindbar. Neue Projekte durchlaufen dieselbe Adminprüfung; fremde Mitwirkungen bleiben ohne Selbstbestätigung privat. Das ist kein Nachweis eines Schulabschlusses und keine automatische Schulmitgliedschaft.
* Fünf einklappbare Admingruppen ersetzen die lange offene Seitenleiste. Der aktive Bereich öffnet sich automatisch. Länderfeedback verwendet denselben Adminrahmen und den internen Rückweg; normale Feedbackseiten werden dadurch keine Adminseiten.
* `/admin/team` bündelt Hauptadmins, aktive Länderrechte und Servicezugänge. Die Hauptadminrolle stammt ausschließlich aus der serverseitigen Freigabeliste; ein interner Teamprofiltext verleiht keine Rechte. Hauptadmins werden auch ohne separates Teamprofil aufgeführt. Namen kommen aus dem bestehenden Konto bzw. Personen-/Teamprofil; eine fehlgeschlagene Namensauflösung bleibt ausdrücklich erkennbar. Die Vergabe verwendet die bestehenden, servergeprüften Länder- und Servicefunktionen mit bestätigter Konto-E-Mail. Hauptadminrechte selbst sind hier sichtbar, aber nicht veränderbar.

Die lokale Serverfreigabeliste enthält zwei IDs. Eine lesende Datenbankabfrage ordnet diese Markus Müller und Mathias Schmidt zu. Die geschützte gehostete Freigabeliste ist über den Provider-Export nicht im Klartext verfügbar; ein leerer Export darf nicht als null Hauptadmins interpretiert werden. Die lokale Clerk-Abfrage erhielt 403. Deshalb keine Behauptung einer erfolgreichen Live-Kontoanmeldung oder einer zusätzlichen Rechtevergabe. Die neue Übersicht liest die wirksame Liste zur Laufzeit aus ihrer eigenen Serverumgebung.

## Recherche

Die Auswahl berücksichtigt offizielle Studien- und Kursangebote verschiedener Einrichtungen, nicht nur reine Filmhochschulen:

* [HFF München](https://www.hff-muc.de/de_DE/bewerbung): Regie, Dokumentarfilm, Drehbuch, Kamera und VFX.
* [NFTS, Großbritannien](https://nfts.co.uk/courses): Film und Fernsehen, darunter Fernsehkameras, Produktionsmanagement, Kostüm/Make-up und Farbgestaltung.
* [Filmuniversität Babelsberg, Filmmusik](https://www.filmuniversitaet.de/studium/studienangebot/masterstudiengaenge/filmmusik) und [Berklee, Film Scoring](https://college.berklee.edu/film-scoring/bachelor-of-music-in-film-scoring): eigenständige Filmmusik-Angebote.
* [ENAC/UNAM, Mexiko](https://www.enac.unam.mx/wordpress/licenciatura-en-cinematografia/): spezialisierte Studienrichtungen innerhalb der Filmgestaltung.
* [ECA/USP, Brasilien](https://www.eca.usp.br/graduacao/cursos-de-graduacao): audiovisuelle Medien einschließlich Radio/TV sowie Musik und darstellende Kunst.
* [MetFilm School, Acting](https://www.metfilmschool.ac.uk/people/acting/): Schauspiel mit spezialisierten Lehrenden einschließlich Stuntpraxis.

Keine fremden Schulprofile importiert. Für ISMAC in Marokko konnte in diesem Durchlauf keine belastbare offizielle Angebotsseite gelesen werden; keine entsprechenden Inhalte als geprüft ausgeben.

## Prüfung und Grenzen

Belege: `/srv/cinegenius/handoffs/20261208-responsive-header/`.

Vor der letzten Admingruppierung: 34 tatsächliche Headerkonfigurationen (17 Sprachen, angemeldet/abgemeldet, je elf Breiten), 19 Schulverwaltungs-Konfigurationen; nach der letzten Formularänderung drei weitere Breitenprüfungen. Geprüft wurden Mehr-Menü, erreichbare Links, Fokus bei Größenänderung, Mehrfachauswahl, formatierte Vorschau, gespeicherter privater Entwurf, erhaltene Eingaben nach 503 und erfolgreicher Wiederholungsversuch.

42 Schul-/Organisationsfälle, 213 angrenzende Projekt-/Navigations-/Proxyfälle und zwei zusätzliche Schülerprojekttests bestanden. Zahlen überlappen. Neue Teamfälle prüfen explizit fehlende Teamprofile, Rollentext ohne Autorität, 401/403 vor Datenzugriff, Namensprovider-Ausfall, unvollständige Datenbankinventur und mehr als 500 Rechte. Die bestehenden Länder-/Service-API-Tests prüfen Hauptadminschutz, Ländergrenzen, bestätigte E-Mail und getrennte Entscheidungsrechte.

Frühere Testharness-Fehler (fehlende Clerk-Initialisierung, mehrdeutige Titel-/Summary-Auswahl, Syntaxfehler im neuen Test) bleiben getrennt dokumentiert. Bei der tatsächlichen 320-Pixel-Prüfung wurde ein Überlauf der neuen Rechtezeile gefunden und durch untereinander angeordnete Personen- und Rechteangaben korrigiert.

17 Kataloge mit 12867 Schlüsseln und 22 Designfälle bestanden. ESLint meldet die beiden bereits vorhandenen Profil-Hookfehler und zwei bestehende Hinweise; keine Erweiterung dieser alten Hooks. Abschließender Bau und Veröffentlichungsbeleg werden unten ergänzt.

PostHog-Lesen bleibt durch fehlendes `action:read` blockiert. Keine neue Erfassung, keine Erfolgsannahme aus fehlenden Ereignissen, täglicher Prüfagent bleibt aus. Browserprüfungen verwenden echte Komponenten mit synthetischen Konten und Antworten. Keine echte angemeldete Admin-/Mitgliederbedienung, kein physisches Gerät, keine neue WebKit-Abnahme. Vollständiger Adminumbau und zusätzliche Admin-Authentifizierung bleiben eigene Arbeit.

Dieses Folgepaket benötigt keine neue Migration. Die bereits veröffentlichte Schulmigration, aktive Löschregeln und Restorepins bleiben erhalten. Keine echten Mitarbeiterrechte, Kundenmails, Provider-/Löschfristen, Flags oder native Installation geändert.

## Abschließende lokale Nachlese

Der vollständige unveränderte Kandidat besteht den regulären Next-/TypeScript-Bau mit Exit 0 in 117,225 Sekunden. Alle 3703 gebundenen Dateien stimmen vor und nach dem Bau überein. Lokale Datenquellen sind ohne Produktionsgeheimnisse nicht verfügbar; die gemeldeten Fallbacks während der statischen Generierung sind kein Live-Datennachweis. Der erste Versuch endete mit 137; ein zweiter Lauf wurde mit 143 unterbrochen, Ursache dieses Abbruchs nicht belegt. Beide Originalprotokolle bleiben erhalten. Ein alter 2,8-GB-Webpackcache wurde zur Speicherentlastung mit 83 vollständigen SHA256-Vergleichen auf Disk verschoben und über den bestehenden Pfad weiter angebunden. Keine Buildprüfung deaktiviert.

Abschließend 19 tatsächliche Team-/Länderfeedback-Konfigurationen über 17 Sprachen sowie sechs Konfigurationen für eingeschränkte Länder-/Servicekonten bestanden. Getestet: Hauptadmins ohne Teamprofil, Suche, sichtbare Rechte, Mehrfachvergabe und Entzug mit ausschließlich synthetischen Antworten, 503/Wiederholen, aktiver Navigationsbereich, 320-Pixel-Layout und interne Rückwege. 31 Team-/Navigationsfälle bestanden; angrenzender Lauf 114 bestanden und ein Testloader-Syntaxfehler, danach alle sieben Teamfälle bestanden. Zahlen überlappen. Die vier neuen Teamdateien bestehen ESLint ohne Fehler oder Hinweise.

Zusätzlicher Betreiberauftrag zur Firmenübersicht: Der aktuelle öffentliche Bestand enthält 89 eindeutige Firmen. Alle sind über mindestens eine der 29 belegten Kategorien erreichbar. Die Übersicht zeigt maximal sechs pro primärer Kategorie und jede Firma höchstens einmal. Kameraverleih: fünf primär zugeordnete Vorschauen, acht passende Firmen im vollständigen Filter. Im tatsächlichen anonymen Chromium wurden alle 29 Kategorieauswahlen gegen den öffentlichen Bestand abgeglichen; keine fehlende oder zusätzliche Firma. Ein anfänglicher Testselektor suchte eine Kategorieauswahl außerhalb des tatsächlich verwendeten Filterdialogs und wurde berichtigt; Produktquellen der Firmenübersicht unverändert. Keine Firmen umklassifiziert.

Das Schulprofil besitzt den öffentlichen Bereich „Austausch & Termine“ mit moderierten Organisationsbeiträgen. Das gemeinsame Schwarze Brett ist davon getrennt. Ein schulinternes Brett mit überprüfter Zugehörigkeit und bewusst wählbarer öffentlicher Verteilung ist nur eine besprochene mögliche Erweiterung und gehört nicht zu diesem Release.

## Veröffentlichung des Folgepakets und enge Menü-Nacharbeit

Runtime `4f7e8e63a6b95c8ba9cbc71f45b09e4d6a4031e6` wurde regulär unter `dpl_CZ6N4VBLwNv1DYfWWvmSmidFAnFi` veröffentlicht (8. Dezember 2026, 12:15:46 UTC; Exit 0, 277,030 Sekunden). Vollständiger gehosteter Next-/TypeScript-Bau bestanden; 3703 gebundene Dateien und 42 Umgebungsmetadaten unverändert. Beide .co-Einstiege und alle 30 HTTP-Verträge bestehen. Ein nicht existierendes Schulprofil wird wegen Streaming mit HTTP 200 plus `NEXT_HTTP_ERROR_FALLBACK;404` und `robots noindex` ausgeliefert; das ist ausdrücklich keine Behauptung eines HTTP-404-Status. Der erste Test erwartete allein den Status und wurde anhand des tatsächlichen Framework-Verhaltens präzisiert.

Die anschließende anonyme Chromium-Bedienung bestand bei 320, 393 und 2560 Pixeln. Bei 1280 Pixeln wurde ein echter neuer Fehler gefunden: Eine Breitenänderung während geöffnetem Mehr-Menü konnte den Schuleinstieg in den dahinter inaktiven Header verschieben. Der bisher veröffentlichte Navbar-Stand reproduziert außerdem beim Wechsel von 1024 auf 2560 Pixel `open menu lost /schools`.

Die enge Nacharbeit hält bereits geöffnete Menüpunkte bis zum Schließen erreichbar; der Header darf bei Platzmangel weiter schrumpfen und füllt nach dem Schließen freien Platz wieder auf. Nur `components/Navbar.tsx` ändert Produktverhalten. Zehn tatsächliche Komponenten-Konfigurationen (DE/EN/FR/ES/PT-PT, mit/ohne synthetisches Konto) bestehen: alle ursprünglich offenen Ziele bleiben erreichbar, Schule wird geöffnet, danach stehen bei 2560 Pixeln wieder zehn Links direkt oben.

Der vollständige lokale Next-/TypeScript-Bau der Menü-Nacharbeit besteht mit Exit 0 in 160,560 Sekunden. Danach wurde ausschließlich das Controller-Testgerüst angepasst: Es montiert keinen vorgetäuschten DOM-Navigationsknoten ohne Layoutengine. Der erste Lauf hatte deshalb 48 `ResizeObserver is not defined`-Fehler; dieselbe Ursache ist mit dem vorher veröffentlichten Navbar-Stand reproduziert. Anschließend alle 141 Navigations-/Kontomenü-/Abmeldefälle bestanden, kein Test übersprungen. Die tatsächliche Geometrie wird separat im Browser geprüft. Ein paralleler temporärer Browserlauf traf auf vom laufenden Build ersetzte lokale Schriftdateien und endete mit ENOENT; Wiederholung nach Bauabschluss, keine Produktkorrektur oder Provideränderung dafür.

Die abschließende Headerprüfung besteht in allen 34 Konfigurationen über 17 Sprachen mit und ohne synthetisches Konto und je elf Breiten (320 bis 2560 Pixel). Kein Überlauf oder Seitenfehler. Veröffentlichungsabschluss der Menü-Nacharbeit wird nach den erneuten Liveprüfungen ergänzt. Belege unter `menu-followup/`; frühere Fehlerbelege bleiben erhalten.

## Abschließender Livebeleg

Runtime `4df9a5c7efa6a3e2a2012db45e092b60a64063a4` / Deployment `dpl_HQKPcznJ8GnZPn47Mb99L8dQir7f` nach dem bestehenden direkten Veröffentlichungsauftrag regulär veröffentlicht: 8. Dezember 2026, 12:25:34 UTC, Exit 0 in 114,351 Sekunden. Vollständiger gehosteter Next-/TypeScript-Bau, 3703 unveränderte Eingaben und 42 unveränderte Umgebungsmetadaten bestätigt. Beide .co-Einstiege zeigen denselben aktuellen Stand; .de bleibt ausschließlich Provider-READY-Metadatum.

30 HTTP-Fälle sowie vier abschließende anonyme Chromium-Konfigurationen bei 320/393/1280/2560 Pixeln bestehen ohne Seiten- oder Konsolenfehler. Geprüft: Startseite → direkter Schuleinstieg bzw. Mehr-Menü → öffentliche Schulsuche → Anmeldung zur geschützten Schulverwaltung → Browser-Zurück mit erhaltener Suche; Team-Verwaltung bleibt ohne Anmeldung geschützt. Desktop- und Smartphone-Screenshots nachgelesen. Der derzeit leere öffentliche Schulbestand ersetzt keine Prüfung eines realen Mitgliedsprofils; gefüllte Präsentation und Adminbedienung sind durch die vorigen Komponentenprüfungen mit synthetischen Antworten abgedeckt.

Im ersten abschließenden Browserlauf bestanden 320/393/1280 Pixel, während der 2560-Pixel-Test vor der Hydrierung null direkte Links zählte und danach fälschlich im Mehr-Menü suchte. Eine zusätzliche Ereignisaufzeichnung reproduziert den Testfehler: Schon vor dem Klick auf Mehr war Schule unter zehn direkten Links sichtbar. Der Test wartet nun auf die tatsächliche Navigation und Schriftanordnung; alle Ablaufprüfungen bleiben erhalten. Kein weiterer Produktcode und kein dritter Release dafür. Originalfehler, drei Diagnoseabläufe und abschließender Vier-Breiten-Lauf bleiben getrennt erhalten.

PostHog nach Veröffentlichung erneut angefragt, weiterhin fehlendes `action:read`. Keine Erfolgsannahme aus fehlender Messung. Keine echte Adminanmeldung, WebKit- oder physische Geräteabnahme behauptet. Keine neuen Rechte, Migration, Flags, Mails oder native Installation. Endbeleg: `/srv/cinegenius/handoffs/20261208-responsive-header/menu-followup/production/receipt.safe.json`.

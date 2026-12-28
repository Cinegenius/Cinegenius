# Spotlight · Website veröffentlicht am 28. Dezember 2026

## Vorschau und Website

Die separate private Vorschau zeigt mit erfundenen Beispielen die Übersicht, Porträts, Projekte, Kino, Unterstützung, Redaktion und den Einstieg auf der Startseite. Einreichungen und Entscheidungen bleiben in diesem Beispiel im Browser. Die Vorschau löst keine Zahlungen aus. Der Quellordner der Demo und der Rundgang bleiben außerhalb der Veröffentlichung.

Die Website verwendet den Namen „Spotlight“ in allen 24 Sprachen. Auf breiten Bildschirmen führt „Mehr“ zur Übersicht, im kompakten Menü „Entdecken“. Es wurden weder private Support- oder Journalnachrichten noch Beispielgeschichten übernommen.

- Unter `/spotlight` stehen Menschen und Firmen, Projekte, Einblicke ins Set, Finanzierung und Kino zur Auswahl. Eine Einreichung hat eine Detailseite. Ein Projekt mit Finanzierung ist über beide Rubriken auffindbar. Geldbeträge stehen in der Finanzierungsübersicht und im Beitrag. Auf der Startseite erscheinen bis zu vier redaktionell hervorgehobene, öffentlich sichtbare Beiträge. Ohne eine solche Auswahl entfällt der Block.
- Nach der persönlichen Profileinrichtung steht der Fundus oben. Darunter lädt Spotlight anstelle der bisherigen Journal-Frage zur Vorstellung ein. Der Einstieg bleibt über das eigene Profil erreichbar. Die News bleiben eigenständig.
- Für eine Idee oder ein Drehbuch genügen als Inhalt ein Titel und ein kurzer Text. Veröffentlichungsrechte müssen ausdrücklich bestätigt werden. Ein Auszug, eine gesuchte Tätigkeit mit Vergütungsart und Angaben zur Finanzierung sind freiwillig. Die Einreichung bietet keinen PDF-Upload. Zur Kontaktaufnahme führt der Weg zum verknüpften Profil. Es wird keine Nachricht automatisch verschickt.
- Bis zu sechs Fotos, ein kurzer MP4-Clip und ein öffentlicher Vimeo-Link sind möglich. Der externe Player lädt erst auf Wunsch. Für Clips gelten höchstens 60 Sekunden, 3 MiB und 1.920 Pixel an der längsten Seite. Vorhandene Medien behalten ihre Zugriffsregeln. Details stehen in der [Medienbeschreibung](../spotlight-medien.md).
- Unterstützer können einem geprüften Link zu Kickstarter, Startnext, Indiegogo, Seed&Spark oder PayPal.Me folgen. Beträge sind Angaben des Projekts. CineGenius verbucht kein Geld und bestätigt keine Zahlungen. Bei Ablauf des angegebenen Finanzierungszeitraums entfallen die externen Aktionen und der Eintrag in der Finanzierungsübersicht.
- Teilen nutzt das Teilen-Menü des Geräts oder den Link zum Kopieren. Die Merkliste speichert nur Kennungen im jeweiligen Browser, getrennt nach Konto oder Gast. Projektabonnements, automatische Benachrichtigungen, geräteübergreifende Synchronisierung und erweiterte Statistiken bleiben spätere Ausbaustufen.

## Freigabe und Rückzug

1. Mitglieder reichen unter `/spotlight/einreichen` ein. Die Einreichung bleibt zunächst privat. Entwürfe sind von der Redaktion getrennt.
2. Berechtigte Admins öffnen `/admin/spotlight`, prüfen den Beitrag, stellen Rückfragen und senden eine Fassung zur Abnahme. Niemand kann den eigenen Beitrag redaktionell freigeben.
3. Unter `/spotlight/meine-beitraege` kann das Mitglied eine Änderung anfordern oder die konkrete Fassung samt Rechten bestätigen.
4. Erst die Redaktion kann diese bestätigte Fassung veröffentlichen oder terminieren. Änderungen erfordern eine neue Bestätigung. Der Beitrag kann zurückgezogen werden. Die Datenbank prüft die Übergänge und den Versionsstand.

## Prüfungen mit Testdaten

- Der abschließende Testlauf der Release-Kopie umfasst 267 bestandene Fälle für Spotlight, Medien, Einladungen, Sichtbarkeit, Navigation und das Zusammenspiel mit den externen Jobs. Die Datenbankfälle verwenden eine isolierte PostgreSQL-Testumgebung. Uploadtests verarbeiten Bild- und Videodateien mit simuliertem privatem Speicher. Dazu gehören ungültige Dateien, abgewiesene Zugriffe und Teilabrufe.
- Chrome und WebKit prüften die Webkomponenten mit Testdaten bei 320, 375, 390, 430, 768, 1.024, 1.440 und 1.920 Pixeln. Zusätzlich wurden alle 24 Sprachfassungen bei 320 Pixeln geprüft. Suchfilter, Merken, Galerie, leere Ergebnisse, die Trennung von Projekt und Finanzierung sowie das Laden des Vimeo-Players nach einem Klick wurden geprüft. Der externe Player wurde dabei simuliert.
- Die Einreichung und Redaktion liefen mit simulierten Antworten in Chromium und WebKit bis zur Veröffentlichung und Archivierung einschließlich eines absichtlich fehlgeschlagenen Versuchs mit Wiederholung. Die Profileinrichtung wurde unter anderem bei 320, 390 und 1.440 Pixeln geprüft. In der eigenständigen privaten Vorschau wurden 390 und 1.440 Pixel in Chrome und WebKit erneut geprüft.
- Beim Zurückgehen aus einem Beitrag blieben Suchwort und Rubrik in Chrome und WebKit erhalten. In der separaten Vorschau liefen in beiden Browsern bei 390 und 1.440 Pixeln alle drei lokalen Filme. Der Test fing Vimeo-Aufrufe ab und prüfte den Rückweg zum lokalen Film nach einem simulierten Fehler. Im erneuerten Rundgang waren alle 15 Bilder vorhanden und alle 16 Seiten innerhalb des Druckbereichs.
- 22 gemeinsame Designprüfungen und der Sprachabgleich für 24 Kataloge mit je 14.851 Schlüsseln bestanden. Ein eigener Test verlangt in jedem Katalog genau „Spotlight“ für Navigation, Seitentitel und Profileinladung.
- Die vollständige Typprüfung war nach einem vorzeitig beendeten ersten Lauf erfolgreich. Die gezielte statische Prüfung der neuen Spotlight-Dateien bestand. In der bestehenden Profilseite blieben zwei Fehler und zwei Warnungen im Vergleich zum Ausgangsstand unverändert.

## Datenbankabgleich

Die erste Metadatenprüfung zeigte, dass die Produktionsphase bei Projekten in den Projektdetails gespeichert wird. Die Einreichung liest jetzt dieselben Felder wie die Serienansicht. Die bestätigten Abfragen für das Profil und die Projektphase lieferten beim direkten Schnittstellentest mit null Datenzeilen jeweils HTTP 200. Ein Regressionstest deckt die aktuelle und die ältere Ablage der Projektphase ab. Die Adminantworten enthalten bei archivierten oder abgelehnten Beiträgen auch die Medienpfade und Vimeo-Adressen nicht mehr. Mitglieder behalten den Zugriff auf die eigenen Dateien.

Zwei zurückgerollte Proben gegen die Produktionsdatenbank bestätigten den Ausgangszustand vor und nach jedem Lauf. Der Vergleich umfasste die neuen Tabellen, Rollen, Funktionen, Fremdschlüssel und den Schutz von Entwürfen. Der zweite Versuch prüfte zusätzlich die Einbindung in den bestehenden Löschschutz. Es wurden keine Testprofile oder Beiträge in Produktion angelegt.

## Veröffentlichung und Kontrolle

Auf ausdrücklichen Auftrag von Markus wurden die drei Änderungen für private Medien, Einreichungen und die Entfernung ungenutzter Uploads eingespielt. Der Abgleich des Lösch- und Wiederherstellungsschutzes mit dem neuen Stand und 14 Zugriffsprüfungen bestanden. Für die Prüfung wurden weder Konten gelöscht noch Nachrichten versandt. Eine abgebrochene Übertragung kann eine nicht zugeordnete private Datei hinterlassen. Es wurde keine automatische Bereinigung eingerichtet.

Der lokale Gesamtbau erzeugte nach vorherigen Speicher- und Prozessabbrüchen alle 232 statischen Seiten. Die isolierte Kopie verwendete einen eigenen Build-Prozess und einen einzelnen Worker ohne Produktionszugänge. Auf dem finalen Stand einschließlich Job-Agent und aktualisierter Projektphase wurden Routentypen, Typprüfung, die 267 Fachfälle, Design und Sprachen erneut geprüft. Der erste gehostete Bau endete bei der Typprüfung am Arbeitsspeicherlimit. Die vorherige Website blieb aktiv.

Webstand `9d8a4652` wurde über `dpl_6VUrZfGGo9XvPDC3LoNmjpYj9XNM` veröffentlicht. Beide .co-Adressen zeigten bei der Kontrolle denselben Stand. Der unveränderte Schutzablauf prüfte das saubere `main` mit identischem `origin/main` und die Projektzuordnung. Der zweite Durchgang ohne alten Cache schloss den vollständigen Produktionsbau einschließlich Typprüfung ab. Die ausgelieferten Quellen wurden mit dem geprüften Stand verglichen. Die private Demo blieb außerhalb der Veröffentlichung. Die Liste der 48 Namen für Produktionseinstellungen blieb unverändert.

20 öffentliche Abrufe auf beiden .co-Adressen und acht Browserabläufe bestanden. Chrome und WebKit prüften bei 320, 390, 768 und 1.440 Pixeln die Übersicht ohne Demoartikel, die Finanzierungsrubrik und den Rückweg über „Entdecken“. Der Einstieg in die Einreichung führte zur Anmeldung mit passendem Rücksprungziel. Startseite, Menü, Spotlight und Browser-Zurück wurden in beiden Browsern bei 390 Pixeln auf Englisch und bei 1.440 Pixeln auf Deutsch getestet. Die Startseiten zeigten jeweils zehn Location-Links. In der Spotlight-Übersicht startete kein Aufruf von Vimeo oder PayPal.

Für fehlende Beiträge erwartete der erste Prüfablauf ausschließlich einen HTTP-Status 404. Die gestreamte Antwort begann mit Status 200. Die Nachprüfung auf beiden Adressen bestätigte die 404-Ansicht, die Kennzeichnung `noindex` und das Fehlen von Artikelinhalten. Für Redaktion, eigene Beiträge und Quellen blieben private API-Antworten Gästen verwehrt. 4.530 veröffentlichte versionierte Dateien stimmten mit dem Quellstand überein. Sechs Dateien mit Git-Ausschlussregeln waren nicht im Paket. Hinzu kam die generierte Datei `next-env.d.ts`.

Das kurze Betriebsfenster vom 28. Dezember 2026 von 16:58:40 bis 17:00:14 UTC lieferte keine Fehler der Stufen Error oder Fatal. Das ist keine dauerhafte Funktionsbestätigung. PostHog wurde für den Vergleich der bisherigen Einstiege über Startseite, News und Profileinrichtung vor und nach dem Livegang nur zusammengefasst abgefragt. Spotlight besitzt keine eigene Seitenaufrufmessung. Im ersten kurzen Nachlauf gab es keine aussagekräftigen neuen Ereignisse. Die Datenerfassung blieb unverändert.

Die Browserprüfungen mit Schreibaktionen liefen mit Testdaten. Nicht geprüft wurden ein vollständiger Durchgang mit zwei angemeldeten Livekonten, ein echter Upload in den produktiven Speicher, ein externer Videostream, eine Zahlung, die native App oder Safari auf einem physischen Gerät. Eine eigenständige rechtliche Abnahme der Hinweise steht aus. Für die Website erfolgte keine native Veröffentlichung.

## Filmwelt auf den Artikelseiten · 20. Dezember 2026 · veröffentlicht

Seit 12:18:19 UTC verwenden auch einzelne Webbeiträge den hellen Filmwelt-Zeitungskopf und die gemeinsame lokale Merkliste. Veröffentlichung von `b854a061` über `dpl_JBTD2Nd7oRc3oxrqQCLG9NAk8KjQ`. Die Website verwendet weiter die bestehende Freigabeprüfung, Originalmedien und Quellen. In der App bleiben der eigene Kopf und die bisherige Artikeldarstellung erhalten.

189 Fachtests, 22 Designprüfungen, vollständiger lokaler und gehosteter Bau, zwölf öffentliche HTTP-Prüfungen und vier Live-Browserfälle bestanden. Die App-Darstellung wurde lokal mit dem vorhandenen Darstellungsmerkmal im Browser simuliert. Kein Test auf einem physischen Gerät.

### Umfang

Der vorangegangene Stand `47247625` enthielt die Website-Startseite und die News-Übersicht. Die Artikelseite verwendete noch die frühere dunkle Darstellung. Der Nachtrag auf `b5de2ea7` ändert ausschließlich `page.tsx` und `NewsArticle.module.css` unter `app/news/[organizationSlug]/[entrySlug]`. Die Merkliste nutzt die gleiche Trennung nach Browser und Konto wie die Übersicht. Das Öffnen eines Artikels ändert die Länderauswahl nicht. Direkte öffentliche Links, Veranstaltungsangaben, externe Ziele, Bildnachweise, Videoplayer und die Rücknavigation bleiben erhalten.

### Prüfungen

Zwei lokale Kompilierungen wurden mit Status 143 unterbrochen. Die Ursache ist nicht belegt. Der vollständige Lauf im eigenen Serverprozess mit denselben Eingabedateien endete nach 131,527 Sekunden regulär mit 0. ESLint, 19 Sprachkataloge und die Fach- und Designprüfungen bestanden. Beim lokalen Bau erschien der bekannte Hinweis zu den Empfehlungen der Startseite. Der lokale Browser protokollierte die bekannte Clerk-Antwort 400 separat.

Sieben lokale Chromium-Konfigurationen prüften echte öffentliche Artikel ab 320 Pixeln. Erfasst sind der Aufruf über die Startseite und über die gefilterte Übersicht, Merken und Entfernen, der Rückweg, Meldungen ohne Foto, Veranstaltungen, Videonachweise, arabische Leserichtung und das Umschalten des CSS-Darstellungsmerkmals für die App. Das ist kein nativer oder angemeldeter Gerätetest.

Geschützter gehosteter Bau in 125,499 Sekunden. Die 4229 Eingaben entsprachen vollständig dem lokalen Stand. Die Metadaten der 44 Umgebungsvariablen blieben unverändert. Beide .co-Adressen wurden mit Startseite, News, Foto, Textmeldung, Workshop und Video geprüft. Öffentliche Live-Browserfälle umfassten den Aufruf aus der gefilterten Liste bei 390 Pixeln, den Workshop bei 320 Pixeln, die Videoseite bei 390 Pixeln und den Aufruf über die Startseite bei 1.360 Pixeln. Die .de-Zuordnung ist nur beim Anbieter bestätigt.

Keine Änderung an Daten, Berechtigungen oder nativen Quellen. Der tägliche Prüfagent bleibt deaktiviert. Belege unter `/srv/cinegenius/handoffs/20261220-filmwelt-article/receipt.safe.json` und `production/receipt.safe.json`.

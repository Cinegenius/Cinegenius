# Video-Arbeitsproben und Color Grading · 23. Dezember 2026

## Bedienung und Umfang

- Persönliche Profile unter „Fotos und Vorstellung“ und Firmen in der Einrichtung sowie beim Bearbeiten verwenden denselben Editor. Bis zu sechs Einträge mit optionalem Titel und optionalem Vorher-Clip. Inhalte ohne Videos behalten ihre bisherigen Bilder und Links.
- MP4 mit H.264, maximal 60 Sekunden, 3 MiB mit Vorschaubild und 1.920 Pixel Kantenlänge. Die Größenbeschränkungen anderer Uploads bleiben bestehen.
- Für den Vergleich zwei gleich geschnittene Fassungen derselben Szene verwenden. Die Trennlinie lässt sich per Touch, Maus und Tastatur verschieben. Wiedergabe und Zeitleiste sind gekoppelt. Vollbild hängt vom Browser ab.
- Die bestehende Spezialisierung `color-grading` heißt „Color Grading & Finishing“. Der Direktfilter lautet `/companies?category=color-grading`. Es gibt keine automatische Änderung von Firmeneinträgen.

## Zugriff und Betrieb

Die Migration `20261223185644_company_portfolio_videos.sql` ergänzt leere Videolisten und die geschützte Zuordnung in der Medienverwaltung. Sie erweitert den Bildabgleich sowie die beiden Speichervorgänge für Profilbilder. Die Abfrage prüft die aktuelle Zuordnung und die Leserechte des Vorschaubilds. Unzugeordnete Clips bleiben privat. Der Browser bekommt keine direkten Speicherlinks. Die Veröffentlichung setzt die Datenbankprüfung mit Rücknahmeprobe, Rechteprüfung und aktualisierten Wiederherstellungsvorgaben voraus. Bei Rückkehr zum vorherigen Webstand die neuen Spalten und Medien erhalten.

## Lokale Prüfungen

- 622 Fachfälle und 22 Designfälle bestanden. 19 Sprachkataloge mit jeweils 14.594 Schlüsseln. Vollständiger lokaler Bau mit Typprüfung in 349.036 Sekunden und 4365 unveränderten Eingaben. Danach nur dieser Bericht und drei Übersichten ergänzt.
- Persönlicher Editor und Firmeneditor je vier Chromium-Abläufe mit lokalen Dateien und simulierten Konten. Unter anderem bestehender Showreel-Link, Entwurf, zweiter Upload mit Wiederholung, Speichersperre während des Uploads, Entfernen und Speichern. 21 Ansichten zur Kategorie und 26 Prüfungen der persönlichen Profilvarianten.
- 52 Fälle für die Wiedergabe in 19 Sprachen, einschließlich der kompakten Anzeige, verzögerten und abgebrochenen Abrufen. Nach einem unterbrochenen Lauf wurden die letzten zwei Fälle separat mit identischen Quelldateien abgeschlossen. Testclips ohne Audiospur, daher nur Zustand der Tonsteuerung geprüft.
- 37 gezielte Fälle für Video, Rechte, Datenbankmodell und Löschpfade mit lokaler Datenbank und nachgebildetem Speicher. Acht Browserfälle einschließlich Full HD. Prüfgruppen überlappen sich.
- Der Vergleich der vier betroffenen Dateien mit dem Ausgangsstand zeigt unverändert 3 statische Fehler und 9 Warnungen. Frühere unvollständige Läufe und korrigierte Testaufbauten liegen getrennt im internen Prüfverzeichnis. Kein Test mit einem echten Kundenkonto, kein physischer Safari-Test und keine native Veröffentlichung.

Interne Belege unter `/srv/cinegenius/handoffs/20261223-picture-pod/`.

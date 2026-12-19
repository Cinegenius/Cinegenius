# Native42 auf veröffentlichtem News-Stand · 19. Dezember 2026

Nach bestätigter Apple-Anmeldung beauftragt Native Root die getrennte Zusammenführung vor Signierung/Export. Basis ist der frisch mit dem Remote abgeglichene saubere News-Hauptstand `87446e5e1506a3f03843051d1156aa873006816d`; tatsächlich veröffentlichte News-Runtime `d849bf42da240b18a4dcecc721584f3b8d208dd1`, Deployment `dpl_2Caf9NJ1cqqKjbeMfBgGt1dv3NNv`. Der vollständige WEB-Abschlussbeleg wurde gegen SHA256 `c77f04692c9929cc26348596b78d54150caaa1836efecfbc2a3bae8a4a25e842` nachgelesen. APP42 ist in dieser News-Veröffentlichung noch nicht enthalten.

## Zusammenführung und Umfang

Separater Branch `codex/app-native42-news-20261219`. APP-Quelle `d8371957bc3f214bd3c53e7105facbffc2091277`, historischer voll geprüfter Produktstand `56a284f6`, gemeinsame alte Basis `2966e0cf`. Keine neue Funktion oder Produktkorrektur: alle APP-Produktdateien entsprechen der geprüften Quelle bytegenau, sämtliche zwölf zwischenzeitlichen News-Dateien bleiben erhalten. Nur AGENTS und zwei Inventare überschneiden sich; dort wurden ausschließlich die nachgewiesenen APP-Präfixe vor die vollständigen aktuellen WEB-Dokumente gestellt. Kein bestehender Absatz entfernt oder ersetzt.

Alle 14 Native-R3-Manifestdateien sind frisch gegen ihre festgehaltenen Hashes nachgelesen und unverändert. Kein natives Projekt, keine Gerätedatei und kein Work-Original kopiert oder verändert. Die eingefrorenen historischen APP-Quellen und Belege bleiben bestehen. Die automatische Arbeitskopie-Erstellung war hier nicht verfügbar; eine reguläre separate Git-Arbeitskopie wurde erstellt und erfolgreich an diesen Chat angehängt.

Die Präsentationsverträge bleiben genau gleich: `data-native-app-navbar` Version2 (`v2`) mit Home/Suche/Favoriten/Kontakten/Profil sowie `__cgNativeSimpleApp` Version1 mit `workVisible:false`, zusätzlichem `data-cg-native-simple-app="v1"` und bestehendem Appmarker. Kein zusätzlicher API-Vertrag, keine neue Berechtigung. Fünf Ziele Shots/News/Smart/Produktionen/Netzwerk, Work-Erhalt, 19 Sprachkataloge und v1-/Websiteverhalten wie zuvor geprüft.

## Prüfung und Veröffentlichung

Gezielte gemeinsame Prüfungen und ein neuer vollständiger lokaler Next-/TypeScript-Bau werden an den zusammengeführten Stand gebunden. Abschlusswerte werden nach Beendigung ergänzt. Belege außerhalb der Quellen: `/srv/cinegenius/handoffs/20261219-native42-news-integration/`; `integration-inputs.safe.json` bindet beide Quellen, die aktuelle News-Veröffentlichung und alle 14 nativen Hashes.

Frische vorgelagerte PostHog-Nachlese scheitert weiterhin am fehlenden `error_tracking:read`, keine Ergebnisdaten gelesen und keine neue Messung eingerichtet. Frühere echte Gegenproben und Prüfgrenzen bleiben im [Native42-Bericht](native42-simple-app-2026-12-19.md) erhalten. Browserfixtures sind keine echte Anmeldung oder WKWebView-/iPhone-Abnahme; bestehende Smart-Testbaseline und Jobs-Hydrationsbefund sind getrennte Altbefunde.

**Keine Hauptstandänderung, kein Push/Deploy, keine Datenbank-/Rechteänderung, keine iPhone-Installation.** Signiertes Archiv/Export und Apple/TestFlight liegen bei Native Root. Ein späterer Livegang benötigt gegenseitige Bereitschaft; dann werden Hauptstand, Runtime und Freigaben erneut frisch gebunden. Die aktuelle News-Veröffentlichung wird dabei erhalten.

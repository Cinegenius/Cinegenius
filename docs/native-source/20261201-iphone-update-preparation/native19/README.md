# iPhone-Update 1.0(19) – Vorbereitung

Vorbereitet wird der native Nachfolger der installierten Version 1.0(18): vereinfachter Mehrkamera-Shotmaker und lokale Dispoanalyse. Der direkte Auftrag lautet „dann bereite alles vor“ / „zum rüber laden“. Dieser Auftrag startet keine Installation.

## Gebundener Stand

Grundlage: vollständiger bestandener Dispo-SDK-r2-Bau mit 481 Eingaben. Die neue Kopie liegt außerhalb des synchronisierten Dokumentordners unter `/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261201-native19-preparation/source`. Genau zwei Dateien ändern die Buildnummer von 18 auf 19; 479 Eingaben bleiben bytegleich. Alte Quell-/SDK-/UI-Belege bleiben unverändert.

Der optimierte `CineGenius TestFlight`-Scheme wird als Apple-Development-Archiv gebaut. Der Name des Schemes ist kein TestFlight-Upload. Das spätere installierbare Artefakt ist `signed-archive-19/CineGenius-19.xcarchive/Products/Applications/App.app` im selben externen Ordner.

## Prüfumfang und offene Grenzen

- Lokale Dispo: 27 Core- und 14 Store-/Projektionsfälle sowie vollständiger unsignierter Gerätebau bestanden. DE/EN-Regeln für explizit beschrifteten Text; danach bewusste Korrektur und Bestätigung. Keine generative KI und kein externer Analyseaufruf in diesem Dispoweg. Bild-PDF ohne Text ist noch nicht unterstützt.
- Dispo-Bedienprüfung offen: eigener Mac-Prüfstand gebaut, aber CUA `cgWindowNotFound`; zusätzlich eigener synthetischer Startfehler bei `registry-save` / `fence.unsafePath`. Kein Originalimport/Dispo-Formular wurde dort erfolgreich bedient. Das ist weder eine bestätigte Produktursache noch eine GUI-Abnahme. Kein Schutzwächter wurde abgeschwächt.
- Shotmaker: begrenzte echte Mac-Bedienprüfung der vorausgehenden R3-Fassung, anschließend ein Hinweistextdelta mit SDK-/UI-Bau und gesehenem Hinweis. Vollständige physische iPhone-/Kamera-/Touchprüfung bleibt offen.
- Classic Smart und die gemeinsamen Teamdatei-/Shots-/Performance-Serverkandidaten sind separate unveröffentlichte Stände; diese Nativevorbereitung aktiviert sie nicht.
- Kein App-Store-/TestFlight-Upload und keine App-Store-Freigabebehauptung. Acht native Sprachfassungen bleiben gegenüber neun vollständig gebündelten Sprachen teilweise abgedeckt.

## Späteres Übertragen

`install19.py` ist nur vorbereitet und ausdrücklich gesperrt. `preparation-only.safe.json` bleibt bestehen. Es gibt keine gültige `human-ready.safe.json`, nur eine ungültige Vorlage. Der historische Home-Nachweis und der konkrete Sicherungsverzicht für Version18 werden nicht wiederverwendet.

Nach einem neuen direkten Installationsauftrag: aktuellen installierten Stand/Quelle/Signatur/Profil/Gerät erneut lesen, offene Entwürfe gespeichert und entsperrten Home-Zustand frisch bestätigen, danach genau diesen Auftrag dokumentieren. Erst dann darf die Vorbereitungssperre nachvollziehbar durch einen aktuellen Installationsstatus abgelöst und eine frische zeitlich begrenzte Freigabe gebunden werden. Standardablauf: echte sieben persistente Ordner frisch sichern und lokal nachhashen; In-place-Update ohne Deinstallation/Reset; vor erstem Start alle sieben Ordner byteweise vergleichen, Grundrissarchive ausdrücklich kontrollieren; anschließend normalen Start und installierte Version getrennt prüfen. Bei Abweichung stoppen, keine automatische Wiederherstellung/Löschung.

Sichere Metadaten können an APP Entwicklung übergeben werden. App-Binärdatei, private Gerätekennung, Profilinhalt, Nutzerdokumente und Sicherungen bleiben lokal. Der endgültige Bereitschaftsbeleg ist erst nach bestandenem signiertem Bau und unabhängiger Nachprüfung gültig.

## Tatsächlicher Vorbereitungsabschluss

Signierter Gerätearchivbau und unabhängige Signatur-/Profil-/Zertifikatprüfung sind bestanden; der konkrete Testkandidat1.0(19) liegt bereit. `readiness.safe.json` bindet alle Belege. GUI-Grenzen und Vorbereitungssperre bestehen unverändert. Noch nicht installiert.

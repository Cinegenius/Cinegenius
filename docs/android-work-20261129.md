# Android Work · 29. November 2026 · lokaler Kandidat

Markus beauftragt einen möglichst vollständigen Android-Work-Bereich mit ruhiger App-Bedienung. Dieser Stand erweitert das vorhandene Capacitor-Android-Gerüst; er veröffentlicht nichts, installiert kein Gerät und ersetzt keine iPhone-Dateien. Die weiterhin offene physische iPhone-Teams-Wiederaufnahme bleibt bei APP Entwicklung/Mac-Owner.

## Gebaut

- Eigene mitgelieferte Work-Oberfläche: Projekte, Dispos, Dateien und Notizen; feste Bedienleisten, lokales Navigieren mit Zurück und Scrollpositionen. Vier kompakte Glaskacheln, Lime, heller/dunkler Modus, 44px-Bedienflächen, vollständig scrollende Dialoge bei kurzer Tastaturhöhe, Reduced Motion/Transparency und Forced Colors.
- Projekte erstellen/umbenennen, Notizen automatisch und bewusst speichern, archivieren/wiederherstellen. Fehler lassen Eingaben stehen; Verlassen prüft offene Notizen. Wiederholen derselben Projektanlage kann nach verlorener Antwort kein zweites Projekt erzeugen. Keine dauerhafte Löschung.
- Android-Dateiauswahl für PDF, PNG, JPEG und UTF-8-Text bis 12 MiB. Unveränderte Originalbytes werden verschlüsselt kopiert, gehasht und innerhalb eines Projekts dedupliziert. PDF-Vorschau und seitengenaue Textextraktion laufen mit lokal gebündeltem PDF.js einschließlich Worker, Fonts und Lizenz. Keine externen PDF-Dienste.
- Persönliche Dispoanalyse ausschließlich nach ausdrücklichem Senden über den bestehenden Serververtrag. Ganzes Team oder einzelne Person anhand der vorhandenen Ergebnis-IDs; Quellenzitate und Seiten bleiben erreichbar. Unklare/allgemeine Anweisungen werden nicht als persönliche Zusage umgedeutet. Keine kostenpflichtige Wiederholung bei Resume oder Fehler.
- Kontogetrennte private Android-Ablage v1 mit AES-GCM/Android Keystore und atomaren Dateien. Falscher Schlüssel, beschädigte Ablage oder fremdes Konto führen zu einem Fehler statt zum Zurücksetzen. System-Backup bleibt deaktiviert. Wiederaufnahme prüft die aktuelle Sitzung neu; Hintergrundwechsel entzieht alte Zugriffe und deckt Inhalte ab. Keine neue Gerätecode-/Biometriepflicht.
- Echte Android-Work-Anbindung neben dem vorhandenen iOS-Handler. Die gemeinsame untere Navigation hält ihre bestehenden Entwurfsprüfungen ein. Rückkehr zu den vier öffentlichen Bereichen benutzt den bestehenden Seitenrouter, sofern der neue gemeinsame Web-Code verfügbar ist; ein dort blockierter Wechsel darf keinen vollständigen Seitenaufruf auslösen. Gewöhnliches Zurück erhält das Community-Dokument.
- 40 neue Texte in den bestehenden 17 kanonischen Sprachkatalogen; gemeinsame vorhandene Bezeichnungen werden beim Verpacken daraus abgeleitet. Analysesprache bleibt gemäß bestehendem Vertrag auf neun Sprachen begrenzt. Bei anderen Oberflächensprachen ist eine bewusste Auswahl erforderlich.

## Bewusste Grenzen

Android Work verwendet ausdrücklich eine **lokale eigene v1-Ablage**, kein geratenes iPhone-Archivformat und keine vorgetäuschte Synchronisation. APP Entwicklung lieferte 44 servergebundene Vertragsquellen aus `b8395390`; der aktuelle native WorkProject-/Attachment-/contentFingerprint-Export vom Mac war beim Bau noch nicht verfügbar. Bestehende iPhone-Projekte werden weder importiert noch verändert.

Die APK ist eine Debug-Vorschau (`co.cinegenius.app.preview`, Version 1.0, Build 2). Der vorhandene Release-Build-Schutz bleibt aktiv; die Community nutzt noch die gemeinsame Website. Der neue gemeinsame Web-Transport ist **Quellkandidat, nicht veröffentlicht**. Bis zu dessen eigener Veröffentlichung öffnet der aktuelle Website-Einstieg Work über seinen vorhandenen zusätzlichen Öffnen-Knopf; der neue direkte Ein-Tipp-Wechsel und die Android-Rückkehr über den gemeinsamen Router benötigen das Web-Delta.

Gescannte PDFs ohne Textebene und Bilder erhalten hier noch keine OCR/Analyse. Keine Ausweitung des persönlichen KI-Zugangs, keine neuen Anbieter-/Projektlimits, kein Schlüssel im Gerät. Analyse-Abbruch beendet die lokale Verbindung und verhindert die Übernahme veralteter Ergebnisse; bereits serverseitig begonnene Anbieterarbeit kann trotzdem Kosten verursachen.

Native KeyStore, echte WebView-Brücke, Clerk-Anmeldung, Android-Dateianbieter, Gestennavigation, Prozessbeendigung sowie ein echter Analyse-/Resume-Durchlauf sind noch **nicht am Android-Gerät oder Emulator abgenommen**. Der Server hat derzeit kein verbundenes Android-Gerät, keinen eingerichteten Emulator und keine KVM-Beschleunigung. Gespeicherte Notizen sind dauerhaft; noch nicht erfolgreich gespeicherte Eingaben bleiben bei normalen Unterbrechungen im laufenden Prozess, sind aber kein zugesicherter Entwurfsschutz gegen Betriebssystem-Prozesstötung.

## Prüfung und Belege

- 65 Chromium-Bedienprüfungen mit ausdrücklich synthetischem Android-Adapter: Projektanlage/XSS-Text, automatische Notizen, Pause/Resume, Datei-Picker-Rückkehr, echte lokale PDF.js-Vorschau/Textextraktion, bewusstes Analysieren, Personenfilter, Zurück, Archiv/Wiederherstellung, Fehler mit erhaltenen Eingaben, Kontowechsel, Abbruch/veraltete Antwort ohne automatischen Neuversuch sowie 17 Sprachen in hell/dunkel und kurze Dialoghöhe. Keine Anmeldung, echten privaten Inhalte oder Anbieteraufrufe.
- Sieben Node-Prüfungen für Preview-Konfiguration, Ergebniszuordnung/Personenauswahl, Quellengrenzen, Kataloge und Requests gegen den tatsächlichen Servervalidator.
- 15 gemeinsame Navigationsprüfungen einschließlich Android/iOS-Transport, öffentlicher Bereichswechsel, Entwurfssperre, Frame-/HTTPS-/Hostgrenzen und gewöhnlichem Website-Markup.
- 15 bestandene native JVM-/Robolectric-Prüfungen betreffen das tatsächliche Gate, AES-GCM und Repository/AtomicFile mit Testschlüssel. Sie ersetzen keine Android-Keystore-/Geräteprüfung. APK-Hash, Signatur und gebundene Quellen stehen im Abschlussbeleg.
- Vollständiger Android-Debug-Build erfolgreich; APK-Signatur und Paketkennung/Build 2 geprüft. Alle 247 mitgelieferten öffentlichen Dateien stimmen bytegenau mit den vorbereiteten Quellen überein. Gemeinsame Designprüfung (22), gezieltes ESLint und i18n mit 17 Katalogen/11.832 Schlüsseln bestanden. Die vollständige TypeScript-Prüfung bestand mit 4 GiB Node-Heap; der erste Lauf brach ausschließlich am Standard-Heaplimit ab. Beide Logs bleiben erhalten.

Belege: `/srv/cinegenius/handoffs/20261129-android-work/`, insbesondere `receipt.json`, `source-manifest.json`, Testlogs, `browser/receipt.json` und `artifacts/`. Frühere Fehlerbilder bleiben als historische Prüfbelege erhalten; allein der erfolgreiche Abschlussbeleg beschreibt den Kandidaten. Quellzweig: `codex/android-work-20261129`.

## Reihenfolge ab diesem Stand

1. Debug-Kandidaten auf einem Android-Gerät mit Testkonto prüfen: Login → Work → Projekt → Import → bewusste Analyse → Home/Resume → Zurück. Kurze Tastatur, Rotation, langsames/fehlendes Netz, Kontowechsel und System-Prozessneustart gehören dazu. Bei Hängern zuerst deren Ursache beheben.
2. Gemeinsames Web-Transport-Delta nach eigener Live-Freigabe veröffentlichen; Android-Ein-Tipp-Wechsel mit Entwurfssperre und Rückkehr ohne Neuladen am Gerät gegenprüfen.
3. Aktuelles natives Archiv-/Projektmodell mit APP/Mac abgleichen. Import-/Migrationsvertrag und echte Kontobindung testen, bevor vorhandene iPhone-Dateien gelesen oder eine Synchronisation angeboten werden.
4. Floor-Editor mit Zeichnen, Bild/PDF-Vorlage, Bauteilen, Kamera/Licht und Sonnenstand auf demselben geprüften Projektvertrag ergänzen. Android-Tiefenscan nur nach tatsächlicher Gerätefähigkeit; keine pauschale RoomPlan-Verfügbarkeit behaupten.
5. Teams/Heute/Kalender und weitere Work-Werkzeuge über ihre bestehenden Rechte-/Containerverträge anbinden. Kein Ersatz mit funktionslosen Knöpfen. Team-Cloud, endgültiges Löschen und Mailaktivierung bleiben separat.
6. Release-Architektur, Android-Signierung, Play-Store-Paket und Geräte-/Leistungsabnahme abschließen. Kein Store-/Produktionsrelease aus dieser Debug-Vorschau.

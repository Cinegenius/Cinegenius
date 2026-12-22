# Native43/44: Startkontext der Anmeldung · 22. Dezember 2026

## Fehler und enge Korrektur

Die vereinfachte native Edition deaktiviert Work. Der einzige Schreiber von `data-cg-native-workspace-ready` wird damit nicht installiert. Auf Anmelderouten entfernt die Darstellung gleichzeitig `data-cg-native-community-appearance`. Der Web-Hook aktivierte seine Bereitschafts- und Auth-Kontextprüfung bisher nur über diese zwei Merkmale. Die gültigen installierten Simple-/Filmjournal-Fähigkeiten wurden nicht berücksichtigt.

Ein eigener, rein lesender Präsentationskontext erkennt jetzt die unveränderlichen ursprünglichen Fähigkeiten auch ohne App-Kopfbereich. Er prüft Hauptdokument/HTTPS, exakte DOMversionen, eigene nicht schreibbare/nicht konfigurierbare/nicht aufzählbare Datenproperties sowie gefrorene und exakt validierte Werte. Native42 ohne Filmjournal bleibt unterstützt; teilweise/ungültige Filmjournal-Opt-ins fallen nicht auf die ältere Edition zurück. Beide bestehenden Installer berücksichtigen den zusätzlichen Kontext.

Die vorhandenen UI-Snapshots und Headerselektoren, Clerk-Auflösung, Gast-/Pending-/Mitgliedsklassifikation, Sitzungs-/Konten-/Organisationsbindung, Nonce-Erzeugung, sichtbare Formulare, zwei stabile Frames, Lebenszyklus-/Fokusregeln, AuthSessionBoundary und serverseitigen Rechte sind unverändert. Kein zusätzlicher Markerwriter, keine Workaktivierung und keine neue native Binärdatei.

## Vorher/Nachher und unabhängige Prüfung

- Ausgangspunkt: Main `e411eebcfecc037584371863199c78b931fc3c29`; tatsächlich gelieferter Webstand `4525337c7525c37aebbff2e3ee981034970b53fa`. 31 betrachtete Start-/Auth-/Navigationsquellen entsprechen dem früheren Webpartner `989b9b1a`.
- Zwei neue permanente Hook-Gegenfälle scheitern am unveränderten Ausgangshook (tatsächlicher Exit 1; sieben bestehende Fälle bestanden). Die originale, hashgebundene Simple-JavaScript-Datei installiert gültige 42/43-Fähigkeiten ohne Workplace oder Community-Appearance.
- Nach der Korrektur bestehen alle 55 Fälle in sechs gezielten Suiten (Exit 0), einschließlich unvollständiger/falscher Fähigkeiten, getterfreier Prüfung, SSR/HTTP/iframe, Markerentzug und Cleanup, ungeladener/widersprüchlicher Sitzung, Pendingtask, Kontowechsel und Logout.
- 22 gemeinsame Designfälle, gezieltes ESLint und 19 unveränderte Sprachkataloge mit 14.312 Schlüsseln bestanden. Keine neuen sichtbaren Texte.
- Vollständiger lokaler Next-/TypeScript-Bau: Exit 0, 330,058 Sekunden, 4-GB-Heap. Alle 4.299 zum Baubeginn erfassten Eingaben unverändert. Dieser Bericht und der AGENTS-Nachtrag entstehen erst danach; die geprüften Produktquellen bleiben bytegleich.
- Root und zwei unabhängige Prüfer bestätigen den engen Quellenpfad. Die beiden Produktdateien sind gebunden: Context `32ed10b8b9e19265950c933513e1625ecb868a10d07299ee003c3b1943e81ba8`; Hook `79d9abe0d4a6076d3947f18f2adbb32a1d1613b5f9015ffacb50ed83899c26d2`.

## Echter Gast-Browserbeleg und Korrektur früherer Prüfaussagen

Ein frischer Chromium-Browser bei 393×852 Pixeln mit echten anonymen Clerk-Leseantworten, originalem Simple-/Filmjournal-Skript und isolierten ursprünglichen Appearance-/Auth-/Viewportskripten reproduziert den Fehler: Nach 16,221 Sekunden sind Clerk und das sichtbare Anmeldeformular bereit; Simple/FJ stehen auf v1, Workspace und Community-Appearance fehlen. Boot-ready und Auth-Kontext fehlen über die vier Beobachtungen. Keine Seiten-/Konsolenfehler. Kein Login, keine Kundendatenänderung und keine geschriebene KI-Anfrage; Schreib- und Telemetrieanfragen vor Transport blockiert.

Die früheren Server-Gastprobes `web-live` und `auth-appearance-r2` injizierten zusätzlich Workplace mit einem simulierten Betriebssystemhandler. Diese entscheidende Abweichung von der vereinfachten Edition verdeckte den Fehler. Ihre erfolgreichen Startsignale widerlegen den tatsächlichen App-Fehler nicht. Alle Originalbelege bleiben erhalten. Der neue erste Gastprobe lief kurz parallel zum bereits gestarteten lokalen Bau und war beim angeforderten Stop bereits regulär beendet; es wurde kein Prozess beendet. Weitere Browserprüfungen folgen seriell.

Der ursprüngliche Entry-Nonce-/Sessionreader ist als separater Nachprüfaufbau vorbereitet. Der erste 16-Sekunden-Gegenbeleg enthält ihn nicht. Browser- und Sicherheitsabstandsemulation sind keine WKWebView-/UIKit-/physische iPhone-Abnahme. Der von Root gelesene Nutzerdiagnosecode für Native44 passt zum Quellenbefund; daraus folgt kein HTTP401-/Kontosperrungs- oder Blur-Nachweis.

## Veröffentlichungsstand und Grenzen

Zum Abschluss dieses Vorbereitungsberichts unveröffentlicht. Der reguläre geschützte Livegang erfolgt erst auf dem geprüften sauberen Main im freien Slot; anschließend wird derselbe echte Gastweg am gelieferten Stand nachgelesen. Root hat den engen Release nach vollständigem Bau und frischen Guards freigegeben. Native44-Quellen, signiertes Archiv und IPA bleiben unverändert. Echte Anmeldung und physisches Neuöffnen durch Markus bleiben gesondert erforderlich.

PostHog wurde lesend einbezogen; der Connector hat weiterhin kein `error_tracking:read`. Keine neue Messung und kein Wirksamkeitsbeweis aus fehlenden Ereignissen. Täglicher Prüfagent bleibt aus. Keine Migration, Rechte-/Konten-/Umgebungsänderung, Kundenmail oder zusätzliche TestFlight-Verteilung.

Private Prüfbelege: `/srv/cinegenius/handoffs/20261220-native43-start-block/physical44-auth-r11/` (`source-read.safe.json`, `hook-before-r1.safe.json`, `unit-after-r1.safe.json`, `browser-before/probe.safe.json`, `build-r1.safe.json`).

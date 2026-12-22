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

Runtime `547e2405e6b918cfba230ec34f3a3aaf9b9ed86a` / Deployment `dpl_CcQQsjDuX9Sgag8WEMggSvbsyYRV` ist seit der Anbieter-Nachlese am 22. Dezember um 12:10:25 UTC auf beiden .co-Einstiegen READY. Root gab den engen Release nach vollständigem Bau und frischen Guards frei. Regulärer geschützter Veröffentlichungsaufruf mit vollständigem gehosteten Next-/TypeScript-Bau: tatsächlicher Exit 0 / 176.994 Sekunden; 4.300 Releaseeingaben und 44 Umgebungsmetadaten unverändert. Keine parallele Veröffentlichung und kein zweiter Deploy.

Derselbe echte Gast-Browseraufbau ohne Workplace/Community-Appearance besteht am gelieferten Stand: Erstes positives Sample bei 3.864 ms, weiterhin bereit bei 7.874 und 15.887 ms; Formular, Boot-ready und Auth-Kontext vorhanden. Das erste Sample bei 2.353 ms lag noch vor der Formularbereitschaft. Keine Seiten-/Konsolenfehler, E-Mail-Fokus erhalten. Native Originalskripte und Safe-Area-Emulation wie im Vorherbeleg; auch hier kein Entry-Reader und keine UIKit-Abnahme.

Zehn unterschiedliche lesende HTTP-Fälle auf beiden .co-Einstiegen bestanden: Startseite, Anmelden, Registrieren, geschützter Dashboard-Rückweg und abgewiesene native Gast-Sitzungsabfrage. Vier Fehler im Prüfaufbau sind separat erhalten und ausschließlich dort korrigiert: eine nicht existierende Signup-E-Mail-ID, der bestehende Proxy-401-Body statt des nachgelagerten Routebodys, die bestehende Apex-zu-www-Kanonisierung und die Auflösung relativer Weiterleitungen gegen den tatsächlichen Antwort-URL. Status-, Herkunfts- und No-Store-Prüfungen bleiben erhalten; bereits erfolgreiche Fälle zuletzt nicht erneut wiederholt.

Native44-Quellen, signiertes Archiv und IPA bleiben unverändert. Echte Anmeldung und physisches Neuöffnen durch Markus sind nach der Live-Prüfung angefragt und weiterhin unbestätigt. **Der Web-Startkontextfehler ist reproduziert und die Korrektur live mit bestandenem Gast-Nachherbeleg; ein vollständiger physischer iPhone-Start wird daraus nicht behauptet.**

PostHog wurde lesend einbezogen; der Connector hat weiterhin kein `error_tracking:read`. Keine neue Messung und kein Wirksamkeitsbeweis aus fehlenden Ereignissen. Täglicher Prüfagent bleibt aus. Keine Migration, Rechte-/Konten-/Umgebungsänderung, Kundenmail oder zusätzliche TestFlight-Verteilung.

Private Prüfbelege: `/srv/cinegenius/handoffs/20261220-native43-start-block/physical44-auth-r11/` (`source-read.safe.json`, `hook-before-r1.safe.json`, `unit-after-r1.safe.json`, `browser-before/probe.safe.json`, `build-r1.safe.json`).

Finaler Veröffentlichungs-/Nachprüfbeleg: `/srv/cinegenius/handoffs/20261220-native43-start-block/physical44-auth-r11/production/final-receipt.safe.json`. Der frühere `receipt.safe.json` mit noch ausstehender Live-Prüfung bleibt unverändert als historischer Zwischenstand erhalten.

## Nachtrag: tatsächlicher Nutzerbericht zum Öffnen

Markus meldet nach der Live-Korrektur im Mac-APP-Chat wörtlich **„jetzt kann ich es öffnen“**. Root APP hat diese Antwort an den Server-APP-Chat weitergegeben. Der zuvor gemeldete Öffnungsblock ist damit in diesem engen Umfang durch den Nutzer bestätigt behoben. Dies ersetzt die oben dokumentierte frühere noch ausstehende Rückmeldung, aber keine instrumentierte Geräteprüfung, erfolgreiche Kontoanmeldung oder Gesamtprüfung der App.

Die unveränderte native Version 1.0 (44) verwendet den nachfolgenden Webstand547. Kein neuer Build, Deploy oder Appleaufruf für diesen Dokumentationsabschluss. Die bisherigen `receipt.safe.json` und `final-receipt.safe.json` bleiben mit ihrem damaligen ausstehenden Retest unverändert erhalten. Neuer separater Beleg: `/srv/cinegenius/handoffs/20261220-native43-start-block/physical44-auth-r11/user-reported-opening.safe.json`.

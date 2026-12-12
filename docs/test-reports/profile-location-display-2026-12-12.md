# Profilstandorte: gleiche Städte und schmale Darstellung · 12. Dezember 2026

## Auftrag und Umfang

Markus meldet dieselbe Stadt als Hauptstandort und zusätzlichen Standort sowie stark zerbrochene Wörter in schmalen Standortkarten. Ein weiterer Standort soll nur bei einer weiteren Stadt erscheinen. Direkte Veröffentlichungsfreigabe im laufenden Gespräch: „stell dann auch live“.

Die gemeinsame öffentliche Anzeige für Crew und Firmen dedupliziert nach Stadtidentität; bekannte Länder-/Regionenunterschiede und verschiedene kanonische Stadt-IDs bleiben getrennt. Alte Schreibweisen und bekannte übersetzte Stadtnamen werden bei übereinstimmendem Land abgeglichen. Unbekannte Länder werden nicht erfunden. Ohne tatsächlich anderen zusätzlichen Ort entfällt der separate Standortabschnitt; der Hauptort bleibt im Profilkopf. Die Crew-Detailsektion berücksichtigt dieselbe abgeleitete Anzeige.

Gespeicherte Filialen, Bezeichnungen, Kartenentscheidungen, Hauptort und Rechte werden nicht verändert. Ausschließlich die bereits erlaubte öffentliche Standortprojektion wird verwendet, niemals verschachtelte private Einstellungen. Der vorhandene Kartenabgleich bleibt unverändert; eine sichtbare zusätzliche Filiale kann weiterhin Kartenpunkt sein, wenn der Hauptort dort ausgeblendet ist.

Der gemeinsame Standortblock verwendet seine tatsächlich verfügbare Breite statt des Bildschirm-Breakpoints. In einer schmalen Profilspalte bzw. auf dem Handy stehen die Karten untereinander; in breiten Firmenflächen nebeneinander. Kleine Typbezeichnung, klarer Ort und optionaler Zusatz bleiben vollständig lesbar.

## Nachgestellter Fehler und Prüfungen

- Tatsächlicher öffentlicher Vorherabruf von Kraft Rental Hungary Kft am 12. Dezember: zwei Standortkarten für Budapest (Hauptstandort und Filiale). Der Leseabruf verändert keine Kundenangaben. Eine einzelne zusätzliche Crew-Verzeichnisstichprobe ist kein vollständiger Crew-Datenabgleich.
- 73 Fachfälle einschließlich bestehender Standort-/Kartenregressionen bestanden. Neue Fälle prüfen drei Standortarten, 17 Sprachen, alte Schreibweisen, unterschiedliche Länder/Regionen/IDs, fehlende Angaben, unveränderte Originale, Projektion und Kartenwahl.
- Tatsächliche React-Komponente mit Original-CSS im lokalen Chromium: 20 Konfigurationen, davon alle 17 Sprachen in einer 200-Pixel-Profilspalte sowie 320/393-Pixel-Handy und 650-Pixel-Firmencontainer. Vorher-/Nachher-Duplikat, Wechsel zu zweiter Stadt, Rückwechsel, Umbruch und Überlauf geprüft. Keine Seiten-/Konsolenfehler. Screenshots der schmalen und breiten Fälle visuell kontrolliert.
- Erster Browserdurchlauf scheiterte an fehlendem UTF-8-Metatag des Prüfharness, nicht am Produkt. Nur das Harness korrigiert; ursprünglicher Fehler separat erhalten.
- Gezieltes ESLint, 22 gemeinsame Designprüfungen und Diffprüfung bestanden. Keine Sprachänderung; alle 17 Kataloge im vollständigen Bau geprüft.
- Vollständiger lokaler Next-/TypeScript-Bau: Exit 0/367.453 Sekunden, 3710 unveränderte Produkteingaben; 4-GiB-Heap wie im bestehenden Veröffentlichungsverfahren.

## Veröffentlichung und Grenzen

Veröffentlichung ist autorisiert, aber zum Anlegen dieses Berichts noch nicht erfolgt. Ausschließlich der reguläre geschützte Produktionsweg nach sauberem Hauptstand, origin/main-, Projektidentitäts-, Eingabe- und Umgebungsmetadatenprüfung. Keine Migration, Kundendatenbereinigung, Rechte-/Einstellungsänderung oder native Installation.

Browser-Plugin in diesem Serverlauf nicht verfügbar; vorhandener Playwright-Zugang für tatsächliche Chromium-Komponentenprüfungen verwendet. Keine angemeldeten Speicheraktionen, Safari-/physische Geräteabnahme. PostHog meldet weiterhin fehlendes `error_tracking:read`; daraus keine Fehlerfreiheit ableiten. Keine neue Messung, täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261212-profile-location-display/checks/`. Geplanter Veröffentlichungsbeleg: `/srv/cinegenius/handoffs/20261212-profile-location-display/production/receipt.safe.json`.

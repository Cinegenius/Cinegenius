# Location-Fotos: öffentliche Auswahl und Freigabe auf Anfrage · 14. Dezember 2026

## Umfang

Markus hat die weichere Vorschau freigegeben und die Veröffentlichung beauftragt. Seine letzte Präzisierung gilt für alle Kategorien, einschließlich Wohnungen und Häuser: Anbieter entscheiden selbst. Ein vorhandenes Hauptbild bleibt öffentlich; jedes weitere Bild lässt sich im regulären Location-Assistenten und unter Mein Bereich → Inserat bearbeiten einzeln öffentlich oder nur nach Freigabe anzeigen. Bestehende Angebote erhalten keine automatische Schutzmarkierung.

Die ursprüngliche Galerie bleibt. Geschützte Vorschauen sind getrennte, verkleinerte und weichgezeichnete Raster ohne EXIF; kein nur durch CSS verdecktes Original. Originale laufen weiterhin ausschließlich durch den bestehenden Medienleser mit frischer Berechtigungsprüfung. Keine gemeinsame CDN-Antwort, kein Next-Image-Optimizer für geschützte Vorschauen und keine privaten Originale in öffentlichen Galerie-Props/Lightboxes.

Angemeldete Interessenten nennen ihren konkreten Anlass. Der aktuelle Anbieter bzw. berechtigte Firmenbearbeiter kann freigeben, ablehnen oder zurückziehen. Bestehende Kontobenachrichtigungen führen zur Location; keine E-Mail. Anfrage allein gewährt keinen Zugriff. Kontowechsel, gegenseitige Sperren, gelöschte/gesperrte Konten, versteckte Inserate, Anbieterwechsel oder eine neue Auswahl geschützter Bilder entziehen die alte Freigabe. Reine Reihenfolgeänderungen erhalten sie. Bereits heruntergeladene Bilder können nicht zurückgerufen werden. Der Text erklärt dies.

Private Anfrageentwürfe verwenden die vorhandene kontogebundene Wiederaufnahme. Stabile Sendeschlüssel verhindern doppelte Anfragen/Benachrichtigungen; Versionsprüfungen schützen Entscheidungen. Anfragen werden bei Löschung beider beteiligter Konten entfernt. Das getrennte Serviceangebote-Formular erhält in diesem Paket keine neue Bildauswahl; native Installation und eigenständige native Formulare sind nicht Bestandteil.

## Datenbank und Betrieb

Migration `20261214121258_location_photo_privacy.sql`: eine RLS-geschützte, ausschließlich servicezugängliche Anfragetabelle; sieben neue Funktionen; enge additive Prüfung im aktuellen `readable_media_asset` und im aktuellen persönlichen Löschworker. Sämtliche alten Funktionsidentitäten, Eigentümer und ACLs sowie bestehende Tabellen/Trigger/Richtlinien bleiben erhalten.

Die gehostete Rollbackprobe vergleicht 339 bestehende Funktionen und 173 Tabellen, alle bestehenden Fremdschlüssel und alle bisherigen Fingerprint-Bestandteile. Die zwei neuen Fremdschlüssel verändern erwartungsgemäß den über alle Fremdschlüssel gebildeten Purge-Fingerprint. Die Prüfung reproduziert alten und neuen Hash unabhängig und erlaubt exakt diese beiden Ergänzungen. Nur der überprüfte Katalog und diese neue Prüfsumme werden anschließend gebunden; Schalter, Writer-/Grace-Zeiten und Aufbewahrung bleiben unverändert. Aktive Kontolöschung bleibt bereit, endgültiger Provider-/Backupabschluss aus. Die Restore-Bindung wird nach tatsächlicher Anwendung separat nachgelesen.

Lesende Bestandsprüfung: 163 weitere Location-Fotos, sämtliche mit kanonischer privater Storage-Bindung, keine Legacy-Public-Referenzen und keine fehlende Bindung. Keine Umklassifizierung oder Umschreibung von Kundenfotos.

## Nachweise und Grenzen

- 13 tatsächliche lokale PostgreSQL/PGlite-Fälle für Rechte, Versionen, Sperren, Freigabe/Widerruf, Anbieterwechsel, öffentliche Altdaten und Löschanschluss. Der lokale Cleanup-Test verwendet eine begrenzte Fixture; er ist kein vollständiger produktiver Löschlauf.
- 11 API-/Bildverarbeitungs-/Auswahlfälle, 94 angrenzende Medien-/Galerie-/Entwurfs-/Benachrichtigungsfälle, 22 bestehende Designfälle bestanden.
- 26 Chromium-Komponentenkonfigurationen bestanden: alle 17 Spracheditoren, Gastdarstellung bei 320–1440px, Anfrage mit Entwurf, Freigabe, Kontowechsel und Widerruf. Echte Komponenten; Clerk/HTTP-Antworten mit synthetischen Testdaten. Keine echte Anmeldung oder Kundenanfrage daraus ableiten.
- 17 Kataloge / 13.819 Schlüssel geprüft. Gezieltes Lint bestanden; sechs unveränderte bekannte Dashboard-Lintmeldungen separat gegen Ausgangsstand verglichen.
- Erster alleiniger TypeScript-Vorlauf erreichte das Standard-Heaplimit. Erster vollständiger Build kompilierte, sein Prozess endete vor Abschluss der Typprüfung mit Monitor-Exit 143; Gegenbeleg erhalten. Finaler vollständiger Build und Veröffentlichung werden in der Freigabequittung separat belegt.
- PostHog-Abfrage aktuell durch fehlendes `error_tracking:read` gesperrt. Keine neue Erfassung; täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261214-location-photo-privacy/`. Gehostete Veröffentlichung, echte angemeldete Livebedienung, Safari und physische Geräte sind unterschiedliche Nachweise; keine pauschale Abnahme.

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

## Tatsächlicher Livegang

Veröffentlicht als `956f2de7` / `dpl_BKhQFqpe2AXRyJeqNUjvn58ENZc6`, Abschluss 14. Dezember 2026, 12:49:03 UTC. Vollständiger lokaler Bau Exit 0 / 304,608 Sekunden / 2.992 unveränderte Produkteingaben. Ein Typprüfungsbefund in bereits eingegrenzten Formularzweigen wurde vorher korrigiert; ein weiterer Bau scheiterte am vollen lokalen Cache. Ausschließlich regenerierbare Build-Caches dieses Chats bereinigt. Alle Vorläufe erhalten. Regulärer geschützter gehosteter Bau Exit 0 / 199,852 Sekunden; sämtliche 4.059 Releaseeingaben und 44 Umgebungsmetadaten unverändert.

Migration atomar angewendet und frisch nachgelesen: Kundenzeilen unverändert, private Anfragetabelle leer, RLS/Clientrechte geprüft. Aktive Löschung und Purge weiter bereit; Abschlussregel aus. Exakte Konto-/Teamprüfsummen und die anhand ihrer Bestandteile geprüfte neue Purge-Prüfsumme gebunden; Restore-Operator-Quellen, Ledger und Zugangsdaten unverändert. Keine echte Anfrage oder Kundenbenachrichtigung erzeugt.

25 HTTP-Fälle auf beiden .co-Einstiegen sowie vier anonyme Chromium-Konfigurationen (320/1440px) bestanden, vorhandene öffentliche Galerie/Lightbox und gleichhostige Anmeldung erreichbar, keine Seiten-/Konsolenfehler oder Browser-API-Schreibaufrufe. Der erste HTTP-Harness folgte einem POST-308 nicht; ausschließlich auf explizites gleichpfadiges Weiterleiten zum geprüften www-Host korrigiert. Kein zweiter Deploy. Frisches kurzes Runtime-Fenster bis 12:50:11 UTC ohne Fehler; kein dauerhafter Erfolgsbeweis. Echte angemeldete Freigabe zwischen zwei Konten, Safari und physische Geräte separat. .de ausschließlich Provider-Metadatum.

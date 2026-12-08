# Profilbesuche und persönlicher Standort · 8. Dezember 2026

Vorbereitet auf `dd87a041` (Ausweis-Verifizierung und Aktivität bereits dort entfernt), **nicht veröffentlicht**. Markus beauftragt die Entfernung der Profilbesuche und ausschließlich Stadt/Ort als persönlichen Standort.

## Änderung

- Beide Aufzeichnungsaufrufe und der Besuchsschreiber entfernt. Der alte Statistik-Endpunkt antwortet ohne Auth-/Datenbankzugriff mit 410 und `no-store`; keine erfundenen Nullstatistiken.
- Migration `20261208082551_retire_profile_visits.sql` löscht ausschließlich `profile_views` und `profile_view_daily`. Ein `ENABLE ALWAYS`-Trigger verwirft alte INSERT-/UPDATE-Versuche. Tabellenidentitäten, bestehende Rechte/RLS und die Kontolöschregeln bleiben erhalten. Likes und andere Inhalte werden nicht verändert. Die Migration wurde **nur lokal** ausgeführt.
- Profil-POST/PATCH speichern Stadt, optionale Region und Land, einschließlich einer bereinigten Kompatibilitätsangabe. Erkennbare Straßen-/Hausnummer-/Postleitzahl-Formate ergeben einen lokalisierten Fehler am Standortfeld. Explizite Katalogauswahl erlaubt auch nummerierte/internationale Ortsnamen. Manuelle kleinere Orte bleiben möglich.
- Bestätigte Ortsidentitäten bleiben bei unveränderten älteren Eingaben und gleichwertigen Namensvarianten erhalten. Private Anschriften werden dabei nicht erneut als `place_original` gespeichert.
- Öffentliche Profilprojektionen entfernen alte Anschrift-/Postleitzahl-/Originalfelder und gespeicherte genaue Koordinaten vor der Ausgabe. Karten ergänzen weiterhin ausschließlich die separate Stadtmittelpunkt-Projektion. Verborgene Standorte entfernen auch die alten getrennten Ortsfelder.
- Persönliche Ortsfelder in Profilentwürfen und im Einrichtungsfortschritt werden beim Speichern und Lesen bereinigt. Andere Formulare, Bilder, Tätigkeiten und Fortschritt bleiben erhalten. Firmen- und Inseratsentwürfe behalten ihren eigenen Adressvertrag.
- Hinweis direkt in der persönlichen Stadtauswahl, Datenschutzhinweis und Aufbewahrungsbezeichnung in allen 17 Sprachen angepasst.

## Nachweise

Belegordner: `/srv/cinegenius/handoffs/20261208-profile-location-privacy/`.

- 119 abschließende Fachfälle für Schreiben/Lesen, Bestandsschutz, Ortsidentität, öffentliche Projektion, private Entwürfe und tatsächliche lokale SQL-Löschung bestanden. Darin enthalten: 50 gemeinsame Fälle, ein zusätzlicher tatsächlicher Onboardingfall und 68 öffentliche Crew-/Such-/Favoriten-/Berechtigungsfälle. Die erneut ausgeführten 13 bestehenden Onboardingfälle werden nicht doppelt gezählt.
- Alle Katalogorte durch die persönliche Schreib- und Ausgabeprojektion geprüft. Erster Gegenfall mit einem internationalen Apostroph korrigiert; bestätigte Katalogschreibweisen bleiben erhalten. Frühere Erwartung einer verlustlosen Rohadresse im alten Ortstest an den neuen Stadtvertrag angepasst.
- 34 tatsächliche Chromium-Komponentenkonfigurationen: 17 Sprachen bei 320/1280 px, Stadtauswahl per Tastatur, manuelle Orte, sichtbarer Hinweis und kein horizontaler Seitenüberlauf. Tatsächlicher `PlaceField`, synthetische Suchantworten; keine echte Registrierung oder Live-Mitgliederdaten. Frühe Vorschauharnessfehler (fehlende Zeichensatzdeklaration, zu breit gewählter Option-Selektor, ein Browserabsturz) separat erhalten. Ein zusätzlicher Onboardingtest hatte zunächst eine lokale Variablenüberschattung; nur der Test wurde korrigiert, danach 14/14 Fälle bestanden.
- 22 Designfälle, 17 Kataloge und gezieltes ESLint bestanden. Vollständiger Next-/TypeScript-Bau mit Exit 0 bestanden. Kompilierung 4,8 Minuten, TypeScript 92 Sekunden.

## Grenzen und Veröffentlichung

Keine Live-Datenänderung, Kundenmail, neue Telemetrie oder native Installation. Die Besuchstabellen sind live noch nicht bereinigt. Historische Anschriften in privaten Beständen werden nicht als vollständig physisch gelöscht behauptet: öffentliche Ausgabe ist geschützt; Speichern ersetzt persönliche Standortwerte, alte gesonderte Bestände/Backups brauchen eine getrennte Inventur. Freitexte wie Biografien werden nicht semantisch nach Anschriften durchsucht; manuelle Ortsangaben sind keine amtlich bestätigten Identitäten.

PostHog-Nachlese scheitert weiterhin an fehlendem `action:read`. Keine Erfolgsannahme aus fehlenden Messdaten, keine Lockerung der Zustimmung und kein täglicher Prüfagent.

Vor Veröffentlichung die eng begrenzte Migration auf dem gebundenen aktuellen Datenbankstand anwenden und Nullbestand/Trigger/ACLs sowie unveränderte Fremdbestände nachlesen. Bestehende Wiederherstellungsbelege auf den neuen Stand binden; diese Migration muss nach einer Wiederherstellung vor der Freigabe der Anwendung erhalten bzw. erneut angewandt werden. Keine Behauptung einer Löschung von Anbieterbackups. Danach nur den geprüften sauberen aktuellen Hauptstand über den geschützten Veröffentlichungsweg veröffentlichen. Markus' neuer Veröffentlichungsauftrag steht aus.

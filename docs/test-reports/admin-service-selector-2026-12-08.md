# Servicezugänge einzeln auswählen

Stand: 8. Dezember 2026. Auf `3bd03e98` vorbereitet, noch nicht veröffentlicht.

Unter **Adminbereich → Team & Rechte** steht die Vergabe betreuter Angebote jetzt unmittelbar oben. Hauptadmins wählen eine vorhandene Person oder deren bestätigte Konto-E-Mail, danach ein Land und **Locations betreuen**, **Marktplatz betreuen** oder beides. Bestehende Mitgliedschaften sind angehakt; ein gemeinsamer Speichern-Knopf übernimmt die Änderungen. Fehlende Länder-Servicebereiche werden dabei über den bestehenden Befehl angelegt. Hauptadmins erscheinen mit unverändertem Vollzugriff. Die zwölf separaten Prüfrechte für öffentliche Inhalte bleiben darunter erreichbar.

## Schutz beim Speichern

- Vor dem Speichern werden Person und Rechte erneut gelesen. Nur ausdrücklich geänderte Häkchen führen zu Mitgliedschaftsbefehlen. Zurückgenommene Eingaben werden entfernt; andere Länder und Moderationsrechte bleiben unberührt.
- Bestehende Personen werden zusätzlich zur bestätigten E-Mail an ihre Konto-ID gebunden. Hat die E-Mail inzwischen einen anderen Inhaber, verweigert die API die Vergabe mit 409. Rollen, Passwortfreigabe, Herkunftsprüfung und Ländergrenzen bleiben zwingend.
- Ein bereits gespeicherter Teil bleibt bei einem Fehler bestätigt; ein bewusster Wiederholungsversuch sendet nur noch offene Änderungen. Ein gescheitertes Nachlesen wird gesondert angezeigt. Ein Kontowechsel oder das Verlassen des Formulars beendet weitere Befehle; bereits eingegangene Befehle sind dadurch nicht rückgängig gemacht.
- Wechsel von Person, Land und Seite verwendet die vorhandene Warnung für ungespeicherte Änderungen. Es gibt kein automatisches Speichern von Rechten. Bekannte Mitgliedschaften lassen sich auch bei gesperrtem Konto per Konto-ID entziehen.

## Prüfungen

95 API-/Team-/Passwortfälle bestanden, einschließlich zwei neuer Gegenfälle für die Bindung der ausgewählten Person an die bestätigte E-Mail. 22 gemeinsame Designprüfungen, alle 17 Sprachkataloge und ESLint bestanden.

35 tatsächliche Chromium-Komponentenkonfigurationen bestanden: 34 im abschließenden Lauf sowie ein zusätzlicher Fall für eine bisher nicht im Teamverzeichnis stehende Person. Abgedeckt sind vorhandene Häkchen, Einzelentzug, Länderwechsel, verworfene Änderungen, beide Bereiche, Teilfehler und Wiederholung, fehlgeschlagene Vorab-/Abschlussabfragen, zwischenzeitliche Vergaben, geänderte Identität, neue Länderbereiche, Hauptadmins, Kontowechsel, Konto-E-Mail und Entzug bei gesperrtem Konto. Darstellung bei 320/393/1280 Pixeln und in allen 17 Sprachen geprüft. Die Prüfumgebung verwendet tatsächliche Komponenten und kontrollierte Antworten; keine echten Mitarbeiterrechte wurden zu Testzwecken geändert.

Der zuerst gemessene fehlende eindeutige Auswahlname ist korrigiert. Ein zusätzlicher Gegenfall reproduzierte eine unbeabsichtigte Entziehung nach Setzen und Zurücknehmen eines Häkchens; das Entfernen dieses unveränderten Eingabewerts behebt ihn. Die ursprünglichen Fehlerbelege bleiben erhalten. Die Detail-JSON des 34er-Laufs wurde durch den einzelnen Zusatzlauf überschrieben; sein erfolgreicher Gesamtlauf und das ausgeführte Skript bleiben separat erhalten. Keine zusätzlichen Fälle aus überlappenden Vorläufen addiert.

Vollständiger erster und finaler lokaler Next-/TypeScript-Bau bestanden. Der Abschlussbau meldet Exit 0 nach 126,453 Sekunden und 3437 unveränderte, gebundene nicht-dokumentarische Eingaben; Beleg `build-final.safe.json`. Die lokalen öffentlichen Vorberechnungen melden ohne Produktionszugangsdaten erwartete Datenbank-Fallbacks; dies ist keine Abnahme echter Mitgliederdaten.

## Betrieb und Grenzen

Keine Migration, echten Rechteänderungen, Veröffentlichung, zusätzlichen E-Mails, Providerkonfiguration oder native Installation. PostHog vorher/nachher für `/admin/team` gelesen: keine erfassten Ergebnisse. Private Adminabläufe werden nicht neu instrumentiert; die leere Auswertung ist kein Funktionsnachweis. Der tägliche Websiteprüfer bleibt deaktiviert. Angemeldete Live-Bedienung, physische Geräte und WebKit sind nicht neu geprüft.

Für APP: vorhandene Endpunkte und Servicekennungen `location`/`market` bleiben erhalten. Der optionale `targetUserId` bindet eine Vergabe zusätzlich an die serverseitig aufgelöste Identität. Native Quellen wurden nicht verändert; dieser Bericht ist eine unveröffentlichte Übergabe.

Belege: `/srv/cinegenius/handoffs/20261208-admin-service-selector/`, insbesondere `tests-final.log`, `browser/final.log`, `browser/new-person.log`, die unveränderten Vorher-Fehlerbelege, `lint-final.log`, `design.log`, `i18n.log` und die beiden PostHog-Antworten.

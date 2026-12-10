# Private Projektplanung · APP-Backend · 10. Dezember 2026

Vorbereitet auf a30561829304d4c6edf464245c40127e1ac606fd. Keine Veröffentlichung,
gehostete Migration, Pilot-/Rechteänderung, Einladung oder native Installation.
WEB integriert die Oberfläche und übernimmt erst danach den gemeinsamen Vollbau.
Die bestehenden strikten Projekt-/Datei-/Native-Antworten und .cgwork-Originale bleiben unverändert.

## Separater Vertrag

`lib/workspace-planning-types.ts` ist der verbindliche Typvertrag.
`createWorkspacePlanningClient({accountId,assertCurrent,signal,origin?,fetch?})`:

- `participants(project)` liefert aktuelle tatsächlich zuweisbare Konten aller realen
  mine/team/project-Projekte. `displayName` ist nur nach Profilberechtigung gesetzt,
  sonst null. Keine Kontaktdaten, Profilkopien oder erratenen Namen.
- `list(project, 'detail'|'task'|'event', {cursor?})`: höchstens 50 Zeilen,
  UUID-Schlüsselcursor, vollständige Daten durch sequenzielles Weiterladen.
- `saveDetail(project,{id:referenceId,revision},input)`; revision 0 erzeugt die
  erste interne Entscheidung zur bestehenden Referenz. Fehlendes bleibt null.
- `createTask/updateTask`, `createEvent/updateEvent`, `remove(project,kind,item)`.
  Updates/Löschung benötigen die zuletzt bestätigte Revision; niemals `+1` annehmen.

Eigener Endpoint `/api/work/browser/projects/[id]/planning`:
GET `kind` und optional `cursor`, oder ausschließlich `view=participants`.
POST `{version:1,accountId,action,p}` mit `save_detail/save_task/save_event` und
`p={key,id,revision,input}`, bzw. `remove_*` mit `p={key,id,revision}`.
Antwortformat `cinegenius.workspace-planning`, version 1, accountId, aktuelles
project/canEdit plus items/nextCursor, item oder removed. Browserauthentifizierung,
Session-/Accountbindung, Originprüfung, Pilotbegrenzung und no-store unverändert.
RPC `workspace_team_file_browser_planning_v1`, ausschließlich serverseitig.
Virtuelle Teamwurzeln werden nicht stillschweigend zu Projekten umgewandelt.

## Bedeutung und Grenzen

Interne Auswahlstatus shortlisted/selected/rejected sind keine Buchung oder
Verfügbarkeitszusage. Aufgabenstatus open/inProgress/done/cancelled, Priorität
low/normal/high/urgent; Termine scouting/meeting/shootDay. Gemeinsame UUIDs für
Liste, Kanban und Kalender. Kein separater Kalenderbestand.

Kalendertage bleiben `YYYY-MM-DD` (1900–2199). All-day-Termine haben ein exklusives
endDate; Einsatzzeiträume einschließlich endDate. Timed-Termine/Fristen benötigen
kanonische UTC-ISO-Zeitpunkte mit Millisekunden plus tatsächlicher IANA-Zeitzone.
Keine stillschweigende Auflösung mehrdeutiger lokaler Uhrzeiten. Kosten sind
Dezimalstrings in Hauptwährungseinheiten, bis zwölf Ganzzahl-/sechs Nachkommastellen,
mit explizitem aktuellem Währungscode; keine Umrechnung oder Nullpreis-Annahme.
Menge ganzzahlig 1–1.000.000 oder null. Department/function sind freie interne
Projektangaben, keine Überschreibung der zentralen Berufs-/Quellkataloge.

Referenzen und Dateien müssen zum selben Projekt gehören. Verknüpfungen erzeugen
keine Originale, Rechte, Veröffentlichung oder Nachricht. Originalinformationen
werden weiterhin separat mit aktuellen Quellenrechten gelesen. Gelöschte Referenzen
entfernen ihre Details/Links; gelöschte Dateien ihre Links. Nicht mehr lesbare oder
zur Löschung gesperrte Dateien werden nicht als erreichbare Anhänge projiziert.

Client: aktuelle Accountbindung vor/nach Übertragung, Abbruch bei dispose,
veraltete Listenantworten verworfen, maximal 2 MiB Antwort. Unbestätigte Mutationen
behalten Schlüssel/UUID im laufenden Client, auch bei anderer Objektfeldreihenfolge.
Nach Neustart müssen kanonische Listen neu gelesen werden; keine automatische
Wiederholung über einen neuen Client hinweg. Private Inhalte nicht in Browserstorage.

## SQL und Löschung

Migration `20261210202251_workspace_project_planning.sql`: neue strukturierte
Planning-Tabellen, normalisierte Referenz-/Dateilinks, minimaler Idempotenzbeleg
ohne Inhaltskopie. Globale monotone Integerrevision verhindert Überschreiben nach
Löschen/Neuanlegen derselben ID. Identitätsbereinigung und Link-Cascades erhöhen die
Revision ebenfalls. Bestehende Funktionen/OIDs/Owner/ACLs unverändert. RLS an,
anon/authenticated ohne direkte Rechte. Bestehender Browserfingerprint umfasst
neue Tabellen, Helfer, Indizes, Constraints und Trigger; aktuelle Prüf-/Restorepins
werden nicht automatisch geändert oder freigegeben.

Kontolöschung ungeteilter Projekte entfernt neue Daten über bestehenden Worker und
Cascades. Bei geteilten Projekten bleibt die bestehende `needs_review`-Grenze mit
alten Mitgliedschaften erhalten; fremde Arbeit wird nicht entfernt. Gesperrte
Zuordnungen werden sofort null projiziert, physisch beim tatsächlichen Entfernen
der Mitgliedschaft gelöscht. Der lokale Gegenfall zeigte ausdrücklich weiter
vorhandene alte Team-/Projektmitgliedschaften. Kein erfundener Gesamtabschluss.
Projektlöschung nutzt unverändert Bestätigung, frischen Versionsstand, bestehende
Restorequarantäne und Worker. Keine zusätzlichen Backups; keine Aussage über
bereits vorhandene Dienstleister-/Sicherungsreste.

## Prüfbeleg und Abgrenzung

Belege: `/srv/cinegenius/handoffs/20261210-workspace-planning/app/`.

- 42 neue Integrations-/Migrationsfälle: tatsächliche lokale SQL-, API- und
  Clientabläufe, drei Projektscopes, aktuelle Rechte/Zuordnungen, CAS/Replay,
  Datum/DST/Nullwerte, Uploadverknüpfung, Paginierung, Profilprivatsphäre,
  Kontowechselabwehr, lokale Account-/Projektworker, stale Löschbestätigung,
  vorhandener Restorefence, Metadaten-/Funktionsparität und vollständiger Rollback.
- 23 reine Wire-/Validierungsfälle: späte/überholte Antworten, dispose,
  Fehlerwiederholung, geschlossenes Format, Unicode >512 KiB und Eingabegrenzen.
- 32 angrenzende Projekt-/Datei-/Quellenfälle **mit neuer Migration** über
  `CG_PLANNING_FIXTURES=1`; zusätzlicher älterer Vergleichslauf separat erhalten.
- Gezielte strikte TypeScriptprüfung null Diagnosen; ESLint und diff-check bestanden.

PGlite und synthetische Konten/Dateien, keine echten Dienste oder Kundendaten.
Kein Nachweis echter paralleler Datenbanksitzungen, angemeldeter Browserbedienung,
WebKit/iPhone-/Sensorbedienung oder neuer nativer Funktion. Datums-/Textprüfungen
sind keine Abnahme aller 17 Sprachoberflächen; UI/Katalogprüfung liegt bei WEB.
Kein lokaler/gehosteter Gesamtbau in dieser Teilaufgabe.

Erste Test-Syntax, fehlende synthetische Privacyspalten und strip-only-Loaderfehler
sind separat erhalten. Die anfängliche Erwartung eines vollständigen geteilten
Kontoabschlusses wurde anhand bestehender Mitgliedschaften widerlegt, nicht durch
Abschwächen der Produktrechte umgangen. Keine Veröffentlichung aus diesen Tests.

# Firmenweg und Einrichtungserinnerungen · 2. Dezember 2026

Markus hat automatische Erinnerungen beauftragt, anschließend den verwirrenden Firmenweg angesprochen und die Trennung vom freiwilligen Crewprofil bestätigt. „stell auch live“ autorisiert am 2. Dezember die Veröffentlichung dieses Gesamtumfangs. Veröffentlichung und Aktivierung sind im abschließenden Produktionsbeleg unten nachgewiesen.

## Firmenanlage

- Bei alleiniger Firmenwahl entfällt der persönliche Wohnortschritt. Firmenstandort und bisherige Pflichtfelder bleiben erhalten. Crew, Talent und kombinierte Altentwürfe behalten ihre vorhandenen Ortsprüfungen.
- Alte Firmenentwürfe am persönlichen Ortsschritt öffnen die Firmendaten. Bereits gespeicherte persönliche Ortswerte, Firmenfelder und Kontaktpersonen werden nicht gelöscht. Bei Wechsel zurück zu Crew wird die persönliche Ortsangabe wieder angeboten.
- Kontoidentität wird als Kontoname erklärt. Die veraltete Aufforderung zur Neuanlage eines Sucherkontos ist aus dem Begrüßungstext entfernt; bestehende Sucherkonten und ihre Auswahl bleiben erhalten.
- Firmenangaben, Firmenlogo/Beschreibung, Firmenprüfung und „Firma veröffentlichen“ sind eindeutig beschriftet. Ansprechpartner bedeutet Firmenkontakt; keine automatische Crewprofilerstellung.
- Nach erfolgreichem Firmenabschluss kann ein Konto ohne vorhandenes Personenprofil freiwillig den bestehenden persönlichen Editor `/profile` öffnen. Der Link allein erzeugt kein Profil und veröffentlicht keine persönlichen Angaben.
- Weiterhin dieselben gespeicherten Request-Keys und expliziten Abschluss-/Sichtbarkeitsprüfungen. Kein Firmen- oder Profilbestand wird nachträglich geändert.

## Erinnerungen

Geschützte Administration `/admin/setup-reminders`, mit Einstieg auf der Adminstartseite. Einschalten, erste/zweite Frist, englische Betreff-/Textvorlagen, paginierte Empfängervorschau und Verlauf. Fehler erhalten Eingaben; aktuelle Revision verhindert stilles Überschreiben fremder Einstellungsänderungen. Ein Kontowechsel verwirft fremde Antworten/Entwürfe. Speichern friert Eingabefelder bis zur Antwort ein.

Standard ist eine Nachricht frühestens nach drei Tagen, eine letzte frühestens nach zehn Tagen. Die zweite liegt außerdem mindestens `second_days-first_days` Tage nach dem tatsächlichen ersten Versand. Maximal zwei Stufen; keine dritte Erinnerung. Nach erfolgreicher Einrichtung, eingerichtetem Personenprofil, veröffentlichter Firma, eingereichtem Angebot, Sperrung, Kontolöschung oder Abmeldung wird nicht weiter erinnert. Unbestätigte E-Mail-Adressen sind ausgeschlossen. Fotos und Zusatzberufe sind keine Abschlussbedingung. Vor dem Versand werden Konto, Empfänger, Abschluss, Einstellungsversion und Abmeldung frisch geprüft; ein bereits an den Maildienst übergebener Versand kann nicht nachträglich zurückgezogen werden.

Erste Aktivierung setzt einen dauerhaften Stichtag. Nur später registrierte Konten werden automatisch berücksichtigt. Ältere Konten erfordern eine ausdrückliche einzelne Adminauswahl. Ausschalten/Wiedereinschalten verschiebt den Stichtag nicht und reaktiviert keine Abmeldung. Kein pauschaler Bestandsversand.

Die Automation ist nur mit `VERCEL_ENV=production`, `SETUP_REMINDERS_ENABLED=true`, vorhandenem Resend-Zugang und aktivierter Datenbankeinstellung wirksam. Stündlicher Cron zur Minute 15 prüft den bestehenden `CRON_SECRET`; HEAD löst keinen Versand aus. Globale kurze Lease, höchstens fünf fällige Konten je Lauf, begrenzte Laufzeit. Resend erhält pro Stufe eine stabile Zustell-ID und unveränderten Payload. Wiederholungen enden nach höchstens fünf Versuchen und vor Ablauf von 23 Stunden; unklare Übergaben werden geschlossen statt nach dem 24-Stunden-Idempotenzfenster neu versandt. Der Verlauf nennt bewusst „an E-Mail-Dienst übergeben“, nicht zugestellt, gelesen oder spamfrei.

Abmeldung über eine bewusste Bestätigung auf `/reminders/unsubscribe#token=…`; ein GET oder Mail-Linkscanner löst sie nicht aus. Token bleibt im Fragment, wird nicht an Seiten-/Zugriffslogs übertragen und aus Sentry-Ereignissen, Breadcrumbs und Traces entfernt. Unbekannte und bereits verwendete Token geben dieselbe Antwort. Kein öffentliches Konto-/E-Mail-Lookup. PostHog erfasst diese Route nicht.

## Gemeinsamer Web-/Appvertrag

Die Nachricht ist englisch, die Oberfläche folgt der gewählten Sprache. Bestehende geschützte Fortsetzungsziele:

| Gespeicherter Stand | Ziel |
| --- | --- |
| Gemeinsamer laufender Entwurf | `/profile-setup?resume=1` |
| Noch kein Entwurf | `/profile-setup?welcome=1` |
| Alter Firmenentwurf | `/company-setup?onboarding=1&resume=1` |
| Alter Talententwurf | `/guided-profile?resume=1` |
| Alter Locationentwurf | `/guided-listing?type=location&resume=1` |
| Alter Marktplatzentwurf | `/guided-listing?type=equipment&resume=1` |

Die reguläre Anmeldung erhält Pfad und Query über `redirect_url`; keine Anmeldung oder Veröffentlichung durch den Link selbst. Nur der aktuell angemeldete Benutzer kann seinen eigenen privaten Entwurf laden. Die Mail fordert ausdrücklich die Anmeldung mit demselben Konto. Kein Empfänger-ID-Parameter, kein Zugriff auf fremde Entwürfe. Eine andere angemeldete Person sieht ausschließlich ihren eigenen Stand. Native Quellen, Installationen, Work, Teamrechte und App-Freigaben bleiben unverändert. Physische iPhone-/Android-Abnahme separat.

## Migration und Aktivierung

Gezielt `20261202111007_setup_reminder_automation.sql` vor abhängigem Webstand anwenden. Sie ergänzt drei private RLS-Tabellen und sieben ausschließlich für service_role zugängliche Funktionen. Keine öffentlichen Inhalte migrieren. Vorhandene Audit-Tabelle mit realen `outcome`-/`reason`-Prüfungen wiederverwenden. Kontolöschung bereinigt Erinnerungsdaten und Payloads vor dem bisherigen Löschablauf.

Produktionsausführung atomar, kurze Sperrfristen, Inhaltshashes von Firmen/Profilen/Inseraten vor/nach innerhalb derselben Transaktion vergleichen. Neue Tabellen bleiben zunächst deaktiviert und leer. Genau einen neuen serverseitigen Produktionswert ergänzen; alle bisherigen Umgebungsmetadaten erhalten. Nach READY und Prüfung beider .co-Adressen die beauftragte 3-/10-Tage-Automatik einschalten; keine alten Konten einschreiben, keine Testmail versenden. SQL-Einstellungen sind der unmittelbare Ausschalter.

## Untersuchung des gemeldeten Firmenfalls

Die produktive Untersuchung war ausschließlich lesend. Firmenname, Standort, zwei Branchen und strukturierter Ansprechpartner waren privat gespeichert und gültig. Kein endgültig gespeicherter Firmeneintrag, kein Abschluss-Request-Key. Im passenden Zeitfenster waren Einrichtungs-/Kontaktanfragen erfolgreich; kein Firmen-POST sichtbar. Daraus folgt kein Nachweis eines Browserfehlers oder bewussten Abbruchs. Ein synthetischer Fall mit derselben Feldstruktur ließ sich mit der echten Wizard-Komponente bis zur Firma abschließen. Keine Kundeneingaben geändert und keine Supportnachricht gesendet. Personenbezogene Diagnosebelege liegen nur im privaten Handoff, nicht im Repository.

## Prüfbelege und Grenzen

Belege: `/srv/cinegenius/handoffs/20261202-setup-reminders/`.

- 145 gezielte Modell-/Wizard-/API-/SQL-/Proxyfälle: Abschlussbedingungen, fünf aktive Neuanlagewege, Firmen-/Crewwechsel, alter Ortsschritt, Wiederaufnahme, Abmelden, Wiederholung, fremde/stale Requests, keine frühe/mehrfache Nachricht. Eine alte Quellassertion zum festen Sechser-Zähler wurde auf die neue tatsächliche Schrittzahl angepasst; die zehn betroffenen Fälle danach vollständig bestanden.
- Lokale PGlite-Ausführung der tatsächlichen Migration mit echter Audit-Tabellendefinition, 14 Datenbank-/Rechtefälle. Produktions-Auditconstraints separat nur gelesen.
- Komponenten-Browserprüfungen verwenden echte AdminSetupReminders, ReminderUnsubscribe, ProfileSetupWizard und ResponsiblePersonFields, mit synthetischer Anmeldung/HTTP und Stubs unbeteiligter Formularbausteine. Kein echter Kunde, kein produktiver Schreibvorgang und keine Mail. Chromium und WebKit ersetzen keine physische Geräteabnahme.
- Sprach-/Layoutprüfung über alle 17 Kataloge; keine Erweiterung der Legacy-Hardcode-Ausnahmen. Neue Texte gelten auch für bestehende wiederaufgenommene Firmenentwürfe.
- Bestehende Lintbefunde werden mit unverändertem HEAD verglichen: Adminstart zwei Fehler/zwölf Warnungen, Wizard zwei Hook-Warnungen; keine neuen Befunde.

Browser: 38 Erinnerungs-Konfigurationen und 38 Firmen-Konfigurationen in Chromium/WebKit über alle 17 Sprachen, Deutsch zusätzlich 393/1280px (sonst 320px). Firmen-Speicherfehler behalten Eingaben; Wiederholung erzeugt genau eine Firma und kein Crewprofil. Nach der letzten Korrektur (entfallene private Ortskarte in der Übersicht) wurden die 38 Firmenfälle erneut erfolgreich geprüft. Lokale SQL-/Rechteprüfung und 22 Designfälle bestanden. Vollständiger abschließender Next-/TypeScript-Build bestanden (exit 0, 129 Sekunden); 1599 Baueingaben im abschließenden Abgleich unverändert. 12050 Schlüssel in 17 Katalogen ohne neue unübersetzte UI-Literale. Produktionsbelege folgen unten.

Produktionsmigration bereits atomar angewandt: Bestandshashes innerhalb derselben Transaktion unverändert, private Tabellen/alle sieben Funktionsrechte nachgeprüft. Neue Tabellen deaktiviert und leer; 24 bestehende Umgebungsmetadaten unverändert, genau ein neuer Produktionsschalter. Zu diesem Migrationszeitpunkt noch keine Aktivierung oder Nachricht.

## Veröffentlichungs- und Aktivierungsbeleg

Am 2. Dezember 2026 aus sauberem `main == origin/main` mit dem bestehenden bewachten Veröffentlichungsskript freigegeben: Runtime `d6c88521cba076340b19622a98ceeaa132986214`, Deployment `dpl_yKRhBDkwAEAkA92RQDBdq9viv1PP`. Der gehostete Sprach-/TypeScript-/Next-Bau ist abgeschlossen und READY; `www.cinegenius.co` und `cinegenius.co` zeigen unabhängig geprüft genau diesen Stand. Der lokale Log-Prozess endete mit 143 vor seinem Abschlussbeleg; das bereits übertragene Deployment lief weiter und wurde anschließend direkt über die Plattform einschließlich Build-Meilensteinen und Domainzuordnung bestätigt. Kein zweiter Upload und keine übersprungene Bauprüfung.

Die gezielte Migration wurde atomar ausgeführt. Alle bestehenden Inhalte der 81 Firmen, 307 Profile und 99 Inserate waren innerhalb dieser Transaktion vor/nach identisch. Drei private RLS-Tabellen und sieben ausschließlich für den Service erreichbare Funktionen nachgeprüft. Alle 24 vorhandenen Umgebungsmetadaten blieben unverändert; nur `SETUP_REMINDERS_ENABLED` für Produktion ergänzt. Der stündliche Cron zur Minute 15 ist im veröffentlichten Deployment registriert.

Nach 20 bestandenen anonymen Live-HTTP-Fällen und zwölf bestandenen Browserfällen (Chromium/WebKit, 393/1280px) wurde die beauftragte Automation aktiviert: **2. Dezember 2026, 11:46:03 UTC**, Revision 1, erste Erinnerung nach 3 Tagen, letzte nach 10 Tagen. Bestätigt: null eingeschriebene Konten, null Zustellversuche bei der Aktivierungsgegenprobe. Ältere Konten einschließlich des untersuchten Firmenfalls werden nicht automatisch aufgenommen. Keine Nachricht zu Testzwecken und keine individuellen Kundendaten geändert.

Live geprüft: öffentliche Abmeldeseite ohne automatischen Schreibvorgang, geschützter Adminzugang, Anmeldung mit erhaltenem Fortsetzungsziel einschließlich Query, geschützte APIs und Cron ohne anonyme Ausführung. Der erste Browserlauf traf mit einem ungenauen E-Mail-Feldselektor zusätzlich das Newsletterfeld; ausschließlich der Prüflocator wurde auf das vorhandene Anmeldefeld eingegrenzt und alle zwölf Fälle erneut erfolgreich ausgeführt. Keine dadurch notwendige Produktkorrektur.

Veröffentlichung und aktive Planung belegen noch keinen echten Mailversand oder Posteingangsempfang. Angemeldete Speicherung mit einem echten Kundenkonto und physische native Prüfung bleiben separat. Keine neue native Fassung installiert. Abschließender Beleg: `/srv/cinegenius/handoffs/20261202-setup-reminders/production/receipt.safe.json`.

# Doppelte Code-Mails · 17. Dezember 2026

Status: nach ausdrücklicher Freigabe veröffentlicht und öffentlich geprüft; tatsächliche neue Postfachzustellung nicht beobachtet. Ausgangspunkt `75dae6af`, Zweig `codex/auth-mail-once-20261217`. Markus meldet zwei verschiedene Code-Mails nach Neuregistrierung. Bestätigte Adresse nur im privaten Prüfvorgang; keine Codes oder Mailkörper in diesem Bericht.

## Nachgestellte Fehler und Korrektur

Der signierte `email.created`-Webhook ignorierte `delivered_by_clerk`. Dadurch konnte er eine bereits vom Anmeldedienst versendete Nachricht nochmals über Resend senden. Der Handler quittiert diese Ereignisse jetzt vor Sprachabfrage und Versand. Die Signaturprüfung bleibt davor erforderlich. Ältere signierte Ereignisse ohne dieses Feld behalten den bisherigen Versandweg.

Der bisherige HTML-Fallback nahm die erste alleinstehende sechsstellige Zahl als Code. Der Gegenfall mit einer sechsstelligen CSS-Farbe vor dem eigentlichen Code reproduziert einen falschen Code in der eigenen Vorlage. Nur gültige strukturierte `otp_code`-/`code`-Felder werden jetzt verwendet. Ohne diese Daten bleiben Originalbetreff und Originalinhalt des Anmeldediensts unverändert; kein erratener Code.

Resend erhält einen stabilen, gehashten Idempotenzschlüssel aus der signierten E-Mail-ID, bei alten Ereignissen aus der signierten Webhook-ID. Wiederholungen desselben Ereignisses verwenden denselben Schlüssel; ein ausdrücklich neu angeforderter Code hat eine andere E-Mail-ID und bleibt zustellbar. Keine Kontodaten oder Codes im Schlüssel. Resend hält diese Schlüssel laut Anbieter 24 Stunden; keine Behauptung einer unbegrenzten dauerhaften Exactly-once-Zustellung.

Keine Änderung an Anmelde-/Registrierungsoberfläche, Session-, Verifikations- oder Kontolöschregeln. Separate Willkommensnachricht nach erfolgreicher Kontoerstellung unverändert und ohne Anmeldecode. Keine neue Mail automatisch ausgelöst.

## Prüfung und Grenzen

- Acht neue Versandfälle reproduzieren vorher fünf Fehler; Originalgegenbeleg erhalten.
- 270 finale Fälle für Versand, Wiederholung über getrennte Workerfixtures, neue Codes, Providerfehler, Signaturgrenzen, Originalinhalt, 17-Sprachen-E-Mails und Registrierungsbestätigungen bestanden. Synthetische Transportgrenzen, keine echten Empfänger.
- Gezieltes ESLint ohne Fehler. Vollständiger Next-/TypeScript-Bau Exit 0/160,624 Sekunden. 17 Kataloge/14120 Schlüssel unverändert, keine neuen UI-Texte. Lokal fehlende Produktionsdatenzugänge sind kein Live-Datenbeleg.
- Der Server-Leseversuch für Clerk-Vorlagen erhielt HTTP403; keine Rechte erweitert. Der produktive Resend-Schlüssel wurde vom Anbieter nicht als Klartext geliefert; kein Versandprotokoll dadurch gelesen. Die ausdrücklich freigegebene Gmail-Nachlese über „Respond to greeting“ auf dem Mac sah zwei Mails um angezeigte 20:13 Uhr: gleicher Code, unterschiedliche deutsche/englische Vorlage. Vollständige Absenderadressen und HTML-/CSS-Abgleich konnten wegen Safari-Zeitüberschreitung nicht geprüft werden. Das ist ein begrenzter Postfachbefund; die konkrete Anbieterzuordnung beider Nachrichten ist nicht vollständig bestätigt. Keine Mails oder Codes verändert/versendet.
- Bei Vorbereitung keine Veröffentlichung; auch nach Livegang keine Migration, Providerkonfigurationsänderung, echte Code-Anforderung oder Kundenmail. Keine echte Anmeldung, Safari-/Geräteabnahme. Täglicher Prüfagent bleibt aus.

## Quellen

[Clerk: E-Mail-Zustellung](https://clerk.com/docs/guides/development/troubleshooting/email-deliverability), [Clerk: Webhooks](https://clerk.com/docs/guides/development/webhooks/overview), [Resend: Idempotenzschlüssel](https://resend.com/changelog/idempotency-keys), abgerufen 17. Dezember 2026. Installierte Clerk-Email-Typen enthalten `deliveredByClerk`; installierter Resend-SDK unterstützt `idempotencyKey` als Requestoption.

Belege: `/srv/cinegenius/handoffs/20261217-auth-mail-duplicates/`.

## Zusätzliche Firmen-Nachfrage

Aktuelle Produktionszuordnung am 17. Dezember erneut gelesen: unverändert Runtime `d3828dec`, 140 Kategorien in 13 Gruppen. Registrierung und Firmeneditor verwenden beide den gemeinsamen vollständigen Picker. Der öffentliche Verzeichnisfilter beschränkt Optionen weiterhin auf Kategorien mit tatsächlich veröffentlichten Firmen. Kein Kategorienverlust festgestellt; keine neue Kategorien-/Filteränderung beauftragt oder vorgenommen.

## Veröffentlichung und Nachprüfung

Nach Markus’ ausdrücklichem „ja“ als Runtime `254b2564` / Deployment `dpl_8QyrrSjyo1niWgTGE7BXFVqK5137` am 17. Dezember um 19:24:41 UTC veröffentlicht. Regulärer vollständiger gehosteter Next-/TypeScript-Bau Exit 0/128,797 Sekunden; 4143 Eingaben und 44 Umgebungsmetadaten unverändert. Zwölf Live-HTTP-Fälle, vier anonyme Auth-Browserkonfigurationen auf beiden .co-Einstiegen sowie zwei abgewiesene unsignierte Webhook-Proben bestanden. Kurzes Runtimefenster bis 19:26:37 UTC ohne Fehler; kein Dauerbeweis. Keine echte Code-Anforderung oder Testmail; neue tatsächliche Postfachzustellung noch nicht beobachtet. Keine Migration, Providerkonfigurationsänderung oder native Installation. Erster negativer Webhook-Test erwartete 400 vor der bestehenden 308-Weiterleitung; nur Prüfskript berichtigt, Gegenbeleg erhalten. Gehosteter Bau meldete einen Homepage-Empfehlungsfallback separat; keine Homepageänderung. Produktionsbeleg: `/srv/cinegenius/handoffs/20261217-auth-mail-duplicates/production/receipt.safe.json`.

Vier Browserfälle bei 393/1280 Pixeln: Anmelden und Registrieren, Auth-SDK vollständig geladen, ohne Seiten-/Konsolen-/Requestfehler. Keine Formulardaten eingegeben, keine signierten Ereignisse gesendet. Die .de-Zuordnung ist ausschließlich über Provider-Metadaten bestätigt. Bestehende Willkommensmails ohne Code bleiben unverändert. Der tägliche Prüfagent bleibt deaktiviert.

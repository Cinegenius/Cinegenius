# Account-/Shots-Anschluss auf dem aktiven Serverstand

Stand: 7. Dezember 2026. **Isoliert vorbereitet, nicht veröffentlicht oder aktiviert.** WEB führt den Gesamtabschluss einschließlich persönlicher Restdaten, bewahrter Organisationen/Beiträge und Medienübergabe. Native Quellen, Geräte, Produktionsdaten, Laufzeitschalter und Fristen wurden hier nicht geändert.

## Ursache und enge Änderung

Der aktuelle Worker ruft `account_erasure(..., 'shots_status', ...)` auf. Der tatsächlich exportierte veröffentlichte Dispatcher kennt diese Aktion nicht und liefert `PT400 / invalid_action`. Der bisherige isolierte Worker-Test ersetzt diesen Aufruf durch konstantes `done`; der historische Shots-Bridgetest bildet den neueren Active-Cleanup-/Working-/Restorestand nicht ab. Beides ist kein Nachweis für die aktuelle Kombination.

Die neue Migration `20261207165918_account_shots_active_bridge.sql` ergänzt den **aktuellen** Vertrag. Die historische Migration `20261130203354_account_erasure_shots_bridge.sql` darf dafür nicht nachträglich unverändert ausgeführt werden: Sie würde den aktuellen Working-Scrub überschreiben und erfasst bestehende Aufträge nicht.

- Neue Aufträge binden ihre eigenen Shots und verbergen sie atomar mit der bestehenden `erase_owner`-Operation.
- Bereits angenommene Aufträge werden bei `shots_status` unter aktueller Account-/Team-Lease idempotent gebunden. Kein pauschaler SQL-Backfill und keine erfundene Eigentümerzuordnung.
- Bestehende Shot-Originale, Uploadfrist, Bereinigung und drei zeitversetzte Nachprüfungen bleiben maßgeblich. Die Identität darf erst danach entfernt werden.
- Bereits geschlossene Reparatureinträge ohne belegte Eigentümerzuordnung bedeuten `review`, solange sie bestehen. Sie werden keinem Konto geraten zugeordnet. Das kann auch einen Auftrag ohne aktuell sichtbare eigene Shots aufhalten.
- Das zentrale Inventar sowie `prepare`, `cleanup`, `identity_prepare`, `identity_deleted`, `notice` **und** `notice_sent` behalten die Shots-Sperre. Auch ein älterer Auftrag im Zustand `waiting` kann sie nicht umgehen.
- Alle anderen Inventarposten bleiben Blocker. Freundschaften, gemeinsame Chatattribution und weitere persönliche Restdaten sind das separate WEB-Folgepaket, keine implizit erledigte Arbeit dieser Bridge.

Nur vier bestehende Funktionskörper ändern sich additiv: `write_guard`, `inventory`, `active_ready` und `public.account_erasure`. OIDs, Signaturen, Besitzer und bestehende ACLs bleiben erhalten; es entstehen keine umgehbaren Vorgänger-Aliase. Beide Receipt-Scrubs und der aktuelle Working-Scrub sind bytegleich erhalten. Sieben neue interne Funktionen und vier private RLS-Tabellen erhalten keine Client-/Service-Direktrechte.

Ein neuer Gegenfall fand einen tatsächlichen Fehler der zunächst übernommenen Guardidee: Die alleinige Prüfung des **neuen** Eigentümers erlaubte das Umhängen eines bereits gesperrten Shots. Die neue Ausnahme sperrt deshalb zuerst auch den bisherigen Eigentümer unter dessen Account-Lock. Nur die enge monotone Löschänderung bleibt zulässig.

## Prüfung

`lib/account-shots-active.test.mjs` führt tatsächlichen Account-Worker, Teamdatei-Worker, Shots-Cleanup-Worker und aktuelle SQL-Funktionen zusammen in PGlite aus. Die RPCs laufen als `service_role`. Storage, Identitätsanbieter und E-Mail sind ausschließlich synthetische Adapter; es werden keine externen Dienste angesprochen. Für die getesteten Funktionen wurden sechs unveränderte aktuelle Exportkörper zusätzlich gepinnt. Die übrige Fixture verwendet bestehende veröffentlichte Migrationen sowie ausdrücklich synthetische Voraussetzungen.

21 neue Fälle decken ab: reproduzierbarer Vorher-Fehler, erfolgreiche aktive Löschung ohne Shots bei weiterhin unbekanntem Closure-Vertrag, verzögerte Shot-Bereinigung, fremde Bilder, vorhandene Aufträge, falsche/abgelaufene/fremde Leases, Resurrection und Eigentümerwechsel, Uploadfrist, Storagefehler und Wiederholung, unzuordenbare Reparaturreste, sechs Arten Struktur-/Rechtedrift, Inventar und Identitätsgrenzen, tatsächlicher Restoreoperator mit alten/neuen Pins, gemeinsam bearbeitete Teamversionen, verbleibende persönliche Beziehungen sowie gesperrte Abschlussmitteilungen.

Der gemischte Teamfall bestätigt `team_done=true`, tatsächlich entfernte eigene Bytes und bytegleich erhaltene fremde Versionen. Die danach noch vorhandene Chatattribution ergibt erwartungsgemäß `needs_review`; es wird keine vollständige Kontolöschung behauptet.

Die angrenzende Suite umfasst 86 Fälle: zunächst 85 bestanden, ein Restore-CLI-Fall scheiterte ausschließlich am fehlenden lokalen Paket `@vercel/blob`. Nach Wechsel auf die vorhandenen vollständigen WEB-Abhängigkeiten (Lockfile sowie PGlite/TypeScript/Next-Pakete bytegleich) bestanden alle fünf Restoreoperatorfälle. Damit ist auch der zuvor blockierte Fall geprüft; die Zahlen überlappen. ESLint bestanden. Ein eigener vollständiger Bau wurde auf ausdrückliche Abstimmung nicht parallel gestartet; WEB baut den zusammengeführten Kandidaten. Laufprotokolle und Quellpins stehen im Übergabebeleg:
`/srv/cinegenius/handoffs/20261207-account-erasure-investigation/app-bridge-r1/receipt.safe.json`.

Separat wurde die Migration auf einer lokalen Rekonstruktion des frischen Serverkatalogs ausgeführt und vollständig zurückgerollt: 288 bestehende Funktionen in den vier betrachteten Schemas, exakt vier geänderte Körper, sieben neue Funktionen, 179 bestehende Tabellenmetadaten erhalten, keine Freigabezeile ergänzt. Grenzen dieser Rekonstruktion: vollständige Hosted-Owner-/ACL-/Policy-/Indexnachbildung fehlt; der Nachweis behauptet daher keine vollständige Hosted-Parität. Der strukturelle Fingerprint-/ACL-/RLS-Test erfolgt ergänzend in der Integrationsfixture.

Keine echte Anmeldung, Browser-/iPhone-Bedienung, Mehrverbindungsrennen, produktive Storage-/Clerk-/Mailantwort oder Produktionsmigration wurden hier geprüft. Synthetisch vorgerückte Fälligkeiten sind nur lokale Testdaten; sie ändern keine Produktionswartezeit. PostHog liefert hier keinen Nachweis eines erfolgreichen Löschablaufs; dessen Vorher-/Nachherabgleich liegt bei WEB.

## Integration und Freigabebindung

1. Diesen geprüften Commit nach dem aktuellen Hauptstand integrieren. Persönliche WEB-Bereinigung und dessen Worker-Manifeständerung danach gemeinsam prüfen; der bisherige Bridge-Test allein nimmt dieses Folgepaket nicht ab.
2. Die neue Migration zunächst gegen das **aktuelle vollständige** Katalog-/Daten-/Rechteabbild im Rücknahmetest prüfen. Die vorhandenen aktiven Flags, unbekannten Closure-Fristen, eigenen und gemeinsam bewahrten Inhalte unverändert binden.
3. Erst nach gemeinsamer Prüfung die neuen aktuellen Schema-, Team- und Shot-Fingerprints gezielt freigeben. Die Migration setzt selbst keine Reviewzeile und verändert keine Betriebsflags. `active_ready` verlangt zusätzlich den passenden Shot-Fingerprint.
4. Bestehenden Restoreoperator mit unveränderter Ledgeridentität/Schlüsseln und **neu tatsächlich ermittelten** Datenbank-/Team-/Restorepins binden. Ein alter Datenbankpin muss abgewiesen werden; kein Restore oder produktiver Testlöschauftrag ist Teil dieser Vorbereitung.
5. Laufende Aufträge können mit gültiger Lease fortgesetzt werden. Bereits nach wiederholtem Fehler auf `needs_review` gesetzte Aufträge benötigen den vorhandenen gezielten Retry mit aktueller Revision; keine blanket Statuskorrektur.

Der separate Aktivdatenabschluss ist weiterhin keine belegte Löschung aller Provider-/Sicherungskopien. Eine abschließende Mitteilung bleibt an den bestehenden geprüften Closure-Vertrag gebunden; fehlende Fristen werden nicht durch null Tage ersetzt.

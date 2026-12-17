# Profilabschluss: Linkprüfung und sichere Wiederholung · 17. Dezember 2026

Status: nach Markus’ ausdrücklichem „dann stell live“ am 17. Dezember 2026 veröffentlicht. Ausgangspunkt `c978d997948e4dac6fc7ae0c675f738ec6920d62`; Runtime `7711b73b5f434500d23e173615fa07ac437dffdc`, Deployment `dpl_FVVSGqZ1MjusxhhFfpQxFFdTJgaQ`.

## Befund und Änderung

Die lesende Untersuchung offener Profile fand einen aktuellen Firmenentwurf mit einer ungültigen Website-Adresse (Leerzeichen innerhalb der Adresse). Seine geringe Metadatengröße belegt keinen erschöpften Speicher. Für andere unvollständige Profile ist damit keine Ursache nachgewiesen. Anmeldung, Codezustellung und Profilabschluss bleiben getrennte Prüfbereiche.

Die vorherige Oberfläche ließ ungültige Links bis zur Schlussprüfung passieren und führte nicht zuverlässig zum betroffenen Feld zurück. Die gemeinsame Entwurfsprüfung kontrolliert Links jetzt beim Weitergehen, einschließlich vorhandener Website-Altfelder. Fehlende Adressen bei ausgefüllter Bezeichnung und doppelte Adressen werden im gemeinsamen Editor markiert. Der Abschluss führt zum bearbeitbaren Linkabschnitt zurück. Private Zwischenstände bleiben speicherbar; eine ungültige Schlussprüfung überschreibt keinen bestätigten Zwischenstand.

Ein zweiter reproduzierter Fehler erlaubte zwei unmittelbar aufeinanderfolgende Abschlussklicks mit verschiedenen Firmen-Anfrageschlüsseln. Eine synchrone Sperre verhindert parallele Abschlussversuche. Bei einer temporären Begrenzung beachten Profil-, Inserat- und Firmenabschluss die bestehende Warteanzeige. Die Wiederholung bleibt ausdrücklich durch den Nutzer ausgelöst. Bestehende Anfrageschlüssel und bestätigte Teilergebnisse bleiben erhalten.

Keine Änderung an Kontozugriff, Identitätsprüfung, Moderation, Veröffentlichungsvoraussetzungen oder Analytics-Erfassung. Keine Kundenkonten vervollständigt oder Kundendaten korrigiert.

## Prüfungen

- Drei gezielte Gegenfälle scheiterten vor der Korrektur: ungültiger Link ließ Weitergehen zu, fehlende Feldfokussierung, zwei Firmen-Schreibversuche. Originalprotokoll erhalten.
- Abschließend 94 Fach-/Handlerfälle bestanden. Darunter Wiederholung nach Verbindungsabbruch, temporärer Begrenzung und fehlgeschlagenem Abschluss, unveränderter Anfrageschlüssel sowie tatsächlicher Onboarding-Routenvertrag mit privater Speicherung und ungültiger Schlussprüfung.
- 18 tatsächliche Chromium-Konfigurationen mit allen 17 Sprachkatalogen, 320/393/1280 CSS-Pixeln. Echte Wizard-/Linkeditor-Komponenten, synthetisches Konto und lokale API-Antworten. Fremde Requests blockiert, keine Produktionsschreibzugriffe. Alle durchliefen ungültigen Link, Korrektur, simulierten 503-/429-Fehler, fehlgeschlagenen Abschluss und erfolgreiche ausdrückliche Wiederholung.
- Zwei überlappende deutsche Geometrien zusätzlich geprüft: ungültiges Feld nach abgeschlossener Scrollbewegung sichtbar oberhalb der Aktionsleiste. Erste Screenshots waren während der Scrollanimation entstanden; die Produktquelle wurde dafür nicht verändert. Finale schmale/breite Screenshots visuell geprüft.
- 17 Kataloge / 14.016 Schlüssel und 22 gemeinsame Designfälle bestanden. ESLint ohne Fehler; zwei bereits vorhandene Hook-Abhängigkeitswarnungen bleiben getrennt dokumentiert.
- Eine zunächst veraltete GET-Testfixture fehlte um aktuelle Imports. Nach Ergänzung der Abhängigkeiten bestand die gesamte gezielte Suite; vorherige Fehlprotokolle bleiben erhalten.
- Vollständiger lokaler Next-Bau mit dem vorgeschriebenen 4-GB-Heap abgeschlossen: Kompilierung, TypeScript, 211 statische Seiten und abschließende Routentabelle. Ohne lokale Produktionszugänge meldeten öffentliche Datenabfragen die fehlende Supabase-Konfiguration und verwendeten ihre Rückfallanzeige. Deshalb kein Nachweis realer Datenbank-Erreichbarkeit aus diesem Bau. Das Bauprotokoll ist vollständig erhalten; der ursprüngliche Tool-Prozessabschlusscode wurde nach Kontextwechsel nicht erneut ausgelesen.

## Grenzen und Übergabe

Keine echte Anmeldung, kein Kunden-OTP, kein Safari-/WebKit-/physischer App-Test. Die lokale Browserprüfung ersetzt nicht den angemeldeten Liveabschluss. Sie simuliert Fehlerantworten bewusst; daraus keine Behauptung einer fehlerfreien Produktionslaufzeit ableiten. Keine Änderung an Supabase-/Vercel-Kapazität oder Tarif.

Private Belege: `/srv/cinegenius/handoffs/20261217-signin-investigation/`. Der frühere allgemeine Anmeldeaudit (`report.md`, `receipt.safe.json`) bleibt unverändert getrennt; die hier beschriebenen Korrekturen sind dessen Folgearbeit. Die frühere breite Testauswahl hatte veraltete Fixtures; ihre Ergebnisse werden nicht als vollständig bestanden dargestellt.

## Veröffentlichung und Nachprüfung

Sauberes main per Fast-forward auf den unveränderten geprüften Commit übernommen und nach origin/main übertragen. Regulärer `npm run deploy:production` mit sämtlichen Schutzprüfungen und vollständigem gehostetem Next-/TypeScript-Bau: Exit 0, 131,284 Sekunden, Abschluss 16:26:22 UTC. 4136 Eingaben während des Livegangs unverändert, 44 Umgebungsmetadaten vorher/nachher identisch. Beide .co-Aliase zeigen READY auf dieselbe Runtime; .de nur über Provider-Metadaten geprüft. Bauhinweis „Recommendations unavailable“ separat erhalten.

Zwölf lesende HTTP-Fälle auf beiden .co-Einstiegen bestanden, einschließlich weiterhin geschützter Profil-/Onboarding-APIs. Vier anonyme Chromium-Konfigurationen bei 393/1280 Pixeln zeigten die Anmelde-/Registrierungsformulare mit vollständig geladenem Clerk-SDK. Ein Desktop-Vorlauf hatte trotz geladenem SDK einen abgebrochenen Client-Request; die gezielte Wiederholung war ohne Seiten-, HTTP- oder Requestfehler. Originalprotokolle bleiben erhalten, keine pauschale Behauptung von vier durchgehend fehlerfreien Läufen. Frühe Screenshots vor vollständig geladenem SDK wurden durch eine strengere Bereitschaftsprüfung ergänzt. Kein Kunden-OTP angefordert oder abgesendet.

Runtime-Kurzfenster 16:26:22–16:26:44,876 UTC ohne Fehlerrecords; kein dauerhafter Wirksamkeitsbeweis. Vor dem Livegang drei bestehende `/api/admin/places`-Fehler mit Code 42703 auf der alten Runtime, außerhalb des geänderten Profilabschlusses. PostHog-Fehlernachlese weiterhin durch fehlendes `error_tracking:read` begrenzt; keine neue Erfassung, täglicher Agent aus. Kunden müssen ihren Profilabschluss selbst bestätigen; bestehende offene Profile wurden nicht automatisch vervollständigt.

Livebeleg: `/srv/cinegenius/handoffs/20261217-signin-investigation/production/receipt.safe.json`. APP Entwicklung ist über Umfang und Veröffentlichung informiert.

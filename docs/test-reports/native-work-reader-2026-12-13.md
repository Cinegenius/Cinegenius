# Eigener nativer Work-Reader · WEB-Kandidat · 13. Dezember 2026

Status: **lokal vorbereitet, nicht veröffentlicht, keine native Geräteabnahme**. Ausgangspunkt `6e82686f8ab5cb5db9b0c70dde3f240413ec45f3`; dieser vorherige Kundenkorrektur-Release bleibt unabhängig live. Der lokale Chat APP hat Markus' anschließendes „dann date es up“ als nativen Anschlussauftrag bestätigt. WEB/APP stimmen den neuen Reader gemeinsam ab; vor dem gemeinsamen Review kein weiterer vollständiger Website-Bau oder Livegang.

## Vertrag und Verhalten

[Abgestimmtes Protokoll](../contracts/native-work-browser-container-v1.md). Ausschließlich eine optionale, flüchtige Darstellungsbindung für exakt `/work` mit eigenem Handler. Sie setzt weder die alte native Workspace-Capability noch den Teamcontainer und gewährt keine Rechte. Bestehende drei Pilotkonten, Datenbank, Flags, ACLs, Originale und lokale native Werkzeuge unverändert.

- Exakt sieben Eingabefelder und acht Standard-Antwortfelder; nur die ausdrückliche Browseraktion hat zusätzlich ein fest begrenztes `path`-Feld (neun Felder). Konto/Dokument/Nonce, fortlaufende Sequenz, neue Lease und konkrete Request-ID. Überholte Antworten und verspätete Entwurfsschutz-Callbacks können weder öffnen noch verlassen.
- Initiale Anzeige und Wiederaufnahme prüfen Konto/Zugriff, tatsächlichen Index bzw. Projekt/Dateien/Bibliothek, aktive Quellen-/Beteiligten-/Planungsleser und geöffnete Belege. Aktualisierte Inhalte werden vor `ready` in React übernommen.
- Verlassen verwendet den bestehenden `FormDraftProvider` mit `withinSurface`/`onStay`. Speichern muss bestätigt werden; Fehler, bereits beschäftigter Guard oder „Weiter bearbeiten“ erlauben kein Verlassen. Eine neuere Unterbrechung entwertet den alten Callback.
- Wiederaufnahme erhält den Editor und seine Änderungen. Fehler bleiben verdeckt; ausdrücklicher neuer Retry liest denselben behaltenen Arbeitsbereich neu. Initiale Zugriffsfehler können ebenfalls ohne Dokumentreload erneut geprüft werden.
- Ein nach frischen gültigen Projekt-/Quellenprüfungen festgestellter Receipt-409 bleibt der bestehende sichtbare Konflikt; lokale Eingaben werden nicht durch eine neuere Serverfassung überschrieben. 401/403/404 und fehlgeschlagene Quellenprüfungen erlauben kein `ready`.
- AppChrome und schwebender Genie entfallen nur im gültigen neuen Reader. Cookie-/Rechtshinweise werden nicht abgeschaltet. Normale Browsernavigation und vorhandener Teamreader bleiben getrennt.

Der anfänglich vermutete Fehler am Index-Resume wurde **widerlegt**: Nach der Indexaktualisierung hebt der nachgelagerte Auswahl-Effekt die Abdeckung bereits auf. Tatsächliche React-/SQL-Baseline vor und nach dem Patch bestanden; keine zusätzliche unbedingte Freigabe eingeführt.

## Prüfungen und Grenzen

- 11 neue Protokollfälle innerhalb einer ersten erfolgreichen Auswahl von 52 Tests.
- Erweiterte Auswahl: 127 Tests, 124 bestanden, drei bereits auf unverändertem Ausgangstest/`AuthSessionBoundary` reproduzierte Fehler im alten Genie-Boundary-Testadapter (fehlender Mock `use-native-app-appearance`). Keine Produktänderung an dieser Boundary. Die Testmengen überlappen und sind nicht zu addieren.
- 14 erfolgreiche tatsächliche Chromium-Abläufe mit echten React-Komponenten, echtem FormDraftProvider und lokaler SQL-Testdatenbank: initiale Freigabe, falsche Nonce, verzögerter Index, alte Antwort nach neuer Cover-Generation, bestätigtes/fehlgeschlagenes Speichern, Stay, Cover während Save, verzögerte Locations/Beteiligte/Aufgaben, beibehaltenes Moodboard, Quellenfehler/Retry, anfänglicher Zugriffsfehler/Retry und tatsächlicher Entzug einer Projektmitgliedschaft. Native Nachrichtenbrücke emuliert; keine WKWebView-/Geräteabnahme daraus ableiten.
- Anfangs veralteter `article`-Selektor in der Baseline und im Folgeablauf ausgeschlossene versteckte Eingabe im Test-Locator korrigiert. Fehlerbelege erhalten. Keine Produktänderung aufgrund dieser Selektorfehler.
- Native Darstellung bei 393/1280 Pixeln aufgenommen; Quellen-/Inhaltsprüfungen nicht als weitere unabhängige Gerätefälle zählen.
- Gezieltes ESLint ohne Befund. Beide TypeScript-Prüfungen ohne Ausgabe mit Exit 0 bestanden. Abschließend 41 überlappende Protokoll-/Team-/Shellfälle und elf Protokollfälle einschließlich einer nachträglich mutierten Eventdetail-Instanz bestanden. Kein voller Next-Bau und keine Veröffentlichung in diesem Koordinationsschritt.

Belege: `/srv/cinegenius/handoffs/20261213-native-work-reader-web/` (nach Abschluss der Übergabe). Aktueller Prüfbereich `/tmp/cg-native-work-reader-20261213/`. Keine Livekontoänderung, Kundenmail, Migration, neue Messung oder Aktivierung des täglichen Prüfagenten. PostHog weiterhin ohne `error_tracking:read`.


## Routing-Nachprüfung vor Veröffentlichung

APPs unabhängige Nachlese hat einen echten fehlenden Weg aufgedeckt: Quellenbearbeitung und bestehende Teamablagen konnten über Next-Navigation aus dem engen `/work`-Reader wechseln. Der additive `openExternal`-Auftrag ist auf die [gemeinsamen Pfadvektoren](../contracts/native-work-browser-path-vectors.json) beschränkt. Ein echter Klick wird vor Next-Routing und allgemeinem Link-Entwurfsschutz abgefangen. Native fordert danach genau einmal den vorhandenen Entwurfsschutz an; erst dessen Bestätigung erlaubt das Öffnen im Systembrowser. Der Work-Reader bleibt erhalten. Unbekannte gleichursprüngliche Ziele verlassen den Reader nicht.

Quellenbearbeitung, Vorschau, Profile, Erstellen, vorhandene Teamablagen und Datenschutz erhalten erkennbare Browseraktionen. Für den Hinweis wird in allen 17 Sprachen die vorhandene Übersetzung verwendet. Freie HTTPS-Referenzlinks im Moodboard bleiben gewöhnliche `target=_blank`-Links; ihre tatsächliche sichere WK-Navigationsbehandlung ist Aufgabe des nativen Readers und keine allgemeine URL-Brücke. HTML-Planungsdialoge geben vor der Entscheidung die oberste Ebene frei und werden beim Weiterarbeiten bzw. nach der Bestätigung wiederhergestellt. Normale Browserlinks behalten den bisherigen Ablauf.

70 Protokoll-/Pfadfälle bestanden. Neun zusätzliche tatsächliche Chromium-Abläufe mit React/FormDraftProvider und lokaler SQL-Datenbank bestanden beim ersten Durchlauf: Quelllink ohne vorzeitige Navigation/Speicherung, verzögerter bestätigter Save mit erreichbarem Guard, echter Savefehler/Stay mit Notiz- und Fokuserhalt, erfolgreicher Wiederholungsversuch, Cover während Save ohne verspätete Freigabe, private Vorschau, fünf geschlossene Routenfamilien, blockierte unbekannte Routen und normaler Browser-Rückfall. Screenshot des erreichbaren Guards nachgesehen. Die native Systembrowseröffnung und echte WKLinkActivation werden damit nicht als abgenommen behauptet.

Gezieltes ESLint bestanden. Sprachprüfung meldet 17 Kataloge/13.783 Schlüssel, gemeinsame Designprüfung 22 bestandene Fälle. Der kombinierte Aufruf endete anschließend mit 143; die abgeschlossenen Einzelprotokolle und eine separate erfolgreiche Whitespaceprüfung sind erhalten, Ursache des Aufrufendes nicht belegt. Der zusätzliche vollständige TypeScript-Aufruf wurde ohne Ergebnis mit 143 beendet; er gilt nicht als bestanden. Die vollständige Typ-/Websiteprüfung folgt nach dem gemeinsamen Quellenreview.

Routing-Belege: `/srv/cinegenius/handoffs/20261213-native-work-reader-web/routing-followup/`. Die erste Kandidatenquittung und deren Fehlversuche bleiben unverändert erhalten. Der Nachfolger ist weiterhin nicht veröffentlicht.

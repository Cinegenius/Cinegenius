# Gezielter Genie-Testzugang · 30. November 2026

## Auftrag und Grenze

Markus verlangt für die beiden ausgewählten App-Tester denselben Genie-Zugang wie
für sein eigenes Konto. Die vorhandenen App-Konten wurden über die bestehende
Anmeldung geprüft; die zunächst abweichende Mathias-Identität wurde ausdrücklich
vom Nutzer bestätigt. E-Mail-Adressen und Kontokennungen stehen ausschließlich
im privaten Betriebsbeleg. TestFlight-Versand und native Builds bleiben beim
bestehenden Mac-App-Auftrag.

Veröffentlicht am 30. November 2026 um 14:46 Uhr Europe/Berlin: Runtime `1d1899d3` / Deployment `dpl_8GAYHzbcvvihusntSBqbADG2hAfe`.
Beide .co-Adressen sind auf diese READY-Produktion geprüft. Die sensible neue
Produktionsliste enthält exakt die zwei frisch verifizierten App-Konten; alle
23 bisherigen Einstellungen sind unverändert. Hauptstand `b3f0e6f7` einschließlich
Projektarbeit und Adminfooter erhalten. Abschlussbeleg: `receipt.safe.json` im
unten genannten Nachweisverzeichnis. Kein nativer Build oder TestFlight-Upload.

## Gemeinsamer Web-/App-Vertrag

- Neue serverseitige `GENIE_BETA_USER_IDS`: kommagetrennte, exakt geprüfte Clerk-IDs.
  Fehlende, übergroße oder teilweise ungültige Listen gewähren keinen Betazugang.
  Keine Wildcards, Clientangaben, Namen oder E-Mail-Laufzeitzuordnung.
- `GENIE_UNLIMITED_USER_ID` erhält den bestehenden persönlichen Zugang. Der neue
  Betazugang verwendet dieselbe Qualitätsauswahl und dieselbe Tageslimit-Ausnahme
  für allgemeinen Genie, Schreibhilfe und Transkription. Minutenlimits bleiben.
- `personal-dispo` und `work-task` akzeptieren zusätzlich diese Betakonten. Die
  bestehende Native-Freigabe, Origin, Vertrag, Kontobindung und drei frischen
  Sitzungsprüfungen bleiben erforderlich. Widerruf verwirft ausstehende Ergebnisse.
  `analyze` bleibt ausdrücklich nicht verfügbar.
- Smart-Einstieg, Interpretation, native Entdeckung und Ergebnis-/Kartenabfragen
  verwenden denselben Produktzugang. Bisherige Administratoren behalten ihre
  Smart-Rechte. Alle anderen Konten behalten die bisherige Entwicklungsvorschau.
- Die Oberfläche erhält ausschließlich die aktuelle berechtigte Konto-ID über
  einen eigenen Smart-Kontext. Der Admin-Kontext, Adminrouten und Verwaltungsrechte
  bleiben getrennt. Ein Kontowechsel schließt veraltete Smart-Ansichten; die APIs
  prüfen unabhängig erneut. Keine vollständige Freigabeliste im Browser.
- Profil-/Medienrechte, Ghost, Blockierungen, Team-/Projektmitgliedschaften und
  Quellenprüfung bleiben unverändert. Eine KI-Freigabe gibt keine fremden Daten frei.

Keine neuen Provider, Modelle, Schlüssel, Geldbudgets, globale Freischaltung,
Migrationen, Einladungen oder Nachrichten. Kein nativer Dateivertrag oder
installierter Gerätebuild ändert sich durch diesen Serverpatch. Bestehende
Minutengrenzen: 10/Konto und 20/IP für Genie, zusätzlich 2/Konto für die native
Analyse; eine native Analyse je Konto und Serverinstanz. Die Limits sind keine
Geldobergrenze und garantieren keine Providerverfügbarkeit.

## Prüfung und Belegführung

Belege: `/srv/cinegenius/handoffs/20261130-genie-beta-implementation/`.
Bestanden sind 218 gezielte Fälle: 25 Policy-/Native-Fälle, 173 übrige Fälle aus
dem Integrationslauf sowie die 20 anschließend vollständig nachgeprüften
Homepage-Suchziele. Dazu 22 verpflichtende Designprüfungen, gezieltes ESLint und
17 Sprachkataloge mit 11.869 Schlüsseln. Die Browsermatrix enthält 68 bestandene
Fälle ohne Konsolenfehler oder zusätzliche Netzwerkanfragen. Der komplette
Next-/TypeScript-Bau ist lokal und im regulären gehosteten Produktionsweg
bestanden. Elf anonyme Livefälle bestätigen private 401-Antworten der Genie-/
Smart-/Native-APIs, Admin-Anmeldeschutz, erreichbare Einstiegseiten und die
kanonische Weiterleitung. Kein echter Tester oder Provider wurde dafür verwendet.
Die festen synthetischen Konten `user_BetaA` und `user_BetaB` sind ausschließlich
Testdaten. Tests prüfen beide Konten, gewöhnliche Mitglieder, Gäste, unveränderten
Eigentümer/Admin, ungültige Listen, gefälschte Header, Kontowechsel, Widerruf vor
und nach Generierung, getrennte Parallelität und die bestehenden Datenprojektionen.

Die Browserprüfung verwendet tatsächliche Hero-/Smart-Zugangskomponenten mit
separatem Smart-/Admin-Kontext in Chromium und WebKit bei 320/393px und allen
17 Sprachen. Anmeldung, Navigation und das innere Native-Landing sind simuliert;
es werden keine echten Ergebnis-, Karten- oder Provideranfragen ausgeführt.
Fehlgeschlagene Erstläufe wegen fehlender Prüfumgebungsabhängigkeiten bleiben
neben den korrigierten Nachweisen erhalten. Produktrechte wurden dafür nicht gelockert.
Die alte Homepage-Testumgebung fehlte um den aktuellen Ortsnamen-Hook,
Native-Radius-Abschluss, benannte Übersetzungskomponente und `placeFilters`-Slot.
Ihre Korrektur erhält alle ursprünglichen Ergebnis-/Filterbehauptungen. Die
Browserumgebung benötigte die vorhandenen WebKit-Bibliotheken und ein korrektes
Warten auf den React-Abmelde-Render statt einer vorzeitigen Momentaufnahme.

Echte Anmeldung der beiden Tester, produktive KI-Ausgabe, Sprachqualität,
Providerlaufzeiten und physische iPhone-Bedienung sind damit nicht nachgewiesen.
Die tatsächliche Aktivierung ist mit Commit, Deployment, Domain-Zuordnung und
Metadaten der gezielten Einstellung in `receipt.safe.json` dokumentiert. Werte der bestehenden
geschützten Einstellungen werden weder exportiert noch verändert.

Umgebungsänderungen gelten erst für eine neu gebaute Veröffentlichung. Das Entfernen
einer ID allein ändert keine bereits laufende ältere Funktion. Eine frische
Clerk-Sitzungssperre wird dagegen im bestehenden nativen Ablauf erneut geprüft.
Synthetische Tests mit veränderter Prozesskonfiguration behaupten keinen sofortigen
Widerruf sämtlicher älterer Deployments oder bereits übergebener Providerarbeit.

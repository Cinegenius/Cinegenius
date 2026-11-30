# Native Betazugang und Dispoanalyse · 30. November 2026

## Frischer Produktionsbefund

Nach der Meldung, dass Mathias weder scannen noch die Dispoanalyse nutzen kann,
wurden Produktion, das zuvor bestätigte App-Konto und vorhandene Fehlerbelege
ausschließlich lesend geprüft. Der Mac-App-Auftrag untersucht das Scannen und
das gemeldete iPhone 16e separat. Kein neuer Gerätebuild oder Gerätezugriff hier.
Apple nennt für [RoomPlan](https://developer.apple.com/augmented-reality/roomplan/)
Kamera und LiDAR; das [iPhone 16e](https://support.apple.com/en-us/122208) besitzt
laut Sensorspezifikation keinen LiDAR-Scanner. Das erklärt die fehlende
Unterstützung des RoomPlan-Scanwegs bei diesem Modell. Manuelles Zeichnen und
Import sind separate Wege; deren Bedienung auf Mathias’ Gerät wurde hier nicht geprüft.

Um 17:07 UTC zeigten beide .co-Adressen weiterhin READY auf Runtime `1d1899d3`
und Deployment `dpl_8GAYHzbcvvihusntSBqbADG2hAfe`. Alle Konfigurationsmetadaten
stimmten mit der veröffentlichten Betafreigabe überein, einschließlich
`GENIE_BETA_USER_IDS` und `GENIE_NATIVE_TEST_ENABLED`. Keine Werte entschlüsselt
oder neu gesetzt. Der frühere Freigabebeleg bleibt die Grundlage der exakten
Betaliste; ein erneutes Auslesen ihrer geschützten Laufzeitwerte wird nicht behauptet.

Mathias’ bestätigte GMX-Konto-ID wurde erneut exakt gegen Clerk geprüft:
verifizierte primäre Adresse, nicht gesperrt, aktive iPhone-Sitzung. Eine zweite
Prüfung um 17:11 UTC bestätigte zusätzlich ein am selben Tag um 15:47 UTC
angelegtes, separates Konto unter der Firmenadresse. Dieses neue Konto ist
**nicht** die bestätigte freigegebene ID und steht nicht in der genehmigten
Zweikontenliste. Beide Konten besitzen aktive Sitzungen. Daraus lässt sich nicht
ableiten, welches Konto im konkreten Appfenster verwendet wird. Keine automatische
Zusammenführung, neue Freigabe oder Ableitung von Identität aus Anzeigenamen.

### Nachträgliche menschliche Bestätigung

Markus hat im Mac-App-Auftrag inzwischen ausdrücklich bestätigt, dass Mathias
in der **CineGenius-App mit dem bereits freigegebenen GMX-Konto** angemeldet ist.
Die vorherige Hypothese eines aktuellen Firmenkonto-Logins erklärt seinen
gemeldeten Fehler damit nicht. Die rein serverseitige Momentaufnahme oben
behält ihren früheren Erkenntnisstand; diese Ergänzung ist eine menschliche
Bestätigung, keine zusätzliche Geräte- oder Sitzungsprüfung.

Den genauen Fehlertext und Zeitpunkt kennt Markus nicht. Der vorhandene 502
wird dadurch weiterhin nicht eindeutig Mathias zugeordnet. Keine wiederholte
gleichartige Nachfrage, Kontoumbindung, Zusatzfreigabe oder automatische
Neuanalyse. Der Diagnosekandidat `7b7d6964` bleibt unveröffentlicht. Der separate
Shotmaker-/Kabel-/Continuity-Nachfolger bleibt beim Mac-App-Auftrag und ist keine
installierte Fassung. Nachweis dieses Nachtrags außerhalb von Git:
`login-confirmation.safe.json` im unten genannten Belegverzeichnis.

## Tatsächlicher Analysefehler

Die vollständige Plattformabfrage für 14:00–17:10 UTC liefert einen
`personal-dispo`-POST um 16:49:00.998 UTC mit HTTP 502 und keinen `work-task`-POST.
Beide Abfragen melden keine Folgeseite oder ausgeschlossenen Intervalle.
Der passende Laufzeitfehler um 16:49:15.732 UTC lautet:

| Merkmal | Beobachtung |
| --- | --- |
| Phase | `analysis` |
| Fehler | `invalid_schema`, HTTP 502 |
| Stufe / Grund | `recovery` / `recovery_schema` |
| Bereich | `locations` |
| Regel | `unknown` |
| Gemessene Handlerzeit | 11.094 ms |

Dieser Aufruf hat die Zugangs-, Flag- und Sitzungsprüfung bis zur Analyse
passiert. Er belegt keinen Authentifizierungsfehler oder Timeout. Die absichtlich
identitätsfreien Logs erlauben keine eindeutige Zuordnung zu Mathias. Der
zusätzlich gelesene Dreistundenzeitraum enthält 120 erfolgreiche
`workspace-account`-Abfragen; auch diese sind nicht einem Tester zugeordnet.
Private Dispos, Anbieterantworten und Gerätearchive wurden nicht gelesen.

## Enger, unveröffentlichter Diagnosekandidat

Synthetische Rohantworten reproduzieren mehrere verschiedene Ursachen mit dem
gleichen bisherigen Fehlerbild: doppelte Datensatz-ID, ungültige Motivnummer
oder widersprüchliche Motivreihenfolge nach einer vorherigen zulässigen
Korrektur. Die bislang nur für direkte Validierung erlaubte Regelanzeige
verwirft im Recovery-Pfad selbst vorhandene geschlossene Fehlercodes.

Der Kandidat erhält die bekannten Regelcodes auch in diesem Pfad. Vier weitere
geschlossene Codes unterscheiden ungültige Ortsart, Reihenfolge bei einer
anderen Ortsart als Motiv, ungültigen Reihenfolgewert und widersprüchliche
Motivreihenfolge. Engine und Route prüfen ihre erlaubten Werte unabhängig.
Keine Quelltexte, Ortswerte, Konto-IDs, vollständigen Fehlerpfade oder
Anbieterantworten gelangen in die Logs.

Das ist **eine Korrektur der Diagnose**, keine belegte Behebung des ursprünglichen
Analysefehlers. Öffentliche Antwort, Validierung, Kontoschutz, Providervertrag,
Prompt, Modell und Zahl der Generierungen bleiben erhalten. Keine automatische
Neuanalyse oder Lockerung von Quellenregeln. Neue native Shotplan-/Kabelarbeit
ist nicht Teil dieses Kandidaten.

## Prüfungen und nächste Grenze

- Vorher: 6 von 14 gezielten Diagnoseprüfungen scheiterten an der fehlenden
  Regelunterscheidung. Es handelt sich vollständig um künstliche Testdaten.
- Nachher: 51 gezielte Zugangs-, Engine-, Diagnose-, Route- und Vertragsprüfungen
  bestanden, einschließlich alter Owner-/Beta-/Sitzungs- und Quellenprüfungen.
- 780 Vergleiche mit der veröffentlichten Validierung: 224 gültige und 556
  ungültige Varianten; Annahme, vollständige gültige Ausgabe, Fehlercode,
  HTTP-Status und Fehlerpfad jeweils identisch. Provider-Schema und Anweisungen
  ebenfalls identisch. Nur die geschlossene Diagnose wird genauer.
- Gezieltes ESLint ohne Fehler; eine schon vorher vorhandene Warnung zur
  ungenutzten Variable `nullable`. Alle 22 gemeinsamen Designprüfungen bestanden.
- Vollständiger lokaler Next-/TypeScript-Build bestanden (208,61 Sekunden),
  einschließlich 17 Sprachkatalogen mit 11.869 Schlüsseln. Keine Sprachtexte,
  sichtbaren Oberflächen oder nativen Quellen geändert; keine neue
  Browser-/iPhone-Abnahme und kein gehosteter Produktionsbuild dieses Kandidaten.

Der Kandidat wird auf `codex/genie-beta-access-20261130` getrennt gespeichert
und bleibt **unveröffentlicht**. Der konkrete Commit ist im externen
`receipt.safe.json` gebunden. Keine bezahlten Tests, produktiven Änderungen,
echte Tester-Anmeldung durch diesen Auftrag oder physische iPhone-Abnahme.
Für eine weitergehende Ursachenbehebung fehlt die konkrete verletzte Regel des
Originalversuchs. Eine zukünftige Diagnoseveröffentlichung benötigt ausdrückliche
Freigabe; auch danach wird keine echte Analyse automatisch gestartet.

Belege: `/srv/cinegenius/handoffs/20261130-mathias-native-beta-diagnosis/`.
Kontodetails bleiben dort außerhalb des Git-Repositories. Der Mac-App-Auftrag
erhält Befunde und Kandidat zur gemeinsamen Fortsetzung.

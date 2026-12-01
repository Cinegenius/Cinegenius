> Client-Nachtrag vom1. Dezember2026: Die native App-Smart-Oberfläche ist inzwischen als getrennt geprüfter, noch unveröffentlichter Kandidat angeschlossen. [Aktueller Clientumfang und Nachweise](app-smart-classic-client-20261201.md). Die folgenden Aussagen „Client noch offen“ dokumentieren den ursprünglichen Servercheckpoint; gewöhnliche Website und native Dispo bleiben getrennt.

# KI-freier Smart-Anschluss · 1. Dezember 2026

## Auftrag und getrennte Quellen

Markus hat im Mac-APP-Chat am 1. Dezember ausdrücklich bestätigt: „ok wir halten uns an die apple vorgabe überall wo wir die ki raus holen sollten machen wir“. Dort wurde der konkrete Folgeumfang unmittelbar benannt: Dispoanalyse und Smart wie besprochen ohne KI; der separate Genie-Assistent bleibt zunächst freiwillig. Die direkte menschliche Nachricht wurde im Mac-Thread `01a1d38d-d672-7941-8033-30d87821d882` nachgelesen. Das ist kein Auftrag, pauschal sämtliche Modelle zu entfernen oder zu veröffentlichen.

Der gebundene Plan liegt unter `/srv/cinegenius/handoffs/20261201-ai-free-analysis-smart-plan/mac-combined-plan/PLAN.md`, SHA-256 `f099a6f5171c9207d5a3c1205deeb95e59edda2391613d36a00724266865e070`; der vorgelagerte Serverplan hat SHA-256 `a60f3b098748b1445277715973bef24cbb8e75d8fbdac4976f611d280747a6bd`.

Dieser enge Serverkandidat liegt auf `codex/app-smart-classic-20261201`, ab frisch geprüftem `origin/main` `5a241e83f006dad1f81dc0076aec46a4c981b854`. Er enthält weder die gemeinsame Teamdatei-/Account-/Shots-/Performance-Integration noch neue native Quellen. WEB hat bestätigt, die beiden Suchrouten derzeit nicht parallel zu ändern. Mac bleibt alleiniger nativer Owner; dort wird zuerst der laufende Shotmaker abgeschlossen, danach die lokale Dispoanalyse bearbeitet.

**Status: unveröffentlichter Serveranschluss. Die bestehenden Suchoberflächen sind noch nicht umgestellt und können weiterhin Genie aufrufen.** Ein erfolgreicher Servertest ist keine vollständige KI-freie App, keine neue Installation und keine Geräteabnahme.

## Schnittstelle für die anschließende App-Umstellung

`POST /api/search/resolve`, JSON, aktuelles authentifiziertes Konto, vertrauenswürdiger Origin wie beim vorhandenen Ergebnisendpoint. Identische explizite Admin-/Beta-Zulassung über `ADMIN_USER_IDS` und `GENIE_BETA_USER_IDS`. Der Name der bestehenden Beta-Einstellung bedeutet keinen Zugriff auf einen KI-Anbieter. Keine Erweiterung auf normale Mitglieder. Auf jedem Aufruf neu prüfen, vor Body-Verarbeitung. Eigenes normales Missbrauchslimit 40 Aufrufe je Minute/Konto; zusätzlich bleibt das gemeinsame vorgeschaltete `/api/search`-Limit von 30 Aufrufen je Minute/IP bestehen, einschließlich Resolver und Ergebnisabruf. Nur bei bewusster Suche auflösen, nicht bei jedem Tastendruck. Kein KI-Tageskontingent oder Provider-Schlüssel. Keine neuen Flags oder Migrationen.

Zwei ausdrückliche Modi, nur die angegebenen Schlüssel zulässig:

```json
{"version":1,"mode":"catalogue","text":"Beleuchter Kostüm in München"}
```

Der Katalogmodus verwendet die bestehende gemeinsame Berufs-/Kategorien-/Synonym-/Ortslogik und den aktuellen Taxonomy-Katalog. Höchstens 500 Zeichen; Kontrollzeichen, HTML-Klammern und Backslashes sind wie im vorhandenen Planvertrag ausgeschlossen. Vollständig erkannte Wünsche werden als vorhandener `SearchPlan` zurückgegeben. Unbekannte Zusätze, Verneinungen oder kontextabhängige Korrekturen werden nicht abgeschnitten. Mehrdeutige Katalogstädte verlangen eine Ortswahl. Automatisch empfohlene Produktionsausstattungen verlangen eine ausdrückliche Bereichswahl.

```json
{"version":1,"mode":"terms","text":"Godox F800R","area":"marketplace"}
```

Der ausdrücklich gewählte Suchbegriffmodus erhält die gesamte Phrase, höchstens 120 Zeichen, mit einem der neun bestehenden Bereiche oder `all`. Er leitet keine Bedingungen aus der Phrase ab. Er verwendet anschließend die normale bestehende Suche samt Katalogsynonymen; er ist **kein neuer exakter Gleichheitsoperator**. Spezifische Modellnamen werden nicht in allgemeine Geräteklassen verwandelt. Ein Modell und eine Stadt werden getrennt über Begriff und Ortsfilter gewählt. Dieser Modus darf bei nicht verstandenem Fließtext nicht automatisch als Ersatz aufgerufen werden.

Erfolg hat HTTP 200 und `{version:1, accountId, locale, input, status:"ready", plan}`. `input` enthält die vollständige akzeptierte Eingabe unverändert; nur der vorhandene Planleser trimmt die Suchphrase. `accountId` stammt ausschließlich aus der aktuellen Anmeldung, `locale` aus dem bestehenden Sprachresolver. Die Antwort beweist weder vorhandene Angebote noch Zugriffsrechte auf bestimmte Inhalte.

Eine nötige Auswahl hat ebenfalls HTTP 200, `{version:1, accountId, locale, input, status:"needs_selection", reason}`, **ohne Plan**. Maschinenwerte für `reason`:

- `choose_terms`: Eingabe nicht vollständig durch bekannte Regeln auflösbar.
- `choose_place`: mehrere passende Katalogorte; expliziten Ort wählen.
- `choose_scope`: Produktionsbeschreibung würde nur automatisch empfohlene Bereiche erzeugen; bewusst auswählen.

Keine freien Budget-, Datums-, Verfügbarkeits-, Besitz-/Ausstattungsversprechen. Insbesondere „Kameramann mit eigener Kamera“, feste Termine und marktweite Mietpreisfilter sind hier nicht neu gelöst. `searchContext`, zusätzliche Kontofelder oder freie neue Filterfelder werden mit 400 abgewiesen. Bestehende mehrteilige Suchpläne können bewusst im Client bearbeitet und vollständig an den Ergebnisendpoint übergeben werden; dieser Resolver führt keine Gesprächshistorie zusammen.

Die Oberfläche muss Auswahlgründe lokalisieren, verstandene Wünsche darstellen und die ursprüngliche Eingabe beim Korrigieren/Wiederholen behalten. Vor dem Ergebnisabruf antwortgebundenes Konto, Sprache und aktuelle Anfragegeneration prüfen. Antworten nach Konto-/Sprachwechsel oder neuer Eingabe verwerfen. Bei Abbruch keine neue automatische KI-/Übersetzungs-/Spracherkennungsanfrage auslösen. Keine direkten nativen Tokens an diesen Webendpoint: derselbe bestehende Web-Anmelde-/Originvertrag wie `/api/search/unified`; ein separater nativer Adapter wäre eigens zu spezifizieren.

## Vorhandener Ergebnisweg und Transport

`POST /api/search/unified` nimmt weiterhin denselben validierten Plan, `browseFilters`, Ansicht, Cursor und optionalen Discovery-Seed entgegen. Die einzige Produktänderung dort ist ein eigener begrenzter JSON-Leser anstelle des Imports des großen Genie-Servermoduls. Die kleine bestehende `GenieError`-Klasse und Planvalidierung bleiben aus Kompatibilitätsgründen erhalten; sie führen keine Modellanfragen aus.

Die neuen Begrenzungen messen tatsächliche Bytes statt allein Content-Length: 16 KiB beim Resolver, unverändert 40 KiB bei Ergebnissen. Fünf Sekunden gesamte Body-Lesezeit; Abbruch/Stillstand beendet mit 408 `timeout`. Fehlerhaftes JSON, ungültiges UTF-8 oder Medientyp liefert 400, Übergröße 413. Auch ein hängender Stream-Abbruch darf die Fehlerantwort nicht blockieren. Authentifizierung/Taxonomy-Laden haben ihre vorhandenen eigenen Laufzeitgrenzen; die fünf Sekunden sind ausdrücklich keine End-to-End-Zusage.

Alle Antworten einschließlich Fehlern sind `private, no-store` und auch für CDN/Vercel ungecacht. Bekannte Zugriffsfehler: 401 `unauthorized`, 403 `in_development` beziehungsweise `invalid_request`, 429 `rate_limited`; sonst 503 `unavailable`. Der vorhandene Proxy behandelt den neuen Resolver als privaten API-Aufruf und kann schon vor dem Handler bei Abmeldung 401 mit `{code:"account"}` oder bei Origin-/Minutenlimits lokalisierten Fehlertext zurückgeben, jeweils no-store. Clients müssen deshalb zuerst den HTTP-Status behandeln und dürfen nicht ausschließlich von diesen Maschinenwerten abhängen. Der reale Clerk-/Proxy-Verbund ist durch die isolierten Handlerfälle nicht als angemeldeter Gesamtweg abgenommen. Keine Eingaben, Konten oder internen Fehlerdetails protokollieren.

Trefferlogik, alle neun Datenquellen, aktuelle Profil-/Ghost-/Block-/Bildrechte, Filter vor Begrenzung, Zählung, Kartenprojektion, getrennt markierte nahe Alternativen und Fortsetzungen sind unverändert. Bestehende `browseFilters` bleiben maßgeblich, einschließlich kanonischer Ortswahl und der **nur für Locations** vorhandenen Preisfelder. Ein Radius im alten `SearchWish` bleibt Crew-spezifisch; der separate Browse-Ortsvertrag hat seinen eigenen vorhandenen Umfang. Keine neuen Stock-/Terminannahmen aus Wunschanzahlen.

## Vorbereitung und Prüfungen

Vor jeder Produktänderung wurde der feste synthetische Katalog `docs/test-fixtures/smart-classic-20261201.json` mit 31 Anfragen eingefroren: sechs ursprüngliche komplexe Beispielanfragen, einfache Berufe, mehrere Wünsche, unbekannte/negative Eingaben, spezifisches Modell, ein absichtlich erfundener Nulltreffer-Suchbegriff sowie ein bestehender Kategoriename in jeder der 17 Sprachen. Die Beispieldaten belegen keine echten Angebote. Die 17 übersetzten Kategorienamen beweisen keine vollständige Alltagssprachenerkennung in allen Sprachen. Der Korpus bleibt vor/nach bytegleich.

Belege und vollständige Logs: `/srv/cinegenius/handoffs/20261201-smart-classic/`. Abgeschlossene gezielte Prüfungen:

- 41 neue Resolver-/HTTP-/Transportfälle bestanden, darunter die 31 eingefrorenen Anfragen; gegen echte Quellfunktionen mit synthetischer Anmeldung/Rate-Limit-Umgebung. Jeder nicht ausdrücklich erlaubte Modul-/Konfigurationszugriff im neuen Route-Harness schlägt fehl; kein Providerzugang verfügbar.
- 43 bestehende Treffer-/Rechte-/Filter-/Karten-/Paginationfälle bestanden mit dem tatsächlichen neuen Body-Leser. Der gemeinsame Lauf hatte zunächst 83/84 erfolgreiche Fälle: Der zusätzliche neue Mehrdeutigkeitsfall benutzte irrtümlich das im Katalog eindeutige Frankfurt. Nach Korrektur auf tatsächlich mehrdeutiges Nūrābād sind alle 41 neuen Fälle erneut bestanden. Keine Treffer-/Rechtebehauptung aus einem fehlgeschlagenen Test übernommen. Anschließend ist die Mode-Prüfung auf tatsächliche String-Enum-Werte verschärft worden (keine Arrays/Objekte per String-Konvertierung); alle 41 neuen Fälle einschließlich beider ungültigen Formen sind erneut bestanden.
- 81 bestehende Genie-/Intentfälle anschließend vollständig bestanden; darunter der alte 503-Weg bei fehlendem Provider-Key beziehungsweise deaktiviertem Genie. Das sind ausschließlich simulierte Providerantworten, keine echten KI-Anfragen.
- Gezieltes ESLint und 22 gemeinsame Designprüfungen bestanden; Sprachprüfung mit 17 Katalogen/11.869 Schlüsseln und null neuen unlokalisierten Quelltexten bestanden. Keine neuen Oberflächentexte oder Katalogänderungen.

Damit sind 165 unterschiedliche gezielte Funktions-/API-Fälle bestanden, zusätzlich Design22; der 31er-Korpus ist in den 41 Fällen enthalten und wird nicht doppelt gezählt. Der allererste kombinierte Start scheiterte zunächst an einer im Node-Strip-Modus nicht unterstützten TypeScript-Parameter-Property im neuen Fehlerobjekt; auf normale Felder korrigiert. Dieser Start ist kein vollständiger erfolgreicher Gesamtlauf.

Der Vorher/Nachher-Korpus bindet SHA-256 `02512f001f251af4e937327359518f5a736e0755c392cbf5a1fe8fb982d601f3`: zuvor 20 durch den vorhandenen Keyword-Parser aufgelöste Pläne; diese 20 bleiben bytegleich. Nachher 22 `ready` (zusätzlich zwei bewusst gewählte Suchbegriffe), neun `needs_selection`, alle 31 Erwartungen erfüllt. Kein Nachweis einer verbesserten Relevanz oder echter fehlender Treffer: Die Ergebnisberechnung wurde nicht verändert und keine produktiven Angebote abgefragt.

Zeitmessung: Der erste getrennte Einzellauf war unter unterschiedlicher Last nicht vergleichbar (Median vorher17,35ms/nachher73,18ms). Ein zweiter gepaarter CPU-Lauf im selben Prozess mit einmaligem Warm-up und fünf abwechselnden Messungen pro Fall ergab Katalog-Median **17,85ms vorher/17,88ms nachher**, höchste Fallmediane96,19/101,53ms. Bewusste Begriffssuche: höchster Fallmedian0,044ms. Keine Aussage über Anmeldung, Netzwerk, Datenbank, Provider oder reale Appgeschwindigkeit; gleichzeitiger Projektbau bleibt eine Messrauschquelle. Rohwerte in `baseline.safe.json`, `comparison.safe.json`, `timing-paired.safe.json`.

Der erste vollständige Next-/TypeScript-Bau endete erfolgreich, enthielt aber die währenddessen verschärften zwei Resolver-Dateien nicht als unveränderte Eingaben. Deshalb wird er nicht als endgültiger Quellnachweis verwendet. Der erneute vollständige Next-/TypeScript-Bau ist in135,79s bestanden, alle **2002 Eingaben unverändert**. Beide Suchrouten sind im gebauten App-Routenmanifest enthalten. Der Bau lief ohne Dienstzugangsdaten und mit deaktivierter Übersetzungsvorbereitung; bestehende datenbankabhängige Projektseiten protokollierten erwartete fehlende Supabase-Konfiguration. Das ist kein produktiver Backend-/Seiteninhaltstest und kein auslieferungsfertiges Produktionsartefakt. Die CPU-Messungen oben liegen vor der letzten reinen Mode-Typverschärfung; die zulässigen Korpus-Eingaben sind identisch. Keine echten Anbieteranfragen, produktiven Datenabfragen, Anmeldung, Nachrichten, Migrationen oder Veröffentlichungen aus diesen Tests.

## Noch nötige App-Arbeit und Freischaltung

- UI an den neuen Resolver anschließen, bewusste Bereichs-/Ortswahl und lokalisierte Auswahlgründe in allen 17 Sprachen prüfen; bestehende Gestaltung erhalten.
- `UnifiedSearchResults`, `SmartSearchClarification`/`SmartSearchWishes` und mögliche Inhaltsübersetzungs-/Sprachpfade überprüfen. Heute vorhandene `/api/genie`-Aufrufe sind durch diesen Serverkandidaten noch nicht entfernt. NativeSmartLanding nutzt schon den getrennten deterministischen Discovery-Weg.
- Liste/Karte/Zähler, Korrektur ohne Verlust anderer Wünsche, Anfragekonkurrenz, echte Zurück-Navigation, Tastatur, Wischen, Scrollen und Bilder auf 320px und am iPhone prüfen. Keine Browser-/iPhone-Ergebnisse für den neuen Ablauf behaupten, solange diese Oberfläche nicht angeschlossen ist.
- Native Dispoanalyse bleibt ein eigener beauftragter Folgeschritt beim Mac: lokaler Text-/CSV-/PDF-Textimport, Regeln, Personenwahl und vollständiger manueller Korrekturweg. Kein hier neu gebautes natives Modul, kein OCR-/LLM-Versprechen.
- Erst nach getrennten geprüften Clientanschlüssen und ausdrücklichem Veröffentlichungsauftrag aktivieren. Bestehender freiwilliger Genie und andere KI-Funktionen werden nicht pauschal geändert.

# Firmeneinrichtung nach einem Bereichswechsel · 20. Dezember 2026

Die Korrektur wurde auf `a5408572` vorbereitet und auf dem veröffentlichten App-Stand `4759b3ee` integriert. Bei der Integration blieben alle 109 Dateien des App-Updates und alle 19 Sprachkataloge bytegleich. Der Uploadbeleg für die native Version bleibt separat. Die aggregierte PostHog-Abfrage für 13.–19. Dezember UTC ergab zwölf Fehlermeldungen im Firmenabschluss bei fünf anonymen Browserkennungen. Der gemeinsame Fehlercode trennt Eingabeprobleme und fehlgeschlagene Anfragen nicht. Die Kennungen entsprechen keiner gesicherten Personenzahl. Explorative Auswertung ohne Katalogabgleich, da die Verbindung kein Leserecht für den Metrikkatalog besitzt. Keine Kundeneingaben, privaten Entwürfe oder Rohereignisse abgefragt.

## Korrekturen und Gegenproben

- Ein Wechsel von Crew mit zwei Tätigkeiten zu Firma ließ die unsichtbare Wahl der Haupttätigkeit den Abschluss blockieren. Prüfung, Anzeige und Nutzdaten verwenden jetzt die Tätigkeiten der gewählten Bereiche. Gespeicherte Abschnitte bleiben erhalten. Alte gemischte Entwürfe mit aktiver Crew behalten die Pflicht zur Haupttätigkeit.
- Der Assistent prüft weitere Firmenstandorte bereits bei den Details. Er markiert fehlendes Land, fehlende Stadt und erkennbare Dopplungen. Unterschiedliche Standortnamen, Orte und Arten bleiben möglich. Der Server prüft weiterhin Ortskatalog, Bildrechte, Links und Kontaktperson.
- Zuordenbare Ablehnungen beim Erstellen führen zum bearbeitbaren Abschnitt. Eingaben, bestätigte Zwischenschritte und Anfrageschlüssel bleiben beim erneuten Versuch erhalten. Technische Fehler, Wartezeiten und Berechtigungsfehler lösen keinen automatischen Wiederholungsversuch aus.
- Die interne Übersicht erkennt fehlende Standortangaben. Es gab keine Änderung an Versand, Datenerfassung, Einwilligung, Rechten oder Datenbankschema.

## Prüfungen

Sechs neue Ablaufprüfungen scheiterten vor der Änderung und bestanden anschließend. Ein älterer Erinnerungstest erwartete bereits auf dem unveränderten Ausgangsstand die Pflicht zur Gewerkauswahl für reguläre Crew. Der Test unterscheidet nun die bestehende Gewerkauswahl während der Ausbildung von der Tätigkeitswahl für reguläre Crew. Die zugrunde liegende Regel bleibt erhalten.

232 Fachtests, 22 Designprüfungen, 19 Sprachkataloge mit 14.223 Schlüsseln und gezielte statische Prüfung bestanden. Im mobilen Vorlauf lag der Logohinweis außerhalb des sichtbaren Bereichs. Jetzt steht er unmittelbar am Logo. Ein doppeltes Attribut für die Kennzeichnung fehlerhafter Stadtfelder wurde im Zwischenlauf erkannt und vor der Endprüfung zusammengeführt.

Die Browserprüfung verwendet den echten Assistenten und die echten Ortsfelder mit einem lokalen Testkonto, simulierten Serverantworten und gesperrten externen Verbindungen. Ein zusätzlicher Standort wird erst unvollständig eingegeben und dann korrigiert. Nach einer simulierten Logoablehnung werden Rücksprung, sichtbarer Hinweis, Entwurf, erneutes Speichern mit demselben Schlüssel und Abschluss geprüft. Kein echter Kundenschreibzugriff, keine physische Safari- oder App-Abnahme. Kein Nachweis, dass alle historischen Ereignisse auf diese Ursachen zurückgehen.


## Prüfung von Fokus und Bildschirmbreite

Ein italienischer und ein ungarischer Browserlauf zeigten, dass bei verzögerter Anzeige der Fokus zu früh gesetzt werden konnte. In der ungarischen Aufzeichnung war das neue Feld bereits vorhanden, der Fokus jedoch verloren. Vier zeitlich kontrollierte Gegenproben für Firmenfelder schlugen vor der Korrektur fehl und bestanden nach dem Wechsel zur Fokussierung nach dem Rendern. In einem zweiten Vorlauf bei 320 × 550 Pixeln verdeckten die festen Aktionen das italienische Länderfeld. Die Firmenfelder werden deshalb direkt in den sichtbaren Bereich gescrollt. Die beiden überholten lokalen Integrationsbauten wurden für diese Änderungen gestoppt.

Im abschließenden Durchgang mit unverändertem Scrollverhalten des Browsers wurden zunächst 18 Sprachabläufe protokolliert. Der Prozess endete ohne Abschlussbeleg, die Ursache ist offen. Ein separater Lauf prüfte Chinesisch und wiederholte Italienisch, Ungarisch und Ukrainisch mit demselben Paket. Insgesamt 19 verschiedene Sprachen, 22 abgeschlossene Abläufe inklusive Wiederholungen. Der simulierte Server verwendete die lokalisierten Originaltexte. Der abschließende lokale Bau lief in 296,658 Sekunden mit 4.260 unveränderten Eingabedateien durch. Der lokale Hinweis auf nicht verfügbare Startseitenempfehlungen ist separat vermerkt.


## Veröffentlichung und Grenzen

Markus beauftragte die Veröffentlichung nach Prüfung. Nach der Übergabe durch den App-Chat wurde die geprüfte Version `8d0fea8e` über den regulären Produktionsweg als `dpl_5wUnNnEjBu7ZeCGgreDpEoSMgSjh` veröffentlicht. Der gehostete Bau dauerte 150,386 Sekunden. Alle 4.260 Eingabedateien blieben unverändert, ebenso die 44 geprüften Umgebungsmetadaten. Die vier Domainzuordnungen zeigen auf dieselbe fertige Version.

Der erste Nachprüfer erwartete eine separate Kopie der Dateiliste nach dem Bau. Das Veröffentlichungsskript hatte die Hashes verglichen und null Abweichungen protokolliert, aber die Liste nicht separat gespeichert. Beim anschließenden erneuten Lesen stimmten die Dateien mit beiden Vorherlisten überein. Eine Veröffentlichung, keine Wiederholung.

Am 20. Dezember um 22:17 UTC bestanden 14 öffentliche HTTP-Prüfungen und vier Gastabläufe in Chromium über beide .co-Einstiege. Ohne Anmeldung leiten die Einrichtungsseiten mit passendem Rücksprung zur Anmeldung weiter. Beide privaten Lesewege verweigern den Zugriff mit 401 und deaktivierter Zwischenspeicherung. Die Anmelde- und Registrierungsfelder waren bei 320, 390 und 1280 Pixeln ohne horizontalen Überlauf sichtbar. Das angemeldete Speichern wurde ausschließlich mit synthetischen Antworten geprüft. Die lokale Korrektur ist damit reproduzierbar. Die Entwicklung der realen Fehlerhäufigkeit bleibt offen.

Beleg unter `/srv/cinegenius/handoffs/20261220-company-setup-fix/final/production/receipt.safe.json`.

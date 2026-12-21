# Optionale Passkey-Anmeldung auf der Website · 21. Dezember 2026

## Verhalten

Bei verfügbarem Passkey-Verfahren ist „Weitere Anmeldemöglichkeiten“ zunächst zugeklappt. Erst die bewusste Wahl von „Mit Passkey anmelden“ startet die bisherige Anmeldung. Dabei kann das Gerät weiterhin einen QR-Code oder einen Sicherheitsschlüssel anbieten. Google und die Felder für E-Mail und Passwort bleiben direkt zugänglich. Registrierung, Passwortwiederherstellung, erforderliche zweite Faktoren und die Einrichtung eines Passkeys im Konto bleiben unverändert.

## Prüfungen

- 903 Fachtests und 22 Designprüfungen bestanden. Gezielte Codeprüfung ohne Befund. Alle 19 Sprachkataloge sind vollständig.
- Isolierte Browserprüfung mit simulierten Anmeldeaktionen in 19 Sprachen bei 320 Pixeln und zusätzlich auf Deutsch bei 1.280 Pixeln. Öffnen und Schließen per Touch und Tastatur lösten keine Anmeldung aus. Ein gezielter Klick löste genau einen Aufruf aus. Während der Verarbeitung war die Aktion gesperrt.
- Zusätzlich zwei isolierte Touch-Prüfungen in WebKit bei 320 und 390 Pixeln bestanden, auf Deutsch und Arabisch. Die lokale Linux-Version stellte keine Anmeldeschnittstelle über `navigator.credentials` bereit. Beim Versuch mit der vollständigen Seite wurde auch der Anmeldedienst nicht als geladen erkannt. Die isolierten Tests simulierten daher die Verfügbarkeit des Verfahrens und die Anmeldeaktionen. Das ist keine Abnahme für Safari auf dem iPhone.
- Der erste lokale Bau endete ohne Abschlussbeleg. Der erneute vollständige lokale Bau und der vollständige Produktionsbau waren erfolgreich. Vor der Veröffentlichung wurden sieben bisherige Gastfälle und sechs Fälle für die Anzeige der Passkey-Option geprüft.
- Nach der Veröffentlichung bestanden 20 HTTP-Prüfungen und 16 Gastfälle im Browser. Die sechs Fälle zur Passkey-Anzeige umfassten Deutsch, Englisch und Arabisch in Chromium und Firefox sowie die Gegenproben für Registrierung, Passwortwiederherstellung und simulierte App-Ansicht. Kein Passkey-Aufruf beim Öffnen und Schließen.
- Wie beim vorherigen Stand meldete der Bau einen fehlenden Abruf der Startseitenempfehlungen. Nach dem Livegang lieferten beide .co-Einstiege jeweils neun Abschnitte sowie 28 Firmen- und zehn Locationlinks. Die .de-Zuordnungen wurden nur beim Anbieter geprüft.
- Keine echte Anmeldung, kein physisches Gerät und keine Prüfung des betriebssystemeigenen Auswahldialogs. Die Anmeldung bleibt von der Nutzungsanalyse ausgenommen. Im ersten kurzen Zeitfenster ab 16:50:45 UTC zeigte die zusammengefasste Abfrage in PostHog keine Ereignisse zur Profileinrichtung. Daraus lässt sich keine Aussage zu Abbrüchen ableiten. Keine neue Erfassung, Änderung am Anmeldeanbieter, Datenbankmigration oder native Veröffentlichung.

## Veröffentlichung

Geprüfter Webstand `2c5af48fb875b01e3eb3f760ef3d5681e786182c`, Veröffentlichung `dpl_r1cAnHJjbTSZRYCpWg5ZEE49ivov`. Alle vier Domainzuordnungen beim Anbieter bestätigt. Die 4279 geprüften Eingabedateien und 44 Einträge der Umgebungskonfiguration blieben beim Bau unverändert. Die Prüfung der Umgebung bezieht sich auf Metadaten.

Interner Beleg unter `/srv/cinegenius/handoffs/20261221-passkey-disclosure/production/receipt.safe.json`.

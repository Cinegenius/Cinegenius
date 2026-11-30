# Prüfstand 30. November 2026

Die beauftragten Quelländerungen sind implementiert, gemeinsam gebaut und begrenzt lokal geprüft. Sie sind noch nicht als neue Fassung installiert oder produktiv freigeschaltet.

| Bereich | Belegter Stand | Noch offen |
| --- | --- | --- |
| Shotmaker | Eigene Listen, Aufbauten, A/B-Farben, Kameramodi, Fahrwege, Gruppierung, Kopien, Vergleich, ausgewählte PDF-Ausgabe und geschützter Übertragungsverlauf. Vollständiger iOS-SDK-Bau mit 480 unveränderten Eingaben bestanden. | Signierte Fassung und echte iPhone-Bedienung. |
| Floor-Verknüpfung | Atomare Plankopie und genaue Planwahl; lokale Archivprüfung und ausdrücklich markierter UI-Test mit zwei Kopien. | Ursprüngliche Scanner-/Speichern-/Aktualisieren-Route am iPhone. |
| Continuity | Zwei Testbilder ohne Pflichtbeschreibung gespeichert; erstes nach Aufnahme, zweites später im Ordner beschriftet; beide Texte anschließend sichtbar gespeichert. | Physische Kamera, iPhone-Tastatur und Lebenszyklus. Kamera war im Mac-Test ausdrücklich simuliert. |
| Teamdateien | Serververtrag, Konfigurationsabfrage, geschützte Übertragung und Lesebelege für ursprüngliche Versionen implementiert; lokale Terminalanzeigen geprüft. | Neue Datenbankbasis, Betriebsfreigabe, echte Online- und Zweikontenübertragung. |
| Shots | 24 Stunden öffentlich, eigenes Privatarchiv, Kurzclips sowie Melden/Blockieren/Moderations- und Löschanschluss im gemeinsam gebauten Serverstand. | Produktive Bereitstellung und betriebliche Abnahme. |
| Projekte | Begrenzte Gruppenseiten und kontogebundene Wiederaufnahme im Serverkandidaten; News/Smart/Shots getrennt geprüft. | Migration/Aktivierung und echte iPhone-Latenzmessung; keine pauschale Bereichsretention behauptet. |

Die getrennten Prüfbelege umfassen 123 Corefälle, 27 Transfer-/v2-Hostfälle, weitere bereits gebundene Fachprüfungen und echte begrenzte Mac-UI-Abläufe. Diese Zahlen werden nicht als voneinander unabhängige Gesamtsumme addiert.

Server: Commit `66fa78cd`, Dokumentationsnachfolger `ad9d628e`; 2.101 unveränderte Build-Eingaben, voller Next-/TypeScript-Bau bestanden. Im ersten 797er-Lauf bestanden 766 Fälle und 31 veraltete Testeinrichtungen schlugen fehl; alle 31 sind im erfolgreichen betroffenen 61er-Nachlauf enthalten. Kein zweiter vollständig grüner 797er-Lauf behauptet. Vierzehn Browser- und 22 Designfälle sind getrennt gebunden.

Native Quellen: 465 Dateien der erhaltenen Version17 → 480 Dateien des r8-Ziels:54 geändert,15 neu,0 entfernt. Der gezielte Patch wurde unabhängig vollständig rekonstruiert und separat in GitHub gesichert. Er wurde nicht blind in eine ältere Server-Nativbasis übernommen.

Auf dem iPhone und in TestFlight bleibt 1.0(17). Produktionswebsite und Datenbank wurden für diesen Abschluss nicht geändert. Der nächste Schritt ist ein konkret freizugebender Bereitstellungsablauf: vollständiges Schema und betriebsfähige Hintergrunddienste, gemeinsamer Serverstand, einzeln geprüfte Aktivierung, danach signierte App und Geräteprüfung.

Die Mac-Prüfgrenzen sind erhalten: synthetische Kamera und Archivgrenze, keine echte Anmeldung oder Cloudübertragung. Beim Schließen einzelner Catalyst-Dialoge bzw. Wechsel vom Projektwähler blieb die unmittelbare Abfolge uneindeutig; diese Fälle sind für die Geräteprüfung offen, nicht pauschal als bestanden geführt.

App-Store-Inventar: vorhandene Datenschutzmanifeste sind gebunden, jedoch keine Bestätigung tatsächlicher Datenerhebung oder eines frischen signierten Privacy-Reports. Acht teilweise übersetzte Sprachen haben bisher keine eigenen Mikrofon-/Spracherkennungs-Zwecktexte; vorhandener Stand seit Version17 unverändert.

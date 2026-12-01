## Nachtrag: Shotmaker final-r4 · 1. Dezember 2026 · begrenzte UI-Prüfung übergeben

Das getrennte finale Paket ist unverändert unter [final-review](native-source/20261201-shotmaker-simple/final-review/README.md) gesichert:24 Nutzartefakte plus Übergabemanifest, alle Hashes/Bytes hier nachgeprüft,0 Abweichungen. Manifest `fcdebec6211722f748b5afc34cb786353685f33b54715cb704dba0054c936be3`. Die zwölf ursprünglichen Source-/SDK-Belege einschließlich des damaligen UI-offen-Status bleiben bytegleich erhalten.

Finaler unsignierter SDKr4-Bau:481 unveränderte Eingaben; Manifest `07c999ba5cbf1259d819f25f2a0cd07d4b04cbf77fef9a706df4ad69a0f6b801`, SDK-Ergebnis `d456891ea146098885c04411032196c1feb6afe363c8af7771cdd52059b0fabe`; Originaldateien und Server-Lesebeleg sind archiviert. Gegen r3 wurde ausschließlich der Platzierungshinweis in35 JSON-Dateien geändert;446 Eingaben einschließlich aller193 Swift-Dateien bleiben identisch. Der zusätzliche35-Hunk-Textpatch ist getrennt gesichert. Beide Patches nur auf der exakt passenden Native18-Basis anwenden; keine Anwendung auf dem Serverprodukt.

Der Mac-Owner hat die synthetische Catalyst-Prüfhülle r1b tatsächlich bedient: Plan/Shotliste, zwei Kameras gleichzeitig, neue Kamera per Plan-Tipp, Ziehen/Drehen, Nächster Shot mit unabhängigen Positionen, Kopie, separate Brennweiten, gemeinsame Beschreibungen, Zurück/Wiederöffnen, lokale PDF-Vorschau und abgewiesene doppelte Shotnummer. Sieben Originalscreenshots zeigen ausschließlich Testinhalte. Die UIr1b-Bindung umfasst159 Eingaben und129 gebundene Produktdateien. Der unabhängige Prüfer bestätigt Quellen-/Baubindungen, keine eigene GUI-Bedienung.137 Corefälle und144 erweiterte Fälle überlappen weiterhin.

Für r4 ist auch die neue UIr2-Prüfhülle gebaut (159/129), und der korrigierte deutsche Hinweis wurde nach Neue Liste→Raum tatsächlich gesehen. Danach scheiterten Screenshotpersistenz und weiterer Zugriff mit `cgWindowNotFound`; weder ein gespeicherter r4-Screenshot noch eine erneute volle r4-Verhaltensprüfung wird daraus behauptet. Die breite Bedienbeobachtung bleibt an r3 plus das ausdrücklich gebundene einzelne Textdelta gebunden. Nach der UI-Prüfung sind alle481 Produktinputs und beide159er-UI-Maps unverändert; normales Beenden ist dokumentiert.

Keine physische iPhone-, echte Floor-/RoomPlan-, Konto-/Online-Team-, Kamera- oder17-Sprachen-Tastaturabnahme. Kein Signing, Installieren, neuer TestFlight-Upload, Serverrelease oder Provideraufruf. iPhone bleibt beim vorherigen Native1.0(18), TestFlight bei17. Der Servernachtrag ändert ausschließlich Dokumente/Originalbelege; App-Smart-Client und lokale Dispo bleiben getrennte Aufträge.

---

## Historischer Quellen-/SDK-Zwischencheckpoint

# Shotmaker: vereinfachter Mehrkamera-Stand, Quellen und SDK gesichert

Stand: 1. Dezember 2026, Europe/Berlin. **Unveröffentlichter nativer Kandidat; neue UI-Prüfung noch offen.** Das tatsächlich installierte iPhone bleibt auf dem zuvor bestätigten Native1.0(18), TestFlight nach Mac-Meldung auf17. Der neue Kandidat trägt noch dieselbe Versionsangabe18, ist aber nicht dessen installierter Binärstand. Keine neue Signierung, Installation, App-Store-/TestFlight-Veröffentlichung oder Serveraktivierung aus dieser Übergabe.

## Gebauter Umfang

Der bestätigte Bedienentwurf vereinfacht Shotmaker auf Plan und Shotliste. Ein Raum wird einmal gewählt; mehrere Kameras gehören zu einem gemeinsamen Shot, behalten aber eigene Positionen, Blickrichtungen und Optikwerte. Nächster Shot und Kopieren erhalten Raum-/Kameraauswahl mit unabhängigen Positionen. Gemeinsame Beschreibungen und kompakte Kameraangaben sind vorbereitet. Vollständig gewählte Kameragruppen erscheinen gemeinsam im PDF; alte bewusste Teilauswahlen bleiben exakt erhalten.

Die logischen Mehrkamera-Shots sind eine Projektion der bestehenden gleichzeitigen Kamerasichten. Die v1-Archivstruktur bleibt erhalten; alte Nummern und Beschreibungen werden nicht beim Lesen normalisiert. Diese Quellen-/Vertragsaussagen ersetzen keine tatsächliche neue Bedienungsabnahme.

## Unverändert gesichertes Paket

Die zwölf Originaldateien liegen unter [native-source/20261201-shotmaker-simple](native-source/20261201-shotmaker-simple/README.md), daneben der eigene [Server-Lesebeleg](native-source/20261201-shotmaker-simple/server-package-readback.safe.json). Originale einschließlich UI-Pending-Status wurden unverändert übernommen. Keine native Vollkopie, App-Binaries, privaten Arbeitspläne, Bilder oder Gerätesicherungen übertragen.

- Native18-Basis:480 Dateien; Manifest SHA-256 `41ccdb4b61d46c486d074eb56eed087978b416c5de6f79a34ce2b2296e47b8dd`, bytegleich zur bereits gesicherten [Native18-Vorbereitung](app-native18-local-preparation-20261201.md).
- Ziel simple-r3:481 Dateien;41 bestehende geändert, ein neuer Coretest,439 gleich, keine entfernt. Ziel-/SDK-Manifest SHA-256 `f895befc8f905220822d292876026fd072dea53453511bf7c5ef85e037f2b616`.
- Patch:42 Ziele und67 Änderungsblöcke,180025Bytes; SHA-256 `9fae11b2bf8177de22961aadf2a727de15a6aedd66ff3c8fa73d8574995e27bc`.
- Übergabemanifest: SHA-256 `55caf52d253bb7af9f06efda6f54b41f9c5e4bfb0a15818ca7929fe1d8a4e2da`.
- SDK-Ergebnisbeleg: SHA-256 `462ca2755aa31b22dc2d99afd6874be16b582742bd9097ffe7763b7c2aa7c18d`.

## Getrennte Nachweise und Grenzen

**Hier am Server geprüft:** alle zwölf Artefakthashes und Verweise, beide vollständigen Dateimaps,42 sichere relative Patchziele/67Blöcke,18 unveränderte kritische Dateihashes sowie Übereinstimmung mit der bekannten Native18-Basis. Der einzige neue Coretest wurde unabhängig im Speicher aus dem Patch rekonstruiert und gegen den Zielhash geprüft.26 vorhandene Quell-/Testbindungen des erweiterten Corepakets passen zum481er-SDK-Manifest; zwei zusätzliche Projektions-Prüfdateien gehören zur separaten Testvorbereitung, nicht zum SDK-Quellbaum.13 neue Sprachschlüssel je17 Message-Scopes und18 vorhandene native Bundle-Dateien sind mit dem Lokalisierungsbeleg und der Zielmap gebunden.

**Vom Mac gelieferter unabhängiger Quellbeleg:** alle480 echten Basisdateien und481 Zielhashes gelesen, sämtliche67Blöcke im Speicher rekonstruiert; keine Quellschreibzugriffe.18 kritische Transfer-/ACK-/Archiv-/Fence-/Origin-/Versions-/Projektdateien erhalten, Foundation-Auswahlpräfix3893Bytes identisch. Alte Sprachwerte und Platzhalter unverändert;13 neue Schlüssel additiv. Die vollständige Rekonstruktion und der Alttext-/Präfixvergleich wurden hier nicht wiederholt, weil die tatsächliche vollständige Native18-Basis nicht im Serverprodukt vorliegt.

**Vom Mac gelieferte Test-/Baubelege:**137 Corefälle bestanden; der erweiterte Lauf einschließlich sieben Prüfungen des tatsächlichen Exportprojektionshelfers umfasst144 bestandene Fälle. Die Läufe überlappen und werden nicht zu281 aufsummiert. Der vollständige unsignierte iPhone-SDKr3-Bau vom1.Dezember10:28:02 bis10:33:30 Uhr Europe/Berlin endete mit Exit0;481 Eingaben unverändert. Keine erneute Ausführung von Swift/Xcode oder nativen Tests auf dem Server. Der unabhängige Quellprüfer beansprucht ausdrücklich keine eigene SDK-/UI-Abnahme; der SDK-Erfolg stammt aus dem getrennten Buildbeleg.

**Weiter offen:** Die neue UI-Prüfhülle hatte zwei Vorbereitungsfehler bei Zieltoken und Dateinamen. Ihre Reparatur ist beim Mac-Owner in Arbeit; bisher kein erfolgreicher tatsächlicher neuer UI-Lauf übergeben. Planplatzierung, Ziehen, A/B-Wechsel, Nächster Shot, Kopieren, Speichern, PDF sowie echte Kamera-, Tastatur-, Gesten- und iPhone-Lebenszyklusabläufe bleiben separat zu prüfen. Frühere r8-UI-Prüfungen werden nicht als Nachweis dieses Umbaus übernommen. Die neun vollständigen gebündelten nativen Sprachen bleiben von17 Message-Scopes zu unterscheiden; additive Schlüssel beweisen keine vollständige17-Sprachen-Geräteoberfläche.

## Sichere Weiterarbeit

Der vorhandene native Serverbaum ist keine passende Native18-Basis:16 der480 erwarteten Dateien hashgleich,23 abweichend,441 fehlen. Der Patch wurde ausschließlich unter docs archiviert, nicht auf mobile/ oder aktuelle Web-Sprachkataloge angewandt. Eine spätere Integration benötigt eine isolierte, vollständig passende Basis oder einen gezielten Abgleich; niemals einen alten Gesamtbaum über neuere Quellen kopieren. Sprachänderungen nur additiv mit Erhalt neuerer Fremdtexte übernehmen.

Die2101 Eingaben des gemeinsamen Serverkandidaten66fa78cd bleiben unverändert. Keine neue Serverkompilierung, Migration, Flagänderung oder Freischaltung. Der separate KI-freie Smart-Serveranschluss e61bfb5c auf codex/app-smart-classic-20261201 ist nicht Bestandteil dieser Dokufassung; UI-Anschluss und native KI-freie Dispo bleiben eigene Folgeaufträge. Mac bleibt alleiniger Owner für native UI-Abnahme, Signierung und eine gesondert beauftragte Installation.

Externer Beleg: `/srv/cinegenius/handoffs/20261201-shotmaker-simple/server-package-readback.safe.json`; Originalpaket unter `mac-source/` im selben Ordner.

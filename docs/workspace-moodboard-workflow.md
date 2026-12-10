> Veröffentlicht mit Browser-Runtime `7f92692b`; Datenbank separat bestätigt. Native37-AV-Unterstützung bleibt offen. Aktueller Abschluss: [Prüfbericht](test-reports/moodboard-workflow-2026-12-10.md).

# Moodboard: Sammeln, vergleichen und präsentieren

Lokale Fortsetzung des veröffentlichten Moodboard Studios vom 10. Dezember 2026. Dieser Stand ist nicht veröffentlicht. WEBs Aufgaben-/Kalenderstand wurde aus a549465b/fccadda5 integriert; die Moodboard-Erweiterung bleibt ein eigener Vertrag.

## Arbeitsablauf

- Mehrere JPG/PNG/WebP-, MP4/WebM- und MP3/WAV-Dateien wählen oder ablegen; Screenshots per normalem Einfügen in dieselbe Importwarteschlange übernehmen. Dateien bleiben bis zum Import ausschließlich im Arbeitsspeicher. Ein Fehler pausiert die Reihe. Wiederholung nutzt dieselbe Reservierung/Datei. Bestätigte Dateien erscheinen jeweils einmal als Boardkarte; das Original bleibt in der Projektbibliothek.
- Projektmedien durchsuchen, seitenweise laden und mehrfach auswählen. „Nur unbenutzte Medien“ ist eine Ansicht derselben Projektdateien, kein zweiter Speicher. Neue Karten werden neben vorhandenen Inhalt gesetzt und nach dem Import fokussiert.
- Referenzen mit einem optionalen Zweck erklären; vorhandene Kamera-/Lichtfelder, Quellen und Boardbeschreibung weiterverwenden. Notizen, Formen und Bildunterschriften direkt auf der Fläche bearbeiten (Doppelklick oder ausdrücklich über Eigenschaften; Fertig oder Strg/Cmd+Enter). Die Änderung ist gemeinsam rückgängig machbar. Geschlossene Eigenschaften bleiben bei Auswahl geschlossen.
- Pfeile und Kreise auf Bildern normalisiert an der dargestellten Bildfläche speichern; Bild und Markierungen folgen gemeinsam Position, Größe und Drehung. Ein geänderter Ausschnitt zeigt die Markierungen weiterhin bezogen auf die dargestellte Karte. Originalpixel werden nicht verändert. Striche können entfernt und über die Boardhistorie rückgängig gemacht werden.
- Bestehende Bereiche als Look A/B nebeneinander ansehen. Es entstehen keine duplizierten Bilder oder Projekt-/Referenz-IDs. Präsentation und Export verwenden wahlweise alle Inhalte, Favoriten, aktuelle Auswahl oder explizit aufgenommene Bereiche. Verbindungen erscheinen nur, wenn beide Enden enthalten sind.
- Video-/Audiokarten erhalten optional einen Start und ein Ende in Sekunden. Leeres Ende bedeutet Dateiende, keine Bearbeitung der Originaldatei. Wiedergabe lädt die aktuell lesbare private Datei ausdrücklich und prüft Version, Größe und Hash. Die große Playeransicht hält native Wiedergabesteuerungen unskaliert; Objekt-URLs werden beim Schließen, Verbergen oder Unmount freigegeben. Bei stark verkleinerter Fläche die Karte zunächst fokussieren/vergrößern. Kein Autoplay und kein externer Videodienst.
- Elementgebundene gemeinsame Feedbacknotizen mit offen/erledigt. Bestehende Bearbeitende schreiben und erledigen; Lesende lesen. Keine behauptete Verfasseridentität im importierbaren Dokument, kein Kommentarservice, keine Benachrichtigung, keine öffentliche Gastfreigabe und keine Umwandlung in Planungsaufgaben. Entwurfstext ist vor dem Verlassen geschützt. Feedback bleibt aus dem Pitch-Export heraus.

## Dokument und Zugriff

Format bleibt `cinegenius.workspace.moodboard`, neu Version 4. Versionen 1–3 öffnen und speichern sich unverändert, solange keine neue Funktion bewusst verwendet wird. v4 ergänzt `purpose`/`feedback` an Karten, `annotations` an Bildern, `present` an Gruppen und die Kartenarten `audio`/`video`. Geschlossene Schlüssel, bestehende UUIDs, 200 Karten, 32 Bereiche und 1 MiB Dokumentgrenze bleiben erhalten. Gruppierung, Transformation und Kopien erhalten v4-Felder; keine Rückstufung auf v3.

Medien bleiben kanonische FileIDs der bestehenden privaten Bibliothek. Keine Bytes, Storagepfade, signierten URLs, Profile oder Rechte werden im Board gespeichert. Private Mediendownloads gehen durch die bestehenden aktuellen Projekt-/Sitzungs-/Dateiprüfungen. Typgeprüfte Bild-, Video- und Audio-ID-Listen werden vor dem transaktionalen Commit getrennt gegen aktuelles Projekt, MIME und privaten Bucket geprüft. Eine gültige importierte UUID erteilt keine Leserechte.

Die lokale Migration `20261210221915_workspace_moodboard_media.sql` ergänzt nur die vier AV-Typen im bestehenden privaten Dateibucket und erweitert bestehende Funktionen an eindeutigen geprüften Ankern. Ihre aktuellen Account-, Restore-, Lösch- und Working-Dokument-Prüfungen sowie ACLs bleiben erhalten. Keine neuen Tabellen, Konten, Rollen, öffentlichen Objekte oder Pilotfreigaben. Account-/Dateilöschung, Export und Wiederherstellung laufen über die bestehenden Originaldateien und Versionen. Kein eigener Kommentar-Datensilo. Vor einem gesonderten Livegang sind die aktuellen Account-/Restore-/Operatorbindungen einschließlich Planungsmigration frisch zu prüfen. Die Migration wurde nicht gehostet angewendet.

Dateigrenze bleibt 25 MiB, Teamquote unverändert. Neue Typen sind dadurch auch als reguläre private Dateien zulässig. Server prüft Dateiendung, Hash/Größe und begrenzte Containerstruktur, ohne aktive Inhalte auszuführen. Keine Transkodierung; konkrete Codec-Unterstützung hängt vom Browser ab. Echtes WebM und WAV wurden im lokalen Browser abgespielt; daraus folgt keine MP4-/MP3-Codecgarantie auf jedem Gerät.

Nach ersten v4-Speicherungen darf ein Anwendungsrollback keinen v3-Decoder als vollständigen Leser ausgeben: ältere Decoder lehnen v4 ab, während die privaten Originaldateien/Versionen erhalten bleiben. Bei Rücknahme ist ein v4-fähiger Leser bzw. der Originaldownload zu erhalten; niemals still nach v3 zurückschreiben. Die lokale SQL-Rollbackprobe geschah vor neuen AV-Daten und ist keine Freigabe, MIME-Typen bei bereits angelegten Mediendateien pauschal wieder zu entfernen. Native v4-Bedienung bleibt ein eigener APP-Abgleich.

## Export

Jeder Export prüft zuerst das vollständige angezeigte gespeicherte Board und seine Revision. Erst danach entsteht eine Projektion der gewählten IDs; nur deren aktuell lesbare Medien werden geladen. Fremde Revisionen, unbestätigte Speicherung und entzogene Quellen werden nicht durch eine gespeicherte Kopie umgangen.

SVG bleibt eine selbstenthaltende statische Ansicht einschließlich Bildmarkierungen. Druckfähiges HTML enthält die gewählten Bereiche und Referenzzwecke sowie für enthaltene AV-Karten einen privaten Medienanhang mit Wiedergabe und Zeitabschnitt. PDF entsteht über Drucken → Als PDF sichern; Audio/Video ist im PDF statisch. Feedback, Konto-/Receiptwerte, private URLs und nicht gewählte Medien gehören nicht hinein. Bestehende Mengen-/Bytegrenzen bleiben bestehen.

Ein selbstenthaltender HTML-Export enthält bei ausgewählten Audio-/Videokarten jeweils die vollständige Originaldatei. Start-/Endmarken steuern nur die Wiedergabe und schneiden keine vertraulichen Abschnitte aus den eingebetteten Bytes. Dieser Hinweis steht auch in der Exportoberfläche in allen 17 Sprachen.

## Abstimmung und Grenzen

WEBs Hauptnavigation, Erstupload/Wiederaufnahme, Aufgaben/Kalender sowie native Dialog-Back/Stay-Schnittstelle wurden erhalten. Boarddialoge suspendieren die native oberste Ebene vor dem gemeinsamen Entwurfsdialog und restaurieren dieselbe Ansicht bei Weiterbearbeiten. Keine neue History-Sentinel-Navigation und keine Änderung an gemeinsamen Planungs-IDs.

17 Sprachen; Nutzerinhalte werden nicht übersetzt. Bestehender Supabase-Speicher und dieselbe Projektarbeit als Verarbeitungszweck; keine zusätzlichen Anbieter, Trackingdaten, KI-/Zahlungsdienste oder Mitteilungen. Wiedergabe und Notizen sind ausdrücklich nutzerinitiierte private Projektarbeit mit der vorhandenen Lebensdauer/Accountlöschung.

Lokale Browser-/SQL-/Storageprüfungen verwenden synthetische Konten und echte Produktkomponenten/APIs; Clerk/Router/Storageprovider sind adaptiert. Kein angemeldeter Produktionsdurchlauf, WebKit-/Safari-Nachweis oder physisches Gerät. Native Verträge und Veröffentlichung bleiben gesondert mit WEB/APP abzustimmen.


APPs Folgeentwurf ff20150e (`docs/app-private-av-open-contract-20261210.md` im getrennten APP-Zweig) ist ausschließlich Dokumentation. Native37 verweigert die vier AV-MIMEs beim nativen Öffnen; Auswahlversionsbindung, ein eigener Projektbibliotheksadapter sowie die Wiederprüfung vor Export/Wiederaufnahme und physische Abnahme fehlen weiterhin. Keine native AV-Unterstützung oder Freigabe aus dem Browsernachweis ableiten.


## Größere normale Fläche und direkte Ebenenaktionen

Das reine UI-Folgepaket startet Eigenschaften geschlossen und bündelt die Hauptaktionen oben. Einfügen liegt links, mobil kompakt darüber; Auswahlwerkzeuge liegen außerhalb der Zoomtransformation. Präsentations-/Exportumfang und Lookvergleich liegen während der Bearbeitung in Mehr. Eine Ebene vor/zurück sowie ganz vorne/hinten verwenden bestehende Placement-Layer und stabile Karten-IDs mit derselben Undo-/Speicherfunktion. Gesperrte Auswahl und Lesende ändern darüber nichts. Keine neue Dokumentversion oder SQL-Abhängigkeit. Prüfbericht: test-reports/moodboard-canvas-layout-2026-12-11.md.

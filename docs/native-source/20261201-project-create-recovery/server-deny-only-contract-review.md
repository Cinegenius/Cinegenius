# Review des engeren deny-only-Vertrags · 1. Dezember 2026

Bewertet wird der ausdrücklich andere Vorschlag des Mac-Owners: Nicht zum aktuellen Namespace passende, nachweislich vollständig finalisierte Projektmarker bleiben unverändert und gelten ausschließlich als Sperre ihrer eigenen Identität. Sie werden nicht als kontoeigene alte Aufträge anerkannt, nicht umgebunden, nicht ausgeführt und nicht zu einem historischen Eigentumsnachweis erklärt. Das ist keine Migration vorhandener Journale. Dieser Kandidatenvertrag ersetzt für diesen engen Fall den früher vorgeschlagenen Transfer einer exakt rekonstruierbaren Altroot-Bindung; ein solcher historischer Beleg liegt weiterhin nicht vor.

## Beurteilung

Keine grundsätzliche Beanstandung, sofern die unten genannten Bedingungen tatsächlich im Patch und den Gegenproben belegt werden. Die aktuelle Konto-/Pfadberechtigung gestattet ausschließlich die unabhängigen heutigen Projekte. Der alte Marker erteilt keine zusätzliche Befugnis; seine Identität bleibt durch die vorhandene Presence-Fence unzugänglich. Dies ist eine begrenzte technische Review, keine physische Abnahme, Installations- oder Produktionsfreigabe. Der Speicherpatch wurde hier noch nicht gesehen oder ausgeführt.

## Verbindliche Grenzen des engen Falls

1. Nur der frische aktive Account-Kontext und der exakt zugehörige kanonische `CineGeniusAccountWorkspace/<accountKey>/LocalProjects`-Root. `checkedNamespace()` allein genügt nicht: Es akzeptiert auch den getrennten ungebundenen `CineGeniusDesignPreview/LocalProjects`-Root. Die neue Ausnahme darf diesen nicht beschreibbar machen.
2. Exakte bekannte v2-/Featureform und vollständig finalisierte Projektform: documentID nil; completed und cleanupVerified beide true; planID, planSHA256, libraryRecordIDs und libraryStorageIDs nil. Keine Gleichsetzung leerer Arrays mit nil. Bisherige unbekannte-Feld-/Größen-/Dateiname-/UUID-/Dateityp-/Owner-/Link-Prüfungen erhalten, fremder Namespace muss gültige geschlossene64-Hexform haben.
3. ZielID fehlt in allen Registryeinträgen, einschließlich Papierkorb. Keine zugehörigen Daten, Rootverzeichnisse, Continuity-/Transferdaten, Referenzen, Legacy-IDs oder aktiven Exporte. Vorhandenes `projectEntries` zählt auch leere Rootverzeichnisse; diese Prüfung nicht auf bloße reguläre Dateianzahl reduzieren. ZielID-bezogene Prüfung, keine ungerichtete private Bestandsdurchsuchung.
4. Neue Abwesenheitsbeweise müssen ENOENT von anderen lstat-Fehlern trennen. Das bestehende boolesche `exists()` behandelt alle Fehler als false; darauf darf eine neue Vertrauensentscheidung nicht unbesehen aufbauen. EACCES/EIO/ENOTDIR und unsichere Zwischenpfade sind kein leerer Bestand.
5. Vollständige nichtmutierende Journalklassifikation vor jedem aktuellen Pending-Replay. Aktuelle Konto-/Generation-/Leaseprüfung bis unmittelbar an die vorhandenen Schreibgrenzen erhalten. Eine unbekannte spätere Datei darf nicht erst nach einer vorangegangenen Löschung auffallen.
6. Für deny-only keine Aufrufe von finish/finalize/saveIntent, kein Journal-/Registry-Rewrite, keine Bereinigung wieder aufgetauchter Daten. Alle Schreib-/Leserückkehr-/Restorewege verweigern weiterhin genau diese alte Identität.
7. Pending und halb finalisiert, fremde Dokument-/Bibliotheksmarker und unklare Reste bleiben geschlossen. Ein Konto- oder Pfadwechsel darf keine destruktive Wiederaufnahme autorisieren. Keine gerätespezifischen Pfade/Hashes im Produkt hardcodieren.

## Benötigte Nachweise

- Exakter vorheriger Native19-Ladepfad scheitert mit synthetischem fremdem finalisiertem Marker; Kandidat lädt vorhandene aktuelle Projekte, kann eine neue andereID anlegen und nach Wiederaufnahme laden. Originalmarker und vorhandene Nutzdaten bleiben bytegleich, alteID bleibt fenced.
- Kopie eines Markers in ein anderes Konto erweitert dort weder Leserechte an der altenID noch Schreib-/Replay-/Restorebefugnisse. Nur bereits durch die frische Anmeldung zugängliche unabhängige Projekte dieses Kontos dürfen weiter nutzbar sein.
- Fremder/Preview-Root, halbe Finalisierung, zusätzliche Features/Felder, unzulässige IDs, Links, leere Restverzeichnisse, Papierkorbeinträge, Referenzen und simulierte I/O-Fehler werden abgewiesen.
- Gemischte Journale mit aktuellem Pending und ungültigem fremdem Eintrag: beide Sortierfolgen verhindern jegliche Payload-/Journalmutation. Vorhandene gleichgebundene Pending-Tests bestehen weiterhin.
- Konto-/Generationwechsel, Abbruch und konkurrierende Locks erhalten die bestehenden Sperren. Gewöhnliche Änderungen an Hilfs-Lock-/Permission-Metadaten durch bestehende Leases getrennt von Payload-/Journalbytegleichheit ausweisen.

## Verbleibende Grenzen

Rückkehr zu den alten Builds18/19 kann dieselben erhaltenen Marker wieder als Ladefehler behandeln. Es findet keine Datenformatmigration statt, aber daraus folgt keine Zusage funktionierender alter Bedienung. Offene Pending-Vorgänge nach einem Speicherrootwechsel bleiben ein separater, bewusst nicht automatisch reparierter Fall. Die UI-Korrektur für sichtbare Ladefehler und Retry ist weiterhin erforderlich.

# Teamlayout · visuelle Nachlese 3. Dezember 2026

Ausgewählte Referenz: `/srv/cinegenius/handoffs/20261203-team-layout-reference/teams-collage-v1-redacted.png`, SHA256 `70b43354a6b700c3e0774fcc95e03eef0e91592c025e6af08b1b853fe09df448`. Vom Nutzer bestätigte Collage; drei eigene Avatarflächen vor Transfer redigiert, übrige Pixel erhalten. Vollbild und Detail erneut angesehen.

Vergleich: `/srv/cinegenius/handoffs/20261203-app-team-layout/comparison-final.png` zeigt denselben Inhaltsbereich nebeneinander, auf vergleichbare Breite skaliert. Die Referenz enthält native Leisten; diese Browserprüfung umfasst nur den eingebetteten Inhalt. Browserbilder enthalten ausschließlich synthetische Namen/Dateien. Der simulierte Canvasverlauf ersetzt keine Prüfung der tatsächlichen nativen Hintergrundpalette.

| Bereich | Vergleich und Entscheidung |
| --- | --- |
| Aufbau | Teamname mit aktiver Mitgliederzahl, Zurück links, Zahnrad rechts, Dateien/Chats/Mitglieder, Suche, vier Werkzeugordner, eigene Ordner. Keine zweite Funktionsleiste in Einstellungen. |
| Schrift und Dichte | Bestehende CineGenius-Schrift statt neuer Mockup-Schrift. Teamtitel 20px, Ordnerkopf 18px; bekannte Produkttexte statt erfundener Dateizahlen. Längere Übersetzungen umbrechen. |
| Abstände und Bedienung | Ab 320px zweispaltige Ordner; Karten mindestens 128px hoch, Aktionen mindestens 44px. Segmentierter Tabschalter bewusst höher als die gezeichnete Referenz, damit die Bedienflächen erhalten bleiben. Webkopf beginnt bei 8px; keine zusätzliche große obere Fläche reproduziert. |
| Farben und Materialien | Bestehende dunkle App-Materialwerte, Lime-Ordner und Gear; Symbolunterschiede für Grundriss/Shotmaker/Continuity/Dispo. Profil- und Bestätigungsmenüs opak. Alter Purewert kann keine helle Appkarte erzeugen. Native Canvasfarben separat. |
| Inhalte und Daten | Reale Ordner-IDs und unveränderte Eigennamen. Vorhandene sieben weitere Systemordner erreichbar. Kein Mockup-Teamfotoeditor ohne passenden Datenvertrag ergänzt; Teamname ist tatsächlich editierbar. |
| Einstellungen | Name nur Admin; Mitglieder/Dateien erreichbar, Team verlassen und endgültige Löschung getrennt bestätigt. Rote Löschkarte mit sichtbarem Umfang und Erhalt der privaten Meins-Originale. |

Beim ersten Vergleich wurden kleiner Titel, Unterstrich-Tabs, unpassender routinemäßiger Speicherhinweis und ungefüllte Ordner erkannt und im finalen Vergleich korrigiert. Finale Dateien-/Einstellungen-Bilder bei 393px sowie Profilmenü auf kontrastierendem Streifenhintergrund angesehen. 36 Team- und acht Profilmenükonfigurationen in Chromium/WebKit abgeschlossen. Keine offenen P0–P2-Darstellungsbefunde innerhalb dieser getesteten Web-App-Komponenten; dies ist keine native Gesamtabnahme.

Offen außerhalb dieses Scopes: echter nativer Header/Avatar, native Meins-/Teams-Auswahl, iPhone-/Cloudbedienung, separate Profilmenübridge und Foreground-Kontoprüfung. Die normale Website behält ihre Themes. [Funktionsvertrag und genaue Testgrenzen](docs/app-team-layout-20261203.md).

## Additiver Profilvertrag-Nachfolger

Der getrennte Profilmetadaten-Nachfolger ändert keine sichtbare Geometrie, Farbe, Schrift oder Aktion. Vier weitere tatsächliche Chromium-/WebKit-Konfigurationen bei 320/393px prüfen den unveränderten Header und das scrollbare Originalmenü mit vollständigen Links. Das WebKit-320px-Bild im Abmelde-Ladezustand wurde angesehen: letzte Aktion erreichbar, opake Fläche, keine überlagernden fremden Texte. Der Kopf ist dort durch bewusstes Scrollen zum Abmelden oberhalb des sichtbaren Menüs; kein fehlender Profilbereich. Separater Bericht: [Profilvertrag](docs/app-profile-contract-20261203.md). Native Work-Popoverbedienung bleibt beim Mac Root offen.

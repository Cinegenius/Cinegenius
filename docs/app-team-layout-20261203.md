# Teamaufbau und dunkle App-Flächen · 3. Dezember 2026

## Auftrag, Quellen und Status

Isolierter Nachfolger `codex/app-team-layout-20261203` auf `06acf300d063ec0a0bf510bcc28992526810cfb7`. Der vom Nutzer gewählte Teamaufbau wird über den bereits autorisierten Mac-APP-Root abgestimmt: Dateien zuerst, Grundrisse/Shotmaker/Continuity/Dispos als vier Ordner, eigene Ordner darunter und Einstellungen am Zahnrad. Die zusätzliche direkte Vorgabe verlangt dunkle App-Flächen und ein lesbares Profilmenü. Gewöhnliche Website-Themes bleiben getrennt.

**Kandidat, nicht veröffentlicht, migriert oder aktiviert.** Native 1.0(21) bleibt installiert; kein neuer signierter Bau oder Gerätezugriff von hier. Die vorhandene Freigabe „Beides“ für Shots und den früheren Team-/Löschkandidaten ist nicht erneut anzufragen. Der neue Layoutauftrag ist keine zusätzliche Aktivierungs- oder Installationsfreigabe. Die betrieblichen Lösch-/Provider-/Restoregrenzen aus [dem Teamreleasebericht](app-team-release-20261203.md) bleiben offen; „gelöscht bleibt gelöscht“ und private Meins-Originale bleiben verbindlich erhalten.

## Bedienung

- Im dokumentfähigen nativen Teamhost startet ein Team bei Dateien. Dateien/Chats/Mitglieder sind reale URL-Zustände mit bestehender Konto-, Team-, Lease- und Entwurfsprüfung. Alte Appcontainer und gewöhnliche Website behalten Chats als Standard.
- Der Kopf zeigt den echten Teamnamen und die tatsächlich aktiven Mitglieder. Zurückpfeil und Zahnrad haben mindestens 44px Bedienfläche. Einstellungen sind eine eigene Ansicht; Teamname, Mitglieder, Dateien, Team verlassen und endgültig löschen bleiben an die vorhandenen Rechte/Bestätigungen gebunden.
- Vier Werkzeugordner verwenden echte Ordner-IDs. Eigene Ordner und die sieben übrigen bisherigen Systemordner bleiben sichtbar. Suche, eigene Namen, Umbenennen, Ordner-/Dateimenüs und Fehlerwiederholung bleiben erhalten. Keine erfundenen Beispielzähler aus der Collage im Produkt.
- Nur aktuelle aktive Admins dürfen den Teamnamen ändern. Die Form verwendet den vorhandenen privaten Entwurfsspeicher, dauerhaften Operationsschlüssel, aktuelle Revision und ursprünglichen Team-Writer. Neue Entwurfsnamespace `workspace-team-settings:<UUID>` ist nur für aktuelle Admins lesbar und wird bei vollständiger Teamlöschung mit bereinigt.
- Routine-Speicherhinweise werden in der reinen Dateiansicht ausgeblendet; echte offene Eingaben, Fehler und Upload-/Wiederherstellungszustände bleiben sichtbar. Die Löschwiederherstellung bleibt auch außerhalb der Einstellungsansicht montiert.

## Additiver Ordnervertrag und Migration

Neue CLI-generierte Migration `20261203104132_workspace_team_layout.sql`, zusätzlich zu den acht noch nicht aktivierten Voraussetzungen der Teamreleasebasis. Kein pauschaler Schema-Push. Die Migration erweitert die tatsächlichen vorhandenen Funktionsdefinitionen nur nach exaktem Fragmentabgleich und bricht bei abweichendem Vertrag atomar ab.

Der alte neunwertige `systemKey`-Vertrag bleibt erhalten. Ausschließlich bei `includeDocuments:true` werden pro Ordner `toolKey: plans|shotmaker|continuity|dispos|null` und `usesToolLabel:boolean` ergänzt. Neue Klienten prüfen Typen, eindeutige Werkzeuge, Wurzelbindung und Konsistenz zum alten Systemschlüssel. Legacy-Listen haben unveränderte Schlüssel. Mac Root bestätigt, dass der bestehende Online-Ordner-Decodable unbekannte Felder ignoriert; strikte Datei-/Configverträge und lokale native Ordnerenums werden dadurch nicht erweitert.

Vorhandene Grundriss-/Dispo-IDs und eigene Namen bleiben erhalten. Nur Shotmaker und Continuity erhalten neue stabile IDs aus `md5(teamUUID + ':workspace-team-tool-folder-v1:' + toolKey)`. Namenskollisionen behalten den vorhandenen Benutzerordner; der neue Ordner erhält einen klaren Suffix. Die einmalige Markierung `tool_folders_seeded` verhindert erneutes Anlegen gelöschter Werkzeugordner. Es wird **nicht beim Lesen** angelegt. Werkzeugordner bleiben an der Wurzel; eigene Unterordner behalten ihren bisherigen Verschiebeweg. Mehr als 198 vorhandene Ordner verhindern das atomare Ergänzen zweier Ordner, statt die bestehende 200er-Lesegrenze still zu überschreiten.

Neue RPC `workspace_team_tool_folders_seed(uuid)` ist SECURITY INVOKER mit festem Suchpfad und ausschließlich service_role-Ausführungsrecht. Bestehende Team-/Account-/Purgeprüfungen werden nicht umgangen. Jede spätere Aktivierung braucht neue tatsächliche Struktur-/Policyfingerprints nach allen Voraussetzungen; alte Freigabefingerprints dürfen nicht wiederverwendet werden.

## Darstellung und Sprachen

Die vorhandenen App-Materialien bleiben die gemeinsame Basis. App-Text-/Akzentwerte und Farbschema sind auch bei altem `pure`-Attribut dunkel; frühere weiße App-Sonderregeln für Karten, Smartbereiche, Projekte und Profiltexte entfallen. Profilmenü, Erstellmenü und Dialogflächen sind opak. Systemfarben behalten Canvas/CanvasText. Normale Website-Themeauswahl und Medienfarben werden nicht umgestellt. Kartenprovider, Systemdialoge und native Vollflächen sind kein Teil dieser Browserabnahme.

Sieben neue Texte in allen 17 Katalogen: Teamname, vier Werkzeugordner, eigene und weitere Ordner. Grundrisse und Dispos werden lokalisiert; Shotmaker/Continuity bleiben bestehende Werkzeugnamen. Benutzertexte werden nicht übersetzt. Katalogprüfung: 12.275 Schlüssel, keine neuen freizugebenden Quellliterale.

## Prüfungen und genaue Grenzen

Originale: `/srv/cinegenius/handoffs/20261203-app-team-layout/`.

- `db-final.log`: acht neue tatsächliche lokale PGlite-Fälle plus 15 bestehende Löschgegenfälle gegen die neue Layoutmigration, **23 bestanden**. IDs, Altvertrag, Namen, Rollen/Revisionswechsel, Rootschutz, echte synthetische Ordnerlöschung ohne Wiederanlage und Admin-Entwurfszugriff geprüft. Keine Produktionsdatenbank verwendet.
- `targeted-final.log`: **91 bestanden**, tatsächliche Datei-/Purgeoberfläche, Client, Team-HTTP und Formularregeln. Der vorherige Aufruf ohne den projektspezifischen Testloader scheiterte beim Modulimport; sein unverändertes Log `targeted-missing-loader.log` bleibt erhalten. Nachlauf mit regulärem Loader, kein Produktwächter gelockert.
- `browser-results.safe.json`: **36 finale Konfigurationen** mit wirklichem AppChrome, WorkTeams/WorkTeamFiles/WorkTeamDelete, Dialog, Entwurfsqueue und CSS; Chromium/WebKit, 17 Sprachen, 320/393px und ein kurzer 320×330px-Bereich pro Engine. Dateien zuerst, reale Ordnernavigation/Browser-Zurück, getrennte Einstellungen, Admin-/Mitgliedrechte, dauerhafte Vormerkung vor Umbenennen, Abbruch ohne Löschauftrag, Tabs/Suche, 503/Retry und Kontowechsel bestanden. `browser-final-binding.safe.json`: **2157 unveränderte Eingaben**. Konto, Nativelease und HTTP-Antworten sind synthetisch.
- `profile-browser-full-actions.log`: **acht** Konfigurationen Chromium/WebKit × 320/393px × Cinema/alter Purewert. Tatsächliche Navbar und Hintergrundpicker; vollständige bestehende Link-IDs/Ziele als Props nachgebildet. Opakheit über gestreiftem Fremdtext, dunkler Kontrast, Öffnen/Schließen und kein versehentliches Abmelden geprüft. Der echte angemeldete Navbar-Controller ist nicht Bestandteil dieses Harnesses.
- Gezieltes ESLint für sieben geänderte TS/TSX-Dateien ohne Befund. 22 finale Designfälle bestanden. Vollständiger Next-/TypeScript-Bau exit 0 in 353,72 Sekunden mit 2157 unveränderten Eingaben (`build-final-result.safe.json`). Ohne produktive Supabase-Schlüssel wurden erwartete Datenzugriffswarnungen beim Bauen ausgegeben; dies ist ein erfolgreicher Compiler-/Buildbeleg, kein Produktions-Datenabrufbeleg. Nach Abschluss nur Dokumentation ergänzt, nicht als kompilierte Produkteingabe gezählt.
- Visueller Vergleich mit bestätigter, ausschließlich an drei Avatarstellen redigierter Collage: `comparison-final.png`, zusätzlich Einstellungen und Profilmenü angesehen. [Designnachlese](../design-qa.md). Kein zusätzlicher großer Webkopf-Abstand im Vorhervergleich reproduziert; deshalb keine pauschale Insetkorrektur.

R2 mit 36 Funktionskonfigurationen war nur explorativ: währenddessen änderten sich vier Quellen, die Bindung meldet das korrekt. Originale unter `r2-exploratory/`, keine Behauptung eines unveränderten R2-Abschlusses. Erst der separate Finaldurchlauf bindet unveränderte Quellen. Überlappende Vor-/Nachläufe nicht addieren.

Echte Anmeldung, Cloud-Zwei-Konten-Bedienung, produktive Speicherung/Bereinigung, native Übergänge, Tastatur am Gerät und physische iPhone-Abnahme bleiben offen. Kein „alles funktioniert“ aus Browseremulation ableiten.

## Native Abstimmung und getrennte Folgearbeit

Das native R1-Paket unter `/srv/cinegenius/handoffs/20261203-team-layout-native/r1/` wurde separat mit 98 Nutzdateien gegen das Manifest gehasht: keine Abweichungen (`native-r1-hash-readback.safe.json`). Dies ist Transfer-/Hashprüfung, keine unabhängige Ausführung des berichteten SDK-/GUI-Baus. Meins-/Teams-Picker, echtes eigenes Avatar und Headergeometrie liegen beim Mac Root. Installiert bleibt Native21.

Ein enges Metadatum für dasselbe native Profilmenü ist mit Root abgestimmt, **in diesem Teamcommit nicht implementiert**. Es darf keine neue Kontofunktion, URL aus Benutzerdaten oder Berechtigung durch bloße Metadaten schaffen; Originalaktionen und aktuelle Konto-/Sitzungs-/Source-/Leaseprüfung bleiben erforderlich. Root bearbeitet außerdem getrennt den gemeldeten Foreground-Kontoprüffehler. Projektpaginierung liegt separat auf `5e553c5307cd573e506a707f5e9d02ef3dd65faf`; nicht in diesen Teamstand kopieren.

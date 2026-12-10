> Live als Browser-Runtime `7f92692b` / Deployment `dpl_2MtzKkb2eDkMuWNMKnWdAnUCZ13s`. Abschließender kombinierter Next-/TypeScript-Bau und regulärer gehosteter Bau bestanden; aktueller Abschlussbeleg `/srv/cinegenius/handoffs/20261210-moodboard-release/production/receipt.safe.json`. Die nachstehenden lokalen Prüfgrenzen bleiben bestehen.

# Moodboard-Arbeitsfläche und Ebenen · lokales UI-Folgepaket

Separater Folgecommit auf e0a125fe. Normale Arbeitsfläche nutzt die Breite; Eigenschaften starten geschlossen. Eine kompakte Hauptleiste bündelt Speichern, Präsentation, Export, Vollbild und Eigenschaften. Einfügen liegt links, auf schmalen Geräten kompakt darüber. Ansichts-/Exportumfang und Lookvergleich bleiben über Mehr erreichbar; Bereiche direkt auf der Fläche. Auswahl/Hand/Raster und vier kontextuelle Ebenenaktionen sind von der Welttransformation getrennt. Zoom/Einpassen bleiben unten erreichbar. Keine Backend-, Format-, SQL-, Auth- oder native Änderung.

## Tatsächliche Prüfung

15 Browsergruppen mit vollständigem AppChrome/Work-Rahmen und echten Produktkomponenten/APIs/PGlite bestanden. Synthetische Clerk-/Next-Router-/Storageadapter, keine gehosteten Kundendaten. 1440×1000,1280×800,1280×600,393×800,320×700; Messungen der sichtbaren Fläche im Receipt. Laptop-Canvasstart y266 statt y390; sichtbar bei1280×800 rund534px und bei1280×600 rund334px. Auf393×800 rund469px, auf320×700 rund337px nach dem normalen Ansprung zur Editorposition. Kein Vollbildzwang.

Frisch geöffnetes Board ohne vorherigen button-scrollIntoView: erster Bibliotheksknopf vollständig sichtbar und getroffen. Separate Auswahlansicht mit allen vier44px-Ebenenknöpfen. Mobile Properties/Mehr, Zoom und Einpassen tatsächlich geklickt und per Hit-Test geprüft. Normales Mausrad scrollt ohne Canvas-Pan; Werkzeuge erreichbar. Tatsächlicher Überlappungs-Hit nach einer Ebene vor/zurück, Undo und ganz vorne/hinten; Speichern/erneutes Öffnen. Gesperrte Karte exakt unverändert, gesperrte Auswahl deaktiviert. Reale Viewer-Mitgliedschaft ohne Einfüge-/Ebenenaktionen. Präsentationswechsel, natives und Ersatz-Vollbild mit Escape, echtes Back/Stay mit erhaltenem Inline-Entwurf bestanden.

Vier eindeutige Ebenentexte in allen17Katalogen; kein bestehender Text geändert. ESLint und bestehende vollständige Übersetzungsprüfung bestanden. WEB hat Initial-/Auswahlbilder und die15Gruppen unabhängig nachgelesen und die UI-Richtung bestätigt. Keine vollständige Typ-/Next-Abnahme dieses Folgepakets behauptet: WEB übernimmt genau den finalen gemeinsamen Vollbau. Der alte e0a125fe-Bau gilt für diese späteren UI-Änderungen nicht.

## Gegenbelege und Grenzen

Erste synthetische Formfixture verwendete versehentlich v1 und wurde korrekt abgelehnt; auf vorhandenes v3-Testformat korrigiert. Erste mobile Trefferprobe lag unter der globalen Bottomnav. Echte sichtbare Nutzfläche statt bloßer CSS-Höhe angepasst; SafeArea/Bottomnav und eigener Editoransprung berücksichtigt. Alte Projektüberschrift im Back-Testadapter korrigiert. Ein echter neuer TDZ-Fehler im initialen Viewer/Präsentationsmodus (areaNavigation vor Initialisierung) wurde eng korrigiert; beide Fälle danach bestanden. Ursprüngliche Logs/Gegenbelege erhalten.

Keine angemeldete Produktion, Safari/WebKit oder physische Geräte; bestehende native AV-Grenzen unverändert. v4-/Medien-Migration und dazugehöriger Freigabe-/Rollbackvertrag bleiben unverändert im Grundpaket. Kein Dropbox-/Einladungsausbau. Nutzerdateien, bestehende Rechte, Entwurfs-/Wiederaufnahme- und Scrollregeln erhalten. Quellstand nach UI-Prüfung eingefroren; Änderungen dieses Folgepakets bleiben reine UI plus17Textkataloge.

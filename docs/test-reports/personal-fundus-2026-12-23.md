# Persönlicher Fundus und Firmenkatalog · 23. Dezember 2026

Der Webstand auf `codex/personal-fundus-20261223` ist lokal umgesetzt. Ausgangspunkt ist `473c389a`. Die Produktivdatenbank und die öffentliche Website blieben unverändert.

## Bedienung

Die Profileinrichtung stellt den Fundus freiwillig vor und bietet einen direkten Einstieg pro Bereich an. „Mein Fundus“ ist auch über Profilbearbeitung und Dashboard erreichbar. Für ein persönliches Inventar ist keine Firma nötig. Einzelstücke erhalten Fotos, Titel, eine kurze Beschreibung und optional eine Sammlung. Eine Serie aus bis zu 30 Fotos erstellt private Einzelstücke mit eigenen Namen. Einzelne persönliche Stücke unterstützen bis zu zehn Ansichten. Abgebrochene Serien lassen sich mit den noch offenen Bildern fortsetzen.

| Bereich | Darstellung | Besondere Angaben und Filter |
| --- | --- | --- |
| Kostüm | Hochformat mit Kleidersymbol | Größe, Farbe, Epoche, Material und Maße |
| Requisiten | Quadratische Bilder mit Paketsymbol | Maße, Material, Epoche, Stückzahl und Farbe |
| Equipment | Querformat mit Kamerasymbol | Hersteller, Modell, Leistung, Anschluss und Stückzahl |

Die Verwaltung öffnet einen einzelnen vorhandenen Bereich direkt. „Bereich hinzufügen“ bietet weitere Bereiche an. Das Profil zeigt eine Vorschau und eine durchsuchbare Galerie. Nur ein ausdrücklich geteiltes Stück eröffnet einen Bereich. Passende bestehende Marktplatzartikel können ihn ergänzen. Ein einzeln inserierter Scheinwerfer taucht bei einem reinen Kostümfundus weder in der Galerie noch in der übrigen Angebotsliste des Profils auf. Das Inserat bleibt im Marktplatz. Ohne geteilten Fundus bleibt die bisherige Liste bestehen. Andere Angebotstypen wie Locations bleiben erhalten. Die Profilanker `#fundus`, `#fundus-costume`, `#fundus-props`, `#fundus-equipment` und `#fundus-<UUID>` unterscheiden Gesamtansicht, einzelne Bereiche und Stücke.

Berechtigte Firmenmitglieder können ein Stück mit bis zu zwölf Fotos oder bis zu 30 Einzelentwürfe aus Fotos im bestehenden Firmenkatalog anlegen. Die Kategorieauswahl folgt dem Bereich. Die öffentlichen Kategorien ergeben sich aus allen veröffentlichten Firmenartikeln über die Seitengrenzen hinweg. Die bestehenden Prüf- und Veröffentlichungswege des Firmenkatalogs gelten weiter.

## Sichtbarkeit und Datenhaltung

Der persönliche Lagerort bleibt beim Eigentümer. Öffentliche Ansichten erhalten nur die dafür vorgesehenen Angaben. Die Voreinstellung ist privat. Das Teilen im Profil folgt der Profilsichtbarkeit. Eine Veröffentlichung auf dem Marktplatz erfordert eine eigene Auswahl und ein passendes Angebot. Die Bilderprüfung berücksichtigt Profilrechte, Sperren, Ghost-Modus, Zugehörigkeit und den aktuellen Eintragsstatus. Moderationsentscheidungen gelten auch bei späteren Änderungen. Die normale Adminübersicht und Prüfung blenden unveröffentlichte Fundusentwürfe aus.

`supabase/migrations/20261223093000_personal_fundus.sql` verknüpft einen privaten Datensatz mit genau einem persönlichen Inserat. Die Migration enthält einen Löschverweis, die Zuordnung für die bestehende Kontolöschsperre und serverseitige Lese- und Schreibfunktionen. Sie erteilt keine neuen Freigaben für das Löschverfahren.

## Lokale Prüfung

- Der abschließende gemeinsame Lauf bestand mit 322 von 322 Fällen aus 33 Testdateien für Profileinrichtung, Profilansicht, persönliche und Firmenkataloge, Entwürfe, Inserate, Moderation und Adminübersicht. Der erste Lauf meldete bereits alle Fälle erfolgreich, bevor der umgebende Prozess mit 143 endete. Die vollständige Wiederholung endete nach 69,518 Sekunden mit Status 0. Die 46 Fundusfälle umfassen neun Datenbankfälle in lokalem PostgreSQL über PGlite mit Testtabellen für bestehende Plattformbestandteile. Geprüft wurden unter anderem Eigentümerwechsel, konkurrierende Änderungen, Fotorechte, Wiederholung, Sichtbarkeitswechsel, Moderation und Löschsperre.
- Die ergänzende Prüfung des Kostümprofils umfasst auch getrennte Lampeninserate, veraltete Filter, leere Bereiche, Anfragen und die Profilansicht ohne Fundus. Im Firmenkatalog wurden 25 veröffentlichte Kostüme über mehrere Seiten und eine ausgeblendete Lampe geprüft.
- In Chromium wurden die echten Komponenten mit Beispieldaten und simulierten Anmeldungen, Datei- und Serverantworten geprüft. Die persönlichen Ansichten umfassten 19 Sprachen und Bildschirmbreiten von 320 bis 1440 Pixeln. Die abschließende Prüfung der Verwaltung umfasste sieben reine Kostümansichten und alle drei Direkteinstiege. 30 Fotos ergaben 30 private Stücke. Die Auswahl von 31 Bildern wurde vor dem Upload abgewiesen. Zusätzliche Firmenabläufe prüften mehrere Ansichten, Wiederaufnahme und Teilfehler.
- Die abschließende lokale Produktionserstellung mit Next.js und TypeScript bestand in 191,434 Sekunden mit 4.345 unveränderten Eingaben. Die Übersetzungsprüfung bestand in 19 Sprachen mit 14.540 Schlüsseln, ebenso die 22 Designfälle. Der bekannte Hinweis zu zeitweise nicht verfügbaren Startseitenempfehlungen erschien. Anschließend wurden nur Tests und Dokumentation nachgeführt.
- In der statischen Prüfung der bearbeiteten Produktdateien erschienen acht Fehler und zwei Warnungen. Alle zehn Meldungen sind in Profilbearbeitung und Dashboard am unveränderten Ausgangsstand reproduzierbar. Separate ältere Tests zu Navigation, Profilcover, Firmeneinstieg und der Marktplatzkontaktansicht scheiterten auch ohne diese Änderung an unvollständigen Testumgebungen. Die Testumgebungen für die hier berührten Preis- und Adminprüfungen wurden für die neuen Abfragen und die bestehende zweite Runde der Aufgabenzähler ergänzt.

## Vor einer Veröffentlichung

Die Veröffentlichung braucht einen eigenen Auftrag. Vor dem Einsatz der Migration müssen der aktuelle Datenbankstand, die Kontolöschung und die Freigaben für die Wiederherstellung einschließlich der geänderten Schema-Prüfsummen abgeglichen werden. Die geprüfte Migration muss vor der davon abhängigen Website bereitstehen. Es gab keine Liveänderung, keinen Test mit Kundenkonten, keine externe Nachricht und keine native Installation oder Prüfung an einem physischen Gerät.

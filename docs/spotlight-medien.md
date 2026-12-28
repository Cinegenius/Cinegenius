# Medien in „Spotlight“

## Was Mitglieder sehen

Die Einladung erscheint nach der erfolgreich abgeschlossenen Ersteinrichtung. Bei der persönlichen Einrichtung steht der Fundus darüber. „Jetzt vorstellen“ führt zur Einreichung. „Vielleicht später“ klappt den Hinweis ein. Das eigene Profil bietet den Einstieg auch später an. Die News enthalten für angemeldete Mitglieder einen Link zur Übersicht. Bisherige private Journal-Nachrichten und gespeicherte Antworten bleiben getrennt. Sie werden nicht als Einreichungen übernommen.

Ein Titelbild aus dem eigenen Profil oder Projekt behält seine ursprünglichen Zugriffsregeln. Wenn die Quelle nicht mehr öffentlich sichtbar ist, wird der zugehörige Beitrag ausgeblendet. Eine Datei, die eigens für „Spotlight“ hochgeladen wurde, ist vor der Einreichung nur für das hochladende Mitglied abrufbar. Erst die Einreichung gibt der freigeschalteten Redaktion Zugriff auf die zugeordneten Inhalte. Die öffentliche Ansicht setzt die freigegebene Fassung, die redaktionelle Veröffentlichung und den erreichten Veröffentlichungstermin voraus. Die Sichtbarkeit des Profils und eventuelle Blockierungen gelten weiter.

## Speicherung und Abruf

- Neue Dateien erhalten eine eigene Adresse unter `/api/media/focus/`. Diese Adresse lässt sich nicht als regulärer Upload für Profile oder Inserate verwenden. `focus_media` ordnet sie einem anderen, zufällig erzeugten Speicherpfad zu. Es gibt keine öffentliche Kopie und keine signierte Speicheradresse im Browser.
- Fotos bis 4 MiB werden geprüft, auf maximal 2.560 Pixel an der längsten Seite begrenzt und ohne ursprüngliche Bildmetadaten als WebP im privaten Bereich `protected-media` abgelegt. Die Galerie erlaubt maximal sechs Fotos. Ein Filmclip im MP4-Format darf bis zu 60 Sekunden lang sein, bis zu 3 MiB beanspruchen und höchstens 1.920 Pixel an der längsten Seite haben. Der bestehende Prüfer akzeptiert H.264 mit optionalem AAC-Ton. Die private Ablage verwendet den bereits für Clips vorgesehenen Bereich `school-clips-v1`.
- Die vorhandene Kontolöschung berücksichtigt in beiden Bereichen die Zuordnung über die Besitzerkennung und den zufälligen Dateinamen. So lassen sich auch abgebrochene Uploads erfassen. Eine normale Änderung des Profils löscht keine Aufnahmen aus der Galerie.
- Für Fotos, Vorschaubilder und Videoteile wird die aktuelle Leseberechtigung vor dem Zugriff und vor der Antwort geprüft. Auch bei einem bereits erzeugten Vorschaubild muss der Zugriff weiterhin erlaubt sein. Bei unklarer Berechtigung wird keine Datei ausgeliefert.
- Die Uploadschnittstelle prüft Anmeldung, Herkunft und die ausgewählte Kontokennung. Pro Konto gilt ein gemeinsames Limit von 24 Vorgängen für Uploads und ausdrückliches Entfernen innerhalb von 60 Sekunden. Die übergreifenden Limits der Website gelten zusätzlich.

## Entfernen und Wiederholen

Erst nach ausdrücklichem Entfernen und Aktualisieren des Entwurfs kann eine ungenutzte Datei über `DELETE /api/upload/focus` entfernt werden. Der Server nimmt nur die eigene Spotlight-Adresse entgegen. Er prüft die aktuelle Entwurfsfassung, alle Einreichungen einschließlich archivierter Beiträge, Freigaben und die dokumentierten Bestätigungen. Solange eine Zuordnung besteht, bleibt die Datei erhalten.

Der erste Datenbankschritt sperrt die Datei für weitere Aufrufe und neue Zuordnungen. Dann entfernt der Speicherdienst die Datei. Die Datenbank prüft das Ergebnis und entfernt die Zuordnung erst nach bestätigter Abwesenheit der Datei. Bei einem Abbruch bleibt die Datei gesperrt und der Vorgang lässt sich wiederholen. Es gibt keine zeitgesteuerte Löschung. Bei gescheiterter Registrierung eines neuen Uploads wird die Datei nur entfernt, wenn eindeutig feststeht, dass kein Speichereintrag zustande kam.

## Betrieb und Kontolöschung

Die drei Änderungen für Medien, Einreichungen und ungenutzte Dateien wurden am 28. Dezember 2026 eingespielt. Die Prüfungen für Kontolöschung und Wiederherstellung sind mit dem neuen Datenbankstand abgeglichen. Die für eine tatsächliche Löschung notwendigen Freigaben bleiben bestehen. Eine abgebrochene Übertragung kann eine nicht zugeordnete private Datei hinterlassen. Es gibt keinen neuen automatischen Bereinigungsauftrag.

## Prüfungen

`lib/focus-upload.test.mjs` prüft die tatsächlichen HTTP-Funktionen mit isolierter Anmeldung und simuliertem privatem Speicher. Die Bild- und Videoprüfungen verarbeiten echte Testdateien. `lib/focus-server-db.test.mjs` prüft die drei Datenbankänderungen gemeinsam in einer lokalen PostgreSQL-Testumgebung, einschließlich konkurrierender Entwurfsstände und verweigerter Löschungen. Die Tests verändern keine Mitgliederkonten oder Live-Dateien.

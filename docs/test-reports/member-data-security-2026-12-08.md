# Mitgliederdaten und Fotozugriffe · 8. Dezember 2026

## Auftrag und geprüfte Grundlage

Markus beauftragt Sicherheitsprüfung, Korrektur und Veröffentlichung mit Schwerpunkt Mitgliederdaten. Grundlage ist der saubere aktuelle Hauptstand `3a7ecac034014359849a144d543a0378ef9cf9a8`, nach dem veröffentlichten Runtime-Stand `4df9a5c7` ausschließlich um dessen Prüfdokumentation ergänzt. Der alte, stark veränderte Serverarbeitsbaum wird nicht veröffentlicht.

## Bestätigte und korrigierte Grenzen

Die Profilseite filterte private Fotos aus der sichtbaren Galerie, übergab aber noch die URLs historisch gelikter privater oder entfernter Bilder in den Clientdaten. Galerie und Like-Zustand verwenden nun dieselbe aktuelle Bildmenge; widersprüchliche Doppeleinträge bleiben für Besucher privat. Eigentümer behalten ihre privaten aktuellen Fotos.

Die Bewertungsroute behandelte eine Galerie-/Portfoliozuordnung als Freigabe und prüfte bei öffentlichen Profilen nicht immer die vollständigen aktuellen Profilrechte. Sie verwendet jetzt die bereits für Bildkommentare geprüfte Profil-/Foto-/Ursprungsprüfung. Private Flags, Ghost, beidseitige Sperren und nicht verfügbare Berechtigungen verweigern den Zugriff. Bestehende Ausschlüsse von Headshots und nicht unterstützten URL-Typen, Eigenausschluss und fachliche Bewertungsberechtigung bleiben bestehen. Sämtliche Handlerantworten sind privat und nicht cachebar.

Keine neue Verarbeitung, Messung, Einwilligung, Empfänger oder Sprachtexte: vorhandene Datenschutzeinstellungen werden durchgesetzt; bestehende lokalisierte Fehlermeldungen in 17 Katalogen werden wiederverwendet. Die rechtlichen Hinweise benötigen dafür keine Zweck- oder Dienstleisteränderung. Website und bestehende native Webanbindung verwenden denselben Serververtrag; keine native Installation oder echte Geräteabnahme.

## Abhängigkeiten

Gezielte npm-Overrides aktualisieren `cross-spawn` 7.0.6 → 7.1.1, `dompurify` 3.4.17 → 3.5.0, `ws` 8.22.0 → 8.23.0 sowie beide betroffenen `minimatch`-11-Kopien auf 11.0.11. `@vercel/cli-config` verwendet das bereits vorhandene Zod 4.6.7 statt seiner separaten Kopie 4.1.11. Direkte Produktpakete und Hauptversionen bleiben gleich. Eine frische Installation aus dem Lockfile besteht sowohl den Produktions- als auch den vollständigen npm-Audit mit null gemeldeten Lücken. Das ist kein Nachweis, dass sämtliche Paketmeldungen vorher auf der Linux-Website ausnutzbar waren.

Primärbelege: [DOMPurify](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j), [ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), [cross-spawn](https://github.com/advisories/GHSA-w3gc-668g-rf8f), [minimatch](https://github.com/advisories/GHSA-3924-r96c-gp9w).

## Lesende Produktionsprüfung

Keine für `anon` oder `authenticated` ausführbare öffentliche SECURITY-DEFINER-Funktion; keine öffentliche gewöhnliche Tabelle ohne RLS. Geprüfte Mitgliedertabellen einschließlich Profile, Einstellungen, Nachrichten, Anhänge, Fotointeraktionen und Verifizierungsanfragen haben keine direkten Lese-/Schreibfreigaben für diese Rollen; ebenso keine direkt lesbare öffentliche View. Historische `update_profile_modules`-Sorge durch tatsächliche gesperrte Ausführungsrechte widerlegt.

Nachrichten-, Work-Mail-, Shots-, Teamdatei- und geschützte Medien-Buckets sind privat. `listing-images` bleibt der bestehende öffentliche Altbestand. Zwei reine Zählprüfungen fanden aktuell null explizit private Profilbilder mit öffentlichen Storage-URLs und null nichtöffentliche/Ghost-Profile mit solchen Avatar-, Titelbild-, Galerie- oder Portfolioreferenzen. Keine Mitgliedsinhalte, Kontokennungen oder Originaldateien dafür ausgelesen oder verändert. Das ruft frühere öffentliche Kopien nicht zurück.

## Prüfungen und Grenzen

Drei gezielte Gegenfälle reproduzieren die beiden Fehler und die veralteten Eigentümer-Likedaten auf unverändertem Ausgangscode. Nach der Korrektur bestehen 51 Profil-/Foto-/Medien-/Datenschutz-/Restorefälle sowie 22 bestehende Designfälle; gezieltes ESLint besteht. Alte Loaderlücken des Profiltests und dessen veraltete Erwartung an bereits reduzierte Aktivitätsdaten wurden im Testadapter aktualisiert; ein Header-Mock wurde an echte Headers-Objekte angepasst. Diese Harnessfehler wurden von den Produktreproduktionen getrennt.

Kein vollständiger Repository-Testlauf, keine echte Zweikonten-Produktion und keine forensische Aussage über frühere Zugriffe. PostHog steht in dieser Sitzung als Werkzeug nicht zur Verfügung; keine erfolgreiche Vorher-/Nachheranalyse behauptet und keine neue Messung aktiviert. Der tägliche Websiteagent bleibt aus.

Der vollständige Next-/TypeScript-Bau in der isolierten Serverprüfkopie besteht mit Exit 0. Ohne produktive Geheimnisse verwendet die lokale statische Seitenerzeugung erwartete Fallbacks; daraus wird keine echte Inhalts-/Kontenprüfung abgeleitet. Der normale geschützte Produktionsaufruf aus sauberem, mit `origin/main` identischem `main` besteht mit Exit 0. Runtime `2ab822d2d719c1d94551c4b341173a75f3ae533c`, Deployment `dpl_GYLMhojydm3AyCiYoSKxzRTBhXi5`, Status READY. Gehosteter vollständiger Next-/TypeScript-Bau bestanden; gleiche Basic-Baumaschine. Der Build meldet zusätzlich den Hinweis „Recommendations unavailable“; keine pauschal fehlerfreie Empfehlungsauslieferung behauptet.

Am 8. Dezember 2026 um 14:01:30 Uhr MEZ bestehen 13 lesende Live-HTTP-Fälle: kanonische .co-Weiterleitung, Startseite/Crew/Anmeldung 200, Dashboard zur Anmeldung auf demselben Host, private Foto-/Kommentar-/Nachrichten-/Profil-/Ausweis-/Adminschnittstellen 401, fehlendes geschütztes Medium 404 und gesperrter Optimiererzugriff 400. Private Antworten besitzen no-store. Anbieter-Nachlese bindet beide .co-Adressen an das neue Deployment. Die Handlerregressionen sind synthetische Quelltests; abgemeldete Liveantworten werden nicht als echte Zweikontenabnahme ausgegeben.

Eine deploymentgebundene Laufzeitfehlerabfrage von 14:01:00 bis 14:02:25 Uhr MEZ liefert null Fehlerdatensätze, keine ausgesparten Intervalle und keine weitere Seite. Dieses kurze Fenster ist kein Nachweis für alle angemeldeten Abläufe. Der folgende Dokumentationscommit ändert ausschließlich diesen Bericht und die Websiteübersicht; veröffentlichte Runtime bleibt `2ab822d2`.

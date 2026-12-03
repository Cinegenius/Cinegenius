# Einrichtungsstatus gespeicherter persönlicher Profile · 2. Dezember 2026

Status: geprüfter Kandidat, Veröffentlichung am 3. Dezember 2026 ausdrücklich beauftragt („Ja, ebenfalls live stellen“). Markus beauftragte den Abgleich eines sichtbaren vollständigen Crewprofils und die Prüfung weiterer offener Konten. Die Statuskorrektur wird gezielt aus `8722ed10` auf den aktuellen Hauptstand übernommen; die dort ebenfalls enthaltene Verzeichnis-/Community-Stabilisierung gehört nicht zu dieser Veröffentlichung.

## Verhalten

Ein gespeichertes vollständiges persönliches Profil kann neuer sein als sein privater Einrichtungsentwurf. Der gemeinsame Leseabgleich erkennt nur ein eindeutig abgeschlossenes einzelnes Crew-/Talentziel anhand von Grundangaben, Profilarten und Berufszuordnung. Adminfilter, Dashboard-Einstieg, Fortsetzungsweg und Einrichtungshinweis berücksichtigen diesen Stand. Bilder, Cover und Beschreibung bleiben freiwillig.

Explizite Neueinrichtung (`welcome=1`), neue Anbieterwege, mehrere Ziele, widersprüchliche Rollen und unbekannte/uneindeutige Daten behalten ihre bisherige Fortsetzung. Es werden weder Entwürfe noch Metadaten gelöscht oder automatisch geändert. Sichtbarkeit, Moderation und Mitgliedsrechte werden nicht geändert. Kein weiteres Profil wird veröffentlicht.

## Bestandsprüfung

Ausschließlich lesend: alle 400 Clerk-Konten vollständig paginiert, Zahl vor/nach dem Lesen abgeglichen; 312 gespeicherte Personenprofile. Von 51 zuvor offenen Statusanzeigen betreffen vier bereits vollständige persönliche Profile. Die lokale Gegenrechnung ändert ausschließlich diese vier Einstufungen, die übrigen 396 bleiben gleich.

Acht weitere gespeicherte Entwürfe erfüllen die aktuelle Feldprüfung, haben aber noch kein tatsächlich gespeichertes persönliches Profil/eine Firma. Das belegt keinen technischen Fehler und berechtigt nicht zu automatischer Veröffentlichung. Ein altes Anbieterkonto mit öffentlicher Firma und fehlenden Einrichtungsmetadaten bleibt separat zu bewerten. Keine Kundenkonten geändert, Nachrichten versandt oder Inhalte freigegeben. Private Einzelbelege ausschließlich unter `/srv/cinegenius/handoffs/20261202-jacopo-setup-check/`.

## Prüfung und Grenzen

- 155 gezielte Fälle und 82 überlappende abschließende Regressionen bestanden; zwei unabhängig gefundene Grenzfälle wurden vor Abschluss korrigiert.
- 38 Browserkonfigurationen in Chromium/WebKit: 17 Sprachen, Deutsch zusätzlich bei 320/393/1280 px. Tatsächlicher Wizard/Statushinweis und Navigation mit synthetischen Konten und GET-Antworten; fachfremde Formularfelder einschließlich Ansprechpartnereditor sind Fixtures. Kein echter angemeldeter Kundenspeichervorgang.
- Keine blockierenden Befunde in der unabhängigen Abschlussprüfung.
- Ein erster vollständiger Next-/TypeScript-Bau ohne lokale Anbieterkonfiguration belegt nur Kompilierung, nicht konfigurierte Routen. Der gemeinsame konfigurierte Abschlussbau ist im Bericht zur Verzeichnisstabilität dokumentiert; abgebrochene Zwischenläufe gelten nicht als Abnahme.
- Native Quellen, Installation und die getrennten Work-/Shots-Aktivierungen gehören nicht zum Umfang.

## Gemeinsamer Releaseabgleich · 3. Dezember 2026

Die neun übernommenen Status-/Testdateien entsprechen bytegleich dem geprüften Kandidaten `8722ed10`. Auf aktueller Basis mit Firmenübersicht: 97 gemeinsame Fachfälle bestanden, gezieltes ESLint ohne Fehler oder neue Warnung (zwei bestehende Hook-Warnungen gegen `origin/main` abgeglichen). 22 gemeinsame Designfälle und 17 Sprachkataloge bestanden. Die vollständige gehostete Produktionsprüfung erfolgt über den geschützten Releaseweg; kein zusätzlicher lokaler Vollbau. Belege unter `/srv/cinegenius/handoffs/20261203-company-directory/setup-release-check/`.

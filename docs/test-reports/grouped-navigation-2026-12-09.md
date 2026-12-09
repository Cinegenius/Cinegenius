# Gruppierte Website-Navigation · 9. Dezember 2026

Status: **veröffentlicht als `70742da8`**, Deployment `dpl_CzAjUFBLsyJpBgw1KZRw17QZc57J`. Die folgenden Vorbereitungsangaben bleiben als Historie erhalten. Auftrag: Markus’ „ok lass es so machen“ zur freigegebenen Desktop-/Handy-Collage. Ausgangspunkt `594739242ef06a7335c2cf994200d35d75a2b5c6`; Branch `codex/grouped-navigation-20261209`. Die vorherigen unveröffentlichten Adminaufgaben und die vereinfachte Servicevergabe bleiben erhalten und sind kein Bestandteil dieses UI-Pakets.

## Bedienung

| Einstieg | Ziele |
| --- | --- |
| Crew | Crew-Verzeichnis, direkt |
| Für den Dreh | Locations, Marktplatz, Firmen |
| Jobs & Bildung | Jobs, Schulen & Akademien |
| Entdecken | News, Projekte, Organisationen, Apps & Tools |

Desktop: drei aufklappbare Gruppen neben Crew. Der tatsächlich verfügbare Platz und übersetzte Text entscheiden, ob alle Gruppen passen; sonst bleiben Crew und „Alle Bereiche“ erreichbar. Klick, Tastaturpfeile, Home/End, Escape, Fokus außerhalb, Browser-Zurück und Größenwechsel sind berücksichtigt. Ein gefundenes Problem beim Fokuswechsel vom Desktop zum Handy ist korrigiert.

Handy: gleiche drei Gruppen als Akkordeon, Suche nach Bereich einschließlich Beschreibungen und Gruppenname, ohne Beachtung von Großschreibung/Akzenten. Immer nur eine Gruppe offen; während der Suche passende Gruppen aufgeklappt. Die bestehende untere Leiste behält **Crew, Marktplatz, News, Locations, Firmen** in derselben Reihenfolge. Beim Öffnen des modalen Menüs wird dieselbe Leiste in dessen Fußbereich versetzt, damit sie bedienbar bleibt; kein zweites Exemplar. Such-/Konto-/Nachrichten-/Sprachaktionen bleiben erhalten, persönliche Verwaltung bleibt im Kontomenü. Alle öffentlichen Ziele einschließlich Hilfe, Support und Startseite bleiben erreichbar. Unverfügbare KI-Platzhalter werden nicht als auswählbare Bereiche gezeigt.

Native Navigation, Angebotslisten, Original-Hintergrundbild, Rechte, API-Verträge und Daten bleiben unverändert. Keine Migration, echte Anmeldung, Rechteänderung, Mail, Datenerfassung oder native Installation.

## Prüfung und Belege

Belegverzeichnis: `/srv/cinegenius/handoffs/20261209-grouped-navigation/`.

- `tests-final.log`: **353/353** Fälle bestanden. Reale Komponenten mit kontrollierten Adaptern: Navigation/17 Sprachen, native Einträge, Konto-/Sitzungswechsel, eigene Profilfotos, Abmelden mit Entwurfsschutz, Prefetch bei Anmeldung, Nachrichtenrahmen, Admin-/Registrierungseinstiege.
- `design-first.log`: **22** bestehende Designfälle bestanden; das Modell wurde an die ausdrücklich freigegebene Gruppierung angepasst. Keine Lockerung der fünf unteren Ziele oder des einzelnen Leistenbesitzers.
- `i18n.log` und Bau: **17 Kataloge**, 12.953 Schlüssel, keine neuen ungeprüften Quelltextliterale. `NavigationGroups` bleibt im aktuellen Sprachpaket enthalten; kein Laden aller Sprachen im Browser.
- `lint-final.log`: gezieltes ESLint ohne Befund.
- `build.log`, `build-result.json`: vollständiger lokaler Next-/TypeScript-Bau **Exit 0**, Abschluss 11:05:27 UTC. Lokale fehlende Supabase-Konfiguration erzeugt bei der statischen Datengewinnung dieselben Warnungen wie im vorherigen Adminbau; keine Live-Daten-/Produktionsabnahme daraus.
- `browser/final/results-chromium.json`: **34 tatsächliche Chromium-Konfigurationen**, 17 Sprachen jeweils Gast/Mitglied mit synthetischer Identität. Echter AppChrome, Navbar, HeaderNavigation, SiteNavigationMenu, BottomNav, Kontext, Logo, Sprachkontrolle und CSS. Jeweils 2560/1280/1024/393/320 × 900 CSS px, zusätzlich kurzer Bildschirm 393×480, Menü-/Linkbedienung, Suche/Leerzustand, Escape/Fokus, Resize, Browser-Zurück, nur eine bedienbare untere Leiste; Deutsch zusätzlich Hellmodus, 400×852 und Kontowechsel. Keine Seiten-/Konsolenfehler. API-/Auth-Antworten kontrolliert, öffentliche Seiteninhalte und Fußzeile in diesem Lauf isoliert.
- `browser/full-shell/results-chromium.json`: **zwei zusätzliche deutsche Konfigurationen** mit auch tatsächlich importierter Footer-Komponente und denselben Abläufen/Breiten; beide bestanden, keine Seiten-/Konsolenfehler. Newsletter oder andere Formulare wurden nicht abgesendet.
- `design/`: normalisierter vollständiger Mobilvergleich und Ausschnitt der Gruppen. Endbilder aus `browser/full-shell/`. Auswahl, Gruppierung, Farben, Schrift, Abstände und Ziele mit der freigegebenen Collage verglichen. Bestehende zusätzliche Kopfaktionen, globale Suche, Hilfe und Gastzugänge erklären die bewusst erhaltenen Zusatzzeilen gegenüber dem reduzierten Entwurf.

Frühere Läufe bleiben erhalten: `tests-first.log` mit alten Testadaptern/-annahmen, `tests-second.log` mit 353 bestandenen Fällen, `browser/run-first.log` mit reproduziertem Resize-Fokusfehler. Der zweite Browserlauf wurde durch gleichzeitigen Neubau und dadurch entfernte lokale Schriftdateien unterbrochen; kein Produktfehler daraus behauptet. Der vollständige abschließende Browserlauf verwendet separat kopierte fertige Schrift-/CSS-Artefakte und wurde anschließend vollständig wiederholt. Nach den letzten Produktänderungen wurden die 353 Fälle erneut vollständig geprüft.

## Grenzen / spätere Veröffentlichung

- WebKit startet wegen fehlender Bibliotheken auf diesem Server nicht (`webkit-environment.log`). Safari, VoiceOver und physische iPhone-/Android-Geräte sind nicht abgenommen.
- Echte angemeldete Website-/Adminbedienung und echte Formulare/Uploads sind nicht Bestandteil der kontrollierten Browserprüfung. Keine Produktionsdaten geändert.
- PostHog: Abfragevorbereitung im EU-Projekt 346367 versucht; Schemazugriff weiterhin durch fehlendes `action:read` blockiert. Keine Wirksamkeitsbehauptung, keine neue Messung, täglicher Websiteagent bleibt aus.
- Markus erteilte anschließend den Liveauftrag. Nur die 39 Navigationsdateien wurden auf `3bd03e98` übernommen; unveröffentlichte Admineltern und Migration bleiben ausgeschlossen.
- Gemeinsamer Web-/App-Vertrag: nur Website-Navigation geändert; native fünf Einträge bleiben unabhängig. Dieser Bericht ist die vorbereitete Übergabe, keine versendete Nachricht an einen anderen Chat.

## Gruppierte Website-Navigation · 9. Dezember 2026 · veröffentlicht

Nach Markus’ „stell live“ veröffentlicht: Runtime `70742da8` / Deployment `dpl_CzAjUFBLsyJpBgw1KZRw17QZc57J`, Abschluss 11:30 UTC. Crew direkt, drei gemeinsame Gruppen am Desktop und als Akkordeon mit Bereichssuche am Handy; die einzelne untere Leiste behält ihre fünf Ziele. Nur das geprüfte Navigationspaket auf aktuellen Hauptstand übernommen; unveröffentlichte Adminaufgaben/Servicevergabe und deren Migration bleiben ausgeschlossen.

353 Fachfälle, 22 Designfälle, 17 Kataloge (12.900 Schlüssel auf dem Releasezweig), ESLint und 34 tatsächliche Chromium-Konfigurationen/17 Sprachen bestanden. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/319,21 Sekunden; regulärer gehosteter Produktionsbau Exit 0/200,452 Sekunden. 3435 Baueingaben und 42 Umgebungsmetadaten unverändert. 24 Live-HTTP-Fälle und acht anonyme Chromium-Konfigurationen bei 320/393/1280/1920px auf beiden .co-Einstiegen ohne Seiten-/Konsolenfehler bestanden. Erster lokaler Bau wegen fehlender bereits gesperrter Abhängigkeit und erster Live-Harness mit zu frühem Breitenentscheid separat erhalten; nur lokale Abhängigkeit/Harness korrigiert. Kein zweiter Deploy. Echte Anmeldung, WebKit/Safari und physische Geräte bleiben separat; .de nur Provider-READY-Metadatum. PostHog ohne `action:read`, keine neue Erfassung, täglicher Agent aus. Keine Migration, Daten-/Rechteänderung, Kundenmail oder native Installation.

[Prüfbericht](grouped-navigation-2026-12-09.md). Beleg: `/srv/cinegenius/handoffs/20261209-grouped-navigation/production/receipt.safe.json`.

Frische Releasebelege: `production/tests.log`, `design.log`, `lint.log`, `browser-components/results-chromium.json`, `build-result.json`, `deploy-exit.safe.json`, `http.safe.json`, `live-browser.safe.json`. Produktionsbau meldete bei statischer Generierung nicht verfügbare Startseitenempfehlungen; daraus wird keine Inhaltsabnahme abgeleitet. Das erste Browserharness prüfte vor Ende der Hydrierung auf den Fallback; nach Warten auf die sichtbare Gruppierung alle acht Abläufe bestanden. Keine Produktnacharbeit deswegen.

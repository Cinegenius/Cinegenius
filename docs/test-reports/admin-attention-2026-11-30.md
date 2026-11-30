# Adminübersicht, Projektverlauf und unterer Rand · 30. November 2026

Betreiberauftrag: Im freigegebenen Projekt-/Serien-Livegang alle offenen Prüfungen auf der Admin-Startseite verlinken; der untere Adminbereich darf nicht abgeschnitten werden.

Die Übersicht zeigt 17 getrennte Warteschlangen mit Anzahl und direktem Ziel: eingereichte Projekte, Inserate und Firmenequipment (jeweils neue Prüfung und Bestandsprüfung), Verifizierungen, Meldungen, Firmenzuordnungen, Organisationen, Beiträge und sieben Quellen für offene Ortszuordnungen. Offene Fälle stehen zuerst. Nur tatsächliche Einreichungen zählen zur Projektprüfung; private oder abgeschlossene Entwürfe nicht. Fehler werden als nicht verfügbare Zähler dargestellt. Außerhalb der Übersicht bleibt die bisherige kleine Drei-Zähler-Abfrage erhalten.

Direkte Einstiege setzen den passenden Status/Bereich und Seite 1. Die vorhandene kontogebundene Verlaufsspeicherung, echte Zurück-Navigation und die Prüfung ungespeicherter Eingaben bleiben erhalten. Der allgemeine Projektentwurfsverlauf unterscheidet abgeschlossene Veröffentlichungen, Bearbeitungen bestehender Projekte, neue private Entwürfe und Einreichungsstatus. Eine abgeschlossene Veröffentlichung wird nicht als historische Adminfreigabe ausgegeben.

Der öffentliche Footer erscheint nicht mehr auf Adminrouten. Die feste Desktopnavigation besitzt einen eigenen flexiblen Scrollbereich; Kopf und Abschlusszeile werden nicht zusammengeschoben. Der letzte Menüpunkt bleibt erreichbar; die Inhalte behalten ihre mobile Reserve für die Hauptnavigation. Gewöhnliche öffentliche Seiten behalten ihren Footer.

## Prüfungen und Grenzen

Belege: `/srv/cinegenius/handoffs/20261130-admin-release/`.

- 54 gezielte API-, Navigations-, Projektfreigabe- und Serienprüfungen bestanden; darunter sieben tatsächliche lokale SQL-Fälle für Serien und weitere SQL-Freigabefälle. Adminberechtigung, Statusfilter, Fehler statt Nullzählung und sichere Projektdatenprojektion geprüft.
- Tatsächliche Adminseite, Warteschlangen, Navigation, Verlaufsspeicherung und AppChrome mit synthetischer Sitzung/Daten in Chromium und WebKit bei 1280×600, 1140×400, 393×650 und 320×480. Öffnen, Zurück, korrekter Bereich/Status, Seite 2/6, vollständig erreichbare untere Navigation und keine horizontale Überbreite geprüft. Alle 17 Kataloge zusätzlich bei 320px. Öffentliche Kopf-/Fußumgebung im Harness ersetzt, keine echte Kontositzung oder Geräteabnahme. Systemersatzschriften in der Vorschau.
- Übersetzungsprüfung: 17 Sprachen; gemeinsame Designprüfung bestanden. Gezielt geänderte Komponenten lintfrei, außer den bereits bestehenden zwei Effektfehlern/zwölf Hinweisen in der großen Adminseite; dort keine neuen Befunde. Vollständiger Next-/TypeScript-Build am endgültigen Stand und anschließender regulärer Produktionsbuild bestanden. Der lokale Build hat keine Produktionsschlüssel; einzelne bestehende statische Datenabfragen protokollieren entsprechend fehlende Umgebung. Der geschützte Vercel-Build prüft die tatsächliche Produktionsumgebung getrennt.

## Veröffentlichung

Veröffentlicht am 30. November 2026 nach Markus’ „stell live“: Runtime `8b9fda4c` / Deployment `dpl_EdbSDhoUW2rZfwzjza14aZ1Nb7tP`, READY und www/apex geprüft. Beide gezielten Projektmigrationen sind atomar angewandt; 107 Projekte, 157 Mitwirkungen, 156 Entwürfe, 24 private Personen und 1147 Medienbestände behielten ihre ursprünglichen Werte. 145 abgeschlossene Entwürfe wurden als abgeschlossen eingeordnet, 11 bleiben privat; keine Bestandsserie automatisch gruppiert. 13 Funktionsrechte und acht Tabellenrechte nachgeprüft. 22 anonyme Livefälle bestanden. Echter angemeldeter Adminentscheid und native Geräteabnahme bleiben separat; keine produktiven Freigaben oder Nachrichten zu Testzwecken. Belege: `/srv/cinegenius/handoffs/20261130-admin-release/`.

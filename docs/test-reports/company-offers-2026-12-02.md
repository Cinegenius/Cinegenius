# Firmeninserate: Teamrechte und ein gemeinsamer Erstellungsweg

Stand: 2. Dezember 2026. **Veröffentlicht** zusammen mit den [medizinischen Katalogergänzungen](medical-offers-2026-12-02.md): Runtime `d4b957f1`, Deployment `dpl_Bs5k2PcfGoRu6JCshQ3fiDzVdTg7`, READY und beide .co-Adressen geprüft. Die nachfolgenden lokalen Nachweise beschreiben den Firmen-Vorgänger `4398d8db` auf Basis `a3f87913901c6420971fd2edcb55533a89307450`; der verlinkte Gesamtbericht enthält die abschließenden Releasebelege. Keine Kundennachricht wurde versandt.

## Betreiberauftrag und Verhalten

Buff meldete, dass eine Firmenadministratorin keine Inserate vom eigenen Zugang aus für die Firma erstellen konnte. Markus beauftragte die Korrektur und eine übersichtliche Gliederung der Firmenangebote. Anschließend verlangt er ausdrücklich, den separaten Punkt „Firmenequipment“ zu entfernen: neue Angebote sollen einen gemeinsamen Inseratsweg nutzen.

- Firmeninhaber sowie akzeptierte Administratoren und Bearbeiter können beim Erstellen die berechtigte Firma als Anbieter wählen. Der technische Ersteller und der bestätigte persönliche Ansprechpartner bleiben das handelnde Konto; die Firma wird nicht übernommen. Leser, offene Einladungen, widerrufene Mitglieder und fremde Konten erhalten keine Schreibrechte. Eine gespeicherte Mitgliedsrolle `owner` ersetzt nicht den tatsächlichen Firmeninhaber.
- `/api/companies/offer-options` liefert ausschließlich berechtigte IDs/Namen, kontogebunden und ohne Cache. Die bisherige Eigentümerabfrage bleibt unverändert. Fehler bleiben Fehler mit Wiederholen; ein ausgewählter, nicht mehr verfügbarer Anbieter wird nicht heimlich durch „privat“ ersetzt. Veraltete Antworten nach Kontowechsel werden verworfen.
- Erstellung und Löschung prüfen aktuelle Firmenrechte. Die technische Ersteller-ID allein erlaubt nach einem Austritt keine Löschung eines Firmenangebots mehr. Wiederholte Entwurfserstellung darf weder Anbieter noch Angebotstyp verschieben.
- Der Firmenbereich bietet „Inserat erstellen“ und den bestehenden Verwaltungsweg an. Der Firmenlink belegt den Anbieter vor; gespeicherte private Entwürfe haben einschließlich einer bewussten persönlichen Anbieterwahl Vorrang. Die Serverrechte werden unabhängig von URL und Auswahl geprüft.
- Kein eigener Equipment-Menüpunkt, keine neue Equipment-Erstellung und kein Equipment-Pflichtpunkt in der Profilvollständigkeit. Vorhandene Datensätze bleiben unverändert und bei tatsächlichem Bestand eingeklappt als „Frühere Einträge im Firmenprofil“ bearbeitbar. Ohne Bestand erscheint dieser Bereich nicht. Die bisherigen API-Endpunkte bleiben zur Kompatibilität erhalten; dies ist keine vollständige API-Abschaltung des alten Erstellungswegs.
- Alte `company_equipment`-Einträge bleiben nach Freigabe ausschließlich Firmenprofilinhalte. Es gibt keine automatische Migration, Veröffentlichung oder Verdoppelung im Marktplatz.
- Öffentliche Firmeninserate werden direkt unter der Beschreibung nach Locations, Marktplatz, Fahrzeugen, Dienstleistungen, Tieren, Crew, Jobs und weiteren Angeboten gegliedert. Nur vorhandene Gruppen erscheinen. Je Gruppe vier kompakte Vorschauen, danach ausdrücklich aufklappbar; keine Nachladeabfrage für den Filter. Unveränderte Quellen-, Sichtbarkeits- und Bildrechte.

## Veröffentlichungsvoraussetzung

Die neue Migration `20261202151719_company_offer_editor_publication.sql` ersetzt ausschließlich die bestehende Funktion `marketplace_publish_transition`. Sie lässt akzeptierte `admin`, `editor` und die gespeicherte ältere Rolle `manager` zu, den wirklichen Eigentümer weiterhin über `companies.owner_user_id`. Eine alleinige Mitgliedsrolle `owner` gewährt keine Eigentümerschaft.

Alle übrigen Funktionsbedingungen bleiben gleich: Security-Definer mit festem Suchpfad, nur Service-Ausführung, aktuelle Angebotsfassung, Zeilensperre, bestehende Profilbedingung, Beschränkung auf prop/vehicle, Moderationssperren und ausdrücklicher Veröffentlichungsaufruf. Ein SQL-Quellvergleich gegen `20261029010000_optional_listing_images.sql` bestätigt nur die geänderte Rollenliste. Wiederholte lokale Anwendung wurde geprüft. **Gezielt produktiv angewandt und unabhängig nachgelesen.** Sechs Bestandsbereiche einschließlich Daten und Tabellenrechten blieben in der Transaktion unverändert; Funktionsowner, Suchpfad und Service-only-Rechte sind erhalten. Kein pauschales Migrationsregister wurde aufgefüllt. Der vollständige Beleg steht im medizinischen Gesamtbericht.

Locations und Tierportfolios behalten ihre Adminprüfung. An der tatsächlichen medizinischen Qualifikation oder einer Verifizierung ändert sich nichts. Der gemeinsame Kontaktname bleibt bestätigt und servergebunden. Keine neuen E-Mails, KI-Aufrufe, bezahlten Tests oder nativen Builds.

## Nachweise

Belegordner: `/srv/cinegenius/handoffs/20261202-company-offer-access`.

- 51 gezielte Modell-, API- und lokale PostgreSQL-Fälle bestanden (`tests-final.log`), davon 13 neue Zugriffs-/Erstellungsfälle. Die 13 API-Fälle nach dem abschließenden Typkorrekturstand erneut bestanden. Die SQL-Suite prüft echte Funktion, Rollen, Rechte, Adminrestriktionen und Wiederholbarkeit. Kein produktiver Kundendatensatz wurde zu Testzwecken geändert.
- 38 React-Browserkonfigurationen: 17 Sprachen in Chromium/WebKit bei 320px, Deutsch zusätzlich 393/1280px. Tatsächliche neue Komponenten, Firmenauswahl-Hook und erzeugtes CSS; künstliche Konten/Antworten. Gemeinsamer Einstieg, Leser ohne Erstellungsaktion, Auswahlerhalt, Fehler/Wiederholen, spätes Antwortpaket nach Kontowechsel, Filter, Ein-/Ausklappen, leere Gruppen und Reflow bestanden. Keine unerwarteten Anfragen oder Browserfehler. DM Sans/Playfair wurden aus den erzeugten lokalen Schriftressourcen geladen; eine ältere schriftlose Harness-Vorschau wurde ersetzt.
- Vier zusätzliche Browserfälle in Chromium/WebKit bei 393/1280px verwenden die tatsächliche extrahierte Altbestands-Komponente und ihre Helfer. Kein Bestand = kein Bereich; bestehender Eintrag eingeklappt, Bearbeitung bleibt möglich, nur PATCH am bestehenden Datensatz, keine Neuanlage, Fehler/Wiederholen bestanden. Ausschließlich simulierte Daten.
- 17 Sprachkataloge, 12082 Schlüssel, null neue ungeprüfte Quelltexte. 22 gemeinsame Designfälle bestanden.
- Neue/gezielt geänderte gemeinsame Module/API-Dateien bestehen ESLint. In den drei integrierten Bestandsseiten 14 bestehende Befunde gegenüber 15 auf HEAD, keine zusätzlichen Regeln/Befunde (verschobene Quellzeilen normalisiert).
- Vollständiger lokaler Next-/TypeScript-Produktionsbau bestanden, 140,2 Sekunden, 1603 vor/nach dem Bau identische Eingaben (`build-result.safe.json`). Ein überholter Zwischenbau wurde nach Markus’ Entfernungskorrektur gestoppt; dieser Zwischenstand ist kein Freigabebeleg.

Grenzen: keine echte Anmeldung/Speicherung als Lena, keine produktive Angebotsfreigabe zu Testzwecken, keine physische Safari-/iPhone-/Android-Abnahme. Die Browserprüfungen ersetzen keinen nativen Gerätetest. APP Entwicklung erhält den geprüften Vertrag und den tatsächlichen Veröffentlichungsstatus.

## Anschließender medizinischer Katalogcheck

Markus bestätigt die Prüfung aller drei Bereiche: medizinische Drehorte, Fahrzeuge sowie Ausstattung/Requisiten. Der separate [Katalogbefund](medical-offer-catalog-audit-2026-12-02.md) ist eine Bestandsprüfung mit konkreter Ergänzungsliste. Die Ergänzungen sind inzwischen im [gemeinsamen veröffentlichten Paket](medical-offers-2026-12-02.md) implementiert; der Katalogbefund bleibt die historische Bestandsprüfung.

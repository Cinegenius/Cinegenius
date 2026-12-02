# Medizinische Angebote und gemeinsame Firmeninserate

Stand: 2. Dezember 2026. Markus hat „stell live“ und anschließend „ergänze die ganzen sachen“ beauftragt. Der ergänzte Kandidat baut auf `4398d8db` auf. Die gezielte Firmenmigration wurde inzwischen angewandt und unabhängig nachgelesen; die Webveröffentlichung steht noch aus. Der erste ergänzte Kandidat `f5281829` wird wegen der vor Veröffentlichung erkannten Altwert-Filterregression durch den korrigierten Nachfolger ersetzt.

## Verhalten

- Acht neue Locationtypen: Krankenhaus/Klinik, Arzt-/Facharztpraxis, Zahnarztpraxis, Therapie/Reha, Pflegeeinrichtung, medizinisches Labor, Pathologie/Gerichtsmedizin und Rettungswache. Die bestehende Kategorie `Medizin` bleibt gültig und findet in den gemeinsamen Filtern auch diese konkreten Typen.
- Elf medizinische Raumarten einschließlich OP, Notaufnahme/Schockraum, Intensivstation, Patientenzimmer/Station, Behandlung/Untersuchung, Anmeldung/Wartebereich, Labor, Bildgebung, Geburtshilfe, Pathologie und Therapie. Die vorherigen allgemeinen Raumwerte bleiben auswählbar; eigene gespeicherte Werte werden nicht ersetzt.
- Sieben Fahrzeugkategorien: RTW, KTW, NEF, NAW, ITW, historisches Rettungsfahrzeug und weitere medizinische Fahrzeuge. Auch das Fahrzeugtypenfeld enthält passende Möglichkeiten; Kategorien und Fahrzeugtypen sind keine Bestätigung medizinischer Einsatzfähigkeit oder Personalqualifikation.
- Sieben Requisitengruppen: Krankenhaus-/Praxismöbel, Betten/Liegen, Tragen/Rollstühle/Gehhilfen, OP/Intensiv, Monitore/Diagnostik, Labor/Zahnarzt, Instrumente/Verbrauchsrequisiten. Suchbegriffe für Defibrillator, Krankenbett und Rollstuhl führen zur passenden Auswahl. Medizinische Kleidung bleibt beim Kostüm, Reanimationspuppen bei Stunt-Requisiten.
- Zwei zusätzliche Firmenrichtungen: medizinischer Requisiten-/Ausstattungsverleih und medizinischer Motivservice. Vorhandene Set-Medic-/Arzt-/Sanitätsdienste bleiben getrennt bestehen.
- Freiwillige Locationangabe „laufender Betrieb / Leerstand / gebautes Filmset“ im bestehenden Detailmodell; keine neue Pflicht. Zusammenführen, ausdrückliches Leeren, öffentliche Anzeige und Moderationsanzeige nutzen den bestehenden gemeinsamen Vertrag.
- Alle 17 Sprachkataloge, gemeinsame Erstellung, Bearbeitung, Kategorien- und Anbietersuche sowie Filter enthalten die Ergänzungen. Alte `Medizin`, `medical-props` und `ambulance` behalten ihre ursprüngliche Identität. Keine Massenklassifikation und keine automatische Veröffentlichung bestehender Angebote.
- Firmenauswahl und die betroffenen regulären Auswahlfelder erhalten eine explizite themeabhängige Fläche, damit WebKit nicht hellen Text auf einer weißen nativen Fläche zeigt. Cinema, Pure und Systemkontrast bleiben berücksichtigt.

## Firmenpaket und Datenbank

Der vollständige [Firmeninseratsvertrag](company-offers-2026-12-02.md) gehört zum selben beauftragten Livegang. Neue Angebote verwenden den gemeinsamen Inseratsweg; alte Firmenequipment-Datensätze bleiben erhalten. Die einzige erforderliche Migration `20261202151719_company_offer_editor_publication.sql` korrigiert die akzeptierten Bearbeiterrollen der bestehenden Veröffentlichungsfunktion. Die medizinischen Kataloge benötigen keine Migration.

Vorprüfung: produktiver Funktionskörper stimmt exakt mit der bisherigen Funktion überein; der Kandidat ändert ausschließlich `owner/admin/editor` zu `admin/editor/manager` bei Firmenmitgliedschaften. Der wirkliche Eigentümer bleibt über `companies.owner_user_id` berechtigt. Service-only-Ausführung, fester Suchpfad, Moderation, persönliche Profilbedingung und aktuelle Revision bleiben erhalten. Ein transaktionaler Probelauf mit ROLLBACK hat Funktion und Rechte geprüft sowie Firmen, Mitgliedschaften, frühere Equipmenteinträge, Inserate, Profile und Moderationsereignisse unverändert abgeglichen.

Die anschließende atomare Anwendung ist bestätigt: 82 Firmen, 85 Mitgliedschaften, vier frühere Equipmenteinträge, 111 Inserate, 309 Profile und 428 Moderationsereignisse blieben innerhalb der Transaktion einschließlich Tabellen-/Spaltenrechten und RLS/Policies unverändert. Unabhängige Nachlese bestätigt den exakten neuen Funktionskörper, Eigentümer, festen Suchpfad und identische Service-only-Ausführung. Belege: `production/apply-receipt.json` und `production/db-postcheck.safe.json`; diese Migration wird für den Filter-Nachfolger nicht erneut ausgeführt.

Die unabhängige APP-Nachprüfung fand vor dem Livegang eine Regression bei frei benannten alten Locationtypen: deduplizierte Filteroptionen müssen weiterhin alle NFKC-/Groß-/Kleinschreibvarianten finden. Der ursprüngliche normalisierte Vergleich bleibt deshalb erhalten; die medizinischen Untertypen kommen additiv hinzu. Ein tatsächlicher Filtertest prüft freie Altwerte, Vollbreite, die Medizin-Gruppe und spezifische Kategorien. Die frühere exakte Fassung bleibt mit Repro als unveröffentlichter Zwischenstand dokumentiert.

## Prüfgrenzen

Die Katalog- und Formtests verwenden tatsächliche Produktionsmodelle, Übersetzungen und Komponenten, aber synthetische Eingaben. Browserprüfungen umfassen Chromium und WebKit mit kleinen Bildschirmen und keine Kundenanmeldung. Die Firmen-Kontrastprobe verwendet die aktuelle AppChrome-Komponente mit einer bereits gesicherten nativen Hostgestaltung; dies ist keine physische iPhone-Abnahme.

APP Entwicklung hat `4398d8db` separat gegen 1603 Baueingaben und 13 API-Fälle geprüft. Ihr bekannter bestehender Native21-Randfall bleibt offen: generisches Work-Zurück kennt `/inserat`, `/company-dashboard` und `/dashboard?tab=listings` nicht als Rückkehrziele und kann zu Smart führen. Das neue Websitepaket installiert keinen nativen Build und behauptet keine vollständige App-Zurück-Abnahme.

Keine neuen Kundenmails, Einladungen, bezahlten Provideraufrufe, geänderten Umgebungswerte oder automatischen Publikationen von Bestandsangeboten.

Belege: `/srv/cinegenius/handoffs/20261202-medical-offers/` und vorheriger Firmenkandidat unter `/srv/cinegenius/handoffs/20261202-company-offer-access/`. Praxisabgleich und Quellen im [ursprünglichen Katalogaudit](medical-offer-catalog-audit-2026-12-02.md).

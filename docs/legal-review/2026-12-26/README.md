# CineGenius · Datenschutzprüfung vom 26. Dezember 2026

Dieser Stand ist ein unveröffentlichter Entwurf für die Website. Er baut auf der E-Mail-Registrierungsstatistik in 5b37ffe5 auf. Interne Fallzahlen, personenbezogene Belege und Vereinbarungen gehören in die geschützte Betriebsdokumentation.

## Was sich für Besucher ändert

- Die gemeinsame Kartenkomponente zeigt den Anbieterhinweis und lädt die externe Karte erst auf Anforderung. Die Entscheidung wird nur für die aktuell eingebundene Karte gehalten. Beim Öffnen einer neuen Karte kann eine weitere Bestätigung erforderlich sein.
- Die Auswahl zur Analyse gilt getrennt für öffentliche Seiten und News, für Registrierung und Profileinrichtung einschließlich der Tagessummen sowie für das App-Verzeichnis. Frühere Ablehnungen bleiben erhalten. Eine frühere Gesamtzustimmung aktiviert die drei Zwecke nicht. Die Auswahl wird lokal mit Zeitstempel abgelegt. Vor der Freigabe die Fassung der Texte, die Auswahlmöglichkeiten und den technischen Ablauf als Nachweis archivieren.
- Neue persönliche Profile ohne vorhandene Einstellungen starten im Einrichtungsassistenten mit ausgeblendetem Profilort, ausgeblendeter Karte und ausgeschalteter Startseitenanzeige. Eine Startseitenkarte kann auch ohne Ortsfreigabe gewählt werden. Bestehende Einstellungen, Angebote und Firmen bleiben getrennt. Andere Erstellungswege und bestehende Standardwerte sind noch eigens zu prüfen.
- Der Profilendpunkt setzt den im geprüften Quellstand ungenutzten 30-Tage-Merker nicht mehr. Bereits gesetzte Cookies können bis zum Ablauf bestehen.
- Die deutschen Datenschutz- und KI-Hinweise wurden erweitert. Das öffentliche Meldeformular führt direkt zum Abschnitt über den Versand. Die übrigen Sprachfassungen der Rechtstexte sind nicht als geprüfte Übersetzungen freigegeben. Die AGB gelten in ihrer bisherigen Fassung weiter.

## Schnittstelle und App-Abgleich

GET auf /api/user-settings liefert zusätzlich hasSavedSettings, um Standardwerte von gespeicherten Vorgaben zu unterscheiden. PATCH akzeptiert für die erstmalige Auswahl initialPrivacy mit accountId, location_visibility, map_visibility und show_in_home_crew. Ein gleichzeitiger abweichender Eintrag bleibt erhalten und führt zu 409. Ein identischer Wiederholungsversuch kann nach erneutem Lesen bestätigt werden. Die normale Bearbeitung bleibt verfügbar. Der neue Assistent benötigt die aktualisierte Schnittstelle.

Die Web-Auswahl ist keine automatische Einwilligung für native Statistik. Für native Oberflächen sind Datenflüsse, Rechtsgrundlagen, Widerruf und Freigabe der Karte gesondert zu prüfen. Die bereits auf dem Ausgangsstand dokumentierte Migration für die Tagessummen bleibt unabhängig erforderlich. Dieser Datenschutzentwurf benötigt keine weitere Migration.

## Prüfungen vor der Veröffentlichung

1. Verantwortlichen oder gemeinsam Verantwortliche rechtlich zuordnen. Bei Art. 26 das Wesentliche der tatsächlich abgeschlossenen Vereinbarung zugänglich machen. Eine bloße Nennung zweier Ansprechpartner deckt die Aufgabenverteilung nicht ab.
2. Je aktivem Dienst Rolle, Daten, Empfänger, Zugriffsländer, Verträge, Garantien und konkrete Aufbewahrung prüfen. Wiederherstellungsfenster von Löschfristen unterscheiden. Keine automatische Erledigung aus unbestätigten Anbieterfristen ableiten.
3. Auf öffentlichen Seiten das Setzen von Sitzungs- und Schutzdaten auf unbedingte Erforderlichkeit prüfen. Für die optionalen Zwecke mit frischem Browser, Ablehnung, Einzelwahl, Widerruf, zweitem Tab und blockiertem Speicher testen. Die Registrierung muss auch bei blockierter Statistik abschließbar sein.
4. In einer integrierten Vorschau mit synthetischen Konten den ausgeblendeten Ort in Profil, Verzeichnissen, Umkreissuche, Karte und Startseite überprüfen. Bestehende Mitglieder- und Freundesfreigabe, Kontowechsel und unterbrochenen Erstversuch berücksichtigen. Kein Mitgliedskonto zur Verifikation löschen.
5. Rechtsgrundlage der Einrichtungs-Erinnerungen klären. Unbestätigte Newsletter-Adressen, Sperren, Einwilligungsbelege, Medienaltbestände und Löschbelege jeweils mit eigenem Löschziel, Anlass und Prüfroutine führen. Marketingklausel in § 4 AGB mit dem Uploadhinweis und der Versionsverwaltung abstimmen.
6. Nach integrierter Abnahme den Stand der Website, der Anbieter und der Texte erneut vergleichen. Nur nach gesonderter Freigabe über den geschützten Prozess veröffentlichen.

Rechtsgrundlagen sind die [DSGVO](https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu/pdf), [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) und [§ 7 UWG](https://www.gesetze-im-internet.de/uwg_2004/__7.html). Die Prüffragen stützen sich außerdem auf die Anbieterunterlagen von [Supabase](https://supabase.com/docs/guides/platform/backups), [Clerk](https://clerk.com/legal/dpa), [Vercel](https://vercel.com/docs/logs/runtime), [Resend](https://resend.com/security/gdpr), [PostHog](https://posthog.com/docs/data/events-retention), [OpenAI](https://developers.openai.com/api/docs/guides/your-data) und [OpenFreeMap](https://openfreemap.org/privacy/).

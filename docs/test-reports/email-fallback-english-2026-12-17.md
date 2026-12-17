# Englisch bei unbekannter E-Mail-Sprache · 17. Dezember 2026

Status: nach ausdrücklichem Liveauftrag veröffentlicht und öffentlich geprüft. Auftrag: „ohne sprache dann englisch“. Ausgangspunkt `1375af50`; separater Zweig `codex/email-fallback-english-20261217`.

## Verhalten

`DEFAULT_EMAIL_LOCALE` ist Englisch. Die allgemeine Website-Standardsprache bleibt unabhängig davon Deutsch. Der zentrale Empfänger-Lookup verwendet Englisch bei fehlendem Konto, fehlender/ungültiger Sprachpräferenz oder nicht verfügbarer Sprachabfrage. Gültige explizite Hinweise, Kontosprachen und alte Sprachmetadaten behalten ihre Rangfolge. Dadurch folgen die eigenen Code-/Passwort- und Willkommensvorlagen sowie Nachrichten-, Kontakt-, Bewerbungs- und Buchungsmails der neuen Ersatzregel.

Auch neue Inseratserinnerungen und die Vorbereitung der Kontolöschbenachrichtigung verwenden diese Ersatzsprache. Bereits gebundene oder gespeicherte Nachrichten werden nicht umgeschrieben; Wiederholungsidentität und genaue gespeicherte Sprache bleiben erhalten. Die Buchungsanfrage normalisiert verfügbare Empfängerpräferenzen einzeln und berücksichtigt die bestehende cinegeniusLocale-Metadatenform. Keine zusätzliche Identitätsabfrage oder Änderung von Empfängern, Versandberechtigungen, Datenbankregeln oder Löschablauf.

Direkt von Clerk verschickte Nachrichten und unverändert durchgereichte Anbieter-Originalvorlagen bleiben in deren Verantwortung. Diese Änderung stellt keine neue Provider-Vorlage ein und erzeugt keine zusätzliche Übersetzungs-Mail. Die zuvor veröffentlichte Vermeidung doppelter Code-Mails bleibt erhalten. Bereits ausdrücklich englische Support-/Profilabschlussmails bleiben englisch; redaktionelle Newsletter und interne Betreiberhinweise sind kein Empfänger-Fallback.

## Prüfung und Grenzen

319 Mail-/Empfänger-/Workerfälle: erster Lauf 304 bestanden, 15 durch fehlende Einbindung des vorhandenen E-Mail-Layouts in einer alten Testfixture blockiert. Nach ausschließlich ergänzter Testeinbindung alle 16 Workerfälle bestanden (ein überlappender Fall). Sieben gezielte Buchungsfälle bestanden; auch dort fehlte zunächst dieselbe Layout-Testeinbindung in einem Fall, anschließend korrigiert. Damit 326 unterschiedliche Fälle abgedeckt, keine Addition wiederholter Fälle. Fehlversuche bleiben erhalten.

Die vorhandenen Prüfungen umfassen alle 17 gespeicherten Sprachen, unbekannte Sprache/fehlendes Konto, Sprachabfragefehler, feste OTP-Werte, Signatur- und Duplikatschutz, neue Löschbenachrichtigungen und unveränderte vorbereitete Inseratserinnerungen. Gezieltes ESLint und Diff-Prüfung bestanden. Keine echte Kontoanlage, Löschung, Buchung, Mail, Anmeldecode oder Provideränderung. Keine neue visuelle Oberfläche und keine Geräteabnahme. Täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261217-email-fallback-english/`.

Vollständiger finaler Next-/TypeScript-Bau Exit 0/195,757 Sekunden. Erster Bau vor Abschluss mit Tool-Exit143 unterbrochen, Ursache nicht belegt und Originalprotokoll erhalten. Der zweite Bau lief unverändert in einer dauerhaften Sitzung erfolgreich durch. Fehlende lokale Produktionsdatenzugänge erzeugten bestehende Supabase-/Empfehlungsfallbacks; daraus keine Live-Datenprüfung ableiten. Produkt- und Testquellen anhand ihrer Prüfsummen nach Bau unverändert bestätigt. Bis zur separaten Livefreigabe blieb Runtime `254b2564` unverändert.

## Veröffentlichung

Nach Markus’ ausdrücklichem „stell ive“ als Runtime `285b2201` / Deployment `dpl_69RtYNjmCWGzQbUMLRiDAi8xoYnm` am 17. Dezember um 19:52:21 UTC veröffentlicht. Regulärer vollständiger gehosteter Next-/TypeScript-Bau Exit 0/164,818 Sekunden; 4144 Eingaben und 44 Umgebungsmetadaten unverändert. Zwölf Live-HTTP-Fälle, vier anonyme Auth-Browserkonfigurationen bei 393/1280 Pixeln auf beiden .co-Einstiegen und zwei abgewiesene unsignierte Webhook-Proben bestanden. Kurzes Runtimefenster bis 19:52:40 UTC ohne Fehler; kein Dauerbeweis. Keine echte E-Mail oder Code-Anforderung, keine Migration, Anbieterkonfigurationsänderung oder native Installation. Direkt vom Anbieter versandte Originalvorlagen bleiben separat; tatsächlicher Postfacheingang nicht neu geprüft. Homepage-Empfehlungsfallback im Bau separat protokolliert, keine Homepageänderung. Produktionsbeleg: `/srv/cinegenius/handoffs/20261217-email-fallback-english/production/receipt.safe.json`.

Die Liveprüfung hat keine Formulardaten eingegeben und keine signierten Ereignisse versandt. Alle Auth-Browserfälle: SDK vollständig geladen, keine Seiten-/Konsolen-/Requestfehler. .de nur als Provider-Metadatum geprüft. Vorbereitung und frühere Fehlerprotokolle bleiben unverändert erhalten.

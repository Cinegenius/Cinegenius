# Abgeschlossene Bestandsproduktionen · 19. Dezember 2026

Markus bestätigt, dass die bisher eingetragenen Produktionen bereits abgeschlossen sind. Die aktuelle Phasenanzeige hatte 102 von 122 öffentlichen Produktionen mangels gespeicherter Angabe als unbekannt angezeigt; 20 waren ausdrücklich veröffentlicht.

Am 19. Dezember 2026 um 16:55:31 UTC wurden ausschließlich die 102 fehlenden Angaben auf `fertiggestellt` ergänzt. Die 20 bereits als `veroeffentlicht` eingeordneten Projekte sind vollständig unverändert. Dies ist eine ausdrückliche Betreiberkorrektur des geprüften Bestands, keine Ableitung aus Produktionsjahren oder Freigabestatus und kein neuer Standardwert für künftige Einträge.

Die bestehende konfigurierte Markus-Adminidentität wurde frisch über Profil und Clerk geprüft. Jeder Änderung liegt ein eigener Auditdatensatz zugrunde. Der eng begrenzte Operatorweg folgt dem vorhandenen Muster der revisionsgebundenen Projekt-Metadatenkorrektur: aktuelle Vollzeile abgleichen, Audit beginnen, ausschließlich `metadata.project_details.status` und `updated_at` mit exakter Ausgangsrevision ändern, Vollzeile nachlesen und Audit abschließen. Kein Browserlogin behauptet. Der allgemeine Publikationsweg wurde hier bewusst nicht verwendet, weil dessen Normalisierung zusätzlich Mediennachweise, Verifizierungsfelder und Entwurfsmetadaten verändern könnte.

Alle 122 Projektzeilen abschließend verglichen: nur die genannten zwei Werte der 102 Zielprojekte geändert; Titel, Produktionsdaten, Creator, Medien, Rechte und übrige Metadaten erhalten. 178 Credits und 178 bestehende Entwürfe vollzeilengleich. 102 erfolgreiche Audits unabhängig nachgelesen. Kein neues Projekt veröffentlicht, keine Quelle, Schemaänderung oder Websiteveröffentlichung nötig.

Vier öffentliche HTTP-Prüfungen auf beiden `.co`-Einstiegen zeigen bei zwei zuvor unbekannten Projekten die sichtbare Angabe „Fertiggestellt“ und keinen unbekannten Status. Die erste Prüfroutine hatte zusätzlich den serialisierten Sprachkatalog im HTML durchsucht und deshalb beide Beschriftungen gefunden. Die korrigierte Prüfung wertet nur gerenderten HTML-Text außerhalb von Script/Style aus. Keine echte Konto-/Gerätebedienung daraus ableiten.

Vorher-/Nachherbestände, Operationsjournal, Quellskripte und Belege liegen geschützt unter `/srv/cinegenius/handoffs/20261219-project-completion/`; Abschluss `receipt.safe.json`. Keine Kundenmail oder Änderung an privaten Work-Projekten.

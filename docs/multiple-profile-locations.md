# Mehrere Standorte für Crew und Firmen

Stand: 9. Dezember 2026. Auf dem aktuellen Hauptstand `e19ac0e2` vorbereitet; noch nicht veröffentlicht. Zusätzlich wurde der spätere Stückzahlwunsch im Marktplatz ergänzt; [eigener Vertrag](marketplace-quantity.md). Frühere unveröffentlichte Adminpakete bleiben auf ihrem eigenen Zweig.

## Bedienung

Ein Profil hat genau einen Hauptort. In der Profileinrichtung, im Crew-Editor und in beiden Ansichten der Firmenbearbeitung lassen sich bis zu 20 zusätzliche Orte ergänzen. Crew unterscheidet weitere feste Standorte und Arbeits-/Einsatzorte; Firmen unterscheiden Filialen/Niederlassungen und Arbeits-/Einsatzorte. Firmen können Hauptstandort und Filialen benennen. Eine Filiale oder feste Basis kann mit dem bisherigen Hauptort getauscht werden, ohne den bisherigen Ort oder seine Kartenpräferenz zu verlieren.

Der Hauptort behält bei bestehenden Profilen seine bisherige Kartenfreigabe. Neue zusätzliche Orte beginnen ohne Kartenpunkt. Jeder feste Standort erhält eine eigene Kartenwahl; reine Einsatzorte erhalten keinen Kartenpunkt. Persönliche Standortangaben bleiben auf Stadt/Ort beschränkt. Auch Firmenfilialen werden in dieser Erweiterung nur auf Stadtebene erfasst und angezeigt. Bestehende separate Firmenkontakt-/Anschriftfelder bleiben unverändert.

Öffentliche Profile listen die freigegebenen Standorte. Die Crew- und Firmenverzeichnisse finden zusätzliche Länder/Städte und Einsatzorte; kombinierte Filter müssen auf denselben Standort passen. Ein Länderfilter zeigt die passenden Kartenpunkte. Mehrere Filialen verlinken auf dasselbe Firmenprofil; Ergebnislisten und Kartenzähler zählen die Firma einmal. Der bestehende Firmen-Kategorienfilter und die einmalige Kategorieübersicht bleiben erhalten.

## Daten und Rechte

- Crew: optionales `crew.location_settings` im vorhandenen Profilobjekt. Keine neue Profiltabellenspalte und keine Änderung des atomaren Profilbild-Speichervertrags.
- Firmen: optionale Spalte `companies.location_settings`; Migration `20261209142427_multiple_company_locations.sql` ergänzt diese mit einer JSON-Formprüfung. Bestehende Zeilen bleiben unverändert/NULL.
- Version 1: `primary: {label, mapVisible}`, `additional: [{id, label, kind, location, selectedCityId, mapVisible}]`. Zusätzliche Orte sind keine zusätzlichen Profile oder Firmenkonten.
- Schreibhandler prüfen die Ortsidentität gegen den vorhandenen Katalog. Übergebene Koordinaten und weitere Metadaten werden nicht übernommen. Doppeltes Standort-ID-/Ortsmaterial, unerlaubte Arten, private Anschriften und ungültige Kartenwerte werden abgewiesen. Unbekannte Gemeinden dürfen manuell bleiben, erhalten aber keinen erfundenen Kartenpunkt.
- Öffentliche Ausgabe: `additional_locations` mit kanonischen Ortsfeldern und ausschließlich Stadtmittelpunkten, `primary_location_label` sowie die bestehende Hauptortprojektion. Die Verzeichnisse verwenden diese öffentliche Projektion; sie lesen keine ungeprüften privaten Speicherobjekte.
- Ghost-Modus, Profil-, Orts- und Kartensichtbarkeit gelten für sämtliche Crew-Standorte. Ausgeblendete Orte werden vor Suche/Filterung/Serialisierung entfernt. Ein abgeschalteter Hauptkartenpunkt wird auch im gemeinsamen Such-/Smart-Kartenweg respektiert.
- Unveränderte Eigentümer-/Firmenteamrechte gelten für das Speichern. Filialen erzeugen keine zusätzlichen Adminrechte oder Länderzuständigkeiten. Die bestehenden Hauptortfelder bleiben für Adminzuständigkeit und bisherige Startseitenauswahl maßgeblich.
- Ältere Profil-/Firmenclients dürfen das neue Feld weglassen: gespeicherte Standorte bleiben erhalten. Eine bewusste leere Liste entfernt zusätzliche Standorte. Bestehende Entwurfsgrenzen pro Konto bleiben erhalten; persönliche Entwürfe bereinigen auch die neuen Ortsfelder.

## Gemeinsame Website und native App

Die gemeinsamen Websiteformulare, Profile und Verzeichnisse erhalten diese Änderung. Native Clients können den optionalen Vertrag übernehmen; das Weglassen des Feldes löscht keine vorhandenen Orte. Die eigenständige Smart-Suche arbeitet weiterhin mit dem Hauptort und wird nicht als vollständige Filialsuche dargestellt. Ihre Ländervorschläge werden daher nicht mit zusätzlichen, dort noch nicht durchsuchten Filialen erweitert. Kein nativer Build, keine Installation und kein physischer Gerätetest sind Bestandteil dieses Pakets.

## Veröffentlichung

Vor einer Veröffentlichung muss die neue Firmenmigration kontrolliert auf dem aktuellen gehosteten Schema geprüft und angewendet werden. Die Website darf nicht vor der Spalte veröffentlicht werden. Bestehende Konto-/Team-/Restoreverträge und Metadaten sind dabei frisch zu prüfen und entsprechend dem bestehenden Veröffentlichungsweg zu binden. Es werden keine Kundenstandorte automatisch ergänzt oder umgedeutet und keine bestehenden Daten manuell geändert.

Die aktuelle Arbeit enthält keinen Livegang, keine gehostete Migration, keine Rechtevergabe, keine Kundenmail und keine neue Datenerfassung. PostHog-Fehlernachlese ist mit der aktuellen Verbindung wegen fehlendem `error_tracking:read` nicht möglich; der tägliche Prüfagent bleibt aus.

Prüfergebnisse und Grenzen: [Standortprüfbericht](test-reports/multiple-profile-locations-2026-12-09.md).

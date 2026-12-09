# Marktplatz: Stückzahl und Preisbezug

9. Dezember 2026 · als Runtime `5620ea6e` veröffentlicht.

Das gemeinsame `MarketplaceOfferFields` zeigt die bereits vorhandene optionale Stückzahl direkt bei Preisen statt im geschlossenen Bereich freiwilliger Artikeldaten. Das gilt für Inserat erstellen, geführte Einrichtung, Bearbeitung sowie betreute Angebote, soweit sie denselben Baustein verwenden. Erlaubt sind ganze Zahlen von 1 bis 1.000.000; leer bedeutet nicht angegeben. Dienstleistungen blenden beide Felder aus.

`metadata.marketplace.quantity` bleibt der bisherige Stringvertrag. Neu und optional: `metadata.marketplace.price_basis` mit `per_item` oder `whole_offer`. Die gemeinsame Preisbeschriftung ergänzt „pro Stück“ bzw. „gesamt“ in allen 17 Sprachen. Menge, Betrag und Preisbezug bleiben getrennt; es gibt keine automatische Multiplikation, Buchung oder Bestandsreduzierung. Ein Gesamtpreis bezieht sich auf alle im Inserat angegebenen Stücke. Die bestehende Kennzeichnung Einzelartikel/Set/Komplettpaket bleibt unabhängig davon.

Die neuen Schreiber validieren die optionalen Werte. Neu laden und ausdrücklich entfernen funktionieren über dieselben Metadaten. Alte Angebote ohne Preisbezug bekommen keine erfundene Zuordnung. Keine neue Datenbankspalte/Migration, kein Massenupdate. Native Leser können den optionalen Schlüssel übernehmen; alte Darstellungen zeigen ihn eventuell noch nicht. Das ist kein Nachweis einer nativen Aktualisierung.

[Prüfungen und Grenzen](test-reports/multiple-profile-locations-2026-12-09.md).

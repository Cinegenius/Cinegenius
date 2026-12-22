# Avatare und Cover mit sichtbaren Zeichen- und Malspuren

## Auswahl

Die erste Serie besteht aus den zwölf freigegebenen Avatarzeichnungen und zwölf dazu passenden Covern. Neun Personen, eine Katze, ein Panda und ein eigener Roboter bilden die Avatarserie. Bei den Gesichtern lassen wenige Striche einen Gesichtsausdruck erkennen. Die zwölf Cover zeigen Küste, See, Berge, Stadtansichten, Architektur und abstrakte Arbeiten. Die Vorgaben schließen Filmsets und Produktionstechnik aus.

## Nachproduktion

Die bestehenden Zeit- und Mengenbegrenzungen gelten weiter. Der tägliche Lauf um 03:15 UTC prüft den Bedarf und arbeitet offene Aufträge ab. Das Ziel sind 18 freie Avatare und 18 freie Cover. Davon werden in der Auswahl bis zu zwölf Bilder je Art angeboten. Eine Vergabe merkt Bedarf vor. Eine Anforderung kann über mehrere Tagesläufe reichen. Weder der Profilabschluss noch der Seitenaufruf müssen auf eine Erzeugung warten.

Für neue Aufträge gelten `cg-sketch-20261222` und `cg-panorama-20261222`. Drei der sechs möglichen Posen sind frontal, zwei leicht gedreht und eine im Profil. Die Bildprüfung verlangt erkennbaren Ausdruck mit wenigen Strichen und schließt Rückenansichten aus. Eine grobe Holzschnitt- oder Kohlestruktur kann bei Covern zwei zusätzliche Kompressionsstufen benötigen. Auflösung, Dateigrenze, Zeitbudget und visuelle Prüfung bleiben erhalten.

Für den Übergang vergleicht der Server die gespeicherte Prüfsumme mit den exakten Auftragsdaten. Ein bereits versandter Auftrag behält seinen ursprünglichen Prüftext und seine Stilkennung. Fehlende oder falsche Prüfsummen sperren den Download. Zwei bereits übermittelte Bilder können noch im früheren Stil erscheinen. Zwei vorgemerkte Aufträge verwenden beim Absenden die neuen Vorgaben.

## Prüfungen

- 151 Fachfälle, 22 gemeinsame Designprüfungen, ESLint und 19 Sprachkataloge bestanden. 2.000 Vergleichsfälle mit dem Ausgangsstand `c282bfaa` reproduzierten alle ursprünglichen Auftragsdaten und wählten für neue Aufträge die neuen Vorgaben. 743 von 1.500 simulierten Avataraufträgen waren frontal.
- Die beiden zusätzlichen Tests in `lib/homepage-avatar.test.mjs` scheitern im unveränderten und im neuen Projekt an nicht aufgelösten Startseitenimporten. Mit vier ausschließlich im Prüflauf ergänzten Platzhaltern für ungenutzte Komponenten bestanden beide Fälle. Der lokale Bau meldete wie beim vorigen Bildwechsel fehlende Startseitenempfehlungen während der Vorberechnung. Beide .co-Einstiege lieferten nach der Veröffentlichung sowohl den Marktplatz als auch die Locations aus.
- Alle 24 Motive wurden mit 246 früheren Katalogeinträgen und untereinander verglichen, einzeln geprüft und nach dem Hochladen aus dem privaten Speicher zurückgelesen. Die zwölf vorbereiteten Avatarbilder stimmen bytegenau mit der freigegebenen Vorschau überein. Die temporären Vorschauen wurden entfernt.
- Die erste Vorbereitung verwarf zwei Cover wegen ihrer Dateigröße. Der laufende erste lokale Bau wurde vor der Anpassung der Kompression beendet. Der vollständige neue Bau bestand in 221,056 Sekunden bei 4.309 unveränderten Eingaben. Zwei abweichende Statusformate der Vorschau wurden beim Abholen der bereits erstellten Bilder berücksichtigt. Es gab keine erneute Bestellung derselben Bilder.
- Der Bestandswechsel wurde lokal mit Rücknahme, Wiederholung, verweigerter Freigabe, reserviertem Bild, konkurrierender Verarbeitung und Duplikat geprüft. Dem Probelauf im Zielsystem folgte ein vollständiger Rollback. Der getrennte Leseaufruf mit der öffentlichen Dateifunktion war dort nicht verfügbar. Die Zähler und gespeicherten Prüfsummen wurden separat abgefragt. Die Auswahl wurde über den regulären Serverzugang geprüft.

## Veröffentlichung am 22. Dezember 2026

Webstand `3190f91e` über `dpl_mgMTnRninRTicfLmWvybv62rL9Qs` am 16:41:53 UTC veröffentlicht. Der Anbieterbau und die geschützte Veröffentlichung dauerten zusammen 169,977 Sekunden. Die 4.309 Eingaben blieben unverändert. Vier produktive Domainzuordnungen, 44 unveränderte Umgebungsmetadaten und der bisherige Tageszeitplan wurden nachgelesen.

Die Umstellung ersetzt 32 zuvor frei verfügbare Altbilder durch zwölf Avatare und zwölf Cover. Bestehende Vergaben (65), Auswahleinträge (74) und vier offene Aufträge blieben erhalten. Die Vergabe und das Hochladen eigener Bilder wurden nicht ausgelöst. Versionsstand der Bildauswahl nach dem Wechsel ist 1108.

Die normale Serverauswahl lieferte alle 24 neuen Motive. 56 HTTP-Prüfungen einschließlich 48 Vergleichen von Bilddaten, Dateigröße und Auflösung unter beiden .co-Einstiegen bestanden. Der Profilwähler lud in isoliertem Chromium mit echten Bildadressen bei 360 und 1.280 Pixeln alle 24 Motive ohne horizontalen Überlauf. Keine echte Profiländerung, keine Abnahme auf einem physischen Gerät und kein vorgezogener kostenpflichtiger Tageslauf.

Interne Prüfbelege liegen unter `/srv/cinegenius/handoffs/20261222-rough-avatars/receipt.safe.json`.

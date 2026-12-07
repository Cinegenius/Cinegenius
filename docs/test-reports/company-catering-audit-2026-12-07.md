# Firmenanzeige und Catering · 7. Dezember 2026

Alle 89 veröffentlichten Firmen wurden gegen die öffentliche API und die ausgelieferten Verzeichnisdaten geprüft. Keine davon fehlte in diesen Daten. Das beweist die Auslieferung, nicht die fachliche Vollständigkeit jeder selbst gewählten Firmenkategorie.

## Zwei korrigierte Zuordnungen

**Catering Ö wie Knödel** war veröffentlicht, aber unter `filmproduktion` gespeichert. Die eigene Beschreibung nennt Catering für Filmproduktionen in Österreich und Südtirol. **Selektion Catering** hatte keine Kategorie, obwohl die eigene Beschreibung ausdrücklich Film-, Event- und Partycatering nennt. Beide sind jetzt unter `catering-setverpflegung` gespeichert und öffentlich auffindbar.

Die beiden Änderungen wurden mit ursprünglichen vollständigen Zeilenwerten abgesichert. Alle anderen Felder blieben erhalten; die übrigen 87 Firmen blieben unverändert. Die Anwendung enthält keinen belegten automatischen Standard „Filmproduktion“ für diese Anlage. Warum die falsche ursprüngliche Auswahl gespeichert wurde, ist nicht nachgewiesen. Der noch offene Ortsprüfstatus bei Knödel hat die öffentliche Anzeige nicht verhindert.

Die vollständige bewusste Catering-Auswahl zeigt jetzt **11 Firmen**. Die Kategorienübersicht zeigt sechs Vorschauen. Eine Firma mit mehreren Kategorien erscheint dort wie beauftragt einmal unter ihrer primären Kategorie; über gezielte Filter bleibt sie in allen zugeordneten Bereichen auffindbar. Deshalb ist eine Vorschauzahl nicht die Gesamtzahl passender Firmen.

## Prüfung

- 13 bestehende Verzeichnis-/Service-/Komponentenfälle bestanden.
- Tatsächlicher anonymer Chromium-Ablauf bei 1280 und 393 CSS px: Firmen → Catering „Alle ansehen“ → beide korrigierten Firmen → Knödel-Profil → Browser-Zurück; jeweils bestanden, kein Seitenfehler oder horizontaler Seitenüberlauf.
- Alle zehn vorhandenen Logos der elf Treffer vollständig geladen; eine Firma ohne Logo verwendet den vorgesehenen Platzhalter. Abschließende Screenshots sind erhalten.
- Ein erster Browser-Harness verwendete den falschen zugänglichen Knopfnamen; der unveränderte echte Knopf wurde danach mit seinem tatsächlichen Namen geprüft. Der Fehlversuch bleibt separat dokumentiert.
- Keine Produktquelle, Veröffentlichung, Berechtigung, Anmeldeart oder native Installation geändert. Zwei eng begrenzte Live-Datenkorrekturen, keine pauschale Änderung aller Firmen.
- PostHog-Lesezugang scheitert weiterhin an der Connectorberechtigung `action:read`. Die Anzeige wurde direkt geprüft; fehlende Ereignisse sind kein Erfolgsnachweis.

## Weitere Befunde für die Nachpflege

Gespeicherte Kategorien sind bei weiteren Firmen möglicherweise unvollständig. Noch keine automatische Änderung dieser Einträge:

| Firma | Konkreter Befund |
| --- | --- |
| Buff Connection | Eigene Beschreibung nennt Stuntfirma; Stunt-Service fehlt in den gespeicherten Kategorien. |
| Herz Medical | Eigene Beschreibung nennt medizinische Requisiten und Set Medics; entsprechende Kategorien fehlen. |
| Star-Effects und CFX Spezialeffekte | Beschreibungen nennen Spezialeffekte; gespeichert ist nur „Sonstiges“. |
| Steffen Leinweber Kulissenbau + Requisite | Eigene Leistungen nennen Kulissenbau; diese Kategorie fehlt. |
| Obacht Allerlei Requisitenverleih | Name nennt Requisiten, gespeichert ist Fahrzeugverleih; Beschreibung fehlt, Umfang bleibt zu klären. |
| CINEside und ein Eintrag von Blowup Rental | Keine Kategorie und keine erläuternde Beschreibung; nicht allein aus einem ähnlichen Firmennamen ableiten oder zusammenführen. |
| Phoenix Sets & VfX | Tonverleih gespeichert, keine Beschreibung; der Name allein genügt nicht zur Umklassifizierung. |
| HBV | Sicherheitsdienst unter „Sonstiges“; keine passende eigene Sicherheitsdienst-Kategorie. Nicht als Medizin-/Brandschutzdienst umdeuten. |
| Krock.io | Beschreibung einer digitalen Plattform, „Sonstiges“ gespeichert; passende Medien-/Plattformzuordnung noch zu prüfen. |

Belege: `/srv/cinegenius/handoffs/20261207-company-catering-audit/receipt.safe.json`. Private Originale und Zeilenvergleiche verbleiben im geschützten Übergabeordner. Keine Kontaktdaten oder Mitgliedschaftsrechte geändert.

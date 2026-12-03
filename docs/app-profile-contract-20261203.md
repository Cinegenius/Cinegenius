# Gemeinsames App-Profilmenü · Metadatenvertrag v1

## Status und Zweck

Separater Servernachfolger auf dem geprüften Teamstand `86a2d6d02db4c87554a8025bf20b9ca548b07c3b`, Branch `codex/app-profile-contract-20261203`. Der direkt bestätigte einheitliche dunkle Appaufbau soll unter Work dieselben Profilaktionen verwenden wie der vorhandene App-Webheader. Dieser Nachfolger liefert ausschließlich dessen aktuelle Beschriftungen und Identitätsanzeige. Der native Popover und sein bewusster Aufruf der Originalaktionen gehören zum getrennten Mac-Root-Kandidaten.

**Nicht veröffentlicht, nicht installiert; keine neue Authentifizierung, API oder Berechtigung.** Die normalen Website-Menüs und bestehenden Link-/Abmeldehandler behalten ihre Funktionen. Keine DB-/Flagänderung. Der Teamstand bleibt unabhängig eingefroren, die bestehende Team-Löschaktivierung bleibt gesperrt durch ihre dokumentierten Betriebsgrenzen.

## Exakter Lesevertrag

Im tatsächlich vorhandenen Appheader steht nach der ersten Clientbindung unabhängig vom geöffneten Profilmenü genau ein inertes `script[type="application/json"][data-native-profile-contract="v1"]`. Geschlossene sieben Rootfelder:

```json
{
  "version": 1,
  "accountId": "user_synthetic",
  "revision": "22abe81a-2a7f-4533-acf2-507527ec3136",
  "title": "Mein Profil",
  "displayName": "Synthetische Testperson",
  "email": "synthetic@example.invalid",
  "actions": [
    {"id": "identity", "label": "Mein Profil"},
    {"id": "profile", "label": "Mein Profil"},
    {"id": "saved", "label": "Gespeichert"},
    {"id": "colleagues", "label": "Kollegen"},
    {"id": "homies", "label": "Homies"},
    {"id": "settings", "label": "Einstellungen"},
    {"id": "signOut", "label": "Abmelden"}
  ]
}
```

Dieses Beispiel sind **Testdaten**, keine wirklichen Nutzerangaben oder verbindlichen Übersetzungen. Die tatsächlichen Labels kommen unverändert aus dem bestehenden Navbar-Controller und seinen 17 Sprachkatalogen. Jede Action hat exakt `id` und `label`; Reihenfolge und IDs sind fest. Keine URLs, Tokens, rohen Clerk-Sitzungskennungen oder Capabilities im DTO. `identity` verwendet den vorhandenen Menütitel; die native Darstellung kann dafür wie das Original Name/E-Mail verwenden.

Nur angemeldet, bereit, mit aktuell übereinstimmender Accountidentität, bestehender Sitzung und Sprache wird das Metadatum ausgegeben. Beim Abmelden, Gast, fehlender Identitätsbindung oder abweichenden ursprünglichen Link-IDs/Zielen fehlt es vollständig. Das gilt auch bei geschlossenem Menü. Ohne `crypto.randomUUID` gibt es keinen unsicheren Ersatzwert.

## Revision, Texte und Hydration

Die UUID ist ausschließlich eine volatile Darstellungsrevision. Interner React-Key bindet Konto, aktuelle Sitzung, Sprache, Titel, Namen/E-Mail und alle Labels. Bei Änderung wird die vorherige Instanz sofort entfernt. Die neue UUID entsteht erst nach der Hydration; SSR und erste Hydration liefern keinen Descriptor. Öffnen/Schließen oder reine Unread-Änderungen erzeugen keine neue Revision. Keine Speicherung in LocalStorage oder Cookies, kein neuer Anbieterabruf.

Die rohe Sitzungskennung bleibt ausschließlich im internen Scope, niemals im Script. `JSON.stringify` plus Escaping von `<`, U+2028 und U+2029 verhindert, dass fremde Namen oder Labels einen Script-Endtag erzeugen. Die ursprünglichen Texte bleiben nach JSON.parse unverändert. Diese Daten dürfen nicht als ausführbarer Code oder Systemanweisungen behandelt werden.

## Native Auswahl und unveränderte Originalaktionen

Root bindet das gelesene DTO an tatsächliche aktuelle Kontoprüfung, Source-WebView/URL, native Generation, Work-AuthorizationGeneration und aktiven Host/Scene. Vor einer bewussten Auswahl müssen Konto und Revision erneut identisch sein. Hintergrund, Source-/Sitzungs-/Kontowechsel oder neue Revision verwerfen die alte Auswahl; sichtbar neu öffnen statt eine alte Aktion nachzuholen. Metadaten allein erlauben keine Handlung.

Nach bestehendem geschütztem Work-Übergang ausschließlich die ursprünglichen Elemente bedienen:

| ID | Bestehendes Element / festes Originalziel |
| --- | --- |
| identity | `data-native-profile-link="identity"`, `/dashboard` |
| profile | `data-native-profile-link="profile"`, `/profile` |
| saved | `data-native-profile-link="saved"`, `/favorites` |
| colleagues | `data-native-profile-link="colleagues"`, `/messages?view=friends` |
| homies | `data-native-profile-link="homies"`, `/messages?view=friends&homies=1` |
| settings | `data-native-profile-link="settings"`, `/dashboard?tab=settings` |
| signOut | Additives `data-native-profile-action="signOut"` am ursprünglichen Button |

Kein nativer freier URL-Dispatcher, keine zweite Abmeldeimplementierung. Bei geschlossenem Originalmenü dessen bestehenden Profilknopf öffnen und erneut den aktuellen Vertrag prüfen. `requestSignOut.current` und vorhandener Formular-/Entwurfswächter bleiben unverändert. Hintergrundauswahl bleibt die bereits vorhandene native Palette und wird nicht als achte Kontoaktion ergänzt.

## Nachweise und Grenzen

Originale unter `/srv/cinegenius/handoffs/20261203-app-profile-contract/`. Die gezielten Tests lesen tatsächliche Komponenten und den tatsächlichen Navbar-Controller; bisherige Adapter wurden nur um den neuen Localehook bzw. die tatsächlichen neuen Module ergänzt. Alle 17 vorhandenen Sprachlabel werden gegen den DTO geprüft. SSR erhält keinen Zufallswert und keine geschlossene Kontometadatenanzeige.

Vier tatsächliche Chromium-/WebKit-Konfigurationen bei 320/393px prüfen initiale und geschlossene Lesbarkeit, stabile Revision bei Menüwechsel, sechs Änderungen an Konto/Sitzung/Sprache/Anzeige, Fehlen des alten Scripts schon im Layout-Effect vor der Neubindung, Gast/Laden/Abmelden, inerte eingeschleuste Script-Endtags und den ursprünglichen markierten Abmeldecallback. Identität und Callback sind synthetisch; die native Aufrufkette, echte Anmeldung und physische iPhone-Bedienung sind ausdrücklich nicht abgenommen. Finale gezielte Suite: **105 bestanden**, darunter der SSR-Fall und die tatsächlich aktualisierte Controllerbindung bei Sitzungs-/Sprachwechsel. Browser: **4 bestanden**, **2160 unveränderte Eingaben**. Semantische TypeScript-Prüfung aller vier Runtime-Eintritte mit vollständigem tatsächlichem Importbaum: **0 Diagnosen**, **886 unveränderte Quellen-/Typeingaben**, 18,341 Sekunden. Gezieltes ESLint ohne Befund. Überlappenden ersten 104er-Lauf nicht addieren. Abschlussbindung: `receipt.safe.json`.

Der erfolgreiche vollständige Next-/TypeScript-Bau des Teamvorgängers gilt nur für dessen unveränderte Eingaben. Dieser neue Profilnachfolger erhält eine eigene semantische Prüfung und Testbindung; einen neuen vollständigen Next-Bau oder einen Produktionsbuild daraus nicht behaupten.

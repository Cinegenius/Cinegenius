import { MEDICAL_PROP_CATEGORIES, MEDICAL_VEHICLE_CATEGORIES } from "./medical-offer-catalog";
// Central marketplace catalogue. IDs are persisted; labels come from next-intl.
export type MarketplaceItem = { label: string; value: string };
export type MarketplaceGroup = { id: string; family?: string; label: string; items: MarketplaceItem[] };
export type MarketplaceDept = { id: string; label: string; iconName: string; color: string; legacyValues: string[]; groups: MarketplaceGroup[] };
// A family is a heading and search term, never a second stored category.
// Older offers assigned directly to the broader category keep that ID.
function details(family: string, labels: Record<string, string>): MarketplaceGroup[] {
  return Object.entries(labels).map(([id, label]) => ({id, label, family, items: [{value: id, label}]}));
}

export const DEPARTMENTS: MarketplaceDept[] = [
  {"id": "dienstleistungen", "label": "Dienstleistungen", "iconName": "Wrench", "color": "slate", "legacyValues": [], "groups": [{"id": "dienstleistungen-kamera", "label": "Kamera, Steadicam & Fotografie", "items": [{"label": "Kamera, Steadicam & Fotografie", "value": "dienstleistungen-kamera"}]}, {"id": "dienstleistungen-licht", "label": "Licht, Pultbedienung & Grip", "items": [{"label": "Licht, Pultbedienung & Grip", "value": "dienstleistungen-licht"}]}, {"id": "dienstleistungen-ton", "label": "Ton & Audio", "items": [{"label": "Ton & Audio", "value": "dienstleistungen-ton"}]}, {"id": "dienstleistungen-kostuem-maske", "label": "Kostüm, Maske & Styling", "items": [{"label": "Kostüm, Maske & Styling", "value": "dienstleistungen-kostuem-maske"}]}, {"id": "dienstleistungen-handwerk", "label": "Handwerk & Setbau", "items": [{"label": "Handwerk & Setbau", "value": "dienstleistungen-handwerk"}]}, {"id": "dienstleistungen-produktion", "label": "Produktion & Crew-Service", "items": [{"label": "Produktion & Crew-Service", "value": "dienstleistungen-produktion"}]},
    ...details("dienstleistungen-produktion", {
      "dienstleistungen-kreativentwicklung": "Kreativentwicklung",
      "dienstleistungen-kooperationen": "Kooperationen",
    }),
    ...details("dienstleistungen-postproduktion", {
      "dienstleistungen-animation": "Animation",
      "dienstleistungen-schnitt": "Filmschnitt",
      "dienstleistungen-farbe": "Farbkorrektur",
    }),
    {"id": "dienstleistungen-postproduktion", "label": "Postproduktion & Content", "items": [{"label": "Postproduktion & Content", "value": "dienstleistungen-postproduktion"}]}, {"id": "dienstleistungen-catering", "label": "Crew-Catering & Verpflegung", "items": [{"label": "Crew-Catering & Verpflegung", "value": "dienstleistungen-catering"}]}, {"id": "dienstleistungen-stunts", "label": "Stunts & Kampfchoreografie", "items": [{"label": "Stunts & Kampfchoreografie", "value": "dienstleistungen-stunts"}]}, {"id": "dienstleistungen-sfx", "label": "Praktische Effekte & Pyrotechnik", "items": [{"label": "Praktische Effekte & Pyrotechnik", "value": "dienstleistungen-sfx"}]}, {"id": "dienstleistungen-locations", "label": "Location Scouting & Motivbetreuung", "items": [{"label": "Location Scouting & Motivbetreuung", "value": "dienstleistungen-locations"}]}, {"id": "dienstleistungen-transport", "label": "Transport & Setlogistik", "items": [{"label": "Transport & Setlogistik", "value": "dienstleistungen-transport"}]}, {"id": "dienstleistungen-barrierefreiheit", "label": "Untertitel & Audiodeskription", "items": [{"label": "Untertitel & Audiodeskription", "value": "dienstleistungen-barrierefreiheit"}]}, {"id": "dienstleistungen-sonstige", "label": "Weitere Dienstleistungen", "items": [{"label": "Weitere Dienstleistungen", "value": "dienstleistungen-sonstige"}]}]},
  { id: "licht", label: "Licht & Lichtsteuerung", iconName: "Lightbulb", color: "amber", legacyValues: [], groups: [
    ...details("licht-quellen", {
      "licht-led": "LED-Panels",
      "licht-roehren": "LED-Röhren",
      "licht-fresnel": "Fresnel-Scheinwerfer",
    }),
    {"id": "licht-quellen", "label": "Scheinwerfer und Leuchten", "items": [{"label": "Scheinwerfer und Leuchten", "value": "licht-quellen"}]},
    {"id": "licht-steuerung", "label": "Lichtpulte und DMX-Steuerung", "items": [{"label": "Lichtpulte und DMX-Steuerung", "value": "licht-steuerung"}]},
    {"id": "licht-signal", "label": "DMX-Nodes, Splitter und Wireless-DMX", "items": [{"label": "DMX-Nodes, Splitter und Wireless-DMX", "value": "licht-signal"}]},
    ...details("licht-former", {
      "licht-softboxen": "Softboxen",
    }),
    {"id": "licht-former", "label": "Softboxen und Lichtformer", "items": [{"label": "Softboxen und Lichtformer", "value": "licht-former"}]},
    ...details("licht-kontrolle", {
      "licht-reflektoren": "Reflektoren",
    }),
    {"id": "licht-kontrolle", "label": "Flags, Diffusion und Reflektoren", "items": [{"label": "Flags, Diffusion und Reflektoren", "value": "licht-kontrolle"}]},
    {"id": "licht-stative", "label": "Lichtstative und Halterungen", "items": [{"label": "Lichtstative und Halterungen", "value": "licht-stative"}]},
    {"id": "licht-verbrauch", "label": "Leuchtmittel, Folien und Verbrauchsmaterial", "items": [{"label": "Leuchtmittel, Folien und Verbrauchsmaterial", "value": "licht-verbrauch"}]},
    {"id": "licht-pakete", "label": "Lichtpakete und Lichtkoffer", "items": [{"label": "Lichtpakete und Lichtkoffer", "value": "licht-pakete"}]},
    {"id": "licht-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "licht-other"}]},
  ] },
  { id: "strom", label: "Stromversorgung & Verteilung", iconName: "Package", color: "amber", legacyValues: [], groups: [
    {"id": "strom-generatoren", "label": "Generatoren und Stromerzeuger", "items": [{"label": "Generatoren und Stromerzeuger", "value": "strom-generatoren"}]},
    ...details("strom-akkus", {
      "strom-ladegeraete": "Ladegeräte",
      "strom-powerstations": "Powerstations",
    }),
    {"id": "strom-akkus", "label": "Akkus, Powerstations und Ladegeräte", "items": [{"label": "Akkus, Powerstations und Ladegeräte", "value": "strom-akkus"}]},
    {"id": "strom-verteiler", "label": "Stromverteiler und Anschlusskästen", "items": [{"label": "Stromverteiler und Anschlusskästen", "value": "strom-verteiler"}]},
    ...details("strom-kabel", {
      "strom-adapter": "Stromadapter",
    }),
    {"id": "strom-kabel", "label": "Stromkabel, Trommeln und Adapter", "items": [{"label": "Stromkabel, Trommeln und Adapter", "value": "strom-kabel"}]},
    {"id": "strom-bruecken", "label": "Kabelbrücken und Zubehör", "items": [{"label": "Kabelbrücken und Zubehör", "value": "strom-bruecken"}]},
    {"id": "strom-messung", "label": "Mess- und Prüfgeräte", "items": [{"label": "Mess- und Prüfgeräte", "value": "strom-messung"}]},
    {"id": "strom-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "strom-other"}]},
  ] },
  { id: "kamera", label: "Kamera & Objektive", iconName: "Camera", color: "sky", legacyValues: [], groups: [
    ...details("kamera-kameras", {
      "kamera-drohnen": "Kameradrohnen",
    }),
    {"id": "kamera-kameras", "label": "Film-, Video- und Fotokameras", "items": [{"label": "Film-, Video- und Fotokameras", "value": "kamera-kameras"}]},
    {"id": "kamera-objektive", "label": "Objektive", "items": [{"label": "Objektive", "value": "kamera-objektive"}]},
    {"id": "kamera-filter", "label": "Kamerafilter", "items": [{"label": "Kamerafilter", "value": "kamera-filter"}]},
    {"id": "kamera-matteboxen", "label": "Matteboxen", "items": [{"label": "Matteboxen", "value": "kamera-matteboxen"}]},
    {"id": "kamera-adapter", "label": "Objektivadapter", "items": [{"label": "Objektivadapter", "value": "kamera-adapter"}]},
    {"id": "kamera-fokus", "label": "Follow Focus und Funkfokus", "items": [{"label": "Follow Focus und Funkfokus", "value": "kamera-fokus"}]},
    {"id": "kamera-rigs", "label": "Cages, Rigs und Kamerazubehör", "items": [{"label": "Cages, Rigs und Kamerazubehör", "value": "kamera-rigs"}]},
    ...details("kamera-stative", {
      "kamera-koepfe": "Stativköpfe",
    }),
    {"id": "kamera-stative", "label": "Kamerastative und Köpfe", "items": [{"label": "Kamerastative und Köpfe", "value": "kamera-stative"}]},
    {"id": "kamera-medien", "label": "Speicherkarten und Kartenleser", "items": [{"label": "Speicherkarten und Kartenleser", "value": "kamera-medien"}]},
    ...details("kamera-pakete", {
      "kamera-akkus": "Kameraakkus",
    }),
    {"id": "kamera-pakete", "label": "Kameraakkus und Kamerapakete", "items": [{"label": "Kameraakkus und Kamerapakete", "value": "kamera-pakete"}]},
    {"id": "kamera-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "kamera-other"}]},
  ] },
  { id: "grip", label: "Kamerabühne / Grip & Rigging", iconName: "Wrench", color: "slate", legacyValues: [], groups: [
    ...details("grip-dolly", {
      "grip-schienen": "Dollyschienen",
    }),
    {"id": "grip-dolly", "label": "Dollys und Schienen", "items": [{"label": "Dollys und Schienen", "value": "grip-dolly"}]},
    {"id": "grip-slider", "label": "Slider und Führungssysteme", "items": [{"label": "Slider und Führungssysteme", "value": "grip-slider"}]},
    ...details("grip-kraene", {
      "grip-remote": "Ferngesteuerte Kameraköpfe",
    }),
    {"id": "grip-kraene", "label": "Kräne, Jibs und Remote Heads", "items": [{"label": "Kräne, Jibs und Remote Heads", "value": "grip-kraene"}]},
    {"id": "grip-gimbal", "label": "Gimbals und Stabilisierung", "items": [{"label": "Gimbals und Stabilisierung", "value": "grip-gimbal"}]},
    {"id": "grip-fahrzeugrigs", "label": "Fahrzeugrigs und Saugsysteme", "items": [{"label": "Fahrzeugrigs und Saugsysteme", "value": "grip-fahrzeugrigs"}]},
    ...details("grip-hardware", {
      "grip-klemmen": "Klemmen",
    }),
    {"id": "grip-hardware", "label": "Klemmen, Rohre und Rigging-Hardware", "items": [{"label": "Klemmen, Rohre und Rigging-Hardware", "value": "grip-hardware"}]},
    {"id": "grip-unterbau", "label": "Apple Boxes und Nivellierung", "items": [{"label": "Apple Boxes und Nivellierung", "value": "grip-unterbau"}]},
    {"id": "grip-transport", "label": "Gripwagen und Pakete", "items": [{"label": "Gripwagen und Pakete", "value": "grip-transport"}]},
    {"id": "grip-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "grip-other"}]},
  ] },
  { id: "ton", label: "Ton & Audio", iconName: "Mic", color: "teal", legacyValues: [], groups: [
    ...details("ton-mikrofone", {
      "ton-ansteck": "Ansteckmikrofone",
      "ton-richt": "Richtmikrofone",
    }),
    {"id": "ton-mikrofone", "label": "Mikrofone", "items": [{"label": "Mikrofone", "value": "ton-mikrofone"}]},
    {"id": "ton-funk", "label": "Funkstrecken und Zubehör", "items": [{"label": "Funkstrecken und Zubehör", "value": "ton-funk"}]},
    ...details("ton-recorder", {
      "ton-mischpulte": "Tonmischpulte",
    }),
    {"id": "ton-recorder", "label": "Recorder und Mischpulte", "items": [{"label": "Recorder und Mischpulte", "value": "ton-recorder"}]},
    {"id": "ton-angeln", "label": "Tonangeln, Windschutz und Halterungen", "items": [{"label": "Tonangeln, Windschutz und Halterungen", "value": "ton-angeln"}]},
    {"id": "ton-timecode", "label": "Timecode-Systeme", "items": [{"label": "Timecode-Systeme", "value": "ton-timecode"}]},
    ...details("ton-abhoere", {
      "ton-kopfhoerer": "Kopfhörer",
    }),
    {"id": "ton-abhoere", "label": "Kopfhörer und Lautsprecher", "items": [{"label": "Kopfhörer und Lautsprecher", "value": "ton-abhoere"}]},
    {"id": "ton-zubehoer", "label": "Audiokabel, Strom und Tonkoffer", "items": [{"label": "Audiokabel, Strom und Tonkoffer", "value": "ton-zubehoer"}]},
    {"id": "ton-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "ton-other"}]},
  ] },
  { id: "video", label: "Video Assist, DIT & Daten", iconName: "Package", color: "amber", legacyValues: [], groups: [
    ...details("video-monitore", {
      "video-sucher": "Sucher",
    }),
    {"id": "video-monitore", "label": "Monitore und Sucher", "items": [{"label": "Monitore und Sucher", "value": "video-monitore"}]},
    {"id": "video-funkbild", "label": "Funkbildübertragung", "items": [{"label": "Funkbildübertragung", "value": "video-funkbild"}]},
    {"id": "video-playback", "label": "Videorecorder und Playback", "items": [{"label": "Videorecorder und Playback", "value": "video-playback"}]},
    ...details("video-signal", {
      "video-bildmischer": "Bildmischer",
    }),
    {"id": "video-signal", "label": "Bildmischer und Signalverteilung", "items": [{"label": "Bildmischer und Signalverteilung", "value": "video-signal"}]},
    {"id": "video-wagen", "label": "DIT- und Video-Assist-Wagen", "items": [{"label": "DIT- und Video-Assist-Wagen", "value": "video-wagen"}]},
    ...details("video-speicher", {
      "video-speichermedien": "Festplatten & SSDs",
    }),
    {"id": "video-speicher", "label": "Rechner, Speicher und Backups", "items": [{"label": "Rechner, Speicher und Backups", "value": "video-speicher"}]},
    {"id": "video-farbe", "label": "Kalibrierung und Farbmanagement", "items": [{"label": "Kalibrierung und Farbmanagement", "value": "video-farbe"}]},
    {"id": "video-netzwerk", "label": "Netzwerk und Streaming", "items": [{"label": "Netzwerk und Streaming", "value": "video-netzwerk"}]},
    {"id": "video-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "video-other"}]},
  ] },
  { id: "kostuem", label: "Kostüm & Garderobe", iconName: "Shirt", color: "rose", legacyValues: [], groups: [
    {"id": "kostuem-jacken", "label": "Jacken", "items": [{"label": "Jacken", "value": "kostuem-jacken"}]},
    {"id": "kostuem-maentel", "label": "Mäntel", "items": [{"label": "Mäntel", "value": "kostuem-maentel"}]},
    {"id": "kostuem-hosen", "label": "Hosen", "items": [{"label": "Hosen", "value": "kostuem-hosen"}]},
    {"id": "kostuem-unterhosen", "label": "Unterhosen", "items": [{"label": "Unterhosen", "value": "kostuem-unterhosen"}]},
    {"id": "kostuem-hemden", "label": "Hemden & Blusen", "items": [{"label": "Hemden & Blusen", "value": "kostuem-hemden"}]},
    {"id": "kostuem-shirts", "label": "T-Shirts & Tops", "items": [{"label": "T-Shirts & Tops", "value": "kostuem-shirts"}]},
    {"id": "kostuem-pullover", "label": "Pullover", "items": [{"label": "Pullover", "value": "kostuem-pullover"}]},
    {"id": "kostuem-kleider", "label": "Kleider", "items": [{"label": "Kleider", "value": "kostuem-kleider"}]},
    {"id": "kostuem-roecke", "label": "Röcke", "items": [{"label": "Röcke", "value": "kostuem-roecke"}]},
    {"id": "kostuem-schuhe", "label": "Schuhe", "items": [{"label": "Schuhe", "value": "kostuem-schuhe"}]},
    {"id": "kostuem-huete", "label": "Hüte & Mützen", "items": [{"label": "Hüte & Mützen", "value": "kostuem-huete"}]},
    {"id": "kostuem-uniformen", "label": "Uniformen", "items": [{"label": "Uniformen", "value": "kostuem-uniformen"}]},
    {"id": "kostuem-kleidung", "label": "Kleidung, Kostüme und Uniformen", "items": [{"label": "Kleidung, Kostüme und Uniformen", "value": "kostuem-kleidung"}]},
    ...details("kostuem-accessoires", {
      "kostuem-schmuck": "Schmuck",
      "kostuem-taschen": "Handtaschen",
      "kostuem-brillen": "Brillen",
      "kostuem-guertel": "Gürtel",
    }),
    {"id": "kostuem-accessoires", "label": "Schuhe, Hüte und Accessoires", "items": [{"label": "Schuhe, Hüte und Accessoires", "value": "kostuem-accessoires"}]},
    {"id": "kostuem-staender", "label": "Garderobenständer, Bügel und Säcke", "items": [{"label": "Garderobenständer, Bügel und Säcke", "value": "kostuem-staender"}]},
    {"id": "kostuem-anprobe", "label": "Spiegel, Anprobe und Sichtschutz", "items": [{"label": "Spiegel, Anprobe und Sichtschutz", "value": "kostuem-anprobe"}]},
    {"id": "kostuem-naehen", "label": "Nähmaschinen und Schneiderwerkzeug", "items": [{"label": "Nähmaschinen und Schneiderwerkzeug", "value": "kostuem-naehen"}]},
    {"id": "kostuem-buegeln", "label": "Bügeleisen und Steamer", "items": [{"label": "Bügeleisen und Steamer", "value": "kostuem-buegeln"}]},
    {"id": "kostuem-pflege", "label": "Pflege, Färben und Patinieren", "items": [{"label": "Pflege, Färben und Patinieren", "value": "kostuem-pflege"}]},
    {"id": "kostuem-transport", "label": "Garderobenwagen und Aufbewahrung", "items": [{"label": "Garderobenwagen und Aufbewahrung", "value": "kostuem-transport"}]},
    {"id": "kostuem-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "kostuem-other"}]},
  ] },
  { id: "maske", label: "Maske, Hair & Make-up", iconName: "Scissors", color: "fuchsia", legacyValues: [], groups: [
    {"id": "maske-stuehle", "label": "Schminkstühle und Maskenplätze", "items": [{"label": "Schminkstühle und Maskenplätze", "value": "maske-stuehle"}]},
    {"id": "maske-spiegel", "label": "Spiegel und Arbeitsplatzlicht", "items": [{"label": "Spiegel und Arbeitsplatzlicht", "value": "maske-spiegel"}]},
    {"id": "maske-koffer", "label": "Maskenkoffer, Taschen und Wagen", "items": [{"label": "Maskenkoffer, Taschen und Wagen", "value": "maske-koffer"}]},
    {"id": "maske-haar", "label": "Haarstylinggeräte und Werkzeuge", "items": [{"label": "Haarstylinggeräte und Werkzeuge", "value": "maske-haar"}]},
    ...details("maske-peruecken", {
      "maske-baerte": "Künstliche Bärte",
      "maske-haarteile": "Haarteile",
    }),
    {"id": "maske-peruecken", "label": "Perücken, Haarteile und Bärte", "items": [{"label": "Perücken, Haarteile und Bärte", "value": "maske-peruecken"}]},
    ...details("maske-makeup", {
      "maske-airbrush": "Airbrush-Geräte",
    }),
    {"id": "maske-makeup", "label": "Make-up und Verbrauchsmaterial", "items": [{"label": "Make-up und Verbrauchsmaterial", "value": "maske-makeup"}]},
    {"id": "maske-spezial", "label": "Spezialmasken und Materialien", "items": [{"label": "Spezialmasken und Materialien", "value": "maske-spezial"}]},
    {"id": "maske-hygiene", "label": "Hygiene und Reinigung", "items": [{"label": "Hygiene und Reinigung", "value": "maske-hygiene"}]},
    {"id": "maske-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "maske-other"}]},
  ] },
  { id: "requisiten", label: "Requisite, Ausstattung & Szenenbild", iconName: "Package", color: "violet", legacyValues: [], groups: [
    ...details("requisiten-moebel", {
      "requisiten-stuehle": "Stühle",
      "requisiten-sessel": "Sessel",
      "requisiten-sofas": "Sofas",
      "requisiten-baenke": "Sitzbänke",
      "requisiten-tische": "Tische",
      "requisiten-schreibtische": "Schreibtische",
      "requisiten-schraenke": "Schränke",
      "requisiten-kommoden": "Kommoden",
      "requisiten-regale": "Regale",
      "requisiten-betten": "Betten",
    }),
    {"id": "requisiten-moebel", "label": "Möbel und Wohnaccessoires", "items": [{"label": "Möbel und Wohnaccessoires", "value": "requisiten-moebel"}]},
    ...details("requisiten-hand", {
      "requisiten-geschirr": "Geschirr & Besteck",
      "requisiten-kueche": "Küchengeräte",
      "requisiten-essen": "Lebensmittelattrappen",
      "requisiten-telefone": "Telefone & Handys",
      "requisiten-computer": "Computer",
      "requisiten-fernseher": "Fernseher",
      "requisiten-buecher": "Bücher & Zeitschriften",
      "requisiten-spielzeug": "Spielzeug",
      "requisiten-werkzeug": "Handwerkzeuge",
    }),
    {"id": "requisiten-hand", "label": "Handrequisiten und Alltagsgegenstände", "items": [{"label": "Handrequisiten und Alltagsgegenstände", "value": "requisiten-hand"}]},
    ...details("requisiten-historisch", {
      "requisiten-filmgeld": "Filmgeld",
      "requisiten-dokumente": "Dokumente",
    }),
    {"id": "requisiten-historisch", "label": "Historische und thematische Requisiten", "items": [{"label": "Historische und thematische Requisiten", "value": "requisiten-historisch"}]},
    {"id": "requisiten-gewerbe", "label": "Büro-, Laden- und Werkstattausstattung", "items": [{"label": "Büro-, Laden- und Werkstattausstattung", "value": "requisiten-gewerbe"}]},
    ...details("requisiten-deko", {
      "requisiten-lampen": "Wohnraumleuchten",
      "requisiten-spiegel": "Wandspiegel",
      "requisiten-bilder": "Bilder & Rahmen",
      "requisiten-pflanzen": "Pflanzen & Blumen",
    }),
    {"id": "requisiten-deko", "label": "Dekoration, Bilder und Schilder", "items": [{"label": "Dekoration, Bilder und Schilder", "value": "requisiten-deko"}]},
    ...details("requisiten-textil", {
      "requisiten-teppiche": "Teppiche",
      "requisiten-vorhaenge": "Vorhänge",
    }),
    {"id": "requisiten-textil", "label": "Textilien und Hintergründe", "items": [{"label": "Textilien und Hintergründe", "value": "requisiten-textil"}]},
    {"id": "requisiten-kulissen", "label": "Kulissen und Baumaterialien", "items": [{"label": "Kulissen und Baumaterialien", "value": "requisiten-kulissen"}]},
    {"id": "requisiten-modellbau", "label": "Modellbau und Gestaltungswerkzeug", "items": [{"label": "Modellbau und Gestaltungswerkzeug", "value": "requisiten-modellbau"}]},
    ...MEDICAL_PROP_CATEGORIES.map(([id, label]) => ({id, label, items: [{value: id, label}]})),
    {"id": "requisiten-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "requisiten-other"}]},
  ] },
  { id: "produktion", label: "Produktion, Set & Logistik", iconName: "Package", color: "amber", legacyValues: [], groups: [
    {"id": "produktion-wagen", "label": "Setwagen und Transporthilfen", "items": [{"label": "Setwagen und Transporthilfen", "value": "produktion-wagen"}]},
    {"id": "produktion-cases", "label": "Cases, Kisten und Aufbewahrung", "items": [{"label": "Cases, Kisten und Aufbewahrung", "value": "produktion-cases"}]},
    {"id": "produktion-zelte", "label": "Setzelte und Wetterschutz", "items": [{"label": "Setzelte und Wetterschutz", "value": "produktion-zelte"}]},
    ...details("produktion-buero", {
      "produktion-setmoebel": "Setmöbel",
    }),
    {"id": "produktion-buero", "label": "Setmöbel und Produktionsbüro", "items": [{"label": "Setmöbel und Produktionsbüro", "value": "produktion-buero"}]},
    {"id": "produktion-funk", "label": "Funkgeräte und Kommunikation", "items": [{"label": "Funkgeräte und Kommunikation", "value": "produktion-funk"}]},
    ...details("produktion-organisation", {
      "produktion-absperrungen": "Absperrungen",
    }),
    {"id": "produktion-organisation", "label": "Absperrungen und Setorganisation", "items": [{"label": "Absperrungen und Setorganisation", "value": "produktion-organisation"}]},
    ...details("produktion-klima", {
      "produktion-heizung": "Heizgeräte",
    }),
    {"id": "produktion-klima", "label": "Heizung, Kühlung und Lüftung", "items": [{"label": "Heizung, Kühlung und Lüftung", "value": "produktion-klima"}]},
    {"id": "produktion-sicherheit", "label": "Sicherheit und Erste Hilfe", "items": [{"label": "Sicherheit und Erste Hilfe", "value": "produktion-sicherheit"}]},
    {"id": "produktion-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "produktion-other"}]},
  ] },
  { id: "catering", label: "Catering & Versorgung", iconName: "Package", color: "amber", legacyValues: [], groups: [
    {"id": "catering-kuechen", "label": "Cateringausstattung und mobile Küchen", "items": [{"label": "Cateringausstattung und mobile Küchen", "value": "catering-kuechen"}]},
    ...details("catering-getraenke", {
      "catering-kaffee": "Kaffeemaschinen",
    }),
    {"id": "catering-getraenke", "label": "Kaffee- und Getränketechnik", "items": [{"label": "Kaffee- und Getränketechnik", "value": "catering-getraenke"}]},
    ...details("catering-kuehlung", {
      "catering-kuehlboxen": "Kühlboxen",
    }),
    {"id": "catering-kuehlung", "label": "Kühlgeräte und Kühlboxen", "items": [{"label": "Kühlgeräte und Kühlboxen", "value": "catering-kuehlung"}]},
    {"id": "catering-ausgabe", "label": "Warmhalten und Speisenausgabe", "items": [{"label": "Warmhalten und Speisenausgabe", "value": "catering-ausgabe"}]},
    ...details("catering-geschirr", {
      "catering-besteck": "Essbesteck",
    }),
    {"id": "catering-geschirr", "label": "Geschirr, Besteck und Servierzubehör", "items": [{"label": "Geschirr, Besteck und Servierzubehör", "value": "catering-geschirr"}]},
    {"id": "catering-hygiene", "label": "Spülen, Hygiene und Abfall", "items": [{"label": "Spülen, Hygiene und Abfall", "value": "catering-hygiene"}]},
    {"id": "catering-transport", "label": "Cateringmöbel und Transportbehälter", "items": [{"label": "Cateringmöbel und Transportbehälter", "value": "catering-transport"}]},
    {"id": "catering-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "catering-other"}]},
  ] },
  {"id": "stunts", "label": "Stunts & Action", "iconName": "ShieldCheck", "color": "red", "legacyValues": [], "groups": [{"id": "stunts-matten", "label": "Stuntmatten & Fallschutz", "items": [{"label": "Stuntmatten & Fallschutz", "value": "stunts-matten"}]}, {"id": "stunts-airbags", "label": "Stunt-Airbags & Auffangsysteme", "items": [{"label": "Stunt-Airbags & Auffangsysteme", "value": "stunts-airbags"}]},
    ...details("stunts-rigging", {
      "stunts-seile": "Stuntseile",
    }),
    {"id": "stunts-rigging", "label": "Stunt-Rigging & Seilsysteme", "items": [{"label": "Stunt-Rigging & Seilsysteme", "value": "stunts-rigging"}]},
    ...details("stunts-schutz", {
      "stunts-helme": "Stunthelme",
    }),
    {"id": "stunts-schutz", "label": "Protektoren & Schutzausrüstung", "items": [{"label": "Protektoren & Schutzausrüstung", "value": "stunts-schutz"}]}, {"id": "stunts-training", "label": "Trainings- & Kampfchoreografie-Zubehör", "items": [{"label": "Trainings- & Kampfchoreografie-Zubehör", "value": "stunts-training"}]}, {"id": "stunts-requisiten", "label": "Weiche Stunt- & Bruchrequisiten", "items": [{"label": "Weiche Stunt- & Bruchrequisiten", "value": "stunts-requisiten"}]}, {"id": "stunts-other", "label": "Weiteres Stunt-Zubehör", "items": [{"label": "Weiteres Stunt-Zubehör", "value": "stunts-other"}]}]},
  { id: "sfx", label: "SFX & Praktische Effekte", iconName: "Package", color: "red", legacyValues: [], groups: [
    {"id": "sfx-nebel", "label": "Nebel, Haze und Rauch", "items": [{"label": "Nebel, Haze und Rauch", "value": "sfx-nebel"}]},
    {"id": "sfx-wind", "label": "Windmaschinen", "items": [{"label": "Windmaschinen", "value": "sfx-wind"}]},
    ...details("sfx-wetter", {
      "sfx-regen": "Regenanlagen",
      "sfx-schnee": "Schneemaschinen",
    }),
    {"id": "sfx-wetter", "label": "Regen, Schnee und Wettereffekte", "items": [{"label": "Regen, Schnee und Wettereffekte", "value": "sfx-wetter"}]},
    {"id": "sfx-steuerung", "label": "Effektsteuerung und Zubehör", "items": [{"label": "Effektsteuerung und Zubehör", "value": "sfx-steuerung"}]},
    {"id": "sfx-mechanik", "label": "Mechanische Effektgeräte", "items": [{"label": "Mechanische Effektgeräte", "value": "sfx-mechanik"}]},
    {"id": "sfx-material", "label": "Effektmaterialien und Verbrauchsbedarf", "items": [{"label": "Effektmaterialien und Verbrauchsbedarf", "value": "sfx-material"}]},
    {"id": "sfx-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "sfx-other"}]},
  ] },
  { id: "studio", label: "Studio, Bühne & Hintergründe", iconName: "Package", color: "cyan", legacyValues: [], groups: [
    {"id": "studio-hintergrund", "label": "Hintergrundsysteme und Fotohintergründe", "items": [{"label": "Hintergrundsysteme und Fotohintergründe", "value": "studio-hintergrund"}]},
    {"id": "studio-chroma", "label": "Green- und Bluescreens", "items": [{"label": "Green- und Bluescreens", "value": "studio-chroma"}]},
    {"id": "studio-buehne", "label": "Podeste und Bühnenmodule", "items": [{"label": "Podeste und Bühnenmodule", "value": "studio-buehne"}]},
    {"id": "studio-akustik", "label": "Akustikelemente und Trennwände", "items": [{"label": "Akustikelemente und Trennwände", "value": "studio-akustik"}]},
    {"id": "studio-teleprompter", "label": "Teleprompter", "items": [{"label": "Teleprompter", "value": "studio-teleprompter"}]},
    ...details("studio-pakete", {
      "studio-led": "LED-Wände",
      "studio-tracking": "Kameratracking",
    }),
    {"id": "studio-pakete", "label": "Studiozubehör und Pakete", "items": [{"label": "Studiozubehör und Pakete", "value": "studio-pakete"}]},
    {"id": "studio-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "studio-other"}]},
  ] },
  { id: "fahrzeuge", label: "Fahrzeuge & Mobile Einheiten", iconName: "Car", color: "orange", legacyValues: [], groups: [
    ...details("fahrzeuge-bild", {
      "fahrzeuge-pkw": "Autos",
      "fahrzeuge-oldtimer": "Oldtimer",
      "fahrzeuge-sportwagen": "Sportwagen",
      "fahrzeuge-luxus": "Luxusautos",
      "fahrzeuge-gelaende": "Geländewagen & SUVs",
      "fahrzeuge-cabrios": "Cabrios",
      "fahrzeuge-motorraeder": "Motorräder",
      "fahrzeuge-fahrraeder": "Fahrräder",
      "fahrzeuge-roller": "Motorroller",
      "fahrzeuge-busse": "Busse",
      "fahrzeuge-lkw": "Lastwagen",
      "fahrzeuge-transporter": "Transporter",
      "fahrzeuge-wohnmobile": "Wohnmobile",
      "fahrzeuge-polizei": "Polizeifahrzeuge",
      "fahrzeuge-feuerwehr": "Feuerwehrfahrzeuge",
      "fahrzeuge-boote": "Boote",
    }),
    {"id": "fahrzeuge-bild", "label": "Spiel- und Bildfahrzeuge", "items": [{"label": "Spiel- und Bildfahrzeuge", "value": "fahrzeuge-bild"}]},
    {"id": "fahrzeuge-produktion", "label": "Produktions- und Transportfahrzeuge", "items": [{"label": "Produktions- und Transportfahrzeuge", "value": "fahrzeuge-produktion"}]},
    ...details("fahrzeuge-technik", {
      "fahrzeuge-kamera": "Kamerafahrzeuge",
      "fahrzeuge-stunt": "Stuntfahrzeuge",
    }),
    {"id": "fahrzeuge-technik", "label": "Licht-, Grip-, Kamera- und Tonfahrzeuge", "items": [{"label": "Licht-, Grip-, Kamera- und Tonfahrzeuge", "value": "fahrzeuge-technik"}]},
    {"id": "fahrzeuge-garderobe", "label": "Kostüm-, Masken- und Garderobenmobile", "items": [{"label": "Kostüm-, Masken- und Garderobenmobile", "value": "fahrzeuge-garderobe"}]},
    {"id": "fahrzeuge-catering", "label": "Cateringfahrzeuge und mobile Versorgung", "items": [{"label": "Cateringfahrzeuge und mobile Versorgung", "value": "fahrzeuge-catering"}]},
    {"id": "fahrzeuge-anhaenger", "label": "Anhänger und mobile Einheiten", "items": [{"label": "Anhänger und mobile Einheiten", "value": "fahrzeuge-anhaenger"}]},
    ...MEDICAL_VEHICLE_CATEGORIES.map(([id, label]) => ({id, label, items: [{value: id, label}]})),
    {"id": "fahrzeuge-other", "label": "Weiteres Zubehör", "items": [{"label": "Weiteres Zubehör", "value": "fahrzeuge-other"}]},
  ] },
];
const LEGACY_ALIASES: Record<string, {department:string;subcategory:string|null}> = {
  "stunts": {"department": "stunts", "subcategory": null},
  dienstleistungen: { department: "dienstleistungen", subcategory: null },
  "Crew Catering": { department: "dienstleistungen", subcategory: "dienstleistungen-catering" },
  "Steadicam Operator": { department: "dienstleistungen", subcategory: "dienstleistungen-kamera" },
  "Stady Cam Kameramann": { department: "dienstleistungen", subcategory: "dienstleistungen-kamera" },
  "Pult Operator": { department: "dienstleistungen", subcategory: "dienstleistungen-licht" },
  "Pult Operater": { department: "dienstleistungen", subcategory: "dienstleistungen-licht" },
  "kamera": {"department": "kamera", "subcategory": null},
  "Kameraequipment": {"department": "kamera", "subcategory": null},
  "filmtechnik": {"department": "kamera", "subcategory": null},
  "licht": {"department": "licht", "subcategory": null},
  "Lichttechnik": {"department": "licht", "subcategory": null},
  "grip": {"department": "grip", "subcategory": null},
  "Grip & Rigging": {"department": "grip", "subcategory": null},
  "rigging": {"department": "grip", "subcategory": null},
  "ton": {"department": "ton", "subcategory": null},
  "Ton & Audio": {"department": "ton", "subcategory": null},
  "kostuem": {"department": "kostuem", "subcategory": null},
  "Kostüme": {"department": "kostuem", "subcategory": null},
  "kostueme": {"department": "kostuem", "subcategory": null},
  "maske": {"department": "maske", "subcategory": null},
  "Maske": {"department": "maske", "subcategory": null},
  "requisiten": {"department": "requisiten", "subcategory": null},
  "Requisiten": {"department": "requisiten", "subcategory": null},
  "szenenbild": {"department": "requisiten", "subcategory": null},
  "Möbel / Szenenbild": {"department": "requisiten", "subcategory": null},
  "moebel": {"department": "requisiten", "subcategory": "requisiten-moebel"},
  "fahrzeuge": {"department": "fahrzeuge", "subcategory": null},
  "Bild-Fahrzeug": {"department": "fahrzeuge", "subcategory": null},
  "vehicle": {"department": "fahrzeuge", "subcategory": null},
  "sfx": {"department": "sfx", "subcategory": null},
  "SFX": {"department": "sfx", "subcategory": null},
  "post": {"department": "video", "subcategory": null},
  "Post Production": {"department": "video", "subcategory": null},
  "postproduktion": {"department": "video", "subcategory": null},
  "studio": {"department": "studio", "subcategory": null},
  "Studio": {"department": "studio", "subcategory": null},
  "Fotostudio": {"department": "studio", "subcategory": null},
  "produktion": {"department": "produktion", "subcategory": null},
  "Produktionsausstattung": {"department": "produktion", "subcategory": null},
  "arri": {"department": "kamera", "subcategory": "kamera-kameras"},
  "red": {"department": "kamera", "subcategory": "kamera-kameras"},
  "sony-cinema": {"department": "kamera", "subcategory": "kamera-kameras"},
  "blackmagic": {"department": "kamera", "subcategory": "kamera-kameras"},
  "dslr": {"department": "kamera", "subcategory": "kamera-kameras"},
  "prime-lenses": {"department": "kamera", "subcategory": "kamera-objektive"},
  "zoom-lenses": {"department": "kamera", "subcategory": "kamera-objektive"},
  "anamorphic": {"department": "kamera", "subcategory": "kamera-objektive"},
  "vintage-lenses": {"department": "kamera", "subcategory": "kamera-objektive"},
  "cine-lenses": {"department": "kamera", "subcategory": "kamera-objektive"},
  "matte-box": {"department": "kamera", "subcategory": "kamera-matteboxen"},
  "follow-focus": {"department": "kamera", "subcategory": "kamera-fokus"},
  "filter": {"department": "kamera", "subcategory": "kamera-filter"},
  "lens-control": {"department": "kamera", "subcategory": "kamera-fokus"},
  "camera-cage": {"department": "kamera", "subcategory": "kamera-rigs"},
  "onset-monitor": {"department": "video", "subcategory": "video-monitore"},
  "director-monitor": {"department": "video", "subcategory": "video-monitore"},
  "wireless-video": {"department": "video", "subcategory": "video-funkbild"},
  "video-converter": {"department": "video", "subcategory": "video-signal"},
  "tripod": {"department": "kamera", "subcategory": "kamera-stative"},
  "fluid-head": {"department": "kamera", "subcategory": "kamera-koepfe"},
  "shoulder-rig": {"department": "kamera", "subcategory": "kamera-rigs"},
  "easyrig": {"department": "grip", "subcategory": "grip-gimbal"},
  "handle-acc": {"department": "kamera", "subcategory": "kamera-rigs"},
  "gimbal": {"department": "grip", "subcategory": "grip-gimbal"},
  "steadicam": {"department": "grip", "subcategory": "grip-gimbal"},
  "remote-head": {"department": "grip", "subcategory": "grip-remote"},
  "motion-control": {"department": "grip", "subcategory": "grip-kraene"},
  "cable-cam": {"department": "grip", "subcategory": "grip-slider"},
  "underwater-housing": {"department": "kamera", "subcategory": "kamera-kameras"},
  "high-speed-cam": {"department": "kamera", "subcategory": "kamera-kameras"},
  "crash-cam": {"department": "kamera", "subcategory": "kamera-kameras"},
  "drone-cam": {"department": "kamera", "subcategory": "kamera-drohnen"},
  "360-cam": {"department": "kamera", "subcategory": "kamera-kameras"},
  "led-panel": {"department": "licht", "subcategory": "licht-led"},
  "fresnel": {"department": "licht", "subcategory": "licht-fresnel"},
  "hmi": {"department": "licht", "subcategory": "licht-quellen"},
  "tungsten": {"department": "licht", "subcategory": "licht-quellen"},
  "light-tubes": {"department": "licht", "subcategory": "licht-quellen"},
  "bicolor-panel": {"department": "licht", "subcategory": "licht-quellen"},
  "softbox": {"department": "licht", "subcategory": "licht-softboxen"},
  "octa": {"department": "licht", "subcategory": "licht-former"},
  "diffusion": {"department": "licht", "subcategory": "licht-kontrolle"},
  "flags": {"department": "licht", "subcategory": "licht-kontrolle"},
  "grids": {"department": "licht", "subcategory": "licht-former"},
  "bounce": {"department": "licht", "subcategory": "licht-kontrolle"},
  "generator": {"department": "strom", "subcategory": "strom-generatoren"},
  "distro": {"department": "strom", "subcategory": "strom-verteiler"},
  "feeder-cable": {"department": "strom", "subcategory": "strom-kabel"},
  "powerstation": {"department": "strom", "subcategory": "strom-powerstations"},
  "dimmer": {"department": "licht", "subcategory": "licht-steuerung"},
  "light-rigging": {"department": "licht", "subcategory": "licht-stative"},
  "ceiling-mount": {"department": "licht", "subcategory": "licht-stative"},
  "light-stand": {"department": "licht", "subcategory": "licht-stative"},
  "overhead-frame": {"department": "licht", "subcategory": "licht-stative"},
  "neon": {"department": "licht", "subcategory": "licht-quellen"},
  "practical": {"department": "licht", "subcategory": "licht-quellen"},
  "strobe": {"department": "licht", "subcategory": "licht-quellen"},
  "effect-light": {"department": "licht", "subcategory": "licht-quellen"},
  "underwater-light": {"department": "licht", "subcategory": "licht-quellen"},
  "c-stand": {"department": "grip", "subcategory": "grip-hardware"},
  "sandbag": {"department": "grip", "subcategory": "grip-hardware"},
  "grip-stand": {"department": "grip", "subcategory": "grip-hardware"},
  "grip-pins": {"department": "grip", "subcategory": "grip-hardware"},
  "clamps": {"department": "grip", "subcategory": "grip-klemmen"},
  "dolly": {"department": "grip", "subcategory": "grip-dolly"},
  "dolly-track": {"department": "grip", "subcategory": "grip-schienen"},
  "slider": {"department": "grip", "subcategory": "grip-slider"},
  "giraffe": {"department": "grip", "subcategory": "grip-dolly"},
  "jib": {"department": "grip", "subcategory": "grip-kraene"},
  "techno-crane": {"department": "grip", "subcategory": "grip-kraene"},
  "cherry-picker": {"department": "grip", "subcategory": "grip-kraene"},
  "camera-car": {"department": "fahrzeuge", "subcategory": "fahrzeuge-kamera"},
  "truss": {"department": "grip", "subcategory": "grip-hardware"},
  "chain-hoist": {"department": "grip", "subcategory": "grip-hardware"},
  "safety-hardware": {"department": "grip", "subcategory": "grip-hardware"},
  "rails": {"department": "grip", "subcategory": "grip-hardware"},
  "shotgun-mic": {"department": "ton", "subcategory": "ton-richt"},
  "lavalier": {"department": "ton", "subcategory": "ton-ansteck"},
  "field-recorder": {"department": "ton", "subcategory": "ton-recorder"},
  "stereo-mic": {"department": "ton", "subcategory": "ton-mikrofone"},
  "wireless-set": {"department": "ton", "subcategory": "ton-funk"},
  "ifb": {"department": "ton", "subcategory": "ton-funk"},
  "intercom": {"department": "ton", "subcategory": "ton-funk"},
  "boom-pole": {"department": "ton", "subcategory": "ton-angeln"},
  "wind-protection": {"department": "ton", "subcategory": "ton-angeln"},
  "audio-cable": {"department": "ton", "subcategory": "ton-zubehoer"},
  "audio-mixer": {"department": "ton", "subcategory": "ton-mischpulte"},
  "headphones": {"department": "ton", "subcategory": "ton-kopfhoerer"},
  "alltagskleidung": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "historisch-frueh": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "historisch-spaet": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "viktorianisch": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "mittelalter": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "fantasy-scifi": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "uniform": {"department": "kostuem", "subcategory": "kostuem-uniformen"},
  "berufskleidung": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "schmuck": {"department": "kostuem", "subcategory": "kostuem-schmuck"},
  "taschen": {"department": "kostuem", "subcategory": "kostuem-accessoires"},
  "guertel-schuhe": {"department": "kostuem", "subcategory": "kostuem-accessoires"},
  "hut": {"department": "kostuem", "subcategory": "kostuem-huete"},
  "brille": {"department": "kostuem", "subcategory": "kostuem-brillen"},
  "stunt-kostuem": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "aged-kostuem": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "creature-kostuem": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "sport-kostuem": {"department": "kostuem", "subcategory": "kostuem-kleidung"},
  "makeup-kit": {"department": "maske", "subcategory": "maske-makeup"},
  "hd-makeup": {"department": "maske", "subcategory": "maske-makeup"},
  "airbrush": {"department": "maske", "subcategory": "maske-airbrush"},
  "latex": {"department": "maske", "subcategory": "maske-spezial"},
  "prosthetics": {"department": "maske", "subcategory": "maske-spezial"},
  "blood-fx": {"department": "maske", "subcategory": "maske-spezial"},
  "bald-cap": {"department": "maske", "subcategory": "maske-spezial"},
  "body-paint": {"department": "maske", "subcategory": "maske-spezial"},
  "peruecke": {"department": "maske", "subcategory": "maske-peruecken"},
  "extensions": {"department": "maske", "subcategory": "maske-peruecken"},
  "styling-tools": {"department": "maske", "subcategory": "maske-haar"},
  "fake-haar": {"department": "maske", "subcategory": "maske-peruecken"},
  "sofa": {"department": "requisiten", "subcategory": "requisiten-sofas"},
  "tisch": {"department": "requisiten", "subcategory": "requisiten-tische"},
  "bett": {"department": "requisiten", "subcategory": "requisiten-betten"},
  "bueromoebel": {"department": "requisiten", "subcategory": "requisiten-moebel"},
  "regal": {"department": "requisiten", "subcategory": "requisiten-regale"},
  "stuhl": {"department": "requisiten", "subcategory": "requisiten-stuehle"},
  "bilder-spiegel": {"department": "requisiten", "subcategory": "requisiten-deko"},
  "lampen": {"department": "requisiten", "subcategory": "requisiten-lampen"},
  "vorhaenge": {"department": "requisiten", "subcategory": "requisiten-vorhaenge"},
  "deko-objekte": {"department": "requisiten", "subcategory": "requisiten-deko"},
  "teppich": {"department": "requisiten", "subcategory": "requisiten-teppiche"},
  "kueche": {"department": "requisiten", "subcategory": "requisiten-hand"},
  "werkzeug": {"department": "requisiten", "subcategory": "requisiten-werkzeug"},
  "buroartikel": {"department": "requisiten", "subcategory": "requisiten-hand"},
  "spielzeug": {"department": "requisiten", "subcategory": "requisiten-spielzeug"},
  "buecher-period": {"department": "requisiten", "subcategory": "requisiten-buecher"},
  "waffen-fake": {"department": "requisiten", "subcategory": "requisiten-historisch"},
  "filmgeld": {"department": "requisiten", "subcategory": "requisiten-filmgeld"},
  "dokumente": {"department": "requisiten", "subcategory": "requisiten-dokumente"},
  "medical-props": {"department": "requisiten", "subcategory": "requisiten-historisch"},
  "militaer-props": {"department": "requisiten", "subcategory": "requisiten-historisch"},
  "tv-prop": {"department": "requisiten", "subcategory": "requisiten-fernseher"},
  "computer-prop": {"department": "requisiten", "subcategory": "requisiten-computer"},
  "phone-prop": {"department": "requisiten", "subcategory": "requisiten-telefone"},
  "vintage-elektronik": {"department": "requisiten", "subcategory": "requisiten-hand"},
  "fake-food": {"department": "requisiten", "subcategory": "requisiten-essen"},
  "catering-props": {"department": "requisiten", "subcategory": "requisiten-hand"},
  "flaschen": {"department": "requisiten", "subcategory": "requisiten-hand"},
  "wall-flat": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "floor-system": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "doorset": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "column": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "texture": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "paint": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "wallpaper": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "floor-vinyl": {"department": "requisiten", "subcategory": "requisiten-kulissen"},
  "pflanzen": {"department": "requisiten", "subcategory": "requisiten-pflanzen"},
  "baeume": {"department": "requisiten", "subcategory": "requisiten-pflanzen"},
  "blumen": {"department": "requisiten", "subcategory": "requisiten-pflanzen"},
  "moos-erde": {"department": "requisiten", "subcategory": "requisiten-deko"},
  "oldtimer": {"department": "fahrzeuge", "subcategory": "fahrzeuge-oldtimer"},
  "classic-car": {"department": "fahrzeuge", "subcategory": "fahrzeuge-oldtimer"},
  "moderne-pkw": {"department": "fahrzeuge", "subcategory": "fahrzeuge-pkw"},
  "luxus-fahr": {"department": "fahrzeuge", "subcategory": "fahrzeuge-luxus"},
  "sportwagen": {"department": "fahrzeuge", "subcategory": "fahrzeuge-sportwagen"},
  "polizei-fahr": {"department": "fahrzeuge", "subcategory": "fahrzeuge-polizei"},
  "ambulance": {"department": "fahrzeuge", "subcategory": "fahrzeuge-bild"},
  "militaer-fahr": {"department": "fahrzeuge", "subcategory": "fahrzeuge-bild"},
  "truck": {"department": "fahrzeuge", "subcategory": "fahrzeuge-lkw"},
  "motorrad": {"department": "fahrzeuge", "subcategory": "fahrzeuge-motorraeder"},
  "bus": {"department": "fahrzeuge", "subcategory": "fahrzeuge-busse"},
  "stunt-car": {"department": "fahrzeuge", "subcategory": "fahrzeuge-stunt"},
  "rig-car": {"department": "fahrzeuge", "subcategory": "fahrzeuge-kamera"},
  "auto-transporter": {"department": "fahrzeuge", "subcategory": "fahrzeuge-bild"},
  "smoke-machine": {"department": "sfx", "subcategory": "sfx-nebel"},
  "haze-machine": {"department": "sfx", "subcategory": "sfx-nebel"},
  "wind-machine": {"department": "sfx", "subcategory": "sfx-wind"},
  "weather-fx": {"department": "sfx", "subcategory": "sfx-wetter"},
  "rain-head": {"department": "sfx", "subcategory": "sfx-regen"},
  "water-pump": {"department": "sfx", "subcategory": "sfx-wetter"},
  "fog-nozzle": {"department": "sfx", "subcategory": "sfx-wetter"},
  "edit-workstation": {"department": "video", "subcategory": "video-speicher"},
  "storage": {"department": "video", "subcategory": "video-speicher"},
  "edit-license": {"department": "video", "subcategory": "video-speicher"},
  "davinci-panel": {"department": "video", "subcategory": "video-farbe"},
  "ref-monitor": {"department": "video", "subcategory": "video-farbe"},
  "hdr-monitor": {"department": "video", "subcategory": "video-farbe"},
  "greenscreen": {"department": "studio", "subcategory": "studio-chroma"},
  "bluescreen": {"department": "studio", "subcategory": "studio-chroma"},
  "backdrop-papier": {"department": "studio", "subcategory": "studio-hintergrund"},
  "backdrop-muslin": {"department": "studio", "subcategory": "studio-hintergrund"},
  "fotoequipment": {"department": "kamera", "subcategory": "kamera-kameras"},
  "studioblitz": {"department": "licht", "subcategory": "licht-quellen"},
  "foto-modifier": {"department": "licht", "subcategory": "licht-former"},
  "backdrops": {"department": "studio", "subcategory": "studio-hintergrund"},
  "content-sets": {"department": "studio", "subcategory": "studio-pakete"},
  "walkie": {"department": "produktion", "subcategory": "produktion-funk"},
  "zelt": {"department": "produktion", "subcategory": "produktion-zelte"},
  "set-moebel": {"department": "produktion", "subcategory": "produktion-setmoebel"},
  "pa-system": {"department": "ton", "subcategory": "ton-abhoere"},
  "catering-equip": {"department": "catering", "subcategory": "catering-kuechen"},
  "hard-case": {"department": "produktion", "subcategory": "produktion-cases"},
  "soft-bag": {"department": "produktion", "subcategory": "produktion-cases"},
  "cart": {"department": "produktion", "subcategory": "produktion-wagen"},
  "sprinter": {"department": "fahrzeuge", "subcategory": "fahrzeuge-transporter"},
  "Produktionsfahrzeug": {"department": "fahrzeuge", "subcategory": null},
  "Fotoequipment": {"department": "kamera", "subcategory": null},
  "Backdrops": {"department": "studio", "subcategory": null},
  "Content Sets": {"department": "studio", "subcategory": null},
  "virtual-production": {"department": "studio", "subcategory": null},
  "Virtual Production": {"department": "studio", "subcategory": null},
  "led-wall": {"department": "studio", "subcategory": "studio-led"},
  "led-finepitch": {"department": "studio", "subcategory": "studio-led"},
  "curved-led": {"department": "studio", "subcategory": "studio-led"},
  "cam-tracking": {"department": "studio", "subcategory": "studio-tracking"},
  "unreal-rig": {"department": "studio", "subcategory": null},
  "mocap": {"department": "studio", "subcategory": null},
  "greenscreen-vp": {"department": "studio", "subcategory": "studio-chroma"},
  "confetti": {"department": "sfx", "subcategory": null},
  "co2-jet": {"department": "sfx", "subcategory": null},
  "pyro": {"department": "sfx", "subcategory": null},
};
const normalize = (value: string) => value.normalize("NFKC").trim().toLocaleLowerCase("de");
const canonical = new Map(DEPARTMENTS.flatMap(department =>
  department.groups.map(group => [group.id, {department: department.id, subcategory: group.id}] as const)));
const aliases = new Map(Object.entries(LEGACY_ALIASES).map(([key,value])=>[normalize(key),value]));
export function marketplaceCategory(value: unknown, type?: string) {
  if(typeof value!=="string")return null;
  // Some historical labels were department headings, while their lower-case
  // IDs identified a specific group. Keep exact stored values authoritative.
  const result=canonical.get(value) ?? (Object.hasOwn(LEGACY_ALIASES, value)
    ? LEGACY_ALIASES[value] : aliases.get(normalize(value))) ?? null;
  if(result && type && ((type==="vehicle") !== (result.department==="fahrzeuge"))) return null;
  return result;
}
// The production form offers different subtype hints from on-screen vehicles.
const productionVehicles = new Set(["fahrzeuge-produktion", "fahrzeuge-technik", "fahrzeuge-garderobe",
  "fahrzeuge-catering", "fahrzeuge-anhaenger", "fahrzeuge-kamera", "fahrzeuge-transporter"]);
export function isProductionVehicle(category: string) {
  return category === "Produktionsfahrzeug" || productionVehicles.has(marketplaceCategory(category)?.subcategory ?? "");
}

/** Keep the long props and vehicle lists navigable in a native select.
 * Only split out families with multiple specific choices. */
export function marketplaceOptionSections(department: MarketplaceDept) {
  const families = new Map<string, MarketplaceGroup[]>();
  for (const group of department.groups) {
    if (!group.family) continue;
    const entries = families.get(group.family) ?? [];
    entries.push(group);
    families.set(group.family, entries);
  }
  const grouped = new Set([...families].filter(([,children]) => children.length >= 3).map(([id]) => id));
  const sections = department.groups.filter(group => grouped.has(group.id))
    .map(group => ({ id: group.id, groups: [...families.get(group.id)!, group] }));
  const rest = department.groups.filter(group => !grouped.has(group.family ?? group.id));
  if (rest.length) sections.push({ id: department.id, groups: rest });
  return sections;
}

export function deptValues(dept: MarketplaceDept): string[] { return [...dept.groups.map(g=>g.id),...Object.keys(LEGACY_ALIASES).filter(v=>LEGACY_ALIASES[v].department===dept.id)]; }
export function groupValues(group: MarketplaceGroup): string[] { return [group.id,...Object.keys(LEGACY_ALIASES).filter(v=>LEGACY_ALIASES[v].subcategory===group.id)]; }
export function findDept(value:string) {const mapped=marketplaceCategory(value);return DEPARTMENTS.find(d=>d.id===mapped?.department);}
export const ALL_VALUES = DEPARTMENTS.flatMap(deptValues);
export function localizedMarketplaceDepartments(t:(key:string)=>string):MarketplaceDept[] {return DEPARTMENTS.map(d=>({...d,label:t(`categories.${d.id}`),groups:d.groups.map(g=>({...g,label:t(`subcategories.${g.id}`),items:g.items.map(i=>({...i,label:t(`subcategories.${g.id}`)}))}))}));}
/** Public read matching preserves legacy records. Writes keep marketplaceCategory(category,type) strict. */
export function marketplaceMatches(category:unknown,department:string|null,subcategory:string|null=null,type?:string) {
 if(type&&type!=='prop'&&type!=='vehicle')return false;
 const resolved=marketplaceCategory(category);
 if(department==='__other')return marketplaceBrowseSection(category,type)==='__other';
 if(department==='fahrzeuge'&&!subcategory)return type==='vehicle'||resolved?.department==='fahrzeuge';
 return (!department || resolved?.department===department) && (!subcategory || resolved?.subcategory===subcategory);
}
export function marketplaceSearchTerms(category:string):string {const resolved=marketplaceCategory(category);const d=DEPARTMENTS.find(d=>d.id===resolved?.department);return [category,d?.label,d?.groups.find(g=>g.id===resolved?.subcategory)?.label,...Object.entries(SEARCH_SYNONYMS).filter(([,values])=>values.some(v=>{const r=marketplaceCategory(v);return r?.subcategory && r.subcategory===resolved?.subcategory;})).map(([key])=>key)].filter(Boolean).join(' ');}
export const SEARCH_SYNONYMS: Record<string, string[]> = {
  "medical-dummy": ["stunts-requisiten"],
  "reanimationspuppe": ["stunts-requisiten"],
  "rettungsdummy": ["stunts-requisiten"],
  "kasack": ["kostuem-kleidung"],
  "arztkittel": ["kostuem-kleidung"],
  "scrubs": ["kostuem-kleidung"],
  "ventilator": ["medizin-op-intensiv"],
  "beatmungsger\u00e4t": ["medizin-op-intensiv"],
  "labor": ["medizin-labor-zahnarzt"],
  "zahnarzt": ["medizin-labor-zahnarzt"],
  "gehilfe": ["medizin-mobilitaet"],
  "trage": ["medizin-mobilitaet"],
  "wheelchair": ["medizin-mobilitaet"],
  "rollstuhl": ["medizin-mobilitaet"],
  "hospital": ["medizin-moebel", "medizin-betten", "medizin-op-intensiv", "medical-props"],
  "krankenbett": ["medizin-betten"],
  "ekg": ["medizin-diagnostik"],
  "ecg": ["medizin-diagnostik"],
  "desfibrilador": ["medizin-diagnostik"],
  "defibrillateur": ["medizin-diagnostik"],
  "defibrillator": ["medizin-diagnostik"],
  "ambulance": ["fahrzeuge-rtw", "fahrzeuge-ktw", "fahrzeuge-nef", "fahrzeuge-naw", "fahrzeuge-itw", "ambulance"],
  "ambul\u00e2ncia": ["fahrzeuge-rtw", "fahrzeuge-ktw", "fahrzeuge-nef", "fahrzeuge-naw", "fahrzeuge-itw", "ambulance"],
  "ambulancia": ["fahrzeuge-rtw", "fahrzeuge-ktw", "fahrzeuge-nef", "fahrzeuge-naw", "fahrzeuge-itw", "ambulance"],
  "notarzt": ["fahrzeuge-nef", "fahrzeuge-naw"],
  "rettungswagen": ["fahrzeuge-rtw", "ambulance"],
  "medical": ["medizin-moebel", "medizin-betten", "medizin-mobilitaet", "medizin-op-intensiv", "medizin-diagnostik", "medizin-labor-zahnarzt", "medizin-instrumente", "medical-props"],
  "medizin": ["medizin-moebel", "medizin-betten", "medizin-mobilitaet", "medizin-op-intensiv", "medizin-diagnostik", "medizin-labor-zahnarzt", "medizin-instrumente", "medical-props"],
  "stunt": ["stunts"],
  "stunts": ["stunts"],
  "dublê": ["stunts", "dienstleistungen-stunts"],
  "dublês": ["stunts", "dienstleistungen-stunts"],
  "cascades": ["stunts", "dienstleistungen-stunts"],
  "dobles": ["stunts", "dienstleistungen-stunts"],
  "action": ["stunts"],
  "crashmat": ["stunts-matten"],
  "crashmats": ["stunts-matten"],
  "fallmatte": ["stunts-matten"],
  "airbag": ["stunts-airbags"],
  "airbags": ["stunts-airbags"],
  "harness": ["stunts-rigging"],
  "protektoren": ["stunts-schutz"],
  "breakaway": ["stunts-requisiten"],
  "foam": ["stunts-requisiten"],
  "utilería": ["requisiten"],
  "adereços": ["requisiten"],
  "acervo": ["requisiten", "kostuem"],
  "figurinos": ["kostuem"],
  "fixer": ["dienstleistungen-produktion"],
  "scouting": ["dienstleistungen-locations"],
  "subtitulos": ["dienstleistungen-barrierefreiheit"],
  "legendagem": ["dienstleistungen-barrierefreiheit"],
  "kameramann": ["dienstleistungen-kamera"],
  "kamerafrau": ["dienstleistungen-kamera"],
  "kameraoperator": ["dienstleistungen-kamera"],
  "steadicam-operator": ["dienstleistungen-kamera"],
  "stady": ["dienstleistungen-kamera"],
  "steadycam": ["dienstleistungen-kamera"],
  "steadicam": ["dienstleistungen-kamera"],
  "operator": ["dienstleistungen-kamera", "dienstleistungen-licht", "dienstleistungen-ton"],
  "operater": ["dienstleistungen-kamera", "dienstleistungen-licht", "dienstleistungen-ton"],
  "pult": ["dienstleistungen-licht"],
  "pultoperator": ["dienstleistungen-licht"],
  "pultoperater": ["dienstleistungen-licht"],
  "beleuchter": ["dienstleistungen-licht"],
  "oberbeleuchter": ["dienstleistungen-licht"],
  "gaffer": ["dienstleistungen-licht"],
  "tonmeister": ["dienstleistungen-ton"],
  "tonassistenz": ["dienstleistungen-ton"],
  "maskenbildner": ["dienstleistungen-kostuem-maske"],
  "schneider": ["dienstleistungen-kostuem-maske"],
  "kostumbildner": ["dienstleistungen-kostuem-maske"],
  "handwerker": ["dienstleistungen-handwerk"],
  "schreiner": ["dienstleistungen-handwerk"],
  "tischler": ["dienstleistungen-handwerk"],
  "setbau": ["dienstleistungen-handwerk"],
  "fahrer": ["dienstleistungen-produktion"],
  "produktionsleitung": ["dienstleistungen-produktion"],
  "crew": ["dienstleistungen-produktion", "dienstleistungen-catering"],
  "cutter": ["dienstleistungen-postproduktion"],
  "editor": ["dienstleistungen-postproduktion"],
  "colorist": ["dienstleistungen-postproduktion"],
  "koch": ["dienstleistungen-catering"],
  "craft": ["dienstleistungen-catering"],
  // Küche / Essen
  löffel:        ["kueche"],
  gabel:         ["kueche"],
  messer:        ["kueche"],
  teller:        ["catering-props", "kueche"],
  schüssel:      ["catering-props", "kueche"],
  glas:          ["flaschen"],
  flasche:       ["flaschen"],
  besteck:       ["requisiten-geschirr","catering-besteck"],
  geschirr:      ["requisiten-geschirr", "catering-props", "kueche"],
  topf:          ["kueche"],
  pfanne:        ["kueche"],
  // Möbel
  objektiv:      ["kamera-objektive"],
  objektive:     ["kamera-objektive"],
  couch:         ["sofa", "requisiten-sofas"],
  möbel:         ["requisiten-moebel"],
  furniture:     ["requisiten-moebel"],
  mobilier:      ["requisiten-moebel"],
  moebel:        ["requisiten-moebel"],
  sofa:          ["sofa", "requisiten-sofas"],
  sessel:        ["requisiten-sessel"],
  stuhl:         ["stuhl", "requisiten-stuehle"],
  chair:         ["requisiten-stuehle"],
  armchair:      ["requisiten-sessel"],
  table:         ["requisiten-tische"],
  tisch:         ["tisch", "requisiten-tische"],
  bett:          ["bett", "requisiten-betten"],
  kommode:       ["requisiten-kommoden"],
  sitzbank:      ["requisiten-baenke"],
  schrank:       ["requisiten-schraenke"],
  regal:         ["regal"],
  couchtisch:    ["tisch"],
  esstisch:      ["tisch"],
  schreibtisch:  ["requisiten-schreibtische"],
  // Licht / Deko
  lampe:         ["lampen", "practical"],
  leuchte:       ["lampen"],
  licht:         ["lampen"],
  spiegel:       ["bilder-spiegel"],
  bild:          ["bilder-spiegel"],
  teppich:       ["teppich"],
  vorhang:       ["vorhaenge"],
  // Elektronik
  telefon:       ["phone-prop"],
  handy:         ["phone-prop"],
  festnetz:      ["phone-prop"],
  computer:      ["computer-prop"],
  laptop:        ["computer-prop"],
  monitor:       ["computer-prop", "onset-monitor"],
  fernseher:     ["tv-prop"],
  tv:            ["tv-prop"],
  radio:         ["vintage-elektronik"],
  // Fahrzeuge
  auto:          ["fahrzeuge-pkw", "fahrzeuge-oldtimer", "fahrzeuge-sportwagen", "fahrzeuge-gelaende", "fahrzeuge-luxus", "fahrzeuge-cabrios", "moderne-pkw", "oldtimer", "classic-car"],
  pkw:           ["fahrzeuge-pkw"],
  car:           ["fahrzeuge-pkw"],
  motorcycle:    ["fahrzeuge-motorraeder"],
  van:           ["fahrzeuge-transporter"],
  wagen:         ["oldtimer", "classic-car"],
  fahrzeug:      ["bild-fahrzeug", "oldtimer"],
  oldtimer:      ["oldtimer"],
  sportwagen:    ["sportwagen"],
  motorrad:      ["motorrad","fahrzeuge-motorraeder"],
  panzer:        ["militaer-fahr"],
  lkw:           ["truck"],
  bus:           ["bus"],
  krankenwagen: ["ambulance", "fahrzeuge-rtw", "fahrzeuge-ktw", "fahrzeuge-naw", "fahrzeuge-itw"],
  feuerwehr:     ["fahrzeuge-feuerwehr"],
  polizei:       ["polizei-fahr", "fahrzeuge-polizei"],
  fahrrad:       ["fahrzeuge-fahrraeder"],
  bicycle:       ["fahrzeuge-fahrraeder"],
  suv:           ["fahrzeuge-gelaende"],
  roller:        ["fahrzeuge-roller"],
  cabrio:        ["fahrzeuge-cabrios"],
  // Militär
  waffe:         ["waffen-fake"],
  pistole:       ["waffen-fake"],
  gewehr:        ["waffen-fake"],
  schwert:       ["waffen-fake"],
  uniform:       ["uniform"],
  militär:       ["militaer-props", "militaer-fahr"],
  soldat:        ["militaer-props", "uniform"],
  // Medizin
  arzt: ["medical-props", "medizin-moebel", "medizin-diagnostik", "medizin-instrumente"],
  krankenhaus: ["medical-props", "medizin-moebel", "medizin-betten", "medizin-op-intensiv", "medizin-diagnostik"],
  spritze: ["medical-props", "medizin-instrumente"],
  // Kostüm
  kostüm:        ["alltagskleidung", "historisch-frueh"],
  kleid:         ["alltagskleidung"],
  anzug:         ["alltagskleidung"],
  hut:           ["hut", "kostuem-huete"],
  schmuck:       ["schmuck"],
  // Kamera / Licht-Equipment (Leihgeräte)
  kamera:        ["arri", "red", "sony-cinema", "blackmagic", "dslr"],
  stativ:        ["tripod"],
  scheinwerfer:  ["led-panel", "fresnel", "hmi"],
  dmx: ["licht-steuerung", "licht-signal"],
  node: ["licht-signal"],
  gateway: ["licht-signal"],
  splitter: ["licht-signal", "video-signal"],
  unterwäsche: ["kostuem-unterhosen"], unterhose: ["kostuem-unterhosen"], boxershorts: ["kostuem-unterhosen"],
  jacket: ["kostuem-jacken"], veste: ["kostuem-jacken"], mantel: ["kostuem-maentel"], rock: ["kostuem-roecke"],
  mütze: ["kostuem-huete"], lens: ["kamera-objektive"], mattebox: ["kamera-matteboxen"],
  garderobenständer: ["kostuem-staender"],
  clothingrail: ["kostuem-staender"],
  maskenstuhl: ["maske-stuehle"],
  catering: ["catering-kuechen", "dienstleistungen-catering"],
};

/** Candidate stored values for search, using explicit aliases plus translated display terms. */
export function marketplaceSearchCategories(query:string,t?:(key:string)=>string):string[] {
 const text=normalize(query);if(text.length<2)return [];
 const words=text.match(/[\p{L}\p{N}_-]+/gu)??[];if(!words.length)return [];
 const addGroup=(values:Set<string>,department:MarketplaceDept,group:MarketplaceGroup)=>{
  groupValues(group).forEach(value=>values.add(value));
  // Broader searches include specific items, never the other way around.
  for(const child of department.groups)if(child.family===group.id)groupValues(child).forEach(value=>values.add(value));
 };
 const addResolved=(values:Set<string>,resolved:ReturnType<typeof marketplaceCategory>)=>{
  if(!resolved)return;
  const department=DEPARTMENTS.find(d=>d.id===resolved.department);
  if(resolved.subcategory){const group=department?.groups.find(g=>g.id===resolved.subcategory);if(department && group)addGroup(values,department,group);}
  else if(department)deptValues(department).forEach(v=>values.add(v));
 };
 // A complete declared legacy alias covers its whole phrase without guessing from individual words.
 const exact=marketplaceCategory(query);
 if(words.length>1&&exact){const values=new Set<string>();addResolved(values,exact);return [...values];}
 const direct=new Set<string>();
 for(const department of DEPARTMENTS)for(const group of department.groups) {
  if (group.family && (normalize(group.label)===text || (t && normalize(t(`subcategories.${group.id}`))===text))) {
   addGroup(direct,department,group);
  }
 }
 if(direct.size)return [...direct];
 const candidates=(word:string)=>{
  const values=new Set<string>();
  const explicit=marketplaceCategory(word);
  addResolved(values,explicit);
  const related=Object.prototype.hasOwnProperty.call(SEARCH_SYNONYMS, word) ? SEARCH_SYNONYMS[word] : [];
  for(const value of related){const resolved=marketplaceCategory(value);if(resolved)addResolved(values,resolved);else values.add(value);}
  // Exact object names should not pull in siblings via a substring (Tisch → praktisch,
  // Auto → Auto-Transporter). Keep every explicitly declared synonym.
  if (explicit?.subcategory || (related.length && related.every(value => marketplaceCategory(value)?.subcategory))) return values;
  for(const [alias,resolved]of Object.entries(LEGACY_ALIASES))if(normalize(alias).includes(word))addResolved(values,resolved);
  for(const department of DEPARTMENTS){
   const label=t?.(`categories.${department.id}`)??department.label;
   if(normalize(label).includes(word)||normalize(department.label).includes(word))deptValues(department).forEach(v=>values.add(v));
   for(const group of department.groups){const label=t?.(`subcategories.${group.id}`)??group.label;if(normalize(label).includes(word)||normalize(group.label).includes(word)||group.id.includes(word))addGroup(values,department,group);}
  }
  return values;
 };
 // Every word must be covered by the same category's aliases or parent/child labels.
 const sets=words.map(candidates);
 return [...sets[0]].filter(value=>sets.every(set=>set.has(value)));
}

// Only the overview rows use this order. Keep the catalogue order for all remaining departments.
export const MARKETPLACE_SECTION_ORDER = [...new Set([
  "kamera", "kostuem", "requisiten", "licht", "fahrzeuge", "ton",
  "maske", "dienstleistungen", "grip", "stunts", "catering",
  ...DEPARTMENTS.map(row => row.id), "__other",
])];

/** Retain old single-category links. Combined links contain only catalogue IDs. */
export function marketplaceDepartmentIds(value: string | null): string[] | null {
  if (!value) return [];
  const parts = value.includes(",") ? value.split(",") : [marketplaceCategory(value)?.department ?? value];
  if (parts.some(id => !MARKETPLACE_SECTION_ORDER.includes(id))) return null;
  return [...new Set(parts)];
}

const browseDepartmentsByValue = new Map(DEPARTMENTS.flatMap(department => deptValues(department).map(value => [value, department.id] as const)));
/** Match the public database's exact category predicates. Unsupported legacy spellings remain discoverable under Other. */
export function marketplaceBrowseSection(category: unknown, type?: string): string {
  return type === "vehicle" ? "fahrzeuge" : typeof category === "string" ? browseDepartmentsByValue.get(category) ?? "__other" : "__other";
}
/** Quote only PostgREST delimiters, keeping the fallback URL below proxy request-line limits. */
export function marketplaceFilterValues(values: readonly string[]): string {
  return values.map(value => /[(),."\\]/.test(value) ? JSON.stringify(value) : value).join(",");
}

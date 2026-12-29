/** Deterministic aliases for common French rental exports. No AI or fuzzy guesses. */
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&amp;/g, '&').replace(/[’]/g, "'").trim();
// Exact leaf names in common supplier files. Conflicting paths need a
// review instead of letting the order of the rules decide the category.
const itemLabels: Record<string, string[]> = {
  "requisiten-stuehle": ["Stühle", "Chairs", "Chaises", "Stuhl", "Chair", "Chaise"],
  "requisiten-sessel": ["Sessel", "Armchairs", "Fauteuils", "Armchair", "Fauteuil"],
  "requisiten-sofas": ["Sofas", "Canapés", "Sofa", "Couch", "Couches", "Canapé"],
  "requisiten-baenke": ["Sitzbänke", "Benches", "Bancs"],
  "requisiten-tische": ["Tische", "Tables", "Tisch", "Table"],
  "requisiten-schreibtische": ["Schreibtische", "Desks", "Bureaux", "Schreibtisch", "Desk"],
  "requisiten-schraenke": ["Schränke", "Cabinets & wardrobes", "Placards et armoires", "Schrank", "Wardrobes", "Armoires"],
  "requisiten-kommoden": ["Kommoden", "Chests of drawers", "Commodes"],
  "requisiten-regale": ["Regale", "Shelving", "Étagères", "Regal", "Shelves"],
  "requisiten-betten": ["Betten", "Beds", "Lits", "Bett", "Bed", "Lit"],
  "requisiten-lampen": ["Wohnraumleuchten", "Household lamps", "Lampes d’intérieur"],
  "requisiten-spiegel": ["Wandspiegel", "Wall mirrors", "Miroirs muraux"],
  "requisiten-bilder": ["Bilder & Rahmen", "Pictures & frames", "Tableaux et cadres"],
  "requisiten-teppiche": ["Teppiche", "Rugs", "Tapis"],
  "requisiten-vorhaenge": ["Vorhänge", "Curtains", "Rideaux"],
  "requisiten-pflanzen": ["Pflanzen & Blumen", "Plants & flowers", "Plantes et fleurs"],
  "requisiten-geschirr": ["Geschirr & Besteck", "Tableware & cutlery", "Vaisselle et couverts"],
  "requisiten-kueche": ["Küchengeräte", "Kitchen appliances", "Appareils de cuisine"],
  "requisiten-essen": ["Lebensmittelattrappen", "Fake food", "Aliments factices"],
  "requisiten-telefone": ["Telefone & Handys", "Phones & mobiles", "Téléphones fixes et portables"],
  "requisiten-computer": ["Computer (prop)", "Computers (prop)", "Ordinateurs (prop)"],
  "requisiten-fernseher": ["Fernseher (prop)", "Televisions (prop)", "Téléviseurs (prop)"],
  "requisiten-buecher": ["Bücher & Zeitschriften", "Books & magazines", "Livres et magazines"],
  "requisiten-spielzeug": ["Spielzeug", "Toys", "Jouets"],
  "requisiten-werkzeug": ["Handwerkzeuge", "Hand tools", "Outils à main"],
  "requisiten-filmgeld": ["Filmgeld", "Prop money", "Monnaie de cinéma"],
  "requisiten-dokumente": ["Dokumente", "Documents"],
  "fahrzeuge-pkw": ["Autos", "Cars", "Voitures", "PKW", "Auto", "Car", "Voiture"],
  "fahrzeuge-oldtimer": ["Oldtimer", "Classic cars", "Voitures de collection", "Classic car", "Vintage cars", "Vintage car", "Voiture de collection"],
  "fahrzeuge-sportwagen": ["Sportwagen", "Sports cars", "Voitures de sport"],
  "fahrzeuge-luxus": ["Luxusautos", "Luxury cars", "Voitures de luxe"],
  "fahrzeuge-gelaende": ["Geländewagen & SUVs", "Off-road vehicles & SUVs", "Tout-terrain et SUV", "SUV", "SUVs", "Geländewagen"],
  "fahrzeuge-cabrios": ["Cabrios", "Convertibles", "Cabriolets"],
  "fahrzeuge-motorraeder": ["Motorräder", "Motorcycles", "Motos", "Motorrad", "Motorcycle", "Moto"],
  "fahrzeuge-fahrraeder": ["Fahrräder", "Bicycles", "Vélos", "Fahrrad", "Bicycle", "Vélo"],
  "fahrzeuge-roller": ["Motorroller", "Motor scooters", "Scooters"],
  "fahrzeuge-busse": ["Busse", "Buses", "Bus"],
  "fahrzeuge-lkw": ["Lastwagen", "Trucks", "Camions", "LKW", "Truck", "Camion"],
  "fahrzeuge-transporter": ["Transporter", "Vans", "Fourgonnettes"],
  "fahrzeuge-wohnmobile": ["Wohnmobile", "Motorhomes", "Camping-cars"],
  "fahrzeuge-polizei": ["Polizeifahrzeuge", "Police vehicles", "Véhicules de police"],
  "fahrzeuge-feuerwehr": ["Feuerwehrfahrzeuge", "Fire engines", "Camions de pompiers"],
  "fahrzeuge-boote": ["Boote", "Boats", "Bateaux", "Boot", "Boat", "Bateau"],
  "fahrzeuge-kamera": ["Kamerafahrzeuge", "Camera cars", "Voitures de travelling"],
  "fahrzeuge-stunt": ["Stuntfahrzeuge", "Stunt vehicles", "Véhicules de cascade"],
  "licht-led": ["LED-Panels", "LED panels", "Panneaux LED"],
  "licht-roehren": ["LED-Röhren", "LED tubes", "Tubes LED"],
  "licht-fresnel": ["Fresnel-Scheinwerfer", "Fresnel lights", "Projecteurs Fresnel"],
  "licht-softboxen": ["Softboxen", "Softboxes", "Boîtes à lumière"],
  "licht-reflektoren": ["Reflektoren", "Reflectors", "Réflecteurs"],
  "strom-ladegeraete": ["Ladegeräte", "Chargers", "Chargeurs"],
  "strom-powerstations": ["Powerstations", "Portable power stations", "Stations d’énergie portables", "Power station"],
  "strom-adapter": ["Stromadapter", "Power adapters", "Adaptateurs secteur"],
  "kamera-objektive": ["Objektive", "Lenses", "Objectifs"],
  "kamera-filter": ["Kamerafilter", "Camera filters", "Filtres pour caméra"],
  "kamera-drohnen": ["Kameradrohnen", "Camera drones", "Drones de prise de vues", "Drone DJI", "Les drones", "Drones", "Drohnen"],
  "kamera-akkus": ["Kameraakkus", "Camera batteries", "Batteries de caméra", "Batterie caméra"],
  "kamera-koepfe": ["Stativköpfe", "Tripod heads", "Têtes de trépied"],
  "grip-schienen": ["Dollyschienen", "Dolly tracks", "Rails de travelling"],
  "grip-remote": ["Ferngesteuerte Kameraköpfe", "Remote heads", "Têtes télécommandées"],
  "grip-klemmen": ["Klemmen", "Clamps", "Pinces de fixation"],
  "ton-ansteck": ["Ansteckmikrofone", "Lavalier microphones", "Micros-cravates", "Micro cravate"],
  "ton-richt": ["Richtmikrofone", "Shotgun microphones", "Micros canon"],
  "ton-mischpulte": ["Tonmischpulte", "Audio mixers", "Consoles de mixage audio"],
  "ton-kopfhoerer": ["Kopfhörer", "Headphones", "Casques audio"],
  "video-sucher": ["Sucher", "Viewfinders", "Viseurs"],
  "video-speichermedien": ["Festplatten & SSDs", "Hard drives & SSDs", "Disques durs et SSD"],
  "video-bildmischer": ["Bildmischer", "Video switchers", "Mélangeurs vidéo"],
  "kostuem-schmuck": ["Schmuck", "Jewellery", "Bijoux"],
  "kostuem-taschen": ["Handtaschen", "Handbags", "Sacs à main"],
  "kostuem-brillen": ["Brillen", "Eyeglasses", "Lunettes"],
  "kostuem-guertel": ["Gürtel", "Belts", "Ceintures"],
  "maske-baerte": ["Künstliche Bärte", "Fake beards", "Barbes postiches"],
  "maske-haarteile": ["Haarteile", "Hairpieces", "Postiches capillaires"],
  "maske-airbrush": ["Airbrush-Geräte", "Airbrush equipment", "Matériel d’aérographie"],
  "produktion-setmoebel": ["Setmöbel", "Set furniture", "Mobilier de plateau"],
  "produktion-absperrungen": ["Absperrungen", "Barriers", "Barrières"],
  "produktion-heizung": ["Heizgeräte", "Heaters", "Appareils de chauffage"],
  "catering-kaffee": ["Kaffeemaschinen", "Coffee machines", "Machines à café"],
  "catering-kuehlboxen": ["Kühlboxen", "Cool boxes", "Glacières"],
  "catering-besteck": ["Essbesteck", "Cutlery", "Couverts"],
  "stunts-seile": ["Stuntseile", "Stunt ropes", "Cordes de cascade"],
  "stunts-helme": ["Stunthelme", "Stunt helmets", "Casques de cascade"],
  "sfx-regen": ["Regenanlagen", "Rain systems", "Systèmes de pluie artificielle"],
  "sfx-schnee": ["Schneemaschinen", "Snow machines", "Machines à neige"],
  "studio-led": ["LED-Wände", "LED walls", "Murs LED"],
  "studio-tracking": ["Kameratracking", "Camera tracking", "Suivi de caméra"],
};
const itemIds = new Map<string, string>();
for (const [id, labels] of Object.entries(itemLabels)) {
 for (const label of labels) itemIds.set(fold(label), id);
}

const categoryRules: Array<[string, readonly string[]]> = [
 ['requisiten-hand', ['accessoire de scene - property']],
 ['produktion-funk', ['intercom & talkie', 'systeme de communication']],
 ['ton-funk', ['audioguide', 'audioguide & audiophone']],
 ['video-funkbild', ['transmission hf']],
 ['kamera-filter', ['filtre optique', 'filtres 4x4 et 4x6', 'lens filters', 'objektivfilter']],
 ['kamera-adapter', ['lens adapters', "bagues d'adaptation pour objectifs", 'objektivadapter']],
 ['kamera-matteboxen', ['matte box', 'matte boxes', 'matteboxen']],
 ['kostuem-jacken', ['jacken', 'jackets', 'vestes']],
 ['kostuem-maentel', ['mantel', 'manteaux', 'coats']],
 ['kostuem-unterhosen', ['unterhosen', 'underpants', 'culottes et slips']],
 ['kostuem-hosen', ['hosen', 'trousers', 'pantalons']],
 ['kostuem-kleider', ['kleider', 'dresses', 'robes']],
 ['kostuem-roecke', ['rocke', 'skirts', 'jupes']],
 ['kostuem-schuhe', ['schuhe', 'shoes', 'chaussures']],
 ['kostuem-hemden', ['hemden & blusen', 'shirts & blouses', 'chemises et chemisiers']],
 ['kostuem-shirts', ['t-shirts & tops', 't-shirts et hauts']],
 ['kostuem-pullover', ['pullover', 'sweaters', 'pulls']],
 ['kostuem-huete', ['hute & mutzen', 'hats & caps', 'chapeaux et casquettes']],
 ['kostuem-uniformen', ['uniformen', 'uniforms', 'uniformes']],
 ['kamera-medien', ['carte sd', 'film super 8']],
 ['strom-akkus', ['batterie sony', 'batterie profoto']],
 ['licht-stative', ['pied lumiere', 'pied & stand lumiere']],
 ['kamera-stative', ['trepied video', 'trepied photo', 'trepied voyage', 'trepied & tete pano']],
 ['grip-gimbal', ['stabilisateur', 'gimbal', 'stabilisateur motorise']],
 ['video-other', ['accessoire videoprojecteur', 'videoprojecteur']],
 ['video-speicher', ['tablette', 'tablettes & ipad', 'tablette android', 'ipad', 'imprimante photo', 'scanner photo', 'scanner film & diapo', 'scanner / gaveur']],
 ['ton-mikrofone', ['microphone']],
 ['licht-quellen', ['flash photo', 'flash studio', 'projecteur led', 'projecteur rgb', 'source de lumiere']],
 ['kamera-objektive', ['objectif photo', 'objectif photo et video', 'objectif video', 'objectif nikon (f)', 'objectif canon (ef)', 'objectif canon (rf)', 'objectif sony (e)', 'objectif nikon (z)', 'objectif fuji (x)', 'objectif panasonic (l)']],
 ['kamera-kameras', ['appareil photo', 'hybide photo & video', 'reflex numerique', 'reflex nikon', 'reflex canon', 'boitier video', 'camera video', 'camescope', "cameras d'action gopro & dji osmo action", 'camera 360°', 'camera 360° / 3d', 'camera 3d', 'camera tourelle ptz', 'camera osmo / luna', 'timelapse']],
 ['video-monitore', ['television', 'monitoring']],
 ['video-netzwerk', ['pack streaming']],
 ['kamera-pakete', ['pack photo', 'pack tournage', 'pack safari', 'pack voyage photo & video', 'pack ptz']],
];
const shopIds = new Map(categoryRules.flatMap(([id, labels]) => labels.map(label => [label, id] as const)));

// A comma inside a known catalogue heading is part of its name, not a
// separator between unrelated shop tags. Check the whole leaf first.
const compoundLabels = new Map([
 ['Klemmen, Rohre und Rigging-Hardware', 'grip-hardware'],
 ['Clamps, pipes and rigging hardware', 'grip-hardware'],
 ['Klemmen, buizen en riggingmateriaal', 'grip-hardware'],
 ['Pinces, tubes et matériel de machinerie', 'grip-hardware'],
 ['Schuhe, Hüte und Accessoires', 'kostuem-accessoires'],
 ['Shoes, hats and accessories', 'kostuem-accessoires'],
 ['Chaussures, chapeaux et accessoires', 'kostuem-accessoires'],
].map(([label, id]) => [fold(label), id] as const));

export function exportCategory(source: string, name: string): string | null {
 const normalized = fold(source);
 const lastPath = normalized.lastIndexOf('>') + 1;
 if (!normalized.slice(0, lastPath).includes(',')) {
  const heading = compoundLabels.get(normalized.slice(lastPath).trim());
  if (heading) return heading;
 }
 const paths = normalized.split(',').map(path => path.split('>').map(x => x.trim().replace(/^"|"$/g, '').trim()));
 const tokens = new Set(paths.flat());
 const title = fold(name);
 // A path runs from department to article. Independent shop tags must agree.
 // Preserve the established rules for files containing only legacy shop tags.
 const specific = paths.some(path => path.some(token => itemIds.has(token)));
 const matches = new Set<string>();
 if (specific) {
  for (const path of paths) {
   const leaf = path.at(-1)!;
   const match = itemIds.get(leaf) ?? shopIds.get(leaf);
   if (match) matches.add(match);
   else if (path.some(token => itemIds.has(token))) return null;
  }
  if (matches.size > 1) return null;
 }
 // Shop departments such as cars and drones can contain accessories. Never
 // override a reviewed canonical ID, which is handled by resolveCatalogCategory.
 const item = matches.values().next().value;
 if (!item || ['kamera-drohnen', 'kamera-kameras', 'fahrzeuge-pkw', 'licht-quellen', 'licht-led'].includes(item)) {
  if (/^batterie\b/.test(title)) return 'strom-akkus';
  if (/\b(car mounting system|vehicle rig)\b/.test(title)) return 'grip-fahrzeugrigs';
  if (/\b(disque dur|raid|ssd)\b/.test(title)) return 'video-speicher';
  if (/\b(casque de realite virtuelle)\b/.test(title)) return 'video-other';
 }
 if (item) return item;
 for (const [id, labels] of categoryRules) if (labels.some(label => tokens.has(label))) return id;
 if (tokens.has('non classe') && /\b(gimbal|stabilisateur)\b/.test(title)) return 'grip-gimbal';
 return null;
}
export function exportSaleCategory(source: string): boolean {
 return fold(source).split(/[,>]/).some(x => x.trim().replace(/^"|"$/g, '') === 'vente');
}

/** Deterministic aliases for common French rental exports. No AI or fuzzy guesses. */
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&amp;/g, '&').replace(/[’]/g, "'").trim();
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
 ['strom-akkus', ['power station', 'batterie camera', 'batterie sony', 'batterie profoto']],
 ['licht-stative', ['pied lumiere', 'pied & stand lumiere']],
 ['kamera-stative', ['trepied video', 'trepied photo', 'trepied voyage', 'trepied & tete pano']],
 ['grip-gimbal', ['stabilisateur', 'gimbal', 'stabilisateur motorise']],
 ['video-other', ['accessoire videoprojecteur', 'videoprojecteur']],
 ['video-speicher', ['tablette', 'tablettes & ipad', 'tablette android', 'ipad', 'imprimante photo', 'scanner photo', 'scanner film & diapo', 'scanner / gaveur']],
 ['ton-mikrofone', ['micro cravate', 'microphone']],
 ['licht-quellen', ['flash photo', 'flash studio', 'projecteur led', 'projecteur rgb', 'tubes led', 'source de lumiere']],
 ['kamera-objektive', ['objectif photo', 'objectif photo et video', 'objectif video', 'objectif nikon (f)', 'objectif canon (ef)', 'objectif canon (rf)', 'objectif sony (e)', 'objectif nikon (z)', 'objectif fuji (x)', 'objectif panasonic (l)']],
 ['kamera-kameras', ['appareil photo', 'hybide photo & video', 'reflex numerique', 'reflex nikon', 'reflex canon', 'boitier video', 'camera video', 'camescope', "cameras d'action gopro & dji osmo action", 'camera 360°', 'camera 360° / 3d', 'camera 3d', 'camera tourelle ptz', 'camera osmo / luna', 'drones', 'drone dji', 'les drones', 'timelapse']],
 ['video-monitore', ['television', 'monitoring']],
 ['video-netzwerk', ['pack streaming']],
 ['kamera-pakete', ['pack photo', 'pack tournage', 'pack safari', 'pack voyage photo & video', 'pack ptz']],
];
export function exportCategory(source: string, name: string): string | null {
 const tokens = new Set(fold(source).split(/[,>]/).map(x => x.trim().replace(/^"|"$/g, '').trim()));
 const title = fold(name);
 // Explicit accessory names take precedence over their shop's broader camera/light tags.
 if (/^batterie\b/.test(title)) return 'strom-akkus';
 if (/\b(car mounting system|vehicle rig)\b/.test(title)) return 'grip-fahrzeugrigs';
 if (/\b(disque dur|raid|ssd)\b/.test(title)) return 'video-speicher';
 if (/\b(casque de realite virtuelle)\b/.test(title)) return 'video-other';
 for (const [id, labels] of categoryRules) if (labels.some(label => tokens.has(label))) return id;
 if (tokens.has('non classe') && /\b(gimbal|stabilisateur)\b/.test(title)) return 'grip-gimbal';
 return null;
}
export function exportSaleCategory(source: string): boolean {
 return fold(source).split(/[,>]/).some(x => x.trim().replace(/^"|"$/g, '') === 'vente');
}

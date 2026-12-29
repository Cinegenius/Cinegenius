"""Read-only research. No submission endpoint, credentials or third-party links from responses."""
import json
import re
import time
import requests

AGENT = "CineGeniusJobs/1.0 (+https://www.cinegenius.co)"
EMPLOYERS = {
    "RedBull": "Red Bull", "NBCUniversal3": "NBCUniversal", "NBCUniversal1": "NBCUniversal",
    "Ubisoft2": "Ubisoft", "OutpostVFX": "Outpost VFX", "MovingPictureCompany": "MPC",
    "WildBrain": "WildBrain", "Believe": "Believe", "Sportradar": "Sportradar",
}
ROLES = {
    "Bild und Kamera": r"cinematograph|photographer|videograph|videograf|vidéaste|director of photography|camera (operator|assistant)|kamer[aa](?:mann|frau|man|operator)|opérateur de prise|camarógraf|cinegrafista|kamerman|摄像|撮影|촬영|مصور|quay phim",
    "Schnitt und Video": r"video[- ]?(?:editor|editin|produc|journal|creator|content|operator|techn|engineer)|edit(?:or|eur|ing|ora)? (?:de )?v[ií]d[eé]o|monteur vidéo|montażyst|montaj[iı]|str[ií]ha[cč]|schnittmeister|film editor|bildmischer|mediengestalter.*bild|视频剪辑|映像編集|مونتير|монтажист|video kurgu|dựng phim",
    "Postproduktion und VFX": r"\bvfx\b|visual effects|compositor\b|compositing|roto artist|paint artist|matchmove|post[ -]?production|postproduktion|postproducción|pipeline td|colourist|colorist|digital matte|fx artist|合成师|特效师|コンポジター",
    "Animation und Gestaltung": r"animator|animateur 3d|animador 3d|animat(?:ion|eur) (?:artist|director|supervisor|lead|td)|motion (?:design|graphic|capture)|(?:lighting|rigging|character|environment|technical|storyboard|layout|texture|concept|cinematic|3d|2d|lookdev|rendering) artist|storyboarder|3d modeler|动画师|アニメーター|애니메이터",
    "Ton und Musik": r"sound (?:design|engineer|editor|mixer|assistant)|audio (?:engineer|techn|editor|design|operator)|ton(?:technik|meister|ingenieur|assistenz)|ingénieur (?:du )?son|técnico de (?:sonido|som)|zvukař|skaņu režisor|звукорежисс|音響|录音师",
    "Bühne, Licht und Ausstattung": r"stage (?:manager|technician|hand)|stagehand|show control|set designer|costume (?:designer|assistant)|wardrobe (?:supervisor|assistant)|lighting (?:technician|designer|operator)|theatertechn|veranstaltungstechn|bühnentechn|bühnenmeister|beleuchter|requisiteur|kostüm|maskenbild|machiniste|régisseur|technicien (?:de )?plateau|scenograf|jev[ií]štn[ií] techn|tecnico di palcoscenico|technik sceny|technický pracovník javiska|színpadmester|ljustekniker|舞台技術",
    "Fernsehen und Liveübertragung": r"broadcast (?:operator|engineer|techn|produc|director|assistant)|master control operator|live (?:video|produc|director|streaming tech)|on[ -]?air (?:designer|producer|talent)|tv (?:producer|director|editor|presenter)|tv produkcija|bildregie|realisateur tv|réalisateur|televizní technik|камераман|ტელეოპერატორ|مخرج تلفزيوني|电视导播",
    "Film und Produktion": r"(?:film|creative|multimedia|digital|content|promo|associate|news|segment|sports|animation|cinematic) producer|production (?:coordinator|assistant|runner|designer)|assistant director\b|produktionsassist|aufnahmeleitung|redakteur.*(?:fernseh|film|video)|producteur audiovisuel|productor audiovisual|produtor de vídeo|filmproducent|filmiprodutsent|프로듀서|制片人",
}
PATTERNS = [(label, re.compile(pattern, re.I)) for label, pattern in ROLES.items()]
EXCLUDE = re.compile(r"talent (pool|community|bank)|expression of interest|open application|unpaid|volunteer|speculative|spontanbewerbung|closed vacancy|no vacancies|job alert|unbezahlt", re.I)


def classify(title):
    if not title or len(title) > 250 or EXCLUDE.search(title):
        return None
    return next((label for label, pattern in PATTERNS if pattern.search(title)), None)


class Unavailable(Exception):
    pass


def fetch(url, *, robots=False, api=False):
    # Never follow redirects, use implicit .netrc credentials or keep cookies between requests.
    with requests.Session() as session:
        session.trust_env = False
        try:
            with session.get(url, allow_redirects=False, stream=True, timeout=(4, 8),
                             headers={"User-Agent": AGENT, "Accept": "application/json" if api else "*/*"}) as res:
                if robots and res.status_code in (404, 410):
                    return ""
                if res.status_code != 200:
                    raise Unavailable(f"HTTP {res.status_code}")
                kind = res.headers.get("Content-Type", "").lower()
                if api and "application/json" not in kind:
                    raise Unavailable("kein JSON")
                if not api and not robots and "html" not in kind:
                    raise Unavailable("kein HTML")
                data = bytearray()
                for chunk in res.iter_content(32768):
                    data.extend(chunk)
                    if len(data) > (512000 if robots else 4000000):
                        raise Unavailable("Größenlimit")
                return data.decode("utf-8-sig", errors="strict" if api else "replace")
        except (requests.RequestException, UnicodeError) as exc:
            raise Unavailable("Abruffehler") from exc


def portal(org, country=None, load=fetch, pause=time.sleep):
    if org not in EMPLOYERS or (country is not None and not re.fullmatch("[A-Z]{2}", country)):
        raise ValueError("unknown market or employer")
    url = f"https://api.smartrecruiters.com/v1/companies/{org}/postings?limit=100"
    if country:
        url += "&country=" + country.lower()
    seen, total, result = set(), None, []
    while total is None or len(seen) < total:
        pause(0.45)
        try:
            page_url = f"{url}&offset={len(seen)}"
            try:
                payload = load(page_url, api=True)
            except Unavailable as exc:
                if str(exc) not in {"Abruffehler", "HTTP 502", "HTTP 503", "HTTP 504"}:
                    raise
                pause(3)
                payload = load(page_url, api=True)
            page = json.loads(payload)
            size = page["totalFound"]
            items = page["content"]
            if (type(size) is not int or not 0 <= size <= 5000 or total not in (None, size)
                    or page["offset"] != len(seen) or page["limit"] != 100
                    or not isinstance(items, list) or len(items) != min(size-len(seen), 100)):
                raise Unavailable("unvollständige Seiten")
            total = size
            for ad in items:
                uid, title = ad["id"], ad["name"]
                iso = ad["location"]["country"].upper()
                if (not re.fullmatch(r"[0-9]{5,20}", uid) or uid in seen or not isinstance(title, str)
                        or not re.fullmatch("[A-Z]{2}", iso) or country and iso != country
                        or ad["company"]["identifier"] != org or ad["visibility"] != "PUBLIC"):
                    raise Unavailable("abweichende Anzeige")
                seen.add(uid)
                role = classify(title)
                result.append((iso, {"field": role, "employer": EMPLOYERS[org],
                                     "url": f"https://jobs.smartrecruiters.com/{org}/{uid}"} if role else None))
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise Unavailable("unerwartete Antwort") from exc
    return result


def search(countries, query=portal):
    rows = {code: dict(name=name, portals={}, leads=[], failures={}, local=[]) for code, name in countries.items()}
    limited = False

    def collect(org, target=None):
        nonlocal limited
        selected = [target] if target else rows
        try:
            if limited:
                raise Unavailable("Anfragelimit")
            records = query(org, target)
        except Unavailable as exc:
            if str(exc) == "HTTP 429":
                limited = True
            for code in selected:
                rows[code]["failures"][org] = str(exc)
            return
        for code in selected:
            rows[code]["portals"][org] = 0
        for code, lead in records:
            if code in selected:
                rows[code]["portals"][org] += 1
                if lead:
                    rows[code]["leads"].append(lead)

    # One explicit country query per market plus the full listings of eight other portals.
    for code in rows:
        collect("RedBull", code)
    for org in EMPLOYERS:
        if org != "RedBull":
            collect(org)
    return rows

"""Merge reviewed GeoNames additions after building the base catalogue and map.

No network or member data. Reapplying the same supplement is a no-op. A future
base with a conflicting ID must be reconciled before writing either output.
"""
import hashlib
import json
from pathlib import Path

scripts = Path(__file__).resolve().parent
root = scripts.parent / "lib/places"
supplement = scripts / "place-additions.json"
extra = json.loads(supplement.read_text())
catalog = json.loads((root / "catalog.json").read_text())
points = json.loads((root / "city-coordinates.json").read_text())
regions = {item["id"]: item["country"] for item in catalog["regions"]}
districts = {item["id"]: item for item in catalog["districts"]}
cities = {item["id"]: item for item in catalog["cities"]}

for row in extra["cities"]:
    city = dict(row)
    key, cc = city["id"], city["country"]
    lat, lng = city.pop("lat"), city.pop("lng")
    district, label = city["district"], city.pop("districtName")
    if regions.get(city["region"]) != cc or not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ValueError(f"Invalid region or coordinates for {key}")
    if district:
        districts.setdefault(district, {"id": district, "name": label, "names": {}})
    city["selectionOnly"] = True
    point = [cc, lat, lng]
    if cities.setdefault(key, city) != city or points.setdefault(key, point) != point:
        raise ValueError(f"Conflicting base record for {key}")

if cities.keys() != points.keys():
    raise ValueError("Incomplete city map")
catalog["cities"] = sorted(cities.values(), key=lambda c: int(c["id"].split(":")[1]))
catalog["districts"] = sorted(districts.values(), key=lambda item: item["id"])


def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


city_text = compact(catalog)
point_text = compact(dict(sorted(points.items())))
supplement_info = {
    "file": "scripts/place-additions.json",
    "sha256": digest(supplement.read_text()),
    "snapshot": extra["snapshot"],
    "cities": len(extra["cities"]),
}
source = json.loads((root / "source.json").read_text())
source.update(cities=len(cities), districts=len(districts), supplement=supplement_info)
coordinates = json.loads((root / "city-coordinates-source.json").read_text())
coordinates.update(catalogSha256=digest(city_text), coordinateSha256=digest(point_text),
                   matchedCities=len(points), catalogCities=len(cities), supplement=supplement_info)
(root / "catalog.json").write_text(city_text)
(root / "city-coordinates.json").write_text(point_text)
(root / "source.json").write_text(json.dumps(source, indent=2) + "\n")
(root / "city-coordinates-source.json").write_text(json.dumps(coordinates, indent=2) + "\n")

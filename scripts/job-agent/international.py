"""Daily, private international search. The Swedish publisher runs independently."""
import json
import os
from datetime import datetime
from html import escape
from pathlib import Path
import re
import subprocess
from zoneinfo import ZoneInfo

from local_sources import supplement
from research import EMPLOYERS, search


def markets(state):
    cache = state / "countries.json"
    previous = json.loads(cache.read_text()) if cache.exists() else {}
    try:
        raw = subprocess.check_output(["node", str(Path(__file__).with_name("markets.mjs"))], timeout=100)
        data = json.loads(raw)
        current, failed = data["countries"], data["failed"]
        if not current or not all(re.fullmatch("[A-Z]{2}", code) for code in current):
            raise ValueError("invalid countries")
    except (subprocess.SubprocessError, ValueError, KeyError, OSError):
        current, failed = {}, ["Länderabruf"]
    if not current and not previous:
        raise RuntimeError("Länderabruf ohne gespeicherten Stand gescheitert")
    if failed:
        current = {**previous, **current}
    atomic(cache, json.dumps(current))
    return dict(sorted(current.items())), failed


def atomic(path, text):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf8")
    tmp.replace(path)


def stats(rows):
    return dict(countries=len(rows), targeted=sum("RedBull" in r["portals"] for r in rows.values()),
                complete=sum(len(r["portals"]) == len(EMPLOYERS) for r in rows.values()),
                listings=sum(sum(r["portals"].values()) for r in rows.values()),
                leads=sum(len(r["leads"]) for r in rows.values()),
                matches=sum(bool(r["leads"]) for r in rows.values()),
                pages=sum(i["status"] == "gelesen" for r in rows.values() for i in r["local"]),
                sources=sum(len(r["local"]) for r in rows.values()),
                signals=sum(bool(i["fields"]) for r in rows.values() for i in r["local"]))


def link(item, label):
    return f'<a href="{escape(item["url"])}" rel="noreferrer noopener" target="_blank">{escape(label)}</a>'


def report(day, rows, failed):
    s = stats(rows)
    parts = [f"""<!doctype html><html lang="de"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>CineGenius · Internationale Jobsuche</title>
<style>
body{{font:16px/1.55 system-ui;color:#0b363d;background:#f3f6f4;max-width:900px;margin:auto;padding:4vw}}
h1,h2,p{{margin:.55em 0}}h1{{font-size:clamp(1.7rem,5vw,2.5rem);line-height:1.1}}
header{{color:#fff;background:#063841;padding:1.4rem;border-radius:14px}}
header small{{color:#9aebc9}} a{{color:#006152;text-underline-offset:3px}} nav{{padding:.9em 0}}
details{{background:white;border:1px solid #d1e0db;border-radius:9px;padding:.75em 1em;margin:.5em 0;overflow-wrap:anywhere}}
summary{{cursor:pointer}}summary span{{display:block;font-size:.92em;color:#325759;margin-left:1.2em}}
li{{margin:.5em 0}}ul{{padding-left:1.25em}}.warn{{color:#904114}}small{{font-size:.86em}}
</style><header><small>CineGenius &nbsp; / &nbsp; Interne Recherche &nbsp; / &nbsp; {escape(day)}</small>
<h1>Internationale Jobsuche</h1>
<p>{s['targeted']} von {s['countries']} Ländern direkt abgefragt · {s['complete']} mit allen {len(EMPLOYERS)} Portalen geprüft</p>
<p><b>{s['listings']:,} Anzeigen · {s['leads']} mögliche Treffer in {s['matches']} Ländern</b></p></header>""".replace(f"{s['listings']:,}",f"{s['listings']:,}".replace(",", "."))]
    if failed:
        parts.append('<p class="warn">Länderliste unvollständig. Letzter verfügbarer Stand einbezogen. Betroffen sind '
                     + escape(", ".join(failed)) + '.</p>')
    parts.append(f"""<p>Die Suche filtert die Stellen bei Red Bull nach Land und gleicht acht weitere Arbeitgeberportale
mit den CineGenius-Ländern ab. Grundlage ist der angegebene Arbeitsort. Die Treffer sind Hinweise aus Berufsbezeichnungen.
Vergütung, Bewerbungsfrist, Bewerbungsweg und Nutzungsrecht sind noch zu prüfen.</p>
<p>Zusätzlich wurden {s['pages']} von {s['sources']} lokalen Seiten gelesen. {s['signals']} enthalten passende Begriffe.
Diese Seiten zählen separat. Sie können mehrere Stellen, allgemeine Informationen oder ältere Ausschreibungen enthalten.
Ein Land ohne Treffer kann weitere Stellen bei anderen Arbeitgebern haben. Der schwedische Veröffentlichungslauf ist separat.</p>
<nav><a href="#leads">Einzelanzeigen</a> &nbsp; <a href="#local">Lokale Hinweise</a> &nbsp; <a href="#all">Alle Länder</a></nav>""")
    ordered = sorted(rows.items(), key=lambda pair: pair[1]["name"].casefold())
    parts.append('<h2 id="leads">Einzelanzeigen zur Prüfung</h2>')
    for code, row in ordered:
        if row["leads"]:
            parts.append(f'<details><summary><b>{escape(row["name"])}</b> · {len(row["leads"])}</summary><ul>')
            for item in row["leads"]:
                text = item["field"] + " · " + item["employer"] + " · " + item["url"].split("/")[-1][-6:]
                parts.append("<li>" + link(item, text) + "</li>")
            parts.append("</ul></details>")
    parts.append('<h2 id="local">Lokale Hinweise</h2><ul>')
    for code, row in ordered:
        for item in row["local"]:
            if item["fields"]:
                parts.append("<li>" + escape(row["name"]) + " · " + link(item, item["employer"]) +
                             " · " + escape(", ".join(item["fields"])) + "</li>")
    parts.append('</ul><h2 id="all">Alle Länder</h2><p>Für Quellen und Abrufstatus das jeweilige Land öffnen.</p>')
    for code, row in ordered:
        local = row["local"]
        checked = sum(item["status"] == "gelesen" for item in local)
        status = " · unvollständig" if row["failures"] else ""
        parts.append(f'<details><summary><b>{escape(row["name"])} · {code}</b>{status}'
                     f'<span>{len(row["portals"])}/{len(EMPLOYERS)} Portale · {sum(row["portals"].values())} Anzeigen · '
                     f'{len(row["leads"])} Treffer · {checked}/{len(local)} lokale Seiten gelesen</span></summary><ul>')
        for org, name in EMPLOYERS.items():
            value = row["portals"].get(org, row["failures"].get(org, "offen"))
            parts.append(f"<li>{name} ({org}) · {escape(str(value))}</li>")
        for item in local:
            parts.append("<li>" + link(item, item["employer"]) + " · " + escape(item["status"]) + "</li>")
        parts.append("</ul></details>")
    return "\n".join(parts) + "</html>"


def main():
    os.umask(0o077)
    state = Path(os.environ["STATE_DIRECTORY"]) / "international"
    state.mkdir(exist_ok=True)
    countries, failed = markets(state)
    rows = search(countries)
    supplement(rows)
    now = datetime.now(ZoneInfo("Europe/Berlin"))
    day = now.strftime("%d.%m.%Y · %H:%M Uhr Berlin")
    summary = stats(rows)
    record = dict(at=now.isoformat(), failed=failed, counts=summary, countries=rows)
    html = report(day, rows, failed)
    atomic(state / "latest.json", json.dumps(record, ensure_ascii=False, indent=2))
    atomic(state / "latest.html", html)
    print(json.dumps(dict(at=record["at"], failed=failed, **summary)))
    if failed or summary["complete"] < len(countries):
        raise SystemExit(1)


if __name__ == "__main__":
    main()

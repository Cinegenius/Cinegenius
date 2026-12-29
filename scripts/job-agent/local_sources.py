"""Check selected first-party career pages. Don't follow links or retain third-party text."""
from fnmatch import fnmatchcase
import re
import time
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

from research import AGENT, Unavailable, classify, fetch

REGISTER = Path(__file__).with_name("employers.tsv")


def employers():
    hosts = set()
    for row in REGISTER.read_text().splitlines():
        code, name, url = row.split("\t")
        parsed = urlsplit(url)
        if (not re.fullmatch("[A-Z]{2}", code) or not name or parsed.scheme != "https"
                or not re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,}", parsed.netloc)
                or "crewunited" in parsed.netloc.replace("-", "") or parsed.netloc in hosts):
            raise ValueError("invalid register")
        hosts.add(parsed.netloc)
        yield code, name, url


class Headings(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = set()
        self.active = {}
        self.hidden = 0
        self.count = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "template", "svg"):
            self.hidden += 1
        if not self.hidden and tag in ("title", "a", "h1", "h2", "h3", "h4", "h5", "h6"):
            self.active[tag] = []

    def handle_data(self, data):
        if not self.hidden:
            for parts in self.active.values():
                parts.append(data)

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "template", "svg"):
            self.hidden = max(0, self.hidden - 1)
        if tag in self.active:
            text = " ".join("".join(self.active.pop(tag)).split())
            if text:
                self.count += 1
                field = classify(text)
                if field:
                    self.fields.add(field)


def blocked_pattern(rules, url):
    # urllib.robotparser treats wildcards as literal. Additionally reject any
    # matching wildcard disallow, even if it was meant for a different bot.
    parsed = urlsplit(url)
    path = parsed.path + ("?" + parsed.query if parsed.query else "")
    for line in rules.splitlines():
        key, _, value = line.partition("#")[0].partition(":")
        value = value.strip()
        if key.strip().lower() == "disallow" and ("*" in value or "$" in value):
            pattern = value.replace("[", "[[]").replace("?", "[?]")
            if fnmatchcase(path, pattern[:-1] if pattern.endswith("$") else pattern + "*"):
                return True
    return False


def check(source, load=fetch, pause=time.sleep):
    code, employer, url = source
    result = dict(employer=employer, url=url, fields=[])
    try:
        rules = load("https://" + urlsplit(url).netloc + "/robots.txt", robots=True)
        bot = RobotFileParser()
        bot.parse(rules.splitlines())
        # Conservative handling of syntax not supported by urllib, e.g. wildcard paths.
        if (not bot.can_fetch(AGENT, url) or "<html" in rules.lower()
                or blocked_pattern(rules, url)):
            raise Unavailable("Abrufregel")
        delay = max(bot.crawl_delay(AGENT) or 0, 1)
        rate = bot.request_rate(AGENT)
        if rate:
            delay = max(delay, rate.seconds / max(1, rate.requests))
        if delay > 12:
            raise Unavailable("Wartezeit")
        pause(delay)
        parser = Headings()
        parser.feed(load(url))
        parser.close()
        if parser.count < 2:
            raise Unavailable("zu wenig lesbarer Text")
        result["fields"] = sorted(parser.fields)
        result["status"] = "gelesen"
    except Unavailable as exc:
        result["status"] = str(exc)
    except (ValueError, AssertionError, RecursionError):
        result["status"] = "Formatfehler"
    return code, result


def supplement(rows):
    with ThreadPoolExecutor(max_workers=5) as pool:
        for code, result in pool.map(check, (item for item in employers() if item[0] in rows)):
            rows[code]["local"].append(result)

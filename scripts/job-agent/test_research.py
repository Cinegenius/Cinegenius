import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from international import markets, report, stats
from local_sources import check, employers
from research import EMPLOYERS, Unavailable, classify, portal, search


def item(uid=10000, **attrs):
    return dict({"name": "Senior Compositor", "id": str(uid), "location": {"country": "de"},
                 "company": {"identifier": "RedBull"}, "visibility": "PUBLIC",
                 "ref": "https://invalid.example", "email": "private@example.org"}, **attrs)


def response(items, offset=0, total=None):
    return json.dumps(dict(totalFound=len(items) if total is None else total, limit=100, offset=offset, content=items))


def query(payload):
    return portal("RedBull", "DE", lambda *a, **kw: payload, lambda _: None)


class Research(unittest.TestCase):
    def test_pages_are_exhausted(self):
        calls = []

        def load(url, api):
            self.assertTrue(api)
            self.assertIn("country=de", url)
            calls.append(url)
            if len(calls) == 1:
                return response([item(i) for i in range(10000, 10100)], 0, 101)
            return response([item(10100)], 100, 101)

        result = portal("RedBull", "DE", load, lambda _: None)
        self.assertEqual(101, len(result))
        self.assertTrue(calls[1].endswith("&offset=100"))
        self.assertEqual("https://jobs.smartrecruiters.com/RedBull/10100", result[-1][1]["url"])
        for private in ("example", "Senior Compositor", "email"):
            self.assertNotIn(private, repr(result))

    def test_invalid_responses_never_count_as_no_hits(self):
        for payload in ["{}", "not json", response([], total=1), response([item(), item()]),
                        response([item(location={"country": "us"})]), response([item(visibility="PRIVATE")]),
                        response([item(company={"identifier": "other"})]), response([item("../x")])]:
            with self.subTest(payload=payload), self.assertRaises(Unavailable):
                query(payload)
        self.assertEqual([], query(response([])))

    def test_new_country_joins_all_queries(self):
        calls = []
        rows = search({"BR": "Brasilien", "NZ": "Neuseeland"},
                      lambda org, iso: calls.append((org, iso)) or [])
        self.assertEqual([("RedBull", "BR"), ("RedBull", "NZ")], calls[:2])
        self.assertEqual(len(EMPLOYERS)+1, len(calls))
        self.assertEqual(2, stats(rows)["complete"])

    def test_failed_country_is_distinct_from_empty_country(self):
        def load(org, code):
            if code == "DE":
                raise Unavailable("HTTP 403")
            return []
        rows = search({"DE": "Deutschland", "PT": "Portugal"}, load)
        self.assertEqual(1, stats(rows)["complete"])
        self.assertNotIn("RedBull", rows["DE"]["portals"])
        self.assertEqual(0, rows["PT"]["portals"]["RedBull"])
        self.assertIn("HTTP 403", report("Heute", rows, []))

    def test_stop_at_rate_limit(self):
        calls = []
        def load(*args):
            calls.append(args)
            raise Unavailable("HTTP 429")
        rows = search({"SE": "Schweden", "BE": "Belgien"}, load)
        self.assertEqual(1, len(calls))
        self.assertEqual(0, stats(rows)["complete"])

    def test_cache_preserves_last_countries_on_partial_failure(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp)
            with patch("subprocess.check_output", return_value=b'{"countries":{"DE":"DE"},"failed":[]}'):
                self.assertEqual(({"DE":"DE"}, []), markets(path))
            with patch("subprocess.check_output", return_value=b'{"countries":{"MX":"MX"},"failed":["crew"]}'):
                self.assertEqual(({"DE":"DE","MX":"MX"}, ["crew"]), markets(path))
            with patch("subprocess.check_output", side_effect=OSError):
                self.assertEqual(["DE", "MX"], list(markets(path)[0]))

    def test_roles(self):
        for title in ("Video Editor", "Requisiteur:in", "Lighting Artist", "Vidéaste", "摄像", "Tontechniker"):
            self.assertIsNotNone(classify(title))
        for title in ("unpaid video editor", "Senior Accountant", "VFX talent pool"):
            self.assertIsNone(classify(title))

    def test_source_register_and_robots(self):
        sources = list(employers())
        self.assertGreater(len(sources), 59)
        self.assertFalse(any("crewunited" in url.lower() for _, _, url in sources))
        for rule in ("Disallow: /", "Disallow: /*jobs$", "Disallow: /jobs"):
            calls = []
            def load(url, **kwargs):
                calls.append(url)
                return "User-agent: *\n" + rule
            _, row = check(("DE", "Studio", "https://example.org/jobs"), load, lambda _: None)
            self.assertEqual("Abrufregel", row["status"])
            self.assertEqual(["https://example.org/robots.txt"], calls)

    def test_local_links_not_followed_or_stored(self):
        calls = []
        def load(url, **kwargs):
            calls.append(url)
            if kwargs:
                return "User-agent: *\nDisallow: /*?cart="
            return '<title>Jobs</title><script>Sound Engineer</script><a href="https://invalid.example">Video Editor</a>'
        _, item = check(("DE", "Company", "https://example.org/jobs"), load, lambda _: None)
        self.assertEqual(2, len(calls))
        self.assertEqual(["Schnitt und Video"], item["fields"])
        self.assertNotIn("invalid", repr(item))

    def test_report_escapes_external_data(self):
        rows = search({"DE":"<X>"}, lambda *args: [])
        self.assertIn("&lt;X&gt;", report("Heute", rows, []))
        self.assertNotIn("<X>", report("Heute", rows, []))


if __name__ == "__main__":
    unittest.main()

"""The office side, called the way the phones call it: badly cut, twice, late."""
import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import server
from tests.client import Client

ZONE = timezone(timedelta(hours=2))
MORNING = datetime(2026, 12, 23, 9, 27, tzinfo=ZONE)
REPORT = "3f0c1b9e-5a77-4d1c-9c55-0a6f3e1d2b48"
PHOTO = "b81d2c5e-91f4-4e0a-8a53-6d7c0f9e1a22"
JPEG = b"\xff\xd8\xff\xe0 a photo"


class Office(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.now = MORNING
        self.phone = Client(server.make_app(Path(folder.name) / "reports.db", clock=lambda: self.now))
        self.visit = self.ask("/api/day")["visits"][0]

    def ask(self, address):
        page = self.phone.get(address)
        self.assertEqual(page.status, 200)
        return json.loads(page.text)

    def report(self, **changes):
        return {
            "visit": self.visit["id"], "startedAt": "2026-12-23T06:41:00.000Z", "endedAt": "2026-12-23T07:27:00.000Z",
            "steps": [step["id"] for step in self.visit["steps"]], "parts": {"hinge": 3, "screw": 8}, "photos": [],
            "note": "", "signer": "Paul Marchetti", "absent": False, "strokes": [[70, 128, 84, 96, 102, 66]], **changes,
        }

    def send(self, report, id=REPORT):
        return self.phone.request("PUT", "/api/reports/" + id, json.dumps(report).encode()).status

    def send_photo(self, content=JPEG, id=PHOTO, **headers):
        return self.phone.request("PUT", "/api/photos/" + id, content, **headers).status

    def received(self):
        return self.ask("/api/office")["reports"]


class Arrivals(Office):
    def test_the_phone_receives_the_visits_of_the_day_in_order(self):
        day = self.ask("/api/day")
        self.assertEqual((day["day"], [visit["time"] for visit in day["visits"]]), ("2026-12-23", ["08:30", "10:15", "14:00", "16:30"]))
        self.assertEqual(day["visits"], self.ask("/api/day")["visits"])
        self.now += timedelta(days=1)
        self.assertTrue(self.ask("/api/day")["visits"][0]["id"].startswith("2026-12-24"))

    def test_an_answer_is_never_kept_by_the_browser(self):
        self.assertEqual([self.phone.get(address).headers.get("Cache-Control") for address in ("/api/day", "/api/office")], ["no-store"] * 2)

    def test_the_day_is_the_one_of_the_office_not_of_greenwich(self):
        self.now = datetime(2026, 12, 24, 0, 30, tzinfo=ZONE)
        self.assertEqual(self.ask("/api/day")["day"], "2026-12-24")

    def test_a_report_reaches_the_office(self):
        self.assertEqual(self.send(self.report(note="  A third hinge was loose. ")), 200)
        [report] = self.received()
        self.assertEqual((report["id"], report["note"], report["parts"]["hinge"]), (REPORT, "A third hinge was loose.", 3))
        self.assertEqual(report["receivedAt"], "2026-12-23T07:27:00.000+00:00")

    def test_a_report_sent_again_is_kept_once(self):
        for _ in range(3):
            self.assertEqual(self.send(self.report()), 200)
            self.now += timedelta(minutes=1)
        self.assertEqual([report["receivedAt"] for report in self.received()], ["2026-12-23T07:27:00.000+00:00"])

    def test_a_report_waits_for_its_photos(self):
        self.assertEqual(self.send(self.report(photos=[PHOTO])), 409)
        self.assertEqual(self.received(), [])
        self.assertEqual([self.send_photo(), self.send_photo()], [200, 200])
        self.assertEqual(self.send(self.report(photos=[PHOTO])), 200)
        photo = self.phone.get("/api/photos/" + self.received()[0]["photos"][0])
        self.assertEqual((photo.headers["Content-Type"], photo.body), ("image/jpeg", JPEG))

    def test_a_photo_cut_on_the_way_is_not_kept(self):
        self.assertEqual(self.send_photo(JPEG[:6], CONTENT_LENGTH=str(len(JPEG))), 400)
        self.assertEqual(self.phone.get("/api/photos/" + PHOTO).status, 404)

    def test_two_phones_for_one_visit_nothing_is_thrown_away(self):
        self.send(self.report())
        self.now += timedelta(minutes=5)
        self.send(self.report(signer="Anne Petit"), id=REPORT.replace("3f", "4a"))
        self.assertEqual([report["signer"] for report in self.received()], ["Anne Petit", "Paul Marchetti"])

    def test_the_report_of_yesterday_is_seen_the_day_it_arrives(self):
        self.now += timedelta(days=1)
        self.assertEqual(self.send(self.report()), 200)
        office = self.ask("/api/office")
        self.assertEqual((len(office["visits"]), office["visits"][0]["day"], len(office["reports"])), (5, "2026-12-23", 1))
        self.now += timedelta(days=1)
        self.assertEqual(self.received(), [])


class Refusals(Office):
    def test_what_is_not_a_photo(self):
        self.assertEqual(self.send_photo(b"<script>"), 415)
        self.assertEqual(self.send_photo(b""), 415)
        self.assertEqual(self.send_photo(JPEG + bytes(5 * 1024 * 1024)), 413)
        self.assertEqual(self.send_photo(id="../../etc"), 404)
        self.assertEqual(self.send_photo(id="photo-1"), 400)

    def test_a_visit_that_does_not_exist(self):
        for visit in ("2026-12-23-nobody", None, {"a": 1}):
            with self.subTest(visit=visit):
                self.assertEqual(self.send(self.report(visit=visit)), 404)

    def test_what_is_not_a_report(self):
        self.assertEqual(self.phone.request("PUT", "/api/reports/" + REPORT, b"{").status, 400)
        self.assertEqual(self.send(self.report(), id="report-1"), 400)
        self.assertEqual(self.send([1, 2]), 404)
        wrong = {
            "steps": ["inspect", "unknown"], "parts": {"hinge": 3}, "photos": ["photo-1"], "note": "x" * 4001, "signer": None,
            "absent": "no", "strokes": [[1, 2, 3]], "startedAt": "yesterday", "endedAt": "2026-12-23T07:27:00",
        }
        for name, value in wrong.items():
            with self.subTest(name=name):
                self.assertEqual(self.send(self.report(**{name: value})), 422)
        for parts in ({"hinge": -1, "screw": 8}, {"hinge": 1000, "screw": 8}, {"hinge": True, "screw": 8}, {"hinge": 1.5, "screw": 8}):
            with self.subTest(parts=parts):
                self.assertEqual(self.send(self.report(parts=parts)), 422)
        for strokes in ([["1", "2"]], [[]], [[1, 9999]], [[1, 2] * 20_001], "M0 0"):
            with self.subTest(strokes=str(strokes)[:20]):
                self.assertEqual(self.send(self.report(strokes=strokes)), 422)
        self.assertEqual(self.received(), [])

    def test_the_rules_of_the_phone_are_checked_again(self):
        self.assertEqual(self.send(self.report(steps=["inspect"])), 422)
        self.assertEqual(self.send(self.report(steps=["inspect"], note="The hinge is on order.")), 200)
        self.assertEqual(self.send(self.report(strokes=[]), id=PHOTO), 422)
        self.assertEqual(self.send(self.report(signer="  "), id=PHOTO), 422)
        self.assertEqual(self.send(self.report(signer="", strokes=[], absent=True), id=PHOTO), 200)

    def test_only_the_files_of_the_application_are_served(self):
        for address in ("/server.py", "/data", "/static/../server.py", "/static/%2e%2e/demo.json"):
            with self.subTest(address=address):
                self.assertEqual(self.phone.get(address).status, 404)


if __name__ == "__main__":
    unittest.main()

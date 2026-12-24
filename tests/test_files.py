"""What no server checks: the files that the phones keep, the texts in both languages, the icons."""
import hashlib
import json
import re
import struct
import tempfile
import unittest
from pathlib import Path

import server
from tests.client import Client

APP = server.APP
WORKER = (APP / "sw.js").read_text("utf-8")
KEPT = re.findall(r"'([^']+)'", WORKER.split("var FILES = [")[1].split("];")[0])


class Files(unittest.TestCase):
    def test_the_phone_keeps_every_file_and_they_all_exist(self):
        present = {path.relative_to(APP).as_posix() for path in APP.rglob("*") if path.is_file()}
        self.assertEqual(set(KEPT), present - {"sw.js", "static/archivo-LICENSE.txt"} | {"./"})
        with tempfile.TemporaryDirectory() as folder:
            phone = Client(server.make_app(Path(folder) / "reports.db"))
            for name in KEPT:
                with self.subTest(file=name):
                    page = phone.get("/" + name.removeprefix("./"))
                    self.assertEqual((page.status, page.body), (200, (APP / name.replace("./", "index.html")).read_bytes()))

    def test_the_version_changes_with_the_files(self):
        content = hashlib.sha256()
        for name in sorted(set(KEPT) - {"./"}):
            content.update(name.encode() + b"\0" + (APP / name).read_bytes())
        written = re.search(r"var VERSION = '(\w*)';", WORKER)[1]
        self.assertEqual(written, content.hexdigest()[:12], "The files have changed: write the second value in app/sw.js.")

    def test_the_pages_load_only_files_that_exist(self):
        for page in APP.glob("*.html"):
            for name in re.findall(r'(?:src|href)="([^"]+)"', page.read_text("utf-8")):
                if not name.startswith("https:"):
                    with self.subTest(page=page.name, file=name):
                        self.assertTrue((APP / name).exists())

    def test_the_icons_have_the_announced_size(self):
        for icon in json.loads((APP / "manifest.webmanifest").read_text("utf-8"))["icons"]:
            width, height = struct.unpack(">II", (APP / icon["src"]).read_bytes()[16:24])
            self.assertEqual(f"{width}x{height}", icon["sizes"])


class Texts(unittest.TestCase):
    def setUp(self):
        source = (APP / "static/texts.js").read_text("utf-8").split("var TEXTS = {")[1].split("\n};")[0]
        self.texts = {key: (en, fr) for key, en, fr in re.findall(r"'([\w.]+)': \['([^']+)',\s+'([^']+)'\]", source)}
        self.assertEqual(len(self.texts), len(re.findall(r"^  '[\w.]+': \[", source, re.M)))

    def test_every_text_exists_in_both_languages_with_the_same_blanks(self):
        for key, (english, french) in self.texts.items():
            with self.subTest(text=key):
                self.assertEqual(set(re.findall(r"\{\w+\}", english)), set(re.findall(r"\{\w+\}", french)))
                self.assertEqual(english.count("|"), french.count("|"))

    def test_every_text_is_used_and_every_text_used_exists(self):
        scripts = "".join(path.read_text("utf-8") for path in APP.glob("static/*.js") if path.name != "texts.js")
        scripts += (APP / "static/texts.js").read_text("utf-8").split("\n};")[1]
        used = set(re.findall(r"\b(?:t|count)\('([\w.]+)'", scripts))
        self.assertLessEqual(used - {"state.", "demo."}, set(self.texts))
        for key in self.texts:
            with self.subTest(text=key):
                self.assertTrue(f"'{key}'" in scripts or key.startswith(("state.", "demo.")))

    def test_the_visits_are_written_in_both_languages(self):
        def check(value):
            if isinstance(value, dict) and ("en" in value or "fr" in value):
                self.assertEqual(set(value), {"en", "fr"})
            elif isinstance(value, (dict, list)):
                for item in value.values() if isinstance(value, dict) else value:
                    check(item)

        check(json.loads((APP / "demo.json").read_text("utf-8")))


if __name__ == "__main__":
    unittest.main()

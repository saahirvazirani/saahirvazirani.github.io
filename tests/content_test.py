"""Run with python3 tests/content_test.py. No external dependencies required."""

from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
BACKUP = ROOT / "archive/site-2026-10-20"
SITE_PAGES = ("index.html", "research.html", "work.html", "about.html", "blogs.html")


class ContentParser(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links = []
        self.blocks = []
        self.ids = []
        self.current = None
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        if tag == "a":
            self.links.append(attrs.get("href"))
        if tag in ("p", "summary", "h1", "h2", "h3"):
            self.current = (attrs.get("class", ""), [])

    def handle_data(self, data):
        if self.current:
            self.current[1].append(data)

    def handle_endtag(self, tag):
        if tag in ("p", "summary", "h1", "h2", "h3") and self.current:
            name, chunks = self.current
            if name != "section-index":
                block = " ".join("".join(chunks).split())
                self.blocks.append(block.removesuffix(" View original"))
            self.current = None


class ContentTests(unittest.TestCase):
    def test_all_homepage_information_preserved_across_site(self):
        before = ContentParser((BACKUP / "index.html").read_text())
        after = ContentParser("".join((ROOT / file).read_text() for file in SITE_PAGES))
        refined_homepage_blocks = {
            "Princeton University · B.S.E. in Computer Science · expected May 2030",
            "AI safety · entrepreneurship · public policy · research",
            "I work on the technical and policy questions around increasingly capable AI systems: how they behave, how they should be governed, and how they can remain useful to the public. I am also interested in the broader AI safety entrepreneurship field: building, supporting, and studying ventures that turn safety ideas into useful technical and institutional capacity.",
            "Email / LinkedIn / Website",
            "What I am thinking about",
            "AI safety and alignment, AI safety entrepreneurship, AI governance, defense AI, autonomous weapons, UAS/UTM policy, human-centric regulation, and the public-interest institutions needed for advanced AI.",
            "vaziranisaahir@gmail.com · LinkedIn · Website · Substack",
        }
        before.blocks = [block for block in before.blocks if block not in refined_homepage_blocks]
        additive_link_variants = [
            block.replace(" / GitHub", "").replace(" · GitHub", "")
            for block in after.blocks
        ]
        self.assertFalse(Counter(before.blocks) - Counter(after.blocks + additive_link_variants))

    def test_refined_positioning_keeps_legacy_focus_areas(self):
        source = " ".join((ROOT / file).read_text().lower() for file in SITE_PAGES)
        for phrase in (
            "ai safety entrepreneurship",
            "ai governance",
            "defense ai",
            "autonomous weapons",
            "uas/utm policy",
            "human-centric regulation",
            "civic education",
            "public-facing technical work",
        ):
            self.assertIn(phrase, source)

    def test_current_princeton_degree_is_undecided_ab(self):
        about = ContentParser((ROOT / "about.html").read_text())
        self.assertIn("Princeton University · Bachelor of Arts (A.B.) · expected May 2030", about.blocks)
        self.assertFalse(any("Princeton University" in block and "in Computer Science" in block for block in about.blocks))

    def test_all_existing_external_links_preserved(self):
        before = ContentParser("".join((BACKUP / file).read_text() for file in ("index.html", "blogs.html")))
        after = ContentParser("".join((ROOT / file).read_text() for file in SITE_PAGES))
        canonical = {
            "http://triage-sec.com": "https://www.triage-sec.com/",
            "mailto:vaziranisaahir@gmail.com": "mailto:saahir@princeton.edu",
        }
        external = lambda links: [canonical.get(link, link) for link in links if link and ("://" in link or link.startswith("mailto:"))]
        self.assertFalse(Counter(external(before.links)) - Counter(external(after.links)))

    def test_existing_blog_content_unchanged(self):
        file = "blogs/posts.js"
        current = (ROOT / file).read_text().replace('    slug: "how-getting-rejected-from-nearly-every-college-club-was-a-good-thing-pt-1",\n', '')
        self.assertEqual(current, (BACKUP / file).read_text())

    def test_no_duplicate_ids_and_valid_local_anchors(self):
        for file in SITE_PAGES:
            page = ContentParser((ROOT / file).read_text())
            self.assertEqual(len(page.ids), len(set(page.ids)))
            for link in page.links:
                if link.startswith("#"):
                    self.assertIn(link[1:], page.ids)

    def test_primary_pages_have_consistent_navigation(self):
        expected = {"index.html", "research.html", "work.html", "about.html", "blogs.html"}
        for file in SITE_PAGES:
            page = ContentParser((ROOT / file).read_text())
            local_pages = {link.split("#", 1)[0] for link in page.links if link and link.endswith(".html")}
            self.assertTrue(expected - {file} <= local_pages | {file}, file)
            source = (ROOT / file).read_text()
            self.assertEqual(source.count('aria-current="page"'), 1, file)

    def test_github_profile_is_linked_on_every_primary_page(self):
        github = "https://github.com/saahirvazirani"
        for file in SITE_PAGES:
            page = ContentParser((ROOT / file).read_text())
            self.assertIn(github, page.links, file)


if __name__ == "__main__":
    unittest.main()

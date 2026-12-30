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
                self.blocks.append(block.removesuffix(" View original").removesuffix(" View research sprint · Projects on LinkedIn"))
            self.current = None


class ContentTests(unittest.TestCase):
    def test_all_homepage_information_preserved_across_site(self):
        before = ContentParser((BACKUP / "index.html").read_text())
        after = ContentParser("".join((ROOT / file).read_text() for file in SITE_PAGES))
        refined_homepage_blocks = {
            "Saahir Vazirani",
            "Princeton University · B.S.E. in Computer Science · expected May 2030",
            "AI safety · entrepreneurship · public policy · research",
            "I work on the technical and policy questions around increasingly capable AI systems: how they behave, how they should be governed, and how they can remain useful to the public. I am also interested in the broader AI safety entrepreneurship field: building, supporting, and studying ventures that turn safety ideas into useful technical and institutional capacity.",
            "Email / LinkedIn / Website",
            "What I am thinking about",
            "AI safety and alignment, AI safety entrepreneurship, AI governance, defense AI, autonomous weapons, UAS/UTM policy, human-centric regulation, and the public-interest institutions needed for advanced AI.",
            "vaziranisaahir@gmail.com · LinkedIn · Website · Substack",
            "Loading recent Substack posts...",
            # Corrected Dec 29, 2026: the run was 100 tasks across 1,200 executions.
            "Built and tested a Python benchmarking pipeline across Modal, RunPod, and OpenAI-compatible vLLM endpoints; ran 1,200-task controlled experiments and investigated how compute constraints and quantization can change model behavior and create sources of misalignment.",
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
            "https://apartresearch.com/project/navigating-safety-measures-for-nuclear-nonproliferation-ai-enabled-early-warning-systems-governance-system-for-detecting-nuclear-enrichment-1z7e": "https://apartresearch.com/sprints/cbrn-ai-risks-sprint-2025-09-12-to-2025-09-14",
            "https://www.linkedin.com/posts/saahir-vazirani-5850a9297_yesterday-i-had-the-opportunity-to-step-activity-7331815136397045760-Y7Ye": "https://www.linkedin.com/posts/saahir-vazirani-5850a9297_back-in-february-i-had-the-extreme-honor-activity-7493053243980304385-3nXA",
            "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5917022": "https://perrininstitution.org/archive/research/ai-strategic-trade-asset",
            "http://triage-sec.com": "https://www.triage-sec.com/",
            "mailto:vaziranisaahir@gmail.com": "mailto:saahir@princeton.edu",
        }
        external = lambda links: [canonical.get(link, link) for link in links if link and ("://" in link or link.startswith("mailto:"))]
        self.assertFalse(Counter(external(before.links)) - Counter(external(after.links)))

    def test_a4015_post(self):
        for page in ("index.html", "work.html"):
            source = (ROOT / page).read_text()
            detail = source.split('<details id="a4015">')[1].split('</details>')[0]
            self.assertIn("https://www.linkedin.com/posts/saahir-vazirani-5850a9297_back-in-february-i-had-the-extreme-honor-activity-7493053243980304385-3nXA", detail)
            self.assertNotIn("7331815136397045760", detail)

    def test_existing_blog_content_unchanged(self):
        file = "blogs/posts.js"
        current = (ROOT / file).read_text().replace('    slug: "how-getting-rejected-from-nearly-every-college-club-was-a-good-thing-pt-1",\n', '')
        self.assertEqual(current.replace('    originalUrl: "https://saahirvazirani.substack.com/p/how-getting-rejected-from-nearly",\n', ''), (BACKUP / file).read_text())

    def test_no_duplicate_ids_and_valid_local_anchors(self):
        for file in SITE_PAGES:
            page = ContentParser((ROOT / file).read_text())
            self.assertEqual(len(page.ids), len(set(page.ids)))
            for link in page.links:
                if link.startswith("#"):
                    self.assertIn(link[1:], page.ids)

    def test_homepage_is_the_complete_one_page_portfolio(self):
        home = ContentParser((ROOT / "index.html").read_text())
        self.assertTrue({"research", "work", "about", "writing"} <= set(home.ids))
        for destination in ("#research", "#work", "#about", "#writing"):
            self.assertIn(destination, home.links)
        self.assertEqual((ROOT / "index.html").read_text().count('aria-current="page"'), 0)

        source = (ROOT / "index.html").read_text()
        for phrase in (
            "Autonomy in Conflict",
            "Towards Human-Centric AI Regulation",
            "A.I. as a Strategic Trade Asset",
            "A Defensive AI Agent",
            "SPAR: GDPval capability demonstration",
            "Machine Unlearning",
            "Nuclear Nonproliferation",
            "Green AI",
            "Sleeper Agents Detector",
            "Cardboard · Student Ambassador",
            "Triage · Member of Technical Staff",
            "Ballotpedia",
            "Youth Lieutenant Governor",
            "YMCA Youth Advocate Program",
            "Encode · Education Volunteer",
            "A4015 / New Jersey Kids Code",
            "Morgan Stanley Finance Academy",
            "Bachelor of Arts (A.B.)",
            "BlueDot Impact",
        ):
            self.assertIn(phrase, source)

    def test_legacy_routes_keep_consistent_navigation(self):
        for file in ("research.html", "work.html", "about.html", "blogs.html"):
            source = (ROOT / file).read_text()
            self.assertEqual(source.count('aria-current="page"'), 1, file)
            self.assertIn("theme.js?v=courier-v5", source)

    def test_github_profile_is_linked_on_every_primary_page(self):
        github = "https://github.com/saahirvazirani"
        for file in SITE_PAGES:
            page = ContentParser((ROOT / file).read_text())
            self.assertIn(github, page.links, file)


if __name__ == "__main__":
    unittest.main()

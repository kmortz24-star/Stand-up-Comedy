import unittest
from datetime import date
from fetch_tmdb import add_tv_discovery_names, scheduled_names
from build_catalogs import norm

class TVRosterDiscoveryTests(unittest.TestCase):
    def test_missing_tv_performer_is_actually_scheduled(self):
        names, tv = add_tv_discovery_names(["Known Comic"], [
            {"performer": "Tony Roberts"},
            {"performer": "tony roberts"},
            {"performer": ""},
            {"performer": None},
            {"performer": "Known Comic"},
        ])
        self.assertEqual(len(names), 2)
        self.assertIn("Tony Roberts", names)
        self.assertEqual(tv, {norm("Tony Roberts"), norm("Known Comic")})
        due = scheduled_names(names, set(), {}, {}, today=date(2027, 1, 2),
                              max_searches=2, tv_performers=tv)
        self.assertIn("Tony Roberts", due)

if __name__ == "__main__":
    unittest.main()

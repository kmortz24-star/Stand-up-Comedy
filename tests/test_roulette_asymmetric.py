"""Regression coverage for the weekly asymmetric Roulette mix."""
import unittest
from datetime import date
from collections import Counter
from build_catalogs import weekly_roulette

class RouletteQuotaTests(unittest.TestCase):
    def test_120_with_distinct_first_and_deterministic_week(self):
        quotas = {"well_known":55, "b_tier":30, "classic_older":15, "discovery":20}
        sizes = {"well_known":32, "b_tier":48, "classic_older":50, "discovery":118}
        rosters = {tier:[f"{tier} Comic {i}" for i in range(count)] for tier,count in sizes.items()}
        records = []
        for tier, names in rosters.items():
            for i, name in enumerate(names):
                for j in range(3):
                    records.append({"id":f"{tier}-{i}-{j}", "performer":name,
                                    "original_language":"en", "vote_average":8, "vote_count":50})
        config = {"weekly_roulette_count":120, "roulette_tier_counts":quotas,
                  "roulette_groups":rosters, "roulette_allow_repeat_performer":True}
        picks, details = weekly_roulette(records, config, date(2026,12,28))
        self.assertEqual(len(picks),120)
        self.assertEqual(len({r["id"] for r in picks}),120)
        self.assertEqual({k:v["selected"] for k,v in details.items()},quotas)
        self.assertEqual(details["well_known"]["distinct_selected_comedians"],32)
        self.assertLessEqual(max(Counter(r["performer"] for r in picks).values()),2)
        self.assertEqual(picks,weekly_roulette(records,config,date(2026,12,29))[0])

if __name__ == "__main__":
    unittest.main()

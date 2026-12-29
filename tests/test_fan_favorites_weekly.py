"""Fan Favorites remains a popularity-led pool, with weekly presentation."""
import unittest
from datetime import date
from build_catalogs import ranked_specials, weekly_fan_favorites

class FanFavoriteTests(unittest.TestCase):
    def test_popularity_not_raw_rating(self):
        def record(i, person, rating, votes):
            return {"id":f"tt{i:07d}", "title":f"{person}: Special {i}",
                    "performer":person,"vote_average":rating,"vote_count":votes,
                    "popularity":3,"original_language":"en","tags":[]}
        records=[record(1,"Popular Comic",7.3,900),record(2,"Critics Comic",9.4,35),
                 record(3,"Popular Comic",5.0,9000)]
        config={"ranked_list_size":1,"fan_favorites_size":1,"fan_favorites_min_rating":6.5}
        top,fans=ranked_specials(records,config)
        self.assertEqual(top[0]["id"],records[1]["id"])
        self.assertEqual(fans[0]["id"],records[0]["id"])

    def test_same_pool_weekly_rotation(self):
        records=[{"id":f"tt{i:07d}","performer":f"Comic {i%5}"} for i in range(30)]
        first=weekly_fan_favorites(records,date(2026,12,28))
        same=weekly_fan_favorites(list(reversed(records)),date(2027,1,1))
        following=weekly_fan_favorites(records,date(2027,1,4))
        self.assertEqual(first,same)
        self.assertNotEqual(first,following)
        self.assertEqual({r["id"] for r in first},{r["id"] for r in following})
        self.assertTrue(all(a["performer"]!=b["performer"] for a,b in zip(first,first[1:])))

if __name__ == "__main__":
    unittest.main()

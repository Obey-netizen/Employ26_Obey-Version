from __future__ import annotations

import unittest

from city_mapping import GUANGDONG_CITIES, normalize_guangdong_city


class GuangdongCityMappingTests(unittest.TestCase):
    def test_registry_contains_21_unique_prefecture_cities(self) -> None:
        self.assertEqual(len(GUANGDONG_CITIES), 21)
        self.assertEqual(len({city.code for city in GUANGDONG_CITIES}), 21)
        self.assertEqual(len({city.name for city in GUANGDONG_CITIES}), 21)

    def test_maps_city_district_variants_without_guessing_district_only(self) -> None:
        self.assertEqual(normalize_guangdong_city("深圳-南山区").code, "440300")
        self.assertEqual(normalize_guangdong_city("广东省 广州市 天河区").code, "440100")
        self.assertEqual(normalize_guangdong_city("Dongguan / Nancheng").code, "441900")
        self.assertIsNone(normalize_guangdong_city("南山区"))
        self.assertIsNone(normalize_guangdong_city(""))
        self.assertIsNone(normalize_guangdong_city(None))

    def test_every_registered_city_maps_by_name_and_city_suffix(self) -> None:
        for city in GUANGDONG_CITIES:
            with self.subTest(city=city.name):
                self.assertEqual(normalize_guangdong_city(city.name), city)
                self.assertEqual(normalize_guangdong_city(f"{city.name}市某区"), city)


if __name__ == "__main__":
    unittest.main()

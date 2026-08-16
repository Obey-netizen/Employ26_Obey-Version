import unittest

from export_csv import render_csv


class CsvExportTests(unittest.TestCase):
    def test_csv_has_bom_escapes_formulas_and_keeps_scope(self) -> None:
        artifact = render_csv(
            title="招聘记录",
            columns=["城市", "数量"],
            rows=[{"城市": "=2+2", "数量": 12}],
            applied_filters={"city": ["440300"]},
        )
        self.assertTrue(artifact.content.startswith(b"\xef\xbb\xbf"))
        self.assertIn("'=2+2", artifact.content.decode("utf-8-sig"))
        self.assertEqual(artifact.manifest["applied_filters"], {"city": ["440300"]})


if __name__ == "__main__":
    unittest.main()

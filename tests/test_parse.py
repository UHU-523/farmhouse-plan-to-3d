"""Parser smoke tests using the bundled synthetic sample plan."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'vendor'))
sys.path.insert(0, str(ROOT / 'src'))

from pdf_site_parser import parse_pdf

SAMPLE = ROOT / 'samples' / 'sample-plan.pdf'


class ParseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = SAMPLE.read_bytes()
        cls.model = parse_pdf(cls.data)

    def test_sample_is_bound_and_measured(self):
        model = self.model
        self.assertTrue(model['page_binding'])
        measured = model['measured']
        self.assertTrue(measured['exact'])
        self.assertGreaterEqual(model['floors'], 1)
        self.assertGreater(len(measured['meshes']), 50)
        self.assertGreater(measured['site_span'], 0)

    def test_room_schedule_is_present(self):
        schedule = self.model['room_schedule']
        self.assertEqual(len(schedule), self.model['floors'])
        self.assertTrue(any(floor for floor in schedule))
        self.assertTrue(any(room.get('name') for floor in schedule for room in floor))

    def test_style_preview_rebuilds_geometry(self):
        preview = parse_pdf(self.data, preview_style='huizhou')
        self.assertEqual(preview['style_key'], 'huizhou')
        self.assertTrue(preview['style_preview'])
        self.assertTrue(preview['measured']['exact'])

    def test_invalid_file_is_rejected(self):
        with self.assertRaises(Exception):
            parse_pdf(b'not a pdf')


if __name__ == '__main__':
    unittest.main()

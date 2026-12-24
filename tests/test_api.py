"""HTTP API smoke tests for the standalone 3D service."""
from __future__ import annotations

import io
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import app as server

SAMPLE = ROOT / 'samples' / 'sample-plan.pdf'


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server.app.config.update(TESTING=True)
        cls.client = server.app.test_client()
        cls.pdf = SAMPLE.read_bytes()

    def test_index_and_headers(self):
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('农房平面图转 3D', response.get_data(as_text=True))
        self.assertIn("default-src 'self'", response.headers.get('Content-Security-Policy', ''))

    def test_health(self):
        response = self.client.get('/api/health')
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(payload['service'], 'farmhouse-plan-to-3d')
        self.assertTrue(payload['sample_available'])

    def test_sample_download(self):
        response = self.client.get('/api/sample')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, 'application/pdf')
        self.assertGreater(len(response.data), 100_000)

    def test_parse_sample(self):
        response = self.client.post(
            '/api/3d/parse',
            data={'file': (io.BytesIO(self.pdf), 'sample-plan.pdf')},
            content_type='multipart/form-data',
        )
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertTrue(payload['measured']['exact'])
        self.assertGreater(len(payload['measured']['meshes']), 50)
        self.assertTrue(payload['room_schedule'])

    def test_parse_preview_style(self):
        response = self.client.post(
            '/api/3d/parse',
            data={'file': (io.BytesIO(self.pdf), 'sample-plan.pdf'), 'preview_style': 'huizhou'},
            content_type='multipart/form-data',
        )
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(payload['style_key'], 'huizhou')
        self.assertTrue(payload['style_preview'])

    def test_parse_requires_file(self):
        response = self.client.post('/api/3d/parse', data={}, content_type='multipart/form-data')
        self.assertEqual(response.status_code, 400)

    def test_parse_invalid_pdf(self):
        response = self.client.post(
            '/api/3d/parse',
            data={'file': (io.BytesIO(b'not a pdf'), 'bad.pdf')},
            content_type='multipart/form-data',
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn('error', response.get_json())

    def test_audit_sample(self):
        response = self.client.post(
            '/api/3d/audit',
            data={'file': (io.BytesIO(self.pdf), 'sample-plan.pdf')},
            content_type='multipart/form-data',
        )
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertTrue(payload['checks'])


if __name__ == '__main__':
    unittest.main()

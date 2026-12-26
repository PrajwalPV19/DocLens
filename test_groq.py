"""Test the server-side provider with synthetic responses. No network or API key required."""
import json
import os
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from app import app

client = TestClient(app)


def ask(**extra):
    return client.request('POST', '/ask', data={
        'question': 'Which sensor?', 'engine': 'keyword', 'provider': 'groq', **extra
    }, files=[
        ('files', ('private.txt', b'The sensor measures tilt.')),
        ('files', ('irrelevant.txt', b'Rain tomorrow.')),
    ])


@patch.dict(os.environ, {'GROQ_API_KEY': 'dummy-test-credential', 'GROQ_MODEL': 'test-model'})
@patch('app.httpx.Client.post', autospec=True)
class GroqTests(unittest.TestCase):
    def test_answer(self, post):
        post.return_value = httpx.Response(200, request=httpx.Request('POST', 'https://example.org'),
            json={'choices': [{'message': {'content': 'Tilt [1]'}}]})
        result = ask().json()
        self.assertEqual(result['answer'], 'Tilt [1]')
        self.assertEqual(result['provider'], 'groq')
        self.assertEqual(result['mode'], 'Generated answer')
        post.assert_called_once()
        self.assertEqual(post.call_args.args[1], 'https://api.groq.com/openai/v1/chat/completions')
        self.assertEqual(post.call_args.kwargs['headers']['Authorization'], 'Bearer dummy-test-credential')
        payload = post.call_args.kwargs['json']
        self.assertEqual(payload['model'], 'test-model')
        self.assertEqual(json.loads(payload['messages'][1]['content']), {
            'question': 'Which sensor?', 'evidence': {'1': 'The sensor measures tilt.'}})
        self.assertEqual(client.get('/config').json(), {'groq_configured': True})

    def test_no_key(self, post):
        with patch.dict(os.environ, {'GROQ_API_KEY': ''}):
            self.assertFalse(client.get('/config').json()['groq_configured'])
            self.assertIn('not configured', ask().json()['answer'])
        post.assert_not_called()

    def test_search_only_and_no_matches(self, post):
        self.assertEqual(ask(use_model='false').json()['mode'], 'Search')
        self.assertEqual(ask(question='Basketball').json()['sources'], [])
        post.assert_not_called()

    def test_provider_errors(self, post):
        for code in (401, 403, 429, 500, 200):
            with self.subTest(code=code):
                post.return_value = httpx.Response(code, request=httpx.Request('POST', 'https://example.org'),
                                                   json={'detail': 'sensitive provider detail', 'choices': []})
                response = ask()
                self.assertNotIn('sensitive provider detail', response.text)
                self.assertNotIn('dummy-test-credential', response.text)
                self.assertEqual(response.json()['mode'], 'Search')
                self.assertEqual(len(response.json()['sources']), 1)

    def test_invalid_citation(self, post):
        post.return_value = httpx.Response(200, request=httpx.Request('POST', 'https://example.org'),
            json={'choices': [{'message': {'content': 'Tilt [9]'}}]})
        self.assertIn('invalid citations', ask().json()['answer'])

    def test_invalid_provider(self, post):
        self.assertEqual(ask(provider='other').status_code, 422)
        post.assert_not_called()

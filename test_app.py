import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app import app, chunks, Document, BytesIO
from pypdf import PdfWriter

client = TestClient(app)


class Tests(unittest.TestCase):
    def ask(self, q="sensor", **extra):
        return client.post("/ask", data=dict(question=q, engine="keyword", **extra), files=[
            ("files", ("a.txt", b"Weather forecast")),
            ("files", ("b.txt", b"The sensor measures tilt."))]).json()

    def test_ranking(self):
        self.assertEqual(self.ask(use_model=False)["sources"][0]["file"], "b.txt")

    def test_no_match(self):
        self.assertFalse(self.ask("basketball")["sources"])

    @patch("app.generate", return_value="Tilt [1]")
    def test_generation(self, mock):
        self.assertEqual(self.ask()["answer"], "Tilt [1]")
        self.assertEqual(mock.call_args.args[1][0]["file"], "b.txt")

    @patch("app.generate", return_value="Tilt [9]")
    def test_invalid(self, mock):
        self.assertEqual(self.ask()["mode"], "Search")

    def test_docx(self):
        doc = Document()
        doc.add_paragraph("hello")
        buf = BytesIO()
        doc.save(buf)
        self.assertEqual(chunks("a.docx", buf.getvalue())[0]["text"], "hello")

    def test_blank_pdf(self):
        pdf = PdfWriter()
        pdf.add_blank_page(200, 200)
        buf = BytesIO()
        pdf.write(buf)
        self.assertEqual(chunks("a.pdf", buf.getvalue()), [])

    def test_overlap(self):
        parts = chunks("a.txt", b"word " * 170)
        self.assertEqual(len(parts[1]["text"].split()), 40)

    def test_faiss_and_cache(self):
        import semantic
        import numpy as np
        semantic.build_index.cache_clear()
        vectors = {"rain": [1, 0], "car": [0, 1], "vehicle": [0, 1]}
        with patch("semantic.embed", side_effect=lambda texts: np.array(
                [vectors[t] for t in texts], dtype="float32")) as encode:
            for _ in range(2):
                r = client.post("/ask", data={"question":"vehicle", "use_model":"false"},
                                files=[("files", ("a.txt", b"rain")), ("files", ("b.txt", b"car"))])
                self.assertEqual(r.json()["sources"], [
                    dict(file="b.txt", page=None, section=1, text="car", similarity=1.0)])
            self.assertEqual(encode.call_count, 3)
        semantic.build_index.cache_clear()

    @patch("semantic.search", side_effect=OSError)
    def test_unavailable(self, _):
        r = client.post("/ask", data={"question":"vehicle"}, files={"files":("test.txt",b"car")})
        self.assertEqual(r.status_code, 503)

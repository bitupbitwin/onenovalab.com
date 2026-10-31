import importlib.util
import io
import json
import math
import os
import struct
import tempfile
import unittest
import wave
import zipfile
from pathlib import Path
from server import process_file, validate_office

def sample_audio():
    output = io.BytesIO()
    with wave.open(output, "wb") as stream:
        stream.setnchannels(1)
        stream.setsampwidth(2)
        stream.setframerate(16000)
        for i in range(48000):
            amplitude = 0 if 16000 <= i < 32000 else int(16000 * math.sin(2 * math.pi * 440 * i / 16000))
            stream.writeframesraw(struct.pack("<h", amplitude))
    return output.getvalue()

class WorkerTest(unittest.TestCase):
    def test_rejects_urls_paths_and_unknown_suffixes(self):
        for suffix in ["https://example.com", ".zip", "../../a.docx", ".exe"]:
            with self.assertRaises(ValueError):
                process_file("markitdown", b"test", suffix)

    def test_archive_expansion_guard(self):
        with tempfile.TemporaryDirectory() as directory:
            for bad_entry in ["../secret", "\\secret", "..\\secret"]:
                source = Path(directory) / "bad.docx"
                with zipfile.ZipFile(source, "w") as archive:
                    archive.writestr(bad_entry, "x")
                with self.assertRaises(ValueError):
                    validate_office(source)

    @unittest.skipUnless(importlib.util.find_spec("markitdown"), "MarkItDown not installed")
    def test_real_html_conversion(self):
        result, mime = process_file("markitdown", b"<h1>Integration Test</h1><p>File only.</p>", ".html")
        self.assertIn("Integration Test", result.decode())
        self.assertIn("#", result.decode())
        self.assertTrue(mime.startswith("text/markdown"))

    @unittest.skipUnless(importlib.util.find_spec("markitdown"), "MarkItDown not installed")
    def test_real_xlsx_conversion(self):
        from openpyxl import Workbook
        workbook = Workbook()
        workbook.active.append(["Category", "Amount"])
        workbook.active.append(["Food", 99])
        buffer = io.BytesIO()
        workbook.save(buffer)
        result, _ = process_file("markitdown", buffer.getvalue(), ".xlsx")
        self.assertIn("Food", result.decode())
        self.assertIn("99", result.decode())

    @unittest.skipUnless(os.environ.get("AUTO_EDITOR_BINARY"), "Auto-Editor not configured")
    def test_real_silence_removal(self):
        result, mime = process_file("auto-editor", sample_audio(), ".wav", -30, 0.2)
        self.assertEqual(mime, "video/mp4")
        self.assertIn(b"ftyp", result[:32])
        self.assertGreater(len(result), 1000)
        # Check the rendered movie timeline, not just that an MP4 was produced.
        position = result.index(b"mvhd") + 4
        self.assertEqual(result[position], 0)
        timescale, duration = struct.unpack_from(">II", result, position + 12)
        self.assertGreater(duration / timescale, 1.9)
        self.assertLess(duration / timescale, 2.8)  # Input is 3s including 1s silence.

    def test_empty_office_zip_rejected(self):
        with self.assertRaises((ValueError, zipfile.BadZipFile)):
            process_file("markitdown", b"not a zip", ".docx")

if __name__ == "__main__":
    unittest.main()

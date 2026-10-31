"""Private, bounded workers for MarkItDown and Auto-Editor. No accounts or persistence."""
import argparse
import importlib.util
import json
import math
import os
import signal
import subprocess
import sys
import tempfile
import threading
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DOC_TYPES = {".pdf", ".docx", ".pptx", ".xlsx", ".txt", ".csv", ".json", ".html"}
VIDEO_TYPES = {".mp4", ".mov", ".mkv", ".webm", ".wav", ".mp3"}
MAX_DOC = 1_500_000
MAX_VIDEO = 20_000_000
MAX_OUTPUT = 40_000_000
SLOT = threading.BoundedSemaphore(1)

def auto_editor():
    value = os.environ.get("AUTO_EDITOR_BINARY", "/usr/local/bin/auto-editor")
    target = Path(value)
    return target if target.is_file() else None

def validate_office(path):
    if path.suffix not in {".docx", ".pptx", ".xlsx"}:
        return
    with zipfile.ZipFile(path) as archive:
        infos = archive.infolist()
        if len(infos) > 1000 or sum(i.file_size for i in infos) > 30_000_000:
            raise ValueError("Office archive is too large")
        if any(i.flag_bits & 1 or i.filename.startswith(("/", "\\")) or ".." in Path(i.filename.replace("\\", "/")).parts for i in infos):
            raise ValueError("Invalid Office archive")
        if any("vbaproject" in i.filename.lower() for i in infos):
            raise ValueError("Office macros are not supported")

def run_process(command, timeout):
    with tempfile.TemporaryFile() as log:
        process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=log,
            stderr=log, start_new_session=os.name != "nt")
        try:
            code = process.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            if os.name == "nt":
                process.kill()
            else:
                os.killpg(process.pid, signal.SIGKILL)
            process.wait()
            raise TimeoutError("Processing timed out")
        if code != 0:
            raise ValueError("The input could not be processed")

def process_file(kind, body, suffix, threshold=-30, margin=0.2):
    if kind == "markitdown":
        if suffix not in DOC_TYPES or len(body) > MAX_DOC:
            raise ValueError("Unsupported document or size")
    elif kind == "auto-editor":
        if suffix not in VIDEO_TYPES or len(body) > MAX_VIDEO:
            raise ValueError("Unsupported video or size")
        if not auto_editor():
            raise RuntimeError("Auto-Editor is not installed")
        if not math.isfinite(threshold) or not -60 <= threshold <= -5 or not math.isfinite(margin) or not 0 <= margin <= 2:
            raise ValueError("Invalid edit settings")
    else:
        raise ValueError("Unknown tool")
    with tempfile.TemporaryDirectory(prefix="onenova-tool-") as folder:
        source = Path(folder) / ("input" + suffix)
        source.write_bytes(body)
        if kind == "markitdown":
            validate_office(source)
            if importlib.util.find_spec("markitdown") is None:
                raise RuntimeError("MarkItDown is not installed")
            target = Path(folder) / "document.md"
            run_process([sys.executable, "-I", str(ROOT / "convert_document.py"), str(source), str(target)], 40)
            mime = "text/markdown; charset=utf-8"
        else:
            target = Path(folder) / "edited.mp4"
            run_process([str(auto_editor()), str(source), "--edit", "audio:" + str(threshold) + "dB",
                "--margin", str(margin) + "sec", "--output", str(target), "--no-open"], 120)
            mime = "video/mp4"
        if not target.is_file() or target.stat().st_size > MAX_OUTPUT:
            raise ValueError("Output is missing or too large")
        # Directory and all source/output files are removed on success and failure.
        return target.read_bytes(), mime

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass  # Do not log filenames or document content.

    def send_json(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path != "/health":
            self.send_json(404, {"error": "Not found"})
            return
        tools = []
        if importlib.util.find_spec("markitdown"):
            tools.append("markitdown")
        if auto_editor():
            tools.append("auto-editor")
        self.send_json(200, {"ok": True, "capabilities": tools})

    def do_POST(self):
        if self.path not in {"/markitdown", "/auto-editor"}:
            self.send_json(404, {"error": "Not found"})
            return
        kind = self.path[1:]
        max_size = MAX_DOC if kind == "markitdown" else MAX_VIDEO
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= max_size:
                self.send_json(413, {"error": "File too large or empty"})
                return
        except ValueError:
            self.send_json(400, {"error": "Invalid length"})
            return
        if not SLOT.acquire(blocking=False):
            self.send_json(429, {"error": "Worker busy"})
            return
        try:
            self.connection.settimeout(30)
            body = self.rfile.read(length)
            if len(body) != length:
                raise ValueError("Incomplete upload")
            suffix = self.headers.get("X-File-Extension", "").lower()
            result, mime = process_file(kind, body, suffix,
                float(self.headers.get("X-Audio-Threshold", "-30")),
                float(self.headers.get("X-Cut-Margin", "0.2")))
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(result)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(result)
        except TimeoutError:
            self.send_json(504, {"error": "Processing timed out"})
        except RuntimeError:
            self.send_json(503, {"error": "Tool not installed"})
        except (ValueError, zipfile.BadZipFile):
            self.send_json(422, {"error": "Cannot process this file"})
        except Exception:
            self.send_json(500, {"error": "Processing failed"})
        finally:
            SLOT.release()
        self.close_connection = True

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8097)
    args = parser.parse_args()
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()

if __name__ == "__main__":
    main()

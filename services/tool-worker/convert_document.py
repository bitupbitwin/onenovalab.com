"""Isolated, file-only adapter for microsoft/markitdown v0.1.9 (MIT)."""
import sys
from pathlib import Path
from markitdown import MarkItDown

def main():
    source, target = map(Path, sys.argv[1:3])
    # Never call convert() with an untrusted URL or filesystem path from a client.
    # source is a private temporary file created by server.py.
    with source.open("rb") as stream:
        result = MarkItDown(enable_plugins=False).convert_stream(
            stream, file_extension=source.suffix
        )
    text = result.text_content
    if len(text.encode("utf-8")) > 2_000_000:
        raise ValueError("Converted output too large")
    target.write_text(text, encoding="utf-8")

if __name__ == "__main__":
    main()

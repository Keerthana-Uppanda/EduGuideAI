"""Text extraction and safe URL fetching for uploads and sources.

Files are parsed in memory and are never written to a public directory.
"""

import io
import ipaddress
import socket
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

from django.conf import settings

ALLOWED_DOC_EXTENSIONS = {".txt", ".md", ".pdf", ".docx"}
ALLOWED_RESUME_EXTENSIONS = {".pdf", ".docx"}


class ExtractionError(Exception):
    """Raised with a user-safe message when a file or URL cannot be read."""


def _ext(filename: str) -> str:
    return "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def extract_text_from_upload(upload, allowed=ALLOWED_DOC_EXTENSIONS) -> str:
    name = getattr(upload, "name", "") or ""
    ext = _ext(name)
    if ext not in allowed:
        raise ExtractionError(f"Unsupported file type. Allowed: {', '.join(sorted(allowed))}.")
    if upload.size > settings.MAX_UPLOAD_BYTES:
        raise ExtractionError(f"File is too large (max {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB).")
    data = upload.read()
    if not data:
        raise ExtractionError("The file is empty.")

    try:
        if ext in (".txt", ".md"):
            text = data.decode("utf-8", errors="replace")
        elif ext == ".pdf":
            if not data.startswith(b"%PDF"):
                raise ExtractionError("This does not look like a valid PDF file.")
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            if reader.is_encrypted:
                raise ExtractionError("Password-protected PDFs are not supported.")
            text = "\n".join((page.extract_text() or "") for page in reader.pages)
        else:  # .docx
            if not data.startswith(b"PK"):
                raise ExtractionError("This does not look like a valid DOCX file.")
            from docx import Document as DocxDocument

            doc = DocxDocument(io.BytesIO(data))
            parts = [p.text for p in doc.paragraphs]
            for table in doc.tables:
                for row in table.rows:
                    parts.append(" ".join(cell.text for cell in row.cells))
            text = "\n".join(parts)
    except ExtractionError:
        raise
    except Exception:
        raise ExtractionError("The file could not be read. It may be corrupt or scanned (image-only).")

    text = text.replace("\x00", "").strip()
    if not text:
        raise ExtractionError("No readable text was found in the file (scanned documents are not supported).")
    return text


# ── URL fetching (SSRF-safe) ──────────────────────────────────────────────────

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class _TextExtractor(HTMLParser):
    SKIP = {"script", "style", "noscript", "svg", "head", "nav", "footer"}

    def __init__(self):
        super().__init__()
        self.parts, self._skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in self.SKIP and self._skip:
            self._skip -= 1
        if tag in ("p", "div", "li", "h1", "h2", "h3", "br", "tr"):
            self.parts.append("\n")

    def handle_data(self, data):
        if not self._skip and data.strip():
            self.parts.append(data.strip() + " ")


def _check_public_host(url: str) -> None:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ExtractionError("Only http(s) URLs are supported.")
    try:
        infos = socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        raise ExtractionError("The URL's host could not be resolved.")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            raise ExtractionError("URLs that point to private or local network addresses are not allowed.")


def fetch_url_text(url: str) -> str:
    _check_public_host(url)
    opener = urllib.request.build_opener(_NoRedirect)
    req = urllib.request.Request(url, headers={"User-Agent": "EDUguideAI-SourceFetcher/1.0"})
    try:
        with opener.open(req, timeout=10) as resp:
            ctype = resp.headers.get("Content-Type", "")
            if "html" not in ctype and "text" not in ctype:
                raise ExtractionError("Only HTML or plain-text pages can be ingested from a URL. Upload PDFs instead.")
            raw = resp.read(settings.MAX_SOURCE_FETCH_BYTES + 1)
    except urllib.error.HTTPError as exc:
        if 300 <= exc.code < 400:
            raise ExtractionError("The URL redirects elsewhere. Please use the final address.")
        raise ExtractionError(f"The site returned HTTP {exc.code}.")
    except (urllib.error.URLError, socket.timeout, TimeoutError):
        raise ExtractionError("The URL could not be reached.")
    if len(raw) > settings.MAX_SOURCE_FETCH_BYTES:
        raise ExtractionError("The page is too large to ingest.")
    html = raw.decode("utf-8", errors="replace")
    if "html" in ctype:
        parser = _TextExtractor()
        parser.feed(html)
        text = "".join(parser.parts)
    else:
        text = html
    text = "\n".join(line.strip() for line in text.splitlines() if line.strip())
    if len(text) < 50:
        raise ExtractionError("Not enough readable text was found at that URL.")
    return text

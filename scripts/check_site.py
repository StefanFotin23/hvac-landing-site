#!/usr/bin/env python3
"""Structural and SEO checks on the built site (_site/).

Runs in CI after `npm run build` (.github/workflows/quality.yml). Standard
library only, so CI needs no install step and anyone can run it locally:

    python3 scripts/check_site.py _site

Every rule below guards a mistake that is easy to make by hand and that no
other check in the pipeline catches: Lighthouse and pa11y test one page at a
time, the HTML validator only checks syntax, and the link checker only
checks that link targets exist. These rules check the pages against each
other and against the site's own conventions (absolute asset paths, clean
URLs, one canonical domain).

Exit code 1 if any ERROR is found. WARNINGs are reported but do not fail.
Output: a Markdown summary on stdout (CI appends it to the run summary),
GitHub annotations (::error/::warning) when running inside Actions, and a
JSON file with every finding when --json is given.
"""

import argparse
import base64
import datetime
import hashlib
import json
import os
import re
import struct
import sys
from html.parser import HTMLParser
from urllib.parse import urlparse
from xml.etree import ElementTree

BASE_URL = "https://caloric.ro"
LANG = "ro"
TITLE_MAX = 65           # Google truncates titles around 60 to 65 characters
DESC_MIN, DESC_MAX = 70, 160
# Every <img> gets width/height from the img-dimensions transform in
# .eleventy.js; one without them means its size could not be determined.
IMG_DIMENSIONS_LEVEL = "ERROR"
# Indexable pages deliberately left out of sitemap.xml (front matter
# `sitemap: false`). Anything else missing from the sitemap is flagged.
NOT_IN_SITEMAP = {"/confidentialitate/"}

SAFE_URL_PREFIXES = ("/", "#", "http://", "https://", "mailto:", "tel:", "data:", "javascript:void")


class PageParser(HTMLParser):
    """Collects what the rules need from one HTML document."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.html_lang = None
        self.titles = []
        self.metas = []
        self.links = []
        self.headings = []      # (level, text)
        self.imgs = []
        self.urls = []          # (tag, attr, value) for every URL-bearing attribute
        self.jsonld = []
        self.ids = []
        self.inline_scripts = []   # bodies of executable inline <script>s
        self.csp_before_scripts = None  # True if the CSP <meta> precedes every <script>
        self._in_title = False
        self._in_jsonld = False
        self._in_script = False
        self._heading = None
        self._buf = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "html":
            self.html_lang = a.get("lang")
        elif tag == "title":
            self._in_title = True
            self._buf = []
        elif tag == "meta":
            self.metas.append(a)
            if (a.get("http-equiv") or "").lower() == "content-security-policy" and self.csp_before_scripts is None:
                self.csp_before_scripts = True
        elif tag == "link":
            self.links.append(a)
        elif tag == "img":
            self.imgs.append(a)
        elif tag == "script" and a.get("type") == "application/ld+json":
            self._in_jsonld = True
            self._buf = []
        if tag == "script" and self.csp_before_scripts is None:
            self.csp_before_scripts = False
        if tag == "script" and "src" not in a and a.get("type", "text/javascript") in ("text/javascript", "module", "application/javascript"):
            self._in_script = True
            self._buf = []
        elif re.fullmatch(r"h[1-6]", tag):
            self._heading = int(tag[1])
            self._buf = []
        for attr in ("href", "src", "poster", "action"):
            if a.get(attr) is not None:
                self.urls.append((tag, attr, a[attr].strip()))
        for attr in ("srcset", "imagesrcset"):
            if a.get(attr):
                for part in a[attr].split(","):
                    url = part.strip().split(" ")[0]
                    if url:
                        self.urls.append((tag, attr, url))

    def handle_endtag(self, tag):
        if tag == "title" and self._in_title:
            self.titles.append("".join(self._buf).strip())
            self._in_title = False
        elif tag == "script" and self._in_jsonld:
            self.jsonld.append("".join(self._buf))
            self._in_jsonld = False
        elif tag == "script" and self._in_script:
            self.inline_scripts.append("".join(self._buf))
            self._in_script = False
        elif self._heading and tag == f"h{self._heading}":
            self.headings.append((self._heading, " ".join("".join(self._buf).split())))
            self._heading = None

    def handle_data(self, data):
        if self._in_title or self._in_jsonld or self._in_script or self._heading:
            self._buf.append(data)


class Report:
    def __init__(self):
        self.findings = []

    def add(self, level, page, rule, message):
        self.findings.append({"level": level, "page": page, "rule": rule, "message": message})

    def error(self, page, rule, message):
        self.add("ERROR", page, rule, message)

    def warning(self, page, rule, message):
        self.add("WARNING", page, rule, message)

    def count(self, level):
        return sum(1 for f in self.findings if f["level"] == level)


def page_path(site, file):
    """_site/daikin/index.html -> /daikin/ ; _site/404.html -> /404.html"""
    rel = os.path.relpath(file, site).replace(os.sep, "/")
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    return "/" + rel


def file_for_url_path(site, path):
    """Maps a site-relative URL path to the file GitHub Pages would serve."""
    path = path.split("#")[0].split("?")[0]
    if path.endswith("/"):
        return os.path.join(site, path.lstrip("/"), "index.html")
    return os.path.join(site, path.lstrip("/"))


def meta(parser, key, value):
    return [m.get("content", "") for m in parser.metas if m.get(key) == value]


def check_page(site, file, report, seen):
    path = page_path(site, file)
    with open(file, encoding="utf-8") as fh:
        p = PageParser()
        p.feed(fh.read())
    is_404 = path == "/404.html"
    robots = " ".join(meta(p, "name", "robots")).lower()
    noindex = "noindex" in robots

    # Short-link pages for QR codes (src/short-links.njk): they only forward,
    # so they need noindex, a target and the CSP, not titles/OG/canonical.
    refresh = meta(p, "http-equiv", "refresh")
    if refresh:
        target = refresh[0].split("url=", 1)[1] if "url=" in refresh[0] else ""
        if not noindex:
            report.error(path, "short-link", "forwarding page must be noindex")
        if not target.startswith(("/", "https://")):
            report.error(path, "short-link", f"forwards to {target!r}, expected a root-relative or https URL")
        elif target.startswith("/") and not os.path.exists(file_for_url_path(site, target)):
            report.error(path, "short-link", f"forwards to {target}, which does not exist in the build")
        if len(meta(p, "http-equiv", "Content-Security-Policy")) != 1:
            report.error(path, "csp", "expected exactly one Content-Security-Policy <meta>")
        seen["noindex"].append(path)
        return

    if p.html_lang != LANG:
        report.error(path, "html-lang", f'<html lang> is "{p.html_lang}", expected "{LANG}"')

    # Title
    if len(p.titles) != 1 or not p.titles[0]:
        report.error(path, "title", f"expected exactly one non-empty <title>, found {len(p.titles)}")
    else:
        t = p.titles[0]
        if len(t) > TITLE_MAX:
            report.warning(path, "title-length", f"title is {len(t)} characters (over {TITLE_MAX}, Google may truncate it)")
        if not noindex:
            seen["title"].setdefault(t, []).append(path)

    # Content Security Policy (<meta> written by the "csp" transform)
    csps = meta(p, "http-equiv", "Content-Security-Policy")
    if len(csps) != 1:
        report.error(path, "csp", f"expected exactly one Content-Security-Policy <meta>, found {len(csps)}")
    else:
        directives = {d.split()[0]: d.split()[1:] for d in (x.strip() for x in csps[0].split(";")) if d}
        if not p.csp_before_scripts:
            report.error(path, "csp", "the Content-Security-Policy <meta> must come before every <script>, or it does not apply to them")
        for name, want in (("object-src", "'none'"), ("base-uri", "'self'"), ("default-src", "'self'")):
            if want not in directives.get(name, []):
                report.error(path, "csp", f"{name} must include {want}")
        if any(v in directives.get("script-src", []) for v in ("'unsafe-inline'", "'unsafe-eval'", "*", "https:")):
            report.error(path, "csp", "script-src must not allow 'unsafe-inline', 'unsafe-eval' or any host")
        for body in p.inline_scripts:
            h = "'sha256-" + base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode() + "'"
            if h not in directives.get("script-src", []):
                report.error(path, "csp", f"inline script {body[:40]!r}... is not allowed by script-src (missing {h})")

    # Meta description
    descs = meta(p, "name", "description")
    if len(descs) != 1 or not descs[0].strip():
        report.error(path, "meta-description", f"expected exactly one non-empty meta description, found {len(descs)}")
    else:
        d = descs[0].strip()
        if not DESC_MIN <= len(d) <= DESC_MAX:
            report.warning(path, "meta-description-length", f"description is {len(d)} characters (aim for {DESC_MIN} to {DESC_MAX})")
        if not noindex:
            seen["description"].setdefault(d, []).append(path)

    # Headings: one h1, no skipped levels going down
    h1 = [h for h in p.headings if h[0] == 1]
    if len(h1) != 1:
        report.error(path, "h1", f"expected exactly one <h1>, found {len(h1)}")
    prev = 0
    for level, text in p.headings:
        if prev and level > prev + 1:
            report.error(path, "heading-order", f'<h{level}> "{text[:60]}" follows an <h{prev}> (skips a level)')
        prev = level

    # Duplicate ids break label/aria references and in-page anchors
    dup_ids = sorted({i for i in p.ids if p.ids.count(i) > 1})
    if dup_ids:
        report.error(path, "duplicate-id", "duplicate id(s): " + ", ".join(dup_ids))

    # Canonical + Open Graph (not required on the 404 page, which is noindex)
    canon = [l.get("href", "") for l in p.links if (l.get("rel") or "").lower() == "canonical"]
    if not is_404:
        if len(canon) != 1:
            report.error(path, "canonical", f"expected exactly one canonical link, found {len(canon)}")
        else:
            c = canon[0]
            u = urlparse(c)
            if f"{u.scheme}://{u.netloc}" != BASE_URL:
                report.error(path, "canonical", f"canonical {c} is not on {BASE_URL}")
            elif u.path != path:
                report.warning(path, "canonical-self", f"canonical points elsewhere ({c})")
            if not os.path.isfile(file_for_url_path(site, u.path)):
                report.error(path, "canonical", f"canonical {c} does not exist in the build")
            og_url = meta(p, "property", "og:url")
            if og_url != [c]:
                report.error(path, "og-url", f"og:url {og_url} does not match canonical {c}")
        for prop in ("og:title", "og:description", "og:image", "og:type"):
            if not meta(p, "property", prop):
                report.error(path, "open-graph", f"missing {prop}")
        for img in meta(p, "property", "og:image"):
            u = urlparse(img)
            if f"{u.scheme}://{u.netloc}" == BASE_URL and not os.path.isfile(file_for_url_path(site, u.path)):
                report.error(path, "open-graph", f"og:image {img} does not exist in the build")
            # Each indexable page beyond the home page should have its own
            # preview card (scripts/make_og_images.py), not the site default.
            if not noindex and path != "/" and "/assets/og/" not in u.path:
                report.warning(path, "og-card", "uses the site-wide preview image; run python3 scripts/make_og_images.py")
        if not noindex:
            seen["indexable"].append(path)
    if noindex:
        seen["noindex"].append(path)

    # Structured data: must parse, must say what it is
    for i, raw in enumerate(p.jsonld, 1):
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as e:
            report.error(path, "json-ld", f"JSON-LD block {i} is not valid JSON: {e}")
            continue
        nodes = data.get("@graph", [data]) if isinstance(data, dict) else data
        for node in nodes:
            if not isinstance(node, dict):
                continue
            ctx = node.get("@context", data.get("@context") if isinstance(data, dict) else None)
            if not ctx or "schema.org" not in str(ctx):
                report.error(path, "json-ld", f"JSON-LD block {i} has no schema.org @context")
            if "@type" not in node:
                report.error(path, "json-ld", f"JSON-LD block {i} has no @type")
            if node.get("@type") == "BreadcrumbList":
                for item in node.get("itemListElement", []):
                    target = item.get("item")
                    target = target.get("@id") if isinstance(target, dict) else target
                    if not target:
                        continue
                    u = urlparse(target)
                    if f"{u.scheme}://{u.netloc}" != BASE_URL or not os.path.isfile(file_for_url_path(site, u.path)):
                        report.error(path, "json-ld", f"breadcrumb item {target} is not a page of this site")

    # Images
    for img in p.imgs:
        src = img.get("src", "")
        if "alt" not in img:
            report.error(path, "img-alt", f"<img src={src}> has no alt attribute")
        if not (img.get("width") and img.get("height")) and not src.startswith("data:"):
            report.add(IMG_DIMENSIONS_LEVEL, path, "img-dimensions",
                       f"<img src={src}> has no width/height (the browser cannot reserve its space)")

    # URL conventions: absolute paths only, clean URLs, no mixed content
    for tag, attr, url in p.urls:
        if url == "":
            report.error(path, "empty-url", f'<{tag} {attr}=""> is empty (invalid HTML; browsers may re-request the page)')
        elif not url.startswith(SAFE_URL_PREFIXES) or url.startswith("//"):
            report.error(path, "relative-url", f'<{tag} {attr}="{url}"> is relative; use a root-absolute path ("/...")')
        if url.startswith("http://"):
            level = "ERROR" if attr != "href" or tag == "link" else "WARNING"
            report.add(level, path, "insecure-url", f'<{tag} {attr}="{url}"> uses http://')
        if tag == "a" and attr == "href":
            target = url
            if target.startswith(BASE_URL):
                target = target[len(BASE_URL):] or "/"
            if target.startswith("/") and re.search(r"\.html?(#|\?|$)", target):
                report.error(path, "clean-url", f'link to {url}: use the clean URL without ".html"')
        if url.startswith(("http://", "https://")) and urlparse(url).netloc in ("www.caloric.ro",):
            report.error(path, "host", f"{url} uses www.caloric.ro; the canonical host is {BASE_URL}")


def check_css(site, report):
    """CSS url() values resolve against the stylesheet, not the page: only
    root-absolute or data: URLs are safe (this broke the hero image once)."""
    css_dir = os.path.join(site, "assets", "css")
    if not os.path.isdir(css_dir):
        return
    for name in os.listdir(css_dir):
        if not name.endswith(".css"):
            continue
        with open(os.path.join(css_dir, name), encoding="utf-8") as fh:
            css = fh.read()
        for url in re.findall(r"url\(\s*['\"]?([^'\")]+)", css):
            if not url.startswith(("/", "data:", "https://", "#")):
                report.error(f"/assets/css/{name}", "relative-url", f"url({url}) is relative; use a root-absolute path")
            elif url.startswith("/") and not os.path.isfile(os.path.join(site, url.lstrip("/").split("?")[0].split("#")[0])):
                report.error(f"/assets/css/{name}", "missing-asset", f"url({url}) does not exist in the build")


def check_sitemap_and_robots(site, report, seen):
    sm_file = os.path.join(site, "sitemap.xml")
    locs = []
    if not os.path.isfile(sm_file):
        report.error("/sitemap.xml", "sitemap", "sitemap.xml missing")
    else:
        try:
            root = ElementTree.parse(sm_file).getroot()
        except ElementTree.ParseError as e:
            report.error("/sitemap.xml", "sitemap", f"not well-formed XML: {e}")
            root = None
        if root is not None:
            ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
            for url in root.findall("s:url", ns):
                loc = (url.findtext("s:loc", default="", namespaces=ns) or "").strip()
                lastmod = (url.findtext("s:lastmod", default="", namespaces=ns) or "").strip()
                locs.append(loc)
                u = urlparse(loc)
                if f"{u.scheme}://{u.netloc}" != BASE_URL:
                    report.error("/sitemap.xml", "sitemap", f"{loc} is not on {BASE_URL}")
                    continue
                if not os.path.isfile(file_for_url_path(site, u.path)):
                    report.error("/sitemap.xml", "sitemap", f"{loc} does not exist in the build")
                if u.path in seen["noindex"]:
                    report.error("/sitemap.xml", "sitemap", f"{loc} is noindex but listed in the sitemap")
                if lastmod and not re.fullmatch(r"\d{4}-\d{2}-\d{2}(T[\d:.+\-Z]+)?", lastmod):
                    report.error("/sitemap.xml", "sitemap", f"{loc}: lastmod {lastmod!r} is not a W3C date")
            dups = sorted({l for l in locs if locs.count(l) > 1})
            if dups:
                report.error("/sitemap.xml", "sitemap", "duplicate entries: " + ", ".join(dups))
            listed = {urlparse(l).path for l in locs}
            for p in seen["indexable"]:
                if p not in listed and p not in NOT_IN_SITEMAP:
                    report.warning(p, "sitemap", "indexable page not listed in sitemap.xml")

    robots_file = os.path.join(site, "robots.txt")
    if not os.path.isfile(robots_file):
        report.error("/robots.txt", "robots", "robots.txt missing")
    else:
        with open(robots_file, encoding="utf-8") as fh:
            robots = fh.read()
        if f"Sitemap: {BASE_URL}/sitemap.xml" not in robots:
            report.error("/robots.txt", "robots", f"does not point to {BASE_URL}/sitemap.xml")
        if re.search(r"^\s*Disallow:\s*/\s*$", robots, re.M):
            report.error("/robots.txt", "robots", "contains 'Disallow: /' (blocks the whole site)")


def _tiff_has_gps(tiff):
    """True if an EXIF (TIFF) block's first IFD points to GPS data (tag 0x8825)."""
    if len(tiff) < 8 or tiff[:2] not in (b"II", b"MM"):
        return False
    end = "<" if tiff[:2] == b"II" else ">"
    (ifd,) = struct.unpack(end + "I", tiff[4:8])
    if ifd + 2 > len(tiff):
        return False
    (count,) = struct.unpack(end + "H", tiff[ifd:ifd + 2])
    for i in range(count):
        at = ifd + 2 + 12 * i
        if at + 2 <= len(tiff) and struct.unpack(end + "H", tiff[at:at + 2])[0] == 0x8825:
            return True
    return False


def _exif_blocks(data):
    """EXIF blocks inside a JPEG (APP1 "Exif"), PNG (eXIf) or WebP (EXIF chunk)."""
    if data[:2] == b"\xff\xd8":
        i = 2
        while i + 4 <= len(data) and data[i] == 0xFF:
            marker, size = data[i + 1], struct.unpack(">H", data[i + 2:i + 4])[0]
            if marker == 0xE1 and data[i + 4:i + 10] == b"Exif\x00\x00":
                yield data[i + 10:i + 2 + size]
            if marker == 0xDA:
                break
            i += 2 + size
    elif data[:8] == b"\x89PNG\r\n\x1a\n":
        i = 8
        while i + 8 <= len(data):
            size, kind = struct.unpack(">I4s", data[i:i + 8])
            if kind == b"eXIf":
                yield data[i + 8:i + 8 + size]
            i += 12 + size
    elif data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        i = 12
        while i + 8 <= len(data):
            kind, size = data[i:i + 4], struct.unpack("<I", data[i + 4:i + 8])[0]
            if kind == b"EXIF":
                block = data[i + 8:i + 8 + size]
                yield block[6:] if block.startswith(b"Exif\x00\x00") else block
            i += 8 + size + (size & 1)


def check_image_privacy(site, report):
    """No image on the site may carry a GPS location: a photo taken at a
    client's house would publish their address. scripts/prepare_photos.py
    strips it; this catches a photo that skipped that step."""
    for root, _dirs, files in os.walk(site):
        for name in files:
            if os.path.splitext(name)[1].lower() not in (".jpg", ".jpeg", ".png", ".webp"):
                continue
            f = os.path.join(root, name)
            with open(f, "rb") as fh:
                data = fh.read()
            if any(_tiff_has_gps(b) for b in _exif_blocks(data)):
                report.error("/" + os.path.relpath(f, site).replace(os.sep, "/"), "image-gps",
                             "image contains a GPS location; run it through scripts/prepare_photos.py")


def check_lighthouse_coverage(report, seen):
    """Every indexable page must be in lighthouserc.json's URL list, or the
    PR gate never measures it (the list is explicit: autodiscovery tested at
    most five pages and also opened the QR forwarding pages)."""
    cfg = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lighthouserc.json")
    try:
        with open(cfg, encoding="utf-8") as fh:
            urls = json.load(fh)["ci"]["collect"].get("url", [])
    except (OSError, KeyError, json.JSONDecodeError) as e:
        report.error("lighthouserc.json", "lighthouse-coverage", f"cannot read the URL list: {e}")
        return
    covered = {urlparse(u).path for u in urls}
    for path in seen["indexable"]:
        if path not in covered:
            report.error(path, "lighthouse-coverage",
                         f'indexable page not tested by Lighthouse: add "http://localhost{path}" to ci.collect.url in lighthouserc.json')


def check_security_txt(site, report):
    """/.well-known/security.txt (RFC 9116): a Contact and an Expires that is
    in the future (at most a year ahead, as the RFC recommends)."""
    f = os.path.join(site, ".well-known", "security.txt")
    where = "/.well-known/security.txt"
    if not os.path.isfile(f):
        report.error(where, "security-txt", "missing")
        return
    with open(f, encoding="utf-8") as fh:
        fields = {}
        for line in fh:
            if ":" in line and not line.startswith("#"):
                k, v = line.split(":", 1)
                fields.setdefault(k.strip().lower(), []).append(v.strip())
    if not fields.get("contact"):
        report.error(where, "security-txt", "no Contact field")
    exp = (fields.get("expires") or [""])[0]
    try:
        expires = datetime.datetime.fromisoformat(exp.replace("Z", "+00:00"))
        days = (expires - datetime.datetime.now(datetime.timezone.utc)).days
        if not 0 < days <= 366:
            report.error(where, "security-txt", f"Expires {exp} should be within the next year")
    except ValueError:
        report.error(where, "security-txt", f"Expires {exp!r} is not an RFC 3339 date")


def check_manifest(site, report):
    f = os.path.join(site, "manifest.webmanifest")
    if not os.path.isfile(f):
        report.error("/manifest.webmanifest", "manifest", "missing")
        return
    try:
        with open(f, encoding="utf-8") as fh:
            m = json.load(fh)
    except json.JSONDecodeError as e:
        report.error("/manifest.webmanifest", "manifest", f"not valid JSON: {e}")
        return
    for icon in m.get("icons", []):
        src = icon.get("src", "")
        if not src.startswith("/") or not os.path.isfile(os.path.join(site, src.lstrip("/"))):
            report.error("/manifest.webmanifest", "manifest", f"icon {src} missing or not root-absolute")


def merge_vnu(site, vnu_file, report):
    """Folds the W3C Nu Html Checker's JSON output (vnu.jar --format json)
    into the same report: validator errors are ERRORs, its warnings WARNINGs."""
    with open(vnu_file, encoding="utf-8") as fh:
        raw = fh.read().strip()
    if not raw:
        report.error("(validator)", "html-validator", "the validator produced no output")
        return
    site_abs = os.path.abspath(site)
    for m in json.loads(raw).get("messages", []):
        url = m.get("url", "")
        file = url[len("file:"):] if url.startswith("file:") else url
        page = page_path(site_abs, os.path.abspath(file)) if file.startswith("/") else file or "(validator)"
        where = f" (line {m['lastLine']})" if m.get("lastLine") else ""
        text = f"{m.get('message', '')}{where}"
        if m.get("type") == "error" or m.get("type") == "non-document-error":
            report.error(page, "html-validator", text)
        elif m.get("type") == "info" and m.get("subType") == "warning":
            report.warning(page, "html-validator", text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("site", nargs="?", default="_site")
    ap.add_argument("--json", help="write all findings to this file")
    ap.add_argument("--vnu", help="also report this W3C validator JSON output")
    args = ap.parse_args()
    site = args.site
    report = Report()
    seen = {"title": {}, "description": {}, "indexable": [], "noindex": []}

    pages = []
    for root, _dirs, files in os.walk(site):
        for f in files:
            if f.endswith(".html"):
                pages.append(os.path.join(root, f))
    if not pages:
        print(f"No HTML pages found in {site}", file=sys.stderr)
        return 2
    for f in sorted(pages):
        check_page(site, f, report, seen)

    for kind in ("title", "description"):
        for value, where in seen[kind].items():
            if len(where) > 1:
                report.error(", ".join(where), f"duplicate-{kind}", f'same {kind} on {len(where)} pages: "{value[:70]}"')

    check_css(site, report)
    if args.vnu:
        merge_vnu(site, args.vnu, report)
    check_sitemap_and_robots(site, report, seen)
    check_manifest(site, report)
    check_security_txt(site, report)
    check_lighthouse_coverage(report, seen)
    check_image_privacy(site, report)

    errors, warnings = report.count("ERROR"), report.count("WARNING")
    in_actions = os.environ.get("GITHUB_ACTIONS") == "true"
    if in_actions:
        def prop(v):  # workflow-command escaping for property values
            return v.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A").replace(":", "%3A").replace(",", "%2C")
        # GitHub shows at most 10 annotations of each kind per step: errors
        # one by one, warnings one line per rule with a count.
        for f in [f for f in report.findings if f["level"] == "ERROR"]:
            print(f"::error title={prop('Site check ' + f['rule'])}::{f['page']} - {f['message']}", file=sys.stderr)
        by_rule = {}
        for f in [f for f in report.findings if f["level"] == "WARNING"]:
            by_rule.setdefault(f["rule"], []).append(f)
        for rule, items in by_rule.items():
            first = items[0]
            more = f" (+{len(items) - 1} more, see the run summary)" if len(items) > 1 else ""
            print(f"::warning title={prop('Site check ' + rule)}::{first['page']} - {first['message']}{more}", file=sys.stderr)

    print("### HTML validation, site structure and SEO checks")
    print()
    print(f"{len(pages)} pages checked: **{errors} errors**, {warnings} warnings.")
    if report.findings:
        print()
        print("| Level | Page | Rule | Detail |")
        print("|---|---|---|---|")
        for f in sorted(report.findings, key=lambda x: (x["level"] != "ERROR", x["page"], x["rule"])):
            msg = f["message"].replace("|", "\\|")
            print(f"| {f['level']} | `{f['page']}` | {f['rule']} | {msg} |")
    if args.json:
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump({"pages": len(pages), "errors": errors, "warnings": warnings, "findings": report.findings}, fh, indent=2, ensure_ascii=False)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

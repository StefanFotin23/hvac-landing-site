#!/usr/bin/env python3
"""Smoke tests against the live site: what only production can tell you.

The PR checks test the build. These test what sits in front of it and can
break without any code change: Cloudflare redirect rules, security headers,
TLS, compression, HTTP/2, the certificate, GitHub Pages' own 404 handling.
Runs after every deploy and weekly (.github/workflows/production-audit.yml).

    python3 scripts/smoke_prod.py [--base https://caloric.ro] [--json reports/smoke.json]

Standard library only, plus the `curl` binary for the HTTP/2 check. Exit code
1 if any check of level "error" fails; "warning" checks are reported only.
"""

import argparse
import http.client
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import time
from datetime import datetime, timezone
from urllib.parse import urlparse

UA = "caloric-smoke-test/1.0 (+https://github.com/StefanFotin23/hvac-landing-site)"
HSTS_MIN_AGE = 15552000  # 6 months, what Cloudflare is set to


def request(url, method="GET", headers=None, timeout=20):
    """One request, no redirect following. Returns (status, headers, body, seconds)."""
    u = urlparse(url)
    conn_cls = http.client.HTTPSConnection if u.scheme == "https" else http.client.HTTPConnection
    conn = conn_cls(u.netloc, timeout=timeout)
    h = {"User-Agent": UA, "Accept": "*/*"}
    h.update(headers or {})
    start = time.monotonic()
    conn.request(method, (u.path or "/") + (f"?{u.query}" if u.query else ""), headers=h)
    resp = conn.getresponse()
    body = resp.read() if method != "HEAD" else b""
    elapsed = time.monotonic() - start
    hdrs = {k.lower(): v for k, v in resp.getheaders()}
    conn.close()
    return resp.status, hdrs, body, elapsed


def follow(url, max_hops=5):
    """Follows redirects by hand so every hop can be checked. Returns [(url, status, location)]."""
    chain = []
    for _ in range(max_hops):
        status, h, _, _ = request(url, "HEAD")
        loc = h.get("location")
        chain.append((url, status, loc))
        if status in (301, 302, 303, 307, 308) and loc:
            url = loc if loc.startswith("http") else f"{urlparse(url).scheme}://{urlparse(url).netloc}{loc}"
        else:
            break
    return chain


class Checks:
    def __init__(self):
        self.results = []

    def run(self, check_id, level, description, fn):
        try:
            ok, detail = fn()
        except Exception as e:  # network errors are failures, not crashes
            ok, detail = False, f"{type(e).__name__}: {e}"
        self.results.append({"id": check_id, "level": level, "description": description, "ok": bool(ok), "detail": detail})

    def failed(self, level):
        return [r for r in self.results if not r["ok"] and r["level"] == level]


def tls_handshake(host, version):
    ctx = ssl.create_default_context()
    if version < ssl.TLSVersion.TLSv1_2:
        ctx.set_ciphers("DEFAULT:@SECLEVEL=0")  # let the client even try
    ctx.minimum_version = version
    ctx.maximum_version = version
    with socket.create_connection((host, 443), timeout=15) as sock:
        with ctx.wrap_socket(sock, server_hostname=host) as tls:
            return tls.version(), tls.getpeercert()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://caloric.ro")
    ap.add_argument("--json")
    args = ap.parse_args()
    base = args.base.rstrip("/")
    host = urlparse(base).netloc
    c = Checks()

    # ---- Pages respond -------------------------------------------------
    sitemap_urls = []

    def sitemap():
        status, h, body, _ = request(f"{base}/sitemap.xml")
        sitemap_urls.extend(re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", body.decode("utf-8", "replace")))
        return status == 200 and len(sitemap_urls) > 0, f"HTTP {status}, {len(sitemap_urls)} URLs"

    c.run("sitemap", "error", "sitemap.xml is served and lists pages", sitemap)

    for url in sitemap_urls or [f"{base}/"]:
        def page(url=url):
            status, h, body, t = request(url, headers={"Accept-Encoding": "identity"})
            canon = re.search(rb'<link rel="canonical" href="([^"]+)"', body)
            canon = canon.group(1).decode() if canon else None
            ok = status == 200 and "text/html" in h.get("content-type", "") and canon == url
            return ok, f"HTTP {status}, {h.get('content-type')}, canonical={canon}, {t * 1000:.0f} ms"

        c.run(f"page {urlparse(url).path}", "error", f"{url} returns 200 HTML with a self-canonical", page)

    for path, ctype in (("/robots.txt", "text/plain"), ("/manifest.webmanifest", "json"), ("/assets/css/site.css", "text/css"), ("/assets/site.js", "javascript")):
        def asset(path=path, ctype=ctype):
            status, h, _, _ = request(f"{base}{path}", "HEAD")
            return status == 200 and ctype in h.get("content-type", ""), f"HTTP {status}, {h.get('content-type')}"

        c.run(f"asset {path}", "error", f"{path} is served with the right type", asset)

    def not_found():
        status, h, body, _ = request(f"{base}/nu-exista-{int(time.time())}/")
        return status == 404 and b"noindex" in body, f"HTTP {status} (a soft 404 would hurt SEO)"

    c.run("404", "error", "Unknown URLs return a real 404 with the noindex 404 page", not_found)

    # ---- Redirects (Cloudflare rules + GitHub Pages) ---------------------
    redirects = [
        ("http://caloric.ro/", f"{base}/"),
        ("https://www.caloric.ro/", f"{base}/"),
        ("http://www.caloric.ro/", f"{base}/"),
        (f"{base}/index.html", f"{base}/"),
        (f"{base}/daikin.html", f"{base}/daikin/"),
        (f"{base}/value.html", f"{base}/value/"),
        (f"{base}/privacy.html", f"{base}/confidentialitate/"),
        (f"{base}/daikin", f"{base}/daikin/"),
    ]
    for src, dst in redirects:
        def redirect(src=src, dst=dst):
            chain = follow(src)
            final_url, final_status, _ = chain[-1]
            hops = [s for _, s, _ in chain[:-1]]
            ok = final_url == dst and final_status == 200 and all(s in (301, 308) for s in hops) and 1 <= len(hops) <= 2
            return ok, " -> ".join(f"{u} [{s}]" for u, s, _ in chain)

        c.run(f"redirect {src}", "error", f"{src} permanently redirects to {dst}", redirect)

    # ---- Security headers --------------------------------------------------
    status, home_h, _, ttfb = request(f"{base}/", "HEAD")

    def hsts():
        v = home_h.get("strict-transport-security", "")
        m = re.search(r"max-age=(\d+)", v)
        return bool(m) and int(m.group(1)) >= HSTS_MIN_AGE, v or "missing"

    c.run("header hsts", "error", f"Strict-Transport-Security, max-age >= {HSTS_MIN_AGE}", hsts)
    for name, check, level in (
        ("x-content-type-options", lambda v: v.lower() == "nosniff", "error"),
        ("referrer-policy", lambda v: bool(v), "error"),
        ("permissions-policy", lambda v: bool(v), "error"),
        ("x-frame-options", lambda v: v.upper() in ("DENY", "SAMEORIGIN"), "error"),
    ):
        c.run(f"header {name}", level, f"{name} is set", lambda name=name, check=check: (check(home_h.get(name, "")), home_h.get(name, "missing")))

    # The CSP is a <meta> written at build time (src/_data/csp.js), so it is
    # checked in the page, not in the headers; a header would also count.
    def csp():
        if home_h.get("content-security-policy"):
            return True, "header: " + home_h["content-security-policy"][:80]
        _, _, body, _ = request(f"{base}/")
        m = re.search(rb'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', body)
        if not m:
            return False, "missing (no header, no <meta>)"
        policy = m.group(1).decode()
        ok = "object-src 'none'" in policy and "'unsafe-inline'" not in policy.split("script-src", 1)[1].split(";", 1)[0]
        return ok, "meta: " + policy[:80] + "..."

    c.run("content security policy", "error", "CSP set (header or <meta>), object-src 'none', no 'unsafe-inline' scripts", csp)

    # security.txt (RFC 9116). Its Expires is set at build time, a year ahead;
    # a warning a month before it runs out means: redeploy.
    def security_txt():
        status, _, body, _ = request(f"{base}/.well-known/security.txt")
        if status != 200:
            return False, f"HTTP {status}"
        m = re.search(rb"^Expires:\s*(\S+)", body, re.M)
        if not m or not re.search(rb"^Contact:", body, re.M):
            return False, "Contact or Expires missing"
        expires = datetime.fromisoformat(m.group(1).decode().replace("Z", "+00:00"))
        days = (expires - datetime.now(timezone.utc)).days
        return days > 30, f"expires in {days} days" + ("" if days > 30 else " (redeploy to refresh it)")

    c.run("security.txt", "warning", "/.well-known/security.txt served, Contact set, Expires more than 30 days ahead", security_txt)

    # ---- Transport -------------------------------------------------------------
    def compression(path):
        status, h, _, _ = request(f"{base}{path}", headers={"Accept-Encoding": "br, gzip"})
        enc = h.get("content-encoding", "none")
        return enc in ("br", "gzip", "zstd"), f"content-encoding: {enc}"

    for path in ("/", "/assets/css/site.css", "/assets/site.js"):
        c.run(f"compression {path}", "error", f"{path} is compressed (br/gzip)", lambda path=path: compression(path))

    def http2():
        out = subprocess.run(["curl", "-sS", "--http2", "-A", UA, "-o", "/dev/null", "-w", "%{http_version} %{http_code}", f"{base}/"],
                             capture_output=True, text=True, timeout=30)
        version, _, code = out.stdout.strip().partition(" ")
        return version in ("2", "3") and code == "200", f"HTTP/{version or '?'}, status {code or '?'} {out.stderr.strip()}"

    c.run("http2", "error", "HTTP/2 is negotiated", http2)
    c.run("http3", "warning", "HTTP/3 is advertised (alt-svc)", lambda: ("h3" in home_h.get("alt-svc", ""), home_h.get("alt-svc", "missing")))

    def tls(version, expect_ok):
        def fn():
            try:
                got, _ = tls_handshake(host, version)
                return expect_ok, f"handshake OK ({got})"
            except (ssl.SSLError, OSError) as e:
                return not expect_ok, f"refused: {e}"
        return fn

    c.run("tls1.3", "error", "TLS 1.3 works", tls(ssl.TLSVersion.TLSv1_3, True))
    c.run("tls1.2", "error", "TLS 1.2 works (older devices in the browser policy need it)", tls(ssl.TLSVersion.TLSv1_2, True))
    c.run("tls1.1", "warning", "TLS 1.1 is refused (minimum is 1.2)", tls(ssl.TLSVersion.TLSv1_1, False))

    def certificate():
        _, cert = tls_handshake(host, ssl.TLSVersion.TLSv1_3)
        expires = datetime.strptime(cert["notAfter"], "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
        days = (expires - datetime.now(timezone.utc)).days
        return days >= 14, f"expires {expires:%Y-%m-%d} ({days} days)"

    c.run("certificate", "error", "TLS certificate valid for at least 14 more days", certificate)
    # Domain registration (2026-12-10): a .ro domain that lapses takes the
    # site down for good. RoTLD's whois (TCP 43) reports "Expires On".
    def domain_expiry():
        host = urlparse(base).hostname or "caloric.ro"
        try:
            with socket.create_connection(("whois.rotld.ro", 43), timeout=15) as sock:
                sock.sendall(f"{host}\r\n".encode())
                data = b""
                while chunk := sock.recv(4096):
                    data += chunk
        except OSError as e:
            return True, f"not checked, whois unreachable ({e})"  # a whois outage must not raise an alarm
        m = re.search(rb"Expires On:\s*(\d{4}-\d{2}-\d{2})", data)
        if not m:
            return True, "not checked, no 'Expires On' in the whois answer"
        days = (datetime.fromisoformat(m.group(1).decode()).replace(tzinfo=timezone.utc) - datetime.now(timezone.utc)).days
        return days > 45, f"registered until {m.group(1).decode()} ({days} days)"

    c.run("domain", "error", "caloric.ro registration valid for more than 45 days", domain_expiry)
    c.run("ttfb", "warning", "Homepage responds in under 800 ms from the CI runner", lambda: (ttfb < 0.8, f"{ttfb * 1000:.0f} ms"))

    # ---- Report --------------------------------------------------------------
    errors, warnings = c.failed("error"), c.failed("warning")
    lines = [
        "### Production smoke tests",
        "",
        f"{len(c.results)} checks against {base}: **{len(errors)} failed (blocking)**, {len(warnings)} warnings.",
        "",
        "| | Check | Detail |",
        "|---|---|---|",
    ]
    for r in c.results:
        icon = "✅" if r["ok"] else ("❌" if r["level"] == "error" else "⚠️")
        lines.append(f"| {icon} | {r['description']} | {str(r['detail']).replace('|', '/')} |")
    md = "\n".join(lines) + "\n"
    print(md)
    if os.environ.get("GITHUB_ACTIONS") == "true":
        for r in errors + warnings:
            kind = "error" if r["level"] == "error" else "warning"
            print(f"::{kind} title=Smoke test {r['id'].replace(':', '%3A').replace(',', '%2C')}::{r['description']} - {r['detail']}", file=sys.stderr)
    if args.json:
        os.makedirs(os.path.dirname(args.json) or ".", exist_ok=True)
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump({"generatedAt": datetime.now(timezone.utc).isoformat(), "base": base, "results": c.results}, fh, indent=2)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

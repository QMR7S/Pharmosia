#!/usr/bin/env python3
"""Build step for the Pharmosia website (no dependencies).
- injects the SVG icon sprite into public/index.html
- writes public/install-manifest.json: every installable file with its exact byte size and SHA-256
- stamps public/sw.js with the version + content hash so browsers pick up updates
Run: python3 scripts/build.py
"""
import hashlib, json, pathlib, re

VERSION = "4.0.0"
ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
FILES = ["/", "/styles.css", "/app.js", "/install.js", "/manifest.webmanifest", "/brand.svg",
         "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/icons/apple-touch-icon.png", "/icons/favicon-32.png",
         "/fonts/inter.woff2", "/fonts/plex-arabic-400.woff2", "/fonts/plex-arabic-500.woff2", "/fonts/plex-arabic-600.woff2", "/fonts/plex-arabic-700.woff2"]

idx = PUB / "index.html"
html = idx.read_text(encoding="utf-8")
sprite = (ROOT / "scripts" / "sprite.svg").read_text(encoding="utf-8").strip()
html = re.sub(r"<!--sprite:start-->.*?<!--sprite:end-->", lambda m: "<!--sprite:start-->\n" + sprite + "\n<!--sprite:end-->", html, flags=re.S)
idx.write_text(html, encoding="utf-8")

entries, agg = [], hashlib.sha256()
for url in FILES:
    path = PUB / ("index.html" if url == "/" else url.lstrip("/"))
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    agg.update(url.encode() + digest.encode())
    entries.append({"url": url, "size": len(data), "sha256": digest})
build_hash = agg.hexdigest()[:10]
manifest = {"name": "Pharmosia", "version": VERSION, "hash": build_hash, "total": sum(e["size"] for e in entries), "files": entries}
(PUB / "install-manifest.json").write_text(json.dumps(manifest, indent=1) + "\n", encoding="utf-8")

sw = PUB / "sw.js"
src = sw.read_text(encoding="utf-8")
src = re.sub(r"const VERSION = '[^']*', HASH = '[^']*';", f"const VERSION = '{VERSION}', HASH = '{build_hash}';", src)
sw.write_text(src, encoding="utf-8")
print(f"v{VERSION} #{build_hash} · {len(entries)} files · {manifest['total']:,} bytes")

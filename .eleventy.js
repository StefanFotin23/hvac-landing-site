const fs = require("fs");
const path = require("path");

module.exports = function (eleventyConfig) {
  // Everything under src/assets/ (images, compiled CSS, site.js) is copied
  // as-is into the final _site/assets/ output — nothing in there passes
  // through Eleventy's template engine.
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });

  // CNAME for GitHub Pages custom domain — must land at the
  // root of the published _site/ artifact on every build, or GitHub Pages
  // silently drops the custom-domain setting on the next Actions deploy.
  eleventyConfig.addPassthroughCopy({ "src/CNAME": "CNAME" });

  // Quiet build logs — one line per run instead of one per file.
  // (Custom 404: src/404.njk just needs permalink: "404.html" like any
  // other page — GitHub Pages auto-detects and serves that file for any
  // unmatched path, no Eleventy-side config needed for it.)
  eleventyConfig.setQuietMode(true);

  // webpSrc(jpgPath) — 2026-08-31 image-weight pass. Returns the WebP
  // sibling of a local assets/*.jpg path (e.g. "assets/foo.jpg" ->
  // "assets/foo.webp") IF that .webp file actually exists on disk, else
  // null. Templates use this to decide whether to wrap an <img> in a
  // <picture><source type="image/webp">...</picture> — so a JPG that has
  // no WebP sibling (either not yet converted, or deliberately skipped
  // because WebP didn't beat it at good quality — see
  // daikin-altherma-m-hw.jpg, whose photo content just doesn't compress
  // well in WebP) silently falls back to plain <img>, no template branch
  // needed per-file. Only site assets are eligible; since 2026-12-09 that
  // includes the stock photos (src/assets/stock-*.jpg), which used to be
  // hotlinked from Unsplash.
  // gitLastmod(inputPath) — 2026-12-08, sitemap pass. A page's <lastmod> is
  // the date of the newest commit touching the page itself OR anything every
  // page is built from (layout/partials, _data, css). Before this, every URL
  // got the build date, so the sitemap claimed "everything changed" on every
  // deploy, which teaches Google to ignore lastmod. Needs full git history in
  // CI (deploy.yml checks out with fetch-depth: 0); falls back to today if
  // git isn't available.
  const { execFileSync } = require("child_process");
  const lastmodCache = new Map();
  // whatsappLink(pageLabel) — 2026-12-10. WhatsApp link with a first
  // message already typed, naming the page the visitor writes from, so the
  // chat starts with context ("...de pe pagina Pompe de căldură").
  eleventyConfig.addFilter("whatsappLink", function (pageLabel) {
    const site = require("./src/_data/site.js");
    const where = pageLabel && !/^acas/i.test(pageLabel) ? ` (pagina „${pageLabel}”)` : "";
    return `${site.whatsappHref}?text=${encodeURIComponent(`Bună ziua! Vă scriu de pe caloric.ro${where}. `)}`;
  });

  // ogImageFor(url) — 2026-12-10. The page's own social preview card
  // (src/assets/og/<slug>.jpg, made by scripts/make_og_images.py) when it
  // exists, otherwise the site-wide image. Slug: "/servicii/x/" -> "servicii-x".
  eleventyConfig.addFilter("ogImageFor", function (url) {
    const slug = String(url || "/").replace(/^\/|\/$/g, "").replace(/\//g, "-");
    const file = `assets/og/${slug}.jpg`;
    if (slug) {
      try {
        fs.accessSync(path.join(__dirname, "src", file));
        return file;
      } catch (e) {
        // no card for this page: fall back below
      }
    }
    return require("./src/_data/site.js").ogImage;
  });

  // isoDateInDays(days) — 2026-12-09, for security.txt's Expires field:
  // the build time plus that many days, as an RFC 3339 timestamp.
  eleventyConfig.addFilter("isoDateInDays", function (days) {
    const d = new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000);
    d.setUTCHours(0, 0, 0, 0);
    return d.toISOString().replace(".000Z", "Z");
  });

  eleventyConfig.addFilter("gitLastmod", function (inputPath) {
    if (lastmodCache.has(inputPath)) return lastmodCache.get(inputPath);
    let date;
    try {
      date = execFileSync(
        "git",
        ["log", "-1", "--format=%cs", "--", inputPath, "src/_includes", "src/_data", "src/css"],
        { encoding: "utf8" }
      ).trim();
    } catch (e) {
      date = "";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = new Date().toISOString().slice(0, 10);
    lastmodCache.set(inputPath, date);
    return date;
  });

  // {% icon "phone", "text-xl text-ice-400" %} — 2026-12-09. Inline SVG
  // icons instead of the Font Awesome webfonts: no font files to download
  // (two fewer requests competing with the hero image), nothing invisible
  // while a font loads (FA used font-display: block), and icons still show
  // where web fonts are blocked (iOS Lockdown Mode, some privacy settings).
  // Paths: src/_data/icons.json. Sized like the font glyphs were: 1em tall,
  // so the existing text-* size classes keep working. Decorative only
  // (aria-hidden); the text next to each icon carries the meaning.
  const iconSet = require("./src/_data/icons.json").icons;
  eleventyConfig.addShortcode("icon", function (name, classes = "") {
    const key = String(name).replace(/^fa-/, "");
    const icon = iconSet[key];
    if (!icon) throw new Error(`{% icon %}: unknown icon "${name}". Add it to src/_data/icons.json.`);
    const width = +(icon.w / 512).toFixed(4);
    const cls = ["icon", classes].filter(Boolean).join(" ");
    return `<svg class="${cls}" aria-hidden="true" focusable="false" width="${width}em" height="1em" viewBox="0 0 ${icon.w} 512"><path fill="currentColor" d="${icon.d}"/></svg>`;
  });

  // width/height on every <img> — 2026-12-09. With both attributes the
  // browser knows each image's proportions before it downloads, so it
  // reserves the right space and nothing below it jumps when it arrives
  // (CLS). Done as a transform on the final HTML instead of by hand in each
  // template, so a newly added image cannot forget them. Sizes come from the
  // file header (PNG, JPEG, GIF, WebP, SVG) of /assets/ files (every image is
  // local since the Unsplash photos were self-hosted). An <img> that already
  // has both attributes is left alone; one whose size cannot be known is
  // left alone too, and scripts/check_site.py reports it in CI.
  const imageSizeCache = new Map();
  function readImageSize(file) {
    if (imageSizeCache.has(file)) return imageSizeCache.get(file);
    let size = null;
    try {
      const b = fs.readFileSync(file);
      if (b.slice(0, 8).toString("hex") === "89504e470d0a1a0a") {
        size = { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
      } else if (b[0] === 0xff && b[1] === 0xd8) {
        let i = 2;
        while (i < b.length) {
          if (b[i] !== 0xff) { i++; continue; }
          const marker = b[i + 1];
          const len = b.readUInt16BE(i + 2);
          // SOF0..SOF15 except DHT (C4), JPG (C8), DAC (CC)
          if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
            size = { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
            break;
          }
          i += 2 + len;
        }
      } else if (b.slice(0, 3).toString() === "GIF") {
        size = { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
      } else if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") {
        const chunk = b.slice(12, 16).toString();
        if (chunk === "VP8 ") size = { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
        else if (chunk === "VP8L") {
          const bits = b.readUInt32LE(21);
          size = { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
        } else if (chunk === "VP8X") size = { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
      } else if (b.slice(4, 8).toString() === "ftyp" && /avif|avis/.test(b.slice(8, 32).toString())) {
        // AVIF: the image size is in the "ispe" box (type, version/flags,
        // then width and height as 32-bit numbers).
        const ispe = b.indexOf("ispe");
        if (ispe > 0) size = { w: b.readUInt32BE(ispe + 8), h: b.readUInt32BE(ispe + 12) };
      } else {
        const text = b.slice(0, 2048).toString("utf8");
        const svg = text.match(/<svg\b[^>]*>/);
        if (svg) {
          const vb = svg[0].match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/);
          const w = svg[0].match(/\swidth="([\d.]+)(px)?"/);
          const h = svg[0].match(/\sheight="([\d.]+)(px)?"/);
          if (w && h) size = { w: Math.round(+w[1]), h: Math.round(+h[1]) };
          else if (vb) size = { w: Math.round(+vb[1]), h: Math.round(+vb[2]) };
        }
      }
    } catch (e) {
      size = null;
    }
    if (size && !(size.w > 0 && size.h > 0)) size = null;
    imageSizeCache.set(file, size);
    return size;
  }
  function imageSizeFor(src) {
    const local = src.replace(/^https:\/\/caloric\.ro/, "").split(/[?#]/)[0];
    if (local.startsWith("/assets/")) return readImageSize(path.join(__dirname, "src", local));
    return null;
  }
  // Lighter formats — 2026-12-09. scripts/optimize_images.py writes an AVIF
  // and/or WebP sibling next to a JPG/PNG in src/assets/ when it is clearly
  // smaller. imageSiblings() finds them; the "picture-sources" transform
  // serves them: every <img src="/assets/x.jpg|png"> with a sibling gets a
  // <picture> with <source type="image/avif"> and/or <source
  // type="image/webp">, AVIF first; an existing <picture> gets the sources
  // it lacks. The original JPG/PNG stays the <img> fallback, so browsers
  // without AVIF/WebP (Safari before 14/16) still show it. A <picture> added
  // here carries data-auto, styled display:contents (input.css), so the
  // <img> keeps laying out exactly as before, as if it were not wrapped.
  const siblingCache = new Map();
  const SMALL_WIDTH = 800;
  function imageSiblings(src) {
    const local = String(src || "").split(/[?#]/)[0];
    if (!/^\/assets\/[^/]+\.(jpe?g|png)$/i.test(local)) return {};
    if (!siblingCache.has(local)) {
      const found = {};
      for (const ext of ["avif", "webp"]) {
        const url = local.replace(/\.(jpe?g|png)$/i, "." + ext);
        try {
          fs.accessSync(path.join(__dirname, "src", url));
          found[ext] = url;
        } catch (e) {
          continue; // no sibling in this format
        }
        // A narrower copy for phones (scripts/optimize_images.py, "-800"):
        // offered together with the full one, the browser picks by width.
        const small = url.replace(/\.(avif|webp)$/, `-${SMALL_WIDTH}.$1`);
        const full = readImageSize(path.join(__dirname, "src", url));
        try {
          fs.accessSync(path.join(__dirname, "src", small));
          if (full && full.w > SMALL_WIDTH) found[ext + "Set"] = `${small} ${SMALL_WIDTH}w, ${url} ${full.w}w`;
        } catch (e) {
          // no narrow copy
        }
      }
      siblingCache.set(local, found);
    }
    return siblingCache.get(local);
  }
  eleventyConfig.addTransform("picture-sources", function (content) {
    const outputPath = (this.page && this.page.outputPath) || arguments[1] || "";
    if (!String(outputPath).endsWith(".html")) return content;
    // With a narrow copy, the <source> lists both widths and "sizes" says
    // how wide the image is shown: the <img>'s own sizes="..." if it has
    // one, otherwise the full screen width (never too small; on a phone
    // that means the 800 px copy, on a desktop the full one).
    const source = (sib, ext, sizes) => sib[ext + "Set"]
      ? `<source srcset="${sib[ext + "Set"]}" sizes="${sizes}" type="image/${ext}">`
      : `<source srcset="${sib[ext]}" type="image/${ext}">`;
    return content.replace(/<picture\b[^>]*>[\s\S]*?<\/picture>|<img\b[^>]*>/g, (block) => {
      const src = (block.match(/<img\b[^>]*?\ssrc="([^"]+)"/) || [])[1];
      const sib = imageSiblings(src);
      const sizes = (block.match(/<img\b[^>]*?\ssizes="([^"]+)"/) || [])[1] || "100vw";
      if (!block.startsWith("<picture")) {
        if (!sib.avif && !sib.webp) return block;
        return "<picture data-auto>" + (sib.avif ? source(sib, "avif", sizes) : "") +
          (sib.webp ? source(sib, "webp", sizes) : "") + block + "</picture>";
      }
      // Existing <picture>: add only the formats it lacks. AVIF goes first,
      // right after <picture>; WebP goes just before the <img>.
      let out = block;
      if (sib.avif && !/type="image\/avif"/.test(out)) out = out.replace(/^<picture\b[^>]*>/, (open) => open + source(sib, "avif", sizes));
      if (sib.webp && !/type="image\/webp"/.test(out)) out = out.replace(/<img\b/, (img) => source(sib, "webp", sizes) + img);
      return out;
    });
  });

  eleventyConfig.addTransform("img-dimensions", function (content) {
    const outputPath = (this.page && this.page.outputPath) || arguments[1] || "";
    if (!String(outputPath).endsWith(".html")) return content;
    return content.replace(/<img\b[^>]*>/g, (tag) => {
      if (/\swidth="/.test(tag) && /\sheight="/.test(tag)) return tag;
      const src = (tag.match(/\ssrc="([^"]+)"/) || [])[1];
      if (!src || src.startsWith("data:")) return tag;
      const size = imageSizeFor(src);
      if (!size) return tag;
      return tag.replace(/^<img\b/, `<img width="${size.w}" height="${size.h}"`);
    });
  });

  // Asset versioning — 2026-12-09. Every URL under /assets/ gets
  // ?v=<first 10 hex of the file's SHA-256>, in the HTML (src, href,
  // srcset), in site.css (url()) and in the product-modal image data. The
  // version changes exactly when the file's bytes change, so Cloudflare and
  // browsers can keep these files for a year (cache rule on "/assets/ with
  // v= in the query") and a changed file is still picked up on the next
  // deploy. Replaces the old per-build ?v=<timestamp> on site.css/site.js,
  // which threw away every visitor's cache on every deploy, changed or not.
  // A URL whose file does not exist is left untouched (the link checker in
  // CI reports it).
  const crypto = require("crypto");
  const hashCache = new Map();
  const SITE_ORIGIN = "https://caloric.ro";
  function assetUrl(url) {
    if (typeof url !== "string") return url;
    const m = url.match(/^((?:https:\/\/caloric\.ro)?\/assets\/[^?#"'\s)]+)(?:\?v=[0-9a-f]+)?(#[^"'\s)]*)?$/);
    if (!m) return url;
    const file = path.join(__dirname, "src", m[1].replace(SITE_ORIGIN, ""));
    if (!hashCache.has(file)) {
      let hash = null;
      try {
        hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
      } catch (e) {
        hash = null;
      }
      hashCache.set(file, hash);
    }
    const hash = hashCache.get(file);
    return hash ? `${m[1]}?v=${hash}${m[2] || ""}` : url;
  }
  eleventyConfig.addFilter("assetUrl", assetUrl);

  // site.css is built by Tailwind before Eleventy runs, then copied as-is,
  // so its url()s are versioned in place first (idempotent: an existing
  // ?v= is recomputed, the file is only rewritten if something changed).
  eleventyConfig.on("eleventy.before", () => {
    hashCache.clear();
    const cssFile = path.join(__dirname, "src/assets/css/site.css");
    let css;
    try {
      css = fs.readFileSync(cssFile, "utf8");
    } catch (e) {
      return; // not built yet (eleventy run without the Tailwind step)
    }
    const out = css.replace(/url\((["']?)([^"')]+)\1\)/g, (all, quote, url) => `url(${quote}${assetUrl(url)}${quote})`);
    if (out !== css) fs.writeFileSync(cssFile, out);
    hashCache.delete(cssFile); // its own hash must reflect the rewritten bytes
  });

  // Our scripts are written with long comments for whoever edits them; the
  // visitor's phone doesn't need them. After the build, the copies in
  // _site/assets lose every line that is only a // comment, plus indentation
  // and blank lines (~30% less to download after compression, which keeps
  // the calculator pages inside the 20 KB script budget in lighthouserc.json).
  // Deliberately simple, so it can't break the code: no line is joined or
  // shortened, so automatic semicolons work exactly as in the source. It is
  // safe only because these files have no multi-line strings or template
  // literals (a backtick appears in comments only): the build stops if one
  // shows up, instead of changing its text. A ?v= hash is computed from the
  // source, so it still changes whenever the source does.
  const LEAN_SCRIPTS = ["site.js", "calc.js", "energy-model.js"];
  eleventyConfig.on("eleventy.after", ({ dir } = {}) => {
    const outDir = path.join(__dirname, (dir && dir.output) || "_site", "assets");
    for (const name of LEAN_SCRIPTS) {
      const file = path.join(outDir, name);
      let src;
      try {
        src = fs.readFileSync(file, "utf8");
      } catch (e) {
        continue; // not copied (dev server serves src/ directly)
      }
      // Drop // comment lines and /* ... */ blocks that start a line.
      let inBlock = false;
      const code = src.split("\n").filter((line) => {
        const t = line.trim();
        if (inBlock) {
          if (t.includes("*/")) inBlock = false;
          return false;
        }
        if (t.startsWith("/*")) {
          inBlock = !t.includes("*/", 2);
          return false;
        }
        return !t.startsWith("//");
      });
      if (code.some((line) => line.includes("`") || /\\$/.test(line))) {
        throw new Error(`${name}: template literal or line continuation outside a comment; update the comment stripper in .eleventy.js`);
      }
      const lean = code.map((line) => line.trim()).filter(Boolean).join("\n") + "\n";
      fs.writeFileSync(file, lean);
    }
  });

  // HTML comments are notes for whoever edits the templates, not for
  // visitors: on the homepage they were ~1.5 KB of every compressed page
  // load. Stripped from the output, except inside <script>, <style>, <pre>
  // and <textarea>, whose content is left exactly as written.
  eleventyConfig.addTransform("strip-html-comments", function (content) {
    const outputPath = (this.page && this.page.outputPath) || arguments[1] || "";
    if (!String(outputPath).endsWith(".html")) return content;
    // Replaced until nothing changes, so nested or overlapping markers
    // cannot leave a partial "<!--" behind (CodeQL: incomplete
    // multi-character sanitization). The input is our own template output,
    // but the transform should be correct for any input.
    const stripComments = (text) => {
      let previous;
      do {
        previous = text;
        text = text.replace(/<!--[\s\S]*?-->\n?/g, "");
      } while (text !== previous);
      return text;
    };
    return content
      .split(/(<(script|style|pre|textarea)\b[\s\S]*?<\/\2>)/i)
      .map((part, i) => (i % 3 === 0 ? stripComments(part) : i % 3 === 1 ? part : ""))
      .join("");
  });

  eleventyConfig.addTransform("asset-versions", function (content) {
    const outputPath = (this.page && this.page.outputPath) || arguments[1] || "";
    if (!String(outputPath).endsWith(".html")) return content;
    return content.replace(/(\s(?:src|href)=")([^"]+)(")/g, (all, pre, url, post) => pre + assetUrl(url) + post)
      .replace(/(\s(?:srcset|imagesrcset)=")([^"]+)(")/g, (all, pre, list, post) =>
        pre + list.split(",").map((part) => part.replace(/^(\s*)(\S+)/, (x, ws, url) => ws + assetUrl(url))).join(",") + post);
  });

  // Content Security Policy — 2026-12-09. The directives live in
  // src/_data/csp.js (with the reason for each host). Written as a <meta>
  // right after <meta charset>, before any script, with the SHA-256 hash of
  // every inline <script> on the page added to script-src, so the policy
  // always matches the page's own inline code. JSON-LD blocks are data,
  // not code, and need no hash. Runs after every other transform, so it
  // hashes the final bytes.
  const cspDirectives = require("./src/_data/csp.js");
  eleventyConfig.addTransform("csp", function (content) {
    const outputPath = (this.page && this.page.outputPath) || arguments[1] || "";
    if (!String(outputPath).endsWith(".html")) return content;
    const hashes = [];
    // End tag matched as the HTML parser does: "</script", then anything up
    // to ">" (so "</script >" and "</SCRIPT foo>" count too; CodeQL
    // js/bad-tag-filter).
    content.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi, (all, attrs, body) => {
      if (/\ssrc=/i.test(attrs)) return all;
      const type = (attrs.match(/\stype="([^"]*)"/i) || [])[1];
      if (type && !/^(module|text\/javascript|application\/javascript)$/i.test(type)) return all;
      const h = `'sha256-${crypto.createHash("sha256").update(body, "utf8").digest("base64")}'`;
      if (!hashes.includes(h)) hashes.push(h);
      return all;
    });
    const policy = Object.entries(cspDirectives)
      .map(([name, values]) => {
        const list = name === "script-src" ? [values[0], ...hashes, ...values.slice(1)] : values;
        return [name, ...list].join(" ");
      })
      .join("; ");
    const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
    return content.replace(/(<meta charset="[^"]*">)/i, `$1\n${tag}`);
  });

  // Product-modal gallery data, ready for the browser: versioned URLs and
  // each local image's AVIF/WebP siblings (when they exist, see
  // imageSiblings), so site.js no longer keeps its own hand-maintained list
  // of which images have lighter formats.
  // Stock photos (Unsplash, files named /assets/stock-*) show generic
  // equipment, not Caloric's work or a specific brand's product. Every
  // place that shows one marks it "Imagine ilustrativă" (2026-12-11, legal
  // audit: a picture should not suggest work or products it doesn't show,
  // Legea 363/2007 on misleading practices). The file-name prefix is the
  // single source of truth, so a new stock-* image is labelled by itself.
  const isStockImage = (src) => /^\/assets\/stock-/.test(String(src || ""));
  eleventyConfig.addFilter("isStock", isStockImage);

  eleventyConfig.addFilter("modalImagesJson", function (images) {
    const list = (images || []).map((img) => {
      const sib = imageSiblings(img.src);
      return Object.assign({}, img, {
        illustrative: isStockImage(img.src),
        src: assetUrl(img.src),
        avif: sib.avif ? assetUrl(sib.avif) : null,
        webp: sib.webp ? assetUrl(sib.webp) : null,
      });
    });
    return JSON.stringify(list);
  });

  // JSON-LD built as real objects and serialized, never by pasting strings
  // into a JSON template: a "&" or a quote in a title can then never break
  // the JSON, and "</" is escaped so the text can never close the <script>.
  const toJsonLd = (obj) => JSON.stringify(obj, null, 2).replace(/</g, "\\u003c");
  eleventyConfig.addFilter("breadcrumbJsonLd", function (breadcrumb) {
    return toJsonLd({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: (breadcrumb || []).map((b, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: b.name,
        item: SITE_ORIGIN + b.url,
      })),
    });
  });
  // Service page structured data (T15): the Service, linked to the business
  // by @id, plus FAQPage when the page has questions. Prices as an Offer
  // with a minimum price, matching the "de la ... lei" on the page.
  eleventyConfig.addFilter("serviceJsonLd", function (page, name, description, priceFrom, faq, serviceType) {
    const url = SITE_ORIGIN + page.url;
    const graph = [
      Object.assign(
        {
          "@type": "Service",
          "@id": `${url}#service`,
          name,
          description,
          url,
          serviceType: serviceType || name,
          provider: { "@id": `${SITE_ORIGIN}/#business` },
          areaServed: { "@type": "City", name: "Brăila" },
        },
        priceFrom
          ? {
              offers: {
                "@type": "Offer",
                priceCurrency: "RON",
                priceSpecification: { "@type": "PriceSpecification", minPrice: Number(priceFrom), priceCurrency: "RON" },
              },
            }
          : {}
      ),
    ];
    if (faq && faq.length) {
      graph.push({
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      });
    }
    return toJsonLd({ "@context": "https://schema.org", "@graph": graph });
  });

  // Content pages (layouts/page.njk), 2026-12-10: Article structured data
  // for guides and calculators (articleType false skips it, e.g. "Despre
  // noi"), plus FAQPage when the page has questions.
  eleventyConfig.addFilter("articleJsonLd", function (page, headline, description, updated, faq, articleType) {
    const url = SITE_ORIGIN + page.url;
    const graph = [];
    if (articleType !== false) {
      graph.push(Object.assign(
        {
          "@type": articleType || "Article",
          "@id": `${url}#article`,
          headline,
          description,
          url,
          inLanguage: "ro",
          author: { "@id": `${SITE_ORIGIN}/#business` },
          publisher: { "@id": `${SITE_ORIGIN}/#business` },
          image: `${SITE_ORIGIN}/${eleventyConfig.getFilter("ogImageFor")(page.url)}`,
        },
        updated ? { dateModified: String(updated), datePublished: String(updated) } : {}
      ));
    }
    if (faq && faq.length) {
      graph.push({
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      });
    }
    if (!graph.length) graph.push({ "@type": "WebPage", "@id": url, url, name: headline, description });
    return toJsonLd({ "@context": "https://schema.org", "@graph": graph });
  });

  // "10 decembrie 2026" from "2026-12-10".
  eleventyConfig.addFilter("roDate", function (iso) {
    const months = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}` : String(iso || "");
  });

  // Minutes to read the page text (about 200 words a minute, at least 1).
  eleventyConfig.addFilter("readingTime", function (html) {
    const words = String(html || "").replace(/<script\b[\s\S]*?<\/script\b[^>]*>|<style\b[\s\S]*?<\/style\b[^>]*>/gi, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  });

  // Service pages (src/servicii/*.md), in front-matter `order`, without the
  // noindex ones: what the footer and the homepage list.
  eleventyConfig.addCollection("serviceList", (api) =>
    api
      .getFilteredByTag("services")
      .filter((p) => !p.data.noindex)
      .sort((a, b) => (a.data.order || 99) - (b.data.order || 99))
  );

  // Guides (src/ghiduri/*.md), in front-matter `order`: the /ghiduri/ hub,
  // the homepage teaser and the 404 page list them.
  eleventyConfig.addCollection("guideList", (api) =>
    api
      .getFilteredByTag("guides")
      .filter((p) => !p.data.noindex)
      .sort((a, b) => (a.data.order || 99) - (b.data.order || 99))
  );

  eleventyConfig.addFilter("inCategory", (pages, id) => (pages || []).filter((p) => p.data.category === id));

  eleventyConfig.addFilter("webpSrc", function (src) {
    // Accepts "/assets/foo.jpg" (absolute, 2026-12-08) or legacy "assets/foo.jpg".
    if (typeof src !== "string" || !/^\/?assets\//.test(src) || !/\.jpe?g$/i.test(src)) {
      return null;
    }
    const webpUrl = src.replace(/\.jpe?g$/i, ".webp");
    const webpOnDisk = path.join(__dirname, "src", webpUrl.replace(/^\//, ""));
    return fs.existsSync(webpOnDisk) ? webpUrl : null;
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    // .njk for real templates, .html so a stray static HTML file (if we
    // ever need one) still gets copied through untouched.
    templateFormats: ["njk", "html", "md"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};

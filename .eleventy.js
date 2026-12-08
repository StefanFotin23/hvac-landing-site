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
  // needed per-file. Only siteassets are eligible (not the Unsplash-hosted
  // stock photos used for a few service cards — those are hotlinked, not
  // ours to convert).
  // gitLastmod(inputPath) — 2026-12-08, sitemap pass. A page's <lastmod> is
  // the date of the newest commit touching the page itself OR anything every
  // page is built from (layout/partials, _data, css). Before this, every URL
  // got the build date, so the sitemap claimed "everything changed" on every
  // deploy, which teaches Google to ignore lastmod. Needs full git history in
  // CI (deploy.yml checks out with fetch-depth: 0); falls back to today if
  // git isn't available.
  const { execFileSync } = require("child_process");
  const lastmodCache = new Map();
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
    templateFormats: ["njk", "html"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};

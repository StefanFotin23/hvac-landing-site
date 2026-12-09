// Directory data for the guides in src/ghiduri/ (2026-12-10). A new guide
// is ONE Markdown file here:
//   URL         /ghiduri/<file name>/
//   layout      layouts/page.njk (header, text, contact box, related, FAQ)
//   collection  "guides": the /ghiduri/ page, footer, sitemap
//   breadcrumb  Acasă › Ghiduri › <navTitle or title>, visible + JSON-LD
// Front matter: see the comment at the top of layouts/page.njk. Keep
// `updated` current when the content changes (it is shown and sent to
// Google as dateModified). New indexable pages must also be added to
// lighthouserc.json (check_site.py says so) and get a preview card
// (python3 scripts/make_og_images.py).
module.exports = {
  layout: "layouts/page.njk",
  tags: ["guides"],
  permalink: (data) => `ghiduri/${data.page.fileSlug}/index.html`,
  isHome: false,
  navActive: "ghiduri",
  kicker: "Ghid Caloric",
  eleventyComputed: {
    pageLabel: (data) => data.navTitle || data.title,
    formSubject: (data) => `Cerere ofertă nouă - Caloric (ghid: ${data.navTitle || data.title})`,
    breadcrumb: (data) => [
      { name: "Acasă", url: "/" },
      { name: "Ghiduri", url: "/ghiduri/" },
      { name: data.navTitle || data.title, url: `/ghiduri/${data.page.fileSlug}/` },
    ],
  },
};

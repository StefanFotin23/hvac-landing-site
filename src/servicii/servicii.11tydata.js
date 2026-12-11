// Directory data for every service page in src/servicii/ (task T14,
// 2026-12-09). A new service page is ONE Markdown file here; everything
// else follows from this file and from layouts/service.njk:
//
//   URL         /servicii/<file name>/        (montaj-aer-conditionat.md -> /servicii/montaj-aer-conditionat/)
//   layout      layouts/service.njk
//   collection  "services": footer list, links under the matching category
//               on the homepage, sitemap. noindex pages are left out of
//               all three (use that to test a page on the live site first).
//   breadcrumb  Acasă › Servicii › <navTitle or title>, visible + JSON-LD
//   form        the lead form's subject and hidden "serviciu" field name
//               the page, so every lead says where it came from
//
// Front matter reference and a copy-ready template: docs/SERVICII.md.
module.exports = {
  layout: "layouts/service.njk",
  tags: ["services"],
  permalink: (data) => `servicii/${data.page.fileSlug}/index.html`,
  isHome: false,
  navActive: "servicii",
  eleventyComputed: {
    pageLabel: (data) => data.navTitle || data.title,
    serviceName: (data) => data.serviceName || data.navTitle || data.title,
    formSubject: (data) => `Cerere ofertă nouă - Caloric (${data.navTitle || data.title})`,
    breadcrumb: (data) => [
      { name: "Acasă", url: "/" },
      { name: "Servicii", url: "/servicii/" },
      { name: data.navTitle || data.title, url: `/servicii/${data.page.fileSlug}/` },
    ],
    // Pages marked noindex stay out of the sitemap as well.
    sitemap: (data) => (data.noindex ? false : data.sitemap),
  },
};

#!/usr/bin/env node
// Turns the raw Lighthouse CI output (.lighthouseci/lhr-*.json, one file per
// run) into something a person can read at a glance:
//
//   - a Markdown table, one row per page: the four category scores and the
//     lab Core Web Vitals, as the MEDIAN of all runs (the same aggregation
//     lighthouserc.json asserts on), plus a link to the full HTML report;
//   - the list of failed assertions, if `lhci assert` wrote any;
//   - GitHub annotations, so the numbers also show on the PR's Checks tab
//     without opening the run;
//   - metrics.json, the machine-readable version, kept as an artifact and
//     appended to the long-term history by the production audit.
//
// No dependencies. Usage:
//   node scripts/lhci-report.mjs --dir .lighthouseci --label "PR, lab" \
//     [--json report/metrics.json] [--md report/summary.md]

import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => {
    if (cur.startsWith("--")) acc.push([cur.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
    return acc;
  }, [])
);
const dir = args.dir || ".lighthouseci";
const label = args.label || "Lighthouse";

const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const METRICS = {
  lcp: "largest-contentful-paint",
  fcp: "first-contentful-paint",
  tbt: "total-blocking-time",
  cls: "cumulative-layout-shift",
  si: "speed-index",
  bytes: "total-byte-weight",
};

const median = (values) => {
  const v = values.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

// http://localhost:41231/daikin/index.html -> /daikin/ ; https://caloric.ro/ -> /
const pageKey = (url) => {
  const u = new URL(url);
  return u.pathname.replace(/index\.html$/, "");
};

if (!existsSync(dir)) {
  console.error(`No ${dir} directory: did lhci collect run?`);
  process.exit(2);
}
const lhrs = readdirSync(dir)
  .filter((f) => /^lhr-.*\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
if (!lhrs.length) {
  console.error(`No lhr-*.json files in ${dir}`);
  process.exit(2);
}

const links = existsSync(join(dir, "links.json")) ? JSON.parse(readFileSync(join(dir, "links.json"), "utf8")) : {};
const linkFor = (path) => {
  for (const [url, link] of Object.entries(links)) if (pageKey(url) === path) return link;
  return null;
};

const byPage = new Map();
for (const lhr of lhrs) {
  const key = pageKey(lhr.requestedUrl || lhr.finalUrl);
  if (!byPage.has(key)) byPage.set(key, []);
  byPage.get(key).push(lhr);
}

const formFactor = lhrs[0].configSettings?.formFactor || "mobile";
const pages = [...byPage.entries()]
  .sort(([a], [b]) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)))
  .map(([path, runs]) => {
    const scores = Object.fromEntries(
      CATEGORIES.map((c) => [c, median(runs.map((r) => (r.categories[c]?.score ?? NaN) * 100))])
    );
    const metrics = Object.fromEntries(
      Object.entries(METRICS).map(([k, id]) => [k, median(runs.map((r) => r.audits[id]?.numericValue))])
    );
    metrics.requests = median(runs.map((r) => r.audits["network-requests"]?.details?.items?.length));
    // Any non-perfect, weighted audit outside performance: that's what
    // a score below 100 is made of, so list it right next to the number.
    const failing = new Set();
    for (const r of runs) {
      for (const c of ["accessibility", "best-practices", "seo"]) {
        for (const ref of r.categories[c]?.auditRefs || []) {
          const a = r.audits[ref.id];
          if (ref.weight > 0 && a && a.score !== null && a.score < 1) failing.add(`${c}: ${ref.id}`);
        }
      }
    }
    return {
      path,
      url: runs[0].requestedUrl,
      runs: runs.length,
      lighthouseVersion: runs[0].lighthouseVersion,
      scores,
      metrics,
      failingAudits: [...failing],
      report: linkFor(path),
    };
  });

const assertionsFile = join(dir, "assertion-results.json");
const assertions = existsSync(assertionsFile) ? JSON.parse(readFileSync(assertionsFile, "utf8")) : [];
const failed = assertions.filter((a) => !a.passed);

// ---- Markdown ----------------------------------------------------------
const fmtScore = (s) => (s === null ? "n/a" : `${Math.round(s)}`);
const ms = (v) => (v === null ? "n/a" : v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`);
const kb = (v) => (v === null ? "n/a" : `${Math.round(v / 1024)} KB`);
const mark = (s) => (s === null ? "" : s >= 90 ? "🟢 " : s >= 50 ? "🟠 " : "🔴 ");

const md = [];
md.push(`### ${label}: Lighthouse ${pages[0]?.lighthouseVersion || ""}, ${formFactor}, median of ${pages[0]?.runs} runs per page`);
md.push("");
md.push("| Page | Performance | Accessibility | Best practices | SEO | LCP | FCP | TBT | CLS | Speed Index | Weight | Requests | Report |");
md.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const p of pages) {
  const s = p.scores;
  const m = p.metrics;
  md.push(
    `| \`${p.path}\` | ${mark(s.performance)}${fmtScore(s.performance)} | ${mark(s.accessibility)}${fmtScore(s.accessibility)} | ${mark(s["best-practices"])}${fmtScore(s["best-practices"])} | ${mark(s.seo)}${fmtScore(s.seo)} | ${ms(m.lcp)} | ${ms(m.fcp)} | ${ms(m.tbt)} | ${m.cls === null ? "n/a" : m.cls.toFixed(3)} | ${ms(m.si)} | ${kb(m.bytes)} | ${m.requests ?? "n/a"} | ${p.report ? `[open](${p.report})` : "artifact"} |`
  );
}
const withFailing = pages.filter((p) => p.failingAudits.length);
if (withFailing.length) {
  md.push("");
  md.push("**Audits below 100 (accessibility, best practices, SEO):**");
  for (const p of withFailing) md.push(`- \`${p.path}\`: ${p.failingAudits.join(", ")}`);
}
md.push("");
if (assertions.length) {
  md.push(failed.length ? `**${failed.length} threshold(s) failed:**` : `All ${assertions.length} thresholds passed.`);
  for (const a of failed) {
    const actual = typeof a.actual === "number" ? +a.actual.toFixed(3) : a.actual;
    md.push(`- ${a.level === "error" ? "❌" : "⚠️"} \`${pageKey(a.url)}\` ${a.auditProperty ? `${a.auditId}.${a.auditProperty}` : a.auditId || a.name}: ${actual} (needs ${a.operator} ${a.expected})`);
  }
}
const markdown = md.join("\n") + "\n";

// ---- Outputs -----------------------------------------------------------
process.stdout.write(markdown);
if (args.md) {
  mkdirSync(dirname(args.md), { recursive: true });
  writeFileSync(args.md, markdown);
}
if (args.json) {
  mkdirSync(dirname(args.json), { recursive: true });
  writeFileSync(
    args.json,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        label,
        formFactor,
        commit: process.env.GITHUB_SHA || null,
        run: process.env.GITHUB_RUN_ID
          ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
          : null,
        pages,
        failedAssertions: failed,
      },
      null,
      2
    )
  );
}
// Workflow-command escaping: property values (title=) must not contain raw
// "," or ":", messages must not contain raw newlines.
const prop = (v) => String(v).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A").replace(/:/g, "%3A").replace(/,/g, "%2C");
const msg = (v) => String(v).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
if (process.env.GITHUB_ACTIONS === "true") {
  for (const p of pages) {
    const s = p.scores;
    const m = p.metrics;
    console.error(
      `::notice title=${prop(`${label} ${formFactor} ${p.path}`)}::${msg(`perf ${fmtScore(s.performance)} · a11y ${fmtScore(s.accessibility)} · bp ${fmtScore(s["best-practices"])} · seo ${fmtScore(s.seo)} · LCP ${ms(m.lcp)} · FCP ${ms(m.fcp)} · TBT ${ms(m.tbt)} · CLS ${m.cls?.toFixed(3)} · ${kb(m.bytes)}${p.failingAudits.length ? " · below 100: " + p.failingAudits.join(", ") : ""}`)}`
    );
  }
  for (const a of failed) {
    const actual = typeof a.actual === "number" ? +a.actual.toFixed(3) : a.actual;
    console.error(
      `::${a.level === "error" ? "error" : "warning"} title=${prop(`${label} threshold`)}::${msg(`${pageKey(a.url)} ${a.auditId || a.name}${a.auditProperty ? "." + a.auditProperty : ""} = ${actual}, needs ${a.operator} ${a.expected}`)}`
    );
  }
}

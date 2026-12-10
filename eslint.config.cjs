// Browser-compatibility check only, no style rules: flags any Web or JS API
// in site.js, calc.js and energy-model.js that a browser from package.json's "browserslist" lacks.
// Runs in CI (.github/workflows/quality.yml). eslint and the plugin are
// installed there with --no-save, so they never enter package.json or the
// lockfile and the site build itself stays dependency-free.
const compat = require("eslint-plugin-compat");

module.exports = [
  {
    files: ["src/assets/site.js", "src/assets/calc.js", "src/assets/energy-model.js"],
    // ES2018 syntax ceiling: what every "since 2018" browser can parse.
    languageOptions: { ecmaVersion: 2018, sourceType: "script" },
    plugins: { compat },
    settings: {
      lintAllEsApis: true,
      polyfills: [
        // Feature-detected in site.js, with a working fallback when missing:
        "IntersectionObserver",
        // calc.js: "copy link" uses the share sheet or the clipboard when the
        // browser has them, and falls back to window.prompt otherwise.
        "navigator.share",
        "navigator.clipboard",
        // False positive: MDN lists document.body from Firefox 60 because it
        // moved from HTMLDocument to Document then; it works in every Firefox.
        "document.body",
      ],
    },
    rules: { "compat/compat": "error" },
  },
];

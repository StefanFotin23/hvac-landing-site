// Browser-compatibility check only, no style rules: flags any Web or JS API
// in site.js that a browser from package.json's "browserslist" lacks.
// Runs in CI (.github/workflows/quality.yml). eslint and the plugin are
// installed there with --no-save, so they never enter package.json or the
// lockfile and the site build itself stays dependency-free.
const compat = require("eslint-plugin-compat");

module.exports = [
  {
    files: ["src/assets/site.js"],
    // ES2018 syntax ceiling: what every "since 2018" browser can parse.
    languageOptions: { ecmaVersion: 2018, sourceType: "script" },
    plugins: { compat },
    settings: {
      lintAllEsApis: true,
      // Feature-detected in site.js, with a working fallback when missing:
      polyfills: ["IntersectionObserver"],
    },
    rules: { "compat/compat": "error" },
  },
];

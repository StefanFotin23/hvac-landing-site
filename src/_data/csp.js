// Content Security Policy — 2026-12-09.
//
// What the browser may load or connect to on caloric.ro. Anything not
// listed is blocked, so an injected <script> or a tampered third-party URL
// cannot run or send data elsewhere. The build ("csp" transform in
// .eleventy.js) writes this as a <meta http-equiv="Content-Security-Policy">
// right after <meta charset> on every page, and adds the SHA-256 hash of
// each inline <script> to script-src on its own, so editing the small
// bootstrap script in base.njk needs no change here. scripts/check_site.py
// fails the build if an inline script is missing from the policy.
//
// Clickjacking (frame-ancestors) cannot be set from a <meta>; Cloudflare's
// X-Frame-Options: SAMEORIGIN header covers it.
//
// Adding a service: put its hosts in the directives it needs, following the
// provider's own CSP documentation, and say which feature needs it.
module.exports = {
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    // GA4, only after consent to statistics (site.js loadAnalytics)
    "https://*.googletagmanager.com",
    // Cloudflare Web Analytics beacon, only after consent to statistics
    "https://static.cloudflareinsights.com",
    // Web3Forms client, loaded when the contact form scrolls into view; it
    // renders the hCaptcha anti-spam widget
    "https://web3forms.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
  ],
  // 'unsafe-inline' for style="" attributes (reveal delays, product modal)
  // and the styles hCaptcha injects; inline styles cannot run code.
  "style-src": ["'self'", "'unsafe-inline'", "https://hcaptcha.com", "https://*.hcaptcha.com"],
  "img-src": [
    "'self'",
    "data:",
    "https://images.unsplash.com",
    "https://*.google-analytics.com",
    "https://*.googletagmanager.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
  ],
  "font-src": ["'self'"],
  "connect-src": [
    "'self'",
    // Contact form submit
    "https://api.web3forms.com",
    // Google rating and review count next to the reviews link
    "https://places.googleapis.com",
    // GA4 measurement (after consent)
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://*.googletagmanager.com",
    // Cloudflare Web Analytics (after consent)
    "https://cloudflareinsights.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
  ],
  // Map and Facebook page, only after consent to external content; hCaptcha
  "frame-src": [
    "https://www.google.com",
    "https://maps.google.com",
    "https://www.facebook.com",
    "https://hcaptcha.com",
    "https://*.hcaptcha.com",
  ],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'", "https://api.web3forms.com"],
  "upgrade-insecure-requests": [],
};

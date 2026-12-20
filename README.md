# Event Specialty Partners (ESP)

Static website for **Event Specialty Partners** — global corporate events, weddings, social gatherings, concerts, fashion showcases, and culinary experiences.

## Architecture

Zero-build, zero-dependency ES2024 architecture powered by **ProtectJS v3.1.0**:

- [`index.html`](./index.html) — Semantic HTML5 landmarks, skip link, mobile menu drawer with ARIA and keyboard navigation, SEO/Open Graph meta tags, and `loading="lazy" decoding="async"` on below-the-fold images (external AOS CDN removed in favor of native `IntersectionObserver`).
- [`assets/images/`](./assets/images/) — All 18 site imagery assets organized cleanly out of the repository root.
- [`src/protect.esm.js`](./src/protect.esm.js) — Vendored ProtectJS v3.1.0 ES module bundle.
- [`src/contracts.js`](./src/contracts.js) — ProtectJS boundary validation schemas (`defineContract`, `createBoundary`, `email`, `minLength`, `maxLength`, `oneOf`, `optional`).
- [`src/app.js`](./src/app.js) — `EspSiteController` protected with `__Protect__` (`mode: 'fast'`), `createReactiveStore`, `createSignal`, and `createComputed` managing sticky auto-hide navigation, mobile drawer state, scroll reveal observers, and contact form submissions.
- [`src/styles.css`](./src/styles.css) — Layered CSS (`@layer`) with custom properties, responsive layouts, accessible focus rings, and `prefers-reduced-motion` support.
- [`tests/verify.test.mjs`](./tests/verify.test.mjs) — Node test suite validating ProtectJS contracts, state transitions, private vault encapsulation, and every local HTML/CSS image path.

## Local Verification

```bash
node --check src/contracts.js
node --check src/app.js
node --test tests/verify.test.mjs
```

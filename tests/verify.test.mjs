import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { VERSION } from '../src/protect.esm.js';
import {
  NAV_SECTIONS,
  validateInquiry,
  validateSectionTarget,
} from '../src/contracts.js';
import {
  EspSiteController,
  createEspStore,
} from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

test('ProtectJS v3.1.0 loads and contracts validate contact inquiries', () => {
  assert.equal(VERSION, '3.1.0');
  assert.ok(NAV_SECTIONS.includes('excellence'));

  const valid = validateInquiry({
    firstName: 'Jordan',
    lastName: 'Ellis',
    email: 'jordan@example.com',
    message: 'Interested in planning an executive conference in Scottsdale.',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data.fullName, 'Jordan Ellis');

  const invalid = validateInquiry({
    firstName: 'J',
    lastName: '',
    email: 'invalid-email',
    message: 'hi',
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.length >= 3);

  assert.equal(validateSectionTarget('services', 'nav').ok, true);
  assert.equal(validateSectionTarget('nonexistent', 'nav').ok, false);
});

test('EspSiteController enforces ProtectJS fast-mode contracts and reactive state', () => {
  const controller = new EspSiteController(createEspStore());

  assert.equal(controller.toggleMenu(), true);
  assert.equal(controller.isHeaderPinned.get(), true);
  assert.equal(controller.toggleMenu(false), false);

  assert.equal(controller.updateScroll(240), true);
  assert.equal(controller.store.get('navHidden'), true);
  assert.equal(controller.isHeaderPinned.get(), false);

  assert.equal(controller.updateScroll(120), false);
  assert.equal(controller.store.get('navHidden'), false);

  assert.equal(controller.navigateTo('excellence'), 'excellence');
  assert.throws(() => controller.navigateTo('unknown-section'), TypeError);
  assert.throws(() => controller.__inquiries, ReferenceError);

  const submitted = controller.submitContact({
    firstName: 'Taylor',
    lastName: 'Reed',
    email: 'taylor@example.com',
    message: 'We would love to discuss a corporate gala for 300 guests.',
  });
  assert.equal(submitted.ok, true);
  assert.equal(submitted.count, 1);
  assert.equal(controller.getStateSnapshot().inquiryCount, 1);
});

test('All 18 images live in assets/images and every HTML/CSS asset reference resolves on disk', () => {
  const imagesDir = path.join(repoRoot, 'assets', 'images');
  const images = fs.readdirSync(imagesDir).filter((f) => /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(f));
  assert.equal(images.length, 18, `Expected 18 images in assets/images, found ${images.length}`);

  const rootImages = fs.readdirSync(repoRoot).filter((f) => /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(f));
  assert.equal(rootImages.length, 0, `Expected 0 loose images in repo root, found: ${rootImages.join(', ')}`);

  const html = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  const htmlRefs = [...html.matchAll(/(?:src|href|content)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(htmlRefs.length >= 10);
  for (const ref of htmlRefs) {
    const resolved = path.join(repoRoot, ref);
    assert.equal(fs.existsSync(resolved), true, `Broken index.html asset path: ${ref}`);
  }

  const cssPath = path.join(repoRoot, 'src', 'styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  const cssRefs = [...css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map((m) => m[1]);
  assert.ok(cssRefs.length >= 5);
  for (const ref of cssRefs) {
    const resolved = path.resolve(path.dirname(cssPath), ref);
    assert.equal(fs.existsSync(resolved), true, `Broken src/styles.css asset path: ${ref}`);
  }
});

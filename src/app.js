import __Protect__, {
  createComputed,
  createReactiveStore,
  createSignal,
  defineContract,
  oneOf,
  toPlain,
} from './protect.esm.js';
import {
  NAV_SECTIONS,
  validateInquiry,
  validateSectionTarget,
} from './contracts.js';

export const SCROLL_DIRECTIONS = Object.freeze(['up', 'down']);
export const FORM_STATUSES = Object.freeze(['idle', 'success', 'error']);

export function createEspStore() {
  return createReactiveStore(
    {
      navOpen: false,
      navHidden: false,
      navElevated: false,
      scrollY: 0,
      scrollDirection: 'up',
      activeSection: 'top',
      inquiryCount: 0,
      formStatus: 'idle',
    },
    {
      navOpen: 'boolean',
      navHidden: 'boolean',
      navElevated: 'boolean',
      scrollY: 'number',
      scrollDirection: { test: (v) => SCROLL_DIRECTIONS.includes(v), label: 'ScrollDirection' },
      activeSection: { test: (v) => NAV_SECTIONS.includes(v), label: 'NavSection' },
      inquiryCount: 'number',
      formStatus: { test: (v) => FORM_STATUSES.includes(v), label: 'FormStatus' },
    },
    { name: 'EspSiteStore' }
  );
}

const EspSiteControllerBase = class EspSiteController {
  constructor(store = createEspStore()) {
    this.store = store;
    this.revealedCount = createSignal(0, 'number', { name: 'revealedCount' });
    this.isHeaderPinned = createComputed(
      [this.store],
      () => this.store.get('navOpen') || !this.store.get('navHidden'),
      'boolean',
      { name: 'isHeaderPinned' }
    );
    this.__inquiries = [];
    this.__Interface__ = defineContract({
      toggleMenu: {
        __boundary: true,
        __params: ['boolean?'],
        __return: 'boolean',
      },
      updateScroll: {
        __boundary: true,
        __params: ['number'],
        __return: 'boolean',
      },
      navigateTo: {
        __boundary: true,
        __params: [oneOf(NAV_SECTIONS)],
        __return: 'string',
      },
      submitContact: {
        __boundary: true,
        __params: ['object'],
        __return: 'object',
      },
    });
  }

  toggleMenu(force) {
    const next = typeof force === 'boolean' ? force : !this.store.get('navOpen');
    this.store.batch((s) => {
      s.set('navOpen', next);
      if (next) s.set('navHidden', false);
    });
    return next;
  }

  updateScroll(nextScrollY) {
    const clampedY = Math.max(0, nextScrollY);
    const prevY = this.store.get('scrollY');
    const direction = clampedY > prevY ? 'down' : 'up';
    const shouldHide = clampedY > 120 && direction === 'down' && !this.store.get('navOpen');

    this.store.batch((s) => {
      s.set('scrollY', clampedY);
      s.set('scrollDirection', direction);
      s.set('navElevated', clampedY > 8);
      s.set('navHidden', shouldHide);
    });

    return shouldHide;
  }

  navigateTo(sectionId) {
    const check = validateSectionTarget(sectionId, 'nav');
    if (!check.ok) {
      throw check.error;
    }
    this.store.batch((s) => {
      s.set('activeSection', sectionId);
      s.set('navOpen', false);
      s.set('navHidden', false);
    });
    return sectionId;
  }

  submitContact(rawPayload) {
    const result = validateInquiry(rawPayload);
    if (!result.ok) {
      this.store.set('formStatus', 'error');
      return result;
    }

    this.__inquiries.push(result.data);
    this.store.batch((s) => {
      s.set('inquiryCount', this.__inquiries.length);
      s.set('formStatus', 'success');
    });

    return {
      ok: true,
      data: result.data,
      count: this.__inquiries.length,
    };
  }

  markRevealed() {
    return this.revealedCount.update((n) => n + 1);
  }

  getStateSnapshot() {
    return toPlain({
      ...this.store.snapshot(),
      revealedCount: this.revealedCount.get(),
      headerPinned: this.isHeaderPinned.get(),
    });
  }
};

export const EspSiteController = __Protect__(false, EspSiteControllerBase, {
  mode: 'fast',
  onViolation: 'throw',
});

const FIELD_MAP = Object.freeze({
  firstName: { inputId: 'first-name', errorId: 'first-name-error', message: 'Please enter your first name (at least 2 characters).' },
  lastName: { inputId: 'last-name', errorId: 'last-name-error', message: 'Please enter your last name (at least 2 characters).' },
  email: { inputId: 'email', errorId: 'email-error', message: 'Please enter a valid email address.' },
  message: { inputId: 'message', errorId: 'message-error', message: 'Please share at least 10 characters about your event.' },
});

function clearErrors(doc) {
  Object.values(FIELD_MAP).forEach(({ inputId, errorId }) => {
    const input = doc.getElementById(inputId);
    const err = doc.getElementById(errorId);
    if (input) input.removeAttribute('aria-invalid');
    if (err) err.textContent = '';
  });
}

function showIssues(doc, issues) {
  let firstInvalid = null;
  for (const issue of issues) {
    const key = String(issue.path || '').replace(/^[^.]*\./, '');
    const meta = FIELD_MAP[key];
    if (!meta) continue;
    const input = doc.getElementById(meta.inputId);
    const err = doc.getElementById(meta.errorId);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      if (!firstInvalid) firstInvalid = input;
    }
    if (err && !err.textContent) {
      err.textContent = meta.message;
    }
  }
  firstInvalid?.focus();
}

export function mountEspSite(doc = document, win = window) {
  const controller = new EspSiteController();
  const nav = doc.querySelector('[data-nav]');
  const navToggle = doc.querySelector('[data-nav-toggle]');
  const navMenu = doc.querySelector('[data-nav-menu]');
  const contactForm = doc.getElementById('contact-form');
  const statusEl = doc.getElementById('contact-status');
  const reducedMotion = win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

  controller.store.subscribe('navOpen', (isOpen) => {
    if (navToggle) navToggle.setAttribute('aria-expanded', String(isOpen));
    if (navMenu) navMenu.classList.toggle('is-open', isOpen);
  });

  controller.store.subscribe('navElevated', (elevated) => {
    if (nav) nav.classList.toggle('is-elevated', elevated);
  });

  controller.isHeaderPinned.subscribe((pinned) => {
    if (nav) nav.classList.toggle('is-hidden', !pinned);
  });

  if (navToggle) {
    navToggle.addEventListener('click', () => {
      controller.toggleMenu();
    });
  }

  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && controller.store.get('navOpen')) {
      controller.toggleMenu(false);
      navToggle?.focus();
    }
  });

  doc.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const href = anchor.getAttribute('href');
      if (!href || href.length < 2) return;
      const sectionId = href.slice(1);
      const target = doc.getElementById(sectionId);
      if (!target) return;

      event.preventDefault();
      if (NAV_SECTIONS.includes(sectionId)) {
        controller.navigateTo(sectionId);
      }

      const navHeight = nav?.offsetHeight ?? 72;
      win.scrollTo({
        top: Math.max(0, target.offsetTop - navHeight),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    });
  });

  win.addEventListener(
    'scroll',
    () => {
      controller.updateScroll(win.scrollY);
    },
    { passive: true }
  );

  if (contactForm) {
    contactForm.addEventListener('input', (event) => {
      const target = event.target;
      if (!(target instanceof win.HTMLElement) || !target.id) return;
      target.removeAttribute('aria-invalid');
      const err = doc.getElementById(`${target.id}-error`);
      if (err) err.textContent = '';
    });

    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();
      clearErrors(doc);

      const formData = new FormData(contactForm);
      const result = controller.submitContact(Object.fromEntries(formData.entries()));

      if (!result.ok) {
        showIssues(doc, result.issues);
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = 'form-status is-error';
          statusEl.textContent = 'Please complete the highlighted fields before sending your message.';
        }
        return;
      }

      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = 'form-status is-success';
        statusEl.textContent = `Thank you, ${result.data.fullName}! We have received your message and will get back to you soon.`;
      }
      contactForm.reset();
    });
  }

  const revealTargets = Array.from(doc.querySelectorAll('[data-reveal]'));
  if (!reducedMotion && 'IntersectionObserver' in win) {
    const observer = new win.IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            controller.markRevealed();
            obs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    for (const el of revealTargets) {
      el.classList.add('reveal-ready');
      observer.observe(el);
    }
  }

  return controller;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountEspSite());
  } else {
    mountEspSite();
  }
}

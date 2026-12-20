import {
  createBoundary,
  defineContract,
  email,
  maxLength,
  minLength,
  oneOf,
  optional,
  validateBoundary,
} from './protect.esm.js';

export const NAV_SECTIONS = Object.freeze([
  'top',
  'experienced',
  'services',
  'specializing',
  'excellence',
  'now',
  'contact',
]);

export const ContactInquirySchema = defineContract({
  firstName: minLength(2, 'first name (at least 2 characters)'),
  lastName: minLength(2, 'last name (at least 2 characters)'),
  email: email('valid email address'),
  message: minLength(10, 'message (at least 10 characters)'),
  eventType: optional(oneOf(['corporate', 'wedding', 'social', 'concert', 'fashion', 'culinary', 'other'])),
});

export const SectionNavigationSchema = defineContract({
  sectionId: oneOf(NAV_SECTIONS),
  source: optional(maxLength(64, 'navigation source label')),
});

export function normalizeInquiry(raw = {}) {
  const normalized = {
    firstName: String(raw.firstName ?? '').trim(),
    lastName: String(raw.lastName ?? '').trim(),
    email: String(raw.email ?? '').trim(),
    message: String(raw.message ?? '').trim(),
  };

  if (raw.eventType !== undefined && String(raw.eventType).trim() !== '') {
    normalized.eventType = String(raw.eventType).trim();
  }

  return normalized;
}

export const submitInquiryBoundary = createBoundary(
  ContactInquirySchema,
  (data) => ({
    ok: true,
    data: {
      ...data,
      fullName: `${data.firstName} ${data.lastName}`.trim(),
      receivedAt: new Date().toISOString(),
    },
  }),
  {
    name: 'EspContactInquiryBoundary',
    onViolation: 'silent',
    fallback: (_err, ctx) => ({
      ok: false,
      issues: ctx?.issues ?? [],
    }),
  }
);

export function validateInquiry(raw) {
  const normalized = normalizeInquiry(raw);
  const check = validateBoundary(ContactInquirySchema, normalized, 'ContactInquiry');
  if (!check.ok) {
    return { ok: false, issues: check.issues };
  }
  return submitInquiryBoundary(normalized);
}

export function validateSectionTarget(sectionId, source) {
  const payload = source === undefined ? { sectionId } : { sectionId, source };
  return validateBoundary(SectionNavigationSchema, payload, 'SectionNavigation');
}

import { z } from 'zod';

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === dateStr;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function calculateNights(checkin: string, checkout: string): number {
  const start = new Date(`${checkin}T00:00:00Z`).getTime();
  const end = new Date(`${checkout}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function formatDisplayDate(dateStr: string): string {
  if (!isValidIsoDate(dateStr)) return dateStr;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!isValidIsoDate(dateStr)) return dateStr;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_ID_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB

export function detectImageMimeFromBuffer(buffer: Buffer): { mimeType: string; ext: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Guard against spreadsheet formula injection
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export const bookingInputSchema = z.object({
  guestName: z
    .string()
    .trim()
    .min(2, 'Please enter the guest full name (at least 2 characters).')
    .max(120, 'Guest name is too long.'),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^\+?[\d\s\-()]{8,20}$/, 'Please enter a valid mobile number (8–20 digits).'),
  checkinDate: z.string().refine(isValidIsoDate, 'Please select a valid check-in date.'),
  checkoutDate: z.string().refine(isValidIsoDate, 'Please select a valid checkout date.'),
  roomsRequired: z.coerce
    .number()
    .int('Number of rooms must be a whole number.')
    .min(1, 'Please request at least 1 room.')
    .max(50, 'Requested room count exceeds allowed limit.'),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, 'Missing booking submission token.')
    .max(120, 'Invalid booking submission token.'),
  consentAccepted: z.preprocess(
    (v) => v === true || v === 'true' || v === '1' || v === 'on',
    z.literal(true, {
      error: 'Please confirm consent for secure ID proof verification.',
    }),
  ),
});

export const createRoomSchema = z.object({
  roomNumber: z
    .string()
    .trim()
    .min(1, 'Room number is required.')
    .max(20, 'Room number is too long.')
    .regex(/^[A-Za-z0-9\-]+$/, 'Room number may only contain letters, numbers, and hyphens.'),
  roomType: z.string().trim().min(2, 'Room type is required.').max(80),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(400),
  maxGuests: z.coerce.number().int().min(1).max(12).default(2),
  nightlyRate: z.coerce.number().int().min(500).max(500000).default(3500),
  amenities: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateRoomSchema = z.object({
  roomType: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(10).max(400).optional(),
  maxGuests: z.coerce.number().int().min(1).max(12).optional(),
  nightlyRate: z.coerce.number().int().min(500).max(500000).optional(),
  isActive: z.boolean().optional(),
});

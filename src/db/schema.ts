import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('guest'), // 'owner' | 'guest'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminCredentials = pgTable('admin_credentials', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(), // scrypt salt:hash
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminSessions = pgTable('admin_sessions', {
  tokenHash: text('token_hash').primaryKey(), // SHA-256 hex digest of bearer token
  username: text('username').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  roomNumber: text('room_number').notNull().unique(),
  roomType: text('room_type').notNull(),
  description: text('description').notNull(),
  maxGuests: integer('max_guests').notNull().default(2),
  nightlyRate: integer('nightly_rate').notNull().default(3500),
  amenities: text('amenities').notNull().default('[]'), // JSON string[]
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    bookingReference: text('booking_reference').notNull().unique(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    guestName: text('guest_name').notNull(),
    mobileNumber: text('mobile_number').notNull(),
    checkinDate: text('checkin_date').notNull(), // YYYY-MM-DD
    checkoutDate: text('checkout_date').notNull(), // YYYY-MM-DD (exclusive)
    roomsRequired: integer('rooms_required').notNull(),
    status: text('status').notNull().default('CONFIRMED'), // 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'
    consentAccepted: boolean('consent_accepted').notNull().default(false),
    consentTimestamp: timestamp('consent_timestamp'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('bookings_created_at_idx').on(table.createdAt),
    index('bookings_dates_status_idx').on(table.checkinDate, table.checkoutDate, table.status),
  ],
);

export const bookingRooms = pgTable(
  'booking_rooms',
  {
    id: serial('id').primaryKey(),
    bookingId: integer('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    roomId: integer('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'restrict' }),
  },
  (table) => [
    uniqueIndex('booking_rooms_booking_room_unique').on(table.bookingId, table.roomId),
    index('booking_rooms_room_id_idx').on(table.roomId),
  ],
);

export const guestDocuments = pgTable('guest_documents', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .notNull()
    .unique()
    .references(() => bookings.id, { onDelete: 'cascade' }),
  storageKey: text('storage_key').notNull().unique(),
  originalFilename: text('original_filename').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  // Base64 payload kept strictly private in PostgreSQL; never exposed via public URLs
  fileData: text('file_data').notNull(),
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
});

export const bookingsRelations = relations(bookings, ({ many, one }) => ({
  allocatedRooms: many(bookingRooms),
  document: one(guestDocuments, {
    fields: [bookings.id],
    references: [guestDocuments.bookingId],
  }),
}));

export const roomsRelations = relations(rooms, ({ many }) => ({
  bookingAllocations: many(bookingRooms),
}));

export const bookingRoomsRelations = relations(bookingRooms, ({ one }) => ({
  booking: one(bookings, {
    fields: [bookingRooms.bookingId],
    references: [bookings.id],
  }),
  room: one(rooms, {
    fields: [bookingRooms.roomId],
    references: [rooms.id],
  }),
}));

export const guestDocumentsRelations = relations(guestDocuments, ({ one }) => ({
  booking: one(bookings, {
    fields: [guestDocuments.bookingId],
    references: [bookings.id],
  }),
}));

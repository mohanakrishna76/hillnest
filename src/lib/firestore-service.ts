import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_OWNER_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase.ts';
import type {
  AdminBookingItem,
  AdminRoomStatusItem,
  BookingConfirmation,
  BookingStatus,
  DashboardStatsResponse,
  ResortRoom,
  RoomAvailabilityResponse,
} from './api-types.ts';
import {
  addDaysIso,
  calculateNights,
  getTodayIsoDate,
  isValidIsoDate,
  sanitizeCsvCell,
} from './validation.ts';
import { RESORT_IMAGES } from './images.ts';

const ROOMS_COLLECTION = 'rooms';
const ROOM_LOCKS_COLLECTION = 'roomLocks';
const BOOKINGS_COLLECTION = 'bookings';
const GUEST_DOCUMENTS_COLLECTION = 'guestDocuments';
const ADMINS_COLLECTION = 'admins';

export const MAX_FIRESTORE_IMAGE_BYTES = 700 * 1024; // ~933 KB base64, safely under 1 MiB doc limit
export const MAX_NIGHTS_PER_BOOKING = 31;

function tsToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function getNightDates(checkinDate: string, checkoutDate: string): string[] {
  const nights = calculateNights(checkinDate, checkoutDate);
  if (nights <= 0) return [];
  const dates: string[] = [];
  for (let i = 0; i < nights; i += 1) {
    dates.push(addDaysIso(checkinDate, i));
  }
  return dates;
}

function mapRoomDoc(id: string, data: Record<string, unknown>): ResortRoom {
  const amenitiesRaw = data['amenities'];
  const amenities = Array.isArray(amenitiesRaw)
    ? amenitiesRaw.filter((item): item is string => typeof item === 'string')
    : [];
  return {
    id,
    roomNumber: String(data['roomNumber'] ?? ''),
    roomType: String(data['roomType'] ?? ''),
    description: String(data['description'] ?? ''),
    maxGuests: Number(data['maxGuests'] ?? 2),
    nightlyRate: Number(data['nightlyRate'] ?? 3500),
    amenities,
    imageUrl: String(data['imageUrl'] ?? RESORT_IMAGES.room101),
    isActive: Boolean(data['isActive']),
    createdAt: tsToIso(data['createdAt']),
  };
}

function mapBookingDoc(id: string, data: Record<string, unknown>): AdminBookingItem {
  const allocatedRooms = Array.isArray(data['allocatedRooms'])
    ? data['allocatedRooms'].filter((v): v is string => typeof v === 'string')
    : [];
  const allocatedRoomIds = Array.isArray(data['allocatedRoomIds'])
    ? data['allocatedRoomIds'].filter((v): v is string => typeof v === 'string')
    : [];
  return {
    id,
    bookingReference: String(data['bookingReference'] ?? ''),
    guestName: String(data['guestName'] ?? ''),
    mobileNumber: String(data['mobileNumber'] ?? ''),
    checkinDate: String(data['checkinDate'] ?? ''),
    checkoutDate: String(data['checkoutDate'] ?? ''),
    roomsRequired: Number(data['roomsRequired'] ?? allocatedRooms.length ?? 1),
    allocatedRoomIds,
    allocatedRooms,
    status: (data['status'] as BookingStatus) ?? 'CONFIRMED',
    consentAccepted: Boolean(data['consentAccepted']),
    createdAt: tsToIso(data['createdAt']),
    updatedAt: tsToIso(data['updatedAt']),
    documentId: id,
    documentFilename: typeof data['documentFilename'] === 'string' ? data['documentFilename'] : null,
    documentMimeType: typeof data['documentMimeType'] === 'string' ? data['documentMimeType'] : null,
    documentFileSize: typeof data['documentFileSize'] === 'number' ? data['documentFileSize'] : null,
    documentUploadedAt: tsToIso(data['createdAt']),
  };
}

function sortRoomsByNumber<T extends { roomNumber: string }>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }),
  );
}

function generateBookingReference(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `RES-${year}-${suffix}`;
}

function isPermissionError(err: unknown): boolean {
  return (
    err instanceof Error &&
    /missing or insufficient permissions|permission-denied/i.test(err.message)
  );
}

export class BookingRuleError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export function extractFirestoreErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof BookingRuleError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (/missing or insufficient permissions/i.test(parsed.error)) {
          return 'You do not have permission to perform this action.';
        }
        return parsed.error;
      }
    } catch {
      if (/missing or insufficient permissions/i.test(error.message)) {
        return 'You do not have permission to perform this action.';
      }
      return error.message;
    }
  }
  return fallback;
}

export async function isAuthorizedAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, ADMINS_COLLECTION, user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ==========================================
// PUBLIC ROOMS & AVAILABILITY
// ==========================================

export async function listActiveRooms(): Promise<ResortRoom[]> {
  try {
    const q = query(
      collection(db, ROOMS_COLLECTION),
      where('isActive', '==', true),
      limit(50),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapRoomDoc(d.id, d.data()));
    return sortRoomsByNumber(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ROOMS_COLLECTION);
  }
}

export async function checkRoomAvailability(
  checkinDate: string,
  checkoutDate: string,
): Promise<RoomAvailabilityResponse> {
  if (!isValidIsoDate(checkinDate) || !isValidIsoDate(checkoutDate)) {
    throw new BookingRuleError('Please provide valid check-in and checkout dates.');
  }
  const today = getTodayIsoDate();
  if (checkinDate < today) {
    throw new BookingRuleError('Check-in date cannot be in the past.');
  }
  if (checkoutDate <= checkinDate) {
    throw new BookingRuleError('Checkout date must be after the check-in date.');
  }
  const nights = calculateNights(checkinDate, checkoutDate);
  if (nights > MAX_NIGHTS_PER_BOOKING) {
    throw new BookingRuleError(`Maximum online stay is ${MAX_NIGHTS_PER_BOOKING} nights per booking.`);
  }

  const activeRooms = await listActiveRooms();
  const nightDates = getNightDates(checkinDate, checkoutDate);

  const occupiedRoomIds = new Set<string>();
  try {
    await Promise.all(
      activeRooms.map(async (room) => {
        const checks = await Promise.all(
          nightDates.map((d) => getDoc(doc(db, ROOM_LOCKS_COLLECTION, `${room.id}_${d}`))),
        );
        if (checks.some((snap) => snap.exists() && snap.data()?.['status'] === 'CONFIRMED')) {
          occupiedRoomIds.add(room.id);
        }
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, ROOM_LOCKS_COLLECTION);
  }

  const availableRooms = activeRooms
    .filter((r) => !occupiedRoomIds.has(r.id))
    .map((r) => ({
      id: r.id,
      roomNumber: r.roomNumber,
      roomType: r.roomType,
      maxGuests: r.maxGuests,
      nightlyRate: r.nightlyRate,
    }));

  const occupiedRooms = activeRooms
    .filter((r) => occupiedRoomIds.has(r.id))
    .map((r) => ({
      id: r.id,
      roomNumber: r.roomNumber,
    }));

  return {
    checkinDate,
    checkoutDate,
    nights,
    totalActiveRooms: activeRooms.length,
    availableCount: availableRooms.length,
    availableRooms,
    occupiedRooms,
  };
}

// ==========================================
// PUBLIC ATOMIC BOOKING SUBMISSION
// ==========================================

export interface SubmitBookingInput {
  guestName: string;
  mobileNumber: string;
  checkinDate: string;
  checkoutDate: string;
  roomsRequired: number;
  idempotencyKey: string;
  consentAccepted: boolean;
}

export interface UploadedIdProof {
  originalFilename: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileSize: number;
  dataUrl: string;
}

export async function submitGuestBooking(
  input: SubmitBookingInput,
  idProof: UploadedIdProof,
): Promise<BookingConfirmation> {
  const today = getTodayIsoDate();
  if (input.guestName.trim().length < 2 || input.guestName.trim().length > 120) {
    throw new BookingRuleError('Please enter a valid primary guest name.');
  }
  if (!/^\+?[\d\s\-()]{8,20}$/.test(input.mobileNumber.trim())) {
    throw new BookingRuleError('Please enter a valid mobile number (8–20 digits).');
  }
  if (!isValidIsoDate(input.checkinDate) || !isValidIsoDate(input.checkoutDate)) {
    throw new BookingRuleError('Please select valid check-in and checkout dates.');
  }
  if (input.checkinDate < today) {
    throw new BookingRuleError('Check-in date cannot be in the past.');
  }
  if (input.checkoutDate <= input.checkinDate) {
    throw new BookingRuleError('Checkout date must be after the check-in date.');
  }
  const nightDates = getNightDates(input.checkinDate, input.checkoutDate);
  if (nightDates.length > MAX_NIGHTS_PER_BOOKING) {
    throw new BookingRuleError(`Maximum online stay is ${MAX_NIGHTS_PER_BOOKING} nights per booking.`);
  }
  if (!input.consentAccepted) {
    throw new BookingRuleError('Please accept the ID proof verification consent before submitting.');
  }
  if (idProof.fileSize <= 0 || idProof.fileSize > MAX_FIRESTORE_IMAGE_BYTES || idProof.dataUrl.length > 980000) {
    throw new BookingRuleError('ID proof image is too large after compression. Please try a clearer, smaller photo.');
  }

  const activeRooms = await listActiveRooms();
  if (activeRooms.length === 0) {
    throw new BookingRuleError('No suites are currently open for booking. Please ask reception to initialize rooms.');
  }
  if (input.roomsRequired < 1 || input.roomsRequired > activeRooms.length) {
    throw new BookingRuleError(
      `Requested room count (${input.roomsRequired}) exceeds total active inventory (${activeRooms.length} rooms).`,
    );
  }

  const bookingId = input.idempotencyKey;
  const bookingReference = generateBookingReference();
  const safeFilename = idProof.originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'id-proof.jpg';

  try {
    const result = await runTransaction(db, async (tx) => {
      // Read occupancy lock docs inside the transaction so concurrent bookings serialize cleanly
      const availableRooms: ResortRoom[] = [];
      for (const room of activeRooms) {
        let isFree = true;
        for (const date of nightDates) {
          const lockRef = doc(db, ROOM_LOCKS_COLLECTION, `${room.id}_${date}`);
          const lockSnap = await tx.get(lockRef);
          if (lockSnap.exists() && lockSnap.data()?.['status'] === 'CONFIRMED') {
            isFree = false;
            break;
          }
        }
        if (isFree) {
          availableRooms.push(room);
        }
      }

      if (availableRooms.length < input.roomsRequired) {
        throw new BookingRuleError(
          availableRooms.length === 0
            ? 'All rooms are already booked for the selected dates. Please choose different dates.'
            : `Only ${availableRooms.length} room${availableRooms.length === 1 ? ' is' : 's are'} available for your selected dates. Please reduce room count or choose different dates.`,
        );
      }

      const chosenRooms = availableRooms.slice(0, input.roomsRequired);
      const allocatedRoomIds = chosenRooms.map((r) => r.id);
      const allocatedRooms = chosenRooms.map((r) => r.roomNumber);

      const bookingRef = doc(db, BOOKINGS_COLLECTION, bookingId);
      const guestDocRef = doc(db, GUEST_DOCUMENTS_COLLECTION, bookingId);

      // Atomic creation of booking + private ID proof + per-night room locks
      tx.set(bookingRef, {
        bookingReference,
        idempotencyKey: bookingId,
        guestName: input.guestName.trim(),
        mobileNumber: input.mobileNumber.trim(),
        checkinDate: input.checkinDate,
        checkoutDate: input.checkoutDate,
        roomsRequired: input.roomsRequired,
        allocatedRoomIds,
        allocatedRooms,
        status: 'CONFIRMED',
        consentAccepted: true,
        documentFilename: safeFilename,
        documentMimeType: idProof.mimeType,
        documentFileSize: idProof.fileSize,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(guestDocRef, {
        bookingId,
        originalFilename: safeFilename,
        mimeType: idProof.mimeType,
        fileSize: idProof.fileSize,
        dataUrl: idProof.dataUrl,
        uploadedAt: serverTimestamp(),
      });

      for (const room of chosenRooms) {
        for (const date of nightDates) {
          const lockRef = doc(db, ROOM_LOCKS_COLLECTION, `${room.id}_${date}`);
          tx.set(lockRef, {
            roomId: room.id,
            roomNumber: room.roomNumber,
            date,
            bookingId,
            status: 'CONFIRMED',
            createdAt: serverTimestamp(),
          });
        }
      }

      return {
        id: bookingId,
        bookingReference,
        guestName: input.guestName.trim(),
        mobileNumber: input.mobileNumber.trim(),
        checkinDate: input.checkinDate,
        checkoutDate: input.checkoutDate,
        roomsRequired: input.roomsRequired,
        allocatedRooms,
        status: 'CONFIRMED' as BookingStatus,
        createdAt: new Date().toISOString(),
      };
    });

    return result;
  } catch (error) {
    if (error instanceof BookingRuleError) {
      throw error;
    }
    if (isPermissionError(error)) {
      handleFirestoreError(error, OperationType.CREATE, BOOKINGS_COLLECTION);
    }
    throw error;
  }
}

// ==========================================
// ADMIN / OWNER OPERATIONS
// ==========================================

export async function listAllRoomsAdmin(): Promise<ResortRoom[]> {
  try {
    const q = query(collection(db, ROOMS_COLLECTION), limit(50));
    const snap = await getDocs(q);
    return sortRoomsByNumber(snap.docs.map((d) => mapRoomDoc(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ROOMS_COLLECTION);
  }
}

export async function seedDefaultRooms(): Promise<void> {
  const defaults = [
    {
      id: 'room-101',
      roomNumber: '101',
      roomType: 'Valley View A-Frame Suite',
      description:
        'Corner timber cottage overlooking the misty pine valley with a private morning deck, king bed, and warm reading nook.',
      maxGuests: 3,
      nightlyRate: 4500,
      amenities: ['King Bed', 'Extra Single Bed', 'Valley Deck', 'High-Speed Wi-Fi', '24/7 Hot Shower', 'Tea Kettle'],
      imageUrl: RESORT_IMAGES.room101,
    },
    {
      id: 'room-102',
      roomNumber: '102',
      roomType: 'Garden Lawn Cottage',
      description:
        'Direct lawn access framed by evening garden lighting, outdoor stone seating, and serene hillside silence.',
      maxGuests: 3,
      nightlyRate: 4200,
      amenities: ['King Bed', 'Garden Seating', 'Room Heater', 'High-Speed Wi-Fi', '24/7 Hot Shower', 'Tea Kettle'],
      imageUrl: RESORT_IMAGES.room102,
    },
    {
      id: 'room-103',
      roomNumber: '103',
      roomType: 'Ridge Crest Retreat',
      description:
        'Elevated sanctuary with wide mountain light, stone pathway entry, handcrafted woodwork, and uninterrupted ridge views.',
      maxGuests: 3,
      nightlyRate: 4800,
      amenities: ['King Bed', 'Ridge Balcony', 'Room Heater', 'High-Speed Wi-Fi', '24/7 Hot Shower', 'Tea Kettle'],
      imageUrl: RESORT_IMAGES.room103,
    },
  ];

  try {
    const batch = writeBatch(db);
    for (const room of defaults) {
      batch.set(doc(db, ROOMS_COLLECTION, room.id), {
        roomNumber: room.roomNumber,
        roomType: room.roomType,
        description: room.description,
        maxGuests: room.maxGuests,
        nightlyRate: room.nightlyRate,
        amenities: room.amenities,
        imageUrl: room.imageUrl,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ROOMS_COLLECTION);
  }
}

export async function createRoomAdmin(input: {
  roomNumber: string;
  roomType: string;
  description: string;
  maxGuests: number;
  nightlyRate: number;
  amenities?: string[];
  isActive?: boolean;
}): Promise<void> {
  const safeId = `room-${input.roomNumber.trim().toLowerCase().replace(/[^a-z0-9\-]/g, '-')}`;
  const roomRef = doc(db, ROOMS_COLLECTION, safeId);
  try {
    const existing = await getDoc(roomRef);
    if (existing.exists()) {
      throw new BookingRuleError(`Room ${input.roomNumber.trim()} already exists.`);
    }
    await setDoc(roomRef, {
      roomNumber: input.roomNumber.trim(),
      roomType: input.roomType.trim(),
      description: input.description.trim(),
      maxGuests: input.maxGuests,
      nightlyRate: input.nightlyRate,
      amenities: input.amenities ?? ['King Bed', 'High-Speed Wi-Fi', '24/7 Hot Shower'],
      imageUrl: RESORT_IMAGES.room101,
      isActive: input.isActive ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof BookingRuleError) throw error;
    handleFirestoreError(error, OperationType.CREATE, `${ROOMS_COLLECTION}/${safeId}`);
  }
}

export async function updateRoomActiveStatus(roomId: string, isActive: boolean): Promise<void> {
  if (!isActive) {
    const today = getTodayIsoDate();
    const bookings = await listAllBookingsAdmin(200);
    const conflict = bookings.find(
      (b) =>
        b.status === 'CONFIRMED' &&
        b.checkoutDate > today &&
        b.allocatedRoomIds.includes(roomId),
    );
    if (conflict) {
      throw new BookingRuleError(
        `Cannot deactivate this room while booking ${conflict.bookingReference} is still confirmed for upcoming dates.`,
      );
    }
  }

  try {
    await updateDoc(doc(db, ROOMS_COLLECTION, roomId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ROOMS_COLLECTION}/${roomId}`);
  }
}

export async function listAllBookingsAdmin(maxDocs = 200): Promise<AdminBookingItem[]> {
  try {
    const q = query(
      collection(db, BOOKINGS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(maxDocs),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapBookingDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKINGS_COLLECTION);
  }
}

export async function getBookingByIdAdmin(bookingId: string): Promise<AdminBookingItem | null> {
  try {
    const snap = await getDoc(doc(db, BOOKINGS_COLLECTION, bookingId));
    if (!snap.exists()) return null;
    return mapBookingDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${BOOKINGS_COLLECTION}/${bookingId}`);
  }
}

export async function getGuestDocumentAdmin(bookingId: string): Promise<{
  dataUrl: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
} | null> {
  try {
    const snap = await getDoc(doc(db, GUEST_DOCUMENTS_COLLECTION, bookingId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      dataUrl: String(data['dataUrl'] ?? ''),
      originalFilename: String(data['originalFilename'] ?? 'id-proof.jpg'),
      mimeType: String(data['mimeType'] ?? 'image/jpeg'),
      fileSize: Number(data['fileSize'] ?? 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${GUEST_DOCUMENTS_COLLECTION}/${bookingId}`);
  }
}

export async function cancelBookingAdmin(bookingId: string): Promise<AdminBookingItem> {
  try {
    const updated = await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, BOOKINGS_COLLECTION, bookingId);
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) {
        throw new BookingRuleError('Booking not found.');
      }
      const data = snap.data();
      if (data['status'] === 'CANCELLED') {
        throw new BookingRuleError('This booking has already been cancelled.');
      }

      const allocatedRoomIds = Array.isArray(data['allocatedRoomIds'])
        ? data['allocatedRoomIds'].filter((v): v is string => typeof v === 'string')
        : [];
      const checkinDate = String(data['checkinDate'] ?? '');
      const checkoutDate = String(data['checkoutDate'] ?? '');
      const nightDates = getNightDates(checkinDate, checkoutDate);

      tx.update(bookingRef, {
        status: 'CANCELLED',
        updatedAt: serverTimestamp(),
      });

      for (const roomId of allocatedRoomIds) {
        for (const date of nightDates) {
          tx.delete(doc(db, ROOM_LOCKS_COLLECTION, `${roomId}_${date}`));
        }
      }

      return {
        ...mapBookingDoc(snap.id, data),
        status: 'CANCELLED' as BookingStatus,
        updatedAt: new Date().toISOString(),
      };
    });
    return updated;
  } catch (error) {
    if (error instanceof BookingRuleError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `${BOOKINGS_COLLECTION}/${bookingId}`);
  }
}

export async function completeBookingAdmin(bookingId: string): Promise<AdminBookingItem> {
  try {
    const updated = await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, BOOKINGS_COLLECTION, bookingId);
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) {
        throw new BookingRuleError('Booking not found.');
      }
      const data = snap.data();
      if (data['status'] !== 'CONFIRMED') {
        throw new BookingRuleError('Only confirmed bookings can be marked as completed.');
      }

      tx.update(bookingRef, {
        status: 'COMPLETED',
        updatedAt: serverTimestamp(),
      });

      return {
        ...mapBookingDoc(snap.id, data),
        status: 'COMPLETED' as BookingStatus,
        updatedAt: new Date().toISOString(),
      };
    });
    return updated;
  } catch (error) {
    if (error instanceof BookingRuleError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `${BOOKINGS_COLLECTION}/${bookingId}`);
  }
}

export async function getDashboardStatsAdmin(): Promise<DashboardStatsResponse> {
  const today = getTodayIsoDate();
  const [allRooms, allBookings] = await Promise.all([
    listAllRoomsAdmin(),
    listAllBookingsAdmin(200),
  ]);

  const activeRooms = allRooms.filter((r) => r.isActive);
  const occupiedIds = new Set<string>();
  let todaysCheckins = 0;
  let todaysCheckouts = 0;

  for (const b of allBookings) {
    if (b.status === 'CONFIRMED') {
      if (b.checkinDate === today) todaysCheckins += 1;
      if (b.checkoutDate === today) todaysCheckouts += 1;
      if (b.checkinDate <= today && b.checkoutDate > today) {
        for (const rId of b.allocatedRoomIds) {
          occupiedIds.add(rId);
        }
      }
    }
  }

  const occupiedRooms = activeRooms.filter((r) => occupiedIds.has(r.id)).length;
  const availableRooms = Math.max(0, activeRooms.length - occupiedRooms);

  return {
    totalBookings: allBookings.length,
    todaysCheckins,
    todaysCheckouts,
    availableRooms,
    occupiedRooms,
    totalActiveRooms: activeRooms.length,
    todayDate: today,
    recentBookings: allBookings.slice(0, 6),
  };
}

export async function getAdminRoomsWithAvailability(
  checkinDate: string,
  checkoutDate: string,
): Promise<AdminRoomStatusItem[]> {
  const [allRooms, allBookings] = await Promise.all([
    listAllRoomsAdmin(),
    listAllBookingsAdmin(200),
  ]);

  return allRooms.map((room) => {
    const overlap =
      allBookings.find(
        (b) =>
          b.status === 'CONFIRMED' &&
          b.checkinDate < checkoutDate &&
          b.checkoutDate > checkinDate &&
          b.allocatedRoomIds.includes(room.id),
      ) ?? null;

    return {
      ...room,
      availabilityStatus: !room.isActive
        ? 'Inactive'
        : overlap
          ? 'Booked'
          : 'Available',
      overlappingBooking: overlap
        ? {
            id: overlap.id,
            bookingReference: overlap.bookingReference,
            guestName: overlap.guestName,
            checkinDate: overlap.checkinDate,
            checkoutDate: overlap.checkoutDate,
            status: overlap.status,
          }
        : null,
    };
  });
}

export function buildBookingsCsvBlob(bookings: AdminBookingItem[]): Blob {
  const headers = [
    'Booking Reference',
    'Guest Name',
    'Mobile Number',
    'Check-in Date',
    'Checkout Date',
    'Rooms Required',
    'Allocated Rooms',
    'Status',
    'Submitted Date',
  ];
  const lines = [headers.map(sanitizeCsvCell).join(',')];
  for (const b of bookings) {
    lines.push(
      [
        b.bookingReference,
        b.guestName,
        b.mobileNumber,
        b.checkinDate,
        b.checkoutDate,
        b.roomsRequired,
        b.allocatedRooms.join(', '),
        b.status,
        b.createdAt,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  return new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
}

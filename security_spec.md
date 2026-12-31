# Hill Nest Resort — Firestore Security Spec

## Data Invariants
1. Public guests may read only active rooms (`/rooms` where `isActive == true`).
2. Public guests may read only confirmed non-PII occupancy locks (`/roomLocks` where `status == 'CONFIRMED'`).
3. Public guests may NEVER read, list, update, or delete `/bookings` or `/guestDocuments`.
4. Creating a booking (`/bookings/{bookingId}`) requires atomically creating `/guestDocuments/{bookingId}` in the same transaction (`existsAfter`), and creating `/guestDocuments/{bookingId}` or `/roomLocks/{lockId}` requires atomically creating `/bookings/{bookingId}` (`existsAfter`).
5. A `/roomLocks/{lockId}` ID must strictly equal `roomId + '_' + date` and reference an existing room (`exists`). Existing locks cannot be overwritten by public users (`allow update: if isAdmin()`).
6. Only verified resort owners (`request.auth.token.email_verified == true` and email equals `krishnamohana709@gmail.com` or exists in `/admins/{uid}`) may read bookings, view ID proofs, manage rooms, cancel/complete bookings, or release room locks.
7. Terminal booking states (`CANCELLED`, `COMPLETED`) are locked against non-admin mutations and cannot revert without explicit admin override.
8. Every string, list, and numeric field is strictly type- and size-bounded to prevent Denial-of-Wallet attacks.
9. All `createdAt`, `updatedAt`, and `uploadedAt` timestamps must strictly equal `request.time`.

## The "Dirty Dozen" Attack Payloads
1. **Unauthenticated PII Read**: `GET /bookings/abc12345` without auth -> `PERMISSION_DENIED`.
2. **Unauthenticated ID Proof Read**: `GET /guestDocuments/abc12345` without auth -> `PERMISSION_DENIED`.
3. **Public Room List Scraping Inactive Rooms**: `LIST /rooms` without `where('isActive', '==', true)` -> `PERMISSION_DENIED`.
4. **Email Spoofing Attack**: `GET /bookings` with `email: 'krishnamohana709@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
5. **Admin Self-Escalation**: `CREATE /admins/{uid}` by non-admin user -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Booking**: `CREATE /bookings/{id}` containing extra field `isVerified: true` -> `PERMISSION_DENIED`.
7. **Orphaned ID Proof Upload**: `CREATE /guestDocuments/{id}` without creating `/bookings/{id}` in same transaction -> `PERMISSION_DENIED`.
8. **Orphaned Room Lock Spam**: `CREATE /roomLocks/room101_2026-12-31` without creating `/bookings/{bookingId}` in same transaction -> `PERMISSION_DENIED`.
9. **Double-Booking Overwrite**: `UPDATE /roomLocks/room101_2026-12-31` by public guest -> `PERMISSION_DENIED`.
10. **Client Timestamp Spoofing**: `CREATE /bookings/{id}` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Oversized/Poisoned Document ID**: `CREATE /bookings/{1500-char string}` -> `PERMISSION_DENIED`.
12. **Consent Bypass / Invalid Status on Booking Create**: `CREATE /bookings/{id}` with `consentAccepted: false` or `status: 'COMPLETED'` -> `PERMISSION_DENIED`.

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, Image as ImageIcon, Loader2, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { ResortImage } from '../components/ResortImage.tsx';
import {
  MAX_FIRESTORE_IMAGE_BYTES,
  checkRoomAvailability,
  extractFirestoreErrorMessage,
  listActiveRooms,
  submitGuestBooking,
} from '../lib/firestore-service.ts';
import type { ResortRoom, RoomAvailabilityResponse } from '../lib/api-types.ts';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  addDaysIso,
  calculateNights,
  getTodayIsoDate,
} from '../lib/validation.ts';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `hnr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

async function compressAndEncodeIdProof(file: File): Promise<{
  file: File;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file. Please choose a JPEG, PNG, or WebP photo.'));
      el.src = objectUrl;
    });

    const attempts = [
      { maxDim: 1120, quality: 0.72 },
      { maxDim: 960, quality: 0.6 },
      { maxDim: 800, quality: 0.5 },
    ];

    for (const { maxDim, quality } of attempts) {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not process image in this browser.');
      }
      ctx.drawImage(img, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
      );
      if (!blob) continue;

      if (blob.size <= MAX_FIRESTORE_IMAGE_BYTES) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not encode image.'));
          reader.readAsDataURL(blob);
        });
        if (dataUrl.length <= 980000) {
          const safeBase = file.name.replace(/\.[^.]+$/, '') || 'id-proof';
          return {
            file: new File([blob], `${safeBase}.jpg`, { type: 'image/jpeg' }),
            dataUrl,
            mimeType: 'image/jpeg',
          };
        }
      }
    }

    throw new Error('ID proof image is still too large after compression. Please capture a closer, simpler photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function BookPage() {
  const navigate = useNavigate();
  const today = useMemo(() => getTodayIsoDate(), []);
  const defaultCheckout = useMemo(() => addDaysIso(today, 1), [today]);

  const [rooms, setRooms] = useState<ResortRoom[]>([]);
  const [availability, setAvailability] = useState<RoomAvailabilityResponse | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [checkinDate, setCheckinDate] = useState(today);
  const [checkoutDate, setCheckoutDate] = useState(defaultCheckout);
  const [roomsRequired, setRoomsRequired] = useState(1);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [idFile, setIdFile] = useState<File | null>(null);
  const [idDataUrl, setIdDataUrl] = useState<string | null>(null);
  const [idMimeType, setIdMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [idPreviewUrl, setIdPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // One stable idempotency key per booking attempt to protect against double-taps / retries
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    listActiveRooms()
      .then((data) => setRooms(data))
      .catch(() => {
        // Handled cleanly
      });
  }, []);

  useEffect(() => {
    return () => {
      if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    };
  }, [idPreviewUrl]);

  useEffect(() => {
    if (!checkinDate || !checkoutDate) return;
    if (checkinDate < today) {
      setAvailabilityError('Check-in date cannot be in the past.');
      setAvailability(null);
      return;
    }
    if (checkoutDate <= checkinDate) {
      setAvailabilityError('Checkout date must be after the check-in date.');
      setAvailability(null);
      return;
    }

    let active = true;
    setCheckingAvailability(true);
    setAvailabilityError(null);

    checkRoomAvailability(checkinDate, checkoutDate)
      .then((data) => {
        if (!active) return;
        setAvailability(data);
      })
      .catch((err) => {
        if (!active) return;
        setAvailability(null);
        setAvailabilityError(extractFirestoreErrorMessage(err, 'Unable to check room availability.'));
      })
      .finally(() => {
        if (active) setCheckingAvailability(false);
      });

    return () => {
      active = false;
    };
  }, [checkinDate, checkoutDate, today]);

  const nights = calculateNights(checkinDate, checkoutDate);
  const maxInventory = availability?.totalActiveRooms ?? rooms.length ?? 3;

  const handleCheckinChange = (value: string) => {
    setCheckinDate(value);
    if (value && checkoutDate <= value) {
      setCheckoutDate(addDaysIso(value, 1));
    }
    setSubmitError(null);
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const handleCheckoutChange = (value: string) => {
    setCheckoutDate(value);
    setSubmitError(null);
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const [processingFile, setProcessingFile] = useState(false);

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setSubmitError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const normalizedType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    const extMatch = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (normalizedType && !ALLOWED_IMAGE_MIME_TYPES.has(normalizedType) && !extMatch) {
      setFileError('Please select a JPEG, PNG, or WebP image file.');
      event.target.value = '';
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setFileError('Image is too large (max 15 MB before compression). Please choose a smaller photo.');
      event.target.value = '';
      return;
    }

    setProcessingFile(true);
    try {
      const prepared = await compressAndEncodeIdProof(file);

      if (idPreviewUrl) {
        URL.revokeObjectURL(idPreviewUrl);
      }

      setIdFile(prepared.file);
      setIdDataUrl(prepared.dataUrl);
      setIdMimeType(prepared.mimeType);
      setIdPreviewUrl(URL.createObjectURL(prepared.file));
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to prepare this image file.');
      event.target.value = '';
    } finally {
      setProcessingFile(false);
    }
  };

  const removeFile = () => {
    if (idPreviewUrl) URL.revokeObjectURL(idPreviewUrl);
    setIdFile(null);
    setIdDataUrl(null);
    setIdPreviewUrl(null);
    setFileError(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (guestName.trim().length < 2) {
      setSubmitError('Please enter the primary guest name.');
      return;
    }
    if (!/^\+?[\d\s\-()]{8,20}$/.test(mobileNumber.trim())) {
      setSubmitError('Please enter a valid mobile number (8–20 digits).');
      return;
    }
    if (checkinDate < today) {
      setSubmitError('Check-in date cannot be in the past.');
      return;
    }
    if (checkoutDate <= checkinDate) {
      setSubmitError('Checkout date must be after the check-in date.');
      return;
    }
    if (roomsRequired < 1 || roomsRequired > maxInventory) {
      setSubmitError(`Please choose between 1 and ${maxInventory} rooms.`);
      return;
    }
    if (!idFile || !idDataUrl) {
      setSubmitError('Please capture or upload a valid ID proof image.');
      return;
    }
    if (!consentAccepted) {
      setSubmitError('Please accept the ID proof verification consent before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await submitGuestBooking(
        {
          guestName: guestName.trim(),
          mobileNumber: mobileNumber.trim(),
          checkinDate,
          checkoutDate,
          roomsRequired,
          idempotencyKey: idempotencyKeyRef.current,
          consentAccepted: true,
        },
        {
          originalFilename: idFile.name,
          mimeType: idMimeType,
          fileSize: idFile.size,
          dataUrl: idDataUrl,
        },
      );

      try {
        sessionStorage.setItem('hnr_last_booking', JSON.stringify(booking));
      } catch {
        // Ignore storage restrictions inside sandboxed iframes
      }
      navigate('/booking-success', { state: { booking } });
    } catch (err) {
      setSubmitError(extractFirestoreErrorMessage(err, 'Could not complete your booking. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium tracking-wide text-earth mb-2">Guest Registration & Booking</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-tight">
            Reserve your stay at Hill Nest
          </h1>
          <p className="mt-3 text-base text-ink-muted">
            No login required. Rooms are automatically assigned from live inventory and confirmed immediately after your submission.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Booking Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-surface border border-hairline rounded-lg p-6 sm:p-8 space-y-6"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="guestName" className="block text-sm font-medium text-ink mb-1.5">
                  Guest Name
                </label>
                <input
                  id="guestName"
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Full name as on ID"
                  className="w-full h-11 px-3.5 rounded-md border border-hairline bg-canvas/50 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
                />
              </div>
              <div>
                <label htmlFor="mobileNumber" className="block text-sm font-medium text-ink mb-1.5">
                  Mobile Number
                </label>
                <input
                  id="mobileNumber"
                  type="tel"
                  required
                  inputMode="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full h-11 px-3.5 rounded-md border border-hairline bg-canvas/50 text-sm text-ink placeholder:text-ink-muted/70 tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label htmlFor="checkinDate" className="block text-sm font-medium text-ink mb-1.5">
                  Check-in Date
                </label>
                <input
                  id="checkinDate"
                  type="date"
                  required
                  min={today}
                  value={checkinDate}
                  onChange={(e) => handleCheckinChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
                />
              </div>
              <div>
                <label htmlFor="checkoutDate" className="block text-sm font-medium text-ink mb-1.5">
                  Checkout Date
                </label>
                <input
                  id="checkoutDate"
                  type="date"
                  required
                  min={addDaysIso(checkinDate || today, 1)}
                  value={checkoutDate}
                  onChange={(e) => handleCheckoutChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
                />
              </div>
              <div>
                <label htmlFor="roomsRequired" className="block text-sm font-medium text-ink mb-1.5">
                  Rooms Required
                </label>
                <select
                  id="roomsRequired"
                  value={roomsRequired}
                  onChange={(e) => {
                    setRoomsRequired(Number(e.target.value));
                    idempotencyKeyRef.current = generateIdempotencyKey();
                  }}
                  className="w-full h-11 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
                >
                  {Array.from({ length: Math.max(1, maxInventory) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Room' : 'Rooms'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Availability Feedback */}
            <div className="p-4 rounded-md bg-surface-muted border border-hairline text-sm">
              {checkingAvailability ? (
                <div className="flex items-center gap-2 text-ink-muted">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Checking live availability for your dates...</span>
                </div>
              ) : availabilityError ? (
                <p className="text-red-700 font-medium">{availabilityError}</p>
              ) : availability ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">
                      {availability.availableCount === 0
                        ? 'Fully booked for selected dates'
                        : `${availability.availableCount} of ${availability.totalActiveRooms} rooms available`}
                    </p>
                    <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                      {nights} {nights === 1 ? 'night' : 'nights'} · Checkout date is exclusive for same-day turnover
                    </p>
                  </div>
                  {availability.availableCount > 0 && (
                    <p className="text-xs font-mono text-pine tabular-nums">
                      Open: {availability.availableRooms.map((r) => r.roomNumber).join(', ')}
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            {/* ID Proof Image Capture & Upload */}
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-ink">ID Proof Image</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Accepted formats: JPEG, PNG, or WebP (max 5 MB). Stored privately for authorized resort owners only.
                </p>
              </div>

              {/* Hidden file inputs for Camera Capture and Gallery/Laptop Selection */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleFileSelected}
                className="sr-only"
                aria-label="Take photo with camera"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelected}
                className="sr-only"
                aria-label="Choose image from gallery or computer"
              />

              {!idFile ? (
                <div className="border border-dashed border-pine/40 rounded-lg p-6 bg-canvas/50 text-center space-y-4">
                  <Upload className="w-6 h-6 text-pine mx-auto stroke-[1.75]" />
                  <p className="text-sm text-ink-muted">
                    Capture a clear photo of your government ID proof or select from your device.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-pine hover:bg-pine-dark rounded-md transition-colors min-h-[44px]"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Use Camera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md transition-colors min-h-[44px]"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>Choose Image</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border border-hairline rounded-lg p-4 bg-canvas/40 flex flex-col sm:flex-row sm:items-center gap-4">
                  {idPreviewUrl && (
                    <img
                      src={idPreviewUrl}
                      alt="Selected ID proof preview"
                      className="w-24 h-20 object-cover rounded border border-hairline shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-pine mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ID proof ready to upload</span>
                    </div>
                    <p className="text-sm font-medium text-ink truncate">{idFile.name}</p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {(idFile.size / 1024).toFixed(0)} KB · {idFile.type.replace('image/', '').toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="px-3 py-2 text-xs font-medium text-ink border border-hairline rounded-md hover:bg-surface-muted"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={removeFile}
                      aria-label="Remove ID proof image"
                      className="p-2 text-ink-muted hover:text-red-700 hover:bg-red-50 rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {fileError && <p className="text-xs font-medium text-red-700">{fileError}</p>}
            </div>

            {/* Guest Consent */}
            <label className="flex items-start gap-3 p-4 rounded-md bg-canvas/60 border border-hairline cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-hairline accent-pine shrink-0"
              />
              <span className="text-xs leading-relaxed text-ink-muted">
                I consent to Hill Nest Resort collecting and storing my ID proof image securely for mandatory guest registration and check-in verification. ID documents are restricted strictly to authorized resort owners.
              </span>
            </label>

            {submitError && (
              <div
                role="alert"
                className="p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-800 leading-relaxed"
              >
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || processingFile || (availability !== null && availability.availableCount < roomsRequired)}
              className="w-full h-12 flex items-center justify-center gap-2 rounded-md text-sm font-semibold text-white bg-pine hover:bg-pine-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Confirming & Assigning Rooms...</span>
                </>
              ) : (
                <span>Confirm Booking</span>
              )}
            </button>
          </form>

          {/* Right Column: Room Inventory Overview & Guarantees */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">Available Suites</h2>
                <p className="text-xs text-ink-muted mt-1">
                  Exact room numbers are allocated automatically at confirmation to prevent double-booking.
                </p>
              </div>

              <div className="space-y-4">
                {rooms.map((room) => {
                  const isOpen = availability
                    ? availability.availableRooms.some((r) => r.id === room.id)
                    : true;
                  return (
                    <div
                      key={room.id}
                      className="flex items-center gap-4 pb-4 border-b border-hairline last:border-b-0 last:pb-0"
                    >
                      <ResortImage
                        src={room.imageUrl}
                        alt={`Room ${room.roomNumber}`}
                        className="w-20 h-16 object-cover rounded border border-hairline shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-ink">Room {room.roomNumber}</p>
                          <span
                            className={`text-xs font-medium ${
                              availability
                                ? isOpen
                                  ? 'text-pine'
                                  : 'text-red-700'
                                : 'text-ink-muted'
                            }`}
                          >
                            {availability ? (isOpen ? 'Available' : 'Booked') : 'Active'}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted truncate mt-0.5">{room.roomType}</p>
                        <p className="text-xs font-mono text-ink-muted tabular-nums mt-1">
                          ₹{room.nightlyRate.toLocaleString('en-IN')} / night · Max {room.maxGuests}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5 rounded-lg border border-hairline bg-surface-muted/60 space-y-3 text-xs text-ink-muted leading-relaxed">
              <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 text-pine" />
                <span>Booking Protections</span>
              </div>
              <p>
                Every reservation runs inside a locked database transaction so two guests can never be assigned the same room for overlapping nights.
              </p>
              <p>
                If fewer rooms are available than requested, your booking is paused cleanly with zero partial room allocation.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}

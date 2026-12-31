import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Lock, X, XCircle } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import {
  cancelBookingAdmin,
  completeBookingAdmin,
  extractFirestoreErrorMessage,
  getBookingByIdAdmin,
  getGuestDocumentAdmin,
} from '../../lib/firestore-service.ts';
import type { AdminBookingItem } from '../../lib/api-types.ts';
import { calculateNights, formatDateTime, formatDisplayDate } from '../../lib/validation.ts';

export function AdminBookingDetailPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState<AdminBookingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const loadBooking = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const record = await getBookingByIdAdmin(id);
      setBooking(record);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Unable to load booking details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadBooking();
  }, [loadBooking]);

  // Securely load ID proof image from owner-only Firestore collection
  useEffect(() => {
    if (!booking?.documentId) return;
    let cancelled = false;

    setDocLoading(true);
    setDocError(null);

    getGuestDocumentAdmin(booking.documentId)
      .then((docData) => {
        if (cancelled) return;
        if (docData?.dataUrl) {
          setDocUrl(docData.dataUrl);
        } else {
          setDocError('ID proof document is unavailable.');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDocError(extractFirestoreErrorMessage(err, 'Unable to load private ID proof image.'));
        }
      })
      .finally(() => {
        if (!cancelled) setDocLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [booking?.documentId]);

  const handleCancel = async () => {
    if (!booking) return;
    setActionBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await cancelBookingAdmin(booking.id);
      setBooking(updated);
      setNotice('Booking cancelled and allocated rooms are now released for those dates.');
      setConfirmingCancel(false);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Failed to cancel booking.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleComplete = async () => {
    if (!booking) return;
    setActionBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await completeBookingAdmin(booking.id);
      setBooking(updated);
      setNotice('Booking marked as completed.');
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Failed to update booking status.'));
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminLayout
      title={booking ? booking.bookingReference : 'Booking Details'}
      breadcrumb="Owner Portal / Bookings / Details"
      actions={
        <Link
          to="/admin/bookings"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-surface border border-hairline rounded-md hover:bg-surface-muted whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Bookings</span>
        </Link>
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 p-4 rounded-md bg-pine-soft border border-pine/20 text-sm text-pine font-medium">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-ink-muted">
          <Loader2 className="w-5 h-5 animate-spin text-pine" />
          <span className="text-sm">Loading booking record...</span>
        </div>
      ) : !booking ? (
        <div className="bg-surface border border-hairline rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-ink">Booking not found.</p>
          <Link to="/admin/bookings" className="mt-4 inline-block text-xs font-medium text-pine underline">
            Return to bookings list
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Guest & Booking Information */}
          <div className="lg:col-span-7 bg-surface border border-hairline rounded-lg p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5 border-b border-hairline">
              <div>
                <p className="text-xs text-ink-muted">Booking Reference</p>
                <h2 className="font-mono text-2xl font-semibold text-ink mt-1 tabular-nums">
                  {booking.bookingReference}
                </h2>
              </div>
              <p
                className={`font-mono text-sm font-semibold ${
                  booking.status === 'CONFIRMED'
                    ? 'text-pine'
                    : booking.status === 'CANCELLED'
                      ? 'text-red-700'
                      : 'text-ink-muted'
                }`}
              >
                {booking.status}
              </p>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8 text-sm">
              <div>
                <dt className="text-xs text-ink-muted">Guest Name</dt>
                <dd className="mt-1 font-semibold text-ink">{booking.guestName}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Mobile Number</dt>
                <dd className="mt-1 font-mono text-ink tabular-nums">{booking.mobileNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Check-in Date</dt>
                <dd className="mt-1 text-ink tabular-nums">{formatDisplayDate(booking.checkinDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Checkout Date</dt>
                <dd className="mt-1 text-ink tabular-nums">
                  {formatDisplayDate(booking.checkoutDate)} ({calculateNights(booking.checkinDate, booking.checkoutDate)}{' '}
                  nights)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Rooms Required</dt>
                <dd className="mt-1 font-mono text-ink tabular-nums">{booking.roomsRequired}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Allocated Rooms</dt>
                <dd className="mt-1 font-mono font-semibold text-pine tabular-nums">
                  {booking.allocatedRooms.join(', ') || 'None'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Submitted Date</dt>
                <dd className="mt-1 text-ink-muted tabular-nums">{formatDateTime(booking.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Last Updated</dt>
                <dd className="mt-1 text-ink-muted tabular-nums">{formatDateTime(booking.updatedAt)}</dd>
              </div>
            </dl>

            {/* Owner Actions */}
            {booking.status === 'CONFIRMED' && (
              <div className="pt-6 border-t border-hairline space-y-4">
                {!confirmingCancel ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleComplete}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-pine hover:bg-pine-dark rounded-md transition-colors disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Mark Completed</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setConfirmingCancel(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-700 bg-surface border border-red-200 hover:bg-red-50 rounded-md transition-colors disabled:opacity-60"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Cancel Booking</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-md bg-red-50 border border-red-200 space-y-3">
                    <p className="text-sm font-semibold text-red-900">
                      Confirm booking cancellation?
                    </p>
                    <p className="text-xs text-red-800 leading-relaxed">
                      Cancelling {booking.bookingReference} will immediately release Room{' '}
                      {booking.allocatedRooms.join(', ')} so other guests can book those dates.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleCancel}
                        className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                      >
                        {actionBusy ? 'Cancelling...' : 'Yes, Cancel & Release Rooms'}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setConfirmingCancel(false)}
                        className="px-4 py-2 text-xs font-medium text-ink bg-surface border border-hairline rounded-md hover:bg-surface-muted"
                      >
                        Keep Booking
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Private ID Proof Viewer */}
          <aside className="lg:col-span-5 bg-surface border border-hairline rounded-lg p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">Guest ID Proof</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Loaded privately via authenticated owner session
                </p>
              </div>
              <Lock className="w-4 h-4 text-pine shrink-0 mt-1" />
            </div>

            {!booking.documentId ? (
              <div className="py-12 text-center border border-dashed border-hairline rounded-md text-xs text-ink-muted">
                No ID proof document attached.
              </div>
            ) : docLoading ? (
              <div className="aspect-[4/3] rounded-md bg-surface-muted flex flex-col items-center justify-center gap-2 text-ink-muted">
                <Loader2 className="w-5 h-5 animate-spin text-pine" />
                <span className="text-xs">Decrypting private image...</span>
              </div>
            ) : docError ? (
              <div className="p-4 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                {docError}
              </div>
            ) : docUrl ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="block w-full rounded-md overflow-hidden border border-hairline bg-canvas hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
                >
                  <img
                    src={docUrl}
                    alt={`ID proof submitted by ${booking.guestName}`}
                    className="w-full max-h-[360px] object-contain bg-surface-muted"
                  />
                </button>
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span className="truncate">{booking.documentFilename}</span>
                  <span className="tabular-nums shrink-0 ml-2">
                    {booking.documentFileSize ? `${(booking.documentFileSize / 1024).toFixed(0)} KB` : ''}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted">
                  Click the image to inspect full size. This document is never exposed through a public URL.
                </p>
              </div>
            ) : null}
          </aside>
        </div>
      )}

      {zoomOpen && docUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Private ID proof preview"
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close document viewer"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={docUrl}
            alt={`Full-size ID proof for ${booking?.guestName ?? 'guest'}`}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded"
          />
        </div>
      )}
    </AdminLayout>
  );
}

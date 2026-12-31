import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Printer } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import type { BookingConfirmation } from '../lib/api-types.ts';
import { calculateNights, formatDisplayDate } from '../lib/validation.ts';

export function BookingSuccessPage() {
  const location = useLocation();
  const stateBooking = (location.state as { booking?: BookingConfirmation } | null)?.booking;

  const booking = useMemo<BookingConfirmation | null>(() => {
    if (stateBooking) return stateBooking;
    try {
      const saved = sessionStorage.getItem('hnr_last_booking');
      return saved ? (JSON.parse(saved) as BookingConfirmation) : null;
    } catch {
      return null;
    }
  }, [stateBooking]);

  if (!booking) {
    return (
      <PublicLayout>
        <section className="max-w-xl mx-auto px-5 py-24 text-center">
          <h1 className="font-display text-3xl font-semibold text-ink">No recent booking found</h1>
          <p className="mt-3 text-sm text-ink-muted">
            Submit a reservation on our booking page to receive instant room allocation and your confirmation reference.
          </p>
          <div className="mt-8">
            <Link
              to="/book"
              className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-dark rounded-md"
            >
              Book Resort
            </Link>
          </div>
        </section>
      </PublicLayout>
    );
  }

  const nights = calculateNights(booking.checkinDate, booking.checkoutDate);

  return (
    <PublicLayout>
      <section className="max-w-2xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <div className="bg-surface border border-hairline rounded-lg p-7 sm:p-10">
          <div className="flex items-center gap-3 text-pine mb-4">
            <CheckCircle2 className="w-7 h-7 stroke-[1.75]" />
            <p className="text-sm font-semibold">Booking Confirmed</p>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
            Your stay at Hill Nest Resort is reserved
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Please keep your booking reference handy when arriving at reception.
          </p>

          <dl className="mt-8 pt-6 border-t border-hairline divide-y divide-hairline text-sm">
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Booking ID</dt>
              <dd className="font-mono font-semibold text-ink tabular-nums">{booking.bookingReference}</dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Guest Name</dt>
              <dd className="font-medium text-ink">{booking.guestName}</dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Check-in Date</dt>
              <dd className="font-medium text-ink tabular-nums">{formatDisplayDate(booking.checkinDate)}</dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Checkout Date</dt>
              <dd className="font-medium text-ink tabular-nums">
                {formatDisplayDate(booking.checkoutDate)} ({nights} {nights === 1 ? 'night' : 'nights'})
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Number of Rooms</dt>
              <dd className="font-medium text-ink tabular-nums">{booking.roomsRequired}</dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Allocated Rooms</dt>
              <dd className="font-mono font-semibold text-pine tabular-nums">
                {booking.allocatedRooms.join(', ')}
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-ink-muted">Status</dt>
              <dd className="font-mono font-semibold text-pine">{booking.status}</dd>
            </div>
          </dl>

          <div className="mt-8 pt-6 border-t border-hairline flex flex-wrap items-center gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print Confirmation</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-pine hover:bg-pine-dark rounded-md transition-colors"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

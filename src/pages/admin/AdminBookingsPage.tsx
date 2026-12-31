import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import {
  buildBookingsCsvBlob,
  extractFirestoreErrorMessage,
  listAllBookingsAdmin,
} from '../../lib/firestore-service.ts';
import type { AdminBookingItem } from '../../lib/api-types.ts';
import { formatDateTime, formatShortDate } from '../../lib/validation.ts';

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [checkin, setCheckin] = useState('');
  const [checkout, setCheckout] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [allBookings, setAllBookings] = useState<AdminBookingItem[]>([]);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listAllBookingsAdmin(300);
      setAllBookings(data);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Unable to load bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    const q = search.trim().toLowerCase();
    const filtered = allBookings.filter((b) => {
      if (status !== 'ALL' && b.status !== status) return false;
      if (checkin && b.checkinDate !== checkin) return false;
      if (checkout && b.checkoutDate !== checkout) return false;
      if (q) {
        const hay = `${b.guestName} ${b.mobileNumber} ${b.bookingReference}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const limitSize = 15;
    const pages = Math.max(1, Math.ceil(filtered.length / limitSize));
    const safePage = Math.min(page, pages);
    const start = (safePage - 1) * limitSize;
    setBookings(filtered.slice(start, start + limitSize));
    setTotal(filtered.length);
    setTotalPages(pages);
  }, [allBookings, page, search, status, checkin, checkout]);

  const clearFilters = () => {
    setSearch('');
    setStatus('ALL');
    setCheckin('');
    setCheckout('');
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const q = search.trim().toLowerCase();
      const filtered = allBookings.filter((b) => {
        if (status !== 'ALL' && b.status !== status) return false;
        if (checkin && b.checkinDate !== checkin) return false;
        if (checkout && b.checkoutDate !== checkout) return false;
        if (q) {
          const hay = `${b.guestName} ${b.mobileNumber} ${b.bookingReference}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const blob = buildBookingsCsvBlob(filtered);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hill-nest-bookings.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Failed to export CSV report.'));
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = Boolean(search || status !== 'ALL' || checkin || checkout);

  return (
    <AdminLayout
      title="Bookings"
      breadcrumb="Owner Portal / Guest Reservations"
      actions={
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-dark rounded-md transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
        </button>
      }
    >
      {/* Filters Bar */}
      <div className="bg-surface border border-hairline rounded-lg p-4 mb-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search guest name, mobile, or ref..."
              className="w-full h-10 pl-9 pr-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink placeholder:text-ink-muted/75 focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by booking status"
              className="w-full h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
            >
              <option value="ALL">All statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <label htmlFor="filter-checkin" className="text-xs text-ink-muted shrink-0">
              In:
            </label>
            <input
              id="filter-checkin"
              type="date"
              value={checkin}
              onChange={(e) => {
                setCheckin(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-2.5 rounded-md border border-hairline bg-canvas/50 text-xs text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <label htmlFor="filter-checkout" className="text-xs text-ink-muted shrink-0">
              Out:
            </label>
            <input
              id="filter-checkout"
              type="date"
              value={checkout}
              onChange={(e) => {
                setCheckout(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-2.5 rounded-md border border-hairline bg-canvas/50 text-xs text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40 focus:border-pine"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ink-muted pt-1">
          <p className="tabular-nums">
            Showing {bookings.length} of {total} {total === 1 ? 'booking' : 'bookings'} · Newest submissions first
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-medium text-pine hover:underline underline-offset-4"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear filters</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Bookings Table */}
      <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-10 bg-surface-muted rounded" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-ink">No matching bookings found</p>
            <p className="text-xs text-ink-muted mt-1">
              {hasFilters ? 'Try adjusting or clearing your search filters.' : 'Guest bookings will appear here automatically once submitted.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-hairline bg-surface-muted/60 text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4 whitespace-nowrap">Booking Ref</th>
                  <th className="py-3 px-4 whitespace-nowrap">Guest Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Mobile Number</th>
                  <th className="py-3 px-4 whitespace-nowrap">Check-in Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Checkout Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Allocated Rooms</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Qty</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Submitted Date</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-canvas/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                      {b.bookingReference}
                    </td>
                    <td className="py-3 px-4 font-medium text-ink whitespace-nowrap">{b.guestName}</td>
                    <td className="py-3 px-4 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      {b.mobileNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink tabular-nums whitespace-nowrap">
                      {formatShortDate(b.checkinDate)}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink tabular-nums whitespace-nowrap">
                      {formatShortDate(b.checkoutDate)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-pine tabular-nums whitespace-nowrap">
                      {b.allocatedRooms.join(', ') || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-ink text-right tabular-nums whitespace-nowrap">
                      {b.roomsRequired}
                    </td>
                    <td
                      className={`py-3 px-4 font-mono text-xs whitespace-nowrap ${
                        b.status === 'CONFIRMED'
                          ? 'text-pine font-semibold'
                          : b.status === 'CANCELLED'
                            ? 'text-red-700 font-semibold'
                            : 'text-ink-muted font-medium'
                      }`}
                    >
                      {b.status}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      {formatDateTime(b.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        to={`/admin/bookings/${b.id}`}
                        className="text-xs font-medium text-pine hover:underline underline-offset-4"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
            <span className="tabular-nums">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-hairline bg-surface text-ink disabled:opacity-40 hover:bg-surface-muted"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-hairline bg-surface text-ink disabled:opacity-40 hover:bg-surface-muted"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, RefreshCw } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import {
  buildBookingsCsvBlob,
  extractFirestoreErrorMessage,
  getDashboardStatsAdmin,
  listAllBookingsAdmin,
} from '../../lib/firestore-service.ts';
import type { DashboardStatsResponse } from '../../lib/api-types.ts';
import { formatDateTime, formatShortDate } from '../../lib/validation.ts';

function getStatusColor(status: string): string {
  if (status === 'CONFIRMED') return 'text-pine font-semibold';
  if (status === 'CANCELLED') return 'text-red-700 font-semibold';
  return 'text-ink-muted font-medium';
}

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const statsData = await getDashboardStatsAdmin();
      setData(statsData);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Unable to load dashboard statistics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const all = await listAllBookingsAdmin(500);
      const blob = buildBookingsCsvBlob(all);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hill-nest-bookings.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Could not export bookings report.'));
    } finally {
      setExporting(false);
    }
  };

  const stats = [
    { label: 'Total Bookings', value: data?.totalBookings ?? 0 },
    { label: "Today's Check-ins", value: data?.todaysCheckins ?? 0 },
    { label: "Today's Checkouts", value: data?.todaysCheckouts ?? 0 },
    { label: 'Available Rooms', value: data?.availableRooms ?? 0 },
    { label: 'Occupied Rooms', value: data?.occupiedRooms ?? 0 },
  ];

  return (
    <AdminLayout
      title="Dashboard"
      breadcrumb="Owner Portal / Overview"
      actions={
        <>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-ink bg-surface border border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-dark rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </>
      }
    >
      {error && (
        <div role="alert" className="mb-6 p-4 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-surface/90 backdrop-blur-md border border-white/60 rounded-lg p-5 shadow-sm">
            <p className="text-xs text-ink-muted">{stat.label}</p>
            {loading && !data ? (
              <div className="h-8 w-12 mt-2 bg-surface-muted rounded animate-pulse" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-medium text-ink tabular-nums">
                {stat.value}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Latest Bookings Table (created_at DESC) */}
      <section className="bg-surface/92 backdrop-blur-md border border-white/60 rounded-lg overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">Latest Bookings</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Sorted by newest submission first
            </p>
          </div>
          <Link
            to="/admin/bookings"
            className="inline-flex items-center gap-1 text-xs font-medium text-pine hover:text-pine-dark whitespace-nowrap"
          >
            <span>View all bookings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading && !data ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-10 bg-surface-muted rounded" />
            ))}
          </div>
        ) : !data || data.recentBookings.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-ink">No guest bookings yet</p>
            <p className="text-xs text-ink-muted mt-1">
              New reservations submitted on the public booking page will appear here immediately with the newest at the top.
            </p>
            <Link
              to="/book"
              className="mt-5 inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-dark rounded-md"
            >
              Open Booking Form
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-hairline bg-surface-muted/60 text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4 whitespace-nowrap">Booking Ref</th>
                  <th className="py-3 px-4 whitespace-nowrap">Guest Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Mobile</th>
                  <th className="py-3 px-4 whitespace-nowrap">Check-in</th>
                  <th className="py-3 px-4 whitespace-nowrap">Checkout</th>
                  <th className="py-3 px-4 whitespace-nowrap">Rooms</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Submitted</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {data.recentBookings.map((b) => (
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
                      {b.allocatedRooms.join(', ')} ({b.roomsRequired})
                    </td>
                    <td className={`py-3 px-4 font-mono text-xs whitespace-nowrap ${getStatusColor(b.status)}`}>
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
      </section>

      {/* Final-Phase QR Code Deployment Note */}
      <section className="mt-8 bg-surface/90 backdrop-blur-md border border-white/60 rounded-lg p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-ink">Reception QR Code Readiness</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted max-w-3xl">
          Per deployment guidelines, the permanent printable QR code should only be generated after production deployment with HTTPS enabled so guests always scan the final live domain—never a temporary preview or localhost URL.
        </p>
      </section>
    </AdminLayout>
  );
}

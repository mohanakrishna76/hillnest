import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import {
  createRoomAdmin,
  extractFirestoreErrorMessage,
  getAdminRoomsWithAvailability,
  seedDefaultRooms,
  updateRoomActiveStatus,
} from '../../lib/firestore-service.ts';
import type { AdminRoomStatusItem } from '../../lib/api-types.ts';
import { addDaysIso, formatShortDate, getTodayIsoDate } from '../../lib/validation.ts';

export function AdminRoomsPage() {
  const today = useMemo(() => getTodayIsoDate(), []);
  const [checkinDate, setCheckinDate] = useState(today);
  const [checkoutDate, setCheckoutDate] = useState(addDaysIso(today, 1));

  const [rooms, setRooms] = useState<AdminRoomStatusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newRoomNumber, setNewRoomNumber] = useState('');
  const [newRoomType, setNewRoomType] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newMaxGuests, setNewMaxGuests] = useState(2);
  const [newNightlyRate, setNewNightlyRate] = useState(3500);
  const [savingNew, setSavingNew] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await getAdminRoomsWithAvailability(checkinDate, checkoutDate);
      setRooms(items);
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Unable to load room availability.'));
    } finally {
      setLoading(false);
    }
  }, [checkinDate, checkoutDate]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setError(null);
    setNotice(null);
    try {
      await seedDefaultRooms();
      setNotice('Rooms 101, 102, and 103 initialized and ready for automatic booking allocation.');
      await loadRooms();
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Could not initialize default suites.'));
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleActive = async (room: AdminRoomStatusItem) => {
    setUpdatingId(room.id);
    setError(null);
    setNotice(null);
    try {
      await updateRoomActiveStatus(room.id, !room.isActive);
      setNotice(`Room ${room.roomNumber} is now ${room.isActive ? 'inactive' : 'active'}.`);
      await loadRooms();
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Could not update room status.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddRoom = async (e: FormEvent) => {
    e.preventDefault();
    setSavingNew(true);
    setError(null);
    setNotice(null);
    try {
      await createRoomAdmin({
        roomNumber: newRoomNumber.trim(),
        roomType: newRoomType.trim(),
        description: newDescription.trim(),
        maxGuests: newMaxGuests,
        nightlyRate: newNightlyRate,
        isActive: true,
      });
      setNotice(`Room ${newRoomNumber.trim()} added to inventory and available for automatic allocation.`);
      setNewRoomNumber('');
      setNewRoomType('');
      setNewDescription('');
      setNewMaxGuests(2);
      setNewNightlyRate(3500);
      setShowAddForm(false);
      await loadRooms();
    } catch (err) {
      setError(extractFirestoreErrorMessage(err, 'Could not add room.'));
    } finally {
      setSavingNew(false);
    }
  };

  const availableCount = rooms.filter((r) => r.availabilityStatus === 'Available').length;
  const bookedCount = rooms.filter((r) => r.availabilityStatus === 'Booked').length;

  return (
    <AdminLayout
      title="Rooms & Availability"
      breadcrumb="Owner Portal / Room Management"
      actions={
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-dark rounded-md transition-colors whitespace-nowrap"
        >
          {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showAddForm ? 'Close Form' : 'Add Room'}</span>
        </button>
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

      {/* Optional Add Room Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddRoom}
          className="mb-6 bg-surface border border-hairline rounded-lg p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-ink">Add Room to Inventory</h2>
          <p className="text-xs text-ink-muted">
            Newly added active rooms are automatically included in guest availability checks and booking allocation.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="newRoomNumber" className="block text-xs font-medium text-ink mb-1">
                Room Number
              </label>
              <input
                id="newRoomNumber"
                required
                value={newRoomNumber}
                onChange={(e) => setNewRoomNumber(e.target.value)}
                placeholder="e.g. 104"
                className="w-full h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-pine/40"
              />
            </div>
            <div>
              <label htmlFor="newRoomType" className="block text-xs font-medium text-ink mb-1">
                Room Type
              </label>
              <input
                id="newRoomType"
                required
                value={newRoomType}
                onChange={(e) => setNewRoomType(e.target.value)}
                placeholder="e.g. Garden Timber Suite"
                className="w-full h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-pine/40"
              />
            </div>
            <div>
              <label htmlFor="newMaxGuests" className="block text-xs font-medium text-ink mb-1">
                Max Guests
              </label>
              <input
                id="newMaxGuests"
                type="number"
                min={1}
                max={12}
                required
                value={newMaxGuests}
                onChange={(e) => setNewMaxGuests(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40"
              />
            </div>
            <div>
              <label htmlFor="newNightlyRate" className="block text-xs font-medium text-ink mb-1">
                Nightly Rate (₹)
              </label>
              <input
                id="newNightlyRate"
                type="number"
                min={500}
                required
                value={newNightlyRate}
                onChange={(e) => setNewNightlyRate(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40"
              />
            </div>
          </div>
          <div>
            <label htmlFor="newDescription" className="block text-xs font-medium text-ink mb-1">
              Description
            </label>
            <input
              id="newDescription"
              required
              minLength={10}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Brief description of view, bedding, and suite features"
              className="w-full h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-pine/40"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-ink border border-hairline rounded-md hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingNew}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-dark rounded-md disabled:opacity-60"
            >
              {savingNew && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Room</span>
            </button>
          </div>
        </form>
      )}

      {/* Date Range Selector */}
      <div className="bg-surface border border-hairline rounded-lg p-5 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="room-checkin" className="block text-xs font-medium text-ink-muted mb-1">
              Check-in Date
            </label>
            <input
              id="room-checkin"
              type="date"
              value={checkinDate}
              onChange={(e) => {
                const v = e.target.value;
                setCheckinDate(v);
                if (v && checkoutDate <= v) setCheckoutDate(addDaysIso(v, 1));
              }}
              className="h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40"
            />
          </div>
          <div>
            <label htmlFor="room-checkout" className="block text-xs font-medium text-ink-muted mb-1">
              Checkout Date (exclusive)
            </label>
            <input
              id="room-checkout"
              type="date"
              min={addDaysIso(checkinDate, 1)}
              value={checkoutDate}
              onChange={(e) => setCheckoutDate(e.target.value)}
              className="h-10 px-3 rounded-md border border-hairline bg-canvas/50 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-pine/40"
            />
          </div>
          <button
            type="button"
            onClick={loadRooms}
            disabled={loading}
            className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-medium text-ink bg-surface border border-hairline rounded-md hover:bg-surface-muted"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Check Dates</span>
          </button>
        </div>

        <p className="text-xs text-ink-muted tabular-nums">
          <span className="font-semibold text-pine">{availableCount} Available</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span className="font-semibold text-red-700">{bookedCount} Booked</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>
            {formatShortDate(checkinDate)} – {formatShortDate(checkoutDate)}
          </span>
        </p>
      </div>

      {/* Room Status List */}
      <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 bg-surface-muted rounded" />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <p className="text-sm font-medium text-ink">No suites configured yet</p>
            <p className="text-xs text-ink-muted max-w-md mx-auto">
              Initialize the three default Hill Nest Resort suites (Rooms 101, 102, and 103) to start accepting guest bookings right away.
            </p>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaults}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-pine hover:bg-pine-dark rounded-md disabled:opacity-60"
            >
              {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{seeding ? 'Initializing Suites...' : 'Initialize Default Suites (101–103)'}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <h3 className="font-display text-2xl font-semibold text-ink">
                      Room {room.roomNumber}
                    </h3>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        room.availabilityStatus === 'Available'
                          ? 'text-pine'
                          : room.availabilityStatus === 'Booked'
                            ? 'text-red-700'
                            : 'text-ink-muted'
                      }`}
                    >
                      {room.availabilityStatus}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">
                    {room.roomType}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Up to {room.maxGuests} guests
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      ₹{room.nightlyRate.toLocaleString('en-IN')} / night
                    </span>
                  </p>
                  {room.overlappingBooking && (
                    <p className="mt-2 text-xs text-ink">
                      Reserved by <span className="font-semibold">{room.overlappingBooking.guestName}</span>{' '}
                      ({formatShortDate(room.overlappingBooking.checkinDate)} to{' '}
                      {formatShortDate(room.overlappingBooking.checkoutDate)}) ·{' '}
                      <Link
                        to={`/admin/bookings/${room.overlappingBooking.id}`}
                        className="font-mono text-pine hover:underline underline-offset-4"
                      >
                        {room.overlappingBooking.bookingReference}
                      </Link>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    disabled={updatingId === room.id}
                    onClick={() => handleToggleActive(room)}
                    className="px-4 py-2 text-xs font-medium text-ink bg-surface border border-hairline rounded-md hover:bg-surface-muted disabled:opacity-50 whitespace-nowrap"
                  >
                    {updatingId === room.id
                      ? 'Updating...'
                      : room.isActive
                        ? 'Mark Inactive'
                        : 'Activate Room'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

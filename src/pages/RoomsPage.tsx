import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { ResortImage } from '../components/ResortImage.tsx';
import { extractFirestoreErrorMessage, listActiveRooms } from '../lib/firestore-service.ts';
import type { ResortRoom } from '../lib/api-types.ts';

export function RoomsPage() {
  const [rooms, setRooms] = useState<ResortRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listActiveRooms()
      .then((data) => {
        if (active) setRooms(data);
      })
      .catch((err) => {
        if (active) setError(extractFirestoreErrorMessage(err, 'Unable to load resort rooms right now.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-medium tracking-wide text-earth mb-2">Rooms & Facilities</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-tight">
            Suites framed by pines and mountain light
          </h1>
          <p className="mt-4 text-base text-ink-muted leading-relaxed">
            Each room is maintained to the same standard of quiet comfort. When you submit a reservation, our system automatically allocates available room numbers for your dates.
          </p>
        </div>

        {error && (
          <div className="p-4 mb-8 rounded-md bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-12">
            {[1, 2, 3].map((i) => (
              <div key={i} className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse pb-12 border-b border-hairline">
                <div className="lg:col-span-6 aspect-[4/3] bg-surface-muted rounded-lg" />
                <div className="lg:col-span-6 space-y-4 py-4">
                  <div className="h-8 w-40 bg-surface-muted rounded" />
                  <div className="h-4 w-full bg-surface-muted rounded" />
                  <div className="h-4 w-3/4 bg-surface-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="py-16 text-center border border-hairline rounded-lg bg-surface">
            <p className="text-base font-medium text-ink">No rooms are currently listed as active.</p>
            <p className="text-sm text-ink-muted mt-1">Please contact reception for assistance.</p>
          </div>
        ) : (
          <div className="space-y-14">
            {rooms.map((room, index) => (
              <article
                key={room.id}
                className={`grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pb-14 ${
                  index < rooms.length - 1 ? 'border-b border-hairline' : ''
                }`}
              >
                <div className="lg:col-span-6">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden border border-hairline bg-surface-muted h-full">
                    <ResortImage
                      src={room.imageUrl}
                      alt={`Room ${room.roomNumber} — ${room.roomType}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs text-ink-muted mb-2">
                    {room.roomType}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Up to {room.maxGuests} guests
                  </p>
                  <div className="flex flex-wrap items-baseline justify-between gap-4">
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                      Room {room.roomNumber}
                    </h2>
                    <p className="font-mono text-lg text-ink tabular-nums">
                      ₹{room.nightlyRate.toLocaleString('en-IN')}{' '}
                      <span className="font-sans text-xs text-ink-muted">/ night</span>
                    </p>
                  </div>
                  <p className="mt-4 text-[15px] leading-relaxed text-ink-muted">
                    {room.description}
                  </p>

                  <div className="mt-6 pt-5 border-t border-hairline">
                    <p className="text-xs font-semibold text-ink mb-3">Included Facilities</p>
                    <p className="text-sm text-ink-muted leading-relaxed">
                      {room.amenities.join('  ·  ')}
                    </p>
                  </div>

                  <div className="mt-8">
                    <Link
                      to="/book"
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-dark transition-colors rounded-md"
                    >
                      <span>Check Dates & Book</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Phone, Clock, Mail } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { ResortImage } from '../components/ResortImage.tsx';
import { RESORT_IMAGES } from '../lib/images.ts';
import { listActiveRooms } from '../lib/firestore-service.ts';
import type { ResortRoom } from '../lib/api-types.ts';

const FACILITIES = [
  {
    index: '01.',
    title: 'Panoramic Valley Decks',
    detail: 'Private timber verandas positioned above the pine canopy for quiet sunrise tea and clear evening skies.',
  },
  {
    index: '02.',
    title: 'Mountain Hearth & Lounge',
    detail: 'Shared stone fireplace veranda serving single-origin Nilgiri tea, seasonal dinner plates, and fireside warmth.',
  },
  {
    index: '03.',
    title: 'High-Altitude Comfort',
    detail: 'Crisp cotton linens, room heating, 24/7 hot rain showers, high-speed Wi-Fi, and artisanal kettle service.',
  },
  {
    index: '04.',
    title: 'Seamless Guest Registration',
    detail: 'Instant automatic room allocation with private digital ID verification—no waiting at reception.',
  },
];

export function HomePage() {
  const [rooms, setRooms] = useState<ResortRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  useEffect(() => {
    let active = true;
    listActiveRooms()
      .then((data) => {
        if (active) setRooms(data);
      })
      .catch(() => {
        // Leave empty gracefully
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative h-[78vh] min-h-[540px] max-h-[820px] w-full overflow-hidden bg-[#18211c]">
        <ResortImage
          src="/assets/aistudio/image_20aa82fd.png"
          alt="Hill Nest Resort A-frame cottages and illuminated lawn at night"
          loading="eager"
          className="absolute inset-0 w-full h-full object-cover object-[center_42%]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/15"
          aria-hidden="true"
        />
        <div className="relative z-10 h-full max-w-7xl mx-auto px-5 sm:px-8 flex flex-col justify-end pb-14 sm:pb-20">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm tracking-wide text-white/85 mb-3">
              Nilgiri Hills · Private Mountain Retreat
            </p>
            <h1 className="font-display text-[clamp(2.5rem,5.2vw,4.25rem)] font-semibold leading-[1.06] text-white tracking-tight">
              Quiet mornings above the misty valley floor
            </h1>
            <p className="mt-5 text-base sm:text-lg text-white/90 leading-relaxed max-w-xl">
              An intimate three-suite hill sanctuary crafted in warm timber and local stone. Reserve directly with instant room allocation and simple guest check-in.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link
                to="/book"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm font-medium text-ink bg-white hover:bg-[#eff2ec] transition-colors rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40"
              >
                <span>Book Resort</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/rooms"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-white hover:text-white/80 underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                Explore Suites
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Key Facts Strip */}
      <section className="border-b border-hairline bg-surface">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="font-mono text-lg font-medium text-ink tabular-nums">3 Suites</p>
            <p className="text-ink-muted mt-0.5">Rooms 101, 102 & 103</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium text-ink tabular-nums">6,200 ft</p>
            <p className="text-ink-muted mt-0.5">Highland ridge elevation</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium text-ink tabular-nums">12:00 / 11:00</p>
            <p className="text-ink-muted mt-0.5">Check-in & checkout times</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium text-ink tabular-nums">Instant</p>
            <p className="text-ink-muted mt-0.5">Automatic room allocation</p>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-earth mb-3">About Hill Nest</p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.12] text-ink">
              Designed for unhurried rest in the hills
            </h2>
            <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-ink-muted max-w-[60ch]">
              Set along a quiet pine-lined ridge in the Nilgiri Hills, Hill Nest Resort hosts just three thoughtfully designed suites so every guest experiences silence, unobstructed mountain light, and personal care.
            </p>
            <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-ink-muted max-w-[60ch]">
              Whether you scan the reception QR code on arrival or reserve ahead of your drive up the mountain, our live booking system checks date availability and confirms your exact suite numbers immediately.
            </p>
            <div className="mt-8 pt-6 border-t border-hairline flex flex-wrap gap-8 text-sm">
              <div>
                <p className="font-semibold text-ink">Private & Secure</p>
                <p className="text-ink-muted mt-1">Guest ID proofs are encrypted in private owner-only storage.</p>
              </div>
              <div>
                <p className="font-semibold text-ink">Direct Confirmation</p>
                <p className="text-ink-muted mt-1">No account login required to check dates and reserve.</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/10] lg:aspect-auto lg:h-full rounded-lg overflow-hidden bg-surface-muted border border-hairline">
              <ResortImage
                src={RESORT_IMAGES.dayView}
                alt="Daytime view of Hill Nest Resort cottages and stone garden pathway"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Rooms Section */}
      <section className="border-y border-hairline bg-surface">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-medium tracking-wide text-earth mb-2">Accommodations</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                Our three private suites
              </h2>
            </div>
            <Link
              to="/rooms"
              className="text-sm font-medium text-pine hover:text-pine-dark underline underline-offset-4 whitespace-nowrap"
            >
              View room details & facilities
            </Link>
          </div>

          {loadingRooms ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[1, 2, 3].map((n) => (
                <div key={n} className="animate-pulse space-y-4">
                  <div className="aspect-[4/3] bg-surface-muted rounded-lg" />
                  <div className="h-5 w-1/2 bg-surface-muted rounded" />
                  <div className="h-4 w-full bg-surface-muted rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {rooms.map((room) => (
                <article key={room.id} className="flex flex-col group">
                  <div className="aspect-[4/3] overflow-hidden rounded-lg bg-surface-muted border border-hairline">
                    <ResortImage
                      src={room.imageUrl}
                      alt={`Room ${room.roomNumber} — ${room.roomType}`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-2xl font-semibold text-ink">
                      Room {room.roomNumber}
                    </h3>
                    <p className="font-mono text-sm text-ink tabular-nums">
                      ₹{room.nightlyRate.toLocaleString('en-IN')}{' '}
                      <span className="font-sans text-xs text-ink-muted">/ night</span>
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {room.roomType}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Up to {room.maxGuests} guests
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted line-clamp-3">
                    {room.description}
                  </p>
                </article>
              ))}
            </div>
          )}

          <div className="mt-12 pt-8 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-ink-muted">
              Rooms are automatically assigned from available inventory once your booking is confirmed.
            </p>
            <Link
              to="/book"
              className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-dark transition-colors rounded-md whitespace-nowrap"
            >
              Check Availability & Book
            </Link>
          </div>
        </div>
      </section>

      {/* Facilities Section */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-medium tracking-wide text-earth mb-2">Facilities</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              Everything you need for a quiet stay
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              Every suite includes morning tea, high-speed internet, warm timber interiors, and attentive on-property assistance throughout your visit.
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-8">
            {FACILITIES.map((item) => (
              <div key={item.index} className="pt-5 border-t border-hairline">
                <p className="font-mono text-xs text-pine mb-2">{item.index}</p>
                <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery Preview */}
      <section className="border-t border-hairline bg-surface-muted/50">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium tracking-wide text-earth mb-2">Gallery</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                Moments around the ridge
              </h2>
            </div>
            <Link
              to="/gallery"
              className="text-sm font-medium text-pine hover:text-pine-dark underline underline-offset-4 whitespace-nowrap"
            >
              Open full gallery
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <div className="aspect-[16/10] rounded-lg overflow-hidden border border-hairline bg-surface">
              <ResortImage
                src={RESORT_IMAGES.eveningSeating}
                alt="Evening view of Hill Nest Resort cottages with outdoor garden seating"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="aspect-[16/10] rounded-lg overflow-hidden border border-hairline bg-surface">
              <ResortImage
                src={RESORT_IMAGES.suiteInterior}
                alt="Interior bedroom of a Hill Nest Resort cottage suite with double and single bed"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="aspect-[16/10] rounded-lg overflow-hidden border border-hairline bg-surface">
              <ResortImage
                src={RESORT_IMAGES.dayView}
                alt="Hill Nest Resort cottages framed by the garden arch during daytime"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="aspect-[16/10] rounded-lg overflow-hidden border border-hairline bg-surface">
              <ResortImage
                src={RESORT_IMAGES.nightView}
                alt="Illuminated cottages and green lawn at Hill Nest Resort at night"
                className="w-full h-full object-cover object-[center_42%]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Location Section */}
      <section id="contact" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-wide text-earth mb-2">Location & Contact</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
              Plan your drive to Hill Nest
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted max-w-md">
              We are situated 25 minutes above the main hill station market along a paved ridge road with dedicated guest parking on site.
            </p>
            <div className="mt-8">
              <Link
                to="/book"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-dark transition-colors rounded-md"
              >
                <span>Book Your Stay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 bg-surface border border-hairline rounded-lg p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-pine mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-ink">Address</p>
                <p className="mt-1 text-sm text-ink-muted leading-relaxed">
                  Hill Nest Resort, Ridge Crest Estate Road, Nilgiri Hills, Tamil Nadu 643001
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-pine mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-ink">Phone & WhatsApp</p>
                <p className="mt-1 text-sm text-ink-muted tabular-nums">+91 94430 00108</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-pine mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-ink">Email</p>
                <p className="mt-1 text-sm text-ink-muted">stays@hillnestresort.com</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-pine mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-ink">Check-in Policy</p>
                <p className="mt-1 text-sm text-ink-muted">
                  Check-in from 12:00 PM · Checkout by 11:00 AM. Valid photo ID required per booking.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

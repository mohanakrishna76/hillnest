import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { ResortImage } from '../components/ResortImage.tsx';
import { RESORT_IMAGES } from '../lib/images.ts';

const GALLERY_ITEMS = [
  {
    src: RESORT_IMAGES.eveningSeating,
    title: 'Evening Lawn & Outdoor Seating',
    caption: 'Warmly lit A-frame cottages, garden stepping stones, and outdoor seating for evening gatherings.',
    aspect: 'aspect-[16/10]',
    position: 'object-center',
  },
  {
    src: RESORT_IMAGES.suiteInterior,
    title: 'Cottage Suite Interior',
    caption: 'Air-conditioned A-frame room with pitched ceiling, wood-finish flooring, double bed, and extra single bed.',
    aspect: 'aspect-[16/10]',
    position: 'object-center',
  },
  {
    src: RESORT_IMAGES.dayView,
    title: 'Hill Nest Cottages · Daytime View',
    caption: 'Our three A-frame cottages surrounded by lush greenery, stone walls, and the garden archway.',
    aspect: 'aspect-[16/10]',
    position: 'object-center',
  },
  {
    src: RESORT_IMAGES.nightView,
    title: 'Hill Nest Cottages · Night Lawn View',
    caption: 'Illuminated cottages and expansive green lawn under the quiet night sky.',
    aspect: 'aspect-[16/10]',
    position: 'object-[center_42%]',
  },
];

export function GalleryPage() {
  const [selected, setSelected] = useState<(typeof GALLERY_ITEMS)[number] | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-wide text-earth mb-2">Gallery</p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink">
              Inside Hill Nest Resort
            </h1>
            <p className="mt-3 text-base text-ink-muted">
              Select any photograph to view it full screen.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-dark transition-colors rounded-md whitespace-nowrap"
          >
            Book Resort
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {GALLERY_ITEMS.map((item) => (
            <button
              key={item.src}
              type="button"
              onClick={() => setSelected(item)}
              className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded-lg"
            >
              <div className={`${item.aspect} w-full overflow-hidden rounded-lg border border-hairline bg-surface-muted`}>
                <ResortImage
                  src={item.src}
                  alt={item.title}
                  className={`w-full h-full object-cover ${item.position} transition-transform duration-300 group-hover:scale-[1.02]`}
                />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">{item.title}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{item.caption}</p>
            </button>
          ))}
        </div>
      </section>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setSelected(null)}
        >
          <button
            type="button"
            onClick={() => setSelected(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
            <ResortImage
              src={selected.src}
              alt={selected.title}
              className="w-full max-h-[76vh] object-contain rounded-lg"
            />
            <div className="mt-4 text-center text-white">
              <p className="text-base font-medium">{selected.title}</p>
              <p className="text-sm text-white/75 mt-1">{selected.caption}</p>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}

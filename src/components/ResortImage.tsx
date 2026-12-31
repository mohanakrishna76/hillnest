import { useState } from 'react';
import { Mountain } from 'lucide-react';

interface ResortImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function ResortImage({ src, alt, className = '', loading = 'lazy' }: ResortImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#e6eee9] via-[#dce5df] to-[#cfd9d3] text-[#1f4a38] p-6 ${className}`}
      >
        <Mountain className="w-8 h-8 stroke-[1.5] mb-2 opacity-80" />
        <span className="text-xs font-medium tracking-wide text-center opacity-80">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

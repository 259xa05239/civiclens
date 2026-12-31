import { CameraOff } from 'lucide-react';
import { useState } from 'react';

interface ComplaintImageProps {
  src: string | null;
  alt: string;
  className?: string;
}

export function ComplaintImage({ src, alt, className = 'w-full h-48 object-cover' }: ComplaintImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-500 border-b border-slate-200 ${className}`}
        role="img"
        aria-label={alt}
      >
        <CameraOff className="h-6 w-6 mb-1.5 text-slate-400" aria-hidden="true" />
        <span className="text-xs text-slate-500">No photograph attached</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

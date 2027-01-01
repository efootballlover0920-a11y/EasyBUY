import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { fetchMediaDataUrl } from '../lib/imageUtils';

interface ProductImageProps {
  imageUrl?: string;
  mediaId?: string;
  alt: string;
  className?: string;
}

export function ProductImage({ imageUrl, mediaId, alt, className = '' }: ProductImageProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() => {
    if (imageUrl && !mediaId) return imageUrl;
    return null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (mediaId) {
      fetchMediaDataUrl(mediaId).then((url) => {
        if (!active) return;
        if (url) {
          setResolvedUrl(url);
        } else if (imageUrl) {
          setResolvedUrl(imageUrl);
        } else {
          setResolvedUrl(null);
        }
      });
    } else if (imageUrl) {
      setResolvedUrl(imageUrl);
    } else {
      setResolvedUrl(null);
    }

    return () => {
      active = false;
    };
  }, [imageUrl, mediaId]);

  if (!resolvedUrl || failed) {
    return (
      <div
        className={`w-full h-full bg-[#EEF3F9] flex flex-col items-center justify-center text-[#64748B] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 stroke-[1.5] mb-1 text-[#94A3B8]" />
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
      loading="lazy"
    />
  );
}

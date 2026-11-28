import React, { useEffect, useRef, useState } from "react";
import { ClaimPixelArt } from "./ClaimPixelArt";

interface RevealImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackAddress?: string;
  onLoadError?: () => void;
}

export function RevealImage({
  src,
  alt,
  className = "w-full h-full",
  imgClassName = "w-full h-full object-cover",
  fallbackAddress,
  onLoadError,
}: RevealImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!src) {
      setLoaded(true);
      return;
    }

    setLoaded(false);

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  if (!src || failed) {
    if (fallbackAddress) {
      return <ClaimPixelArt address={fallbackAddress} className={className} />;
    }
    return (
      <div
        className={`relative overflow-hidden bg-surface1 flex items-center justify-center text-[11px] font-mono text-neutral3 ${className}`}
      >
        No Media
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface1 ${className}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 skeleton-shimmer"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true);
          setLoaded(true);
          onLoadError?.();
        }}
        className={`${imgClassName} relative transition-opacity duration-200 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

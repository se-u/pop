import React, { useEffect, useRef, useState } from "react";
import {
  fetchClaimMetadata,
  getLocalMediaFallback,
  resolveStorageUrl,
} from "../utils/irys";
import { ClaimPixelArt } from "./ClaimPixelArt";

interface RevealImageProps {
  src: string;
  alt: string;
  metadataUri?: string;
  className?: string;
  imgClassName?: string;
  fallbackAddress?: string;
  onLoadError?: () => void;
}

const RETRY_DELAYS_MS = [2000, 4000, 8000, 12000, 20000];

function appendRetryParam(url: string, attempt: number): string {
  if (!url.startsWith("http://") && !url.startsWith("https://")) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}_retry=${attempt}`;
}

async function resolveRetryTargetUrl(
  baseUrl: string,
  metadataUri?: string
): Promise<string> {
  if (!metadataUri) return baseUrl;
  const meta = await fetchClaimMetadata(metadataUri, true);
  if (!meta?.image) return baseUrl;
  return resolveStorageUrl(meta.image) || baseUrl;
}

export function RevealImage({
  src,
  alt,
  metadataUri,
  className = "w-full h-full",
  imgClassName = "w-full h-full object-cover",
  fallbackAddress,
  onLoadError,
}: RevealImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onLoadErrorRef = useRef(onLoadError);
  onLoadErrorRef.current = onLoadError;

  const normalizedSrc = src ? resolveStorageUrl(src) : "";
  const isRemoteUrl =
    normalizedSrc.startsWith("http://") || normalizedSrc.startsWith("https://");

  const [resolvedSrc, setResolvedSrc] = useState(
    () => (src ? getLocalMediaFallback(src) : undefined) || normalizedSrc
  );
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);

  useEffect(() => {
    const initialSrc =
      (src ? getLocalMediaFallback(src) : undefined) || normalizedSrc;
    setResolvedSrc(initialSrc);
    setFailed(false);
    setRetryAttempt(0);

    if (!initialSrc) {
      setLoaded(true);
      return;
    }

    setLoaded(false);

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src, normalizedSrc]);

  useEffect(() => {
    if (!failed || !normalizedSrc) return;
    if (!isRemoteUrl) {
      onLoadErrorRef.current?.();
      return;
    }
    if (retryAttempt >= RETRY_DELAYS_MS.length) {
      onLoadErrorRef.current?.();
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const targetUrl = await resolveRetryTargetUrl(normalizedSrc, metadataUri);
      if (cancelled) return;

      const nextUrl = appendRetryParam(targetUrl, retryAttempt + 1);
      const probe = new Image();
      probe.onload = () => {
        if (cancelled) return;
        setResolvedSrc(nextUrl);
        setFailed(false);
        setLoaded(true);
      };
      probe.onerror = () => {
        if (cancelled) return;
        setRetryAttempt((prev) => prev + 1);
      };
      probe.src = nextUrl;
    }, RETRY_DELAYS_MS[retryAttempt]);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [failed, retryAttempt, normalizedSrc, isRemoteUrl, metadataUri]);

  const isRetrying =
    failed && isRemoteUrl && retryAttempt < RETRY_DELAYS_MS.length;

  if (!resolvedSrc || failed) {
    if (fallbackAddress) {
      return <ClaimPixelArt address={fallbackAddress} className={className} />;
    }
    return (
      <div
        className={`relative overflow-hidden bg-surface1 flex items-center justify-center text-[11px] font-mono text-neutral3 ${className}`}
      >
        {isRetrying && (
          <div
            aria-hidden="true"
            className="absolute inset-0 skeleton-shimmer"
          />
        )}
        <span className="relative z-10">
          {isRetrying ? "Syncing proof media..." : "No Media"}
        </span>
      </div>
    );
  }

  const handleImgError = () => {
    const cachedBlob = src ? getLocalMediaFallback(src) : undefined;
    if (cachedBlob && resolvedSrc !== cachedBlob) {
      setResolvedSrc(cachedBlob);
      return;
    }
    setFailed(true);
    setLoaded(true);
  };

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
        src={resolvedSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={handleImgError}
        className={`${imgClassName} relative transition-opacity duration-200 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

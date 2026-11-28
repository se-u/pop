import React, { useMemo } from "react";
import { PopLogo } from "./Icons";

interface PixelAvatarProps {
  address: string;
  className?: string;
}

interface ClaimPixelArtProps {
  address: string;
  className?: string;
}

function hashAddress(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Deterministic 5x5 symmetrical pixel avatar colored uniquely from a wallet address. */
export function PixelAvatar({ address, className = "w-5 h-5" }: PixelAvatarProps) {
  const art = useMemo(() => {
    const seed = address || "pop-solana";
    const h1 = hashAddress(seed);
    const h2 = hashAddress(`${seed}:accent`);

    const hue = h1 % 360;
    const hue2 = (hue + 45 + (h2 % 90)) % 360;

    const bg = `hsl(${hue}, 52%, 15%)`;
    const primary = `hsl(${hue}, 88%, 58%)`;
    const secondary = `hsl(${hue2}, 90%, 64%)`;

    const cells: Array<{ x: number; y: number; fill: string }> = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        const bitIndex = row * 3 + col;
        const active = ((h1 >> bitIndex) & 1) === 1;
        if (!active) continue;
        const useSecondary = ((h2 >> bitIndex) & 1) === 1;
        const fill = useSecondary ? secondary : primary;
        cells.push({ x: col * 20, y: row * 20, fill });
        if (col < 2) {
          cells.push({ x: (4 - col) * 20, y: row * 20, fill });
        }
      }
    }

    return { bg, primary, cells };
  }, [address]);

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ backgroundColor: art.bg }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        {art.cells.map((cell, idx) => (
          <rect
            key={idx}
            x={cell.x + 2}
            y={cell.y + 2}
            width={16}
            height={16}
            rx={2}
            fill={cell.fill}
          />
        ))}
      </svg>
    </div>
  );
}

export function ClaimPixelArt({ address, className = "w-full h-full" }: ClaimPixelArtProps) {
  const borderAccent = useMemo(() => {
    const hue = hashAddress(address || "pop-solana") % 360;
    return `hsl(${hue}, 88%, 58%)`;
  }, [address]);

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      aria-label={`Claim art for ${address}`}
    >
      <PixelAvatar address={address} className="w-full h-full opacity-85" />

      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className="px-2.5 py-1 rounded-xl bg-pop-yellow border-2 border-[#111111]"
          style={{ boxShadow: `0 0 0 2px ${borderAccent}` }}
        >
          <PopLogo className="h-5 w-auto" />
        </div>
      </div>
    </div>
  );
}

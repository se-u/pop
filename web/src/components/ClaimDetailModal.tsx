import React, { useEffect, useState } from "react";
import { ClaimItem } from "../types/bounty";
import { PixelAvatar } from "./ClaimPixelArt";
import { RevealImage } from "./RevealImage";
import { XIcon } from "./Icons";

interface ClaimDetailModalProps {
  claim: ClaimItem;
  onClose: () => void;
  onViewBounty?: (bountyId: number) => void;
}

export function ClaimDetailModal({
  claim,
  onClose,
  onViewBounty,
}: ClaimDetailModalProps) {
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    setMediaFailed(false);
  }, [claim.id, claim.coverUrl]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-fade-in">
      <div
        className="skeuo-card rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto relative flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        <div className="sticky top-0 z-10 bg-[#1e1e1e] px-6 py-4 border-b-2 border-surface3-solid flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-neutral2 font-medium shrink-0">
              Claim #{claim.id}
            </span>
            {claim.accepted && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral2 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-pop-cyan" />
                Paid
              </span>
            )}
            {onViewBounty && (
              <button
                type="button"
                onClick={() => {
                  onViewBounty(claim.bountyId);
                  onClose();
                }}
                className="text-xs text-neutral3 hover:text-white transition-colors truncate max-w-[260px]"
              >
                for <span className="underline decoration-white/20">{claim.bountyName}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-neutral3 hover:text-white p-1.5 rounded-full bg-white/5 hover:bg-white/10 transition-colors shrink-0"
            title="Close Dialog"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-white tracking-tight mb-2">
              {claim.name}
            </h2>

            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral3 font-mono">
              <div className="flex items-center gap-2">
                <PixelAvatar
                  address={claim.claimantPubkey}
                  className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                />
                <span className="text-neutral2" title={claim.claimantPubkey}>
                  {claim.claimant}
                </span>
              </div>
              <span>•</span>
              <span>Submitted {claim.timeAgo}</span>
            </div>
          </div>

          {claim.coverUrl && !mediaFailed && (
            <div className="relative w-full rounded-xl overflow-hidden skeuo-well">
              <RevealImage
                src={claim.coverUrl}
                metadataUri={claim.uri}
                alt={claim.name}
                onLoadError={() => setMediaFailed(true)}
                className="w-full h-72 sm:h-96"
                imgClassName="w-full h-full object-contain bg-surface1"
              />
            </div>
          )}

          {claim.description && (
            <div className="max-h-52 overflow-y-auto pr-2 scrollbar-mini-y">
              <p className="text-sm text-neutral2 leading-relaxed whitespace-pre-line">
                {claim.description}
              </p>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-[#1a1a1a] px-6 py-3 border-t-2 border-surface3-solid flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="skeuo-btn-dark text-white text-xs font-semibold px-5 py-2 rounded-full"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

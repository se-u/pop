import React from "react";

interface SkeletonProps {
  className?: string;
}

/** Base shimmer placeholder block matching dark POP surfaces. */
export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-lg ${className}`}
    />
  );
}

/** Header wallet SOL balance pill placeholder while RPC balance loads. */
export function WalletBalanceSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading wallet balance"
      className="bg-surface2 border border-surface3-solid px-3 py-1.5 rounded-full hidden sm:inline-flex items-center gap-2"
    >
      <Skeleton className="h-3 w-10 rounded" />
      <Skeleton className="h-3 w-14 rounded" />
    </div>
  );
}

/** Horizontal skeleton cards matching Section 1: Latest Claims & Evidence. */
export function LatestClaimsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading latest claims"
      className="flex gap-4 overflow-x-auto pb-2.5 snap-x snap-mandatory scrollbar-mini-x"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="min-w-[330px] sm:min-w-[400px] max-w-[420px] shrink-0 snap-start skeuo-card rounded-2xl p-4 flex flex-col sm:flex-row gap-4"
        >
          <Skeleton className="w-full sm:w-36 h-36 rounded-xl shrink-0 border-2 border-surface3-solid" />

          <div className="flex flex-col justify-center flex-1 min-w-0">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-20 rounded" />
                <Skeleton className="h-3 w-12 rounded" />
              </div>
              <Skeleton className="h-4 w-4/5 rounded" />
              <Skeleton className="h-3 w-3/5 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Horizontal skeleton cards matching Section 2: Recent Payouts. */
export function RecentPayoutsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading recent payouts"
      className="flex gap-4 overflow-x-auto pb-2.5 snap-x snap-mandatory scrollbar-mini-x"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="min-w-[330px] sm:min-w-[400px] max-w-[420px] shrink-0 snap-start skeuo-card rounded-2xl p-4 flex flex-col sm:flex-row gap-4"
        >
          <Skeleton className="w-full sm:w-36 h-36 rounded-xl shrink-0 border-2 border-surface3-solid" />

          <div className="flex flex-col justify-between flex-1 min-w-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-20 rounded" />
                <Skeleton className="h-3 w-12 rounded" />
              </div>
              <Skeleton className="h-4 w-4/5 rounded" />
              <Skeleton className="h-3 w-3/5 rounded" />
            </div>

            <div className="mt-2.5 bg-surface1 border-2 border-surface3-solid rounded-xl px-3 py-2.5 flex items-center justify-between">
              <Skeleton className="h-3.5 w-20 rounded" />
              <Skeleton className="h-3.5 w-16 rounded" />
            </div>

            <div className="mt-2.5 pt-2 border-t border-surface3-solid flex items-center justify-between">
              <Skeleton className="h-3 w-28 rounded" />
              <Skeleton className="h-3 w-8 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Grid skeleton cards matching Section 3: Explore Bounties. */
export function ExploreBountiesSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading bounties"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="skeuo-card rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-start justify-between gap-2 mb-3.5">
              <Skeleton className="h-5 w-24 rounded-full" />

              <div className="flex flex-col items-end shrink-0 gap-1">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-3 w-14 rounded" />
              </div>
            </div>

            <div className="space-y-2">
              <Skeleton className="h-4 w-11/12 rounded" />
              <Skeleton className="h-4 w-2/3 rounded" />
              <div className="pt-1 space-y-1.5">
                <Skeleton className="h-3 w-full rounded" />
                <Skeleton className="h-3 w-5/6 rounded" />
                <Skeleton className="h-3 w-3/4 rounded" />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-surface3-solid">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-16 rounded" />
              <Skeleton className="h-3 w-20 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeleton rows inside BountyDetailPage Activity / Transactions panel. */
export function ActivityListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading on-chain transactions"
      className="border-t border-surface3-solid divide-y divide-surface3-solid/70"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="px-5 py-3 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-3.5 rounded" />
            <Skeleton className="h-3.5 w-24 rounded" />
          </div>
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-5 w-24 rounded-md" />
            <Skeleton className="h-3 w-16 rounded" />
            <Skeleton className="h-3 w-3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeleton rows for the collapsible on-chain comments feed. */
export function CommentsListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div
      aria-hidden="true"
      className="border-t border-surface3-solid divide-y divide-surface3-solid/70 bg-[#141414]"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-5 py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-5 rounded-full" />
              <Skeleton className="h-3.5 w-24 rounded" />
            </div>
            <Skeleton className="h-3 w-16 rounded" />
          </div>
          <div className="space-y-1.5 pl-7">
            <Skeleton className="h-3.5 w-full rounded" />
            <Skeleton className="h-3.5 w-2/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Full-page skeleton for BountyDetailPage during direct deep-link loading. */
export function BountyDetailSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading bounty details"
      className="space-y-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <Skeleton className="h-9 w-40 rounded-full" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-28 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
              <Skeleton className="h-6 w-28 rounded-md" />
            </div>
            <Skeleton className="h-8 w-4/5 rounded-lg" />
          </div>

          <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl p-6 sm:p-7 space-y-4">
            <Skeleton className="h-5 w-56 rounded" />
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-full rounded" />
              <Skeleton className="h-3.5 w-11/12 rounded" />
              <Skeleton className="h-3.5 w-3/4 rounded" />
            </div>
            <div className="pt-4 border-t border-surface3-solid flex gap-4">
              <Skeleton className="h-4 w-44 rounded" />
              <Skeleton className="h-4 w-52 rounded" />
            </div>
          </div>

          <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 flex items-center justify-between">
              <Skeleton className="h-4 w-32 rounded" />
              <Skeleton className="h-4 w-4 rounded" />
            </div>
            <div className="border-t border-surface3-solid divide-y divide-surface3-solid/70">
              {Array.from({ length: 2 }).map((_, idx) => (
                <div key={idx} className="px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-4 rounded-full" />
                    <Skeleton className="h-3.5 w-28 rounded" />
                  </div>
                  <Skeleton className="h-3.5 w-16 rounded" />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 flex items-center justify-between">
              <Skeleton className="h-4 w-36 rounded" />
              <Skeleton className="h-4 w-4 rounded" />
            </div>
            <ActivityListSkeleton rows={3} />
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <Skeleton className="h-3 w-32 rounded" />
              <Skeleton className="h-9 w-40 rounded-lg" />
              <Skeleton className="h-3 w-28 rounded" />
            </div>

            <div className="pt-4 border-t border-surface3-solid space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex justify-between items-center">
                  <Skeleton className="h-3 w-24 rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              ))}
            </div>

            <div className="pt-2 space-y-2.5">
              <Skeleton className="h-11 w-full rounded-full" />
              <Skeleton className="h-9 w-full rounded-full" />
            </div>
          </div>

          <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl p-5 space-y-2">
            <Skeleton className="h-4 w-40 rounded" />
            <Skeleton className="h-3 w-full rounded" />
            <Skeleton className="h-3 w-5/6 rounded" />
          </div>
        </div>
      </div>

      <section className="space-y-4 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-6 w-52 rounded" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-3 w-44 rounded" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-surface2 border-2 border-surface3-solid rounded-2xl p-5 flex flex-col gap-4"
            >
              <div className="flex flex-col sm:flex-row gap-4">
                <Skeleton className="w-full sm:w-40 h-40 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-24 rounded" />
                    <Skeleton className="h-3 w-12 rounded" />
                  </div>
                  <Skeleton className="h-5 w-3/4 rounded" />
                  <Skeleton className="h-3 w-full rounded" />
                  <Skeleton className="h-3 w-2/3 rounded" />
                  <Skeleton className="h-3 w-32 rounded" />
                </div>
              </div>
              <div className="pt-3 border-t border-surface3-solid flex items-center justify-between">
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-3 w-16 rounded" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Upload skeleton shown in Submit Claim modal while uploading file to Irys Devnet. */
export function ProofUploadSkeleton({ fileName }: { fileName?: string }) {
  return (
    <div
      role="status"
      aria-label="Uploading proof to Irys Devnet"
      className="p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5 flex-1 min-w-0">
          <span className="text-[10px] font-mono uppercase text-pop-cyan block">
            Uploading to Irys Devnet...
          </span>
          {fileName ? (
            <p className="text-xs font-medium text-white truncate">{fileName}</p>
          ) : (
            <Skeleton className="h-4 w-44 rounded" />
          )}
        </div>
        <Skeleton className="h-6 w-20 rounded-full shrink-0" />
      </div>
      <Skeleton className="h-2.5 w-full rounded-full" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-3 w-28 rounded" />
        <Skeleton className="h-3 w-20 rounded" />
      </div>
    </div>
  );
}

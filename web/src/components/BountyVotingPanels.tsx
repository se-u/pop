import React, { useEffect, useMemo, useState } from "react";
import { BountyItem, ClaimItem, ContributorItem } from "../types/bounty";
import { ClaimPixelArt, PixelAvatar } from "./ClaimPixelArt";
import { Skeleton } from "./Skeletons";
import {
  BallotBoxIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
} from "./Icons";

export function formatSolCompact(amount: number): string {
  if (amount === 0) return "0";
  if (amount < 0.001) return Number(amount.toFixed(6)).toString();
  return Number(amount.toFixed(4)).toString();
}

export function AddressIdenticon({ address }: { address: string }) {
  return (
    <PixelAvatar
      address={address}
      className="w-4 h-4 rounded-[4px] border border-white/20 shrink-0"
    />
  );
}

export function CopyAddressButton({
  pubkey,
  onCopied,
}: {
  pubkey: string;
  onCopied?: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(pubkey);
      setCopied(true);
      onCopied?.("Wallet address copied!");
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${pubkey}`}
      aria-label={`Copy address ${pubkey}`}
      className="text-neutral3 hover:text-pop-yellow transition-colors p-0.5 rounded shrink-0"
    >
      {copied ? (
        <CheckIcon className="w-3.5 h-3.5 text-pools-green" />
      ) : (
        <CopyIcon className="w-3.5 h-3.5" />
      )}
    </button>
  );
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createPieSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M",
    cx,
    cy,
    "L",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    "Z",
  ].join(" ");
}

interface VotingSlice {
  key: "voted" | "abstain";
  label: string;
  value: number;
  pct: number;
  color: string;
}

export function getVotingStageLabel(bounty: BountyItem, claim?: ClaimItem): {
  title: string;
  subtitle: string;
} {
  if (
    bounty.status === "Completed" ||
    bounty.status === "Cancelled" ||
    claim?.tallied ||
    claim?.accepted
  ) {
    return {
      title: "voting resolved",
      subtitle: claim
        ? `Claim #${claim.id} · ${claim.voterCount} ${claim.voterCount === 1 ? "voter" : "voters"}`
        : `${bounty.claims.length} claims · finalized`,
    };
  }
  if (bounty.status === "Voting") {
    return {
      title: "voting in progress",
      subtitle: claim
        ? `Claim #${claim.id} · ${claim.voterCount} ${claim.voterCount === 1 ? "voter" : "voters"}`
        : `${bounty.claims.length} claims · hover to preview, click to open`,
    };
  }
  return {
    title: "awaiting creator vote",
    subtitle: "Claims stage · voting opens when creator casts first vote",
  };
}

export function VotingStatusPieCard({
  bounty,
  claim,
}: {
  bounty: BountyItem;
  claim: ClaimItem;
}) {
  const stage = getVotingStageLabel(bounty, claim);

  const poolTotal = Math.max(bounty.totalPoolSol || bounty.amountSol, claim.yesSol);
  const abstainedSol = Math.max(0, poolTotal - claim.yesSol);

  const votedPct = poolTotal > 0 ? Math.round((claim.yesSol / poolTotal) * 100) : 0;
  const abstainPct = Math.max(0, 100 - votedPct);

  const rawSlices: VotingSlice[] = [
    { key: "voted", label: "voted", value: claim.yesSol, pct: votedPct, color: "#1570EF" },
    { key: "abstain", label: "abstain", value: abstainedSol, pct: abstainPct, color: "#4A4E57" },
  ];
  const activeSlices = rawSlices.filter((s) => s.value > 0 && s.pct > 0);

  let currentAngle = 90;
  const renderedSlices = activeSlices.map((slice) => {
    const sweep = (slice.pct / 100) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    const midAngle = startAngle + sweep / 2;
    currentAngle = endAngle;
    return { ...slice, startAngle, endAngle, midAngle };
  });

  return (
    <div className="skeuo-card rounded-2xl p-5 space-y-4">
      <div className="text-center space-y-1">
        <h4 className="font-brand text-base tracking-wide lowercase text-pop-orange">
          {stage.title}
        </h4>
        <p className="text-[11px] font-mono text-neutral3">
          {stage.subtitle}
        </p>
      </div>

      <div className="flex justify-center">
        <svg viewBox="0 0 220 220" className="w-48 h-48" role="img" aria-label="Voting breakdown pie chart">
          {renderedSlices.length === 0 ? (
            <>
              <circle cx={110} cy={110} r={92} fill="#4A4E57" />
              <text
                x={110}
                y={106}
                textAnchor="middle"
                className="fill-white text-[13px] font-mono font-bold"
              >
                0%
              </text>
              <text
                x={110}
                y={124}
                textAnchor="middle"
                className="fill-white/80 text-[11px] font-mono"
              >
                no pool
              </text>
            </>
          ) : renderedSlices.length === 1 ? (
            <>
              <circle cx={110} cy={110} r={92} fill={renderedSlices[0].color} />
              <text
                x={110}
                y={104}
                textAnchor="middle"
                className="fill-white text-[13px] font-mono font-bold"
              >
                {renderedSlices[0].pct}%
              </text>
              <text
                x={110}
                y={122}
                textAnchor="middle"
                className="fill-white/90 text-[12px] font-mono"
              >
                {renderedSlices[0].label}
              </text>
            </>
          ) : (
            renderedSlices.map((slice) => {
              const path = createPieSlicePath(110, 110, 92, slice.startAngle, slice.endAngle);
              const labelRadius = slice.pct <= 12 ? 62 : 52;
              const labelPos = polarToCartesian(110, 110, labelRadius, slice.midAngle);
              return (
                <g key={slice.key}>
                  <path d={path} fill={slice.color} stroke="#111214" strokeWidth="1.5" />
                  {slice.pct >= 4 && (
                    <>
                      <text
                        x={labelPos.x}
                        y={labelPos.y - 4}
                        textAnchor="middle"
                        className="fill-white text-[11px] font-mono font-bold pointer-events-none"
                      >
                        {slice.pct}%
                      </text>
                      <text
                        x={labelPos.x}
                        y={labelPos.y + 10}
                        textAnchor="middle"
                        className="fill-white/90 text-[10px] font-mono pointer-events-none"
                      >
                        {slice.label}
                      </text>
                    </>
                  )}
                </g>
              );
            })
          )}
        </svg>
      </div>

      <div className="skeuo-well rounded-xl p-3.5 space-y-2 text-xs font-mono">
        <div className="flex items-center justify-between">
          <span className="text-neutral2">voted</span>
          <span className="text-white font-bold">{formatSolCompact(claim.yesSol)} SOL</span>
        </div>
        <div className="flex items-center justify-between pt-1.5 border-t border-surface3-solid text-[11px]">
          <span className="text-neutral3">abstained</span>
          <span className="text-neutral2">{formatSolCompact(abstainedSol)} SOL</span>
        </div>
      </div>
    </div>
  );
}

function MiniProofThumb({ claim }: { claim: ClaimItem }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [claim.coverUrl]);

  if (claim.coverUrl && !failed) {
    return (
      <div className="relative w-full h-full">
        {!loaded && (
          <Skeleton className="absolute inset-0 w-full h-full rounded-none" />
        )}
        <img
          src={claim.coverUrl}
          alt={`Claim #${claim.id}`}
          onLoad={() => setLoaded(true)}
          onError={() => {
            setFailed(true);
            setLoaded(true);
          }}
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    );
  }

  return <ClaimPixelArt address={claim.claimantPubkey} className="w-full h-full" />;
}

export function ClaimsComparisonChartCard({
  bounty,
  activeClaimId,
  onHoverClaim,
  onSelectClaim,
}: {
  bounty: BountyItem;
  activeClaimId: number | null;
  onHoverClaim: (claimId: number | null) => void;
  onSelectClaim: (claim: ClaimItem) => void;
}) {
  const stage = getVotingStageLabel(bounty);

  const orderedClaims = useMemo(
    () =>
      [...bounty.claims].sort(
        (a, z) =>
          Number(z.accepted) - Number(a.accepted) ||
          z.yesSol - a.yesSol ||
          z.id - a.id
      ),
    [bounty.claims]
  );

  const maxYesSol = Math.max(...orderedClaims.map((c) => c.yesSol), 0);

  return (
    <div className="skeuo-card rounded-2xl p-5 space-y-4">
      <div className="text-center space-y-1">
        <h4 className="font-brand text-base tracking-wide lowercase text-pop-orange">
          {stage.title}
        </h4>
        <p className="text-[11px] font-mono text-neutral3">
          {bounty.status === "Voting"
            ? `${orderedClaims.length} claims · hover to preview, click to open`
            : stage.subtitle}
        </p>
      </div>

      <div className="space-y-2.5">
        {orderedClaims.map((claim) => {
          const poolTotal = Math.max(bounty.totalPoolSol || bounty.amountSol, claim.yesSol);
          const votedPct = poolTotal > 0 ? Math.round((claim.yesSol / poolTotal) * 100) : 0;
          const isActive = activeClaimId === claim.id;
          const isLeading = claim.yesSol > 0 && claim.yesSol === maxYesSol;

          return (
            <button
              key={claim.id}
              type="button"
              onMouseEnter={() => onHoverClaim(claim.id)}
              onMouseLeave={() => onHoverClaim(null)}
              onClick={() => onSelectClaim(claim)}
              className={`w-full text-left skeuo-well rounded-xl p-2.5 transition-all cursor-pointer group ${
                isActive
                  ? "border-pop-yellow bg-[#202020]"
                  : "hover:border-white/30"
              }`}
            >
              <div className="flex items-center gap-2.5 mb-2">
                <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-surface3-solid shrink-0 bg-surface2">
                  <MiniProofThumb claim={claim} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-surface2 border border-surface3-solid text-pop-yellow shrink-0">
                        #{claim.id}
                      </span>
                      <span className="text-xs font-medium text-white truncate">
                        {claim.name}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-white shrink-0">
                      {votedPct}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-neutral3 mt-0.5">
                    <span className="truncate">by {claim.claimant}</span>
                    <span className="shrink-0 text-neutral2">
                      {formatSolCompact(claim.yesSol)} SOL
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative h-2 w-full rounded-full bg-[#4A4E57] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${votedPct}%`,
                    backgroundColor: claim.accepted ? "#22C55E" : "#1570EF",
                  }}
                />
                <span
                  className="absolute top-0 bottom-0 left-1/2 w-px bg-white/40 pointer-events-none"
                  aria-hidden="true"
                />
              </div>

              <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono">
                <span className="text-neutral3">
                  {claim.voterCount} {claim.voterCount === 1 ? "voter" : "voters"}
                </span>
                {claim.accepted ? (
                  <span className="text-pools-green font-semibold">Accepted</span>
                ) : isLeading ? (
                  <span className="text-pop-yellow font-semibold">Leading</span>
                ) : (
                  <span className="text-neutral3 group-hover:text-pop-cyan transition-colors">
                    Inspect →
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface BreakdownRow {
  pubkey: string;
  label: string;
  amountSol: number;
}

function VoterBreakdownSection({
  title,
  titleClassName,
  rows,
  issuerPubkey,
  onCopied,
}: {
  title: string;
  titleClassName: string;
  rows: BreakdownRow[];
  issuerPubkey: string;
  onCopied?: (msg: string) => void;
}) {
  return (
    <div>
      <div className={`px-5 py-2.5 bg-surface1/60 flex items-center justify-between ${titleClassName}`}>
        <span>{title}</span>
        <span className="font-bold text-white">{rows.length}</span>
      </div>
      {rows.length === 0 ? (
        <div className="px-5 py-3 text-neutral3">none</div>
      ) : (
        <div className="divide-y divide-surface3-solid/70">
          {rows.map((row) => (
            <div
              key={row.pubkey}
              className="px-5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CopyAddressButton pubkey={row.pubkey} onCopied={onCopied} />
                <AddressIdenticon address={row.pubkey} />
                <span className="text-white truncate" title={row.pubkey}>
                  {row.label}
                </span>
                {row.pubkey === issuerPubkey && (
                  <span className="text-neutral3">(issuer)</span>
                )}
              </div>
              <span className="text-neutral2 shrink-0">
                {formatSolCompact(row.amountSol)} SOL
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VotingActivityPanel({
  bounty,
  claim,
  onCopied,
  defaultOpen = true,
}: {
  bounty: BountyItem;
  claim: ClaimItem;
  onCopied?: (msg: string) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  const votedRows: BreakdownRow[] = claim.voters
    .filter((v) => v.votedYes)
    .map((v) => ({ pubkey: v.voterPubkey, label: v.voter, amountSol: v.weightSol }));

  const votedSet = new Set(claim.voterPubkeys);
  const abstainedRows: BreakdownRow[] = (bounty.contributors || [])
    .filter((c: ContributorItem) => !votedSet.has(c.userPubkey))
    .map((c) => ({ pubkey: c.userPubkey, label: c.user, amountSol: c.contributionSol }));

  return (
    <div className="skeuo-card rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-surface2-hover transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-mono font-semibold text-white">
          <BallotBoxIcon className="w-4 h-4 text-pop-cyan" />
          <span>voting activity</span>
          <span className="text-xs font-normal text-neutral3">
            (#{claim.id})
          </span>
        </div>
        <ChevronDownIcon
          className={`w-4 h-4 text-neutral2 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-surface3-solid divide-y divide-surface3-solid text-xs font-mono">
          <VoterBreakdownSection
            title="voted"
            titleClassName="text-pools-green"
            rows={votedRows}
            issuerPubkey={bounty.issuerPubkey}
            onCopied={onCopied}
          />
          <VoterBreakdownSection
            title="abstained"
            titleClassName="text-neutral2"
            rows={abstainedRows}
            issuerPubkey={bounty.issuerPubkey}
            onCopied={onCopied}
          />
        </div>
      )}
    </div>
  );
}

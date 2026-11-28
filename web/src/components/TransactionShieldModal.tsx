import React, { useCallback, useEffect, useRef, useState } from "react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
  RiskLevel,
  TxSimulationPreview,
  registerTxApprovalHandler,
} from "../utils/txShield";

function shortenProgramId(programId: string): string {
  if (programId.length <= 12) return programId;
  return `${programId.slice(0, 6)}...${programId.slice(-6)}`;
}

function formatSol(lamports: number): string {
  const absSol = Math.abs(lamports) / LAMPORTS_PER_SOL;
  return absSol.toLocaleString(undefined, {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });
}

function getRiskBadgeConfig(riskLevel: RiskLevel): {
  label: string;
  pillClass: string;
  dotClass: string;
} {
  if (riskLevel === "high") {
    return {
      label: "High Risk",
      pillClass: "bg-pop-orange/15 border-pop-orange/50 text-pop-orange",
      dotClass: "bg-pop-orange",
    };
  }
  if (riskLevel === "caution") {
    return {
      label: "Caution",
      pillClass: "bg-pop-yellow/15 border-pop-yellow/50 text-pop-yellow",
      dotClass: "bg-pop-yellow",
    };
  }
  return {
    label: "Verified",
    pillClass: "bg-pop-cyan/15 border-pop-cyan/50 text-pop-cyan",
    dotClass: "bg-pop-cyan",
  };
}

export function TransactionShieldModal() {
  const [preview, setPreview] = useState<TxSimulationPreview | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const resolverRef = useRef<((approved: boolean) => void) | null>(null);

  const settle = useCallback((approved: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setPreview(null);
    setShowLogs(false);
    if (resolve) resolve(approved);
  }, []);

  useEffect(() => {
    return registerTxApprovalHandler((nextPreview) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      return new Promise<boolean>((resolve) => {
        resolverRef.current = resolve;
        setShowLogs(!nextPreview.simulationOk);
        setPreview(nextPreview);
      });
    });
  }, []);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        settle(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preview, settle]);

  if (!preview) return null;

  const riskBadge = getRiskBadgeConfig(preview.riskLevel);
  const solDeltaLabel =
    preview.solDeltaLamports > 0
      ? `-${formatSol(preview.solDeltaLamports)} SOL`
      : preview.solDeltaLamports < 0
      ? `+${formatSol(preview.solDeltaLamports)} SOL`
      : "0.0000 SOL";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80"
      onClick={() => settle(false)}
    >
      <div
        className="skeuo-card rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-shield-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-[#1e1e1e] px-5 py-4 border-b-2 border-surface3-solid flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-pop-yellow/15 border border-pop-yellow/40 flex items-center justify-center text-pop-yellow shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div className="min-w-0">
              <h2
                id="tx-shield-title"
                className="font-display font-bold text-base text-white tracking-tight truncate"
              >
                Security Shield
              </h2>
              <p className="text-[11px] font-mono text-neutral3 truncate">
                Pre-sign simulation &amp; decoder
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full border shrink-0 ${riskBadge.pillClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${riskBadge.dotClass}`} />
            {riskBadge.label}
          </span>
        </div>

        <div className="p-5 space-y-4">
          <div className="skeuo-well rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-neutral3">
                SOL Delta
              </div>
              <div
                className={`text-sm font-mono font-bold mt-0.5 ${
                  preview.solDeltaLamports > 0
                    ? "text-pop-yellow"
                    : preview.solDeltaLamports < 0
                    ? "text-pop-cyan"
                    : "text-white"
                }`}
              >
                {solDeltaLabel}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-neutral3">
                Est. Network Fee
              </div>
              <div className="text-sm font-mono font-semibold text-white mt-0.5">
                ~{formatSol(preview.estimatedFeeLamports)} SOL
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-neutral3">
                Simulation
              </div>
              {preview.simulationOk ? (
                <div className="text-sm font-mono font-semibold text-pop-cyan mt-0.5">
                  Passed
                  {preview.unitsConsumed !== null && (
                    <span className="text-[11px] text-neutral3 font-normal ml-1.5">
                      ({preview.unitsConsumed.toLocaleString()} CU)
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-sm font-mono font-semibold text-pop-orange mt-0.5">
                  Failed
                </div>
              )}
            </div>
          </div>

          {!preview.simulationOk && preview.simulationError && (
            <div className="rounded-xl border border-pop-orange/40 bg-pop-orange/10 px-3.5 py-2.5 text-xs font-mono text-pop-orange break-words">
              {preview.simulationError}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-neutral3">
              Instructions ({preview.instructions.length})
            </div>
            <div className="space-y-2">
              {preview.instructions.map((ix) => (
                <div
                  key={ix.index}
                  className="skeuo-well rounded-xl p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-neutral3">
                        #{ix.index}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          ix.risk === "high" ? "text-pop-orange" : "text-white"
                        }`}
                      >
                        {ix.programName}
                      </span>
                    </div>
                    <p className="text-xs text-neutral2 break-words">
                      {ix.actionSummary}
                    </p>
                  </div>

                  <span
                    className="text-[11px] font-mono text-neutral3 bg-white/[0.03] border border-white/10 px-2 py-0.5 rounded shrink-0"
                    title={ix.programId}
                  >
                    {shortenProgramId(ix.programId)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {preview.logs.length > 0 && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowLogs((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral2 hover:text-white transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`w-3.5 h-3.5 transition-transform ${
                    showLogs ? "rotate-90" : ""
                  }`}
                  aria-hidden="true"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
                {showLogs
                  ? `Hide simulation logs (${preview.logs.length})`
                  : `Show simulation logs (${preview.logs.length})`}
              </button>

              {showLogs && (
                <div className="skeuo-well rounded-xl p-3 max-h-40 overflow-y-auto">
                  <pre className="text-[11px] font-mono text-neutral2 whitespace-pre-wrap break-all leading-relaxed m-0">
                    {preview.logs.join("\n")}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-[#1a1a1a] px-5 py-3.5 border-t-2 border-surface3-solid flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => settle(false)}
            className="skeuo-btn-dark text-white text-xs font-semibold px-5 py-2.5 rounded-full cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => settle(true)}
            className="skeuo-btn-yellow text-xs font-bold px-5 py-2.5 rounded-full cursor-pointer"
          >
            Approve &amp; Sign
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { BountyItem } from "../types/bounty";
import { SearchIcon, SolanaMark, XIcon } from "./Icons";

interface NavbarBountySearchProps {
  bounties: BountyItem[];
  loading: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onSelectBounty: (bountyId: number) => void;
}

const STATUS_DOT_CLASS: Record<BountyItem["status"], string> = {
  Active: "bg-pop-yellow",
  Voting: "bg-pop-orange",
  Completed: "bg-pop-cyan",
  Cancelled: "bg-neutral3",
};

function scoreBountyMatch(bounty: BountyItem, query: string): number {
  const idToken = `#${bounty.id}`;
  const rawId = `${bounty.id}`;
  const nameLower = bounty.name.toLowerCase();

  if (query === idToken || query === rawId) return 4;
  if (nameLower.startsWith(query)) return 3;
  if (nameLower.includes(query)) return 2;
  if (bounty.category.toLowerCase().includes(query)) return 1;
  return 0;
}

export function NavbarBountySearch({
  bounties,
  loading,
  query,
  onQueryChange,
  onSelectBounty,
}: NavbarBountySearchProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const trimmedQuery = query.trim().toLowerCase();
  const showDialog = open && trimmedQuery.length > 0;

  const matchingBounties = useMemo(() => {
    if (!trimmedQuery) return [];

    return bounties
      .filter((b) => {
        return (
          b.name.toLowerCase().includes(trimmedQuery) ||
          b.description.toLowerCase().includes(trimmedQuery) ||
          b.category.toLowerCase().includes(trimmedQuery) ||
          b.type.toLowerCase().includes(trimmedQuery) ||
          b.issuer.toLowerCase().includes(trimmedQuery) ||
          b.issuerPubkey.toLowerCase().includes(trimmedQuery) ||
          b.pda.toLowerCase().includes(trimmedQuery) ||
          `#${b.id}`.includes(trimmedQuery) ||
          `${b.id}` === trimmedQuery
        );
      })
      .sort((a, b) => {
        const scoreDiff = scoreBountyMatch(b, trimmedQuery) - scoreBountyMatch(a, trimmedQuery);
        return scoreDiff !== 0 ? scoreDiff : b.id - a.id;
      });
  }, [bounties, trimmedQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery]);

  useEffect(() => {
    if (!showDialog) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [showDialog]);

  const selectBounty = (bountyId: number) => {
    setOpen(false);
    onQueryChange("");
    onSelectBounty(bountyId);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }

    if (!showDialog || matchingBounties.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % matchingBounties.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + matchingBounties.length) % matchingBounties.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = matchingBounties[activeIndex] ?? matchingBounties[0];
      if (target) {
        selectBounty(target.id);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="skeuo-input rounded-full px-3 py-1.5 flex items-center gap-2 focus-within:border-pop-yellow/60">
        <SearchIcon className="w-3.5 h-3.5 text-neutral3 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showDialog}
          aria-controls={showDialog ? listboxId : undefined}
          aria-autocomplete="list"
          aria-label="Search bounties"
          value={query}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            onQueryChange(next);
            setOpen(next.trim().length > 0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search bounties, categories, or #id..."
          className="w-full bg-transparent text-xs text-white placeholder:text-neutral3 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              onQueryChange("");
              setOpen(false);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="text-neutral3 hover:text-white p-0.5 rounded-full shrink-0"
          >
            <XIcon className="w-3 h-3" />
          </button>
        )}
      </div>

      {showDialog && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Bounty search results"
          className="absolute left-0 right-0 top-full mt-2 z-40 skeuo-card rounded-2xl overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
        >
          <div className="px-3.5 py-2 border-b border-surface3-solid flex items-center justify-between text-[11px] font-mono text-neutral3 bg-[#141417]">
            <span>
              Bounty Results ({loading && bounties.length === 0 ? "..." : matchingBounties.length})
            </span>
            <span>Enter to open</span>
          </div>

          {loading && bounties.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-neutral3">
              Syncing on-chain bounties...
            </div>
          ) : matchingBounties.length === 0 ? (
            <div className="px-4 py-6 text-center space-y-2.5">
              <p className="text-xs text-neutral2">
                No bounties match &ldquo;{query.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  setOpen(false);
                  inputRef.current?.focus();
                }}
                className="skeuo-btn-dark text-white text-[11px] font-medium px-3 py-1 rounded-full"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="max-h-[60vh] sm:max-h-80 overflow-y-auto scrollbar-mini-y divide-y divide-white/[0.06]">
              {matchingBounties.map((bounty, index) => {
                const isHighlighted = index === activeIndex;
                return (
                  <button
                    key={bounty.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectBounty(bounty.id)}
                    className={`w-full px-3.5 py-2.5 text-left transition-colors flex items-start justify-between gap-3 ${
                      isHighlighted ? "bg-white/[0.08]" : "hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono text-neutral3">
                          #{bounty.id}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-neutral2">
                          {bounty.type} · {bounty.category}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT_CLASS[bounty.status]}`}
                          />
                          {bounty.status}
                        </span>
                      </div>

                      <p className="font-display font-semibold text-xs sm:text-sm text-white truncate">
                        {bounty.name}
                      </p>

                      {bounty.description && (
                        <p className="text-[11px] text-neutral3 truncate">
                          {bounty.description}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1 pt-0.5">
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] skeuo-well text-pop-yellow px-2 py-0.5 rounded-full border border-pop-yellow/35">
                        <SolanaMark className="w-3 h-3" />
                        <span>{bounty.amountSol.toFixed(2)} SOL</span>
                      </span>
                      <span className="text-[10px] font-mono text-neutral3">
                        {bounty.claims.length} {bounty.claims.length === 1 ? "claim" : "claims"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

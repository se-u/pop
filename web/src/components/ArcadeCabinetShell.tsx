import React from "react";

interface ArcadeCabinetShellProps {
  topBarLeft?: React.ReactNode;
  topBarCenter?: React.ReactNode;
  topBarRight?: React.ReactNode;
  scrollRef?: React.RefObject<HTMLDivElement>;
  children: React.ReactNode;
}

function CornerScrew({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`arcade-screw w-3 h-3 rounded-full hidden sm:flex items-center justify-center shrink-0 ${className}`}
    >
      <span className="w-2 h-[1.5px] bg-[#0b0b0d] rotate-45 rounded-full opacity-80" />
    </span>
  );
}

export function ArcadeCabinetShell({
  topBarLeft,
  topBarCenter,
  topBarRight,
  scrollRef,
  children,
}: ArcadeCabinetShellProps) {
  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col arcade-cabinet-frame">
      <header className="arcade-marquee relative z-30 shrink-0 px-3 sm:px-5 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <CornerScrew />
          {topBarLeft}
        </div>

        {topBarCenter && (
          <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-md mx-auto">
            {topBarCenter}
          </div>
        )}

        <div className="order-2 sm:order-3 flex items-center gap-2.5 shrink-0">
          {topBarRight}
          <CornerScrew />
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col p-1.5 sm:p-2.5">
        <div className="arcade-crt-recess flex-1 min-h-0 flex flex-col rounded-xl sm:rounded-2xl p-1 relative">
          <div className="arcade-crt-screen flex-1 min-h-0 flex flex-col rounded-[9px] sm:rounded-[13px] overflow-hidden">
            <div
              ref={scrollRef}
              className="flex-1 min-h-0 overflow-y-auto scrollbar-mini-y"
            >
              {children}
            </div>
          </div>
        </div>
      </div>

      <div className="arcade-deck shrink-0 px-3 sm:px-5 py-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CornerScrew />
          <div
            aria-hidden="true"
            className="arcade-speaker-grille w-14 h-3.5 rounded opacity-60 hidden sm:block"
          />
        </div>

        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="arcade-speaker-grille w-14 h-3.5 rounded opacity-60 hidden sm:block"
          />
          <CornerScrew />
        </div>
      </div>
    </div>
  );
}

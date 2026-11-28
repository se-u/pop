import React, { useId } from "react";

/**
 * POP (Paid on Proof) Brand Logo SVG
 */
export function PopLogo({ className = "h-10 w-auto" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const letterGradId = `popLetterGrad_${uid}`;
  const balloonBodyId = `popBalloonBody_${uid}`;

  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="84 88 634 368"
      role="img"
      aria-label="POP Logo"
    >
      <defs>
        <linearGradient id={letterGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#ECECEC" />
          <stop offset="100%" stopColor="#D4D4D4" />
        </linearGradient>

        <linearGradient id={balloonBodyId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F7F6EE" />
          <stop offset="75%" stopColor="#EEECE1" />
          <stop offset="100%" stopColor="#E2DFD0" />
        </linearGradient>
      </defs>

      <g id={`left-p-${uid}`}>
        <path d="M 96 172 Q 112 138 154 132" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 105 212 Q 100 185 108 164" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <circle cx="170" cy="128" r="4" fill="#111111" />
        <circle cx="183" cy="126" r="3" fill="#111111" />
        <path d="M 255 123 Q 285 130 305 162" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 286 118 L 301 138" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 308 119 L 312 134" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />

        <circle cx="122" cy="296" r="3.5" fill="#111111" />
        <circle cx="126" cy="312" r="3.5" fill="#111111" />
        <path d="M 130 326 Q 138 368 148 386 Q 156 398 168 403" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 210 400 Q 232 392 236 368" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 227 394 Q 238 388 242 377" fill="none" stroke="#111111" strokeWidth="4.5" strokeLinecap="round" />

        <path
          d="M 122 182 
             C 118 152, 165 138, 215 138 
             C 272 138, 304 166, 304 214 
             C 304 265, 272 294, 215 304 
             L 222 352 
             C 226 378, 206 394, 182 394 
             C 158 394, 146 378, 142 350 
             Z"
          fill={`url(#${letterGradId})`}
          stroke="#111111"
          strokeWidth="11"
          strokeLinejoin="round"
        />

        <path
          d="M 196 194 
             C 226 190, 240 202, 240 220 
             C 240 238, 226 248, 204 252 Z"
          fill="#EAEAEA"
          stroke="#111111"
          strokeWidth="10"
          strokeLinejoin="round"
        />

        <path d="M 146 250 L 154 298" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
        <circle cx="157" cy="312" r="3.5" fill="#FFFFFF" />
        <circle cx="202" cy="268" r="4" fill="#FFFFFF" />
      </g>

      <g id={`right-p-${uid}`}>
        <path d="M 654 142 Q 684 156 696 184" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 672 138 Q 686 146 694 158" fill="none" stroke="#111111" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="702" cy="202" r="3.5" fill="#111111" />
        <circle cx="705" cy="214" r="3" fill="#111111" />
        <path d="M 704 250 Q 692 296 634 322" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <circle cx="618" cy="326" r="4" fill="#111111" />
        <circle cx="598" cy="326" r="3" fill="#111111" />
        <path d="M 569 354 Q 560 398 518 400 Q 505 400 496 394" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />
        <path d="M 472 348 Q 470 368 478 378" fill="none" stroke="#111111" strokeWidth="5" strokeLinecap="round" />

        <path
          d="M 522 152 
             C 530 136, 578 138, 622 148 
             C 672 160, 694 196, 688 242 
             C 682 288, 642 316, 588 312 
             L 562 308 
             L 554 352 
             C 550 376, 532 386, 510 382 
             C 488 378, 482 360, 486 334 
             Z"
          fill={`url(#${letterGradId})`}
          stroke="#111111"
          strokeWidth="11"
          strokeLinejoin="round"
        />

        <path
          d="M 582 198 
             C 612 200, 624 214, 620 232 
             C 616 250, 600 258, 574 254 Z"
          fill="#EAEAEA"
          stroke="#111111"
          strokeWidth="10"
          strokeLinejoin="round"
        />

        <path d="M 664 214 Q 666 232 661 244" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
        <circle cx="655" cy="254" r="3.5" fill="#FFFFFF" />
        <path d="M 600 274 Q 618 274 628 265" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
      </g>

      <g id={`center-balloon-${uid}`}>
        <path d="M 384 374 L 404 374 L 412 392 C 402 396 386 396 376 392 Z" fill="#E5E4DA" stroke="#111111" strokeWidth="7" strokeLinejoin="round" />
        <rect x="383" y="381" width="5" height="5" fill="#9E9E9E" />
        <rect x="394" y="385" width="6" height="5" fill="#B5B5B5" />
        <rect x="398" y="378" width="4" height="4" fill="#FFFFFF" />

        <path d="M 392 396 C 392 418, 342 414, 342 442" fill="none" stroke="#111111" strokeWidth="13" strokeLinecap="round" />
        <path d="M 392 396 C 392 418, 342 414, 342 442" fill="none" stroke="#F7F6EE" strokeWidth="5" strokeLinecap="round" />

        <path d="M 412 376 C 430 378, 438 394, 436 410" fill="none" stroke="#111111" strokeWidth="7" strokeLinecap="round" />

        <path
          d="M 394 140 
             C 458 140, 502 184, 502 246 
             C 502 314, 452 374, 394 374 
             C 336 374, 286 314, 286 246 
             C 286 184, 330 140, 394 140 Z"
          fill={`url(#${balloonBodyId})`}
          stroke="#111111"
          strokeWidth="9"
        />

        <path
          d="M 436 154 
             C 472 174, 492 208, 492 246 
             C 492 308, 446 362, 394 366 
             C 376 366, 360 362, 348 354 
             C 406 356, 470 316, 470 246 
             C 470 206, 458 174, 436 154 Z"
          fill="#C9C7BA"
        />

        <path d="M 378 158 C 336 164, 306 196, 304 234 C 318 252, 354 246, 376 218 C 394 194, 392 166, 378 158 Z" fill="#FFFFFF" opacity="0.85" />

        <path d="M 366 167 C 338 174, 318 198, 313 227" fill="none" stroke="#111111" strokeWidth="9" strokeLinecap="round" />
      </g>

      <g id={`particles-${uid}`} stroke="#111111" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M 434 114 H 439 V 120 H 445 V 125 H 439 V 131 H 434 V 125 H 428 V 120 H 434 Z" fill="#FFFFFF" />
        <path d="M 496 98 H 504 V 102 H 508 V 110 H 504 V 114 H 496 V 110 H 492 V 102 H 496 Z" fill="none" />
        <circle cx="473" cy="129" r="3.5" fill="none" />
        <g fill="#111111" stroke="none" transform="translate(505, 132)">
          <rect x="6" y="0" width="6" height="6" />
          <rect x="0" y="6" width="6" height="6" />
          <rect x="12" y="6" width="6" height="6" />
          <rect x="6" y="12" width="6" height="6" />
        </g>
        <path d="M 494 152 H 500 V 155 H 503 V 161 H 500 V 164 H 494 V 161 H 491 V 155 H 494 Z" fill="none" />
        <rect x="541" y="141" width="5" height="5" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
        <circle cx="531" cy="166" r="3" fill="none" />
        <path d="M 541 190 H 545 V 196 H 551 V 200 H 545 V 206 H 541 V 200 H 535 V 196 H 541 Z" fill="#FFFFFF" />
        <circle cx="543" cy="226" r="4.5" fill="none" />
        <circle cx="523" cy="245" r="4" fill="none" />
        <path d="M 509 271 H 516 V 274 H 519 V 281 H 516 V 284 H 509 V 281 H 506 V 274 H 509 Z" fill="none" />

        <rect x="268" y="274" width="6" height="6" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
        <g fill="#111111" stroke="none" transform="translate(248, 296)">
          <rect x="0" y="0" width="5" height="5" />
          <rect x="10" y="0" width="5" height="5" />
          <rect x="5" y="5" width="5" height="5" />
          <rect x="0" y="10" width="5" height="5" />
          <rect x="10" y="10" width="5" height="5" />
        </g>
        <circle cx="291" cy="316" r="5" fill="none" />
        <circle cx="269" cy="330" r="3" fill="none" />
        <path d="M 299 338 H 303 V 344 H 309 V 348 H 303 V 354 H 299 V 348 H 293 V 344 H 299 Z" fill="#FFFFFF" />
        <path d="M 328 354 H 336 V 358 H 340 V 366 H 336 V 370 H 328 V 366 H 324 V 358 H 328 Z" fill="none" />
      </g>
    </svg>
  );
}

/**
 * Solana Brand Mark SVG (Official gradient symbol)
 */
export function SolanaMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 397 311"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <linearGradient id="solanaGrad1" x1="363.8" y1="28.4" x2="33.2" y2="28.4" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00FFA3" />
        <stop offset="1" stopColor="#DC1FFF" />
      </linearGradient>
      <linearGradient id="solanaGrad2" x1="363.8" y1="155.5" x2="33.2" y2="155.5" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00FFA3" />
        <stop offset="1" stopColor="#DC1FFF" />
      </linearGradient>
      <linearGradient id="solanaGrad3" x1="363.8" y1="282.6" x2="33.2" y2="282.6" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00FFA3" />
        <stop offset="1" stopColor="#DC1FFF" />
      </linearGradient>
      <path
        d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h313.7c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z"
        fill="url(#solanaGrad3)"
      />
      <path
        d="M64.6 3.8C67 1.4 70.3 0 73.8 0h313.7c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z"
        fill="url(#solanaGrad1)"
      />
      <path
        d="M333.6 120.8c-2.4-2.4-5.7-3.8-9.2-3.8H10.7c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h313.7c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z"
        fill="url(#solanaGrad2)"
      />
    </svg>
  );
}

/**
 * IPFS Logo (Cube mark)
 */
export function IpfsMark({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

/**
 * Structural SVG: External Link arrow
 */
export function ExternalLinkArrow({ className = "w-3 h-3" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

/**
 * Structural SVG: Chevron Down
 */
export function ChevronDown({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/**
 * Arrow Left icon for navigation
 */
export function ArrowLeftIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

/**
 * Chat bubble icon for comments
 */
export function ChatBubbleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

/**
 * Heart icon for comment likes
 */
export function HeartIcon({ className = "w-3.5 h-3.5", filled = false }: { className?: string; filled?: boolean }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

/**
 * Users icon for contributors count
 */
export function UsersIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

/**
 * Clock icon for deadline/duration
 */
export function ClockIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

/**
 * Checkmark in circle for verified claims
 */
export function CheckCircleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

/**
 * Share / Export icon
 */
export function ShareIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

/**
 * Shield check icon for decentralized escrow security
 */
export function ShieldCheckIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

/**
 * X icon for close modals
 */
export function XIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

/**
 * Copy icon for wallet addresses
 */
export function CopyIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

/**
 * Simple check icon
 */
export function CheckIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/**
 * Chevron down icon for collapsible panels
 */
export function ChevronDownIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/**
 * Swap / transactions arrows icon
 */
export function ActivityArrowsIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="17 2 21 6 17 10" />
      <path d="M3 6h18" />
      <polyline points="7 22 3 18 7 14" />
      <path d="M21 18H3" />
    </svg>
  );
}

/**
 * Ballot box icon for voting activity
 */
export function BallotBoxIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 10l3-6h8l3 6" />
      <rect x="3" y="10" width="18" height="10" rx="2" />
      <path d="M9 10h6" />
      <polyline points="9.5 15.5 11.2 17 14.5 13.5" />
    </svg>
  );
}

/**
 * Search icon for navbar bounty search
 */
export function SearchIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

/**
 * Filled lightning/award badge icon for Bounties stat
 */
export function BountyFilledIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 16.81l-5.8 3.05 1.11-6.46-4.7-4.58 6.49-.94L12 2z" />
    </svg>
  );
}

/**
 * Filled check-seal icon for Paid payouts stat
 */
export function PaidSealIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.3 7.61-4.57 6a1 1 0 0 1-.79.39 1 1 0 0 1-.79-.38l-2.44-3.11a1 1 0 0 1 1.58-1.23l1.64 2.1 3.78-4.97a1 1 0 0 1 1.59 1.2z" />
    </svg>
  );
}

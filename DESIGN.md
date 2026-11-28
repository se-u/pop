# DESIGN.md — POIDH Solana Design System (Powered by Pools.xyz Design Language)

POIDH Solana ("Pics Or It Didn't Happen") design system adopting the visual architecture, typography, tokens, and component ergonomics of **Pools.xyz**.

---

## 1. Design Ethos: High-Frequency DeFi & Ephemeral Coordination

Pools.xyz combines the raw utility of high-frequency on-chain trading with an ultra-polished Swiss graphic design foundation:
- **Stealth Deep Surfaces**: Deep matte dark base (`#131313`) layered with elevated panels (`#1F1F1F` and `#242424`)
- **Electric Acid Lime Accent**: Brand green (`#D0ED27`) delivering vibrant energy against dark surfaces
- **Hyper-Pop Magenta / Violet Secondary**: Electric accent (`#FF37C7`) for high-priority CTA states and solo flows
- **Basel & Grotesk Typography**: Geometric precision, tight tracking, and clean mono figures
- **Pill Badges & Rounded Ergonomics**: Generous card radius (`16px`-`20px`) with tight inner pill badges (`9999px`)
- **Anti-Slop Cleanliness**: Zero generic icon libraries. Text-only functional buttons, real vector marks for protocols/chains, and crisp information visualization.

---

## 2. Color Palette (Extracted directly from Pools.xyz)

### Core Surfaces & Neutrals
| Token | Hex / Value | Role |
|---|---|---|
| `--surface-1` | `#131313` | Root base background |
| `--surface-1-hovered` | `#1A1A1A` | Root interactive hover |
| `--surface-2` | `#1F1F1F` | Elevated card & container surface |
| `--surface-2-hovered` | `#242424` | Elevated card hover state |
| `--surface-3` | `rgba(255, 255, 255, 0.12)` | Subtle borders, divider lines, and tags |
| `--surface-3-solid` | `#393939` | Solid input borders and divider lines |
| `--neutral-1` | `#FFFFFF` | Primary high-contrast text |
| `--neutral-2` | `rgba(255, 255, 255, 0.65)` | Secondary helper text & labels |
| `--neutral-3` | `rgba(255, 255, 255, 0.38)` | Placeholder, disabled, and tertiary labels |

### Brand & Semantic Accents
| Token | Hex / Value | Role |
|---|---|---|
| `--pools-brand-green` | `#D0ED27` | Primary electric lime (Amounts, claim approval, primary CTA) |
| `--accent-1` | `#FF37C7` | Vivid magenta (Solo bounties, wallet connection, highlight) |
| `--accent-2-solid` | `#261621` | Dark magenta tint for badge backgrounds |
| `--success` | `#21C95E` | Emerald green for active voting confirmation |
| `--warning` | `#FFBF17` | Amber gold for pending voting countdown & escrow state |
| `--critical` | `#FF593C` | Coral red for vote rejections, cancellation, error states |

---

## 3. Typography Hierarchy

- **Display & Titles**: `Space Grotesk` / `Basel Grotesk` — `font-weight: 600-700`, `letter-spacing: -0.02em`
- **Body & Controls**: `Inter` — `font-weight: 400-500`, neutral readable line-height
- **Numerical & Addresses**: `JetBrains Mono` — `font-weight: 500`, clean tabular alignment for SOL values and address truncations (`7xKX...3bWq`)

---

## 4. Components & Layout Standards

### Cards & Surfaces
- Root background is `--surface-1` (`#131313`).
- Cards use `--surface-2` (`#1F1F1F`) with a 1px border of `--surface-3` (`rgba(255,255,255,0.08)`).
- Card border-radius is `16px` to `20px` (`rounded-2xl`).
- Hover state smoothly elevates border to `--surface-3-hovered` (`rgba(255,255,255,0.16)`) with subtle translateY.

### Pill Badges
- Strict pill silhouette (`rounded-full`, `px-3 py-1 text-xs font-medium`).
- **Open Bounty**: `bg-[#D0ED27]/10 text-[#D0ED27] border border-[#D0ED27]/25`
- **Solo Bounty**: `bg-[#FF37C7]/10 text-[#FF37C7] border border-[#FF37C7]/25`
- **Voting Window**: `bg-[#FFBF17]/10 text-[#FFBF17] border border-[#FFBF17]/25`

### Buttons & Inputs
- **Primary Action (Deposit / Escrow)**: Solid Pools Brand Green (`#D0ED27`), black text (`#131313`), `font-weight: 600`, `rounded-full` or `rounded-xl`.
- **Secondary Action (Submit Proof, Boost)**: Outline or tinted surface (`bg-white/5 hover:bg-white/10 text-white border border-white/10`).
- **Accent Action (Wallet)**: Vivid magenta (`#FF37C7`) button or connected pill.
- **Form Inputs**: Deep inset background (`#131313`), subtle border (`rgba(255,255,255,0.1)`), `rounded-xl`, focused with lime/magenta ring.

---

## 5. Iconography: Zero Universal Libraries
Following the anti-slop rules:
- **No Lucide / Heroicons blankets**: All main buttons are text-only.
- **Real vector marks only**: Solana logo gradient, IPFS cube, wallet provider marks.
- **Micro-structural SVGs**: Inline 1-path SVGs for chevrons and link arrows.
- **Visual data bars**: Native proportional progress indicators for consensus voting weight.

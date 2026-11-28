# POP Solana (Paid on Proof)

Decentralized social bounty and coordination protocol built on Solana (Anchor + TypeScript SDK + React/Vite web app). Issuers lock SOL in program-derived address (PDA) escrow vaults, contributors co-fund open bounties and vote on submitted proof, and payouts release directly from the vault with a 2.5% protocol treasury fee.

## Repository Structure

```text
solana-social-bounty/
├── programs/social-bounty/   # Anchor Rust program (solo & open bounty escrow + voting)
├── sdk/                      # @solana-social-bounty/sdk (TypeScript client & PDA helpers)
├── web/                      # bounty-web (React 18 + Vite + Tailwind v4 frontend)
├── tests/                    # Anchor integration & Devnet verification scripts
├── Anchor.toml               # Anchor workspace config (Devnet / Localnet)
├── package.json              # Root pnpm workspace scripts
└── pnpm-workspace.yaml       # Workspace packages: sdk, web
```

## Prerequisites

- **Node.js** `>= 20` and **pnpm** (`v11+` recommended; `corepack enable`)
- **Solana CLI** and **Anchor CLI** (`0.30.x`, optional — required only for building/deploying the Rust program or running on-chain Anchor tests)
- **Rust / Cargo** (optional — required only for `anchor build`)

## Quick Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy the frontend environment template:

```bash
cp web/.env.example web/.env
```

Edit `web/.env`:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_SOLANA_RPC` | No | `https://api.devnet.solana.com` | Solana JSON-RPC endpoint used by the web app |
| `VITE_POLLAR_PUBLISHABLE_KEY` | No | *(empty)* | Pollar SDK publishable key for Pollar SIWS, Local On-Ramp/Cashout, Send/Receive, and sponsored Devnet gas |

### 3. Build & run locally

```bash
# Build SDK and production web bundle
pnpm build

# Start the web dev server (Vite, default http://localhost:5173)
pnpm dev
```

## Available Scripts

Run from the repository root:

| Command | Description |
| --- | --- |
| `pnpm dev` | Start `bounty-web` Vite dev server |
| `pnpm build` | Build `@solana-social-bounty/sdk` and `bounty-web` |
| `pnpm build:sdk` | Compile TypeScript SDK (`sdk/dist`) |
| `pnpm build:web` | Typecheck and bundle `bounty-web` (`web/dist`) |
| `pnpm typecheck` | Run SDK + web TypeScript checks and builds |
| `pnpm test` | Run SDK unit tests (`vitest run`) |

## On-Chain Program Configuration

- **Program Name:** `social_bounty`
- **Program ID (Devnet / Localnet):** `4WPe9kgns88aReGsY398kFqUTpna2URdijGQgRhnFrgY`
- **Cluster Configuration:** [Anchor.toml](Anchor.toml) defaults to `cluster = "Devnet"` and wallet `~/.config/solana/id.json`.

### Optional Anchor / On-Chain Testing

Make sure your Solana CLI keypair (`~/.config/solana/id.json` or `ANCHOR_WALLET`) is funded with Devnet SOL, and `target/idl/social_bounty.json` exists from `anchor build`:

```bash
# Build the Anchor program
anchor build

# Run on-chain integration script configured in Anchor.toml
anchor test --skip-deploy
```

Or run the Devnet verification script directly:

```bash
ANCHOR_PROVIDER_URL=https://api.devnet.solana.com \
ANCHOR_WALLET=~/.config/solana/id.json \
pnpm --filter @solana-social-bounty/sdk exec tsx ../tests/test-onchain.ts
```

## Proof Storage (Irys / IPFS)

Claim proof uploads in `bounty-web` use Irys Devnet (`https://gateway.irys.xyz`) and resolve `ar://`, `ipfs://`, and `https://` evidence URIs automatically. No extra API key is required for Devnet proof previews.

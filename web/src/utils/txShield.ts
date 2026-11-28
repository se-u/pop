import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemInstruction,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

export type RiskLevel = "safe" | "caution" | "high";

export interface TxInstructionSummary {
  index: number;
  programId: string;
  programName: string;
  risk: "safe" | "high";
  actionSummary: string;
}

export interface TxSimulationPreview {
  instructions: TxInstructionSummary[];
  simulationOk: boolean;
  simulationError: string | null;
  unitsConsumed: number | null;
  logs: string[];
  estimatedFeeLamports: number;
  solDeltaLamports: number;
  riskLevel: RiskLevel;
}

export type TxApprovalHandler = (preview: TxSimulationPreview) => Promise<boolean>;

const BOUNTY_PROGRAM_ID = "4WPe9kgns88aReGsY398kFqUTpna2URdijGQgRhnFrgY";
const SYSTEM_PROGRAM_ID = SystemProgram.programId.toBase58();
const SPL_MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
const COMPUTE_BUDGET_PROGRAM_ID = "ComputeBudget111111111111111111111111111111";
const MEMO_COMMENT_PREFIX = "POP_COMMENT:v1:";

const KNOWN_PROGRAMS: Record<string, { name: string; risk: "safe" | "high" }> = {
  [BOUNTY_PROGRAM_ID]: { name: "POP Social Bounty Program", risk: "safe" },
  [SYSTEM_PROGRAM_ID]: { name: "Solana System Program", risk: "safe" },
  [SPL_MEMO_PROGRAM_ID]: { name: "Solana SPL Memo v2", risk: "safe" },
  [COMPUTE_BUDGET_PROGRAM_ID]: { name: "Compute Budget Program", risk: "safe" },
};

interface BountyInstructionMeta {
  name: string;
  label: string;
}

const BOUNTY_DISCRIMINATORS: Record<string, BountyInstructionMeta> = {
  "05e9a9c6fde28cb5": {
    name: "AcceptSoloClaim",
    label: "Accept Solo Claim & Release Payout",
  },
  "4ef15490e02dcc2c": {
    name: "CancelOpenBounty",
    label: "Cancel Open Bounty & Refund Pool",
  },
  fa834dfefc6debc9: {
    name: "CancelSoloBounty",
    label: "Cancel Solo Bounty & Refund Escrow",
  },
  "56a90dedcfdad9f0": {
    name: "ClaimOpenBounty",
    label: "Submit Proof Claim (Open Bounty)",
  },
  c679d4b662a34b04: {
    name: "ClaimSoloBounty",
    label: "Submit Proof Claim (Solo Bounty)",
  },
  "9433d37168fcc8b3": {
    name: "CreateOpenBounty",
    label: "Create Open Bounty & Deposit Escrow",
  },
  "329dfd5c202332af": {
    name: "CreateSoloBounty",
    label: "Create Solo Bounty & Deposit Escrow",
  },
  "2fe10f705633bee7": {
    name: "InitializeGlobal",
    label: "Initialize Global Protocol Counter",
  },
  "9b1c6a0e9458f837": {
    name: "JoinOpenBounty",
    label: "Co-Fund / Boost Open Bounty",
  },
  "90520048a0842379": {
    name: "TallyVotes",
    label: "Tally Votes & Finalize Bounty",
  },
  "7942fc0ed768ca5e": {
    name: "VoteOnClaim",
    label: "Cast Weighted Vote on Claim",
  },
};

const BOUNTY_LOG_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(BOUNTY_DISCRIMINATORS).map((entry) => [entry.name, entry.label])
);

let approvalHandler: TxApprovalHandler | null = null;

function shortenAddress(pubkey: PublicKey | string): string {
  const base58 = typeof pubkey === "string" ? pubkey : pubkey.toBase58();
  return `${base58.slice(0, 4)}...${base58.slice(-4)}`;
}

function formatSolValue(lamports: number): string {
  const sol = lamports / LAMPORTS_PER_SOL;
  return sol.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function readU32LE(data: Uint8Array, offset: number): number | null {
  if (offset + 4 > data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return view.getUint32(offset, true);
}

function readU64LE(data: Uint8Array, offset: number): number | null {
  if (offset + 8 > data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const val = view.getBigUint64(offset, true);
  if (val > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(val);
}

function skipBorshString(data: Uint8Array, offset: number): number | null {
  const len = readU32LE(data, offset);
  if (len === null || offset + 4 + len > data.length) return null;
  return offset + 4 + len;
}

function extractBountyDepositLamports(
  ixName: string,
  data: Uint8Array
): number | null {
  try {
    if (ixName === "CreateSoloBounty" || ixName === "CreateOpenBounty") {
      const afterName = skipBorshString(data, 8);
      if (afterName === null) return null;
      const afterDesc = skipBorshString(data, afterName);
      if (afterDesc === null) return null;
      return readU64LE(data, afterDesc);
    }
    if (ixName === "JoinOpenBounty") {
      return readU64LE(data, 16);
    }
  } catch {
    return null;
  }
  return null;
}

function decodeBountyInstruction(
  ix: TransactionInstruction,
  logs: string[]
): { summary: string; depositLamports: number } {
  const data = Uint8Array.from(ix.data);
  if (data.length >= 8) {
    const discHex = toHex(data.subarray(0, 8));
    const meta = BOUNTY_DISCRIMINATORS[discHex];
    if (meta) {
      const depositLamports = extractBountyDepositLamports(meta.name, data) ?? 0;
      if (depositLamports > 0) {
        return {
          summary: `${meta.label} (${formatSolValue(depositLamports)} SOL)`,
          depositLamports,
        };
      }
      if (meta.name === "VoteOnClaim" && data.length >= 25) {
        const voteYes = data[24] === 1;
        return {
          summary: `${meta.label} (${voteYes ? "Approve" : "Reject"})`,
          depositLamports: 0,
        };
      }
      const bountyId = readU64LE(data, 8);
      if (bountyId !== null && meta.name !== "InitializeGlobal") {
        return {
          summary: `${meta.label} (Bounty #${bountyId})`,
          depositLamports: 0,
        };
      }
      return { summary: meta.label, depositLamports: 0 };
    }
  }

  for (const line of logs) {
    const match = line.match(/Instruction:\s*([A-Za-z0-9_]+)/);
    if (match && BOUNTY_LOG_LABELS[match[1]]) {
      return { summary: BOUNTY_LOG_LABELS[match[1]], depositLamports: 0 };
    }
  }

  return { summary: "POP Social Bounty Instruction", depositLamports: 0 };
}

function decodeSystemInstruction(
  ix: TransactionInstruction,
  feePayer: PublicKey
): { summary: string; deltaLamports: number } {
  try {
    const decoded = SystemInstruction.decodeTransfer(ix);
    const lamports = Number(decoded.lamports);
    if (lamports === 0) {
      return {
        summary: `0 SOL PDA Reference (to ${shortenAddress(decoded.toPubkey)})`,
        deltaLamports: 0,
      };
    }

    let delta = 0;
    if (decoded.fromPubkey.equals(feePayer) && !decoded.toPubkey.equals(feePayer)) {
      delta = lamports;
    } else if (
      decoded.toPubkey.equals(feePayer) &&
      !decoded.fromPubkey.equals(feePayer)
    ) {
      delta = -lamports;
    }

    return {
      summary: `Transfer ${formatSolValue(lamports)} SOL to ${shortenAddress(decoded.toPubkey)}`,
      deltaLamports: delta,
    };
  } catch {
    try {
      const ixType = SystemInstruction.decodeInstructionType(ix);
      return { summary: `System: ${ixType}`, deltaLamports: 0 };
    } catch {
      return { summary: "System Program Instruction", deltaLamports: 0 };
    }
  }
}

function decodeMemoInstruction(ix: TransactionInstruction): string {
  try {
    const raw = new TextDecoder().decode(ix.data).trim();
    if (raw.startsWith(MEMO_COMMENT_PREFIX)) {
      const parsed = JSON.parse(raw.slice(MEMO_COMMENT_PREFIX.length)) as {
        b?: unknown;
        t?: unknown;
      };
      if (typeof parsed.t === "string") {
        const snippet =
          parsed.t.length > 60 ? `${parsed.t.slice(0, 57)}...` : parsed.t;
        const target = typeof parsed.b === "number" ? ` on Bounty #${parsed.b}` : "";
        return `Post comment${target}: "${snippet}"`;
      }
    }
    const snippet = raw.length > 64 ? `${raw.slice(0, 61)}...` : raw;
    return snippet ? `Memo: "${snippet}"` : "Empty SPL Memo";
  } catch {
    return "SPL Memo Data";
  }
}

function formatSimulationError(err: unknown, logs: string[]): string {
  const customMatch = logs
    .map((line) => line.match(/Error Message:\s*(.+)$/))
    .find((m) => m !== null);
  if (customMatch?.[1]) {
    return customMatch[1].trim();
  }
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return "Simulation failed";
  }
}

export async function analyzeAndSimulateTransaction(
  connection: Connection,
  tx: Transaction,
  feePayer: PublicKey
): Promise<TxSimulationPreview> {
  if (!tx.feePayer) {
    tx.feePayer = feePayer;
  }

  let simulationOk = true;
  let simulationError: string | null = null;
  let unitsConsumed: number | null = null;
  let logs: string[] = [];

  try {
    const simResponse = await connection.simulateTransaction(tx);
    logs = simResponse.value.logs ?? [];
    unitsConsumed = simResponse.value.unitsConsumed ?? null;
    if (simResponse.value.err) {
      simulationOk = false;
      simulationError = formatSimulationError(simResponse.value.err, logs);
    }
  } catch (err) {
    simulationOk = false;
    simulationError =
      err instanceof Error ? err.message : "Transaction simulation failed.";
  }

  let estimatedFeeLamports = 5000;
  try {
    const feeResult = await connection.getFeeForMessage(
      tx.compileMessage(),
      "confirmed"
    );
    if (typeof feeResult.value === "number") {
      estimatedFeeLamports = feeResult.value;
    }
  } catch {
    estimatedFeeLamports = 5000;
  }

  let solDeltaLamports = 0;
  const instructions: TxInstructionSummary[] = tx.instructions.map((ix, idx) => {
    const programId = ix.programId.toBase58();
    const known = KNOWN_PROGRAMS[programId];
    const programName = known ? known.name : "Unknown Program";
    const risk = known ? known.risk : "high";

    let actionSummary = "Custom Program Instruction";
    if (programId === SYSTEM_PROGRAM_ID) {
      const sys = decodeSystemInstruction(ix, feePayer);
      actionSummary = sys.summary;
      solDeltaLamports += sys.deltaLamports;
    } else if (programId === SPL_MEMO_PROGRAM_ID) {
      actionSummary = decodeMemoInstruction(ix);
    } else if (programId === BOUNTY_PROGRAM_ID) {
      const bountyIx = decodeBountyInstruction(ix, logs);
      actionSummary = bountyIx.summary;
      solDeltaLamports += bountyIx.depositLamports;
    } else if (programId === COMPUTE_BUDGET_PROGRAM_ID) {
      actionSummary = "Set Compute Budget / Priority Fee";
    }

    return {
      index: idx + 1,
      programId,
      programName,
      risk,
      actionSummary,
    };
  });

  const hasUnknownProgram = instructions.some((item) => item.risk === "high");
  let riskLevel: RiskLevel = "safe";
  if (hasUnknownProgram || !simulationOk) {
    riskLevel = "high";
  } else if (solDeltaLamports >= LAMPORTS_PER_SOL) {
    riskLevel = "caution";
  }

  return {
    instructions,
    simulationOk,
    simulationError,
    unitsConsumed,
    logs,
    estimatedFeeLamports,
    solDeltaLamports,
    riskLevel,
  };
}

/**
 * Registers the UI approval callback for pre-sign inspection and returns an unregister cleanup.
 */
export function registerTxApprovalHandler(
  handler: TxApprovalHandler | null
): () => void {
  approvalHandler = handler;
  return () => {
    if (approvalHandler === handler) {
      approvalHandler = null;
    }
  };
}

export async function inspectAndApproveTransaction(
  connection: Connection,
  tx: Transaction,
  feePayer: PublicKey
): Promise<void> {
  if (!approvalHandler) return;
  const preview = await analyzeAndSimulateTransaction(connection, tx, feePayer);
  const approved = await approvalHandler(preview);
  if (!approved) {
    throw new Error("Transaction cancelled in Security Shield.");
  }
}

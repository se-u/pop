import { AnchorProvider, BN, Idl, Program } from "@coral-xyz/anchor";
import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import {
  PROGRAM_ID,
  SocialBountyClient,
  getBountyPDA,
  getGlobalCounterPDA,
  getParticipantPDA,
  getTreasuryPDA,
  getVoterTicketPDA,
} from "@solana-social-bounty/sdk";
import idl from "../idl/social_bounty.json";
import {
  ActivityItem,
  BountyCategory,
  BountyItem,
  ClaimItem,
  CommentItem,
  ContributorItem,
  PayoutItem,
  VoterTicketItem,
} from "../types/bounty";
import { fetchClaimMetadata, resolveStorageUrl } from "./irys";
import { inspectAndApproveTransaction } from "./txShield";

const SPL_MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);
const MEMO_COMMENT_PREFIX = "POP_COMMENT:v1:";

const VALID_CATEGORIES: BountyCategory[] = [
  "Design",
  "AI Comic",
  "Meme",
  "IRL Challenge",
  "Dev",
];

function shortenAddress(pubkey: PublicKey | string): string {
  const base58 = typeof pubkey === "string" ? pubkey : pubkey.toBase58();
  return `${base58.slice(0, 4)}...${base58.slice(-4)}`;
}

function formatTimeAgo(unixSeconds: number): string {
  if (!unixSeconds) return "On-chain";
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSeconds);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function formatDeadline(deadlineUnix: number): string {
  const diff = deadlineUnix - Math.floor(Date.now() / 1000);
  if (diff <= 0) return "Voting ended";
  if (diff < 3600) return `${Math.ceil(diff / 60)}m left`;
  return `${Math.ceil(diff / 3600)}h left`;
}

export function formatDateDDMMYYYY(unixSeconds: number): string {
  if (!unixSeconds) return "On-chain";
  const d = new Date(unixSeconds * 1000);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function parseCategoryFromDescription(rawDesc: string): {
  category: BountyCategory;
  description: string;
} {
  const match = rawDesc.match(/^\[(Design|AI Comic|Meme|IRL Challenge|Dev)\]\s*/);
  if (match && VALID_CATEGORIES.includes(match[1] as BountyCategory)) {
    return {
      category: match[1] as BountyCategory,
      description: rawDesc.slice(match[0].length),
    };
  }
  return { category: "Dev", description: rawDesc };
}

function encodeDescriptionWithCategory(
  category: BountyCategory,
  description: string
): string {
  const prefix = `[${category}] `;
  const combined = `${prefix}${description.trim()}`.trim();
  // BountyState::MAX_DESC_LEN is 256 bytes on-chain
  const encoder = new TextEncoder();
  if (encoder.encode(combined).length <= 256) return combined;
  let out = "";
  for (const ch of combined) {
    if (encoder.encode(out + ch).length > 256) break;
    out += ch;
  }
  return out;
}

function clampUtf8(input: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  if (encoder.encode(input).length <= maxBytes) return input;
  let out = "";
  for (const ch of input) {
    if (encoder.encode(out + ch).length > maxBytes) break;
    out += ch;
  }
  return out;
}

function makeAnchorWallet(wallet: WalletContextState) {
  if (!wallet.publicKey || !wallet.signTransaction) {
    throw new Error("Connect a wallet that supports transaction signing.");
  }
  const publicKey = wallet.publicKey;
  const signTransaction = wallet.signTransaction.bind(wallet);
  const signAllTransactions = wallet.signAllTransactions
    ? wallet.signAllTransactions.bind(wallet)
    : async <T extends Transaction>(txs: T[]) => {
        const signed: T[] = [];
        for (const tx of txs) {
          signed.push((await signTransaction(tx as any)) as T);
        }
        return signed;
      };

  return {
    publicKey,
    signTransaction: signTransaction as any,
    signAllTransactions: signAllTransactions as any,
  };
}

async function sendAndConfirmWithPolling(
  connection: Connection,
  anchorWallet: ReturnType<typeof makeAnchorWallet>,
  tx: Transaction,
  signers?: any[]
): Promise<string> {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.feePayer = tx.feePayer ?? anchorWallet.publicKey;
  tx.recentBlockhash = blockhash;

  if (signers?.length) {
    for (const signer of signers) {
      tx.partialSign(signer);
    }
  }

  await inspectAndApproveTransaction(connection, tx, anchorWallet.publicKey);
  const signedTx = await anchorWallet.signTransaction(tx);
  const rawTx = signedTx.serialize();

  const signature = await connection.sendRawTransaction(rawTx, {
    skipPreflight: false,
    preflightCommitment: "confirmed",
  });

  const startedAt = Date.now();
  let lastResendAt = startedAt;

  while (Date.now() - startedAt < 65_000) {
    const { value } = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = value[0];

    if (status) {
      if (status.err) {
        const failedTx = await connection
          .getTransaction(signature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          })
          .catch(() => null);
        const logs = failedTx?.meta?.logMessages?.join(" | ");
        throw new Error(
          logs ? `Transaction failed: ${logs}` : `Transaction error: ${JSON.stringify(status.err)}`
        );
      }

      if (
        status.confirmationStatus === "confirmed" ||
        status.confirmationStatus === "finalized"
      ) {
        return signature;
      }
    }

    const currentHeight = await connection.getBlockHeight("confirmed").catch(() => 0);
    if (currentHeight > lastValidBlockHeight) {
      break;
    }

    if (Date.now() - lastResendAt >= 4_000) {
      connection.sendRawTransaction(rawTx, { skipPreflight: true }).catch(() => {});
      lastResendAt = Date.now();
    }

    await new Promise((resolve) => setTimeout(resolve, 1_500));
  }

  throw new Error(
    `Transaction ${signature} was not confirmed in time. Check Solana Explorer (Devnet).`
  );
}

export function getProgramWithWallet(
  connection: Connection,
  wallet: WalletContextState
) {
  const anchorWallet = makeAnchorWallet(wallet);
  const provider = new AnchorProvider(connection, anchorWallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });

  // Replace Anchor's 30s WebSocket confirm with HTTP polling + blockhash resend for Devnet reliability
  provider.sendAndConfirm = (async (tx: any, signers?: any[]) => {
    return sendAndConfirmWithPolling(connection, anchorWallet, tx, signers);
  }) as any;

  const program = new Program(idl as Idl, provider);
  const client = new SocialBountyClient(program, PROGRAM_ID);
  return { program, client, provider };
}

function getReadOnlyProgram(connection: Connection) {
  const dummyWallet = {
    publicKey: PublicKey.default,
    signTransaction: async <T,>(tx: T) => tx,
    signAllTransactions: async <T,>(txs: T[]) => txs,
  };
  const provider = new AnchorProvider(connection, dummyWallet as any, {
    commitment: "confirmed",
  });
  return new Program(idl as Idl, provider);
}

async function ensureGlobalInitialized(
  program: Program<Idl>,
  client: SocialBountyClient
) {
  const [globalPDA] = getGlobalCounterPDA(PROGRAM_ID);
  const info = await program.provider.connection.getAccountInfo(globalPDA, "confirmed");
  if (!info) {
    await client.initializeGlobal();
  }
}

async function ensureTreasuryRentExempt(
  connection: Connection,
  wallet: WalletContextState
) {
  if (!wallet.publicKey) return;
  const [treasuryPDA] = getTreasuryPDA(PROGRAM_ID);
  const bal = await connection.getBalance(treasuryPDA, "confirmed");
  const minRent = await connection.getMinimumBalanceForRentExemption(0);
  if (bal < minRent) {
    const anchorWallet = makeAnchorWallet(wallet);
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: treasuryPDA,
        lamports: minRent - bal + 10_000,
      })
    );
    await sendAndConfirmWithPolling(connection, anchorWallet, tx);
  }
}

export interface OnChainProtocolState {
  bounties: BountyItem[];
  payouts: PayoutItem[];
  globalInitialized: boolean;
}

export async function fetchOnChainProtocolState(
  connection: Connection
): Promise<OnChainProtocolState> {
  const program = getReadOnlyProgram(connection);
  const [globalPDA] = getGlobalCounterPDA(PROGRAM_ID);
  const globalInfo = await connection.getAccountInfo(globalPDA, "confirmed");

  if (!globalInfo) {
    return { bounties: [], payouts: [], globalInitialized: false };
  }

  const [bountyAccounts, claimAccounts, voteAccounts, ticketAccounts, participantAccounts] =
    await Promise.all([
      (program.account as any).bountyState.all(),
      (program.account as any).claimState.all(),
      (program.account as any).voteRecord.all(),
      (program.account as any).voterTicket.all(),
      (program.account as any).participant.all(),
    ]);

  const participantsByBounty = new Map<number, ContributorItem[]>();
  for (const p of participantAccounts) {
    const acc = p.account;
    const bId = Number(acc.bountyId.toString());
    const userPubkey = acc.user.toBase58();
    const list = participantsByBounty.get(bId) || [];
    list.push({
      user: shortenAddress(acc.user),
      userPubkey,
      contributionSol: Number(acc.contribution.toString()) / LAMPORTS_PER_SOL,
      index: Number(acc.index),
      refunded: Boolean(acc.refunded),
    });
    participantsByBounty.set(bId, list);
  }
  for (const list of participantsByBounty.values()) {
    list.sort((a, z) => a.index - z.index);
  }

  const voteByKey = new Map<string, any>();
  for (const v of voteAccounts) {
    const key = `${v.account.bountyId.toString()}:${v.account.claimId.toString()}`;
    voteByKey.set(key, v.account);
  }

  const voterPubkeysByKey = new Map<string, string[]>();
  const votersByKey = new Map<string, VoterTicketItem[]>();
  for (const t of ticketAccounts) {
    const acc = t.account;
    const key = `${acc.bountyId.toString()}:${acc.claimId.toString()}`;
    const voterPubkey = acc.voter.toBase58();
    const pubkeyList = voterPubkeysByKey.get(key) || [];
    pubkeyList.push(voterPubkey);
    voterPubkeysByKey.set(key, pubkeyList);

    const itemList = votersByKey.get(key) || [];
    itemList.push({
      voter: shortenAddress(acc.voter),
      voterPubkey,
      weightSol: Number(acc.weight.toString()) / LAMPORTS_PER_SOL,
      votedYes: Boolean(acc.votedYes),
    });
    votersByKey.set(key, itemList);
  }

  const bountyNameById = new Map<number, string>();
  const bountyTypeById = new Map<number, "Solo" | "Open">();

  for (const b of bountyAccounts) {
    const id = Number(b.account.id.toString());
    bountyNameById.set(id, b.account.name);
    bountyTypeById.set(id, b.account.bountyType?.solo ? "Solo" : "Open");
  }

  const claimsByBounty = new Map<number, ClaimItem[]>();
  const claimById = new Map<number, ClaimItem>();

  const claimMetadataList = await Promise.all(
    claimAccounts.map((c: any) => fetchClaimMetadata(c.account.uri))
  );

  for (let i = 0; i < claimAccounts.length; i++) {
    const c = claimAccounts[i];
    const meta = claimMetadataList[i];
    const acc = c.account;
    const claimId = Number(acc.id.toString());
    const bountyId = Number(acc.bountyId.toString());
    const key = `${bountyId}:${claimId}`;
    const voteRec = voteByKey.get(key);
    const voterPubkeys = voterPubkeysByKey.get(key) || [];
    const voters = (votersByKey.get(key) || []).sort((a, z) => z.weightSol - a.weightSol);
    const yesLamports = voteRec ? Number(voteRec.yesWeight.toString()) : 0;
    const noLamports = voteRec ? Number(voteRec.noWeight.toString()) : 0;
    const totalLamports = yesLamports + noLamports;
    const yesSol = yesLamports / LAMPORTS_PER_SOL;
    const noSol = noLamports / LAMPORTS_PER_SOL;

    const coverUrl = meta
      ? meta.image
        ? resolveStorageUrl(meta.image)
        : ""
      : resolveStorageUrl(acc.uri);

    const item: ClaimItem = {
      id: claimId,
      bountyId,
      bountyName: bountyNameById.get(bountyId) || `Bounty #${bountyId}`,
      name: acc.name,
      description: meta?.description,
      uri: acc.uri,
      coverUrl,
      claimant: shortenAddress(acc.claimant),
      claimantPubkey: acc.claimant.toBase58(),
      accepted: Boolean(acc.accepted),
      createdAt: Number(acc.createdAt.toString()),
      timeAgo: formatTimeAgo(Number(acc.createdAt.toString())),
      votes: totalLamports > 0 ? Math.round((yesLamports / totalLamports) * 100) : acc.accepted ? 100 : 0,
      totalVotes: totalLamports > 0 ? 100 : acc.accepted ? 100 : 0,
      yesSol,
      noSol,
      voterCount: voterPubkeys.length,
      voterPubkeys,
      voters,
      votingDeadline:
        voteRec && Number(voteRec.deadline.toString()) > 0
          ? Number(voteRec.deadline.toString())
          : undefined,
      tallied: voteRec ? Boolean(voteRec.tallied) : undefined,
    };

    claimById.set(claimId, item);
    const list = claimsByBounty.get(bountyId) || [];
    list.push(item);
    claimsByBounty.set(bountyId, list);
  }

  const bounties: BountyItem[] = [];
  const acceptedBounties: Array<{ bounty: BountyItem; claim: ClaimItem; pda: PublicKey }> = [];

  for (const b of bountyAccounts) {
    const acc = b.account;
    const id = Number(acc.id.toString());
    const type: "Solo" | "Open" = acc.bountyType?.solo ? "Solo" : "Open";
    const claims = (claimsByBounty.get(id) || []).sort((a, z) => z.id - a.id);
    const { category, description } = parseCategoryFromDescription(acc.description);

    let status: BountyItem["status"] = "Active";
    if (acc.status?.accepted) {
      status = "Completed";
    } else if (acc.status?.cancelled) {
      status = "Cancelled";
    } else if (acc.status?.voting) {
      status = "Voting";
    }

    const latestDeadline = claims.find((c) => c.votingDeadline && c.votingDeadline > 0)?.votingDeadline;
    const amountSol = Number(acc.amount.toString()) / LAMPORTS_PER_SOL;
    const issuerPubkey = acc.issuer.toBase58();
    const rawParticipants = participantsByBounty.get(id) || [];
    const contributors: ContributorItem[] =
      type === "Open"
        ? rawParticipants.length > 0
          ? rawParticipants
          : [
              {
                user: shortenAddress(acc.issuer),
                userPubkey: issuerPubkey,
                contributionSol: amountSol,
                index: 0,
                refunded: status === "Cancelled",
              },
            ]
        : [
            {
              user: shortenAddress(acc.issuer),
              userPubkey: issuerPubkey,
              contributionSol: amountSol,
              index: 0,
              refunded: status === "Cancelled",
            },
          ];
    const totalPoolSol =
      type === "Open" && rawParticipants.length > 0
        ? rawParticipants.reduce((sum, c) => sum + c.contributionSol, 0)
        : amountSol;

    const item: BountyItem = {
      id,
      name: acc.name,
      category,
      description,
      amountSol,
      totalPoolSol,
      type,
      status,
      contributorsCount: type === "Open" ? Number(acc.participantCount) : undefined,
      contributors,
      contributorPubkeys: contributors.map((c) => c.userPubkey),
      deadline: latestDeadline ? formatDeadline(latestDeadline) : undefined,
      claims,
      pda: b.publicKey.toBase58(),
      issuer: shortenAddress(acc.issuer),
      issuerPubkey,
      acceptedClaimId: Number(acc.acceptedClaimId.toString()),
      createdAt: Number(acc.createdAt.toString()),
    };

    bounties.push(item);

    if (status === "Completed") {
      const winningClaim =
        claimById.get(item.acceptedClaimId) || claims.find((c) => c.accepted);
      if (winningClaim) {
        acceptedBounties.push({ bounty: item, claim: winningClaim, pda: b.publicKey });
      }
    }
  }

  bounties.sort((a, z) => z.id - a.id);

  const payouts: PayoutItem[] = await Promise.all(
    acceptedBounties.map(async ({ bounty, claim, pda }) => {
      let txSignature = "";
      let paidSol = 0;

      try {
        const sigs = await connection.getSignaturesForAddress(pda, { limit: 6 });
        for (const sigInfo of sigs) {
          const tx = await connection.getTransaction(sigInfo.signature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          });
          if (!tx?.meta) continue;
          const keys = tx.transaction.message.getAccountKeys();
          const pdaIdx = keys.staticAccountKeys.findIndex((k) => k.equals(pda));
          if (pdaIdx >= 0) {
            const delta = tx.meta.preBalances[pdaIdx] - tx.meta.postBalances[pdaIdx];
            if (delta > 0) {
              txSignature = sigInfo.signature;
              paidSol = (delta * 0.975) / LAMPORTS_PER_SOL;
              break;
            }
          }
        }
      } catch {
        // Fallback if RPC rate-limits transaction lookup
      }

      return {
        id: claim.id,
        bountyId: bounty.id,
        bountyName: bounty.name,
        claimName: claim.name,
        coverUrl: claim.coverUrl,
        recipient: claim.claimant,
        recipientPubkey: claim.claimantPubkey,
        amountSol: paidSol,
        type: bounty.type,
        timeAgo: claim.timeAgo,
        txSignature,
      };
    })
  );

  payouts.sort((a, z) => z.id - a.id);

  return { bounties, payouts, globalInitialized: true };
}

export async function createBountyOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: {
    title: string;
    category: BountyCategory;
    description: string;
    amountSol: number;
    type: "Solo" | "Open";
  }
) {
  const { program, client } = getProgramWithWallet(connection, wallet);
  await ensureGlobalInitialized(program, client);

  const name = clampUtf8(params.title.trim(), 64);
  const desc = encodeDescriptionWithCategory(params.category, params.description);
  const lamports = new BN(Math.round(params.amountSol * LAMPORTS_PER_SOL));

  if (params.type === "Solo") {
    return client.createSoloBounty(name, desc, lamports);
  }
  return client.createOpenBounty(name, desc, lamports);
}

export async function boostOpenBountyOnChain(
  connection: Connection,
  wallet: WalletContextState,
  bountyId: number,
  amountSol: number
) {
  if (!wallet.publicKey) throw new Error("Wallet not connected.");
  if (!Number.isFinite(amountSol) || amountSol < 0.001) {
    throw new Error("Minimum boost contribution is 0.001 SOL.");
  }
  const { client } = getProgramWithWallet(connection, wallet);

  const lamports = new BN(Math.round(amountSol * LAMPORTS_PER_SOL));
  return client.joinOpenBounty(bountyId, lamports);
}

export async function submitClaimOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: {
    bountyId: number;
    bountyType: "Solo" | "Open";
    title: string;
    uri: string;
  }
) {
  const { client } = getProgramWithWallet(connection, wallet);
  const name = clampUtf8(params.title.trim(), 64);
  const uri = clampUtf8(params.uri.trim(), 200);

  if (params.bountyType === "Solo") {
    return client.claimSoloBounty(params.bountyId, name, uri);
  }
  return client.claimOpenBounty(params.bountyId, name, uri);
}

export async function voteOnClaimOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: { bountyId: number; claimId: number; yes: boolean }
) {
  if (!wallet.publicKey) throw new Error("Wallet not connected.");
  const { program, client } = getProgramWithWallet(connection, wallet);

  const [bountyPDA] = getBountyPDA(params.bountyId, PROGRAM_ID);
  const bountyAcc = await (program.account as any).bountyState.fetchNullable(bountyPDA);
  if (bountyAcc?.status?.active && !bountyAcc.issuer.equals(wallet.publicKey)) {
    throw new Error(
      "Voting has not started yet. Waiting for the bounty creator to cast the first vote."
    );
  }

  const [participantPDA] = getParticipantPDA(
    params.bountyId,
    wallet.publicKey,
    PROGRAM_ID
  );
  const participantAcc = await connection.getAccountInfo(participantPDA, "confirmed");
  if (!participantAcc) {
    throw new Error("Only funders of this Open Bounty can vote. Boost/Join first.");
  }

  const [ticketPDA] = getVoterTicketPDA(
    params.bountyId,
    params.claimId,
    wallet.publicKey,
    PROGRAM_ID
  );
  const ticketAcc = await connection.getAccountInfo(ticketPDA, "confirmed");
  if (ticketAcc) {
    throw new Error("You have already voted on this claim.");
  }

  return client.vote(params.bountyId, params.claimId, params.yes);
}

export async function acceptSoloClaimOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: { bountyId: number; claimId: number; claimantPubkey: string }
) {
  const { client } = getProgramWithWallet(connection, wallet);
  await ensureTreasuryRentExempt(connection, wallet);
  return client.acceptSoloClaim(
    params.bountyId,
    params.claimId,
    new PublicKey(params.claimantPubkey)
  );
}

export async function tallyVotesOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: { bountyId: number; claimId: number; claimantPubkey: string }
) {
  const { client } = getProgramWithWallet(connection, wallet);
  await ensureTreasuryRentExempt(connection, wallet);
  return client.tallyVotes(
    params.bountyId,
    params.claimId,
    new PublicKey(params.claimantPubkey)
  );
}

export async function cancelBountyOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: { bountyId: number; bountyType: "Solo" | "Open" }
) {
  if (!wallet.publicKey) throw new Error("Wallet not connected.");
  const { program, client } = getProgramWithWallet(connection, wallet);
  if (params.bountyType === "Solo") {
    return client.cancelSoloBounty(params.bountyId);
  }
  const [bountyPDA] = getBountyPDA(params.bountyId, PROGRAM_ID);
  return (program.methods as any)
    .cancelOpenBounty(new BN(params.bountyId))
    .accounts({
      bounty: bountyPDA,
      issuer: wallet.publicKey,
    })
    .rpc();
}

function parseActionFromLogs(logs: string[] | null | undefined): ActivityItem["action"] | null {
  if (!logs || logs.length === 0) return null;
  for (const line of logs) {
    if (line.includes("Instruction: CreateSoloBounty") || line.includes("Instruction: CreateOpenBounty")) {
      return "bounty created";
    }
    if (line.includes("Instruction: JoinOpenBounty")) {
      return "bounty boosted";
    }
    if (line.includes("Instruction: ClaimSoloBounty") || line.includes("Instruction: ClaimOpenBounty")) {
      return "claim created";
    }
    if (line.includes("Instruction: AcceptSoloClaim") || line.includes("Instruction: TallyVotes")) {
      return "claim accepted";
    }
    if (line.includes("Instruction: VoteOnClaim")) {
      return "vote cast";
    }
    if (line.includes("Instruction: CancelSoloBounty") || line.includes("Instruction: CancelOpenBounty")) {
      return "bounty cancelled";
    }
  }
  return null;
}

export function deriveFallbackActivities(bounty: BountyItem): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const claim of bounty.claims) {
    if (claim.accepted) {
      items.push({
        id: `accepted-${claim.id}`,
        actor: bounty.issuer,
        actorPubkey: bounty.issuerPubkey,
        action: "claim accepted",
        timestamp: claim.createdAt + 1,
        dateLabel: formatDateDDMMYYYY(claim.createdAt),
      });
    }
    items.push({
      id: `claim-${claim.id}`,
      actor: claim.claimant,
      actorPubkey: claim.claimantPubkey,
      action: "claim created",
      timestamp: claim.createdAt,
      dateLabel: formatDateDDMMYYYY(claim.createdAt),
    });
  }
  for (const contributor of bounty.contributors) {
    if (contributor.index > 0) {
      items.push({
        id: `boost-${contributor.userPubkey}-${contributor.index}`,
        actor: contributor.user,
        actorPubkey: contributor.userPubkey,
        action: "bounty boosted",
        timestamp: bounty.createdAt + contributor.index,
        dateLabel: formatDateDDMMYYYY(bounty.createdAt),
      });
    }
  }
  items.push({
    id: `created-${bounty.id}`,
    actor: bounty.issuer,
    actorPubkey: bounty.issuerPubkey,
    action: "bounty created",
    timestamp: bounty.createdAt,
    dateLabel: formatDateDDMMYYYY(bounty.createdAt),
  });
  return items.sort((a, z) => z.timestamp - a.timestamp);
}

function parseCommentFromTransaction(
  tx: NonNullable<Awaited<ReturnType<Connection["getTransaction"]>>>,
  bounty: BountyItem,
  signature: string,
  timestamp: number,
  authorPubkey: string
): CommentItem | null {
  const keys = tx.transaction.message.getAccountKeys();
  const decoder = new TextDecoder();

  for (const ix of tx.transaction.message.compiledInstructions) {
    const programId = keys.get(ix.programIdIndex);
    if (!programId || !programId.equals(SPL_MEMO_PROGRAM_ID)) continue;

    const raw = decoder.decode(ix.data);
    if (!raw.startsWith(MEMO_COMMENT_PREFIX)) continue;

    try {
      const payload = JSON.parse(raw.slice(MEMO_COMMENT_PREFIX.length)) as {
        b?: unknown;
        t?: unknown;
        r?: unknown;
      };
      if (payload.b !== bounty.id || typeof payload.t !== "string") continue;
      const text = payload.t.trim();
      if (!text) continue;
      const replyTo =
        typeof payload.r === "string" && payload.r.trim()
          ? payload.r.trim()
          : undefined;

      return {
        id: signature,
        bountyId: bounty.id,
        author: shortenAddress(authorPubkey),
        authorPubkey,
        text,
        ...(replyTo ? { replyTo } : {}),
        timestamp,
        timeAgo: formatTimeAgo(timestamp),
        dateLabel: formatDateDDMMYYYY(timestamp),
        txSignature: signature,
      };
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Fetches on-chain activity logs and SPL Memo comments for a bounty in one RPC pass.
 */
export async function fetchBountyFeed(
  connection: Connection,
  bounty: BountyItem
): Promise<{ activities: ActivityItem[]; comments: CommentItem[] }> {
  const fallbackActivities = deriveFallbackActivities(bounty);
  try {
    const pda = new PublicKey(bounty.pda);
    const sigs = await connection.getSignaturesForAddress(pda, { limit: 30 });
    if (sigs.length === 0) {
      return { activities: fallbackActivities, comments: [] };
    }

    const txResults = await Promise.all(
      sigs.map(async (sigInfo) => {
        try {
          const tx = await connection.getTransaction(sigInfo.signature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          });
          if (!tx || tx.meta?.err) return null;

          const keys = tx.transaction.message.getAccountKeys();
          const signer = keys.staticAccountKeys[0];
          const actorPubkey = signer ? signer.toBase58() : bounty.issuerPubkey;
          const ts = sigInfo.blockTime || tx.blockTime || bounty.createdAt;

          const comment = parseCommentFromTransaction(
            tx,
            bounty,
            sigInfo.signature,
            ts,
            actorPubkey
          );
          if (comment) {
            return { activity: null, comment };
          }

          const action = parseActionFromLogs(tx.meta?.logMessages);
          if (!action) return null;

          return {
            activity: {
              id: sigInfo.signature,
              actor: shortenAddress(actorPubkey),
              actorPubkey,
              action,
              timestamp: ts,
              dateLabel: formatDateDDMMYYYY(ts),
              txSignature: sigInfo.signature,
            } as ActivityItem,
            comment: null,
          };
        } catch {
          return null;
        }
      })
    );

    const activities: ActivityItem[] = [];
    const comments: CommentItem[] = [];
    for (const entry of txResults) {
      if (!entry) continue;
      if (entry.activity) activities.push(entry.activity);
      if (entry.comment) comments.push(entry.comment);
    }

    return {
      activities:
        activities.length > 0
          ? activities.sort((a, z) => z.timestamp - a.timestamp)
          : fallbackActivities,
      comments: comments.sort((a, z) => z.timestamp - a.timestamp),
    };
  } catch {
    return { activities: fallbackActivities, comments: [] };
  }
}

export async function fetchBountyActivities(
  connection: Connection,
  bounty: BountyItem
): Promise<ActivityItem[]> {
  const { activities } = await fetchBountyFeed(connection, bounty);
  return activities;
}

/**
 * Posts a bounty comment on-chain using the Solana SPL Memo program paired with
 * a 0-lamport transfer to the bounty PDA so transaction history stays indexed on-chain.
 */
export async function postBountyCommentOnChain(
  connection: Connection,
  wallet: WalletContextState,
  params: { bountyId: number; bountyPda: string; text: string; replyTo?: string }
): Promise<CommentItem> {
  const trimmed = params.text.trim();
  if (!trimmed) {
    throw new Error("Comment cannot be empty.");
  }
  if (trimmed.length > 280) {
    throw new Error("Comment exceeds 280 characters.");
  }
  if (!wallet.publicKey) {
    throw new Error("Connect your wallet to post a comment.");
  }

  const replyTo = params.replyTo?.trim() || undefined;
  const memoBody: { b: number; t: string; r?: string } = {
    b: params.bountyId,
    t: trimmed,
  };
  if (replyTo) {
    memoBody.r = replyTo;
  }

  const encoded = new TextEncoder().encode(
    `${MEMO_COMMENT_PREFIX}${JSON.stringify(memoBody)}`
  );
  if (encoded.byteLength > 560) {
    throw new Error("Comment is too long once encoded for SPL Memo.");
  }

  const anchorWallet = makeAnchorWallet(wallet);
  const bountyPda = new PublicKey(params.bountyPda);

  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: anchorWallet.publicKey,
      toPubkey: bountyPda,
      lamports: 0,
    }),
    new TransactionInstruction({
      programId: SPL_MEMO_PROGRAM_ID,
      keys: [
        {
          pubkey: anchorWallet.publicKey,
          isSigner: true,
          isWritable: false,
        },
      ],
      data: Buffer.from(encoded),
    })
  );

  const signature = await sendAndConfirmWithPolling(connection, anchorWallet, tx);
  const nowSec = Math.floor(Date.now() / 1000);
  const authorPubkey = anchorWallet.publicKey.toBase58();

  return {
    id: signature,
    bountyId: params.bountyId,
    author: shortenAddress(authorPubkey),
    authorPubkey,
    text: trimmed,
    ...(replyTo ? { replyTo } : {}),
    timestamp: nowSec,
    timeAgo: formatTimeAgo(nowSec),
    dateLabel: formatDateDDMMYYYY(nowSec),
    txSignature: signature,
  };
}

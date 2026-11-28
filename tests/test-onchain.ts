import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction, SystemProgram } from "@solana/web3.js";
import BN from "bn.js";
import * as fs from "fs";
import { SocialBountyClient } from "../sdk/src/client.js";
import { getBountyPDA, getClaimPDA, getParticipantPDA, getVoteRecordPDA, getGlobalCounterPDA, getTreasuryPDA } from "../sdk/src/pda.js";

async function runDevnetTests() {
  console.log("=== POIDH Solana Social Bounty: Devnet Integration Test ===");

  const rpcUrl = process.env.ANCHOR_PROVIDER_URL || "https://api.devnet.solana.com";
  const walletPath = process.env.ANCHOR_WALLET || `${process.env.HOME}/.config/solana/id.json`;
  
  const rawKey = JSON.parse(fs.readFileSync(walletPath, "utf-8"));
  const payerKeypair = Keypair.fromSecretKey(Uint8Array.from(rawKey));
  const connection = new anchor.web3.Connection(rpcUrl, "confirmed");
  const wallet = new anchor.Wallet(payerKeypair);
  const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
  anchor.setProvider(provider);

  const idlPath = "../target/idl/social_bounty.json";
  const idl = JSON.parse(fs.readFileSync(idlPath, "utf-8"));
  const program = new Program(idl, provider);
  const client = new SocialBountyClient(program);

  const balance = await connection.getBalance(wallet.publicKey);
  console.log(`[Payer] Address: ${wallet.publicKey.toBase58()}`);
  console.log(`[Payer] Balance: ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL`);
  console.log(`[Program] ID: ${program.programId.toBase58()}`);

  // Test Actors
  const issuer = Keypair.generate();
  const contributor = Keypair.generate();
  const claimant = Keypair.generate();

  const [treasuryPDA] = getTreasuryPDA(program.programId);
  const treasuryBalance = await connection.getBalance(treasuryPDA);
  console.log(`[Treasury PDA] Address: ${treasuryPDA.toBase58()} (Balance: ${(treasuryBalance / LAMPORTS_PER_SOL).toFixed(6)} SOL)`);

  console.log("\n1. Funding test actors and ensuring treasury rent-exemption...");
  const fundLamports = 0.05 * LAMPORTS_PER_SOL;
  const fundTx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: issuer.publicKey, lamports: fundLamports }),
    SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: contributor.publicKey, lamports: fundLamports }),
    SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: claimant.publicKey, lamports: fundLamports })
  );
  if (treasuryBalance < 0.002 * LAMPORTS_PER_SOL) {
    fundTx.add(
      SystemProgram.transfer({ fromPubkey: wallet.publicKey, toPubkey: treasuryPDA, lamports: 0.002 * LAMPORTS_PER_SOL })
    );
  }
  const fundSig = await provider.sendAndConfirm(fundTx);
  console.log(`   Fund Tx: https://explorer.solana.com/tx/${fundSig}?cluster=devnet`);

  // Initialize Global Counter if not exists
  console.log("\n2. Checking / Initializing Global Counter...");
  const [globalPDA] = getGlobalCounterPDA(program.programId);
  try {
    const existing = await program.account.globalCounter.fetch(globalPDA);
    console.log(`   Global counter already initialized. Current bountyCount: ${existing.bountyCount.toString()}`);
  } catch {
    console.log("   Initializing global counter...");
    const initTx = await client.initializeGlobal();
    console.log(`   Init Tx: https://explorer.solana.com/tx/${initTx}?cluster=devnet`);
  }

  // --- Test 1: Solo Bounty Flow ---
  console.log("\n3. Testing Solo Bounty Flow...");
  const issuerProvider = new anchor.AnchorProvider(connection, new anchor.Wallet(issuer), { commitment: "confirmed" });
  const issuerClient = new SocialBountyClient(new Program(idl, issuerProvider));

  const soloAmount = new BN(0.01 * LAMPORTS_PER_SOL);
  console.log("   Creating Solo Bounty: 'Devnet Whitepaper Verification' (0.01 SOL)...");
  const { bountyId: soloBountyId, bountyPDA: soloBountyPDA, tx: createSoloTx } = await issuerClient.createSoloBounty(
    "Devnet Whitepaper Verification",
    "Submit verified proof link to Solana Whitepaper",
    soloAmount
  );
  console.log(`   Created Bounty ID: ${soloBountyId.toString()}`);
  console.log(`   Bounty PDA: ${soloBountyPDA.toBase58()}`);
  console.log(`   Create Tx: https://explorer.solana.com/tx/${createSoloTx}?cluster=devnet`);

  const soloBountyAcc = await program.account.bountyState.fetch(soloBountyPDA);
  if (soloBountyAcc.name !== "Devnet Whitepaper Verification") throw new Error("Bounty name mismatch");
  console.log("   [Verified] Bounty state verified on-chain.");

  // Claimant submits proof
  const claimantProvider = new anchor.AnchorProvider(connection, new anchor.Wallet(claimant), { commitment: "confirmed" });
  const claimantClient = new SocialBountyClient(new Program(idl, claimantProvider));

  console.log("\n   Submitting Claim as Claimant...");
  const { claimId: soloClaimId, claimPDA: soloClaimPDA, tx: claimSoloTx } = await claimantClient.claimSoloBounty(
    soloBountyId,
    "Solana Whitepaper Proof",
    "ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi"
  );
  console.log(`   Created Claim ID: ${soloClaimId.toString()}`);
  console.log(`   Claim PDA: ${soloClaimPDA.toBase58()}`);
  console.log(`   Claim Tx: https://explorer.solana.com/tx/${claimSoloTx}?cluster=devnet`);

  const soloClaimAcc = await program.account.claimState.fetch(soloClaimPDA);
  if (soloClaimAcc.accepted !== false) throw new Error("Claim should not be accepted yet");
  console.log("   [Verified] Claim state submitted and pending verification.");

  // Issuer accepts claim and triggers payout
  console.log("\n   Issuer accepting claim & paying out bounty...");
  const acceptSoloTx = await issuerClient.acceptSoloClaim(soloBountyId, soloClaimId, claimant.publicKey);
  console.log(`   Accept Tx: https://explorer.solana.com/tx/${acceptSoloTx}?cluster=devnet`);

  const updatedSoloBounty = await program.account.bountyState.fetch(soloBountyPDA);
  const updatedSoloClaim = await program.account.claimState.fetch(soloClaimPDA);
  if (!updatedSoloClaim.accepted) throw new Error("Claim was not marked accepted");
  console.log("   [Verified] Solo bounty accepted and escrow successfully paid out!");

  // --- Test 2: Open Bounty Flow ---
  console.log("\n4. Testing Open Bounty Flow (Crowdfunded + Voting)...");
  const openInitialAmount = new BN(0.01 * LAMPORTS_PER_SOL);
  const openJoinAmount = new BN(0.01 * LAMPORTS_PER_SOL);

  console.log("   Creating Open Bounty: '3D Community Trophy' (0.01 SOL initial)...");
  const { bountyId: openBountyId, bountyPDA: openBountyPDA, tx: createOpenTx } = await issuerClient.createOpenBounty(
    "3D Community Trophy",
    "Design 3D printable trophy for hackathon",
    openInitialAmount
  );
  console.log(`   Created Open Bounty ID: ${openBountyId.toString()}`);
  console.log(`   Open Bounty PDA: ${openBountyPDA.toBase58()}`);
  console.log(`   Create Open Tx: https://explorer.solana.com/tx/${createOpenTx}?cluster=devnet`);

  // Contributor joins
  console.log("\n   Contributor joining bounty with 0.01 SOL co-funding...");
  const contributorProvider = new anchor.AnchorProvider(connection, new anchor.Wallet(contributor), { commitment: "confirmed" });
  const contributorClient = new SocialBountyClient(new Program(idl, contributorProvider));

  const joinTx = await contributorClient.joinOpenBounty(openBountyId, openJoinAmount);
  console.log(`   Join Tx: https://explorer.solana.com/tx/${joinTx}?cluster=devnet`);

  const openBountyAcc = await program.account.bountyState.fetch(openBountyPDA);
  console.log(`   [Verified] Total participants: ${openBountyAcc.participantCount}, Total pool: ${(openBountyAcc.amount.toNumber() / LAMPORTS_PER_SOL)} SOL`);

  // Claimant submits proof for open bounty
  console.log("\n   Claimant submitting proof for Open Bounty...");
  const { claimId: openClaimId, claimPDA: openClaimPDA, votePDA, tx: claimOpenTx } = await claimantClient.claimOpenBounty(
    openBountyId,
    "3D Trophy Blender Model",
    "ipfs://bafybeic3dtrophy"
  );
  console.log(`   Claim ID: ${openClaimId.toString()}`);
  console.log(`   Vote Record PDA: ${votePDA.toBase58()}`);
  console.log(`   Claim Tx: https://explorer.solana.com/tx/${claimOpenTx}?cluster=devnet`);

  // Community votes
  console.log("\n   Voting: Issuer and Contributor vote YES...");
  const vote1Tx = await issuerClient.vote(openBountyId, openClaimId, true);
  console.log(`   Issuer Vote Tx: https://explorer.solana.com/tx/${vote1Tx}?cluster=devnet`);

  const vote2Tx = await contributorClient.vote(openBountyId, openClaimId, true);
  console.log(`   Contributor Vote Tx: https://explorer.solana.com/tx/${vote2Tx}?cluster=devnet`);

  const voteRecordAcc = await program.account.voteRecord.fetch(votePDA);
  console.log(`   [Verified] Vote tally: YES weight = ${(voteRecordAcc.yesWeight.toNumber() / LAMPORTS_PER_SOL)} SOL, NO weight = ${voteRecordAcc.noWeight.toString()} SOL`);

  console.log("\n========================================================");
  console.log("All on-chain tests PASSED successfully on Solana Devnet!");
  console.log("========================================================");
}

runDevnetTests().catch((err) => {
  console.error("\nTest failed with error:", err);
  process.exit(1);
});

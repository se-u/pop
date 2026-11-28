import { describe, it, expect } from "vitest";
import { PublicKey } from "@solana/web3.js";
import BN from "bn.js";
import {
  PROGRAM_ID,
  GLOBAL_SEED,
  BOUNTY_SEED,
  CLAIM_SEED,
  VOTE_SEED,
  VOTER_TICKET_SEED,
  PARTICIPANT_SEED,
  TREASURY_SEED,
  BountyType,
  BountyStatus,
} from "../types.js";
import {
  getGlobalCounterPDA,
  getBountyPDA,
  getClaimPDA,
  getVoteRecordPDA,
  getVoterTicketPDA,
  getParticipantPDA,
  getTreasuryPDA,
} from "../pda.js";

describe("Social Bounty SDK - PDA & Protocol Calculations", () => {
  const customProgramId = new PublicKey("4WPe9kgns88aReGsY398kFqUTpna2URdijGQgRhnFrgY");

  it("derives GlobalCounter PDA deterministically", () => {
    const [pda, bump] = getGlobalCounterPDA(customProgramId);
    expect(pda).toBeInstanceOf(PublicKey);
    expect(typeof bump).toBe("number");

    // Recalculating with manual seeds matches helper
    const [expectedPda] = PublicKey.findProgramAddressSync([GLOBAL_SEED], customProgramId);
    expect(pda.toBase58()).toBe(expectedPda.toBase58());
  });

  it("derives Bounty PDA using 8-byte LE u64 seed", () => {
    const bountyId = 42;
    const [pda, bump] = getBountyPDA(bountyId, customProgramId);
    expect(pda).toBeInstanceOf(PublicKey);
    expect(bump).toBeGreaterThanOrEqual(0);

    const leBuffer = new BN(bountyId).toArrayLike(Buffer, "le", 8);
    const [manualPda] = PublicKey.findProgramAddressSync(
      [BOUNTY_SEED, leBuffer],
      customProgramId
    );
    expect(pda.toBase58()).toBe(manualPda.toBase58());
  });

  it("derives Claim PDA using claim id buffer", () => {
    const claimId = 100;
    const [pda, bump] = getClaimPDA(claimId, customProgramId);
    expect(pda).toBeInstanceOf(PublicKey);
    expect(bump).toBeGreaterThanOrEqual(0);

    const leBuffer = new BN(claimId).toArrayLike(Buffer, "le", 8);
    const [manualPda] = PublicKey.findProgramAddressSync(
      [CLAIM_SEED, leBuffer],
      customProgramId
    );
    expect(pda.toBase58()).toBe(manualPda.toBase58());
  });

  it("derives VoteRecord PDA from bountyId and claimId", () => {
    const bountyId = 5;
    const claimId = 12;
    const [pda] = getVoteRecordPDA(bountyId, claimId, customProgramId);

    const bBuffer = new BN(bountyId).toArrayLike(Buffer, "le", 8);
    const cBuffer = new BN(claimId).toArrayLike(Buffer, "le", 8);
    const [manualPda] = PublicKey.findProgramAddressSync(
      [VOTE_SEED, bBuffer, cBuffer],
      customProgramId
    );
    expect(pda.toBase58()).toBe(manualPda.toBase58());
  });

  it("derives VoterTicket PDA ensuring unique vote per user per claim", () => {
    const voter = PublicKey.unique();
    const [pda1] = getVoterTicketPDA(1, 10, voter, customProgramId);
    const [pda2] = getVoterTicketPDA(1, 10, voter, customProgramId);
    expect(pda1.toBase58()).toBe(pda2.toBase58());

    // Different voter gives different PDA
    const otherVoter = PublicKey.unique();
    const [pda3] = getVoterTicketPDA(1, 10, otherVoter, customProgramId);
    expect(pda1.toBase58()).not.toBe(pda3.toBase58());
  });

  it("derives Participant PDA correctly for open bounty contributors", () => {
    const contributor = PublicKey.unique();
    const bountyId = 77;
    const [pda] = getParticipantPDA(bountyId, contributor, customProgramId);

    const bBuffer = new BN(bountyId).toArrayLike(Buffer, "le", 8);
    const [manualPda] = PublicKey.findProgramAddressSync(
      [PARTICIPANT_SEED, bBuffer, contributor.toBuffer()],
      customProgramId
    );
    expect(pda.toBase58()).toBe(manualPda.toBase58());
  });

  it("calculates POIDH protocol fee (2.5% = 250 bps) correctly without overflow", () => {
    const FEE_BPS = new BN(250);
    const BPS_DENOM = new BN(10000);
    const bountyAmount = new BN(1000000000); // 1 SOL = 1,000,000,000 lamports

    const fee = bountyAmount.mul(FEE_BPS).div(BPS_DENOM);
    const netClaimant = bountyAmount.sub(fee);

    expect(fee.toNumber()).toBe(25_000_000); // 0.025 SOL (2.5%)
    expect(netClaimant.toNumber()).toBe(975_000_000); // 0.975 SOL (97.5%)
    expect(fee.add(netClaimant).toNumber()).toBe(bountyAmount.toNumber());
  });

  it("verifies enum consistency with Anchor data types", () => {
    expect(BountyType.Solo).toBe("Solo");
    expect(BountyType.Open).toBe("Open");
    expect(BountyStatus.Active).toBe("Active");
    expect(BountyStatus.Accepted).toBe("Accepted");
    expect(BountyStatus.Cancelled).toBe("Cancelled");
  });
});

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
} from "./types";

function toLeBytes(val: BN | number): Uint8Array {
  const bn = typeof val === "number" ? new BN(val) : val;
  return new Uint8Array(bn.toArray("le", 8));
}

export function getGlobalCounterPDA(programId: PublicKey = PROGRAM_ID): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([GLOBAL_SEED], programId);
}

export function getBountyPDA(bountyId: BN | number, programId: PublicKey = PROGRAM_ID): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([BOUNTY_SEED, toLeBytes(bountyId)], programId);
}

export function getClaimPDA(claimId: BN | number, programId: PublicKey = PROGRAM_ID): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([CLAIM_SEED, toLeBytes(claimId)], programId);
}

export function getVoteRecordPDA(
  bountyId: BN | number,
  claimId: BN | number,
  programId: PublicKey = PROGRAM_ID
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [VOTE_SEED, toLeBytes(bountyId), toLeBytes(claimId)],
    programId
  );
}

export function getVoterTicketPDA(
  bountyId: BN | number,
  claimId: BN | number,
  voter: PublicKey,
  programId: PublicKey = PROGRAM_ID
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [VOTER_TICKET_SEED, toLeBytes(bountyId), toLeBytes(claimId), voter.toBytes()],
    programId
  );
}

export function getParticipantPDA(
  bountyId: BN | number,
  user: PublicKey,
  programId: PublicKey = PROGRAM_ID
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [PARTICIPANT_SEED, toLeBytes(bountyId), user.toBytes()],
    programId
  );
}

export function getTreasuryPDA(programId: PublicKey = PROGRAM_ID): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([TREASURY_SEED], programId);
}

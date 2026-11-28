import { PublicKey } from "@solana/web3.js";
import BN from "bn.js";

const encoder = new TextEncoder();

export const PROGRAM_ID = new PublicKey("4WPe9kgns88aReGsY398kFqUTpna2URdijGQgRhnFrgY");

export const GLOBAL_SEED = encoder.encode("global");
export const BOUNTY_SEED = encoder.encode("bounty");
export const CLAIM_SEED = encoder.encode("claim");
export const VOTE_SEED = encoder.encode("vote");
export const VOTER_TICKET_SEED = encoder.encode("voter");
export const PARTICIPANT_SEED = encoder.encode("participant");
export const TREASURY_SEED = encoder.encode("treasury");

export enum BountyType {
  Solo = "Solo",
  Open = "Open",
}

export enum BountyStatus {
  Active = "Active",
  Accepted = "Accepted",
  Cancelled = "Cancelled",
}

export interface BountyAccount {
  id: BN;
  issuer: PublicKey;
  name: string;
  description: string;
  amount: BN;
  bountyType: { solo?: {}; open?: {} };
  status: { active?: {}; accepted?: {}; cancelled?: {} };
  claimer: PublicKey;
  acceptedClaimId: BN;
  participantCount: number;
  createdAt: BN;
  bump: number;
}

export interface ClaimAccount {
  id: BN;
  bountyId: BN;
  claimant: PublicKey;
  name: string;
  uri: string;
  accepted: boolean;
  createdAt: BN;
  bump: number;
}

export interface VoteRecordAccount {
  bountyId: BN;
  claimId: BN;
  yesWeight: BN;
  noWeight: BN;
  deadline: BN;
  tallied: boolean;
  bump: number;
}

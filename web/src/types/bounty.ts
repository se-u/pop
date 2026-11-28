export const SOL_USD_PRICE = 210;

export type BountyCategory = "Design" | "AI Comic" | "Meme" | "IRL Challenge" | "Dev";

export interface PayoutItem {
  id: number;
  bountyId: number;
  bountyName: string;
  claimName: string;
  coverUrl: string;
  recipient: string;
  recipientPubkey: string;
  amountSol: number;
  type: "Solo" | "Open";
  timeAgo: string;
  txSignature: string;
}

export interface ContributorItem {
  user: string;
  userPubkey: string;
  contributionSol: number;
  index: number;
  refunded: boolean;
}

export interface ActivityItem {
  id: string;
  actor: string;
  actorPubkey: string;
  action:
    | "bounty created"
    | "bounty boosted"
    | "claim created"
    | "claim accepted"
    | "vote cast"
    | "bounty cancelled";
  timestamp: number;
  dateLabel: string;
  txSignature?: string;
}

export interface CommentItem {
  id: string;
  bountyId: number;
  author: string;
  authorPubkey: string;
  text: string;
  replyTo?: string;
  timestamp: number;
  timeAgo: string;
  dateLabel: string;
  txSignature: string;
}

export interface VoterTicketItem {
  voter: string;
  voterPubkey: string;
  weightSol: number;
  votedYes: boolean;
}

export interface ClaimItem {
  id: number;
  bountyId: number;
  bountyName: string;
  name: string;
  description?: string;
  uri: string;
  coverUrl: string;
  claimant: string;
  claimantPubkey: string;
  accepted: boolean;
  timeAgo: string;
  createdAt: number;
  votes: number;
  totalVotes: number;
  yesSol: number;
  noSol: number;
  voterCount: number;
  voterPubkeys: string[];
  voters: VoterTicketItem[];
  votingDeadline?: number;
  tallied?: boolean;
}

export interface BountyItem {
  id: number;
  name: string;
  category: BountyCategory;
  description: string;
  amountSol: number;
  totalPoolSol: number;
  type: "Solo" | "Open";
  status: "Active" | "Voting" | "Completed" | "Cancelled";
  contributorsCount?: number;
  contributors: ContributorItem[];
  contributorPubkeys: string[];
  deadline?: string;
  claims: ClaimItem[];
  pda: string;
  issuer: string;
  issuerPubkey: string;
  acceptedClaimId: number;
  createdAt: number;
}

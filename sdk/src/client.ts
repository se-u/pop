import { Program, Idl } from "@coral-xyz/anchor";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import BN from "bn.js";
import {
  getGlobalCounterPDA,
  getBountyPDA,
  getClaimPDA,
  getVoteRecordPDA,
  getVoterTicketPDA,
  getParticipantPDA,
  getTreasuryPDA,
} from "./pda";
import { PROGRAM_ID } from "./types";

export class SocialBountyClient {
  constructor(public program: Program<Idl>, public programId: PublicKey = PROGRAM_ID) {}

  async initializeGlobal() {
    const [globalPDA] = getGlobalCounterPDA(this.programId);
    return await this.program.methods
      .initializeGlobal()
      .accounts({
        globalCounter: globalPDA,
        authority: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
  }

  async createSoloBounty(name: string, description: string, amountLamports: BN | number) {
    const amount = typeof amountLamports === "number" ? new BN(amountLamports) : amountLamports;
    const [globalPDA] = getGlobalCounterPDA(this.programId);
    const globalState = await (this.program.account as any).globalCounter.fetch(globalPDA);
    const [bountyPDA] = getBountyPDA(globalState.bountyCount, this.programId);

    const tx = await this.program.methods
      .createSoloBounty(name, description, amount)
      .accounts({
        globalCounter: globalPDA,
        bounty: bountyPDA,
        issuer: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return { tx, bountyId: globalState.bountyCount, bountyPDA };
  }

  async claimSoloBounty(bountyId: BN | number, name: string, uri: string) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const [globalPDA] = getGlobalCounterPDA(this.programId);
    const globalState = await (this.program.account as any).globalCounter.fetch(globalPDA);
    const [bountyPDA] = getBountyPDA(bId, this.programId);
    const [claimPDA] = getClaimPDA(globalState.claimCount, this.programId);

    const tx = await this.program.methods
      .claimSoloBounty(bId, name, uri)
      .accounts({
        globalCounter: globalPDA,
        bounty: bountyPDA,
        claim: claimPDA,
        claimant: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return { tx, claimId: globalState.claimCount, claimPDA };
  }

  async acceptSoloClaim(bountyId: BN | number, claimId: BN | number, claimant: PublicKey) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const cId = typeof claimId === "number" ? new BN(claimId) : claimId;
    const [bountyPDA] = getBountyPDA(bId, this.programId);
    const [claimPDA] = getClaimPDA(cId, this.programId);
    const [treasuryPDA] = getTreasuryPDA(this.programId);

    return await this.program.methods
      .acceptSoloClaim(bId, cId)
      .accounts({
        bounty: bountyPDA,
        claim: claimPDA,
        claimant,
        treasury: treasuryPDA,
        issuer: this.program.provider.publicKey!,
      })
      .rpc();
  }

  async cancelSoloBounty(bountyId: BN | number) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const [bountyPDA] = getBountyPDA(bId, this.programId);

    return await this.program.methods
      .cancelSoloBounty(bId)
      .accounts({
        bounty: bountyPDA,
        issuer: this.program.provider.publicKey!,
      })
      .rpc();
  }

  async createOpenBounty(name: string, description: string, initialAmountLamports: BN | number) {
    const amount = typeof initialAmountLamports === "number" ? new BN(initialAmountLamports) : initialAmountLamports;
    const [globalPDA] = getGlobalCounterPDA(this.programId);
    const globalState = await (this.program.account as any).globalCounter.fetch(globalPDA);
    const [bountyPDA] = getBountyPDA(globalState.bountyCount, this.programId);
    const [participantPDA] = getParticipantPDA(globalState.bountyCount, this.program.provider.publicKey!, this.programId);

    const tx = await this.program.methods
      .createOpenBounty(name, description, amount)
      .accounts({
        globalCounter: globalPDA,
        bounty: bountyPDA,
        participant: participantPDA,
        issuer: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return { tx, bountyId: globalState.bountyCount, bountyPDA };
  }

  async joinOpenBounty(bountyId: BN | number, amountLamports: BN | number) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const amount = typeof amountLamports === "number" ? new BN(amountLamports) : amountLamports;
    const [bountyPDA] = getBountyPDA(bId, this.programId);
    const [participantPDA] = getParticipantPDA(bId, this.program.provider.publicKey!, this.programId);

    return await this.program.methods
      .joinOpenBounty(bId, amount)
      .accounts({
        bounty: bountyPDA,
        participant: participantPDA,
        contributor: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
  }

  async claimOpenBounty(bountyId: BN | number, name: string, uri: string) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const [globalPDA] = getGlobalCounterPDA(this.programId);
    const globalState = await (this.program.account as any).globalCounter.fetch(globalPDA);
    const [bountyPDA] = getBountyPDA(bId, this.programId);
    const [claimPDA] = getClaimPDA(globalState.claimCount, this.programId);
    const [votePDA] = getVoteRecordPDA(bId, globalState.claimCount, this.programId);

    const tx = await this.program.methods
      .claimOpenBounty(bId, name, uri)
      .accounts({
        globalCounter: globalPDA,
        bounty: bountyPDA,
        claim: claimPDA,
        voteRecord: votePDA,
        claimant: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return { tx, claimId: globalState.claimCount, claimPDA, votePDA };
  }

  async vote(bountyId: BN | number, claimId: BN | number, yes: boolean) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const cId = typeof claimId === "number" ? new BN(claimId) : claimId;
    const [bountyPDA] = getBountyPDA(bId, this.programId);
    const [votePDA] = getVoteRecordPDA(bId, cId, this.programId);
    const [participantPDA] = getParticipantPDA(bId, this.program.provider.publicKey!, this.programId);
    const [ticketPDA] = getVoterTicketPDA(bId, cId, this.program.provider.publicKey!, this.programId);

    return await this.program.methods
      .voteOnClaim(bId, cId, yes)
      .accounts({
        bounty: bountyPDA,
        voteRecord: votePDA,
        participant: participantPDA,
        voterTicket: ticketPDA,
        voter: this.program.provider.publicKey!,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
  }

  async tallyVotes(bountyId: BN | number, claimId: BN | number, claimant: PublicKey) {
    const bId = typeof bountyId === "number" ? new BN(bountyId) : bountyId;
    const cId = typeof claimId === "number" ? new BN(claimId) : claimId;
    const [bountyPDA] = getBountyPDA(bId, this.programId);
    const [claimPDA] = getClaimPDA(cId, this.programId);
    const [votePDA] = getVoteRecordPDA(bId, cId, this.programId);
    const [treasuryPDA] = getTreasuryPDA(this.programId);

    return await this.program.methods
      .tallyVotes(bId, cId)
      .accounts({
        bounty: bountyPDA,
        claim: claimPDA,
        voteRecord: votePDA,
        claimant,
        treasury: treasuryPDA,
        caller: this.program.provider.publicKey!,
      })
      .rpc();
  }
}

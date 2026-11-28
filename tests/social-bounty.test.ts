import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { assert } from "chai";
import BN from "bn.js";
import { SocialBountyClient } from "../sdk/src/client";
import { getBountyPDA, getClaimPDA, getParticipantPDA, getVoteRecordPDA } from "../sdk/src/pda";
import idl from "../target/idl/social_bounty.json";

describe("social-bounty Anchor Integration Tests", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = ((anchor.workspace && anchor.workspace.SocialBounty) ||
    new Program(idl as any, provider)) as Program<any>;
  const client = new SocialBountyClient(program);

  const issuer = Keypair.generate();
  const contributor = Keypair.generate();
  const claimant = Keypair.generate();

  before(async () => {
    // Fund test actors: transfer from provider wallet (compatible with Devnet)
    const fundAmount = 0.12 * LAMPORTS_PER_SOL;
    try {
      const tx = new anchor.web3.Transaction().add(
        anchor.web3.SystemProgram.transfer({
          fromPubkey: provider.publicKey,
          toPubkey: issuer.publicKey,
          lamports: fundAmount,
        }),
        anchor.web3.SystemProgram.transfer({
          fromPubkey: provider.publicKey,
          toPubkey: contributor.publicKey,
          lamports: fundAmount,
        }),
        anchor.web3.SystemProgram.transfer({
          fromPubkey: provider.publicKey,
          toPubkey: claimant.publicKey,
          lamports: fundAmount,
        })
      );
      await provider.sendAndConfirm(tx);
    } catch {
      const sig1 = await provider.connection.requestAirdrop(issuer.publicKey, fundAmount);
      const sig2 = await provider.connection.requestAirdrop(contributor.publicKey, fundAmount);
      const sig3 = await provider.connection.requestAirdrop(claimant.publicKey, fundAmount);
      await provider.connection.confirmTransaction(sig1);
      await provider.connection.confirmTransaction(sig2);
      await provider.connection.confirmTransaction(sig3);
    }

    // Initialize global counter
    try {
      await client.initializeGlobal();
    } catch (e) {
      // already initialized
    }
  });

  it("Solo Bounty: creates, submits claim, and accepts payout", async () => {
    const bountyAmount = new BN(0.05 * LAMPORTS_PER_SOL);
    const issuerProvider = new anchor.AnchorProvider(provider.connection, new anchor.Wallet(issuer), {});
    const issuerClient = new SocialBountyClient(new Program(program.idl, issuerProvider));

    const { bountyId, bountyPDA } = await issuerClient.createSoloBounty(
      "Find Solana Whitepaper",
      "Upload verified link to original whitepaper",
      bountyAmount
    );

    const bountyAcc = await program.account.bountyState.fetch(bountyPDA);
    assert.equal(bountyAcc.name, "Find Solana Whitepaper");
    assert.equal(bountyAcc.amount.toString(), bountyAmount.toString());

    // Claimant submits proof
    const claimantProvider = new anchor.AnchorProvider(provider.connection, new anchor.Wallet(claimant), {});
    const claimantClient = new SocialBountyClient(new Program(program.idl, claimantProvider));

    const { claimId, claimPDA } = await claimantClient.claimSoloBounty(
      bountyId,
      "Solana Whitepaper PDF",
      "ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi"
    );

    const claimAcc = await program.account.claimState.fetch(claimPDA);
    assert.equal(claimAcc.name, "Solana Whitepaper PDF");
    assert.isFalse(claimAcc.accepted);

    // Issuer accepts claim
    await issuerClient.acceptSoloClaim(bountyId, claimId, claimant.publicKey);

    const updatedBounty = await program.account.bountyState.fetch(bountyPDA);
    const updatedClaim = await program.account.claimState.fetch(claimPDA);

    assert.isTrue(updatedClaim.accepted);
    assert.deepEqual(updatedBounty.status, { accepted: {} });
    assert.equal(updatedBounty.amount.toString(), "0");
  });

  it("Open Bounty: creates, multiple contributors join, community votes and passes", async () => {
    const initialAmount = new BN(0.02 * LAMPORTS_PER_SOL);
    const joinAmount = new BN(0.03 * LAMPORTS_PER_SOL);
    const repeatBoostAmount = new BN(0.01 * LAMPORTS_PER_SOL);

    const issuerProvider = new anchor.AnchorProvider(provider.connection, new anchor.Wallet(issuer), {});
    const issuerClient = new SocialBountyClient(new Program(program.idl, issuerProvider));

    const { bountyId, bountyPDA } = await issuerClient.createOpenBounty(
      "Community Hackathon Trophy",
      "Design 3D trophy model for winner",
      initialAmount
    );

    // Contributor joins, then both issuer and contributor boost again
    const contributorProvider = new anchor.AnchorProvider(provider.connection, new anchor.Wallet(contributor), {});
    const contributorClient = new SocialBountyClient(new Program(program.idl, contributorProvider));

    await contributorClient.joinOpenBounty(bountyId, joinAmount);
    await issuerClient.joinOpenBounty(bountyId, repeatBoostAmount);
    await contributorClient.joinOpenBounty(bountyId, repeatBoostAmount);

    const expectedTotal = initialAmount
      .add(joinAmount)
      .add(repeatBoostAmount)
      .add(repeatBoostAmount);
    const openBountyAcc = await program.account.bountyState.fetch(bountyPDA);
    assert.equal(openBountyAcc.participantCount, 2);
    assert.equal(openBountyAcc.amount.toString(), expectedTotal.toString());

    // Claimant submits claim
    const claimantProvider = new anchor.AnchorProvider(provider.connection, new anchor.Wallet(claimant), {});
    const claimantClient = new SocialBountyClient(new Program(program.idl, claimantProvider));

    const { claimId, claimPDA, votePDA } = await claimantClient.claimOpenBounty(
      bountyId,
      "3D Trophy Model Blender",
      "ipfs://bafybeic3dtrophy"
    );

    // Non-creator contributor cannot vote before creator starts Voting phase
    try {
      await contributorClient.vote(bountyId, claimId, true);
      assert.fail("Expected contributor vote before creator to fail with VotingNotActive");
    } catch (err: any) {
      assert.include(err.toString(), "VotingNotActive");
    }

    // Bounty stays Active until creator votes
    const beforeVoteBounty = await program.account.bountyState.fetch(bountyPDA);
    assert.deepEqual(beforeVoteBounty.status, { active: {} });

    // Issuer votes first -> transitions bounty into Voting
    await issuerClient.vote(bountyId, claimId, true);
    const votingBounty = await program.account.bountyState.fetch(bountyPDA);
    assert.deepEqual(votingBounty.status, { voting: {} });

    // Contributor can now vote YES
    await contributorClient.vote(bountyId, claimId, true);

    const voteAcc = await program.account.voteRecord.fetch(votePDA);
    assert.equal(voteAcc.yesWeight.toString(), expectedTotal.toString());
    assert.equal(voteAcc.noWeight.toString(), "0");

    // Non-issuer cannot finalize / tally votes
    try {
      await contributorClient.tallyVotes(bountyId, claimId, claimant.publicKey);
      assert.fail("Expected non-issuer tallyVotes to fail with NotIssuer");
    } catch (err: any) {
      assert.include(err.toString(), "NotIssuer");
    }

    // Issuer can finalize & pay out immediately with no tally deadline
    await issuerClient.tallyVotes(bountyId, claimId, claimant.publicKey);
    const settledBounty = await program.account.bountyState.fetch(bountyPDA);
    assert.deepEqual(settledBounty.status, { accepted: {} });
  });
});

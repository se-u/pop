use anchor_lang::prelude::*;
use anchor_lang::system_program;
use crate::constants::*;
use crate::errors::BountyError;
use crate::state::*;

pub fn create_open_bounty(
    ctx: Context<CreateOpenBounty>,
    name: String,
    description: String,
    initial_amount: u64,
) -> Result<()> {
    require!(initial_amount >= MIN_BOUNTY_LAMPORTS, BountyError::AmountTooLow);
    require!(name.len() <= BountyState::MAX_NAME_LEN, BountyError::TextTooLong);
    require!(description.len() <= BountyState::MAX_DESC_LEN, BountyError::TextTooLong);

    let global = &mut ctx.accounts.global_counter;
    let bounty_id = global.bounty_count;
    global.bounty_count = global.bounty_count.checked_add(1).ok_or(BountyError::MathOverflow)?;

    let bounty = &mut ctx.accounts.bounty;
    bounty.id = bounty_id;
    bounty.issuer = ctx.accounts.issuer.key();
    bounty.name = name;
    bounty.description = description;
    bounty.amount = initial_amount;
    bounty.bounty_type = BountyType::Open;
    bounty.status = BountyStatus::Active;
    bounty.claimer = Pubkey::default();
    bounty.accepted_claim_id = 0;
    bounty.participant_count = 1;
    bounty.created_at = Clock::get()?.unix_timestamp;
    bounty.bump = ctx.bumps.bounty;

    let participant = &mut ctx.accounts.participant;
    participant.bounty_id = bounty_id;
    participant.user = ctx.accounts.issuer.key();
    participant.contribution = initial_amount;
    participant.index = 0;
    participant.refunded = false;
    participant.bump = ctx.bumps.participant;

    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.issuer.to_account_info(),
                to: ctx.accounts.bounty.to_account_info(),
            },
        ),
        initial_amount,
    )?;

    Ok(())
}

#[derive(Accounts)]
pub struct CreateOpenBounty<'info> {
    #[account(
        mut,
        seeds = [GLOBAL_SEED],
        bump = global_counter.bump
    )]
    pub global_counter: Account<'info, GlobalCounter>,
    #[account(
        init,
        payer = issuer,
        space = BountyState::LEN,
        seeds = [BOUNTY_SEED, &global_counter.bounty_count.to_le_bytes()],
        bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(
        init,
        payer = issuer,
        space = Participant::LEN,
        seeds = [PARTICIPANT_SEED, &global_counter.bounty_count.to_le_bytes(), issuer.key().as_ref()],
        bump
    )]
    pub participant: Account<'info, Participant>,
    #[account(mut)]
    pub issuer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn join_open_bounty(
    ctx: Context<JoinOpenBounty>,
    bounty_id: u64,
    amount: u64,
) -> Result<()> {
    require!(amount >= MIN_CONTRIBUTION_LAMPORTS, BountyError::AmountTooLow);

    let bounty = &mut ctx.accounts.bounty;
    require!(bounty.status == BountyStatus::Active, BountyError::NotActive);

    let participant = &mut ctx.accounts.participant;
    let is_new_participant = participant.user == Pubkey::default();

    if is_new_participant {
        require!(
            (bounty.participant_count as usize) < MAX_PARTICIPANTS,
            BountyError::MaxParticipantsReached
        );
        participant.bounty_id = bounty_id;
        participant.user = ctx.accounts.contributor.key();
        participant.contribution = amount;
        participant.index = bounty.participant_count;
        participant.refunded = false;
        participant.bump = ctx.bumps.participant;

        bounty.participant_count = bounty
            .participant_count
            .checked_add(1)
            .ok_or(BountyError::MathOverflow)?;
    } else {
        require!(
            participant.user == ctx.accounts.contributor.key() && participant.bounty_id == bounty_id,
            BountyError::NotParticipant
        );
        participant.contribution = participant
            .contribution
            .checked_add(amount)
            .ok_or(BountyError::MathOverflow)?;
    }

    bounty.amount = bounty.amount.checked_add(amount).ok_or(BountyError::MathOverflow)?;

    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.contributor.to_account_info(),
                to: ctx.accounts.bounty.to_account_info(),
            },
        ),
        amount,
    )?;

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64)]
pub struct JoinOpenBounty<'info> {
    #[account(
        mut,
        seeds = [BOUNTY_SEED, &bounty_id.to_le_bytes()],
        bump = bounty.bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(
        init_if_needed,
        payer = contributor,
        space = Participant::LEN,
        seeds = [PARTICIPANT_SEED, &bounty_id.to_le_bytes(), contributor.key().as_ref()],
        bump
    )]
    pub participant: Account<'info, Participant>,
    #[account(mut)]
    pub contributor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn claim_open_bounty(
    ctx: Context<ClaimOpenBounty>,
    bounty_id: u64,
    name: String,
    uri: String,
) -> Result<()> {
    let bounty = &ctx.accounts.bounty;
    require!(bounty.status == BountyStatus::Active, BountyError::NotActive);
    require!(name.len() <= ClaimState::MAX_NAME_LEN, BountyError::TextTooLong);
    require!(uri.len() <= ClaimState::MAX_URI_LEN, BountyError::TextTooLong);

    let global = &mut ctx.accounts.global_counter;
    let claim_id = global.claim_count;
    global.claim_count = global.claim_count.checked_add(1).ok_or(BountyError::MathOverflow)?;

    let claim = &mut ctx.accounts.claim;
    claim.id = claim_id;
    claim.bounty_id = bounty_id;
    claim.claimant = ctx.accounts.claimant.key();
    claim.name = name;
    claim.uri = uri;
    claim.accepted = false;
    claim.created_at = Clock::get()?.unix_timestamp;
    claim.bump = ctx.bumps.claim;

    // Voting starts only when the bounty creator casts the first vote; no fixed tally deadline
    let vote_record = &mut ctx.accounts.vote_record;
    vote_record.bounty_id = bounty_id;
    vote_record.claim_id = claim_id;
    vote_record.yes_weight = 0;
    vote_record.no_weight = 0;
    vote_record.deadline = 0;
    vote_record.tallied = false;
    vote_record.bump = ctx.bumps.vote_record;

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64)]
pub struct ClaimOpenBounty<'info> {
    #[account(
        mut,
        seeds = [GLOBAL_SEED],
        bump = global_counter.bump
    )]
    pub global_counter: Account<'info, GlobalCounter>,
    #[account(
        seeds = [BOUNTY_SEED, &bounty_id.to_le_bytes()],
        bump = bounty.bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(
        init,
        payer = claimant,
        space = ClaimState::LEN,
        seeds = [CLAIM_SEED, &global_counter.claim_count.to_le_bytes()],
        bump
    )]
    pub claim: Account<'info, ClaimState>,
    #[account(
        init,
        payer = claimant,
        space = VoteRecord::LEN,
        seeds = [VOTE_SEED, &bounty_id.to_le_bytes(), &global_counter.claim_count.to_le_bytes()],
        bump
    )]
    pub vote_record: Account<'info, VoteRecord>,
    #[account(mut)]
    pub claimant: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn vote_on_claim(
    ctx: Context<VoteOnClaim>,
    _bounty_id: u64,
    _claim_id: u64,
    yes: bool,
) -> Result<()> {
    let bounty = &mut ctx.accounts.bounty;
    require!(
        bounty.status == BountyStatus::Active || bounty.status == BountyStatus::Voting,
        BountyError::NotActive
    );

    // Only the bounty creator can start the Voting phase with the first vote
    if bounty.status == BountyStatus::Active {
        require!(
            bounty.issuer == ctx.accounts.voter.key(),
            BountyError::VotingNotActive
        );
        bounty.status = BountyStatus::Voting;
    }

    let vote_record = &mut ctx.accounts.vote_record;
    require!(!vote_record.tallied, BountyError::AlreadyTallied);

    let participant = &ctx.accounts.participant;
    let weight = participant.contribution;

    let voter_ticket = &mut ctx.accounts.voter_ticket;
    voter_ticket.voter = ctx.accounts.voter.key();
    voter_ticket.bounty_id = _bounty_id;
    voter_ticket.claim_id = _claim_id;
    voter_ticket.weight = weight;
    voter_ticket.voted_yes = yes;
    voter_ticket.bump = ctx.bumps.voter_ticket;

    if yes {
        vote_record.yes_weight = vote_record.yes_weight.checked_add(weight).ok_or(BountyError::MathOverflow)?;
    } else {
        vote_record.no_weight = vote_record.no_weight.checked_add(weight).ok_or(BountyError::MathOverflow)?;
    }

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64, claim_id: u64)]
pub struct VoteOnClaim<'info> {
    #[account(
        mut,
        seeds = [BOUNTY_SEED, &bounty_id.to_le_bytes()],
        bump = bounty.bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(
        mut,
        seeds = [VOTE_SEED, &bounty_id.to_le_bytes(), &claim_id.to_le_bytes()],
        bump = vote_record.bump
    )]
    pub vote_record: Account<'info, VoteRecord>,
    #[account(
        seeds = [PARTICIPANT_SEED, &bounty_id.to_le_bytes(), voter.key().as_ref()],
        bump = participant.bump
    )]
    pub participant: Account<'info, Participant>,
    #[account(
        init,
        payer = voter,
        space = VoterTicket::LEN,
        seeds = [VOTER_TICKET_SEED, &bounty_id.to_le_bytes(), &claim_id.to_le_bytes(), voter.key().as_ref()],
        bump
    )]
    pub voter_ticket: Account<'info, VoterTicket>,
    #[account(mut)]
    pub voter: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn tally_votes(ctx: Context<TallyVotes>, bounty_id: u64, claim_id: u64) -> Result<()> {
    require!(
        ctx.accounts.bounty.issuer == ctx.accounts.caller.key(),
        BountyError::NotIssuer
    );
    let vote_record = &mut ctx.accounts.vote_record;
    require!(!vote_record.tallied, BountyError::AlreadyTallied);

    vote_record.tallied = true;
    let passed = vote_record.yes_weight > vote_record.no_weight;

    if passed {
        let bounty = &mut ctx.accounts.bounty;
        require!(
            bounty.status == BountyStatus::Active || bounty.status == BountyStatus::Voting,
            BountyError::NotActive
        );

        let claim = &mut ctx.accounts.claim;
        require!(claim.bounty_id == bounty_id && claim.id == claim_id, BountyError::InvalidClaim);

        let total_amount = bounty.amount;
        let fee = total_amount
            .checked_mul(FEE_BPS)
            .ok_or(BountyError::MathOverflow)?
            .checked_div(BPS_DENOMINATOR)
            .ok_or(BountyError::MathOverflow)?;
        let net_payout = total_amount.checked_sub(fee).ok_or(BountyError::MathOverflow)?;

        bounty.status = BountyStatus::Accepted;
        bounty.claimer = claim.claimant;
        bounty.accepted_claim_id = claim_id;
        bounty.amount = 0;
        claim.accepted = true;

        **bounty.to_account_info().try_borrow_mut_lamports()? = bounty
            .to_account_info()
            .lamports()
            .checked_sub(total_amount)
            .ok_or(BountyError::MathOverflow)?;

        **ctx.accounts.claimant.to_account_info().try_borrow_mut_lamports()? = ctx
            .accounts
            .claimant
            .to_account_info()
            .lamports()
            .checked_add(net_payout)
            .ok_or(BountyError::MathOverflow)?;

        **ctx.accounts.treasury.to_account_info().try_borrow_mut_lamports()? = ctx
            .accounts
            .treasury
            .to_account_info()
            .lamports()
            .checked_add(fee)
            .ok_or(BountyError::MathOverflow)?;
    }

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64, claim_id: u64)]
pub struct TallyVotes<'info> {
    #[account(
        mut,
        seeds = [BOUNTY_SEED, &bounty_id.to_le_bytes()],
        bump = bounty.bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(
        mut,
        seeds = [CLAIM_SEED, &claim_id.to_le_bytes()],
        bump = claim.bump
    )]
    pub claim: Account<'info, ClaimState>,
    #[account(
        mut,
        seeds = [VOTE_SEED, &bounty_id.to_le_bytes(), &claim_id.to_le_bytes()],
        bump = vote_record.bump
    )]
    pub vote_record: Account<'info, VoteRecord>,
    /// CHECK: claimant receives payout if approved
    #[account(mut, address = claim.claimant)]
    pub claimant: AccountInfo<'info>,
    /// CHECK: treasury gets fee
    #[account(
        mut,
        seeds = [TREASURY_SEED],
        bump
    )]
    pub treasury: AccountInfo<'info>,
    pub caller: Signer<'info>,
}

pub fn cancel_open_bounty(ctx: Context<CancelOpenBounty>, _bounty_id: u64) -> Result<()> {
    let bounty = &mut ctx.accounts.bounty;
    require!(bounty.issuer == ctx.accounts.issuer.key(), BountyError::NotIssuer);
    require!(bounty.status == BountyStatus::Active, BountyError::NotActive);
    // Issuer can only cancel if no other participants have joined
    require!(bounty.participant_count <= 1, BountyError::CannotCancel);

    let refund = bounty.amount;
    bounty.status = BountyStatus::Cancelled;
    bounty.amount = 0;

    **bounty.to_account_info().try_borrow_mut_lamports()? = bounty
        .to_account_info()
        .lamports()
        .checked_sub(refund)
        .ok_or(BountyError::MathOverflow)?;

    **ctx.accounts.issuer.to_account_info().try_borrow_mut_lamports()? = ctx
        .accounts
        .issuer
        .to_account_info()
        .lamports()
        .checked_add(refund)
        .ok_or(BountyError::MathOverflow)?;

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64)]
pub struct CancelOpenBounty<'info> {
    #[account(
        mut,
        seeds = [BOUNTY_SEED, &bounty_id.to_le_bytes()],
        bump = bounty.bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(mut)]
    pub issuer: Signer<'info>,
}

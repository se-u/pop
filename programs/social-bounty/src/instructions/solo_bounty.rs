use anchor_lang::prelude::*;
use anchor_lang::system_program;
use crate::constants::*;
use crate::errors::BountyError;
use crate::state::*;

pub fn initialize_global(ctx: Context<InitializeGlobal>) -> Result<()> {
    let global = &mut ctx.accounts.global_counter;
    global.authority = ctx.accounts.authority.key();
    global.bounty_count = 0;
    global.claim_count = 0;
    global.treasury_fee_bps = FEE_BPS;
    global.bump = ctx.bumps.global_counter;
    Ok(())
}

#[derive(Accounts)]
pub struct InitializeGlobal<'info> {
    #[account(
        init,
        payer = authority,
        space = GlobalCounter::LEN,
        seeds = [GLOBAL_SEED],
        bump
    )]
    pub global_counter: Account<'info, GlobalCounter>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn create_solo_bounty(
    ctx: Context<CreateSoloBounty>,
    name: String,
    description: String,
    amount: u64,
) -> Result<()> {
    require!(amount >= MIN_BOUNTY_LAMPORTS, BountyError::AmountTooLow);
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
    bounty.amount = amount;
    bounty.bounty_type = BountyType::Solo;
    bounty.status = BountyStatus::Active;
    bounty.claimer = Pubkey::default();
    bounty.accepted_claim_id = 0;
    bounty.participant_count = 0;
    bounty.created_at = Clock::get()?.unix_timestamp;
    bounty.bump = ctx.bumps.bounty;

    // Escrow transfer lamports from issuer to bounty PDA
    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.issuer.to_account_info(),
                to: ctx.accounts.bounty.to_account_info(),
            },
        ),
        amount,
    )?;

    Ok(())
}

#[derive(Accounts)]
pub struct CreateSoloBounty<'info> {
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
    #[account(mut)]
    pub issuer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn claim_solo_bounty(
    ctx: Context<ClaimSoloBounty>,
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

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64)]
pub struct ClaimSoloBounty<'info> {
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
    #[account(mut)]
    pub claimant: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn accept_solo_claim(ctx: Context<AcceptSoloClaim>, bounty_id: u64, claim_id: u64) -> Result<()> {
    let bounty = &mut ctx.accounts.bounty;
    require!(bounty.issuer == ctx.accounts.issuer.key(), BountyError::NotIssuer);
    require!(bounty.status == BountyStatus::Active, BountyError::NotActive);

    let claim = &mut ctx.accounts.claim;
    require!(claim.bounty_id == bounty_id && claim.id == claim_id, BountyError::InvalidClaim);

    // Calculate fee (2.5%) and net claimant amount
    let total_amount = bounty.amount;
    let fee = total_amount
        .checked_mul(FEE_BPS)
        .ok_or(BountyError::MathOverflow)?
        .checked_div(BPS_DENOMINATOR)
        .ok_or(BountyError::MathOverflow)?;
    let net_claimant_amount = total_amount.checked_sub(fee).ok_or(BountyError::MathOverflow)?;

    bounty.status = BountyStatus::Accepted;
    bounty.claimer = claim.claimant;
    bounty.accepted_claim_id = claim_id;
    bounty.amount = 0;
    claim.accepted = true;

    // Transfer from bounty PDA to claimant and treasury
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
        .checked_add(net_claimant_amount)
        .ok_or(BountyError::MathOverflow)?;

    **ctx.accounts.treasury.to_account_info().try_borrow_mut_lamports()? = ctx
        .accounts
        .treasury
        .to_account_info()
        .lamports()
        .checked_add(fee)
        .ok_or(BountyError::MathOverflow)?;

    Ok(())
}

#[derive(Accounts)]
#[instruction(bounty_id: u64, claim_id: u64)]
pub struct AcceptSoloClaim<'info> {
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
    /// CHECK: claimant receiving payout
    #[account(mut, address = claim.claimant)]
    pub claimant: AccountInfo<'info>,
    /// CHECK: treasury receiving protocol fee
    #[account(
        mut,
        seeds = [TREASURY_SEED],
        bump
    )]
    pub treasury: AccountInfo<'info>,
    pub issuer: Signer<'info>,
}

pub fn cancel_solo_bounty(ctx: Context<CancelSoloBounty>, _bounty_id: u64) -> Result<()> {
    let bounty = &mut ctx.accounts.bounty;
    require!(bounty.issuer == ctx.accounts.issuer.key(), BountyError::NotIssuer);
    require!(bounty.status == BountyStatus::Active, BountyError::NotActive);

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
pub struct CancelSoloBounty<'info> {
    #[account(
        mut,
        seeds = [BOUNTY_SEED, &bounty_id.to_le_bytes()],
        bump = bounty.bump
    )]
    pub bounty: Account<'info, BountyState>,
    #[account(mut)]
    pub issuer: Signer<'info>,
}

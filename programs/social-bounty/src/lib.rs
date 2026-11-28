use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;

declare_id!("4WPe9kgns88aReGsY398kFqUTpna2URdijGQgRhnFrgY");

#[program]
pub mod social_bounty {
    use super::*;

    pub fn initialize_global(ctx: Context<InitializeGlobal>) -> Result<()> {
        instructions::solo_bounty::initialize_global(ctx)
    }

    pub fn create_solo_bounty(
        ctx: Context<CreateSoloBounty>,
        name: String,
        description: String,
        amount: u64,
    ) -> Result<()> {
        instructions::solo_bounty::create_solo_bounty(ctx, name, description, amount)
    }

    pub fn claim_solo_bounty(
        ctx: Context<ClaimSoloBounty>,
        bounty_id: u64,
        name: String,
        uri: String,
    ) -> Result<()> {
        instructions::solo_bounty::claim_solo_bounty(ctx, bounty_id, name, uri)
    }

    pub fn accept_solo_claim(
        ctx: Context<AcceptSoloClaim>,
        bounty_id: u64,
        claim_id: u64,
    ) -> Result<()> {
        instructions::solo_bounty::accept_solo_claim(ctx, bounty_id, claim_id)
    }

    pub fn cancel_solo_bounty(
        ctx: Context<CancelSoloBounty>,
        bounty_id: u64,
    ) -> Result<()> {
        instructions::solo_bounty::cancel_solo_bounty(ctx, bounty_id)
    }

    pub fn create_open_bounty(
        ctx: Context<CreateOpenBounty>,
        name: String,
        description: String,
        initial_amount: u64,
    ) -> Result<()> {
        instructions::open_bounty::create_open_bounty(ctx, name, description, initial_amount)
    }

    pub fn join_open_bounty(
        ctx: Context<JoinOpenBounty>,
        bounty_id: u64,
        amount: u64,
    ) -> Result<()> {
        instructions::open_bounty::join_open_bounty(ctx, bounty_id, amount)
    }

    pub fn claim_open_bounty(
        ctx: Context<ClaimOpenBounty>,
        bounty_id: u64,
        name: String,
        uri: String,
    ) -> Result<()> {
        instructions::open_bounty::claim_open_bounty(ctx, bounty_id, name, uri)
    }

    pub fn vote_on_claim(
        ctx: Context<VoteOnClaim>,
        bounty_id: u64,
        claim_id: u64,
        yes: bool,
    ) -> Result<()> {
        instructions::open_bounty::vote_on_claim(ctx, bounty_id, claim_id, yes)
    }

    pub fn tally_votes(
        ctx: Context<TallyVotes>,
        bounty_id: u64,
        claim_id: u64,
    ) -> Result<()> {
        instructions::open_bounty::tally_votes(ctx, bounty_id, claim_id)
    }

    pub fn cancel_open_bounty(
        ctx: Context<CancelOpenBounty>,
        bounty_id: u64,
    ) -> Result<()> {
        instructions::open_bounty::cancel_open_bounty(ctx, bounty_id)
    }
}

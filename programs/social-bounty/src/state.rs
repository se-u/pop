use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum BountyType {
    Solo,
    Open,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum BountyStatus {
    Active,
    Accepted,
    Cancelled,
    Voting,
}

#[account]
pub struct GlobalCounter {
    pub authority: Pubkey,
    pub bounty_count: u64,
    pub claim_count: u64,
    pub treasury_fee_bps: u64,
    pub bump: u8,
}

impl GlobalCounter {
    pub const LEN: usize = 8 + 32 + 8 + 8 + 8 + 1;
}

#[account]
pub struct BountyState {
    pub id: u64,
    pub issuer: Pubkey,
    pub name: String,
    pub description: String,
    pub amount: u64,
    pub bounty_type: BountyType,
    pub status: BountyStatus,
    pub claimer: Pubkey,
    pub accepted_claim_id: u64,
    pub participant_count: u32,
    pub created_at: i64,
    pub bump: u8,
}

impl BountyState {
    // 8 disc + 8 id + 32 issuer + (4+64) name + (4+256) desc + 8 amount + 1 type + 1 status + 32 claimer + 8 claim_id + 4 part_count + 8 time + 1 bump
    pub const MAX_NAME_LEN: usize = 64;
    pub const MAX_DESC_LEN: usize = 256;
    pub const LEN: usize = 8 + 8 + 32 + (4 + Self::MAX_NAME_LEN) + (4 + Self::MAX_DESC_LEN) + 8 + 1 + 1 + 32 + 8 + 4 + 8 + 1;
}

#[account]
pub struct ClaimState {
    pub id: u64,
    pub bounty_id: u64,
    pub claimant: Pubkey,
    pub name: String,
    pub uri: String,
    pub accepted: bool,
    pub created_at: i64,
    pub bump: u8,
}

impl ClaimState {
    pub const MAX_NAME_LEN: usize = 64;
    pub const MAX_URI_LEN: usize = 200;
    pub const LEN: usize = 8 + 8 + 8 + 32 + (4 + Self::MAX_NAME_LEN) + (4 + Self::MAX_URI_LEN) + 1 + 8 + 1;
}

#[account]
pub struct VoteRecord {
    pub bounty_id: u64,
    pub claim_id: u64,
    pub yes_weight: u64,
    pub no_weight: u64,
    pub deadline: i64,
    pub tallied: bool,
    pub bump: u8,
}

impl VoteRecord {
    pub const LEN: usize = 8 + 8 + 8 + 8 + 8 + 8 + 1 + 1;
}

#[account]
pub struct VoterTicket {
    pub voter: Pubkey,
    pub bounty_id: u64,
    pub claim_id: u64,
    pub weight: u64,
    pub voted_yes: bool,
    pub bump: u8,
}

impl VoterTicket {
    pub const LEN: usize = 8 + 32 + 8 + 8 + 8 + 1 + 1;
}

#[account]
pub struct Participant {
    pub bounty_id: u64,
    pub user: Pubkey,
    pub contribution: u64,
    pub index: u32,
    pub refunded: bool,
    pub bump: u8,
}

impl Participant {
    pub const LEN: usize = 8 + 8 + 32 + 8 + 4 + 1 + 1;
}

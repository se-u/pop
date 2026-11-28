pub const FEE_BPS: u64 = 250; // 2.5%
pub const BPS_DENOMINATOR: u64 = 10_000;
pub const MAX_PARTICIPANTS: usize = 150;
pub const DEFAULT_VOTING_PERIOD: i64 = 2 * 24 * 60 * 60; // 2 days in seconds
pub const MIN_BOUNTY_LAMPORTS: u64 = 10_000_000; // 0.01 SOL
pub const MIN_CONTRIBUTION_LAMPORTS: u64 = 1_000_000; // 0.001 SOL

pub const GLOBAL_SEED: &[u8] = b"global";
pub const BOUNTY_SEED: &[u8] = b"bounty";
pub const CLAIM_SEED: &[u8] = b"claim";
pub const VOTE_SEED: &[u8] = b"vote";
pub const VOTER_TICKET_SEED: &[u8] = b"voter";
pub const PARTICIPANT_SEED: &[u8] = b"participant";
pub const TREASURY_SEED: &[u8] = b"treasury";

use anchor_lang::prelude::*;

#[error_code]
pub enum BountyError {
    #[msg("Unauthorized: caller is not the bounty issuer")]
    NotIssuer,
    #[msg("Bounty is not active")]
    NotActive,
    #[msg("Bounty amount must be at least minimum lamports")]
    AmountTooLow,
    #[msg("Claim is not valid or not found")]
    InvalidClaim,
    #[msg("Bounty already has an accepted claim")]
    AlreadyClaimed,
    #[msg("Max participants reached for open bounty")]
    MaxParticipantsReached,
    #[msg("Voting period is not active")]
    VotingNotActive,
    #[msg("Voting deadline has already passed")]
    VotingDeadlinePassed,
    #[msg("Voting deadline has not passed yet")]
    VotingDeadlineNotPassed,
    #[msg("Voter already voted on this claim")]
    AlreadyVoted,
    #[msg("Voter is not an open bounty participant")]
    NotParticipant,
    #[msg("Claim was already tallied")]
    AlreadyTallied,
    #[msg("Bounty cannot be cancelled with active votes or claims")]
    CannotCancel,
    #[msg("Zero or invalid withdrawal amount")]
    NoFundsToWithdraw,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Name or description exceeds max allowed length")]
    TextTooLong,
}

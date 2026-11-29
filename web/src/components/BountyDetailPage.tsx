import React, { useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { ActivityItem, BountyItem, ClaimItem, CommentItem, SOL_USD_PRICE } from "../types/bounty";
import { RevealImage } from "./RevealImage";
import {
  ActivityArrowsIcon,
  ArrowLeftIcon,
  ChatBubbleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  ExternalLinkArrow,
  PopLogo,
  ShareIcon,
  ShieldCheckIcon,
  SolanaMark,
  UsersIcon,
} from "./Icons";
import { ClaimDetailModal } from "./ClaimDetailModal";
import { ActivityListSkeleton, CommentsListSkeleton, Skeleton } from "./Skeletons";
import {
  AddressIdenticon,
  ClaimsComparisonChartCard,
  CopyAddressButton,
  VotingActivityPanel,
  VotingStatusPieCard,
  formatSolCompact,
} from "./BountyVotingPanels";
import {
  deriveFallbackActivities,
  fetchBountyFeed,
  postBountyCommentOnChain,
} from "../utils/bountyProgram";

interface BountyDetailPageProps {
  bounty: BountyItem;
  connected: boolean;
  walletPubkey: string | null;
  txBusy: boolean;
  onBack: () => void;
  onSubmitClaimClick: (bounty: BountyItem) => void;
  onBoostClick: (bountyId: number, amountSol: number) => void;
  onVote: (bountyId: number, claimId: number, yes: boolean) => void;
  onAcceptSoloClaim: (bountyId: number, claimId: number, claimantPubkey: string) => void;
  onTallyVotes: (bountyId: number, claimId: number, claimantPubkey: string) => void;
  onCancelBounty: (bountyId: number, bountyType: "Solo" | "Open") => void;
  showToast: (msg: string) => void;
}

const BOOST_PRESETS = [0.05, 0.1, 0.25, 0.5] as const;

export function BountyDetailPage({
  bounty,
  connected,
  walletPubkey,
  txBusy,
  onBack,
  onSubmitClaimClick,
  onBoostClick,
  onVote,
  onAcceptSoloClaim,
  onTallyVotes,
  onCancelBounty,
  showToast,
}: BountyDetailPageProps) {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [selectedClaimForDetail, setSelectedClaimForDetail] = useState<ClaimItem | null>(null);
  const [contributorsOpen, setContributorsOpen] = useState(true);
  const [activityOpen, setActivityOpen] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(true);
  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    deriveFallbackActivities(bounty)
  );
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [commentInput, setCommentInput] = useState("");
  const [replyTarget, setReplyTarget] = useState<CommentItem | null>(null);
  const [postingComment, setPostingComment] = useState(false);
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const defaultVotingClaimId = useMemo(() => {
    if (bounty.claims.length === 0) return null;
    const accepted = bounty.claims.find((c) => c.accepted || c.id === bounty.acceptedClaimId);
    if (accepted) return accepted.id;
    const sorted = [...bounty.claims].sort(
      (a, z) => z.yesSol - a.yesSol || z.id - a.id
    );
    return sorted[0].id;
  }, [bounty.claims, bounty.acceptedClaimId]);

  const [hoveredClaimId, setHoveredClaimId] = useState<number | null>(null);
  const [boostInput, setBoostInput] = useState("0.1");

  const parsedBoostAmount = Number(boostInput);
  const isValidBoostAmount =
    Number.isFinite(parsedBoostAmount) && parsedBoostAmount >= 0.001;

  useEffect(() => {
    setHoveredClaimId(null);
    setBoostInput("0.1");
    setCommentInput("");
    setReplyTarget(null);
  }, [bounty.id]);

  useEffect(() => {
    let active = true;
    setLoadingFeed(true);
    setActivities(deriveFallbackActivities(bounty));
    setComments([]);
    fetchBountyFeed(connection, bounty)
      .then((feed) => {
        if (!active) return;
        setActivities(feed.activities);
        setComments(feed.comments);
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });
    return () => {
      active = false;
    };
  }, [connection, bounty]);

  const handleStartReply = (comment: CommentItem) => {
    setReplyTarget(comment);
    requestAnimationFrame(() => {
      commentTextareaRef.current?.focus();
    });
  };

  const commentThreads = useMemo(() => {
    const byId = new Map(comments.map((c) => [c.id, c]));
    const resolveRootId = (comment: CommentItem): string | null => {
      let current: CommentItem | undefined = comment;
      const visited = new Set<string>([comment.id]);
      let rootId: string | null = null;
      while (current?.replyTo) {
        const parent = byId.get(current.replyTo);
        if (!parent || visited.has(parent.id)) break;
        visited.add(parent.id);
        rootId = parent.id;
        current = parent;
      }
      return rootId;
    };

    const topLevel: CommentItem[] = [];
    const repliesByRoot = new Map<string, CommentItem[]>();

    for (const comment of comments) {
      const rootId = resolveRootId(comment);
      if (!rootId) {
        topLevel.push(comment);
      } else {
        const existing = repliesByRoot.get(rootId) ?? [];
        existing.push(comment);
        repliesByRoot.set(rootId, existing);
      }
    }

    topLevel.sort((a, z) => z.timestamp - a.timestamp);
    for (const list of repliesByRoot.values()) {
      list.sort((a, z) => a.timestamp - z.timestamp);
    }

    return { byId, topLevel, repliesByRoot };
  }, [comments]);

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connected || !wallet.publicKey) {
      showToast("Connect your wallet to post an on-chain comment.");
      return;
    }
    const trimmed = commentInput.trim();
    if (!trimmed) {
      showToast("Write a comment before posting.");
      return;
    }
    setPostingComment(true);
    try {
      const posted = await postBountyCommentOnChain(connection, wallet, {
        bountyId: bounty.id,
        bountyPda: bounty.pda,
        text: trimmed,
        ...(replyTarget ? { replyTo: replyTarget.id } : {}),
      });
      setComments((prev) => [posted, ...prev]);
      setCommentInput("");
      setReplyTarget(null);
      showToast(
        replyTarget
          ? "Reply recorded on-chain via SPL Memo."
          : "Comment recorded on-chain via SPL Memo."
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to post on-chain comment.";
      showToast(message);
    } finally {
      setPostingComment(false);
    }
  };

  const isIssuer = Boolean(walletPubkey && walletPubkey === bounty.issuerPubkey);
  const isContributor = Boolean(
    walletPubkey && bounty.contributorPubkeys.includes(walletPubkey)
  );
  const activeVotingClaim = useMemo(() => {
    if (bounty.type !== "Open" || bounty.claims.length === 0) return null;
    const targetId = hoveredClaimId ?? defaultVotingClaimId;
    return bounty.claims.find((c) => c.id === targetId) || bounty.claims[0];
  }, [bounty.type, bounty.claims, hoveredClaimId, defaultVotingClaimId]);
  const canCancel =
    isIssuer &&
    (bounty.status === "Active" || bounty.status === "Voting") &&
    (bounty.type === "Solo" || (bounty.contributorsCount || 1) <= 1);
  const isActionable = bounty.status === "Active" || bounty.status === "Voting";

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast("Bounty link copied to clipboard!");
    } else {
      showToast("Link ready to share!");
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {selectedClaimForDetail && (
        <ClaimDetailModal
          claim={selectedClaimForDetail}
          onClose={() => setSelectedClaimForDetail(null)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral2 hover:text-white skeuo-btn-dark px-4 py-2 rounded-full"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          <span>Back to All Bounties</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            onClick={onBack}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter") onBack();
            }}
            className="inline-flex items-center px-2.5 py-0.5 rounded-full skeuo-btn-yellow cursor-pointer"
            title="Back to All Bounties"
          >
            <PopLogo className="h-6 w-auto" />
          </span>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 text-xs text-neutral2 hover:text-white skeuo-btn-dark px-3 py-1.5 rounded-full"
            title="Share Bounty"
          >
            <ShareIcon className="w-3 h-3" />
            <span>Share</span>
          </button>

          <span className="text-[11px] font-mono px-3 py-1 rounded-full skeuo-well text-neutral3">
            Bounty #{bounty.id}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="skeuo-card rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-mono px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-neutral2">
                  {bounty.type} · {bounty.category}
                </span>

                <span className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-neutral1">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      bounty.status === "Voting"
                        ? "bg-pop-orange"
                        : bounty.status === "Completed"
                        ? "bg-pop-cyan"
                        : bounty.status === "Cancelled"
                        ? "bg-neutral3"
                        : "bg-pop-yellow"
                    }`}
                  />
                  {bounty.status}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-neutral2 font-mono">
                {bounty.deadline && (
                  <span className="inline-flex items-center gap-1.5 skeuo-well px-2.5 py-1 rounded-md">
                    <ClockIcon className="w-3.5 h-3.5 text-warning" />
                    <span>{bounty.deadline}</span>
                  </span>
                )}
                {bounty.type === "Open" && bounty.contributorsCount !== undefined && (
                  <span className="inline-flex items-center gap-1.5 skeuo-well px-2.5 py-1 rounded-md">
                    <UsersIcon className="w-3.5 h-3.5 text-pools-green" />
                    <span>{bounty.contributorsCount} funders</span>
                  </span>
                )}
              </div>
            </div>

            <h1 className="font-display font-bold text-2xl sm:text-3xl text-white tracking-tight leading-tight">
              {bounty.name}
            </h1>
          </div>

          <div className="skeuo-card rounded-2xl p-6 sm:p-7 space-y-4">
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <span>Description</span>
            </h2>
            <p className="text-neutral2 text-sm leading-relaxed whitespace-pre-line">
              {bounty.description || "No additional written requirements provided."}
            </p>

            <div className="pt-4 border-t border-surface3-solid flex flex-wrap gap-4 text-xs font-mono text-neutral3">
              <div className="flex items-center gap-1.5">
                <ShieldCheckIcon className="w-4 h-4 text-pools-green" />
                <span>Non-custodial Solana Escrow</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircleIcon className="w-4 h-4 text-pools-green" />
                <span>2.5% Protocol Fee on automated payout</span>
              </div>
            </div>
          </div>

          <div className="skeuo-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setContributorsOpen((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-mono font-semibold text-white">
                <UsersIcon className="w-4 h-4 text-pools-green" />
                <span>
                  {bounty.contributors.length}{" "}
                  {bounty.contributors.length === 1 ? "contributor" : "contributors"}
                </span>
              </div>
              <ChevronDownIcon
                className={`w-4 h-4 text-neutral2 transition-transform ${
                  contributorsOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {contributorsOpen && (
              <div className="border-t border-surface3-solid divide-y divide-surface3-solid/70 text-xs font-mono bg-[#141414]">
                {bounty.contributors.map((contributor) => (
                  <div
                    key={`${contributor.userPubkey}-${contributor.index}`}
                    className="px-5 py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CopyAddressButton
                        pubkey={contributor.userPubkey}
                        onCopied={showToast}
                      />
                      <AddressIdenticon address={contributor.userPubkey} />
                      <span
                        className="text-white truncate"
                        title={contributor.userPubkey}
                      >
                        {contributor.user}
                      </span>
                      {contributor.userPubkey === bounty.issuerPubkey && (
                        <span className="text-neutral3">(issuer)</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-neutral2">
                        {formatSolCompact(contributor.contributionSol)} SOL
                      </span>
                      {contributor.refunded && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface1 border border-surface3-solid text-neutral3">
                          refunded
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="skeuo-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setActivityOpen((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-mono font-semibold text-white">
                <ActivityArrowsIcon className="w-4 h-4 text-pop-cyan" />
                {loadingFeed ? (
                  <Skeleton className="h-4 w-28 rounded" />
                ) : (
                  <span>
                    {activities.length}{" "}
                    {activities.length === 1 ? "transaction" : "transactions"}
                  </span>
                )}
              </div>
              <ChevronDownIcon
                className={`w-4 h-4 text-neutral2 transition-transform ${
                  activityOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {activityOpen &&
              (loadingFeed ? (
                <ActivityListSkeleton rows={3} />
              ) : (
                <div className="border-t border-surface3-solid divide-y divide-surface3-solid/70 text-xs font-mono bg-[#141414]">
                  {activities.map((activity) => (
                    <div
                      key={activity.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AddressIdenticon address={activity.actorPubkey} />
                        <CopyAddressButton
                          pubkey={activity.actorPubkey}
                          onCopied={showToast}
                        />
                        <span
                          className="text-white truncate"
                          title={activity.actorPubkey}
                        >
                          {activity.actor}
                        </span>
                        {activity.actorPubkey === bounty.issuerPubkey && (
                          <span className="text-neutral3">(issuer)</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="px-2.5 py-0.5 rounded-md skeuo-well text-neutral1 text-[11px]">
                          {activity.action}
                        </span>
                        <span className="text-neutral3">{activity.dateLabel}</span>
                        {activity.txSignature && (
                          <a
                            href={`https://explorer.solana.com/tx/${activity.txSignature}?cluster=devnet`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Inspect transaction on Solana Explorer"
                            className="text-neutral3 hover:text-pop-yellow transition-colors"
                          >
                            <ExternalLinkArrow className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
          </div>

          <div className="skeuo-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setCommentsOpen((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-mono font-semibold text-white">
                <ChatBubbleIcon className="w-4 h-4 text-pop-cyan" />
                {loadingFeed ? (
                  <Skeleton className="h-4 w-24 rounded" />
                ) : (
                  <span>
                    {comments.length}{" "}
                    {comments.length === 1 ? "comment" : "comments"}
                  </span>
                )}
              </div>
              <ChevronDownIcon
                className={`w-4 h-4 text-neutral2 transition-transform ${
                  commentsOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {commentsOpen && (
              <div className="border-t border-surface3-solid bg-[#141414]">
                <form
                  onSubmit={handlePostComment}
                  className="p-4 space-y-2.5 border-b border-surface3-solid/70"
                >
                  {replyTarget && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg skeuo-well border border-pop-cyan/30 text-[11px] font-mono">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-pop-cyan shrink-0">Replying to</span>
                        <span className="text-white font-semibold shrink-0">
                          {replyTarget.author}
                        </span>
                        <span className="text-neutral3 truncate">
                          &ldquo;{replyTarget.text}&rdquo;
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyTarget(null)}
                        className="text-neutral3 hover:text-white shrink-0 px-1"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                  <textarea
                    ref={commentTextareaRef}
                    rows={2}
                    maxLength={280}
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    disabled={postingComment || txBusy}
                    placeholder={
                      !connected
                        ? "Connect wallet to post an on-chain comment..."
                        : replyTarget
                          ? `Reply to ${replyTarget.author} via SPL Memo...`
                          : "Drop an on-chain comment via SPL Memo..."
                    }
                    className="skeuo-well w-full rounded-xl px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-neutral3 focus:outline-none focus:ring-1 focus:ring-pop-yellow/60 resize-none disabled:opacity-60"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-neutral3">
                      {commentInput.length}/280 · ~0.000005 SOL SPL Memo
                    </span>
                    <button
                      type="submit"
                      disabled={postingComment || txBusy || !commentInput.trim()}
                      className="skeuo-btn-yellow px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold text-[#141414] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {postingComment
                        ? "Signing..."
                        : replyTarget
                          ? "Post Reply"
                          : "Post Comment"}
                    </button>
                  </div>
                </form>

                {loadingFeed ? (
                  <CommentsListSkeleton rows={3} />
                ) : comments.length === 0 ? (
                  <div className="px-5 py-6 text-center text-xs font-mono text-neutral3">
                    No on-chain comments yet. Be the first to post via SPL Memo.
                  </div>
                ) : (
                  <div className="divide-y divide-surface3-solid/70 text-xs font-mono">
                    {commentThreads.topLevel.map((comment) => {
                      const replies = commentThreads.repliesByRoot.get(comment.id) ?? [];
                      return (
                        <div key={comment.id} className="px-5 py-3.5 space-y-3">
                          {[comment, ...replies].map((item, idx) => {
                            const isReply = idx > 0;
                            const parentComment = item.replyTo
                              ? commentThreads.byId.get(item.replyTo)
                              : undefined;
                            return (
                              <div
                                key={item.id}
                                className={
                                  isReply
                                    ? "ml-6 pl-3.5 border-l-2 border-pop-cyan/30 space-y-1.5 pt-1"
                                    : "space-y-1.5"
                                }
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <AddressIdenticon address={item.authorPubkey} />
                                    <CopyAddressButton
                                      pubkey={item.authorPubkey}
                                      onCopied={showToast}
                                    />
                                    <span
                                      className="text-white truncate"
                                      title={item.authorPubkey}
                                    >
                                      {item.author}
                                    </span>
                                    {item.authorPubkey === bounty.issuerPubkey && (
                                      <span className="text-neutral3">(issuer)</span>
                                    )}
                                    {isReply && parentComment && (
                                      <span className="text-[11px] text-pop-cyan/80 truncate">
                                        ↳ {parentComment.author}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleStartReply(item)}
                                      className="text-[11px] text-neutral3 hover:text-pop-cyan transition-colors"
                                    >
                                      Reply
                                    </button>
                                    <span
                                      className="text-neutral3"
                                      title={item.dateLabel}
                                    >
                                      {item.timeAgo}
                                    </span>
                                    <a
                                      href={`https://explorer.solana.com/tx/${item.txSignature}?cluster=devnet`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Inspect memo transaction on Solana Explorer"
                                      className="text-neutral3 hover:text-pop-yellow transition-colors"
                                    >
                                      <ExternalLinkArrow className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>

                                <p className="pl-7 text-neutral1 leading-relaxed break-words whitespace-pre-wrap">
                                  {item.text}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <div className="skeuo-card rounded-2xl p-6 space-y-5">
            <div className="skeuo-well rounded-xl p-4">
              <span className="text-[11px] font-mono text-neutral3 uppercase tracking-wider block mb-1.5">
                {bounty.status === "Completed" ? "Escrow Settled" : "Total Escrow Reward"}
              </span>
              <div className="flex items-center gap-2.5">
                <SolanaMark className="w-7 h-7" />
                <span className="font-display font-extrabold text-3xl sm:text-4xl text-pop-yellow">
                  {bounty.amountSol.toFixed(2)}
                </span>
                <span className="text-white font-mono text-lg font-bold">SOL</span>
              </div>
              <p className="text-[11px] text-neutral3 mt-1 font-mono">
                ≈ ${(bounty.amountSol * SOL_USD_PRICE).toFixed(2)} USD (Devnet)
              </p>
            </div>

            <div className="pt-1 space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-neutral3">Bounty Type</span>
                <span className="font-semibold text-white">{bounty.type} DAO</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-neutral3">Issuer / Poster</span>
                <span className="font-mono text-neutral2" title={bounty.issuerPubkey}>
                  {bounty.issuer}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-neutral3">Escrow PDA</span>
                <a
                  href={`https://explorer.solana.com/address/${bounty.pda}?cluster=devnet`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-pop-yellow hover:underline truncate max-w-[140px]"
                  title={bounty.pda}
                >
                  {bounty.pda.slice(0, 6)}...{bounty.pda.slice(-4)}
                </a>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-neutral3">Submitted Claims</span>
                <span className="font-mono font-bold text-white">{bounty.claims.length}</span>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              {isActionable && (
                <button
                  type="button"
                  disabled={txBusy}
                  onClick={() => onSubmitClaimClick(bounty)}
                  className="w-full skeuo-btn-yellow font-brand tracking-wider text-sm py-3.5 rounded-full disabled:opacity-50"
                >
                  Submit Proof of Work
                </button>
              )}

              {bounty.type === "Open" && bounty.status === "Active" && (
                <div className="skeuo-well rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-neutral2 font-semibold uppercase tracking-wider">
                      Boost Bounty
                    </span>
                    <span className="text-neutral3">Min 0.001 SOL</span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {BOOST_PRESETS.map((preset) => {
                      const active = Math.abs(parsedBoostAmount - preset) < 1e-6;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={txBusy}
                          onClick={() => setBoostInput(String(preset))}
                          className={`text-[11px] font-mono font-semibold py-1.5 rounded-lg disabled:opacity-50 ${
                            active
                              ? "skeuo-btn-cyan font-bold"
                              : "skeuo-btn-dark text-neutral2 hover:text-white"
                          }`}
                        >
                          +{preset}
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!connected) {
                        showToast("Connect wallet to boost.");
                        return;
                      }
                      if (!isValidBoostAmount || txBusy) return;
                      onBoostClick(bounty.id, parsedBoostAmount);
                    }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2 skeuo-input rounded-xl px-3 py-2 focus-within:border-pop-cyan/70">
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        inputMode="decimal"
                        aria-label="Custom boost amount in SOL"
                        placeholder="0.10"
                        value={boostInput}
                        disabled={txBusy}
                        onChange={(e) => setBoostInput(e.target.value)}
                        className="w-full bg-transparent text-sm font-mono font-bold text-white placeholder:text-neutral3 focus:outline-none"
                      />
                      <span className="text-[11px] font-mono font-semibold text-pop-cyan shrink-0">
                        SOL
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={isValidBoostAmount ? "text-neutral3" : "text-critical"}>
                        {isValidBoostAmount
                          ? `≈ $${(parsedBoostAmount * SOL_USD_PRICE).toFixed(2)} USD`
                          : "Enter at least 0.001 SOL"}
                      </span>
                      <span className="text-neutral3">Adds voting weight</span>
                    </div>

                    <button
                      type="submit"
                      disabled={txBusy || !isValidBoostAmount}
                      className="w-full skeuo-btn-cyan font-bold text-xs py-2.5 rounded-full disabled:opacity-50"
                    >
                      {txBusy
                        ? "Processing..."
                        : isValidBoostAmount
                        ? `Boost Bounty (+${formatSolCompact(parsedBoostAmount)} SOL)`
                        : "Boost Bounty"}
                    </button>
                  </form>
                </div>
              )}

              {canCancel && (
                <button
                  type="button"
                  disabled={txBusy}
                  onClick={() => onCancelBounty(bounty.id, bounty.type)}
                  className="w-full skeuo-btn-dark text-neutral2 hover:text-white font-semibold text-xs py-2.5 rounded-full disabled:opacity-50"
                >
                  {txBusy ? "Cancelling..." : "Cancel & Refund Escrow"}
                </button>
              )}
            </div>
          </div>

          <div className="skeuo-card rounded-2xl p-5 text-xs space-y-2">
            <h4 className="font-display font-semibold text-white flex items-center gap-1.5">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-pools-green" />
              <span>How Resolution Works</span>
            </h4>
            <p className="text-neutral3 leading-relaxed">
              {bounty.type === "Open"
                ? "Claims are submitted while Active. Once the bounty creator casts the first vote, Voting opens for all funders with no fixed tally deadline. The creator finalizes payout to the chosen claim."
                : "Solo bounties are verified and paid out directly by the original issuer upon approving proof."}
            </p>
          </div>
        </div>
      </div>

      <section className="space-y-4 pt-4 border-t border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display font-bold text-xl text-white tracking-tight">
              Submitted Claims & Evidence
            </h2>
            <span className="text-xs font-mono text-neutral3 skeuo-well px-2.5 py-0.5 rounded-full">
              {bounty.claims.length} {bounty.claims.length === 1 ? "Proof" : "Proofs"}
            </span>
          </div>
          <span className="text-xs text-neutral3">
            On-chain proof submissions & consensus state
          </span>
        </div>

        {bounty.claims.length === 0 ? (
          <div className="skeuo-card rounded-2xl p-8 sm:p-12 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-full skeuo-well flex items-center justify-center text-neutral3">
              <CheckCircleIcon className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-base text-white">
              No Claims Submitted Yet
            </h3>
            <p className="text-xs text-neutral2 max-w-md">
              Be the first hunter to fulfill this bounty challenge! Upload your proof media to Irys Devnet to claim the {bounty.amountSol.toFixed(2)} SOL reward.
            </p>
            {isActionable && (
              <button
                type="button"
                onClick={() => onSubmitClaimClick(bounty)}
                className="mt-2 skeuo-btn-yellow font-bold text-xs uppercase tracking-wider px-6 py-2.5 rounded-full"
              >
                Submit First Proof
              </button>
            )}
          </div>
        ) : (
          <div
            className={
              bounty.type === "Open"
                ? "grid grid-cols-1 lg:grid-cols-[7fr_3fr] gap-6 items-start"
                : "block"
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {bounty.claims.map((claim) => {
                const hasVoted = Boolean(walletPubkey && claim.voterPubkeys.includes(walletPubkey));
                const maxYesSol = Math.max(...bounty.claims.map((c) => c.yesSol), 0);
                const isLeading =
                  bounty.type === "Open" &&
                  bounty.claims.length > 1 &&
                  claim.yesSol > 0 &&
                  claim.yesSol === maxYesSol;
                const isHoveredSync =
                  bounty.type === "Open" && hoveredClaimId === claim.id;

                return (
                  <div
                    key={claim.id}
                    onMouseEnter={() => bounty.type === "Open" && setHoveredClaimId(claim.id)}
                    onMouseLeave={() => bounty.type === "Open" && setHoveredClaimId(null)}
                    className={`skeuo-card skeuo-card-interactive rounded-2xl p-5 flex flex-col justify-between gap-4 group ${
                      isHoveredSync
                        ? "!border-pop-yellow ring-2 ring-pop-yellow/30"
                        : ""
                    }`}
                  >
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div
                      className="w-full sm:w-40 h-40 rounded-xl overflow-hidden skeuo-well shrink-0 relative cursor-pointer"
                      onClick={() => setSelectedClaimForDetail(claim)}
                    >
                      <RevealImage
                        src={claim.coverUrl}
                        metadataUri={claim.uri}
                        alt={claim.name}
                        fallbackAddress={claim.claimantPubkey}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute bottom-2 left-2 z-20 text-[10px] font-mono bg-surface1 border border-surface3-solid px-2 py-0.5 rounded text-neutral2">
                        {claim.accepted ? "Paid Proof" : "Proof Media"}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-neutral3 mb-1.5">
                          <span
                            className="inline-flex items-center gap-1.5 font-mono text-neutral2 min-w-0 truncate"
                            title={claim.claimantPubkey}
                          >
                            <AddressIdenticon address={claim.claimantPubkey} />
                            <span className="truncate">by {claim.claimant}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isLeading && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-pop-yellow/15 text-pop-yellow border border-pop-yellow/40 skeuo-pill">
                                Leading
                              </span>
                            )}
                            <span>{claim.timeAgo}</span>
                          </div>
                        </div>

                        <h3
                          className="font-display font-semibold text-base text-white mb-1 leading-snug cursor-pointer hover:text-pools-green transition-colors"
                          onClick={() => setSelectedClaimForDetail(claim)}
                        >
                          {claim.name}
                        </h3>

                        {claim.description && (
                          <p className="text-xs text-neutral3 line-clamp-2 leading-relaxed mb-2">
                            {claim.description}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedClaimForDetail(claim)}
                          className="text-[11px] font-medium text-pop-yellow hover:underline cursor-pointer"
                        >
                          View Proof & Storage URI →
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-surface3-solid space-y-2.5">
                    {bounty.type === "Open" ? (
                      <div className="flex items-center justify-between pt-1 gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {!claim.tallied && !claim.accepted && isActionable && (
                            <>
                              {!isContributor ? (
                                <span
                                  title="Only funders/contributors of this bounty can vote"
                                  className="skeuo-well text-neutral3 text-[11px] font-mono px-3 py-1 rounded-full"
                                >
                                  Contributors Only
                                </span>
                              ) : bounty.status === "Active" && !isIssuer ? (
                                <span
                                  title="Voting opens once the bounty creator casts the first vote"
                                  className="skeuo-well text-neutral3 text-[11px] font-mono px-3 py-1 rounded-full"
                                >
                                  Wait for Creator Vote
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!connected || txBusy || hasVoted}
                                  onClick={() => onVote(bounty.id, claim.id, true)}
                                  title={
                                    bounty.status === "Active" && isIssuer
                                      ? "Cast first vote to start Voting stage"
                                      : undefined
                                  }
                                  className="skeuo-btn-yellow text-xs font-bold px-4 py-1.5 rounded-full disabled:opacity-50"
                                >
                                  {hasVoted ? "Voted" : bounty.status === "Active" && isIssuer ? "Vote (Start)" : "Vote"}
                                </button>
                              )}
                              {isIssuer && (
                                <button
                                  type="button"
                                  disabled={!connected || txBusy}
                                  onClick={() => onTallyVotes(bounty.id, claim.id, claim.claimantPubkey)}
                                  className="skeuo-btn-cyan text-xs font-bold px-4 py-1.5 rounded-full disabled:opacity-50"
                                >
                                  Finalize & Pay Out
                                </button>
                              )}
                            </>
                          )}
                          <span className="text-xs font-mono text-neutral2">
                            {claim.voterCount} {claim.voterCount === 1 ? "voter" : "voters"} · {claim.yesSol.toFixed(2)} SOL
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedClaimForDetail(claim)}
                          className="text-[11px] font-mono text-neutral3 hover:text-pop-yellow transition-colors"
                        >
                          Claim #{claim.id}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-mono text-neutral3">
                          {claim.accepted ? "Accepted & Paid Out" : "Pending Issuer Approval"}
                        </span>

                        {isIssuer && bounty.status === "Active" && !claim.accepted && (
                          <button
                            type="button"
                            disabled={!connected || txBusy}
                            onClick={() => onAcceptSoloClaim(bounty.id, claim.id, claim.claimantPubkey)}
                            className="skeuo-btn-yellow text-xs font-bold px-4 py-1.5 rounded-full disabled:opacity-50"
                          >
                            {txBusy ? "Paying Out..." : "Accept & Pay Out"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            </div>

            {bounty.type === "Open" && activeVotingClaim && (
              <div className="space-y-4 lg:sticky lg:top-6">
                {bounty.claims.length > 1 ? (
                  <ClaimsComparisonChartCard
                    bounty={bounty}
                    activeClaimId={activeVotingClaim.id}
                    onHoverClaim={setHoveredClaimId}
                    onSelectClaim={setSelectedClaimForDetail}
                  />
                ) : (
                  <VotingStatusPieCard bounty={bounty} claim={activeVotingClaim} />
                )}
                <VotingActivityPanel
                  bounty={bounty}
                  claim={activeVotingClaim}
                  onCopied={showToast}
                  defaultOpen
                />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

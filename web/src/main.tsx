import "./polyfills";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import ReactDOM from "react-dom/client";
import { ConnectionProvider, WalletProvider, useWallet, useConnection } from "@solana/wallet-adapter-react";
import { WalletModalProvider, useWalletModal } from "@solana/wallet-adapter-react-ui";
import "@solana/wallet-adapter-react-ui/styles.css";
import "./index.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/jetbrains-mono/400.css";
import {
  PopLogo,
  SolanaMark,
  ExternalLinkArrow,
  BountyFilledIcon,
  PaidSealIcon,
} from "./components/Icons";
import { NavbarBountySearch } from "./components/NavbarBountySearch";
import { PixelAvatar } from "./components/ClaimPixelArt";
import { RevealImage } from "./components/RevealImage";
import { ArcadeCabinetShell } from "./components/ArcadeCabinetShell";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
  SOL_USD_PRICE,
  BountyCategory,
  BountyItem,
  ClaimItem,
  PayoutItem,
} from "./types/bounty";
import { BountyDetailPage } from "./components/BountyDetailPage";
import { ClaimDetailModal } from "./components/ClaimDetailModal";
import { TransactionShieldModal } from "./components/TransactionShieldModal";
import {
  PollarAuthBridge,
  UnifiedWalletControl,
} from "./components/PollarAuthBridge";
import {
  BountyDetailSkeleton,
  ExploreBountiesSkeleton,
  LatestClaimsSkeleton,
  ProofUploadSkeleton,
  RecentPayoutsSkeleton,
  Skeleton,
} from "./components/Skeletons";
import {
  uploadClaimMetadataToIrysDevnet,
  uploadFileToIrysDevnet,
} from "./utils/irys";
import {
  acceptSoloClaimOnChain,
  boostOpenBountyOnChain,
  cancelBountyOnChain,
  createBountyOnChain,
  fetchOnChainProtocolState,
  submitClaimOnChain,
  tallyVotesOnChain,
  voteOnClaimOnChain,
} from "./utils/bountyProgram";

const DEFAULT_RPC = import.meta.env.VITE_SOLANA_RPC || "https://api.devnet.solana.com";

const CATEGORIES = ["All", "Design", "AI Comic", "Meme", "IRL Challenge", "Dev"] as const;
type CategoryFilter = (typeof CATEGORIES)[number];
type BountyTab = "Active" | "Voting" | "Past";

function formatTxError(err: unknown): string {
  if (err && typeof err === "object") {
    const anyErr = err as Record<string, unknown>;
    if (typeof anyErr.error === "object" && anyErr.error !== null) {
      const anchorErr = anyErr.error as Record<string, unknown>;
      if (typeof anchorErr.errorMessage === "string") return anchorErr.errorMessage;
    }
    if (typeof anyErr.message === "string") return anyErr.message;
  }
  return "Transaction failed";
}

function App() {
  const wallet = useWallet();
  const { publicKey, connected } = wallet;
  const { setVisible: setWalletModalVisible } = useWalletModal();
  const { connection } = useConnection();
  const [bounties, setBounties] = useState<BountyItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [loadingOnChain, setLoadingOnChain] = useState(true);
  const [txBusy, setTxBusy] = useState(false);
  const screenScrollRef = useRef<HTMLDivElement>(null);

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("All");
  const [bountyTab, setBountyTab] = useState<BountyTab>("Active");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBountyId, setSelectedBountyId] = useState<number | null>(null);
  const [selectedClaimForDetail, setSelectedClaimForDetail] = useState<ClaimItem | null>(null);

  const walletPubkey = publicKey ? publicKey.toBase58() : null;
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loadingWalletBalance, setLoadingWalletBalance] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [claimModalBounty, setClaimModalBounty] = useState<BountyItem | null>(null);
  const [claimDrafts, setClaimDrafts] = useState<
    Record<
      number,
      {
        title: string;
        description: string;
        uri: string;
        metadataUri?: string;
        fileName: string;
        isImage: boolean;
        previewUrl: string;
      }
    >
  >({});
  const [isDraggingProof, setIsDraggingProof] = useState(false);
  const [uploadingClaimProof, setUploadingClaimProof] = useState(false);

  const activeClaimDraft = useMemo(() => {
    if (!claimModalBounty) {
      return {
        title: "",
        description: "",
        uri: "",
        metadataUri: undefined,
        fileName: "",
        isImage: false,
        previewUrl: "",
      };
    }
    return (
      claimDrafts[claimModalBounty.id] || {
        title: "",
        description: "",
        uri: "",
        metadataUri: undefined,
        fileName: "",
        isImage: false,
        previewUrl: "",
      }
    );
  }, [claimModalBounty, claimDrafts]);

  const updateActiveClaimDraft = useCallback(
    (
      bountyId: number,
      patch: Partial<{
        title: string;
        description: string;
        uri: string;
        metadataUri?: string;
        fileName: string;
        isImage: boolean;
        previewUrl: string;
      }>
    ) => {
      setClaimDrafts((prev) => {
        const current = prev[bountyId] || {
          title: "",
          description: "",
          uri: "",
          metadataUri: undefined,
          fileName: "",
          isImage: false,
          previewUrl: "",
        };
        return {
          ...prev,
          [bountyId]: { ...current, ...patch },
        };
      });
    },
    []
  );

  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<BountyCategory>("Design");
  const [newDesc, setNewDesc] = useState("");
  const [newAmount, setNewAmount] = useState(0.05);
  const [bountyType, setBountyType] = useState<"Solo" | "Open">("Open");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 5000);
  }, []);

  const refreshOnChain = useCallback(async () => {
    setLoadingOnChain(true);
    try {
      const state = await fetchOnChainProtocolState(connection);
      setBounties(state.bounties);
      setPayouts(state.payouts);
    } catch (err) {
      showToast(`Failed to sync on-chain state: ${formatTxError(err)}`);
    } finally {
      setLoadingOnChain(false);
    }
  }, [connection, showToast]);

  useEffect(() => {
    refreshOnChain();
  }, [refreshOnChain]);

  const uploadProofFile = async (file: File) => {
    if (!claimModalBounty) return;
    if (!file.type.startsWith("image/")) {
      showToast("Only image files are supported (PNG, JPG, GIF, WebP).");
      return;
    }
    const bountyId = claimModalBounty.id;
    const prevPreview = claimDrafts[bountyId]?.previewUrl;
    if (prevPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(prevPreview);
    }
    const isImage = file.type.startsWith("image/");
    const localPreview = isImage ? URL.createObjectURL(file) : "";

    updateActiveClaimDraft(bountyId, {
      fileName: file.name,
      isImage,
      previewUrl: localPreview,
      metadataUri: undefined,
    });

    setUploadingClaimProof(true);
    try {
      const result = await uploadFileToIrysDevnet(wallet, file, DEFAULT_RPC);
      updateActiveClaimDraft(bountyId, {
        uri: result.uri,
        metadataUri: undefined,
        fileName: file.name,
        isImage,
        previewUrl: localPreview || (isImage ? result.gatewayUrl : ""),
      });
      showToast("Proof file uploaded to Irys Devnet!");
    } catch (err) {
      updateActiveClaimDraft(bountyId, {
        previewUrl: "",
        fileName: "",
        isImage: false,
      });
      if (localPreview) URL.revokeObjectURL(localPreview);
      showToast(`Irys upload failed: ${formatTxError(err)}`);
    } finally {
      setUploadingClaimProof(false);
    }
  };

  const handleUploadProofToIrys = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await uploadProofFile(file);
  };

  const handleDropProofFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingProof(false);
    if (uploadingClaimProof) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await uploadProofFile(file);
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      const match = hash.match(/^#bounty-(\d+)$/);
      if (match) {
        setSelectedBountyId(parseInt(match[1], 10));
      } else {
        setSelectedBountyId(null);
      }
    };

    handleHashChange();
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigateToBounty = (id: number) => {
    window.location.hash = `bounty-${id}`;
    setSelectedBountyId(id);
    screenScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateToHome = () => {
    window.location.hash = "";
    setSelectedBountyId(null);
    screenScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const refreshWalletBalance = useCallback(async () => {
    if (!publicKey) {
      setWalletBalance(null);
      setLoadingWalletBalance(false);
      return;
    }
    setLoadingWalletBalance(true);
    try {
      const bal = await connection.getBalance(publicKey, "confirmed");
      setWalletBalance(bal / LAMPORTS_PER_SOL);
    } catch {
      setWalletBalance(null);
    } finally {
      setLoadingWalletBalance(false);
    }
  }, [publicKey, connection]);

  useEffect(() => {
    let subId: number | null = null;
    refreshWalletBalance();

    if (publicKey) {
      subId = connection.onAccountChange(
        publicKey,
        (accountInfo) => {
          setWalletBalance(accountInfo.lamports / LAMPORTS_PER_SOL);
        },
        "confirmed"
      );
    }

    return () => {
      if (subId !== null) {
        connection.removeAccountChangeListener(subId).catch(() => {});
      }
    };
  }, [publicKey, connection, refreshWalletBalance]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (!connected) {
      showToast("Please connect your wallet first to deposit on-chain escrow.");
      return;
    }
    if (newAmount < 0.01) {
      showToast("Minimum bounty reward on-chain is 0.01 SOL.");
      return;
    }

    setTxBusy(true);
    try {
      const res = await createBountyOnChain(connection, wallet, {
        title: newTitle,
        category: newCategory,
        description: newDesc,
        amountSol: Number(newAmount),
        type: bountyType,
      });
      setNewTitle("");
      setNewDesc("");
      setShowCreateModal(false);
      showToast(
        `Bounty #${res.bountyId.toString()} created on-chain! PDA: ${res.bountyPDA.toBase58().slice(0, 8)}...`
      );
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Create failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimModalBounty) return;
    const bountyId = claimModalBounty.id;
    const title = activeClaimDraft.title.trim();
    const description = activeClaimDraft.description.trim();
    const mediaUri = activeClaimDraft.uri.trim();

    if (!title) return;
    if (!connected) {
      showToast("Please connect your wallet to submit proof.");
      return;
    }
    if (!mediaUri && !description) {
      showToast("Upload a proof file or provide a proof description first.");
      return;
    }

    setTxBusy(true);
    try {
      let finalUri = mediaUri;
      if (description) {
        if (activeClaimDraft.metadataUri) {
          finalUri = activeClaimDraft.metadataUri;
        } else {
          const metaRes = await uploadClaimMetadataToIrysDevnet(
            wallet,
            {
              name: title,
              description,
              image: mediaUri,
            },
            DEFAULT_RPC
          );
          finalUri = metaRes.uri;
          updateActiveClaimDraft(bountyId, { metadataUri: finalUri });
        }
      }

      const res = await submitClaimOnChain(connection, wallet, {
        bountyId,
        bountyType: claimModalBounty.type,
        title,
        uri: finalUri,
      });

      setClaimDrafts((prev) => {
        const next = { ...prev };
        delete next[bountyId];
        return next;
      });
      setClaimModalBounty(null);
      showToast(`Claim #${res.claimId.toString()} submitted on-chain!`);
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Submit claim failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const handleVote = async (bountyId: number, claimId: number, yes: boolean) => {
    if (!connected) {
      showToast("Please connect your wallet to vote with your weighted stake.");
      return;
    }

    setTxBusy(true);
    try {
      const sig = await voteOnClaimOnChain(connection, wallet, {
        bountyId,
        claimId,
        yes,
      });
      showToast(`Voted ${yes ? "YES" : "NO"} on-chain! Tx: ${sig.slice(0, 8)}...`);
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Vote failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const handleBoost = async (bountyId: number, amountSol = 0.1) => {
    if (!connected) {
      showToast("Connect wallet to boost.");
      return;
    }
    if (!Number.isFinite(amountSol) || amountSol < 0.001) {
      showToast("Minimum boost contribution is 0.001 SOL.");
      return;
    }

    setTxBusy(true);
    try {
      const sig = await boostOpenBountyOnChain(connection, wallet, bountyId, amountSol);
      showToast(
        `Contributed ${Number(amountSol.toFixed(4))} SOL on-chain to Bounty #${bountyId}! Tx: ${sig.slice(0, 8)}...`
      );
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Boost failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const handleAcceptSoloClaim = async (
    bountyId: number,
    claimId: number,
    claimantPubkey: string
  ) => {
    if (!connected) return;
    setTxBusy(true);
    try {
      const sig = await acceptSoloClaimOnChain(connection, wallet, {
        bountyId,
        claimId,
        claimantPubkey,
      });
      showToast(`Claim #${claimId} accepted & paid out on-chain! Tx: ${sig.slice(0, 8)}...`);
      setSelectedClaimForDetail(null);
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Payout failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const handleTallyVotes = async (
    bountyId: number,
    claimId: number,
    claimantPubkey: string
  ) => {
    if (!connected) return;
    setTxBusy(true);
    try {
      const sig = await tallyVotesOnChain(connection, wallet, {
        bountyId,
        claimId,
        claimantPubkey,
      });
      showToast(`Votes tallied on-chain! Tx: ${sig.slice(0, 8)}...`);
      setSelectedClaimForDetail(null);
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Tally failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const handleCancelBounty = async (bountyId: number, type: "Solo" | "Open") => {
    if (!connected) return;
    setTxBusy(true);
    try {
      const sig = await cancelBountyOnChain(connection, wallet, {
        bountyId,
        bountyType: type,
      });
      showToast(`Bounty #${bountyId} cancelled & escrow refunded! Tx: ${sig.slice(0, 8)}...`);
      await Promise.all([refreshOnChain(), refreshWalletBalance()]);
    } catch (err) {
      showToast(`Cancel failed: ${formatTxError(err)}`);
    } finally {
      setTxBusy(false);
    }
  };

  const latestClaims: ClaimItem[] = useMemo(
    () =>
      bounties
        .flatMap((b) => b.claims)
        .sort((a, z) => z.id - a.id),
    [bounties]
  );

  const bountiesByTab = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = bounties.filter((b) => {
      if (selectedCategory !== "All" && b.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.issuer.toLowerCase().includes(q) ||
        `#${b.id}`.includes(q)
      );
    });
    return {
      Active: base.filter((b) => b.status === "Active"),
      Voting: base.filter((b) => b.status === "Voting"),
      Past: base.filter((b) => b.status === "Completed" || b.status === "Cancelled"),
    };
  }, [bounties, selectedCategory, searchQuery]);

  const filteredBounties = bountiesByTab[bountyTab];

  const activeBounty =
    selectedBountyId !== null
      ? bounties.find((b) => b.id === selectedBountyId)
      : null;

  const activeDetailClaim = selectedClaimForDetail
    ? latestClaims.find((c) => c.id === selectedClaimForDetail.id) || selectedClaimForDetail
    : null;

  const totalEscrowSol = useMemo(
    () => bounties.reduce((sum, b) => sum + b.amountSol, 0),
    [bounties]
  );

  return (
    <>
      <TransactionShieldModal />

      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-surface2 border-2 border-pools-green/60 text-white text-xs px-4 py-3 rounded-xl flex items-center gap-2 max-w-md">
          <span className="w-2 h-2 rounded-full bg-pools-green shrink-0" />
          <span className="break-words">{toastMessage}</span>
        </div>
      )}

      {activeDetailClaim && (
        <ClaimDetailModal
          claim={activeDetailClaim}
          onClose={() => setSelectedClaimForDetail(null)}
          onViewBounty={(bId) => navigateToBounty(bId)}
        />
      )}

      <ArcadeCabinetShell
        scrollRef={screenScrollRef}
        topBarLeft={
          <div
            className="flex items-center gap-2.5 cursor-pointer"
            onClick={navigateToHome}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter") navigateToHome();
            }}
          >
            <div className="px-2 py-0.5 rounded-xl skeuo-btn-yellow flex items-center justify-center shrink-0">
              <PopLogo className="h-6 sm:h-7 w-auto" />
            </div>
            <span className="font-brand text-sm sm:text-base text-white tracking-wider whitespace-nowrap">
              Paid on Proof
            </span>
          </div>
        }
        topBarCenter={
          <NavbarBountySearch
            bounties={bounties}
            loading={loadingOnChain}
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onSelectBounty={navigateToBounty}
          />
        }
        topBarRight={
          <>
            {connected && (
              <button
                type="button"
                disabled={txBusy}
                onClick={() => setShowCreateModal(true)}
                className="skeuo-btn-yellow font-brand text-xs tracking-wider px-3.5 py-1.5 rounded-full disabled:opacity-50 whitespace-nowrap"
              >
                Post Bounty
              </button>
            )}

            <UnifiedWalletControl
              walletBalance={walletBalance}
              loadingWalletBalance={loadingWalletBalance}
              onCopied={showToast}
            />
          </>
        }
      >
        <main className="w-full">
          {selectedBountyId !== null && !activeBounty && loadingOnChain ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <BountyDetailSkeleton />
            </div>
          ) : activeBounty ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <BountyDetailPage
                bounty={activeBounty}
                connected={connected}
                walletPubkey={walletPubkey}
                txBusy={txBusy}
                onBack={navigateToHome}
                onSubmitClaimClick={(b) => {
                  if (!connected) {
                    showToast("Please connect your wallet to submit proof.");
                    return;
                  }
                  setClaimModalBounty(b);
                }}
                onBoostClick={handleBoost}
                onVote={handleVote}
                onAcceptSoloClaim={handleAcceptSoloClaim}
                onTallyVotes={handleTallyVotes}
                onCancelBounty={handleCancelBounty}
                showToast={showToast}
              />
            </div>
          ) : (
            <>
              <section className="relative w-full min-h-[320px] sm:min-h-[370px] flex items-center overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-cover bg-center opacity-45"
                  style={{ backgroundImage: "url('/hero-bg.webp')" }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#111111]/95 via-[#111111]/70 to-[#111111]/25"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[#111111]/60 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-[#111111]/80 to-[#111111]"
                />

                <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 sm:pb-28 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="space-y-4 max-w-2xl">
                    <h1 className="font-display font-bold text-2xl sm:text-4xl text-white tracking-tight leading-tight">
                      Turn Any Challenge Into an On-Chain Bounty
                    </h1>
                    <p className="text-sm sm:text-base text-neutral2 leading-relaxed">
                      Lock SOL in non-custodial escrow, drop media proof via Irys, and let funders vote the winner.
                    </p>

                    {loadingOnChain ? (
                      <div className="inline-grid grid-cols-3 divide-x divide-white/15 pt-2">
                        <div className="pr-5 sm:pr-7 space-y-1.5">
                          <Skeleton className="h-7 w-14 rounded" />
                          <Skeleton className="h-3 w-16 rounded" />
                        </div>
                        <div className="px-5 sm:px-7 space-y-1.5">
                          <Skeleton className="h-7 w-20 rounded" />
                          <Skeleton className="h-3 w-16 rounded" />
                        </div>
                        <div className="pl-5 sm:pl-7 space-y-1.5">
                          <Skeleton className="h-7 w-12 rounded" />
                          <Skeleton className="h-3 w-12 rounded" />
                        </div>
                      </div>
                    ) : (
                      <div className="inline-grid grid-cols-3 divide-x divide-white/15 pt-2">
                        <div className="pr-5 sm:pr-8">
                          <div className="flex items-center gap-2">
                            <BountyFilledIcon className="w-5 h-5 sm:w-6 sm:h-6 text-pop-yellow shrink-0" />
                            <span className="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums leading-none">
                              {bounties.length}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono uppercase tracking-wider text-neutral3 mt-1.5 block">
                            Bounties
                          </span>
                        </div>

                        <div className="px-5 sm:px-8">
                          <div className="flex items-center gap-2">
                            <SolanaMark className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                            <span className="font-display font-bold text-2xl sm:text-3xl text-pop-yellow tabular-nums leading-none">
                              {totalEscrowSol.toFixed(2)}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono uppercase tracking-wider text-neutral3 mt-1.5 block">
                            SOL Pool
                          </span>
                        </div>

                        <div className="pl-5 sm:pl-8">
                          <div className="flex items-center gap-2">
                            <PaidSealIcon className="w-5 h-5 sm:w-6 sm:h-6 text-pop-cyan shrink-0" />
                            <span className="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums leading-none">
                              {payouts.length}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono uppercase tracking-wider text-neutral3 mt-1.5 block">
                            Paid
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start lg:items-end shrink-0">
                    <button
                      type="button"
                      disabled={txBusy}
                      onClick={() => {
                        if (!connected) {
                          setWalletModalVisible(true);
                          return;
                        }
                        setShowCreateModal(true);
                      }}
                      className="skeuo-btn-yellow font-brand text-sm tracking-wider px-6 py-2.5 rounded-full disabled:opacity-50"
                    >
                      {connected ? "Post a Bounty" : "Connect & Post Bounty"}
                    </button>
                  </div>
                </div>
              </section>

              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
                <section className="-mt-16 sm:-mt-20 relative z-10 mb-10">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display font-bold text-lg text-white tracking-tight">
                      Latest Claims & Evidence
                    </h2>
                    <button
                      type="button"
                      disabled={loadingOnChain}
                      onClick={refreshOnChain}
                      title={loadingOnChain ? "Syncing on-chain state" : "Refresh On-Chain"}
                      aria-label="Refresh on-chain state"
                      className="text-neutral2 hover:text-pop-yellow skeuo-btn-dark p-2 rounded-full disabled:opacity-50"
                    >
                      <svg
                        className={`w-3.5 h-3.5 ${loadingOnChain ? "animate-spin text-pop-yellow" : ""}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                        <path d="M21 3v5h-5" />
                      </svg>
                    </button>
                  </div>

            {loadingOnChain ? (
              <LatestClaimsSkeleton />
            ) : latestClaims.length === 0 ? (
              <div className="bg-surface2 border-2 border-surface3-solid rounded-2xl p-6 text-center text-xs text-neutral3 font-mono">
                No claims submitted on-chain yet.
              </div>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-2.5 snap-x snap-mandatory scrollbar-mini-x">
                {latestClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="min-w-[330px] sm:min-w-[400px] max-w-[420px] shrink-0 snap-start skeuo-card skeuo-card-interactive rounded-2xl p-4 flex flex-col sm:flex-row gap-4 group"
                  >
                    <div
                      className="w-full sm:w-36 h-36 rounded-xl overflow-hidden skeuo-well shrink-0 relative cursor-pointer"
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
                    </div>

                    <div className="flex flex-col justify-center flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral3 mb-1.5">
                        <span
                          className="inline-flex items-center gap-1.5 font-mono text-neutral2 min-w-0 truncate"
                          title={claim.claimantPubkey}
                        >
                          <PixelAvatar
                            address={claim.claimantPubkey}
                            className="w-4 h-4 rounded-[4px] border border-white/20 shrink-0"
                          />
                          <span className="truncate">{claim.claimant}</span>
                        </span>
                        <span className="shrink-0">{claim.timeAgo}</span>
                      </div>

                      <h3
                        className="font-display font-semibold text-sm text-white truncate mb-1 cursor-pointer hover:text-pop-yellow transition-colors"
                        onClick={() => setSelectedClaimForDetail(claim)}
                      >
                        {claim.name}
                      </h3>
                      <p
                        className="text-xs text-neutral3 truncate cursor-pointer hover:text-neutral2"
                        onClick={() => navigateToBounty(claim.bountyId)}
                      >
                        for <span className="text-neutral2">{claim.bountyName}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mb-12">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg text-white tracking-tight">
                Recent Payouts
              </h2>
            </div>

            {loadingOnChain ? (
              <RecentPayoutsSkeleton />
            ) : payouts.length === 0 ? (
              <div className="skeuo-card rounded-2xl p-6 text-center text-xs text-neutral3 font-mono">
                No payouts settled on-chain yet.
              </div>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-2.5 snap-x snap-mandatory scrollbar-mini-x">
                {payouts.map((payout) => {
                  const usdValue = (payout.amountSol * SOL_USD_PRICE).toFixed(2);
                  return (
                    <div
                      key={payout.id}
                      className="min-w-[330px] sm:min-w-[400px] max-w-[420px] shrink-0 snap-start skeuo-card skeuo-card-interactive rounded-2xl p-4 flex flex-col sm:flex-row gap-4 group"
                    >
                      <div
                        className="w-full sm:w-36 h-36 rounded-xl overflow-hidden skeuo-well shrink-0 relative cursor-pointer"
                        onClick={() => navigateToBounty(payout.bountyId)}
                      >
                        <RevealImage
                          src={payout.coverUrl}
                          alt={payout.claimName}
                          fallbackAddress={payout.recipientPubkey}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>

                      <div className="flex flex-col justify-between flex-1 min-w-0">
                        <div>
                          <div className="flex items-center justify-end text-xs mb-1">
                            <span className="text-[11px] font-mono text-neutral3">
                              {payout.timeAgo}
                            </span>
                          </div>

                          <h3
                            className="font-display font-semibold text-sm text-white truncate mb-0.5 cursor-pointer hover:text-pop-yellow transition-colors"
                            onClick={() => navigateToBounty(payout.bountyId)}
                          >
                            {payout.claimName}
                          </h3>
                          <p
                            className="text-xs text-neutral3 truncate cursor-pointer hover:text-neutral2"
                            onClick={() => navigateToBounty(payout.bountyId)}
                          >
                            for <span className="text-neutral2">{payout.bountyName}</span>
                          </p>
                        </div>

                        <div className="mt-2.5 skeuo-well rounded-xl px-3 py-2 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <SolanaMark className="w-4 h-4 shrink-0" />
                            <span className="font-mono font-bold text-xs text-pop-yellow">
                              {payout.amountSol.toFixed(2)} SOL
                            </span>
                          </div>
                          <span className="font-mono font-semibold text-xs text-white">
                            ${usdValue} USD
                          </span>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-surface3-solid flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span
                            className="inline-flex items-center gap-1.5 text-neutral3 min-w-0 truncate"
                            title={payout.recipientPubkey}
                          >
                            <PixelAvatar
                              address={payout.recipientPubkey}
                              className="w-4 h-4 rounded-[4px] border border-white/20 shrink-0"
                            />
                            <span className="text-neutral2 truncate">{payout.recipient}</span>
                          </span>
                          {payout.txSignature && (
                            <a
                              href={`https://explorer.solana.com/tx/${payout.txSignature}?cluster=devnet`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-pop-cyan hover:underline shrink-0"
                            >
                              <span>Tx</span>
                              <ExternalLinkArrow className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display font-bold text-xl text-white tracking-tight">
                    Explore Bounties
                  </h2>

                  <div className="inline-flex flex-wrap items-center gap-1 skeuo-well p-1 rounded-2xl sm:rounded-full">
                    {(
                      [
                        { key: "Active" as const, label: "Active" },
                        { key: "Voting" as const, label: "Voting in Progress" },
                        { key: "Past" as const, label: "Past" },
                      ] as const
                    ).map((tab) => {
                      const active = bountyTab === tab.key;
                      const count = bountiesByTab[tab.key].length;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setBountyTab(tab.key)}
                          className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full transition-all ${
                            active
                              ? "skeuo-btn-yellow font-brand tracking-wide"
                              : "text-neutral2 hover:text-white hover:bg-white/[0.04] font-medium"
                          }`}
                        >
                          <span>{tab.label}</span>
                          {!loadingOnChain && (
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                                active
                                  ? "bg-pop-black/15 text-pop-black font-bold"
                                  : "bg-white/[0.06] text-neutral3"
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`text-xs px-4 py-1.5 rounded-full whitespace-nowrap font-medium ${
                          active
                            ? "skeuo-btn-yellow font-brand tracking-wider"
                            : "skeuo-btn-dark text-neutral2 hover:text-white"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {loadingOnChain ? (
              <ExploreBountiesSkeleton />
            ) : filteredBounties.length === 0 ? (
              <div className="skeuo-card rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-3">
                <p className="font-display font-bold text-base text-white">
                  {searchQuery.trim()
                    ? `No ${bountyTab.toLowerCase()} bounties match "${searchQuery.trim()}"`
                    : bountyTab === "Voting"
                    ? "No bounties voting in progress"
                    : bountyTab === "Past"
                    ? "No past bounties yet"
                    : "No active bounties right now"}
                </p>
                <p className="text-xs text-neutral3 max-w-sm">
                  {searchQuery.trim()
                    ? "Try a different keyword or clear the search filter."
                    : bountyTab === "Voting"
                    ? "Open bounties move here once their creator casts the first vote."
                    : bountyTab === "Past"
                    ? "Settled and cancelled bounties will appear here."
                    : "Create a bounty on Solana Devnet to lock SOL in an escrow PDA and test proof submissions."}
                </p>
                {searchQuery.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="skeuo-btn-dark text-white text-xs font-semibold px-5 py-2 rounded-full"
                  >
                    Clear Search
                  </button>
                ) : bountyTab === "Active" ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!connected) {
                        setWalletModalVisible(true);
                        return;
                      }
                      setShowCreateModal(true);
                    }}
                    className="skeuo-btn-yellow font-brand text-sm tracking-wider px-5 py-2 rounded-full"
                  >
                    Post Bounty
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredBounties.map((b) => (
                  <article
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigateToBounty(b.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigateToBounty(b.id);
                      }
                    }}
                    className="skeuo-card skeuo-card-interactive rounded-2xl p-5 flex flex-col justify-between gap-4 group cursor-pointer text-left"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-neutral2">
                            {b.type} · {b.category}
                          </span>

                          {b.status === "Cancelled" && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral3">
                              <span className="w-1.5 h-1.5 rounded-full bg-neutral3" />
                              Cancelled
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col items-end shrink-0">
                          <div className="flex items-center gap-1.5 font-mono font-bold text-xs skeuo-well text-pop-yellow px-2.5 py-1 rounded-full border border-pop-yellow/40">
                            <SolanaMark className="w-3.5 h-3.5" />
                            <span>{b.amountSol.toFixed(2)} SOL</span>
                          </div>
                          <span className="text-[10px] font-mono text-neutral3 mt-1">
                            ≈ ${(b.amountSol * SOL_USD_PRICE).toFixed(0)} USD
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display font-bold text-base text-white group-hover:text-pop-yellow transition-colors leading-snug mb-1.5 line-clamp-2">
                          {b.name}
                        </h3>
                        <p className="text-xs text-neutral2 line-clamp-3 leading-relaxed">
                          {b.description || "No additional written requirements provided."}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-surface3-solid flex items-center justify-between text-xs text-neutral3 font-mono">
                      <span>
                        {b.claims.length} {b.claims.length === 1 ? "claim" : "claims"}
                      </span>
                      <div className="flex items-center gap-2">
                        {b.contributorsCount !== undefined && (
                          <span>{b.contributorsCount} funders</span>
                        )}
                        {b.deadline && (
                          <span className="text-neutral2">{b.deadline}</span>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
              </div>
            </>
          )}
        </main>
      </ArcadeCabinetShell>

      {claimModalBounty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
          <div className="skeuo-card rounded-2xl p-6 max-w-[520px] w-full relative max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-bold text-base text-white">
                  Submit Claim Proof On-Chain
                </h3>
                <p className="text-xs text-neutral3 truncate">
                  for "{claimModalBounty.name}"
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClaimModalBounty(null)}
                className="text-neutral3 hover:text-white text-xs px-2 py-1 rounded"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSubmitClaim} className="flex flex-col gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral2 uppercase tracking-wider mb-1">
                  Proof Title (max 64 chars)
                </label>
                <input
                  type="text"
                  required
                  maxLength={64}
                  placeholder="e.g. Captured high-res photo at SF office"
                  value={activeClaimDraft.title}
                  onChange={(e) =>
                    updateActiveClaimDraft(claimModalBounty.id, {
                      title: e.target.value,
                      metadataUri: undefined,
                    })
                  }
                  className="w-full skeuo-input rounded-xl px-3.5 py-2.5 text-sm text-neutral1 focus:outline-none focus:border-pools-green/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral2 uppercase tracking-wider mb-1">
                  Deliverables & Proof Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Explain how you fulfilled this challenge, key deliverables, or verification notes..."
                  value={activeClaimDraft.description}
                  onChange={(e) =>
                    updateActiveClaimDraft(claimModalBounty.id, {
                      description: e.target.value,
                      metadataUri: undefined,
                    })
                  }
                  className="w-full skeuo-input rounded-xl px-3.5 py-2.5 text-sm text-neutral1 placeholder:text-neutral3 focus:outline-none focus:border-pools-green/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral2 uppercase tracking-wider mb-1">
                  Proof Media (Irys Devnet)
                </label>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingProof(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDraggingProof(false);
                  }}
                  onDrop={handleDropProofFile}
                  className={`relative rounded-xl border-2 border-dashed transition-colors overflow-hidden skeuo-well ${
                    isDraggingProof
                      ? "border-pop-yellow bg-pop-yellow/5"
                      : "border-surface3-solid hover:border-pop-yellow/60"
                  }`}
                >
                  {activeClaimDraft.isImage && (activeClaimDraft.previewUrl || activeClaimDraft.uri) ? (
                    <div className="relative w-full h-48">
                      <RevealImage
                        src={activeClaimDraft.previewUrl || activeClaimDraft.uri}
                        alt={activeClaimDraft.fileName || "Proof preview"}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-contain bg-surface1"
                      />
                      <div className="absolute top-2.5 left-2.5 z-20">
                        <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-surface1 border border-surface3-solid text-pop-cyan">
                          {uploadingClaimProof ? "Uploading to Irys Devnet..." : "Uploaded"}
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-2">
                        <label className="text-[11px] font-semibold px-3 py-1 rounded-full bg-surface2 border border-surface3-solid text-white hover:border-pop-yellow cursor-pointer transition-colors">
                          Replace
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingClaimProof}
                            onChange={handleUploadProofToIrys}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={uploadingClaimProof}
                          onClick={() =>
                            updateActiveClaimDraft(claimModalBounty.id, {
                              uri: "",
                              metadataUri: undefined,
                              fileName: "",
                              isImage: false,
                              previewUrl: "",
                            })
                          }
                          className="text-[11px] font-semibold px-3 py-1 rounded-full bg-surface2 border border-surface3-solid text-pop-orange hover:border-pop-orange cursor-pointer transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : activeClaimDraft.uri ? (
                    <div className="p-5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase text-pop-cyan block mb-0.5">
                          Uploaded to Irys Devnet
                        </span>
                        <p className="text-sm font-medium text-white truncate">
                          {activeClaimDraft.fileName || "Proof Artifact"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="text-[11px] font-semibold px-3 py-1 rounded-full bg-surface2 border border-surface3-solid text-white hover:border-pop-yellow cursor-pointer transition-colors">
                          Replace
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingClaimProof}
                            onChange={handleUploadProofToIrys}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={uploadingClaimProof}
                          onClick={() =>
                            updateActiveClaimDraft(claimModalBounty.id, {
                              uri: "",
                              metadataUri: undefined,
                              fileName: "",
                              isImage: false,
                              previewUrl: "",
                            })
                          }
                          className="text-[11px] font-semibold px-3 py-1 rounded-full bg-surface2 border border-surface3-solid text-pop-orange hover:border-pop-orange cursor-pointer transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : uploadingClaimProof ? (
                    <ProofUploadSkeleton fileName={activeClaimDraft.fileName} />
                  ) : (
                    <label className="flex flex-col items-center justify-center text-center p-7 cursor-pointer min-h-[140px]">
                      <span className="text-xs font-semibold text-white mb-1">
                        Drag & drop proof image here, or click to browse
                      </span>
                      <span className="text-[11px] font-mono text-neutral3">
                        Images only (PNG, JPG, GIF, WebP) — uploaded via your Solana Devnet wallet
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingClaimProof}
                        onChange={handleUploadProofToIrys}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={uploadingClaimProof || txBusy}
                className="skeuo-btn-yellow font-brand text-sm tracking-wider px-6 py-2.5 rounded-full mt-2 disabled:opacity-50"
              >
                {uploadingClaimProof
                  ? "Uploading to Irys Devnet..."
                  : txBusy
                  ? "Sending On-Chain Tx..."
                  : "Submit Evidence On-Chain"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
          <div className="skeuo-card rounded-2xl p-6 max-w-[560px] w-full relative max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-white">
                Post New Bounty On-Chain
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-neutral3 hover:text-white text-xs px-2 py-1 rounded"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col gap-3.5">
              <div>
                <label className="block text-[11px] font-medium text-neutral2 uppercase tracking-wider mb-1">
                  Bounty Title (max 64 chars)
                </label>
                <input
                  type="text"
                  required
                  maxLength={64}
                  placeholder="e.g. Redesign Solana Docs / AI Comic / Viral Meme"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full skeuo-input rounded-xl px-3.5 py-2.5 text-sm text-neutral1 placeholder:text-neutral3 focus:outline-none focus:border-pools-green/60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral2 uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as BountyCategory)}
                  className="w-full skeuo-input rounded-xl px-3.5 py-2.5 text-sm text-neutral1 focus:outline-none focus:border-pools-green/60"
                >
                  <option value="Design">Design (Web, UI/UX, 3D)</option>
                  <option value="AI Comic">AI Comic (Midjourney, Flux, Webtoon)</option>
                  <option value="Meme">Meme (Viral Video, Image, Blink)</option>
                  <option value="IRL Challenge">IRL Challenge (Photo Hunt, Event)</option>
                  <option value="Dev">Dev (Open Source, CLI, Rust)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral2 uppercase tracking-wider mb-1">
                  Proof Criteria & Instructions (max 230 chars)
                </label>
                <textarea
                  maxLength={230}
                  placeholder="Describe exact proof required for verification..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  rows={3}
                  className="w-full skeuo-input rounded-xl px-3.5 py-2.5 text-sm text-neutral1 placeholder:text-neutral3 focus:outline-none focus:border-pools-green/60"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-3">
                  <div>
                    <label className="block text-[10px] font-medium text-neutral2 uppercase mb-1">
                      Reward (SOL)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={newAmount}
                      onChange={(e) => setNewAmount(parseFloat(e.target.value) || 0)}
                      className="w-24 skeuo-input rounded-xl px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-medium text-neutral2 uppercase mb-1">
                      Type
                    </label>
                    <div className="flex skeuo-well p-0.5 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setBountyType("Open")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                          bountyType === "Open"
                            ? "bg-pools-green text-surface1 font-semibold skeuo-pill"
                            : "text-neutral2"
                        }`}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => setBountyType("Solo")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                          bountyType === "Solo"
                            ? "bg-pools-pink text-white font-semibold skeuo-pill"
                            : "text-neutral2"
                        }`}
                      >
                        Solo
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={txBusy}
                  className="skeuo-btn-yellow font-brand text-sm tracking-wider px-6 py-2.5 rounded-full mt-3 disabled:opacity-50"
                >
                  {txBusy ? "Confirming Tx..." : "Deposit & Escrow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export function Root() {
  const endpoint = useMemo(() => DEFAULT_RPC, []);
  const connectionConfig = useMemo(
    () => ({
      commitment: "confirmed" as const,
      confirmTransactionInitialTimeout: 60_000,
    }),
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint} config={connectionConfig}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>
          <PollarAuthBridge>
            <App />
          </PollarAuthBridge>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Root />);

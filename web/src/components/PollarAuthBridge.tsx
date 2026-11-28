import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { PollarProvider, usePollar } from "@pollar/react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type {
  AuthState,
  EnabledAssetsState,
  PollarClientConfig,
  SendPaymentParams,
  SubmitOutcome,
  WalletBalanceState,
  WalletInfo,
} from "@pollar/core";
import { solanaWalletStandardAdapters } from "@pollar/solana-wallet-standard-adapter";
import "@pollar/react/styles.css";
import { PixelAvatar } from "./ClaimPixelArt";
import { CheckIcon, CopyIcon, ShieldCheckIcon, SolanaMark, XIcon } from "./Icons";

const RUNTIME_KEY_STORAGE_KEY = "pop_pollar_publishable_key";

export interface PollarAuthContextValue {
  pollarEnabled: boolean;
  hasPublishableKey: boolean;
  hasRuntimePublishableKey: boolean;
  isAuthenticated: boolean;
  verified: boolean;
  solanaAddress: string;
  provider: string | null;
  wallets: WalletInfo[];
  authStep: AuthState["step"] | "disabled";
  authError: string | null;
  sponsoredFeesEnabled: boolean;
  loginWithExternalWallet: (walletName?: string) => void;
  loginWithGoogle: () => void;
  openEmailLogin: () => void;
  openLoginModal: () => void;
  logout: () => void;
  clearError: () => void;
  openRampModal: (() => void) | null;
  openWalletBalanceModal: (() => void) | null;
  openSendModal: (() => void) | null;
  openReceiveModal: (() => void) | null;
  sendPayment: ((params: SendPaymentParams) => Promise<SubmitOutcome>) | null;
  setRuntimePublishableKey: (key: string) => void;
  clearRuntimePublishableKey: () => void;
}

const DISABLED_HINT =
  "Pollar SIWS & Ramps require VITE_POLLAR_PUBLISHABLE_KEY in web/.env or a runtime publishable key.";

const DEFAULT_CONTEXT: PollarAuthContextValue = {
  pollarEnabled: false,
  hasPublishableKey: false,
  hasRuntimePublishableKey: false,
  isAuthenticated: false,
  verified: false,
  solanaAddress: "",
  provider: null,
  wallets: [],
  authStep: "disabled",
  authError: null,
  sponsoredFeesEnabled: false,
  loginWithExternalWallet: () => {},
  loginWithGoogle: () => {},
  openEmailLogin: () => {},
  openLoginModal: () => {},
  logout: () => {},
  clearError: () => {},
  openRampModal: null,
  openWalletBalanceModal: null,
  openSendModal: null,
  openReceiveModal: null,
  sendPayment: null,
  setRuntimePublishableKey: () => {},
  clearRuntimePublishableKey: () => {},
};

const SPONSORED_FEE_KEYS = [
  "sponsoredFees",
  "sponsoredTransactions",
  "sponsorFees",
  "gasless",
  "gaslessEnabled",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readBooleanFlag(record: Record<string, unknown>, keys: string[]): boolean | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "boolean") return val;
  }
  return null;
}

function deriveSponsoredFeesEnabled(
  appConfig: unknown,
  enabledAssets: EnabledAssetsState,
  walletBalance: WalletBalanceState
): boolean {
  if (isRecord(appConfig)) {
    const topFlag = readBooleanFlag(appConfig, SPONSORED_FEE_KEYS);
    if (topFlag !== null) return topFlag;

    if (isRecord(appConfig.application)) {
      const appFlag = readBooleanFlag(appConfig.application, SPONSORED_FEE_KEYS);
      if (appFlag !== null) return appFlag;
    }
  }

  if (enabledAssets.step === "loaded") {
    if (enabledAssets.data.assets.some((asset) => asset.sponsored === true)) {
      return true;
    }
  }

  if (walletBalance.step === "loaded") {
    if (walletBalance.data.balances.some((balance) => balance.sponsored === true)) {
      return true;
    }
  }

  return false;
}

function getEnvPublishableKey(): string {
  return (import.meta.env.VITE_POLLAR_PUBLISHABLE_KEY || "").trim();
}

function readRuntimePublishableKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return (window.localStorage.getItem(RUNTIME_KEY_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

function writeRuntimePublishableKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    if (key) {
      window.localStorage.setItem(RUNTIME_KEY_STORAGE_KEY, key);
    } else {
      window.localStorage.removeItem(RUNTIME_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

function shortenAddress(address: string): string {
  if (!address || address.length <= 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatAuthStepLabel(step: AuthState["step"] | "disabled"): string {
  switch (step) {
    case "creating_session":
      return "Creating Pollar session...";
    case "opening_oauth":
      return "Completing social sign-in...";
    case "sending_email":
      return "Sending verification email...";
    case "verifying_email_code":
      return "Verifying email code...";
    case "entering_email":
    case "entering_code":
      return "Waiting for email verification...";
    case "authenticated":
      return "Authenticated";
    case "disabled":
      return "Key required";
    default:
      return "Ready";
  }
}

const PollarAuthContext = createContext<PollarAuthContextValue>(DEFAULT_CONTEXT);

interface BridgeKeyControls {
  hasRuntimePublishableKey: boolean;
  setRuntimePublishableKey: (key: string) => void;
  clearRuntimePublishableKey: () => void;
}

function PollarBridgeInner({
  children,
  hasRuntimePublishableKey,
  setRuntimePublishableKey,
  clearRuntimePublishableKey,
}: BridgeKeyControls & { children: React.ReactNode }) {
  const pollar = usePollar();
  const [authStep, setAuthStep] = useState<AuthState["step"]>(() =>
    pollar.getClient().getAuthState().step
  );
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const client = pollar.getClient();
    return client.onAuthStateChange((state) => {
      setAuthStep(state.step);
      if (state.step === "error") {
        setAuthError(state.message || "Authentication failed. Please try again.");
      } else if (state.step === "authenticated" || state.step === "idle") {
        setAuthError(null);
      }
    });
  }, [pollar]);

  const solanaWallet = useMemo(
    () =>
      pollar.wallets.find((w) => w.chain === "SOLANA") ??
      (pollar.wallet?.chain === "SOLANA" ? pollar.wallet : undefined),
    [pollar.wallets, pollar.wallet]
  );

  const solanaAddress = solanaWallet?.address ?? "";
  const provider = solanaWallet?.provider ?? pollar.wallet?.provider ?? null;

  const loginWithExternalWallet = useCallback(
    (walletName?: string) => {
      setAuthError(null);
      const adapters = solanaWalletStandardAdapters();
      const targetName = walletName?.trim().toLowerCase();
      const matched = targetName
        ? adapters.find(
            (adapter) =>
              adapter.meta.label.toLowerCase() === targetName ||
              adapter.type.toLowerCase() === `solana:${targetName}`
          )
        : adapters[0];

      if (matched) {
        pollar.login({ provider: matched.type });
        return;
      }

      pollar.openLoginModal();
    },
    [pollar]
  );

  const loginWithGoogle = useCallback(() => {
    setAuthError(null);
    pollar.login({ provider: "google" });
  }, [pollar]);

  const openEmailLogin = useCallback(() => {
    setAuthError(null);
    pollar.openLoginModal();
  }, [pollar]);

  const openLoginModal = useCallback(() => {
    setAuthError(null);
    pollar.openLoginModal();
  }, [pollar]);

  const openRampModal = useCallback(() => {
    setAuthError(null);
    pollar.openRampModal();
  }, [pollar]);

  const openWalletBalanceModal = useCallback(() => {
    setAuthError(null);
    pollar.openWalletBalanceModal();
  }, [pollar]);

  const openSendModal = useCallback(() => {
    setAuthError(null);
    pollar.openSendModal();
  }, [pollar]);

  const openReceiveModal = useCallback(() => {
    setAuthError(null);
    pollar.openReceiveModal();
  }, [pollar]);

  const logout = useCallback(() => {
    setAuthError(null);
    pollar.logout();
  }, [pollar]);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  const sponsoredFeesEnabled = useMemo(
    () =>
      deriveSponsoredFeesEnabled(
        pollar.appConfig,
        pollar.enabledAssets,
        pollar.walletBalance
      ),
    [pollar.appConfig, pollar.enabledAssets, pollar.walletBalance]
  );

  const value = useMemo<PollarAuthContextValue>(
    () => ({
      pollarEnabled: true,
      hasPublishableKey: true,
      hasRuntimePublishableKey,
      isAuthenticated: pollar.isAuthenticated,
      verified: pollar.verified,
      solanaAddress,
      provider,
      wallets: pollar.wallets,
      authStep,
      authError,
      sponsoredFeesEnabled,
      loginWithExternalWallet,
      loginWithGoogle,
      openEmailLogin,
      openLoginModal,
      logout,
      clearError,
      openRampModal,
      openWalletBalanceModal,
      openSendModal,
      openReceiveModal,
      sendPayment: pollar.sendPayment,
      setRuntimePublishableKey,
      clearRuntimePublishableKey,
    }),
    [
      hasRuntimePublishableKey,
      pollar.isAuthenticated,
      pollar.verified,
      pollar.wallets,
      pollar.sendPayment,
      solanaAddress,
      provider,
      authStep,
      authError,
      sponsoredFeesEnabled,
      loginWithExternalWallet,
      loginWithGoogle,
      openEmailLogin,
      openLoginModal,
      logout,
      clearError,
      openRampModal,
      openWalletBalanceModal,
      openSendModal,
      openReceiveModal,
      setRuntimePublishableKey,
      clearRuntimePublishableKey,
    ]
  );

  return <PollarAuthContext.Provider value={value}>{children}</PollarAuthContext.Provider>;
}

function DisabledPollarBridge({
  children,
  hasRuntimePublishableKey,
  setRuntimePublishableKey,
  clearRuntimePublishableKey,
}: BridgeKeyControls & { children: React.ReactNode }) {
  const [hintError, setHintError] = useState<string | null>(null);

  const triggerHint = useCallback(() => {
    setHintError(DISABLED_HINT);
  }, []);

  const clearError = useCallback(() => {
    setHintError(null);
  }, []);

  const value = useMemo<PollarAuthContextValue>(
    () => ({
      ...DEFAULT_CONTEXT,
      hasRuntimePublishableKey,
      authError: hintError,
      loginWithExternalWallet: triggerHint,
      loginWithGoogle: triggerHint,
      openEmailLogin: triggerHint,
      openLoginModal: triggerHint,
      clearError,
      setRuntimePublishableKey,
      clearRuntimePublishableKey,
    }),
    [
      hasRuntimePublishableKey,
      hintError,
      triggerHint,
      clearError,
      setRuntimePublishableKey,
      clearRuntimePublishableKey,
    ]
  );

  return <PollarAuthContext.Provider value={value}>{children}</PollarAuthContext.Provider>;
}

export function PollarAuthBridge({ children }: { children: React.ReactNode }) {
  const [runtimeKey, setRuntimeKey] = useState<string>(() => readRuntimePublishableKey());
  const envKey = getEnvPublishableKey();
  const pollarKey = runtimeKey || envKey;

  const setRuntimePublishableKey = useCallback((key: string) => {
    const trimmed = key.trim();
    writeRuntimePublishableKey(trimmed);
    setRuntimeKey(trimmed);
  }, []);

  const clearRuntimePublishableKey = useCallback(() => {
    writeRuntimePublishableKey("");
    setRuntimeKey("");
  }, []);

  const clientConfig = useMemo<PollarClientConfig | null>(() => {
    if (!pollarKey) return null;
    return {
      apiKey: pollarKey,
      walletAdapters: solanaWalletStandardAdapters(),
    };
  }, [pollarKey]);

  const hasRuntimePublishableKey = Boolean(runtimeKey);

  if (!clientConfig) {
    return (
      <DisabledPollarBridge
        hasRuntimePublishableKey={hasRuntimePublishableKey}
        setRuntimePublishableKey={setRuntimePublishableKey}
        clearRuntimePublishableKey={clearRuntimePublishableKey}
      >
        {children}
      </DisabledPollarBridge>
    );
  }

  return (
    <PollarProvider key={pollarKey} client={clientConfig}>
      <PollarBridgeInner
        hasRuntimePublishableKey={hasRuntimePublishableKey}
        setRuntimePublishableKey={setRuntimePublishableKey}
        clearRuntimePublishableKey={clearRuntimePublishableKey}
      >
        {children}
      </PollarBridgeInner>
    </PollarProvider>
  );
}

export function usePollarAuth(): PollarAuthContextValue {
  return useContext(PollarAuthContext);
}

function RampIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
      <line x1="6" y1="15" x2="10" y2="15" />
    </svg>
  );
}

function WalletBalanceIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    </svg>
  );
}

function SendArrowIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}

function ReceiveArrowIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="17" y1="7" x2="7" y2="17" />
      <polyline points="17 17 7 17 7 7" />
    </svg>
  );
}

function KeyIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </svg>
  );
}

function LogOutIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export interface PollarAccountModalProps {
  open: boolean;
  onClose: () => void;
  walletBalance?: number | null;
  loadingWalletBalance?: boolean;
  onCopied?: (message: string) => void;
}

export interface UnifiedWalletControlProps {
  walletBalance: number | null;
  loadingWalletBalance: boolean;
  onCopied?: (message: string) => void;
}

export function UnifiedWalletControl({
  walletBalance,
  loadingWalletBalance,
  onCopied,
}: UnifiedWalletControlProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const { connected, publicKey, wallet } = useWallet();
  const {
    isAuthenticated,
    solanaAddress,
    sponsoredFeesEnabled,
  } = usePollarAuth();

  const nativeAddress = publicKey ? publicKey.toBase58() : "";
  const isConnected = connected && Boolean(nativeAddress);
  const isPollarLinked =
    isConnected &&
    isAuthenticated &&
    (!solanaAddress || solanaAddress === nativeAddress);
  const adapterName = wallet?.adapter.name;

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`px-3 py-1.5 rounded-full text-xs font-mono flex items-center gap-2 whitespace-nowrap transition-colors ${
          isConnected
            ? "skeuo-btn-dark text-white"
            : "skeuo-btn-yellow font-bold text-[#141414]"
        }`}
        title="Connect Solana Wallet & Pollar SIWS Ramps"
      >
        {isConnected ? (
          <>
            <PixelAvatar
              address={nativeAddress}
              className="w-5 h-5 rounded-md border border-white/20 shrink-0"
            />
            <span className="font-semibold">{shortenAddress(nativeAddress)}</span>
            <span className="hidden md:inline text-[11px] text-pop-yellow font-semibold">
              {loadingWalletBalance && walletBalance === null
                ? "..."
                : walletBalance !== null
                  ? `${walletBalance.toFixed(2)} SOL`
                  : adapterName || "Wallet"}
            </span>
            {isPollarLinked && (
              <span className="hidden xl:inline text-[10px] px-1.5 py-0.5 rounded-full bg-pop-cyan/15 text-pop-cyan border border-pop-cyan/30">
                {sponsoredFeesEnabled ? "Pollar · Sponsored" : "Pollar SIWS"}
              </span>
            )}
          </>
        ) : (
          <>
            <SolanaMark className="w-3.5 h-3.5 shrink-0" />
            <span>Connect Wallet</span>
          </>
        )}
      </button>

      <PollarAccountModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        walletBalance={walletBalance}
        loadingWalletBalance={loadingWalletBalance}
        onCopied={onCopied}
      />
    </>
  );
}

export function PollarAccountModal({
  open,
  onClose,
  walletBalance = null,
  loadingWalletBalance = false,
  onCopied,
}: PollarAccountModalProps) {
  const { connected, publicKey, wallet, disconnect } = useWallet();
  const { setVisible: setWalletModalVisible } = useWalletModal();
  const {
    pollarEnabled,
    hasPublishableKey,
    hasRuntimePublishableKey,
    isAuthenticated,
    verified,
    solanaAddress,
    provider,
    authStep,
    authError,
    sponsoredFeesEnabled,
    loginWithExternalWallet,
    openLoginModal,
    logout,
    clearError,
    openRampModal,
    openWalletBalanceModal,
    openSendModal,
    openReceiveModal,
    setRuntimePublishableKey,
    clearRuntimePublishableKey,
  } = usePollarAuth();

  const [keyInput, setKeyInput] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const nativeAddress = publicKey ? publicKey.toBase58() : "";
  const isConnected = connected && Boolean(nativeAddress);
  const isSameWalletSiws =
    isConnected &&
    isAuthenticated &&
    (!solanaAddress || solanaAddress === nativeAddress);
  const hasMismatchedPollarSession =
    isConnected &&
    isAuthenticated &&
    Boolean(solanaAddress) &&
    solanaAddress !== nativeAddress;
  const isAuthInProgress =
    authStep === "creating_session" ||
    authStep === "opening_oauth" ||
    authStep === "sending_email" ||
    authStep === "verifying_email_code";

  const handleActivateKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setKeyError("Paste a Pollar publishable key before activating.");
      return;
    }
    setKeyError(null);
    clearError();
    setRuntimePublishableKey(trimmed);
    setKeyInput("");
  };

  const handleCopyAddress = async () => {
    if (!nativeAddress || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(nativeAddress);
      setCopied(true);
      onCopied?.("Wallet address copied!");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      onCopied?.("Failed to copy wallet address.");
    }
  };

  const launchAction = (action: (() => void) | null) => {
    if (!action) return;
    onClose();
    action();
  };

  const handleOpenNativeWalletPicker = () => {
    onClose();
    setWalletModalVisible(true);
  };

  const handleAuthenticateSiws = () => {
    if (hasMismatchedPollarSession) {
      logout();
    }
    launchAction(() => loginWithExternalWallet(wallet?.adapter.name));
  };

  const handleDisconnectWallet = async () => {
    try {
      await disconnect();
      if (isAuthenticated) {
        logout();
      }
      onCopied?.("Wallet disconnected.");
    } catch {
      onCopied?.("Failed to disconnect wallet.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="skeuo-card rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto relative flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unified-wallet-modal-title"
      >
        <div className="sticky top-0 z-10 bg-[#1e1e1e] px-6 py-4 border-b-2 border-surface3-solid flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <PixelAvatar
              address={isConnected ? nativeAddress : "pop-solana"}
              className="w-8 h-8 rounded-lg border border-white/20 shrink-0"
            />
            <div className="min-w-0">
              <h2
                id="unified-wallet-modal-title"
                className="font-mono font-bold text-sm text-white tracking-tight truncate"
                title={isConnected ? nativeAddress : undefined}
              >
                {isConnected ? shortenAddress(nativeAddress) : "Connect Wallet"}
              </h2>
              {isConnected && (
                <p className="text-[11px] font-mono text-neutral3 truncate">
                  {nativeAddress}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-neutral3 hover:text-white p-1.5 rounded-full bg-white/5 hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close wallet dialog"
            title="Close Dialog"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!isConnected ? (
            <div className="skeuo-well rounded-xl p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-neutral3">
                  Solana Wallet
                </span>
                <span className="text-[10px] font-mono text-neutral3">
                  Wallet Standard
                </span>
              </div>

              <p className="text-xs leading-relaxed text-neutral2">
                Connect Phantom, Solflare, or Backpack to post bounties, vote, comment on-chain,
                and authenticate Pollar SIWS Ramps on the same address.
              </p>

              <button
                type="button"
                onClick={handleOpenNativeWalletPicker}
                className="w-full skeuo-btn-yellow text-xs font-bold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2 text-[#141414]"
              >
                <SolanaMark className="w-4 h-4" />
                <span>Connect Browser Wallet</span>
              </button>
            </div>
          ) : (
            <>
              <div className="skeuo-well rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-neutral3">
                    Active Solana Wallet
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border bg-pop-cyan/15 text-pop-cyan border-pop-cyan/40 skeuo-pill">
                    <span>{wallet?.adapter.name || "Connected"}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 bg-black/40 border border-white/10 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <PixelAvatar
                      address={nativeAddress}
                      className="w-5 h-5 rounded-md border border-white/20 shrink-0"
                    />
                    <span className="text-xs font-mono text-white truncate" title={nativeAddress}>
                      {shortenAddress(nativeAddress)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral2 hover:text-pop-yellow transition-colors shrink-0"
                    aria-label="Copy wallet address"
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="w-3.5 h-3.5 text-pop-cyan" />
                        <span className="text-pop-cyan">Copied</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-neutral3">
                  <span>Devnet Balance</span>
                  <span className="text-pop-yellow font-semibold">
                    {loadingWalletBalance && walletBalance === null
                      ? "Loading..."
                      : walletBalance !== null
                        ? `${walletBalance.toFixed(4)} SOL`
                        : "Unavailable"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleOpenNativeWalletPicker}
                    className="skeuo-btn-dark text-white text-xs font-semibold px-3 py-2 rounded-full"
                  >
                    Switch Wallet
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnectWallet}
                    className="skeuo-btn-dark text-neutral2 hover:text-pop-orange text-xs font-semibold px-3 py-2 rounded-full"
                  >
                    Disconnect
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-wider text-neutral3">
                <span className="h-px flex-1 bg-surface3-solid" />
                <span>Pollar SIWS &amp; Ramps</span>
                <span className="h-px flex-1 bg-surface3-solid" />
              </div>

              {!hasPublishableKey || !pollarEnabled ? (
                <div className="space-y-4">
                  <div className="skeuo-well rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-pop-yellow">
                      <KeyIcon className="w-4 h-4 shrink-0" />
                      <span>Pollar Publishable Key Required</span>
                    </div>
                    <p className="text-xs leading-relaxed text-neutral2">
                      Set <code className="font-mono text-white">VITE_POLLAR_PUBLISHABLE_KEY</code> in{" "}
                      <code className="font-mono text-white">web/.env</code> (provisioned via Pollar MCP{" "}
                      <code className="font-mono text-pop-cyan">mcp.api.pollar.xyz/mcp</code>), or paste
                      a publishable key below to enable Pollar SIWS Ramps on this wallet.
                    </p>
                  </div>

                  <form onSubmit={handleActivateKey} className="space-y-3">
                    <label className="block space-y-1.5">
                      <span className="block text-[11px] font-mono uppercase tracking-wider text-neutral3">
                        Runtime Publishable Key
                      </span>
                      <input
                        type="text"
                        value={keyInput}
                        onChange={(e) => {
                          setKeyInput(e.target.value);
                          if (keyError) setKeyError(null);
                        }}
                        placeholder="pk_live_... or pk_test_..."
                        className="w-full skeuo-input rounded-xl px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-neutral3 focus:outline-none focus:border-pop-yellow/60"
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </label>

                    {keyError && (
                      <p className="text-xs text-pop-orange font-mono">{keyError}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full skeuo-btn-dark text-white text-xs font-bold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2"
                    >
                      <KeyIcon className="w-3.5 h-3.5 text-pop-yellow" />
                      <span>Activate Pollar</span>
                    </button>
                  </form>
                </div>
              ) : !isSameWalletSiws ? (
                <div className="space-y-3">
                  <div className="skeuo-well rounded-xl p-4 space-y-2">
                    <p className="text-xs leading-relaxed text-neutral2">
                      {hasMismatchedPollarSession
                        ? "Another Pollar session is cached. Re-authenticate with your active wallet via Sign In With Solana (SIWS) so both use the same address."
                        : `Sign in with ${wallet?.adapter.name || "this wallet"} via Sign In With Solana (SIWS) to unlock Local On-Ramp, Cashout, and Transfers on this exact address.`}
                    </p>
                    <div className="flex items-center justify-between text-[11px] font-mono text-neutral3 pt-1">
                      <span>Status</span>
                      <span className="text-pop-cyan">{formatAuthStepLabel(authStep)}</span>
                    </div>
                  </div>

                  {authError && (
                    <div className="rounded-xl px-3.5 py-2.5 bg-pop-orange/10 border border-pop-orange/40 flex items-start justify-between gap-2 text-xs text-pop-orange">
                      <span className="leading-relaxed">{authError}</span>
                      <button
                        type="button"
                        onClick={clearError}
                        className="text-neutral3 hover:text-white shrink-0"
                        aria-label="Dismiss error"
                      >
                        <XIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isAuthInProgress}
                    onClick={handleAuthenticateSiws}
                    className="w-full skeuo-btn-cyan text-xs font-bold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <ShieldCheckIcon className="w-4 h-4" />
                    <span>
                      Sign In with {wallet?.adapter.name || "Wallet"} (SIWS)
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isAuthInProgress}
                    onClick={() => launchAction(openLoginModal)}
                    className="w-full text-[11px] font-mono text-neutral3 hover:text-white transition-colors py-1 disabled:opacity-50"
                  >
                    Choose wallet in Pollar modal
                  </button>

                  {hasRuntimePublishableKey && (
                    <button
                      type="button"
                      onClick={clearRuntimePublishableKey}
                      className="w-full text-[11px] font-mono text-neutral3 hover:text-white transition-colors py-1"
                    >
                      Clear runtime publishable key
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="skeuo-well rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-neutral3">
                        Pollar SIWS Session
                      </span>
                      <div className="flex items-center gap-1.5">
                        {provider && (
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-neutral2 skeuo-pill">
                            {provider}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border skeuo-pill ${
                            verified
                              ? "bg-pop-cyan/15 text-pop-cyan border-pop-cyan/40"
                              : "bg-pop-yellow/15 text-pop-yellow border-pop-yellow/40"
                          }`}
                        >
                          <ShieldCheckIcon className="w-3 h-3" />
                          <span>{verified ? "SIWS Verified" : "Syncing"}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-neutral3">
                      <span>Gas Sponsorship</span>
                      <span className={sponsoredFeesEnabled ? "text-pop-cyan" : "text-neutral2"}>
                        {sponsoredFeesEnabled ? "Sponsored transfers active" : "Standard network fees"}
                      </span>
                    </div>
                  </div>

                  {authError && (
                    <div className="rounded-xl px-3.5 py-2.5 bg-pop-orange/10 border border-pop-orange/40 flex items-start justify-between gap-2 text-xs text-pop-orange">
                      <span className="leading-relaxed">{authError}</span>
                      <button
                        type="button"
                        onClick={clearError}
                        className="text-neutral3 hover:text-white shrink-0"
                        aria-label="Dismiss error"
                      >
                        <XIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => launchAction(openRampModal)}
                      className="col-span-2 skeuo-btn-yellow text-xs font-bold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2 text-[#141414]"
                    >
                      <RampIcon className="w-4 h-4" />
                      <span>Local On-Ramp / Cashout</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => launchAction(openWalletBalanceModal)}
                      className="col-span-2 skeuo-btn-dark text-white text-xs font-semibold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2"
                    >
                      <WalletBalanceIcon className="w-4 h-4 text-pop-yellow" />
                      <span>Stablecoin Balance</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => launchAction(openSendModal)}
                      className="skeuo-btn-dark text-white text-xs font-semibold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2"
                    >
                      <SendArrowIcon className="w-4 h-4 text-pop-cyan" />
                      <span>Send</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => launchAction(openReceiveModal)}
                      className="skeuo-btn-dark text-white text-xs font-semibold px-4 py-2.5 rounded-full inline-flex items-center justify-center gap-2"
                    >
                      <ReceiveArrowIcon className="w-4 h-4 text-pop-cyan" />
                      <span>Receive</span>
                    </button>
                  </div>

                  <div className="pt-1 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full skeuo-btn-dark text-neutral2 hover:text-pop-orange text-xs font-semibold px-4 py-2 rounded-full inline-flex items-center justify-center gap-2"
                    >
                      <LogOutIcon className="w-3.5 h-3.5" />
                      <span>Sign Out Pollar SIWS</span>
                    </button>

                    {hasRuntimePublishableKey && (
                      <button
                        type="button"
                        onClick={clearRuntimePublishableKey}
                        className="w-full text-[11px] font-mono text-neutral3 hover:text-white transition-colors py-1"
                      >
                        Clear runtime publishable key
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

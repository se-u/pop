import { WebUploader } from "@irys/web-upload";
import { WebSolana } from "@irys/web-upload-solana";
import type { WalletContextState } from "@solana/wallet-adapter-react";

export const IRYS_GATEWAY_BASE = "https://gateway.irys.xyz";
export const SOLANA_DEVNET_RPC = "https://api.devnet.solana.com";

export interface IrysUploadResult {
  id: string;
  uri: string;
  gatewayUrl: string;
}

/**
 * Initialize an Irys Devnet uploader bound to the connected Solana wallet.
 */
export async function getIrysDevnetUploader(
  wallet: WalletContextState,
  rpcUrl: string = SOLANA_DEVNET_RPC
) {
  if (!wallet.connected || !wallet.publicKey) {
    throw new Error("Connect your Solana wallet first.");
  }

  return WebUploader(WebSolana)
    .withProvider(wallet)
    .withRpc(rpcUrl)
    .devnet();
}

/**
 * Upload a File to Irys Devnet (Arweave), funding automatically if balance is short.
 */
export async function uploadFileToIrysDevnet(
  wallet: WalletContextState,
  file: File,
  rpcUrl: string = SOLANA_DEVNET_RPC
): Promise<IrysUploadResult> {
  const irys = await getIrysDevnetUploader(wallet, rpcUrl);

  const price = await irys.getPrice(file.size);
  const balance = await irys.getLoadedBalance();
  if (balance.lt(price)) {
    const shortfall = price.minus(balance);
    await irys.fund(shortfall);
  }

  const receipt = await irys.uploadFile(file, {
    tags: [
      { name: "Content-Type", value: file.type || "application/octet-stream" },
      { name: "App-Name", value: "POP-Solana" },
    ],
  });

  const gatewayUrl = `${IRYS_GATEWAY_BASE}/${receipt.id}`;
  return {
    id: receipt.id,
    uri: gatewayUrl,
    gatewayUrl,
  };
}

export async function uploadClaimMetadataToIrysDevnet(
  wallet: WalletContextState,
  metadata: { name: string; description: string; image: string },
  rpcUrl: string = SOLANA_DEVNET_RPC
): Promise<IrysUploadResult> {
  const file = new File([JSON.stringify(metadata)], "claim-metadata.json", {
    type: "application/json",
  });
  return uploadFileToIrysDevnet(wallet, file, rpcUrl);
}

/**
 * Fetch optional JSON proof metadata (description + image) from a storage URI.
 */
export async function fetchClaimMetadata(
  uri: string
): Promise<{ description?: string; image?: string } | null> {
  const url = resolveStorageUrl(uri);
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return null;
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json") && !contentType.includes("text/plain")) {
      return null;
    }
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    return {
      description: typeof data.description === "string" ? data.description : undefined,
      image:
        typeof data.image === "string"
          ? data.image
          : typeof data.mediaUri === "string"
          ? data.mediaUri
          : undefined,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Resolve ar://, ipfs://, or https:// storage URIs into a browser-viewable HTTPS URL.
 */
export function resolveStorageUrl(uri: string): string {
  const trimmed = uri.trim();
  if (trimmed.startsWith("ar://")) {
    return `${IRYS_GATEWAY_BASE}/${trimmed.slice(5)}`;
  }
  if (trimmed.startsWith("ipfs://")) {
    return `https://ipfs.io/ipfs/${trimmed.slice(7)}`;
  }
  return trimmed;
}

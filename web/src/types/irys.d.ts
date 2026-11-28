declare module "@irys/web-upload" {
  export interface IrysReceipt {
    id: string;
    timestamp?: number;
  }

  export interface IrysBigNumber {
    lt(other: IrysBigNumber): boolean;
    minus(other: IrysBigNumber): IrysBigNumber;
    toString(): string;
  }

  export interface IrysUploader {
    address?: string;
    token?: string;
    getPrice(bytes: number): Promise<IrysBigNumber>;
    getLoadedBalance(): Promise<IrysBigNumber>;
    fund(amount: IrysBigNumber): Promise<{ id: string }>;
    uploadFile(
      file: File,
      opts?: { tags?: Array<{ name: string; value: string }> }
    ): Promise<IrysReceipt>;
  }

  export interface WebUploaderBuilder {
    withProvider(provider: unknown): WebUploaderBuilder;
    withRpc(rpcUrl: string): WebUploaderBuilder;
    devnet(): Promise<IrysUploader>;
    mainnet(): Promise<IrysUploader>;
  }

  export function WebUploader(token: unknown): WebUploaderBuilder;
}

declare module "@irys/web-upload-solana" {
  export const WebSolana: unknown;
}

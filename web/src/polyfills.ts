import { Buffer } from "buffer/";

declare global {
  interface Window {
    Buffer: typeof Buffer;
    global: typeof globalThis;
    process: {
      browser: boolean;
      env: Record<string, string>;
      version: string;
      versions: Record<string, string>;
      nextTick: (fn: (...args: unknown[]) => void, ...args: unknown[]) => void;
    };
  }
}

if (typeof window !== "undefined") {
  (window as any).Buffer = (window as any).Buffer || Buffer;
  (window as any).global = (window as any).global || window;

  const existingProcess = (window as any).process || {};
  (window as any).process = {
    ...existingProcess,
    browser: true,
    env: existingProcess.env || {},
    version: existingProcess.version ?? "",
    versions: existingProcess.versions || {},
    nextTick:
      existingProcess.nextTick ||
      ((fn: (...args: unknown[]) => void, ...args: unknown[]) => {
        Promise.resolve().then(() => fn(...args));
      }),
  };
}

export { Buffer };

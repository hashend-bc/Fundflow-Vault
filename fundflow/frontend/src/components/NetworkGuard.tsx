import { ReactNode, useState } from "react";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
    };
  }
}

type NetworkGuardProps = {
  chainId: number | null;
  account: string | null;
  children: ReactNode;
};

const SEPOLIA_CHAIN_ID = 11155111;
const SEPOLIA_HEX = "0xaa36a7";

export function NetworkGuard({ chainId, account, children }: NetworkGuardProps) {
  const [switching, setSwitching] = useState(false);
  const isReady = account !== null && chainId === SEPOLIA_CHAIN_ID;

  const switchToSepolia = async () => {
    if (!window.ethereum) {
      return;
    }

    setSwitching(true);
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: SEPOLIA_HEX }],
      });
      await window.ethereum.request({ method: "eth_requestAccounts" });
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && "code" in error && (error as { code: number }).code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: SEPOLIA_HEX,
              chainName: "Sepolia",
              rpcUrls: ["https://rpc.sepolia.org"],
              nativeCurrency: {
                name: "Sepolia Ether",
                symbol: "SEP",
                decimals: 18,
              },
              blockExplorerUrls: ["https://sepolia.etherscan.io"],
            },
          ],
        });
        await window.ethereum.request({ method: "eth_requestAccounts" });
      }
    } finally {
      setSwitching(false);
    }
  };

  if (isReady) {
    return <>{children}</>;
  }

  return (
    <div className="overlay-shell">
      <div className="overlay-card">
        <div className="eyebrow">Chain gate</div>
        <h1>Wrong chain detected. FundFlow lives on Sepolia. Switch networks or go home.</h1>
        <p>
          This vault only opens for wallets connected to Ethereum Sepolia. Connect your wallet,
          flip to chain ID 11155111, and the dashboard will unlock.
        </p>
        <button className="button-primary" onClick={() => void switchToSepolia()} disabled={switching}>
          {switching ? "Switching…" : "Switch to Sepolia"}
        </button>
      </div>
    </div>
  );
}

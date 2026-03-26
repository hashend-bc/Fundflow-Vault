import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserProvider, Contract, ethers } from "ethers";
import fundFlowAbi from "../abi/FundFlow.json";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
      on?: (event: string, listener: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
    };
  }
}

const CONTRACT_ADDRESS = import.meta.env.VITE_FUND_FLOW_ADDRESS ?? "";
const SEPOLIA_CHAIN_ID = 11155111;

const formatError = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null && "shortMessage" in error) {
    return String((error as { shortMessage: string }).shortMessage);
  }

  return "Transaction failed. Please try again.";
};

export interface UseFundFlowResult {
  provider: BrowserProvider | null;
  signer: Awaited<ReturnType<BrowserProvider["getSigner"]>> | null;
  contract: Contract | null;
  contractAddress: string;
  account: string | null;
  chainId: number | null;
  userBalance: bigint;
  contractBalance: bigint;
  feeBps: bigint;
  treasury: string;
  isPaused: boolean;
  isOwner: boolean;
  loading: boolean;
  error: string | null;
  success: string | null;
  connectWallet: () => Promise<void>;
  deposit: (amount: string) => Promise<void>;
  withdraw: () => Promise<void>;
  setTreasury: (addr: string) => Promise<void>;
  setFee: (bps: string | number) => Promise<void>;
  pause: () => Promise<void>;
  unpause: () => Promise<void>;
  refreshState: () => Promise<void>;
  clearMessages: () => void;
}

export function useFundFlow(): UseFundFlowResult {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<Awaited<ReturnType<BrowserProvider["getSigner"]>> | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [userBalance, setUserBalance] = useState<bigint>(0n);
  const [contractBalance, setContractBalance] = useState<bigint>(0n);
  const [feeBps, setFeeBpsState] = useState<bigint>(0n);
  const [treasury, setTreasuryState] = useState<string>("");
  const [isPaused, setIsPaused] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  const setStatus = useCallback((successMessage: string | null, errorMessage: string | null) => {
    setSuccess(successMessage);
    setError(errorMessage);
  }, []);

  const refreshState = useCallback(async () => {
    if (!window.ethereum) {
      return;
    }

    try {
      const nextProvider = provider ?? new BrowserProvider(window.ethereum);
      if (!provider) {
        setProvider(nextProvider);
      }

      const network = await nextProvider.getNetwork();
      setChainId(Number(network.chainId));

      let selectedAccount: string | null = account;
      const accounts = (await nextProvider.send("eth_accounts", [])) as string[];
      if (accounts.length > 0) {
        selectedAccount = ethers.getAddress(accounts[0]);
        setAccount(selectedAccount);
        const nextSigner = await nextProvider.getSigner();
        setSigner(nextSigner);
      } else {
        selectedAccount = null;
        setAccount(null);
        setSigner(null);
      }

      if (!CONTRACT_ADDRESS || !ethers.isAddress(CONTRACT_ADDRESS)) {
        setContract(null);
        setStatus(null, "Set VITE_FUND_FLOW_ADDRESS before using the dashboard.");
        return;
      }

      const connectedContract = new Contract(
        CONTRACT_ADDRESS,
        fundFlowAbi,
        selectedAccount ? await nextProvider.getSigner() : nextProvider
      );
      setContract(connectedContract);

      const [vaultBalance, currentFeeBps, currentTreasury, pausedState, ownerAddress] = await Promise.all([
        nextProvider.getBalance(CONTRACT_ADDRESS),
        connectedContract.feeBasisPoints(),
        connectedContract.treasury(),
        connectedContract.paused(),
        connectedContract.owner(),
      ]);

      setContractBalance(vaultBalance);
      setFeeBpsState(currentFeeBps);
      setTreasuryState(currentTreasury);
      setIsPaused(pausedState);
      setIsOwner(Boolean(selectedAccount && ownerAddress.toLowerCase() === selectedAccount.toLowerCase()));

      if (selectedAccount) {
        const balance = await connectedContract.balances(selectedAccount);
        setUserBalance(balance);
      } else {
        setUserBalance(0n);
      }
    } catch (err) {
      setStatus(null, formatError(err));
    }
  }, [account, provider, setStatus]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  useEffect(() => {
    if (!window.ethereum?.on) {
      return;
    }

    const handleAccountsChanged = (accounts: unknown) => {
      if (Array.isArray(accounts) && accounts.length > 0) {
        setAccount(ethers.getAddress(String(accounts[0])));
      } else {
        setAccount(null);
        setSigner(null);
      }
      void refreshState();
    };

    const handleChainChanged = () => {
      void refreshState();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener?.("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [refreshState]);

  const connectWallet = useCallback(async () => {
    clearMessages();

    if (!window.ethereum) {
      setStatus(null, "No injected wallet found. Install MetaMask or a compatible wallet.");
      return;
    }

    try {
      const nextProvider = provider ?? new BrowserProvider(window.ethereum);
      setProvider(nextProvider);
      await nextProvider.send("eth_requestAccounts", []);
      const nextSigner = await nextProvider.getSigner();
      const nextAccount = await nextSigner.getAddress();
      const network = await nextProvider.getNetwork();

      setSigner(nextSigner);
      setAccount(nextAccount);
      setChainId(Number(network.chainId));
      setSuccess("Wallet connected.");
      await refreshState();
    } catch (err) {
      setStatus(null, formatError(err));
    }
  }, [clearMessages, provider, refreshState, setStatus]);

  const requireContract = useCallback((): Contract => {
    if (!contract) {
      throw new Error("FundFlow contract is not ready. Connect your wallet and configure the contract address.");
    }

    return contract;
  }, [contract]);

  const withTransaction = useCallback(
    async (successMessage: string, action: () => Promise<void>) => {
      clearMessages();
      setLoading(true);
      try {
        await action();
        setSuccess(successMessage);
        await refreshState();
      } catch (err) {
        setStatus(null, formatError(err));
      } finally {
        setLoading(false);
      }
    },
    [clearMessages, refreshState, setStatus]
  );

  const deposit = useCallback(
    async (amount: string) => {
      await withTransaction("Deposit confirmed.", async () => {
        const currentContract = requireContract();
        if (!account) {
          throw new Error("Connect your wallet first.");
        }
        if (!amount || Number(amount) <= 0) {
          throw new Error("Enter a valid ETH amount.");
        }
        const parsed = ethers.parseEther(amount);
        const tx = await currentContract.deposit({ value: parsed });
        await tx.wait();
      });
    },
    [account, requireContract, withTransaction]
  );

  const withdraw = useCallback(async () => {
    await withTransaction("Withdrawal confirmed.", async () => {
      const currentContract = requireContract();
      if (!account) {
        throw new Error("Connect your wallet first.");
      }
      if (userBalance <= 0n) {
        throw new Error("You do not have a withdrawable balance.");
      }
      const tx = await currentContract.withdraw(userBalance);
      await tx.wait();
    });
  }, [account, requireContract, userBalance, withTransaction]);

  const setTreasury = useCallback(
    async (addr: string) => {
      await withTransaction("Treasury updated.", async () => {
        const currentContract = requireContract();
        if (!ethers.isAddress(addr)) {
          throw new Error("Enter a valid treasury address.");
        }
        const tx = await currentContract.setTreasury(addr);
        await tx.wait();
      });
    },
    [requireContract, withTransaction]
  );

  const setFee = useCallback(
    async (bps: string | number) => {
      await withTransaction("Fee updated.", async () => {
        const currentContract = requireContract();
        const nextBps = typeof bps === "number" ? bps : Number(bps);
        if (!Number.isFinite(nextBps) || nextBps < 0 || nextBps > 1000) {
          throw new Error("Fee basis points must be between 0 and 1000.");
        }
        const tx = await currentContract.setFee(Math.trunc(nextBps));
        await tx.wait();
      });
    },
    [requireContract, withTransaction]
  );

  const pause = useCallback(async () => {
    await withTransaction("Vault paused.", async () => {
      const currentContract = requireContract();
      const tx = await currentContract.pause();
      await tx.wait();
    });
  }, [requireContract, withTransaction]);

  const unpause = useCallback(async () => {
    await withTransaction("Vault unpaused.", async () => {
      const currentContract = requireContract();
      const tx = await currentContract.unpause();
      await tx.wait();
    });
  }, [requireContract, withTransaction]);

  return useMemo(
    () => ({
      provider,
      signer,
      contract,
      contractAddress: CONTRACT_ADDRESS,
      account,
      chainId: chainId === SEPOLIA_CHAIN_ID || chainId !== null ? chainId : null,
      userBalance,
      contractBalance,
      feeBps,
      treasury,
      isPaused,
      isOwner,
      loading,
      error,
      success,
      connectWallet,
      deposit,
      withdraw,
      setTreasury,
      setFee,
      pause,
      unpause,
      refreshState,
      clearMessages,
    }),
    [
      provider,
      signer,
      contract,
      account,
      chainId,
      userBalance,
      contractBalance,
      feeBps,
      treasury,
      isPaused,
      isOwner,
      loading,
      error,
      success,
      connectWallet,
      deposit,
      withdraw,
      setTreasury,
      setFee,
      pause,
      unpause,
      refreshState,
      clearMessages,
    ]
  );
}

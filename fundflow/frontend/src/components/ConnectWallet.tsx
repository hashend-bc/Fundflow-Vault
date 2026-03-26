type ConnectWalletProps = {
  account: string | null;
  loading: boolean;
  connectWallet: () => Promise<void>;
};

const shorten = (address: string): string => `${address.slice(0, 6)}…${address.slice(-4)}`;

export function ConnectWallet({ account, loading, connectWallet }: ConnectWalletProps) {
  return (
    <button className="button-secondary" onClick={() => void connectWallet()} disabled={loading}>
      <span className="status-dot" />
      {account ? shorten(account) : loading ? "Connecting…" : "Connect Wallet"}
    </button>
  );
}

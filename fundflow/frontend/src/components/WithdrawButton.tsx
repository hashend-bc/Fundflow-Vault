import { ethers } from "ethers";

type WithdrawButtonProps = {
  userBalance: bigint;
  isPaused: boolean;
  loading: boolean;
  withdraw: () => Promise<void>;
  error: string | null;
  success: string | null;
};

export function WithdrawButton({ userBalance, isPaused, loading, withdraw, error, success }: WithdrawButtonProps) {
  const formattedBalance = Number(ethers.formatEther(userBalance)).toFixed(4);
  const disabled = isPaused || loading || userBalance <= 0n;

  return (
    <section className="glass-card section-stack compact-card">
      <div>
        <div className="eyebrow">Vault exit</div>
        <h2>Withdraw your credited balance</h2>
        <p className="muted-text mono">Available now: {formattedBalance} ETH</p>
      </div>

      <button className="button-secondary" disabled={disabled} onClick={() => void withdraw()}>
        {loading ? <span className="spinner" aria-hidden="true" /> : null}
        {loading ? "Processing withdrawal…" : "Withdraw Balance"}
      </button>

      {success ? <div className="message success">{success}</div> : null}
      {error ? <div className="message error">{error}</div> : null}
    </section>
  );
}

import { FormEvent, useMemo, useState } from "react";

type DepositFormProps = {
  feeBps: bigint;
  isPaused: boolean;
  loading: boolean;
  deposit: (amount: string) => Promise<void>;
  error: string | null;
  success: string | null;
};

const toDecimal = (value: string): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export function DepositForm({ feeBps, isPaused, loading, deposit, error, success }: DepositFormProps) {
  const [amount, setAmount] = useState("");

  const { fee, net } = useMemo(() => {
    const numericAmount = toDecimal(amount);
    const feeValue = numericAmount * (Number(feeBps) / 10000);
    const netValue = Math.max(numericAmount - feeValue, 0);

    return {
      fee: feeValue,
      net: netValue,
    };
  }, [amount, feeBps]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await deposit(amount);
    setAmount("");
  };

  return (
    <section className="glass-card section-stack">
      <div>
        <div className="eyebrow">Vault entry</div>
        <h2>Deposit ETH into FundFlow</h2>
        <p className="muted-text">Every deposit gets split instantly: fee to treasury, net credited to your vault balance.</p>
      </div>

      <form className="section-stack" onSubmit={handleSubmit}>
        <label className="field-label" htmlFor="deposit-amount">
          ETH amount
        </label>
        <input
          id="deposit-amount"
          className="input-dark mono"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.0001"
          placeholder="0.25"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />

        <div className="preview-row mono">
          <span>Fee: {fee.toFixed(6)} ETH → Treasury</span>
          <span>Credited to you: {net.toFixed(6)} ETH</span>
        </div>

        <button className="button-primary" type="submit" disabled={isPaused || loading || !amount}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? "Waiting for confirmation…" : isPaused ? "Vault Paused" : "Deposit"}
        </button>
      </form>

      {success ? <div className="message success">{success}</div> : null}
      {error ? <div className="message error">{error}</div> : null}
    </section>
  );
}

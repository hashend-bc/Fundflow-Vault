import { FormEvent, useEffect, useState } from "react";

type OwnerPanelProps = {
  isOwner: boolean;
  treasury: string;
  feeBps: bigint;
  isPaused: boolean;
  loading: boolean;
  setTreasury: (addr: string) => Promise<void>;
  setFee: (bps: string | number) => Promise<void>;
  pause: () => Promise<void>;
  unpause: () => Promise<void>;
  error: string | null;
  success: string | null;
};

export function OwnerPanel({
  isOwner,
  treasury,
  feeBps,
  isPaused,
  loading,
  setTreasury,
  setFee,
  pause,
  unpause,
  error,
  success,
}: OwnerPanelProps) {
  const [nextTreasury, setNextTreasury] = useState(treasury);
  const [nextFee, setNextFee] = useState(String(feeBps));

  useEffect(() => {
    setNextTreasury(treasury);
  }, [treasury]);

  useEffect(() => {
    setNextFee(String(feeBps));
  }, [feeBps]);

  if (!isOwner) {
    return null;
  }

  const handleTreasurySubmit = async (event: FormEvent) => {
    event.preventDefault();
    await setTreasury(nextTreasury);
  };

  const handleFeeSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await setFee(nextFee);
  };

  return (
    <section className="glass-card section-stack owner-panel">
      <div>
        <div className="eyebrow">Owner controls</div>
        <h2>Protocol operations panel</h2>
        <p className="muted-text">Update treasury routing, tune fees, and freeze the vault if operational risk spikes.</p>
      </div>

      <div className="owner-grid">
        <form className="section-stack" onSubmit={handleTreasurySubmit}>
          <label className="field-label" htmlFor="new-treasury">
            New treasury address
          </label>
          <input
            id="new-treasury"
            className="input-dark mono"
            value={nextTreasury}
            onChange={(event) => setNextTreasury(event.target.value)}
            placeholder="0x..."
          />
          <button className="button-secondary" type="submit" disabled={loading}>
            Update Treasury
          </button>
        </form>

        <form className="section-stack" onSubmit={handleFeeSubmit}>
          <label className="field-label" htmlFor="new-fee">
            New fee in basis points
          </label>
          <input
            id="new-fee"
            className="input-dark mono"
            type="number"
            min="0"
            max="1000"
            value={nextFee}
            onChange={(event) => setNextFee(event.target.value)}
            placeholder="500"
          />
          <button className="button-secondary" type="submit" disabled={loading}>
            Update Fee
          </button>
        </form>
      </div>

      <button className="button-primary" onClick={() => void (isPaused ? unpause() : pause())} disabled={loading}>
        {isPaused ? "Unpause Vault" : "Pause Vault"}
      </button>

      {success ? <div className="message success">{success}</div> : null}
      {error ? <div className="message error">{error}</div> : null}
    </section>
  );
}

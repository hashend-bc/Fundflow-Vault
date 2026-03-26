import { ethers } from "ethers";
import { ConnectWallet } from "./components/ConnectWallet";
import { DepositForm } from "./components/DepositForm";
import { NetworkGuard } from "./components/NetworkGuard";
import { OwnerPanel } from "./components/OwnerPanel";
import { PauseBanner } from "./components/PauseBanner";
import { VaultStats } from "./components/VaultStats";
import { WithdrawButton } from "./components/WithdrawButton";
import { useFundFlow } from "./hooks/useFundFlow";

const styles = `
  :root {
    color-scheme: dark;
    --bg: #08111f;
    --bg-soft: rgba(10, 22, 38, 0.86);
    --card: rgba(10, 20, 35, 0.82);
    --card-border: rgba(0, 212, 255, 0.18);
    --text: #e8f4ff;
    --muted: #8ca9c4;
    --accent: #00d4ff;
    --accent-soft: rgba(0, 212, 255, 0.18);
    --danger: #ff7b72;
    --success: #2dd4bf;
    --shadow: 0 18px 64px rgba(0, 0, 0, 0.35);
  }

  * { box-sizing: border-box; }
  html, body, #root {
    margin: 0;
    min-height: 100%;
    background:
      linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px),
      radial-gradient(circle at top, rgba(0, 212, 255, 0.16), transparent 30%),
      radial-gradient(circle at 80% 20%, rgba(0, 212, 255, 0.12), transparent 24%),
      var(--bg);
    background-size: 32px 32px, 32px 32px, auto, auto, auto;
    color: var(--text);
    font-family: "Inter", sans-serif;
  }

  body { min-height: 100vh; }
  h1, h2, h3, p { margin: 0; }
  button, input { font: inherit; }
  .mono { font-family: "IBM Plex Mono", monospace; }
  .app-shell {
    min-height: 100vh;
    padding: 24px;
  }
  .container {
    max-width: 1200px;
    margin: 0 auto;
    display: grid;
    gap: 24px;
  }
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand {
    display: grid;
    gap: 8px;
  }
  .brand h1 {
    font-size: clamp(2.2rem, 4vw, 3.5rem);
    letter-spacing: -0.04em;
  }
  .brand p {
    color: var(--muted);
    max-width: 680px;
    line-height: 1.6;
  }
  .eyebrow {
    color: var(--accent);
    text-transform: uppercase;
    letter-spacing: 0.12em;
    font-size: 0.74rem;
    font-weight: 700;
  }
  .glass-card {
    background: var(--card);
    border: 1px solid var(--card-border);
    border-radius: 24px;
    padding: 24px;
    box-shadow: var(--shadow);
    backdrop-filter: blur(14px);
  }
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 18px;
  }
  .stat-label {
    color: var(--muted);
    font-size: 0.95rem;
    margin-bottom: 12px;
  }
  .stat-value {
    font-size: 1.7rem;
    line-height: 1.2;
    word-break: break-word;
  }
  .dashboard-grid {
    display: grid;
    grid-template-columns: 1.35fr 0.9fr;
    gap: 24px;
  }
  .section-stack {
    display: grid;
    gap: 18px;
  }
  .compact-card { align-self: start; }
  .field-label {
    color: var(--muted);
    font-size: 0.92rem;
  }
  .input-dark {
    width: 100%;
    padding: 14px 16px;
    border-radius: 16px;
    border: 1px solid rgba(140, 169, 196, 0.2);
    background: rgba(6, 15, 28, 0.95);
    color: var(--text);
    outline: none;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }
  .input-dark:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 4px rgba(0, 212, 255, 0.12);
  }
  .button-primary,
  .button-secondary {
    border: none;
    cursor: pointer;
    min-height: 48px;
    border-radius: 16px;
    padding: 0 18px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    transition: transform 0.18s ease, opacity 0.18s ease, box-shadow 0.18s ease;
    font-weight: 600;
  }
  .button-primary {
    background: linear-gradient(135deg, #00d4ff 0%, #15f5d0 100%);
    color: #05131d;
    box-shadow: 0 14px 28px rgba(0, 212, 255, 0.24);
  }
  .button-secondary {
    background: rgba(0, 212, 255, 0.1);
    color: var(--text);
    border: 1px solid rgba(0, 212, 255, 0.24);
  }
  .button-primary:hover,
  .button-secondary:hover {
    transform: translateY(-1px);
  }
  .button-primary:disabled,
  .button-secondary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }
  .pause-banner {
    position: sticky;
    top: 0;
    z-index: 10;
    background: linear-gradient(90deg, rgba(255, 123, 114, 0.92), rgba(255, 184, 108, 0.92));
    color: #230d07;
    padding: 14px 18px;
    border-radius: 18px;
    font-weight: 800;
    box-shadow: var(--shadow);
  }
  .preview-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px;
    color: var(--muted);
    font-size: 0.92rem;
  }
  .message {
    border-radius: 16px;
    padding: 12px 14px;
    font-size: 0.94rem;
  }
  .message.success {
    color: #b7fff1;
    background: rgba(45, 212, 191, 0.12);
    border: 1px solid rgba(45, 212, 191, 0.28);
  }
  .message.error {
    color: #ffd2cf;
    background: rgba(255, 123, 114, 0.1);
    border: 1px solid rgba(255, 123, 114, 0.2);
  }
  .muted-text {
    color: var(--muted);
    line-height: 1.65;
  }
  .overlay-shell {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 24px;
  }
  .overlay-card {
    max-width: 620px;
    width: 100%;
    background: rgba(6, 14, 24, 0.96);
    border: 1px solid rgba(0, 212, 255, 0.2);
    border-radius: 28px;
    padding: 32px;
    box-shadow: var(--shadow);
    display: grid;
    gap: 18px;
  }
  .overlay-card h1 {
    font-size: clamp(1.9rem, 4vw, 2.6rem);
    line-height: 1.1;
  }
  .overlay-card p {
    color: var(--muted);
    line-height: 1.7;
  }
  .owner-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 18px;
  }
  .owner-panel { margin-top: 4px; }
  .status-dot {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    background: var(--accent);
    box-shadow: 0 0 0 6px rgba(0, 212, 255, 0.12);
  }
  .hero-metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
  }
  .hero-metric {
    padding: 14px 16px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid rgba(140, 169, 196, 0.1);
  }
  .hero-metric-label {
    color: var(--muted);
    font-size: 0.85rem;
    margin-bottom: 8px;
  }
  .hero-metric-value {
    font-size: 1.1rem;
  }
  .spinner {
    width: 16px;
    height: 16px;
    border-radius: 999px;
    border: 2px solid rgba(5, 19, 29, 0.25);
    border-top-color: transparent;
    animation: spin 0.85s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @media (max-width: 960px) {
    .dashboard-grid {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 640px) {
    .app-shell {
      padding: 16px;
    }
    .topbar {
      flex-direction: column;
      align-items: flex-start;
    }
    .stat-value {
      font-size: 1.45rem;
    }
  }
`;

const formatAddress = (address: string) => (address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "Not set");

function App() {
  const {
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
    contractAddress,
  } = useFundFlow();

  return (
    <>
      <style>{styles}</style>
      <NetworkGuard chainId={chainId} account={account}>
        <div className="app-shell">
          <div className="container">
            {isPaused ? <PauseBanner /> : null}

            <header className="topbar glass-card">
              <div className="brand">
                <div className="eyebrow">FundFlow vault</div>
                <h1>Split fees cleanly. Keep balances liquid.</h1>
                <p>
                  Deposit ETH, route protocol fees straight to treasury, and preserve fully withdrawable user credit
                  inside a dark-fintech vault built for Sepolia testing.
                </p>
                <div className="hero-metrics">
                  <div className="hero-metric">
                    <div className="hero-metric-label">Sepolia chain</div>
                    <div className="hero-metric-value mono">{chainId ?? "—"}</div>
                  </div>
                  <div className="hero-metric">
                    <div className="hero-metric-label">Contract</div>
                    <div className="hero-metric-value mono">{formatAddress(contractAddress)}</div>
                  </div>
                  <div className="hero-metric">
                    <div className="hero-metric-label">Treasury route</div>
                    <div className="hero-metric-value mono">{formatAddress(treasury)}</div>
                  </div>
                  <div className="hero-metric">
                    <div className="hero-metric-label">Vault TVL</div>
                    <div className="hero-metric-value mono">{Number(ethers.formatEther(contractBalance)).toFixed(4)} ETH</div>
                  </div>
                </div>
              </div>

              <ConnectWallet account={account} loading={loading} connectWallet={connectWallet} />
            </header>

            <VaultStats
              userBalance={userBalance}
              contractBalance={contractBalance}
              feeBps={feeBps}
              treasury={treasury}
            />

            <section className="dashboard-grid">
              <DepositForm
                feeBps={feeBps}
                isPaused={isPaused}
                loading={loading}
                deposit={deposit}
                error={error}
                success={success}
              />

              <div className="section-stack">
                <WithdrawButton
                  userBalance={userBalance}
                  isPaused={isPaused}
                  loading={loading}
                  withdraw={withdraw}
                  error={error}
                  success={success}
                />

                <OwnerPanel
                  isOwner={isOwner}
                  treasury={treasury}
                  feeBps={feeBps}
                  isPaused={isPaused}
                  loading={loading}
                  setTreasury={setTreasury}
                  setFee={setFee}
                  pause={pause}
                  unpause={unpause}
                  error={error}
                  success={success}
                />
              </div>
            </section>
          </div>
        </div>
      </NetworkGuard>
    </>
  );
}

export default App;

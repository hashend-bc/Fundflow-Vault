import { ethers } from "ethers";

type VaultStatsProps = {
  userBalance: bigint;
  contractBalance: bigint;
  feeBps: bigint;
  treasury: string;
};

const formatEth = (value: bigint): string => Number(ethers.formatEther(value)).toFixed(4);
const formatFeePercent = (value: bigint): string => (Number(value) / 100).toFixed(2);
const shorten = (address: string): string => (address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "—");

export function VaultStats({ userBalance, contractBalance, feeBps, treasury }: VaultStatsProps) {
  const stats = [
    { label: "Your Balance", value: `${formatEth(userBalance)} ETH` },
    { label: "Contract TVL", value: `${formatEth(contractBalance)} ETH` },
    { label: "Fee %", value: `${formatFeePercent(feeBps)}%` },
    { label: "Treasury", value: shorten(treasury) },
  ];

  return (
    <section className="stats-grid">
      {stats.map((stat) => (
        <article className="glass-card" key={stat.label}>
          <div className="stat-label">{stat.label}</div>
          <div className="stat-value mono">{stat.value}</div>
        </article>
      ))}
    </section>
  );
}

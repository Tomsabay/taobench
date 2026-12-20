#!/usr/bin/env node
/**
 * TaoBench CLI — Multi-Subnet Bittensor Arbitrage, Metagraph Forensics & Finney RPC Verifier.
 * Usage:
 *   node src/cli/taobench.mjs compare [--json]
 *   node src/cli/taobench.mjs route [--profile coding|tee-confidential|reasoning|batch-llm] [--tokens 80] [--tee] [--baseline claude-3-7-sonnet] [--json]
 *   node src/cli/taobench.mjs audit <netuid> [--json]
 *   node src/cli/taobench.mjs fleet [--json]
 *   node src/cli/taobench.mjs rpc [--json]
 */

import { fileURLToPath } from 'node:url';
import {
  fetchChutesNodes,
  fetchFinneyRpcStatus,
} from '../core/clients.mjs';
import {
  auditSubnet,
  compareTrackedSubnets,
  routeInferenceWorkload,
  summarizeGpuFleet,
} from '../core/engine.mjs';

export function parseCliArgs(argv) {
  const args = argv.slice(2);
  const command = args[0] || 'help';
  const flags = {};
  const positionals = [];

  for (let i = 1; i < args.length; i += 1) {
    const token = args[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positionals.push(token);
    }
  }
  return { command, flags, positionals };
}

function formatTable(headers, rows) {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length))
  );
  const line = (cols) => cols.map((c, i) => String(c ?? '').padEnd(widths[i])).join('  ');
  return [
    line(headers),
    widths.map((w) => '-'.repeat(w)).join('  '),
    ...rows.map(line),
  ].join('\n');
}

export async function runCli(argv = process.argv) {
  const { command, flags, positionals } = parseCliArgs(argv);
  const asJson = Boolean(flags.json);

  if (command === 'help' || command === '--help' || command === '-h') {
    console.log(`TaoBench CLI v1.0.0 — Multi-Subnet Bittensor Arbitrage & Commodity Audit

Commands:
  compare                        Compare 10 live Bittensor subnets (health, emissions, Nakamoto, 100-TAO slippage)
  route [options]                Route AI workload to live SN64 Chutes models + compute savings vs OpenAI/Anthropic
    --profile <id>               coding | tee-confidential | reasoning | batch-llm (default: coding)
    --tokens <millions>          Monthly token volume in millions (default: profile default)
    --baseline <id>              gpt-4o | claude-3-7-sonnet | gemini-2-5-pro | aws-bedrock-llama-70b
    --tee                        Require hardware TEE confidential enclave
  audit <netuid>                 Deep live metagraph Gini/HHI/Nakamoto + AMM slippage + off-chain commodity audit
  fleet                          Live SN64 Chutes decentralized GPU fleet inventory (RTX 5090/H100/H200/A100)
  rpc                            Direct Subtensor Finney Mainnet JSON-RPC health & latest block proof
  --json                         Emit structured JSON output`);
    return 0;
  }

  if (command === 'compare') {
    const res = await compareTrackedSubnets();
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
      return 0;
    }
    console.log(
      `\nTaoBench Multi-Subnet Matrix | Finney Block #${res.network.finneyRpc.blockNumber} (${res.network.finneyRpc.peers} peers) | TAO $${res.network.taoUsd.toFixed(2)} | ${res.network.totalSubnetsOnChain} On-Chain Subnets\n`
    );
    const rows = res.subnets.map((s) => [
      `SN${s.netuid}`,
      s.name.slice(0, 16),
      s.health.grade,
      `${s.health.total}`,
      `${s.emissionPercent.toFixed(2)}%`,
      `${s.activeMiners}`,
      `${s.nakamoto}`,
      `${s.hhiNormalized.toFixed(3)}`,
      `${s.slippage100TaoPct.toFixed(2)}%`,
      s.commodityVerified ? 'VERIFIED' : 'ONCHAIN',
    ]);
    console.log(
      formatTable(
        ['NETUID', 'SUBNET', 'GRD', 'SCORE', 'EMISS%', 'MINERS', 'NAK', 'HHI', '100T SLIP', 'PROOF'],
        rows
      )
    );
    return 0;
  }

  if (command === 'route') {
    const res = await routeInferenceWorkload({
      profile: typeof flags.profile === 'string' ? flags.profile : 'coding',
      monthlyMillions: flags.tokens ? Number(flags.tokens) : null,
      teeOnly: Boolean(flags.tee),
      baseline: typeof flags.baseline === 'string' ? flags.baseline : null,
    });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
      return 0;
    }
    const activeVol = res.recommended[0]?.arbitrage?.monthlyMillions ?? res.profile.defaultMonthlyMillions;
    console.log(
      `\nTaoBench SN64 Chutes Arbitrage | Profile: ${res.profile.label} | ${activeVol}M tok/mo vs ${res.baseline.label} | ${res.totalCatalogModels} catalog models (${res.gpuFleet.totalIdle} idle GPUs)\n`
    );
    const rows = res.recommended.map((m) => [
      m.name.slice(0, 38),
      m.tee ? 'TEE' : 'STD',
      `$${m.inputPerMUsd.toFixed(3)}/$${m.outputPerMUsd.toFixed(3)}`,
      `${(m.utilization5m * 100).toFixed(1)}%`,
      `$${m.arbitrage.decentralizedMonthlyUsd.toFixed(0)}/mo`,
      `-${m.arbitrage.savingsPct.toFixed(1)}%`,
      `$${m.arbitrage.annualSavingsUsd.toLocaleString()}/yr`,
    ]);
    console.log(
      formatTable(
        ['MODEL (SN64 CHUTES)', 'ENC', 'IN/OUT $/1M', 'UTIL5M', 'SN64 COST', 'SAVED%', 'ANNUAL SAVINGS'],
        rows
      )
    );
    return 0;
  }

  if (command === 'audit') {
    const netuid = Number(positionals[0] || flags.netuid || 64);
    const res = await auditSubnet(netuid);
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
      return 0;
    }
    console.log(`\nTaoBench Deep Audit — SN${res.netuid} ${res.name} (${res.category})`);
    console.log(`Grade: ${res.health.grade} (${res.health.total}/100) | Flags: ${res.health.flags.join(' | ') || 'None'}`);
    console.log(
      `Market: Price=${res.market.priceTao.toFixed(6)} TAO | Mcap=${res.market.marketCapTao.toFixed(0)} TAO | Emission=${res.market.emissionPercent.toFixed(2)}% | 2% Down Depth=$${res.market.depthDown2PctUsd.toFixed(0)}`
    );
    console.log(
      `Metagraph (${res.metagraph.totalNeurons} neurons): Miner Gini=${res.metagraph.minerIncentiveConcentration.gini.toFixed(3)} | Validator Nakamoto=${res.metagraph.validatorStakeConcentration.nakamoto} | On-Chain Nakamoto=${res.metagraph.onChainNakamoto}`
    );
    console.log(
      `dTAO AMM Slippage (x*y=k): 10 TAO=${res.slippage.tao10.buySlippagePct}% | 100 TAO=${res.slippage.tao100.buySlippagePct}% | 1000 TAO=${res.slippage.tao1000.buySlippagePct}%`
    );
    console.log(`Commodity Proof: ${res.commodityProof.summary}`);
    return 0;
  }

  if (command === 'fleet') {
    const { nodes, latencyMs } = await fetchChutesNodes();
    const fleet = summarizeGpuFleet(nodes);
    if (asJson) {
      console.log(JSON.stringify({ ...fleet, latencyMs }, null, 2));
      return 0;
    }
    console.log(
      `\nSN64 Chutes Live GPU Fleet (${latencyMs}ms) | Total Idle: ${fleet.totalIdle} | Provisioned: ${fleet.totalProvisioned} | SKUs: ${fleet.skuCount}\n`
    );
    console.log(
      formatTable(
        ['GPU SKU', 'IDLE', 'PROVISIONED', 'TOTAL'],
        fleet.allSkus.map((r) => [r.gpu, r.idle, r.provisioned, r.total])
      )
    );
    return 0;
  }

  if (command === 'rpc') {
    const rpc = await fetchFinneyRpcStatus();
    if (asJson) {
      console.log(JSON.stringify(rpc, null, 2));
      return 0;
    }
    console.log(
      `Finney Mainnet RPC OK | Endpoint: ${rpc.endpoint} | Block: #${rpc.blockNumber} (${rpc.blockHex}) | Peers: ${rpc.peers} | Syncing: ${rpc.isSyncing} | Latency: ${rpc.latencyMs}ms`
    );
    return 0;
  }

  throw new Error(`Unknown command: ${command}. Run with --help for usage.`);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  runCli(process.argv).catch((err) => {
    console.error(`TaoBench error: ${err?.message || err}`);
    process.exit(1);
  });
}

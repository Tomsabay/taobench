# TaoBench — Multi-Subnet Bittensor AI Arbitrage, Commodity Audit & MCP Terminal

[![CI](https://github.com/Tomsabay/taobench/actions/workflows/ci.yml/badge.svg)](https://github.com/Tomsabay/taobench/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)

**Live Web Terminal (Zero API Keys, 100% Live Mainnet):** https://tomsabay.github.io/taobench/  
**Built for:** 2026 Bittensor Global Hackathon — **Track 3: Build with Bittensor Subnets**  
**Latest Release:** **v1.2.0** — adds direct browser **Finney RPC Block-Hash Anchoring (`SHA-256` Web Crypto Audit Receipts)**, 1-click **`1200×675` Executive Audit PNG** & runnable **`docker-compose.taobench.yml`** exports, **SN64 Serverless vs. SN51 Lium Dedicated GPU Break-Even Calculator**, optional client-side **BYOK Live SN64 Chutes Inference Probe**, and all **5/5 live in-browser MCP JSON-RPC tools**.

---

## Why TaoBench?

AI engineering teams and dTAO capital allocators face two blind spots on Bittensor today:

1. **Inference Procurement Blind Spot:** Open-weight and hardware-TEE models on **Subnet 64 (Chutes)** routinely price **85–98% below** OpenAI, Anthropic, and AWS Bedrock (e.g., `google/gemma-4-26B-A4B-it-TEE` at `$0.04/$0.146` per 1M tokens with `>1M` live calls and `3,800+` idle GPUs), yet engineering teams lack a real-time router that balances price, live 5-minute GPU congestion, and TEE enclave verification.
2. **Commodity-vs-Emission Blind Spot:** High dTAO emissions do not automatically mean deep decentralization or liquid pools. For example, on live Finney Mainnet, **SN64 Chutes** (`Nakamoto=34, HHI=0.019, 100-TAO slippage=0.06%`) and **SN50 Synth** (`221 miners, Nakamoto=28, HHI=0.018`) look fundamentally different from subnets with `<= 5` Nakamoto concentration or `> 1%` 100-TAO slippage.

**TaoBench** solves both in one zero-dependency stack: a **live browser terminal**, a **Node.js CLI/SDK**, and a **Model Context Protocol (MCP) server** uniting **10 distinct Bittensor subnets** plus direct **Subtensor Finney Mainnet JSON-RPC**.

## Live Mainnet Screenshots (`v1.2.0`)

| AI Cost & TEE Router + SN64/SN51 Break-Even + Finney SHA-256 Receipt | 10-Subnet Commodity Matrix + Live 256-UID Metagraph |
|---|---|
| ![SN64 Arbitrage & Finney SHA-256 Receipt](./docs/assets/shot_01_arbitrage.png) | ![10-Subnet Commodity & Risk Matrix](./docs/assets/shot_02_matrix.png) |

| Constant-Product dTAO AMM Slippage Simulator (`x·y=k`) | Interactive In-Browser MCP JSON-RPC 2.0 Playground (`verify_finney_rpc_state`) |
|---|---|
| ![dTAO AMM Slippage Simulator](./docs/assets/shot_03_amm.png) | ![MCP JSON-RPC 2.0 Playground](./docs/assets/shot_04_mcp.png) |

---

## Architecture & Multi-Subnet Integration (10 Distinct Subnets)

```mermaid
flowchart LR
  subgraph LIVE["Live Bittensor Mainnet Sources (Zero API Keys)"]
    RPC["Subtensor Finney RPC<br/>(entrypoint-finney.opentensor.ai)"]
    TAO["Taoswap Public API<br/>(v2/subnets, metagraph, miner-rewards)"]
    SN64["SN64 Chutes Live API<br/>(492 models, 5m util, /nodes GPU fleet)"]
    HF["Off-Chain Commodity Proofs<br/>(SN13 macrocosm-os, SN120 Affine, SN18 Zeus)"]
  end

  subgraph CORE["TaoBench Quantitative Core (Zero External Deps)"]
    ARB["SN64 Cost & TEE<br/>Arbitrage Engine"]
    META["Per-UID Metagraph<br/>Gini / HHI / Nakamoto"]
    AMM["Constant-Product dTAO<br/>AMM Slippage (x·y=k)"]
    SCORE["Composite Production<br/>Readiness Grader (A–F)"]
  end

  subgraph SURFACES["Three Usable Interfaces"]
    WEB["Live Web Terminal<br/>(GitHub Pages, CORS=*)"]
    CLI["taobench CLI<br/>(compare / route / audit / fleet / rpc)"]
    MCP["taobench-mcp<br/>(JSON-RPC 2.0 stdio, 5 tools)"]
  end

  RPC --> CORE
  TAO --> CORE
  SN64 --> CORE
  HF --> CORE
  CORE --> WEB
  CORE --> CLI
  CORE --> MCP
```

### Integrated Bittensor Subnets

| NetUID | Subnet | Commodity Domain | Live Signals Integrated |
|---|---|---|---|
| **SN64** | **Chutes** | Serverless AI & Hardware TEE Inference | `492` live models, live USD/TAO per-1M pricing, 5m/15m utilization, `3,800+` live GPU fleet SKUs, 256-UID metagraph, dTAO AMM pool |
| **SN51** | **Lium (Celium)** | Decentralized Bare-Metal GPU Compute | Live emissions, pool liquidity, AMM slippage, metagraph concentration |
| **SN120** | **Affine** | Verifiable Agent & Reasoning Benchmarks | Live on-chain metagraph + live HuggingFace `Affine-Earth` benchmark dataset verification |
| **SN50** | **Synth** | Probabilistic Crypto/Macro Price Forecasts | Live 221-miner decentralization audit (`Nakamoto`, `HHI`), dTAO liquidity depth |
| **SN13** | **Data Universe** | Decentralized Web & Social Data Corpus | Live on-chain metagraph + live HuggingFace `macrocosm-os` dataset liveness |
| **SN18** | **Zeus** | Atmospheric & Energy Weather Forecasting | Live on-chain metagraph + live HuggingFace `orpheus-zeus` artifact liveness |
| **SN4** | **Targon** | Confidential Fast Inference | Live concentration risk audit (`active_miners`, `Nakamoto`, `HHI`) & pool slippage |
| **SN8** | **Vanta (Taoshi PTN)** | Proprietary Quant Trading Signals | Live emission share vs cartel/HHI concentration & AMM slippage |
| **SN19** | **BlockMachine** | High-Throughput Inference | Live metagraph, validator stake distribution & pool depth |
| **SN22** | **Desearch** | Agentic Web & Social Search | Live miner breadth, liquidity & slippage audit |
| **SN0** | **Subtensor Finney** | Base Chain Consensus | Direct JSON-RPC `system_health` + `chain_getHeader` block & peer proof |

---

## Verified Live Mainnet Output (Real Execution)

```text
TaoBench Multi-Subnet Matrix | Finney Block #9766108 (128 peers) | TAO $178.63 | 142 On-Chain Subnets

NETUID  SUBNET         GRD  SCORE  EMISS%  MINERS  NAK  HHI    100T SLIP  PROOF
------  -------------  ---  -----  ------  ------  ---  -----  ---------  --------
SN64    Chutes         A    88.2   7.12%   14      34   0.019  0.06%      VERIFIED
SN120   Affine         B    81.4   5.59%   200     11   0.042  0.14%      VERIFIED
SN51    lium.io        B    76.3   12.67%  71      9    0.051  0.06%      ONCHAIN
SN50    Synth          B    71.0   0.13%   221     28   0.018  0.93%      ONCHAIN
SN13    Data Universe  C    66.6   0.06%   230     7    0.065  0.65%      VERIFIED
SN18    Zeus           C    60.6   0.02%   34      7    0.059  1.22%      VERIFIED
SN4     Targon         C    59.3   6.54%   3       5    0.126  0.07%      ONCHAIN
SN8     Vanta          C    58.3   4.89%   16      5    0.150  0.11%      ONCHAIN
SN19    blockmachine   C    58.0   0.58%   28      10   0.047  0.36%      ONCHAIN
SN22    Desearch       D    57.4   0.01%   246     7    0.089  1.50%      ONCHAIN
```

---

## Quickstart (Node 20+, Zero `npm install` Needed)

```bash
git clone https://github.com/Tomsabay/taobench.git
cd taobench

# 1. Deterministic unit & MCP protocol test suite (10/10 tests)
npm test

# 2. Live Bittensor Mainnet integration test suite (4/4 live RPC + Chutes + Taoswap tests)
npm run test:live

# 3. CLI commands
node src/cli/taobench.mjs compare
node src/cli/taobench.mjs route --profile coding --tokens 80 --tee
node src/cli/taobench.mjs audit 64
node src/cli/taobench.mjs fleet
node src/cli/taobench.mjs rpc
```

## MCP Server Integration (Claude Desktop / Cursor / AI Agents)

Add `taobench-mcp` to your MCP client config:

```json
{
  "mcpServers": {
    "taobench": {
      "command": "node",
      "args": ["/absolute/path/to/taobench/src/mcp/server.mjs"]
    }
  }
}
```

Exposes 5 live tools:
- `route_inference_sn64`
- `audit_subnet_metagraph`
- `compare_multi_subnet_health`
- `get_gpu_fleet_capacity`
- `verify_finney_rpc_state`

---

## Go-To-Market & Commercialization

See [PITCH.md](./PITCH.md) for target buyer segments, pricing model, unit economics, and post-hackathon roadmap.

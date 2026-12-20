# TaoBench — Product & Go-To-Market Pitch

**Track:** 2026 Bittensor Global Hackathon — Track 3 (`Build with Bittensor Subnets`)  
**Live Terminal:** https://tomsabay.github.io/taobench/  
**Repository (MIT):** https://github.com/Tomsabay/taobench

---

## 1. The Market Problem

Bittensor's dTAO transition created `140+` live commodity markets backed by real decentralized GPU fleets, verifiable agent benchmarks, and forecasting networks. Yet two high-intent customer segments still hesitate to adopt Bittensor subnets in production:

1. **AI Application & Agent Teams (`$5k–$100k/mo` LLM spend):** Want the `85–98%` cost reduction and hardware-TEE privacy available on **SN64 Chutes**, but need real-time utilization filtering, automatic fallback routing, and transparent cost telemetry before migrating off OpenAI/Anthropic/AWS Bedrock.
2. **dTAO Stakers, Subnet Treasuries & Liquid Funds:** Struggle to separate subnets with real off-chain commodity output and deep AMM liquidity from concentrated, emission-heavy subnets where a `250 TAO` unstake triggers `5–15%` slippage.

---

## 2. The TaoBench Solution

TaoBench turns **10 live Bittensor subnets + Finney Mainnet RPC** into one actionable decision & execution layer:

- **SN64 AI Cost & TEE Arbitrage Router:** Ranks `492` live Chutes models by real USD/TAO pricing, 5m/15m GPU congestion, historical invocation reliability, and hardware TEE enclave support — emitting a copy-paste OpenAI-compatible router with automatic fallback.
- **10-Subnet Commodity Proof & Risk Matrix:** Grades `SN64, SN120, SN51, SN50, SN13, SN18, SN4, SN8, SN19, SN22` live from Finney metagraphs (`Miner Gini`, `Validator Nakamoto`, `HHI`, `2% down depth`, `100-TAO slippage`) paired with off-chain commodity checks (live Chutes GPU fleet + HuggingFace `macrocosm-os` / `Affine-Earth` / `orpheus-zeus` dataset freshness).
- **Exact Constant-Product dTAO AMM Slippage Simulator (`x · y = k`):** Calculates exact buy/sell price impact across all 10 subnet pools before staking capital.
- **Agent-Native MCP Server (`taobench-mcp`):** Gives any Claude, Cursor, LangChain, or autonomous finance agent direct programmatic access to all 5 live Bittensor tools over JSON-RPC 2.0.

---

## 3. Competitive Advantage vs. Centralized & Single-Subnet Tools

| Capability | OpenRouter / Portkey | Single-Subnet Explorer | **TaoBench** |
|---|---|---|---|
| Hardware TEE Filter + Live GPU Fleet | No GPU fleet telemetry | No inference routing | **Yes (SN64 492 models + 3,800+ live GPUs)** |
| Multi-Subnet Commodity Proof | N/A | On-chain price only | **Yes (10 subnets + off-chain HF/Chutes probes)** |
| Exact dTAO `x·y=k` Slippage Matrix | N/A | Manual per-pool | **Yes (side-by-side 10–5,000 TAO slider)** |
| Agent-Native MCP Server (Zero Keys) | Paid proxy required | No | **Yes (5 stdio JSON-RPC tools, MIT OSS)** |

---

## 4. Go-To-Market & Monetization Roadmap

### Customer Acquisition Channels
1. **Open-Source Bottom-Up Adoption:** Zero-dependency `taobench` CLI + `taobench-mcp` distributed through MCP directories, GitHub, and Bittensor subnet developer communities (free public tier drives immediate engineering pull).
2. **Subnet-Team Embeds & Badges:** Embeddable "Commodity-Verified Grade" cards and slippage widgets for Bittensor subnet founders proving decentralization to allocators.
3. **AI FinOps Migration Audits:** Direct outreach to startups spending `>$10k/mo` on Anthropic/OpenAI using live TaoBench annual savings reports (`$50k–$250k/yr` verified savings on SN64 TEE).

### Revenue Model (Sustainable Beyond Emissions)
- **Open-Core OSS (`$0`):** Web terminal, CLI, local MCP server, 10-subnet live audit.
- **TaoBench Pro API & Hosted Multi-Subnet Failover Gateway (`$99–$499/mo` SaaS):** Managed low-latency SN64/SN4/SN19 multi-subnet failover router with SLA alerts, historical metagraph cartel-drift webhooks, and SOC2/TEE audit logs.
- **Institutional dTAO Execution & Risk Feeds (`$1,500+/mo`):** Custom slippage-aware rebalancing alerts and multi-subnet commodity verification endpoints for TAO funds and validator operators.

### 90-Day Post-Hackathon Roadmap
- **Month 1:** Add authenticated multi-subnet live inference benchmarking (latency & TTFT probes across SN64 Chutes, SN4 Targon, SN19 BlockMachine) + npm publish (`npx taobench`).
- **Month 2:** Launch hosted Streamable HTTP MCP gateway with webhook alerts for Nakamoto/HHI drops and dTAO liquidity drains.
- **Month 3:** Onboard first 20 paying AI engineering teams & TAO allocators to TaoBench Pro.

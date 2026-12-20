import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditSubnet,
  compareTrackedSubnets,
  routeInferenceWorkload,
  summarizeGpuFleet,
} from '../src/core/engine.mjs';
import { handleMcpRequest, MCP_TOOLS } from '../src/mcp/server.mjs';
import { parseCliArgs } from '../src/cli/taobench.mjs';

const MOCK_CHUTES = {
  total: 2,
  latencyMs: 42,
  items: [
    {
      chute_id: 'c-tee',
      name: 'google/gemma-4-26B-A4B-it-TEE',
      public: true,
      disabled: false,
      tee: true,
      standard_template: 'vllm',
      invocation_count: 1_000_000,
      supported_gpus: ['pro_6000'],
      current_estimated_price: {
        per_million_tokens: { input: { usd: 0.04 }, output: { usd: 0.146 } },
        usd: { hour: 2.25 },
      },
    },
    {
      chute_id: 'c-std',
      name: 'deepseek-ai/DeepSeek-V4.1-Flash',
      public: true,
      disabled: false,
      tee: false,
      standard_template: 'vllm',
      invocation_count: 50_000,
      supported_gpus: ['h200'],
      current_estimated_price: {
        per_million_tokens: { input: { usd: 0.55 }, output: { usd: 1.4 } },
        usd: { hour: 40 },
      },
    },
  ],
};

const MOCK_UTIL = {
  latencyMs: 35,
  entries: [
    { chute_id: 'c-tee', utilization_5m: 0.08, utilization_15m: 0.09 },
    { chute_id: 'c-std', utilization_5m: 0.92, utilization_15m: 0.90 }, // congested!
  ],
};

const MOCK_NODES = {
  latencyMs: 20,
  nodes: {
    '5090': { idle: 75, provisioned: 10 },
    h200: { idle: 12, provisioned: 48 },
  },
};

const MOCK_SUBNETS = {
  latencyMs: 60,
  subnets: [
    {
      id: 64,
      name: 'Chutes',
      symbol: 'ش',
      price: 0.0539,
      price_evolution_h_24: 2.4,
      price_evolution_d_7: 8.1,
      market_cap: 323202,
      fdv_usd: 57_000_000,
      volume_24h_usd: 3_100_000,
      emission_percent: 7.12,
      registration_cost: 0.0005,
      root_in_pool: 15000,
      alpha_in_pool: 278293,
      depth_down_2pct_usd: 315000,
      depth_up_2pct_usd: 320000,
      holders_count: 4200,
      active_miners: 14,
      nakamoto_coefficient: 34,
      hhi_normalized: 0.019,
      top10_share: 0.25,
    },
    {
      id: 13,
      name: 'Data Universe',
      symbol: 'د',
      price: 0.0033,
      price_evolution_h_24: -1.1,
      market_cap: 19419,
      volume_24h_usd: 180_000,
      emission_percent: 0.06,
      root_in_pool: 1200,
      alpha_in_pool: 363636,
      depth_down_2pct_usd: 26626,
      active_miners: 230,
      nakamoto_coefficient: 7,
      hhi_normalized: 0.065,
    },
  ],
};

test('routeInferenceWorkload filters congested models and respects TEE requirement', async () => {
  const res = await routeInferenceWorkload(
    { profile: 'tee-confidential', monthlyMillions: 50, teeOnly: true },
    {
      fetchChutesModels: async () => MOCK_CHUTES,
      fetchChutesUtilization: async () => MOCK_UTIL,
      fetchChutesNodes: async () => MOCK_NODES,
    }
  );
  assert.equal(res.recommended.length, 1);
  assert.equal(res.recommended[0].name, 'google/gemma-4-26B-A4B-it-TEE');
  assert.equal(res.recommended[0].tee, true);
  assert.ok(res.recommended[0].arbitrage.savingsPct > 95);
  assert.equal(res.gpuFleet.totalIdle, 87);
  assert.match(res.codeSnippet, /https:\/\/llm\.chutes\.ai\/v1/);
});

test('auditSubnet computes metagraph Gini/Nakamoto, AMM slippage, and commodity verification', async () => {
  const res = await auditSubnet(64, {
    fetchTaoswapSubnets: async () => MOCK_SUBNETS,
    fetchTaoswapMetagraph: async () => ({
      subnet: { id: 64 },
      count: 4,
      neurons: [
        { uid: 1, is_validator: false, incentive: 0.4, stake: 0 },
        { uid: 2, is_validator: false, incentive: 0.4, stake: 0 },
        { uid: 3, is_validator: false, incentive: 0.2, stake: 0 },
        { uid: 4, is_validator: true, incentive: 0, stake: 50000 },
      ],
    }),
    fetchChutesModels: async () => MOCK_CHUTES,
  });
  assert.equal(res.netuid, 64);
  assert.equal(res.commodityProof.verified, true);
  assert.equal(res.metagraph.minerIncentiveConcentration.activeCount, 3);
  assert.ok(res.slippage.tao100.buySlippagePct < 1.0);
  assert.equal(res.health.grade, 'A');
});

test('compareTrackedSubnets merges Taoswap, Chutes, HuggingFace, and Finney RPC cleanly', async () => {
  const res = await compareTrackedSubnets({
    fetchTaoswapSubnets: async () => MOCK_SUBNETS,
    fetchTaoswapMinerRewards: async () => ({ date: '2026-12-20', taoUsd: 178.5, subnets: [] }),
    fetchChutesModels: async () => MOCK_CHUTES,
    fetchChutesNodes: async () => MOCK_NODES,
    fetchFinneyRpcStatus: async () => ({ peers: 128, blockNumber: 9765000, endpoint: 'https://entrypoint-finney.opentensor.ai/', latencyMs: 80 }),
    fetchHuggingFaceOrgArtifacts: async (org) => ({ org, kind: 'datasets', count: 4, latestId: `${org}/demo` }),
  });
  assert.equal(res.subnets.length, 2);
  assert.equal(res.network.finneyRpc.blockNumber, 9765000);
  const sn13 = res.subnets.find((s) => s.netuid === 13);
  assert.equal(sn13.commodityVerified, true);
  assert.match(sn13.commodityNote, /macrocosm-os/);
});

test('MCP JSON-RPC server lists 5 tools and executes tool calls cleanly', async () => {
  const init = await handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(init.result.serverInfo.name, 'taobench-mcp');

  const list = await handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(list.result.tools.length, MCP_TOOLS.length);
  assert.equal(MCP_TOOLS.length, 5);

  const call = await handleMcpRequest(
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_gpu_fleet_capacity', arguments: {} } },
    { fetchChutesNodes: async () => MOCK_NODES }
  );
  const body = JSON.parse(call.result.content[0].text);
  assert.equal(body.totalIdle, 87);
  assert.equal(body.totalProvisioned, 58);

  const bad = await handleMcpRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'nonexistent', arguments: {} },
  });
  assert.equal(bad.error.code, -32601);
});

test('parseCliArgs handles subcommands, flags, and positionals', () => {
  const parsed = parseCliArgs(['node', 'taobench.mjs', 'route', '--profile', 'coding', '--tee', '--json']);
  assert.equal(parsed.command, 'route');
  assert.equal(parsed.flags.profile, 'coding');
  assert.equal(parsed.flags.tee, true);
  assert.equal(parsed.flags.json, true);

  const auditParsed = parseCliArgs(['node', 'taobench.mjs', 'audit', '64']);
  assert.equal(auditParsed.command, 'audit');
  assert.deepEqual(auditParsed.positionals, ['64']);

  const fleet = summarizeGpuFleet(MOCK_NODES.nodes);
  assert.equal(fleet.skuCount, 2);
});

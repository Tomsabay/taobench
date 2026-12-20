import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchFinneyRpcStatus } from '../src/core/clients.mjs';
import {
  auditSubnet,
  compareTrackedSubnets,
  routeInferenceWorkload,
} from '../src/core/engine.mjs';

const RUN_LIVE = process.env.TAOBENCH_LIVE === '1';

test('LIVE MAINNET: Finney Subtensor RPC returns healthy peers and positive block height', { skip: !RUN_LIVE }, async () => {
  const rpc = await fetchFinneyRpcStatus();
  assert.ok(rpc.peers > 0, `Expected peers > 0, got ${rpc.peers}`);
  assert.ok(rpc.blockNumber > 5_000_000, `Expected Finney block > 5M, got ${rpc.blockNumber}`);
});

test('LIVE MAINNET: routeInferenceWorkload returns live SN64 Chutes TEE models with positive savings', { skip: !RUN_LIVE }, async () => {
  const res = await routeInferenceWorkload({ profile: 'tee-confidential', monthlyMillions: 50, teeOnly: true });
  assert.ok(res.totalCatalogModels > 50, `Expected >50 Chutes models, got ${res.totalCatalogModels}`);
  assert.ok(res.recommended.length >= 1, 'Expected at least 1 eligible TEE model');
  assert.equal(res.recommended[0].tee, true);
  assert.ok(res.recommended[0].arbitrage.savingsPct > 30, 'Expected substantial savings vs GPT-4o');
  assert.ok(res.gpuFleet.totalIdle > 0, 'Expected live idle GPUs on Chutes');
});

test('LIVE MAINNET: compareTrackedSubnets aggregates >=8 live Bittensor subnets cleanly', { skip: !RUN_LIVE }, async () => {
  const res = await compareTrackedSubnets();
  assert.ok(res.subnets.length >= 8, `Expected >=8 tracked subnets, got ${res.subnets.length}`);
  assert.ok(res.network.taoUsd > 0, 'Expected live TAO USD price');
  assert.ok(res.subnets.some((s) => s.netuid === 64 && s.commodityVerified), 'Expected SN64 live-verified');
});

test('LIVE MAINNET: auditSubnet(64) computes live metagraph Gini and AMM slippage', { skip: !RUN_LIVE }, async () => {
  const res = await auditSubnet(64);
  assert.equal(res.netuid, 64);
  assert.ok(res.metagraph.totalNeurons > 100);
  assert.equal(res.slippage.tao100.valid, true);
  assert.equal(res.commodityProof.verified, true);
});

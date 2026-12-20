import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeConcentration,
  computeGini,
  computeInferenceArbitrage,
  scoreSubnetHealth,
  simulateDtaoSlippage,
} from '../src/core/math.mjs';

test('computeGini returns 0 for equal distribution and approaches 1 for monopoly', () => {
  assert.equal(computeGini([10, 10, 10, 10]), 0);
  assert.equal(computeGini([]), 0);
  assert.equal(computeGini([0, 0, 0]), 0);
  const monopoly = computeGini([0, 0, 0, 0, 0, 0, 0, 0, 0, 100]);
  assert.ok(monopoly >= 0.89 && monopoly <= 0.91, `Expected ~0.9, got ${monopoly}`);
});

test('computeConcentration computes exact Nakamoto, HHI, and top shares', () => {
  const even = computeConcentration([25, 25, 25, 25], 0.5);
  assert.equal(even.activeCount, 4);
  assert.equal(even.nakamoto, 2);
  assert.equal(even.hhi, 0.25);
  assert.equal(even.hhiNormalized, 0);
  assert.equal(even.top1Share, 0.25);

  const cartel = computeConcentration([60, 20, 10, 10], 0.5);
  assert.equal(cartel.nakamoto, 1);
  assert.equal(cartel.top1Share, 0.6);
  assert.ok(cartel.hhiNormalized > 0.2);

  const empty = computeConcentration([0, -1, NaN]);
  assert.equal(empty.activeCount, 0);
  assert.equal(empty.nakamoto, 0);
});

test('simulateDtaoSlippage follows exact constant-product x*y=k conservation', () => {
  const res = simulateDtaoSlippage({
    taoReserve: 1000,
    alphaReserve: 10000,
    tradeSizeTao: 100,
  });
  assert.equal(res.valid, true);
  assert.equal(res.spotPriceTao, 0.1);
  // x'=1100, y'=1e7/1100=9090.9091 => alphaOut=909.0909 => effectivePrice=0.11 => +10.000%
  assert.equal(res.buySlippagePct, 10);
  // sell: alphaIn=1000, y'=11000, x'=1e7/11000=909.0909 => taoOut=90.9091 => 9.091%
  assert.equal(res.sellSlippagePct, 9.091);

  const zero = simulateDtaoSlippage({ taoReserve: 1000, alphaReserve: 10000, tradeSizeTao: 0 });
  assert.equal(zero.valid, true);
  assert.equal(zero.buySlippagePct, 0);

  const invalid = simulateDtaoSlippage({ taoReserve: 0, alphaReserve: 100, tradeSizeTao: 10 });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.buySlippagePct, 100);
});

test('computeInferenceArbitrage calculates exact monthly and annual savings', () => {
  const arb = computeInferenceArbitrage({
    monthlyMillions: 100,
    inputRatio: 0.75,
    outputRatio: 0.25,
    chuteInputPerMUsd: 0.04,
    chuteOutputPerMUsd: 0.146,
    baselineInputPerMUsd: 3.0,
    baselineOutputPerMUsd: 15.0,
  });
  // Decentralized: 75*0.04 + 25*0.146 = 3 + 3.65 = 6.65
  // Centralized: 75*3 + 25*15 = 225 + 375 = 600
  assert.equal(arb.decentralizedMonthlyUsd, 6.65);
  assert.equal(arb.centralizedMonthlyUsd, 600);
  assert.equal(arb.monthlySavingsUsd, 593.35);
  assert.equal(arb.annualSavingsUsd, 7120.2);
  assert.ok(arb.savingsPct > 98.8);
});

test('scoreSubnetHealth distinguishes decentralized verified subnet from concentrated thin subnet', () => {
  const strong = scoreSubnetHealth({
    activeMiners: 120,
    nakamoto: 34,
    hhiNormalized: 0.019,
    depthDown2PctUsd: 315000,
    slippage100TaoPct: 0.5,
    emissionPercent: 7.1,
    volume24hUsd: 2_500_000,
    commodityVerified: true,
    commoditySignalStrength: 1.0,
  });
  assert.equal(strong.grade, 'A');
  assert.ok(strong.total >= 85);

  const weak = scoreSubnetHealth({
    activeMiners: 3,
    nakamoto: 2,
    hhiNormalized: 0.45,
    depthDown2PctUsd: 4000,
    slippage100TaoPct: 18,
    emissionPercent: 0.1,
    volume24hUsd: 500,
    commodityVerified: false,
    commoditySignalStrength: 0.1,
  });
  assert.ok(['D', 'F'].includes(weak.grade));
  assert.ok(weak.flags.some((f) => /Low active miner/i.test(f)));
  assert.ok(weak.flags.some((f) => /High concentration/i.test(f)));
  assert.ok(weak.flags.some((f) => /Thin dTAO pool/i.test(f)));
});

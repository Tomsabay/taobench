/**
 * Pure, deterministic quantitative functions for Bittensor dTAO economics,
 * metagraph concentration forensics, AMM slippage, and AI inference arbitrage.
 */

/**
 * Computes Gini coefficient in [0, 1] for an array of non-negative values.
 * Returns 0 when all entries are zero or fewer than 2 positive entries exist.
 */
export function computeGini(values) {
  const clean = (Array.isArray(values) ? values : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  const n = clean.length;
  if (n === 0) return 0;
  const sum = clean.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) return 0;

  let weighted = 0;
  for (let i = 0; i < n; i += 1) {
    weighted += (2 * (i + 1) - n - 1) * clean[i];
  }
  const gini = weighted / (n * sum);
  return Math.max(0, Math.min(1, Number(gini.toFixed(6))));
}

/**
 * Computes Herfindahl-Hirschman Index (raw in [1/N, 1] and normalized in [0, 1])
 * plus Nakamoto coefficient (minimum entities needed to reach > 33.33% or 50% share).
 */
export function computeConcentration(values, nakamotoThreshold = 0.5) {
  const positive = (Array.isArray(values) ? values : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => b - a);

  const n = positive.length;
  if (n === 0) {
    return {
      activeCount: 0,
      hhi: 1,
      hhiNormalized: 1,
      nakamoto: 0,
      top1Share: 0,
      top5Share: 0,
      top10Share: 0,
      gini: 0,
    };
  }

  const total = positive.reduce((a, b) => a + b, 0);
  const shares = positive.map((v) => v / total);
  const hhi = shares.reduce((acc, s) => acc + s * s, 0);
  const hhiNormalized = n > 1 ? (hhi - 1 / n) / (1 - 1 / n) : 1;

  let cum = 0;
  let nakamoto = n;
  for (let i = 0; i < shares.length; i += 1) {
    cum += shares[i];
    if (cum >= nakamotoThreshold) {
      nakamoto = i + 1;
      break;
    }
  }

  const sumTop = (k) => shares.slice(0, k).reduce((a, b) => a + b, 0);

  return {
    activeCount: n,
    hhi: Number(hhi.toFixed(6)),
    hhiNormalized: Number(Math.max(0, Math.min(1, hhiNormalized)).toFixed(6)),
    nakamoto,
    top1Share: Number(sumTop(1).toFixed(4)),
    top5Share: Number(sumTop(5).toFixed(4)),
    top10Share: Number(sumTop(10).toFixed(4)),
    gini: computeGini(positive),
  };
}

/**
 * Constant-product dTAO AMM slippage simulation (x * y = k).
 * Pool holds `taoReserve` (TAO) and `alphaReserve` (Alpha).
 * Spot price = taoReserve / alphaReserve (TAO per Alpha).
 *
 * For a BUY (staking `taoAmount` TAO into the subnet):
 *   alphaOut = alphaReserve - (k / (taoReserve + taoAmount))
 *   effectivePrice = taoAmount / alphaOut
 *   priceImpactPct = (effectivePrice / spotPrice - 1) * 100
 *
 * For a SELL (unstaking alpha equivalent to `taoAmount` at spot):
 *   alphaIn = taoAmount / spotPrice
 *   taoOut = taoReserve - (k / (alphaReserve + alphaIn))
 *   priceImpactPct = (1 - taoOut / taoAmount) * 100
 */
export function simulateDtaoSlippage({ taoReserve, alphaReserve, tradeSizeTao }) {
  const x = Number(taoReserve);
  const y = Number(alphaReserve);
  const dx = Number(tradeSizeTao);

  if (!Number.isFinite(x) || !Number.isFinite(y) || x <= 0 || y <= 0) {
    return {
      valid: false,
      spotPriceTao: 0,
      tradeSizeTao: dx,
      buyAlphaOut: 0,
      buyEffectivePriceTao: 0,
      buySlippagePct: 100,
      sellTaoOut: 0,
      sellSlippagePct: 100,
      roundTripLossPct: 100,
    };
  }
  if (!Number.isFinite(dx) || dx <= 0) {
    const spot = x / y;
    return {
      valid: true,
      spotPriceTao: Number(spot.toFixed(8)),
      tradeSizeTao: 0,
      buyAlphaOut: 0,
      buyEffectivePriceTao: Number(spot.toFixed(8)),
      buySlippagePct: 0,
      sellTaoOut: 0,
      sellSlippagePct: 0,
      roundTripLossPct: 0,
    };
  }

  const spotPrice = x / y;
  const k = x * y;

  // Buy (stake TAO -> receive Alpha)
  const newXBuy = x + dx;
  const newYBuy = k / newXBuy;
  const alphaOut = y - newYBuy;
  const buyEffectivePrice = dx / alphaOut;
  const buySlippagePct = (buyEffectivePrice / spotPrice - 1) * 100;

  // Sell (unstake alpha worth dx TAO at spot -> receive TAO)
  const alphaIn = dx / spotPrice;
  const newYSell = y + alphaIn;
  const newXSell = k / newYSell;
  const taoOut = x - newXSell;
  const sellSlippagePct = (1 - taoOut / dx) * 100;

  // Immediate round-trip friction: buy alphaOut then sell alphaOut into unchanged other flow
  // Under exact x*y=k without fee, buying then selling immediately returns dx,
  // whereas round-trip friction against mid-price (buy slippage + sell slippage) measures liquidity cost.
  const roundTripLossPct = buySlippagePct + sellSlippagePct;

  return {
    valid: true,
    spotPriceTao: Number(spotPrice.toFixed(8)),
    tradeSizeTao: dx,
    buyAlphaOut: Number(alphaOut.toFixed(4)),
    buyEffectivePriceTao: Number(buyEffectivePrice.toFixed(8)),
    buySlippagePct: Number(buySlippagePct.toFixed(3)),
    sellTaoOut: Number(taoOut.toFixed(4)),
    sellSlippagePct: Number(sellSlippagePct.toFixed(3)),
    roundTripLossPct: Number(roundTripLossPct.toFixed(3)),
  };
}

/**
 * Computes monthly USD spend and savings comparing a live Bittensor SN64 model
 * against a centralized API baseline.
 */
export function computeInferenceArbitrage({
  monthlyMillions,
  inputRatio,
  outputRatio,
  chuteInputPerMUsd,
  chuteOutputPerMUsd,
  baselineInputPerMUsd,
  baselineOutputPerMUsd,
}) {
  const vol = Math.max(0, Number(monthlyMillions) || 0);
  const inM = vol * inputRatio;
  const outM = vol * outputRatio;

  const decentralizedMonthlyUsd =
    inM * Math.max(0, Number(chuteInputPerMUsd) || 0) +
    outM * Math.max(0, Number(chuteOutputPerMUsd) || 0);
  const centralizedMonthlyUsd =
    inM * Math.max(0, Number(baselineInputPerMUsd) || 0) +
    outM * Math.max(0, Number(baselineOutputPerMUsd) || 0);

  const monthlySavingsUsd = centralizedMonthlyUsd - decentralizedMonthlyUsd;
  const annualSavingsUsd = monthlySavingsUsd * 12;
  const savingsPct =
    centralizedMonthlyUsd > 0
      ? (monthlySavingsUsd / centralizedMonthlyUsd) * 100
      : 0;

  return {
    monthlyMillions: vol,
    decentralizedMonthlyUsd: Number(decentralizedMonthlyUsd.toFixed(2)),
    centralizedMonthlyUsd: Number(centralizedMonthlyUsd.toFixed(2)),
    monthlySavingsUsd: Number(monthlySavingsUsd.toFixed(2)),
    annualSavingsUsd: Number(annualSavingsUsd.toFixed(2)),
    savingsPct: Number(savingsPct.toFixed(2)),
  };
}

/**
 * Scores a Bittensor subnet's production-readiness & economic health (0..100 + A..F)
 * from verifiable on-chain & off-chain signals:
 *  - Decentralization (30 pts): Nakamoto coefficient + normalized HHI + active miner breadth
 *  - Liquidity Depth (25 pts): 2% downward depth USD + 100-TAO AMM slippage
 *  - Emission & Activity Health (25 pts): Emission %, 24h volume, active miner count
 *  - Commodity Proof (20 pts): Verified live off-chain commodity supply (Chutes fleet / HF artifacts / active metagraph)
 */
export function scoreSubnetHealth({
  activeMiners = 0,
  nakamoto = 0,
  hhiNormalized = 1,
  depthDown2PctUsd = 0,
  slippage100TaoPct = 100,
  emissionPercent = 0,
  volume24hUsd = 0,
  commodityVerified = false,
  commoditySignalStrength = 0, // 0..1
}) {
  // 1. Decentralization (0..30)
  const nakScore = Math.min(12, (Math.max(0, nakamoto) / 20) * 12);
  const hhiScore = Math.max(0, Math.min(10, (1 - Math.min(1, Math.max(0, hhiNormalized) * 4)) * 10));
  const minerBreadthScore = Math.min(8, (Math.log10(Math.max(1, activeMiners)) / Math.log10(256)) * 8);
  const decentralizationScore = Number((nakScore + hhiScore + minerBreadthScore).toFixed(1));

  // 2. Liquidity Depth (0..25)
  const depthScore = Math.min(15, (Math.log10(Math.max(1, depthDown2PctUsd)) / Math.log10(500_000)) * 15);
  const slipScore = Math.max(0, Math.min(10, (1 - Math.min(1, slippage100TaoPct / 12)) * 10));
  const liquidityScore = Number((depthScore + slipScore).toFixed(1));

  // 3. Emission & Market Vitality (0..25)
  const emScore = Math.min(12, (Math.min(10, Math.max(0, emissionPercent)) / 10) * 12);
  const volScore = Math.min(13, (Math.log10(Math.max(1, volume24hUsd)) / Math.log10(5_000_000)) * 13);
  const vitalityScore = Number((emScore + volScore).toFixed(1));

  // 4. Off-chain Commodity Proof (0..20)
  const commodityScore = Number(
    ((commodityVerified ? 10 : 4) + Math.max(0, Math.min(1, commoditySignalStrength)) * 10).toFixed(1)
  );

  const total = Math.max(
    0,
    Math.min(100, Number((decentralizationScore + liquidityScore + vitalityScore + commodityScore).toFixed(1)))
  );

  let grade = 'F';
  if (total >= 82) grade = 'A';
  else if (total >= 70) grade = 'B';
  else if (total >= 58) grade = 'C';
  else if (total >= 45) grade = 'D';

  const flags = [];
  if (activeMiners > 0 && activeMiners < 10) {
    flags.push(`Low active miner set (${activeMiners})`);
  }
  if (nakamoto > 0 && nakamoto <= 5) {
    flags.push(`High concentration (Nakamoto=${nakamoto})`);
  }
  if (hhiNormalized >= 0.1) {
    flags.push(`Elevated HHI (${hhiNormalized.toFixed(3)})`);
  }
  if (slippage100TaoPct > 8) {
    flags.push(`Thin dTAO pool (100-TAO slippage ${slippage100TaoPct.toFixed(1)}%)`);
  }
  if (commodityVerified) {
    flags.push('Off-chain commodity live-verified');
  }

  return {
    total,
    grade,
    breakdown: {
      decentralization: decentralizationScore,
      liquidity: liquidityScore,
      vitality: vitalityScore,
      commodityProof: commodityScore,
    },
    flags,
  };
}

/**
 * Compares SN64 Chutes serverless per-token pricing against renting a dedicated
 * bare-metal GPU on SN51 Lium (730 hrs/mo), computing exact break-even volume (M tokens/mo).
 */
export function computeServerlessVsDedicatedBreakeven({
  monthlyMillions,
  inputRatio,
  outputRatio,
  chuteInputPerMUsd,
  chuteOutputPerMUsd,
  gpuHourlyUsd,
  hoursPerMonth = 730,
}) {
  const vol = Math.max(0, Number(monthlyMillions) || 0);
  const blendedPerMUsd =
    Math.max(0, Number(inputRatio) || 0) * Math.max(0, Number(chuteInputPerMUsd) || 0) +
    Math.max(0, Number(outputRatio) || 0) * Math.max(0, Number(chuteOutputPerMUsd) || 0);
  const dedicatedMonthlyUsd = Math.max(0, Number(gpuHourlyUsd) || 0) * Math.max(1, Number(hoursPerMonth) || 730);
  const serverlessMonthlyUsd = vol * blendedPerMUsd;
  const breakEvenMillions = blendedPerMUsd > 0 ? dedicatedMonthlyUsd / blendedPerMUsd : Infinity;
  const recommendedTier =
    serverlessMonthlyUsd <= dedicatedMonthlyUsd ? 'SN64_SERVERLESS' : 'SN51_DEDICATED';
  const deltaMonthlyUsd = Math.abs(dedicatedMonthlyUsd - serverlessMonthlyUsd);

  return {
    blendedPerMUsd: Number(blendedPerMUsd.toFixed(6)),
    serverlessMonthlyUsd: Number(serverlessMonthlyUsd.toFixed(2)),
    dedicatedMonthlyUsd: Number(dedicatedMonthlyUsd.toFixed(2)),
    breakEvenMillions: Number.isFinite(breakEvenMillions)
      ? Number(breakEvenMillions.toFixed(1))
      : null,
    recommendedTier,
    deltaMonthlyUsd: Number(deltaMonthlyUsd.toFixed(2)),
  };
}

/**
 * Produces deterministic sorted-key canonical JSON for Finney-anchored SHA-256 receipts.
 */
export function canonicalizeAuditReceipt(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalizeAuditReceipt(v)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeAuditReceipt(value[k])}`).join(',')}}`;
}

/**
 * Computes lowercase hex SHA-256 digest using standard Web Crypto (browser + Node 20+).
 */
export async function computeSha256Hex(input) {
  const text = typeof input === 'string' ? input : canonicalizeAuditReceipt(input);
  const bytes = new TextEncoder().encode(text);
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto subtle.digest requires HTTPS, localhost, or Node 20+');
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

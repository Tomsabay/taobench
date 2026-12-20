import {
  CENTRALIZED_BASELINES,
  SN51_DEDICATED_BENCHMARKS,
  TRACKED_SUBNETS,
  WORKLOAD_PROFILES,
} from './core/constants.mjs';
import {
  fetchChutesModels,
  fetchChutesNodes,
  fetchChutesUtilization,
  fetchFinneyRpcStatus,
  fetchHuggingFaceOrgArtifacts,
  fetchTaoswapMetagraph,
  fetchTaoswapMinerRewards,
  fetchTaoswapSubnets,
} from './core/clients.mjs';
import {
  auditSubnet,
  generateDockerComposeSnippet,
  generateRouterSnippet,
  routeInferenceWorkload,
  summarizeGpuFleet,
} from './core/engine.mjs';
import {
  computeServerlessVsDedicatedBreakeven,
  computeSha256Hex,
  scoreSubnetHealth,
  simulateDtaoSlippage,
} from './core/math.mjs';

const state = {
  subnetsRaw: [],
  rewardsById: new Map(),
  taoUsd: 0,
  finneyRpc: null,
  chutesModels: { total: 0, items: [] },
  chutesUtil: { entries: [] },
  chutesNodes: { nodes: {} },
  hfByOrg: new Map(),
  trackedRows: [],
  lastArbitrage: null,
  selectedModel: null,
  lastReceipt: null,
};

const $ = (id) => document.getElementById(id);

function fmtUsd(v) {
  if (!Number.isFinite(v)) return '—';
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${Math.round(v).toLocaleString()}`;
  return `$${v.toFixed(2)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function setLiveStatus(text, isError = false) {
  const el = $('live-pill');
  el.textContent = text;
  el.style.color = isError ? 'var(--crimson)' : 'var(--jade)';
  el.style.borderColor = isError ? 'rgba(255,77,94,0.4)' : 'rgba(0,214,143,0.35)';
}

function renderFleet() {
  const fleet = summarizeGpuFleet(state.chutesNodes.nodes);
  $('kpi-gpus').textContent = fleet.totalIdle.toLocaleString();
  $('kpi-gpu-skus').textContent = `${fleet.skuCount} GPU SKUs live`;
  $('fleet-summary-pill').textContent = `${fleet.totalIdle.toLocaleString()} idle · ${fleet.totalProvisioned.toLocaleString()} active`;

  const maxCount = Math.max(1, ...fleet.allSkus.map((s) => s.total));
  const container = $('fleet-bars');
  container.innerHTML = fleet.allSkus
    .map((s) => {
      const pct = Math.max(4, Math.round((s.total / maxCount) * 100));
      return `
        <div class="fleet-tile">
          <div class="fleet-top">
            <strong class="mono">${escapeHtml(s.gpu.toUpperCase())}</strong>
            <span class="mono jade">${s.idle} idle</span>
          </div>
          <div class="fleet-bar-track"><div class="fleet-bar-fill" style="width:${pct}%"></div></div>
          <div class="mono muted" style="font-size:11px;">Provisioned: ${s.provisioned} · Total: ${s.total}</div>
        </div>
      `;
    })
    .join('');
}

async function renderArbitrage() {
  const profile = $('profile-select').value;
  const baseline = $('baseline-select').value;
  const monthlyMillions = Number($('volume-range').value);
  const teeOnly = $('tee-toggle').checked;
  $('volume-label').textContent = `${monthlyMillions}M tokens`;

  const res = await routeInferenceWorkload(
    { profile, baseline, monthlyMillions, teeOnly, topK: 10 },
    {
      fetchChutesModels: async () => state.chutesModels,
      fetchChutesUtilization: async () => state.chutesUtil,
      fetchChutesNodes: async () => state.chutesNodes,
    }
  );

  $('kpi-models').textContent = res.totalCatalogModels.toLocaleString();
  const teeCount = (state.chutesModels.items || []).filter((m) => m.tee || /-tee$/i.test(m.name || '')).length;
  $('kpi-tee-count').textContent = `${teeCount}+ TEE models in top catalog`;

  const tbody = $('router-tbody');
  if (!res.recommended.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-row mono">No eligible SN64 models matched current filters.</td></tr>';
    $('kpi-savings').textContent = '—';
    return;
  }

  const best = res.recommended[0];
  state.lastArbitrage = res;
  $('kpi-savings').textContent = `${fmtUsd(best.arbitrage.annualSavingsUsd)}/yr`;
  $('kpi-savings-sub').textContent = `-${best.arbitrage.savingsPct.toFixed(1)}% vs ${res.baseline.provider}`;
  $('router-meta').textContent = `${res.eligibleCandidates} eligible · ${res.baseline.label}`;

  state.selectedModel = best;
  const updateReceiptAndBreakeven = async (model) => {
    const prof = WORKLOAD_PROFILES[profile] || WORKLOAD_PROFILES.coding;
    const gpuId = $('breakeven-gpu-select').value;
    const gpu = SN51_DEDICATED_BENCHMARKS[gpuId] || SN51_DEDICATED_BENCHMARKS['rtx-4090'];
    const be = computeServerlessVsDedicatedBreakeven({
      monthlyMillions,
      inputRatio: prof.inputRatio,
      outputRatio: prof.outputRatio,
      chuteInputPerMUsd: model.inputPerMUsd,
      chuteOutputPerMUsd: model.outputPerMUsd,
      gpuHourlyUsd: gpu.hourlyUsd,
    });
    const tierBadge =
      be.recommendedTier === 'SN64_SERVERLESS'
        ? `<span class="pill pill-tee">USE SN64 SERVERLESS</span>`
        : `<span class="pill pill-grade-C">RENT SN51 DEDICATED GPU</span>`;
    $('breakeven-summary').innerHTML = `
      ${tierBadge} &nbsp; SN64: <strong class="jade">${fmtUsd(be.serverlessMonthlyUsd)}/mo</strong> vs ${escapeHtml(gpu.label)}: <strong class="amber">${fmtUsd(be.dedicatedMonthlyUsd)}/mo</strong><br/>
      <span class="muted">Crossover: ${be.breakEvenMillions !== null ? `${be.breakEvenMillions.toLocaleString()}M tokens/mo` : 'N/A'} · Saves ${fmtUsd(be.deltaMonthlyUsd)}/mo (${escapeHtml(gpu.notes)})</span>
    `;

    const finneyBlock = state.finneyRpc?.blockNumber || null;
    const finneyBlockHash = state.finneyRpc?.blockHash || null;
    const receiptPayload = {
      version: 'taobench-v1.2',
      finneyBlock,
      finneyBlockHash,
      taoUsd: Number((state.taoUsd || 0).toFixed(2)),
      profile,
      baseline: res.baseline.id,
      monthlyMillions,
      selectedModel: model.name,
      tee: Boolean(model.tee),
      sn64MonthlyUsd: model.arbitrage.decentralizedMonthlyUsd,
      baselineMonthlyUsd: model.arbitrage.centralizedMonthlyUsd,
      annualSavingsUsd: model.arbitrage.annualSavingsUsd,
      recommendedTier: be.recommendedTier,
      trackedSubnets: state.trackedRows.length,
    };
    const sha256 = await computeSha256Hex(receiptPayload);
    state.lastReceipt = { payload: receiptPayload, breakeven: be, gpu, sha256 };
    $('receipt-block-pill').textContent = finneyBlock
      ? `Finney #${finneyBlock.toLocaleString()} (${state.finneyRpc?.peers || 0} peers)`
      : 'Finney Live';
    $('receipt-anchor-box').innerHTML = `SHA-256: <span class="jade">${sha256}</span>${
      finneyBlockHash ? `<br/>Block Hash: <span class="amber">${escapeHtml(finneyBlockHash)}</span>` : ''
    }`;
  };

  const renderSelectedSnippet = (model) => {
    state.selectedModel = model;
    $('selected-model-note').textContent = `${model.name} · ${model.invocationCount.toLocaleString()} live calls · ${(model.utilization5m * 100).toFixed(1)}% 5m util`;
    $('router-code').textContent = generateRouterSnippet({
      modelName: model.name,
      teeRequired: model.tee,
      baselineId: res.baseline.id,
    });
    $('arbitrage-summary').innerHTML = `
      <div class="mini-stat"><span>CENTRALIZED / MO</span><strong class="crimson">${fmtUsd(model.arbitrage.centralizedMonthlyUsd)}</strong></div>
      <div class="mini-stat"><span>SN64 CHUTES / MO</span><strong class="jade">${fmtUsd(model.arbitrage.decentralizedMonthlyUsd)}</strong></div>
      <div class="mini-stat"><span>ANNUAL SAVINGS</span><strong class="amber">${fmtUsd(model.arbitrage.annualSavingsUsd)}</strong></div>
    `;
    updateReceiptAndBreakeven(model);
  };
  renderSelectedSnippet(best);

  tbody.innerHTML = res.recommended
    .map(
      (m, idx) => `
      <tr class="clickable ${idx === 0 ? 'selected' : ''}" data-idx="${idx}">
        <td class="mono">${escapeHtml(m.name)}</td>
        <td><span class="pill ${m.tee ? 'pill-tee' : 'pill-std'}">${m.tee ? 'TEE' : 'STD'}</span></td>
        <td class="num mono">$${m.inputPerMUsd.toFixed(3)} / $${m.outputPerMUsd.toFixed(3)}</td>
        <td class="num mono">
          <span class="util-bar"><span class="util-fill" style="width:${Math.min(100, Math.round(m.utilization5m * 100))}%"></span></span>
          ${(m.utilization5m * 100).toFixed(1)}%
        </td>
        <td class="num mono jade">${fmtUsd(m.arbitrage.decentralizedMonthlyUsd)}</td>
        <td class="num mono amber">-${m.arbitrage.savingsPct.toFixed(1)}%</td>
        <td class="num mono">${fmtUsd(m.arbitrage.annualSavingsUsd)}</td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('tr.clickable').forEach((tr) => {
    tr.addEventListener('click', () => {
      tbody.querySelectorAll('tr.selected').forEach((el) => el.classList.remove('selected'));
      tr.classList.add('selected');
      const m = res.recommended[Number(tr.dataset.idx)];
      if (m) renderSelectedSnippet(m);
    });
  });
}

function buildTrackedRows() {
  const byId = new Map(state.subnetsRaw.map((s) => [Number(s.id), s]));
  const fleet = summarizeGpuFleet(state.chutesNodes.nodes);
  const rows = [];

  for (const meta of TRACKED_SUBNETS) {
    const raw = byId.get(meta.netuid);
    if (!raw) continue;
    const taoReserve = Number(raw.root_in_pool) || 0;
    const alphaReserve = Number(raw.alpha_in_pool) || 0;
    const slip100 = simulateDtaoSlippage({ taoReserve, alphaReserve, tradeSizeTao: 100 });

    let commodityVerified = false;
    let signalStrength = (Number(raw.active_miners) || 0) >= 20 ? 0.55 : 0.35;
    let proofLabel = `${Number(raw.active_miners) || 0} active miners`;

    if (meta.netuid === 64 && state.chutesModels.total > 0) {
      commodityVerified = true;
      signalStrength = 1.0;
      proofLabel = `${state.chutesModels.total} models · ${fleet.totalIdle} GPUs`;
    } else if (meta.hfOrg && (state.hfByOrg.get(meta.hfOrg)?.count || 0) > 0) {
      const hf = state.hfByOrg.get(meta.hfOrg);
      commodityVerified = true;
      signalStrength = 0.85;
      proofLabel = `HF ${meta.hfOrg} (${hf.count}+ live)`;
    }

    const health = scoreSubnetHealth({
      activeMiners: Number(raw.active_miners) || 0,
      nakamoto: Number(raw.nakamoto_coefficient) || 0,
      hhiNormalized: Number(raw.hhi_normalized) || 0,
      depthDown2PctUsd: Number(raw.depth_down_2pct_usd) || 0,
      slippage100TaoPct: slip100.buySlippagePct,
      emissionPercent: Number(raw.emission_percent) || 0,
      volume24hUsd: Number(raw.volume_24h_usd) || 0,
      commodityVerified,
      commoditySignalStrength: signalStrength,
    });

    const rw = state.rewardsById.get(meta.netuid) || {};
    const dailyMinerRewardsTao = Number(rw.rewards_tao) || 0;
    const dailyMinerRewardsUsd =
      dailyMinerRewardsTao > 0 && state.taoUsd > 0 ? dailyMinerRewardsTao * state.taoUsd : 0;
    const accountsPaid = Number(rw.accounts_paid) || 0;

    rows.push({
      ...meta,
      name: raw.name || meta.name,
      priceTao: Number(raw.price) || 0,
      change7dPct: Number(raw.price_evolution_d_7) || 0,
      sparkline7d: Array.isArray(raw.sparkline_7d) ? raw.sparkline_7d : [],
      emissionPercent: Number(raw.emission_percent) || 0,
      activeMiners: Number(raw.active_miners) || 0,
      nakamoto: Number(raw.nakamoto_coefficient) || 0,
      hhiNormalized: Number(raw.hhi_normalized) || 0,
      depthDown2PctUsd: Number(raw.depth_down_2pct_usd) || 0,
      taoInPool: taoReserve,
      alphaInPool: alphaReserve,
      slip100Pct: slip100.buySlippagePct,
      dailyMinerRewardsUsd,
      accountsPaid,
      commodityVerified,
      proofLabel,
      health,
    });
  }

  rows.sort((a, b) => b.health.total - a.health.total);
  state.trackedRows = rows;
}

function renderSparklineSvg(points, changePct) {
  const vals = (points || []).map(Number).filter(Number.isFinite);
  if (vals.length < 2) return '<span class="muted">—</span>';
  const step = Math.max(1, Math.floor(vals.length / 28));
  const sampled = vals.filter((_, i) => i % step === 0);
  if (sampled[sampled.length - 1] !== vals[vals.length - 1]) sampled.push(vals[vals.length - 1]);
  const min = Math.min(...sampled);
  const max = Math.max(...sampled);
  const span = max - min || 1;
  const w = 74;
  const h = 22;
  const coords = sampled
    .map((v, i) => {
      const x = ((i / (sampled.length - 1)) * (w - 4) + 2).toFixed(1);
      const y = (h - 3 - ((v - min) / span) * (h - 6)).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');
  const stroke = changePct >= 0 ? '#00d68f' : '#ff4d5e';
  const pctStr = `${changePct >= 0 ? '+' : ''}${changePct.toFixed(1)}%`;
  return `<svg class="sparkline-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="${stroke}" stroke-width="1.6" points="${coords}"/></svg><div class="mono" style="font-size:10px;color:${stroke};">${pctStr}</div>`;
}

function renderMatrix() {
  const blk = state.finneyRpc?.blockNumber ? ` · Finney #${state.finneyRpc.blockNumber.toLocaleString()}` : '';
  $('matrix-timestamp').textContent = `Synced ${new Date().toLocaleTimeString()} · 10 live subnets${blk}`;
  const tbody = $('matrix-tbody');
  tbody.innerHTML = state.trackedRows
    .map(
      (s) => `
      <tr class="clickable" data-netuid="${s.netuid}">
        <td class="mono"><strong>SN${s.netuid}</strong> ${escapeHtml(s.name)}</td>
        <td>
          <div style="font-weight:600;">${escapeHtml(s.category)}</div>
          <div class="muted" style="font-size:11px;">${escapeHtml(s.commodity)}</div>
        </td>
        <td class="num"><span class="pill pill-grade-${s.health.grade}">${s.health.grade} · ${s.health.total}</span></td>
        <td class="num">${renderSparklineSvg(s.sparkline7d, s.change7dPct)}</td>
        <td class="num mono">${s.emissionPercent.toFixed(2)}%</td>
        <td class="num mono">
          <div>${s.dailyMinerRewardsUsd > 0 ? fmtUsd(s.dailyMinerRewardsUsd) : '—'}</div>
          <div class="muted" style="font-size:10px;">${s.accountsPaid > 0 ? `${s.accountsPaid} paid` : `${s.activeMiners} miners`}</div>
        </td>
        <td class="num mono">
          <span class="${s.nakamoto <= 5 ? 'crimson' : 'jade'}">N=${s.nakamoto}</span>
          <div class="muted" style="font-size:10px;">HHI ${s.hhiNormalized.toFixed(3)}</div>
        </td>
        <td class="num mono">${s.slip100Pct.toFixed(2)}%</td>
        <td><span class="pill ${s.commodityVerified ? 'pill-tee' : 'pill-std'}">${escapeHtml(s.proofLabel)}</span></td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('tr.clickable').forEach((tr) => {
    tr.addEventListener('click', () => inspectMetagraph(Number(tr.dataset.netuid)));
  });
}

async function inspectMetagraph(netuid) {
  $('drawer-title').textContent = `Loading live Finney metagraph for SN${netuid}…`;
  $('drawer-latency').textContent = '';
  const t0 = performance.now();
  try {
    const res = await auditSubnet(netuid, {
      subnetsCache: state.subnetsRaw,
      fetchTaoswapMetagraph,
      fetchChutesModels: async () => state.chutesModels,
      fetchHuggingFaceOrgArtifacts,
    });
    const ms = Math.round(performance.now() - t0);
    $('drawer-title').textContent = `SN${res.netuid} ${res.name} — Live Per-UID Metagraph (${res.metagraph.totalNeurons} neurons)`;
    $('drawer-latency').textContent = `${ms}ms live`;
    $('drawer-body').innerHTML = `
      <div class="mini-stat"><span>MINER INCENTIVE GINI</span><strong class="amber">${res.metagraph.minerIncentiveConcentration.gini.toFixed(3)}</strong><span style="margin-top:4px;">${res.metagraph.minerIncentiveConcentration.activeCount} earning miners</span></div>
      <div class="mini-stat"><span>VALIDATOR NAKAMOTO</span><strong class="jade">${res.metagraph.validatorStakeConcentration.nakamoto}</strong><span style="margin-top:4px;">On-chain Nakamoto: ${res.metagraph.onChainNakamoto}</span></div>
      <div class="mini-stat"><span>TOP-5 MINER SHARE</span><strong>${(res.metagraph.minerIncentiveConcentration.top5Share * 100).toFixed(1)}%</strong><span style="margin-top:4px;">Top-1: ${(res.metagraph.minerIncentiveConcentration.top1Share * 100).toFixed(1)}%</span></div>
      <div class="mini-stat"><span>RISK FLAGS &amp; PROOF</span><strong style="font-size:12px;line-height:1.4;">${escapeHtml(res.health.flags.join(' · ') || 'Healthy distribution')}</strong></div>
    `;
  } catch (err) {
    $('drawer-title').textContent = `SN${netuid} metagraph error`;
    $('drawer-body').innerHTML = `<p class="crimson mono">${escapeHtml(err?.message || err)}</p>`;
  }
}

function renderAmm() {
  const tradeTao = Number($('tao-trade-range').value);
  $('tao-trade-label').textContent = `${tradeTao.toLocaleString()} TAO`;
  $('tao-trade-usd').textContent = state.taoUsd > 0 ? fmtUsd(tradeTao * state.taoUsd) : '—';

  const tbody = $('amm-tbody');
  tbody.innerHTML = state.trackedRows
    .map((s) => {
      const sim = simulateDtaoSlippage({
        taoReserve: s.taoInPool,
        alphaReserve: s.alphaInPool,
        tradeSizeTao: tradeTao,
      });
      const verdict =
        sim.buySlippagePct < 1
          ? '<span class="pill pill-tee">INSTITUTIONAL DEPTH</span>'
          : sim.buySlippagePct < 4
          ? '<span class="pill pill-grade-C">MODERATE SLIPPAGE</span>'
          : '<span class="pill pill-grade-D">THIN POOL — SPLIT ORDERS</span>';
      return `
        <tr>
          <td class="mono"><strong>SN${s.netuid}</strong> ${escapeHtml(s.name)}</td>
          <td class="num mono">${sim.spotPriceTao.toFixed(5)} τ</td>
          <td class="num mono">${Math.round(s.taoInPool).toLocaleString()} τ</td>
          <td class="num mono">${Math.round(sim.buyAlphaOut).toLocaleString()} α</td>
          <td class="num mono ${sim.buySlippagePct > 4 ? 'crimson' : 'jade'}">+${sim.buySlippagePct.toFixed(2)}%</td>
          <td class="num mono ${sim.sellSlippagePct > 4 ? 'crimson' : ''}">-${sim.sellSlippagePct.toFixed(2)}%</td>
          <td class="num mono amber">${sim.roundTripLossPct.toFixed(2)}%</td>
          <td>${verdict}</td>
        </tr>
      `;
    })
    .join('');
}

async function syncAllLive() {
  setLiveStatus('SYNCING FINNEY…');
  const hfTargets = TRACKED_SUBNETS.filter((s) => s.hfOrg);
  try {
    const [subsRes, rewardsRes, modelsRes, utilRes, nodesRes, rpcRes, ...hfRes] = await Promise.all([
      fetchTaoswapSubnets(),
      fetchTaoswapMinerRewards().catch(() => ({ taoUsd: 0 })),
      fetchChutesModels({ limit: 80 }),
      fetchChutesUtilization().catch(() => ({ entries: [] })),
      fetchChutesNodes().catch(() => ({ nodes: {} })),
      fetchFinneyRpcStatus().catch(() => null),
      ...hfTargets.map((s) =>
        fetchHuggingFaceOrgArtifacts(s.hfOrg, s.hfKind || 'datasets').catch(() => ({ org: s.hfOrg, count: 0 }))
      ),
    ]);

    state.subnetsRaw = subsRes.subnets;
    state.rewardsById = new Map((rewardsRes.subnets || []).map((r) => [Number(r.netuid), r]));
    state.taoUsd = rewardsRes.taoUsd || 0;
    state.finneyRpc = rpcRes;
    state.chutesModels = modelsRes;
    state.chutesUtil = utilRes;
    state.chutesNodes = nodesRes;
    state.hfByOrg = new Map(hfRes.filter((x) => x?.org).map((x) => [x.org, x]));

    $('kpi-tao').textContent = state.taoUsd > 0 ? `$${state.taoUsd.toFixed(2)}` : 'LIVE';
    $('kpi-subnets').textContent = rpcRes?.blockNumber
      ? `${state.subnetsRaw.length} subnets · Finney #${rpcRes.blockNumber.toLocaleString()}`
      : `${state.subnetsRaw.length} on-chain subnets`;

    buildTrackedRows();
    renderFleet();
    await renderArbitrage();
    renderMatrix();
    renderAmm();
    const blkTag = rpcRes?.blockNumber ? ` · #${rpcRes.blockNumber.toLocaleString()}` : '';
    setLiveStatus(`MAINNET LIVE · ${state.subnetsRaw.length} SUBNETS${blkTag}`);
  } catch (err) {
    setLiveStatus(`SYNC ERROR`, true);
    console.error('TaoBench sync failed:', err);
  }
}

function wireEvents() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      const panel = $(`tab-${btn.dataset.tab}`);
      if (panel) panel.classList.add('active');
    });
  });

  ['profile-select', 'baseline-select', 'volume-range', 'tee-toggle', 'breakeven-gpu-select'].forEach((id) => {
    $(id).addEventListener('input', () => renderArbitrage());
    $(id).addEventListener('change', () => renderArbitrage());
  });

  $('tao-trade-range').addEventListener('input', () => renderAmm());
  $('refresh-btn').addEventListener('click', () => syncAllLive());

  $('copy-snippet-btn').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('router-code').textContent);
    $('copy-snippet-btn').textContent = 'Copied ✓';
    setTimeout(() => ($('copy-snippet-btn').textContent = 'Copy Snippet'), 1500);
  });

  $('export-docker-btn').addEventListener('click', () => {
    const m = state.selectedModel;
    const yaml = generateDockerComposeSnippet({
      modelName: m?.name || 'Qwen/Qwen3-Coder-Next-TEE',
      teeRequired: Boolean(m?.tee),
      finneyBlock: state.finneyRpc?.blockNumber || null,
    });
    const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'docker-compose.taobench.yml';
    a.click();
  });

  $('export-png-btn').addEventListener('click', () => {
    const r = state.lastReceipt;
    const m = state.selectedModel;
    if (!r || !m) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, 1200, 675);
    ctx.fillStyle = '#f2a900';
    ctx.fillRect(0, 0, 1200, 6);
    ctx.fillStyle = '#f2a900';
    ctx.font = '600 18px monospace';
    ctx.fillText('TAOBENCH v1.2 · FINNEY MAINNET ANCHORED MULTI-SUBNET AUDIT RECEIPT', 48, 56);
    ctx.fillStyle = '#f0ede6';
    ctx.font = '700 34px sans-serif';
    ctx.fillText(`${m.name}${m.tee ? '  [HARDWARE TEE]' : ''}`, 48, 108);
    ctx.fillStyle = '#9aa3b2';
    ctx.font = '16px monospace';
    ctx.fillText(
      `Finney Block #${r.payload.finneyBlock ? r.payload.finneyBlock.toLocaleString() : 'LIVE'} · TAO/USD $${r.payload.taoUsd.toFixed(2)} · 10 Live Subnets Audited · ${new Date().toISOString()}`,
      48,
      142
    );

    const cards = [
      { label: 'CENTRALIZED BASELINE / MO', val: fmtUsd(m.arbitrage.centralizedMonthlyUsd), color: '#ff4d5e' },
      { label: 'SN64 CHUTES / MO', val: fmtUsd(m.arbitrage.decentralizedMonthlyUsd), color: '#00d68f' },
      { label: 'ANNUAL ARBITRAGE SAVED', val: `${fmtUsd(m.arbitrage.annualSavingsUsd)} (-${m.arbitrage.savingsPct.toFixed(1)}%)`, color: '#f2a900' },
    ];
    cards.forEach((c, idx) => {
      const x = 48 + idx * 374;
      ctx.fillStyle = '#11161d';
      ctx.fillRect(x, 174, 352, 118);
      ctx.strokeStyle = 'rgba(240,237,230,0.14)';
      ctx.strokeRect(x, 174, 352, 118);
      ctx.fillStyle = '#9aa3b2';
      ctx.font = '13px monospace';
      ctx.fillText(c.label, x + 20, 208);
      ctx.fillStyle = c.color;
      ctx.font = '700 28px monospace';
      ctx.fillText(c.val, x + 20, 260);
    });

    ctx.fillStyle = '#11161d';
    ctx.fillRect(48, 318, 1104, 152);
    ctx.strokeStyle = 'rgba(240,237,230,0.14)';
    ctx.strokeRect(48, 318, 1104, 152);
    ctx.fillStyle = '#f2a900';
    ctx.font = '600 15px monospace';
    ctx.fillText('SN64 SERVERLESS vs. SN51 DEDICATED GPU BREAK-EVEN & 10-SUBNET HEALTH', 68, 352);
    ctx.fillStyle = '#f0ede6';
    ctx.font = '16px monospace';
    ctx.fillText(
      `Recommendation: ${r.breakeven.recommendedTier} · Crossover: ${r.breakeven.breakEvenMillions ? r.breakeven.breakEvenMillions.toLocaleString() + 'M tok/mo' : 'N/A'} (${r.gpu.label})`,
      68,
      388
    );
    const topSubs = state.trackedRows
      .slice(0, 5)
      .map((s) => `SN${s.netuid} ${s.name}[${s.health.grade}:${s.health.total}]`)
      .join('  |  ');
    ctx.fillStyle = '#00d68f';
    ctx.font = '14px monospace';
    ctx.fillText(`Top Audited Subnets: ${topSubs}`, 68, 424);
    ctx.fillStyle = '#9aa3b2';
    ctx.fillText(`SN64 Live Fleet: ${$('kpi-gpus').textContent} idle GPUs · ${$('kpi-models').textContent} live models`, 68, 452);

    ctx.fillStyle = '#06080b';
    ctx.fillRect(48, 494, 1104, 116);
    ctx.strokeStyle = 'rgba(0,214,143,0.35)';
    ctx.strokeRect(48, 494, 1104, 116);
    ctx.fillStyle = '#00d68f';
    ctx.font = '600 14px monospace';
    ctx.fillText('CRYPTOGRAPHIC AUDIT ANCHOR (WEB CRYPTO SHA-256 + FINNEY BLOCK HASH)', 68, 526);
    ctx.fillStyle = '#f0ede6';
    ctx.font = '14px monospace';
    ctx.fillText(`SHA-256:    ${r.sha256}`, 68, 558);
    ctx.fillStyle = '#f2a900';
    ctx.fillText(`Block Hash: ${r.payload.finneyBlockHash || 'live-finney-header'}`, 68, 588);

    ctx.fillStyle = '#9aa3b2';
    ctx.font = '13px monospace';
    ctx.fillText('github.com/Tomsabay/taobench · tomsabay.github.io/taobench · 2026 Bittensor Global Hackathon Track 3', 48, 646);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `taobench-audit-block-${r.payload.finneyBlock || 'live'}.png`;
    a.click();
  });

  $('byok-run-btn').addEventListener('click', async () => {
    const m = state.selectedModel;
    const key = $('byok-key-input').value.trim();
    const out = $('byok-output');
    if (!m) {
      out.textContent = '// Wait for live SN64 sync to complete first.';
      return;
    }
    const t0 = performance.now();
    if (!key) {
      const finney = await fetchFinneyRpcStatus().catch(() => state.finneyRpc);
      const ms = Math.round(performance.now() - t0);
      out.textContent = JSON.stringify(
        {
          mode: 'keyless_finney_dry_run',
          latencyMs: ms,
          targetEndpoint: 'https://llm.chutes.ai/v1/chat/completions',
          selectedModel: m.name,
          teeEnclave: Boolean(m.tee),
          live5mUtilizationPct: Number((m.utilization5m * 100).toFixed(1)),
          finneyBlock: finney?.blockNumber || null,
          finneyBlockHash: finney?.blockHash || null,
          receiptSha256: state.lastReceipt?.sha256 || null,
        },
        null,
        2
      );
      return;
    }
    out.textContent = `// Calling live SN64 Chutes (${m.name}) directly from browser…`;
    try {
      const resp = await fetch('https://llm.chutes.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: m.name,
          messages: [{ role: 'user', content: 'Respond in 10 words: confirm live Bittensor SN64 Chutes inference.' }],
          max_tokens: 48,
        }),
      });
      const ms = Math.round(performance.now() - t0);
      const data = await resp.json();
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${JSON.stringify(data).slice(0, 200)}`);
      out.textContent = JSON.stringify(
        {
          mode: 'live_byok_sn64_chutes',
          latencyMs: ms,
          model: m.name,
          teeEnclave: Boolean(m.tee),
          reply: data?.choices?.[0]?.message?.content || '',
          usage: data?.usage || null,
          finneyBlock: state.finneyRpc?.blockNumber || null,
        },
        null,
        2
      );
    } catch (err) {
      out.textContent = `// Live BYOK probe error: ${err?.message || err}`;
    }
  });

  $('copy-mcp-btn').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('mcp-config').textContent);
    $('copy-mcp-btn').textContent = 'Copied ✓';
    setTimeout(() => ($('copy-mcp-btn').textContent = 'Copy MCP Config'), 1500);
  });

  $('export-csv-btn').addEventListener('click', () => {
    if (!state.lastArbitrage?.recommended?.length) return;
    const header = 'model,tee,input_usd_per_1m,output_usd_per_1m,util_5m,sn64_monthly_usd,baseline_monthly_usd,savings_pct,annual_savings_usd';
    const lines = state.lastArbitrage.recommended.map((m) =>
      [
        `"${m.name}"`,
        m.tee,
        m.inputPerMUsd,
        m.outputPerMUsd,
        m.utilization5m,
        m.arbitrage.decentralizedMonthlyUsd,
        m.arbitrage.centralizedMonthlyUsd,
        m.arbitrage.savingsPct,
        m.arbitrage.annualSavingsUsd,
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `taobench-sn64-arbitrage-${Date.now()}.csv`;
    a.click();
  });

  $('export-json-btn').addEventListener('click', async () => {
    const payload = {
      version: 'taobench-v1.2',
      generatedAt: new Date().toISOString(),
      taoUsd: state.taoUsd,
      finneyRpc: state.finneyRpc,
      totalSubnetsOnChain: state.subnetsRaw.length,
      trackedSubnets: state.trackedRows.map(({ sparkline7d, ...rest }) => rest),
    };
    const sha256Digest = await computeSha256Hex(payload);
    const blob = new Blob([JSON.stringify({ ...payload, sha256Digest }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `taobench-10subnet-audit-block-${state.finneyRpc?.blockNumber || 'live'}.json`;
    a.click();
  });

  document.querySelectorAll('.mcp-run-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const tool = btn.dataset.tool;
      const t0 = performance.now();
      $('mcp-play-latency').textContent = `Running ${tool}…`;
      const rpcReq = {
        jsonrpc: '2.0',
        id: Math.floor(Math.random() * 9000) + 1000,
        method: 'tools/call',
        params: { name: tool, arguments: tool === 'audit_subnet_metagraph' ? { netuid: 64 } : {} },
      };
      try {
        let result;
        if (tool === 'route_inference_sn64') {
          const r = await routeInferenceWorkload(
            { profile: 'coding', monthlyMillions: 80, teeOnly: true, topK: 3 },
            {
              fetchChutesModels: async () => state.chutesModels,
              fetchChutesUtilization: async () => state.chutesUtil,
              fetchChutesNodes: async () => state.chutesNodes,
            }
          );
          result = { top3: r.recommended.map((m) => ({ model: m.name, tee: m.tee, util5m: m.utilization5m, annualSavingsUsd: m.arbitrage.annualSavingsUsd })), gpuIdle: r.gpuFleet.totalIdle };
        } else if (tool === 'audit_subnet_metagraph') {
          const r = await auditSubnet(64, {
            subnetsCache: state.subnetsRaw,
            fetchTaoswapMetagraph,
            fetchChutesModels: async () => state.chutesModels,
          });
          result = { netuid: r.netuid, name: r.name, grade: r.health.grade, score: r.health.total, minerGini: r.metagraph.minerIncentiveConcentration.gini, validatorNakamoto: r.metagraph.validatorStakeConcentration.nakamoto, slippage100TaoPct: r.slippage.tao100.buySlippagePct, commodityProof: r.commodityProof.summary };
        } else if (tool === 'compare_multi_subnet_health') {
          result = {
            taoUsd: state.taoUsd,
            tracked: state.trackedRows.map((s) => ({ netuid: s.netuid, name: s.name, grade: s.health.grade, score: s.health.total, emissionPct: s.emissionPercent, dailyMinerUsd: Math.round(s.dailyMinerRewardsUsd), verified: s.commodityVerified })),
          };
        } else if (tool === 'verify_finney_rpc_state') {
          result = await fetchFinneyRpcStatus();
          state.finneyRpc = result;
        } else {
          result = summarizeGpuFleet(state.chutesNodes.nodes);
        }
        const ms = Math.round(performance.now() - t0);
        $('mcp-play-latency').textContent = `${tool} OK · ${ms}ms live`;
        $('mcp-play-output').textContent = JSON.stringify({ request: rpcReq, response: { jsonrpc: '2.0', id: rpcReq.id, result } }, null, 2);
      } catch (err) {
        $('mcp-play-latency').textContent = `Error`;
        $('mcp-play-output').textContent = String(err?.message || err);
      }
    });
  });
}

wireEvents();
syncAllLive();

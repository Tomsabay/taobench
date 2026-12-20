/**
 * Live Bittensor Mainnet data clients (zero API keys, zero mocks).
 * Uses:
 *  - Taoswap Public API (https://api.taoswap.org, CORS=*)
 *  - Chutes SN64 Public API (https://api.chutes.ai, CORS=*)
 *  - HuggingFace Public API (https://huggingface.co/api) for SN13/SN120/SN18 commodity freshness
 *  - Subtensor Finney Mainnet JSON-RPC (https://entrypoint-finney.opentensor.ai/)
 */

import {
  CHUTES_API_BASE,
  FINNEY_RPC_URL,
  HF_API_BASE,
  TAOSWAP_API_BASE,
} from './constants.mjs';

export async function fetchJsonWithTimeout(
  url,
  { timeoutMs = 12000, method = 'GET', body = undefined, headers = {}, fetchImpl = globalThis.fetch } = {}
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();
  try {
    const reqInit = {
      method,
      signal: controller.signal,
      headers: { ...headers },
    };
    if (body !== undefined) {
      reqInit.body = typeof body === 'string' ? body : JSON.stringify(body);
      if (!reqInit.headers['Content-Type']) {
        reqInit.headers['Content-Type'] = 'application/json';
      }
    }
    const resp = await fetchImpl(url, reqInit);
    const latencyMs = Date.now() - startedAt;
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} from ${url}`);
    }
    const data = await resp.json();
    return { data, latencyMs, status: resp.status };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTaoswapSubnets(opts = {}) {
  const { data, latencyMs } = await fetchJsonWithTimeout(
    `${TAOSWAP_API_BASE}/v2/subnets/`,
    opts
  );
  const results = Array.isArray(data) ? data : data.results || [];
  return { subnets: results, latencyMs };
}

export async function fetchTaoswapMinerRewards(opts = {}) {
  const { data, latencyMs } = await fetchJsonWithTimeout(
    `${TAOSWAP_API_BASE}/v1/miner-rewards/`,
    opts
  );
  return {
    date: data.date || null,
    block: data.block || null,
    taoUsd: Number(data.tao_usd) || 0,
    subnets: Array.isArray(data.subnets) ? data.subnets : [],
    latencyMs,
  };
}

export async function fetchTaoswapMetagraph(netuid, opts = {}) {
  const id = Number(netuid);
  if (!Number.isInteger(id) || id < 0) {
    throw new Error(`Invalid netuid: ${netuid}`);
  }
  const { data, latencyMs } = await fetchJsonWithTimeout(
    `${TAOSWAP_API_BASE}/metagraph/${id}/`,
    opts
  );
  return {
    subnet: data.subnet || { id },
    count: Number(data.count) || (Array.isArray(data.neurons) ? data.neurons.length : 0),
    neurons: Array.isArray(data.neurons) ? data.neurons : [],
    latencyMs,
  };
}

export async function fetchChutesModels({ limit = 60, ...opts } = {}) {
  const { data, latencyMs } = await fetchJsonWithTimeout(
    `${CHUTES_API_BASE}/chutes/?limit=${encodeURIComponent(limit)}`,
    opts
  );
  return {
    total: Number(data.total) || 0,
    items: Array.isArray(data.items) ? data.items : [],
    latencyMs,
  };
}

export async function fetchChutesUtilization(opts = {}) {
  const { data, latencyMs } = await fetchJsonWithTimeout(
    `${CHUTES_API_BASE}/chutes/utilization`,
    { timeoutMs: 18000, ...opts }
  );
  return {
    entries: Array.isArray(data) ? data : [],
    latencyMs,
  };
}

export async function fetchChutesNodes(opts = {}) {
  const { data, latencyMs } = await fetchJsonWithTimeout(
    `${CHUTES_API_BASE}/nodes/`,
    opts
  );
  return { nodes: data && typeof data === 'object' ? data : {}, latencyMs };
}

export async function fetchHuggingFaceOrgArtifacts(org, kind = 'datasets', opts = {}) {
  const safeKind = kind === 'models' ? 'models' : 'datasets';
  const url = `${HF_API_BASE}/${safeKind}?author=${encodeURIComponent(org)}&sort=lastModified&direction=-1&limit=5`;
  const { data, latencyMs } = await fetchJsonWithTimeout(url, opts);
  const list = Array.isArray(data) ? data : [];
  return {
    org,
    kind: safeKind,
    count: list.length,
    latestId: list[0]?.id || null,
    latestModified: list[0]?.lastModified || null,
    items: list.slice(0, 5).map((item) => ({
      id: item.id,
      lastModified: item.lastModified || null,
      likes: item.likes || 0,
    })),
    latencyMs,
  };
}

export async function fetchFinneyRpcStatus(opts = {}) {
  const [healthResp, headerResp] = await Promise.all([
    fetchJsonWithTimeout(FINNEY_RPC_URL, {
      ...opts,
      method: 'POST',
      body: { id: 1, jsonrpc: '2.0', method: 'system_health', params: [] },
    }),
    fetchJsonWithTimeout(FINNEY_RPC_URL, {
      ...opts,
      method: 'POST',
      body: { id: 2, jsonrpc: '2.0', method: 'chain_getHeader', params: [] },
    }),
  ]);
  const blockHex = headerResp.data?.result?.number || '0x0';
  const blockNumber = Number.parseInt(blockHex, 16) || 0;
  let blockHash = null;
  if (blockNumber > 0) {
    try {
      const hashResp = await fetchJsonWithTimeout(FINNEY_RPC_URL, {
        ...opts,
        method: 'POST',
        body: { id: 3, jsonrpc: '2.0', method: 'chain_getBlockHash', params: [blockNumber] },
      });
      if (typeof hashResp.data?.result === 'string') {
        blockHash = hashResp.data.result;
      }
    } catch {
      blockHash = headerResp.data?.result?.parentHash || null;
    }
  }
  return {
    endpoint: FINNEY_RPC_URL,
    peers: Number(healthResp.data?.result?.peers) || 0,
    isSyncing: Boolean(healthResp.data?.result?.isSyncing),
    blockHex,
    blockNumber,
    blockHash,
    latencyMs: Math.round((healthResp.latencyMs + headerResp.latencyMs) / 2),
  };
}

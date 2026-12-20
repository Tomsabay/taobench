#!/usr/bin/env node
/**
 * TaoBench MCP Server (Model Context Protocol, JSON-RPC 2.0 over stdio).
 * Exposes 5 live Bittensor multi-subnet intelligence tools to Claude Desktop,
 * Cursor, OpenClaw, LangChain, and custom AI agents — zero API keys required.
 */

import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { fetchChutesNodes, fetchFinneyRpcStatus } from '../core/clients.mjs';
import {
  auditSubnet,
  compareTrackedSubnets,
  routeInferenceWorkload,
  summarizeGpuFleet,
} from '../core/engine.mjs';

export const MCP_TOOLS = [
  {
    name: 'route_inference_sn64',
    description:
      'Route an AI workload to live Bittensor Subnet 64 (Chutes) models using real-time pricing, 5m GPU utilization, hardware TEE availability, and monthly cost arbitrage vs OpenAI/Anthropic/AWS.',
    inputSchema: {
      type: 'object',
      properties: {
        profile: {
          type: 'string',
          enum: ['coding', 'tee-confidential', 'reasoning', 'batch-llm'],
          description: 'Workload profile preset',
        },
        monthlyMillions: {
          type: 'number',
          description: 'Monthly token volume in millions (e.g. 80)',
        },
        teeOnly: {
          type: 'boolean',
          description: 'Require hardware TEE confidential compute enclave',
        },
        baseline: {
          type: 'string',
          enum: ['gpt-4o', 'claude-3-7-sonnet', 'gemini-2-5-pro', 'aws-bedrock-llama-70b'],
          description: 'Centralized baseline provider for arbitrage comparison',
        },
      },
    },
  },
  {
    name: 'audit_subnet_metagraph',
    description:
      'Run a live on-chain + off-chain audit of any Bittensor subnet (NetUID 1..128): live metagraph miner Gini/HHI, validator Nakamoto coefficient, constant-product dTAO AMM slippage (10/100/1000 TAO), and commodity verification.',
    inputSchema: {
      type: 'object',
      required: ['netuid'],
      properties: {
        netuid: {
          type: 'integer',
          minimum: 1,
          maximum: 256,
          description: 'Bittensor subnet NetUID (e.g. 64 for Chutes, 50 for Synth, 120 for Affine)',
        },
      },
    },
  },
  {
    name: 'compare_multi_subnet_health',
    description:
      'Compare 10 live production Bittensor subnets simultaneously (SN64 Chutes, SN51 Lium, SN120 Affine, SN4 Targon, SN8 Vanta, SN50 Synth, SN13 Data Universe, SN18 Zeus, SN19 BlockMachine, SN22 Desearch) with live health grades and Finney RPC block proof.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_gpu_fleet_capacity',
    description:
      'Fetch live decentralized GPU hardware capacity across Bittensor Subnet 64 (Chutes) by SKU (RTX 3090/4090/5090, A100, A6000, H100, H200, B200).',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'verify_finney_rpc_state',
    description:
      'Query Bittensor Finney Mainnet JSON-RPC directly to verify live block height, peer connectivity, and sync status.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

export async function handleMcpRequest(msg, deps = {}) {
  const id = msg?.id ?? null;
  const method = msg?.method;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'taobench-mcp', version: '1.0.0' },
      },
    };
  }

  if (method === 'notifications/initialized') {
    return null;
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: MCP_TOOLS },
    };
  }

  if (method === 'tools/call') {
    const toolName = msg?.params?.name;
    const args = msg?.params?.arguments || {};
    try {
      let payload;
      if (toolName === 'route_inference_sn64') {
        payload = await (deps.routeInferenceWorkload || routeInferenceWorkload)(args);
      } else if (toolName === 'audit_subnet_metagraph') {
        payload = await (deps.auditSubnet || auditSubnet)(args.netuid);
      } else if (toolName === 'compare_multi_subnet_health') {
        payload = await (deps.compareTrackedSubnets || compareTrackedSubnets)();
      } else if (toolName === 'get_gpu_fleet_capacity') {
        const res = await (deps.fetchChutesNodes || fetchChutesNodes)();
        payload = { ...summarizeGpuFleet(res.nodes), latencyMs: res.latencyMs };
      } else if (toolName === 'verify_finney_rpc_state') {
        payload = await (deps.fetchFinneyRpcStatus || fetchFinneyRpcStatus)();
      } else {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `Error executing ${toolName}: ${err?.message || err}` }],
        },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Unsupported MCP method: ${method}` },
  };
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`
      );
      return;
    }
    const resp = await handleMcpRequest(parsed);
    if (resp) {
      process.stdout.write(`${JSON.stringify(resp)}\n`);
    }
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  startStdioServer();
}

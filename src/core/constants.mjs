/**
 * Tracked production Bittensor subnets integrated by TaoBench across
 * serverless inference, GPU compute, verifiable evaluation, forecasting,
 * decentralized datasets, trading intelligence, and agentic web search.
 */

export const FINNEY_RPC_URL = 'https://entrypoint-finney.opentensor.ai/';
export const TAOSWAP_API_BASE = 'https://api.taoswap.org';
export const CHUTES_API_BASE = 'https://api.chutes.ai';
export const HF_API_BASE = 'https://huggingface.co/api';

export const TRACKED_SUBNETS = [
  {
    netuid: 64,
    slug: 'chutes',
    name: 'Chutes',
    category: 'Serverless AI & TEE Inference',
    commodity: 'Serverless vLLM / Diffusion / Hardware TEE Inference',
    commoditySource: 'chutes_live',
    endpointUrl: 'https://llm.chutes.ai/v1',
    hfOrg: null,
    useCases: ['coding', 'reasoning', 'tee-confidential', 'batch-llm'],
  },
  {
    netuid: 51,
    slug: 'lium',
    name: 'Lium (Celium)',
    category: 'Decentralized GPU Compute',
    commodity: 'On-Demand Bare-Metal GPU Clusters (H100/H200/A100)',
    commoditySource: 'onchain_metagraph',
    endpointUrl: 'https://lium.io',
    hfOrg: null,
    useCases: ['gpu-compute', 'fine-tuning'],
  },
  {
    netuid: 120,
    slug: 'affine',
    name: 'Affine',
    category: 'Verifiable Agent Evaluation',
    commodity: 'Proof-Verified Autonomous Agent & Reasoning Benchmarks',
    commoditySource: 'hf_datasets',
    endpointUrl: 'https://huggingface.co/Affine-Earth',
    hfOrg: 'Affine-Earth',
    hfKind: 'datasets',
    useCases: ['agent-eval', 'reasoning'],
  },
  {
    netuid: 4,
    slug: 'targon',
    name: 'Targon',
    category: 'Confidential AI Inference',
    commodity: 'Verified Fast Inference & Confidential Compute',
    commoditySource: 'onchain_metagraph',
    endpointUrl: 'https://targon.com',
    hfOrg: null,
    useCases: ['tee-confidential', 'batch-llm'],
  },
  {
    netuid: 8,
    slug: 'vanta',
    name: 'Vanta (Taoshi PTN)',
    category: 'Quantitative Trading Signals',
    commodity: 'Multi-Asset Proprietary Trading & Risk Signals',
    commoditySource: 'onchain_metagraph',
    endpointUrl: 'https://taoshi.io',
    hfOrg: null,
    useCases: ['quant-forecast', 'risk-signals'],
  },
  {
    netuid: 50,
    slug: 'synth',
    name: 'Synth',
    category: 'Probabilistic Price Forecasting',
    commodity: '1h/24h CRPS-Scored Asset Price Path Distributions',
    commoditySource: 'onchain_metagraph',
    endpointUrl: 'https://synthdata.co',
    hfOrg: null,
    useCases: ['quant-forecast', 'risk-signals'],
  },
  {
    netuid: 13,
    slug: 'data-universe',
    name: 'Data Universe',
    category: 'Decentralized Data Corpus',
    commodity: 'Continuous Social & Web Structured Training Corpus',
    commoditySource: 'hf_datasets',
    endpointUrl: 'https://huggingface.co/macrocosm-os',
    hfOrg: 'macrocosm-os',
    hfKind: 'datasets',
    useCases: ['web-data', 'fine-tuning'],
  },
  {
    netuid: 18,
    slug: 'zeus',
    name: 'Zeus',
    category: 'Climate & Weather Forecasting',
    commodity: 'High-Resolution Atmospheric & Energy Weather Models',
    commoditySource: 'hf_datasets',
    endpointUrl: 'https://huggingface.co/orpheus-zeus',
    hfOrg: 'orpheus-zeus',
    hfKind: 'datasets',
    useCases: ['weather-forecast'],
  },
  {
    netuid: 19,
    slug: 'blockmachine',
    name: 'BlockMachine (SN19)',
    category: 'Low-Latency Inference',
    commodity: 'High-Throughput Decentralized Inference',
    commoditySource: 'onchain_metagraph',
    endpointUrl: 'https://taoswap.org/subnets/19',
    hfOrg: null,
    useCases: ['batch-llm', 'coding'],
  },
  {
    netuid: 22,
    slug: 'desearch',
    name: 'Desearch',
    category: 'Agentic Web & Social Search',
    commodity: 'Real-Time Web, X & Academic Search for AI Agents',
    commoditySource: 'onchain_metagraph',
    endpointUrl: 'https://desearch.ai',
    hfOrg: null,
    useCases: ['web-data', 'agent-eval'],
  },
];

/**
 * Published standard centralized API pricing baselines (USD per 1M tokens)
 * used for transparent cost-arbitrage comparisons against live SN64 Chutes quotes.
 */
export const CENTRALIZED_BASELINES = {
  'gpt-4o': {
    id: 'gpt-4o',
    provider: 'OpenAI',
    label: 'GPT-4o (Standard API)',
    inputPerMUsd: 2.5,
    outputPerMUsd: 10.0,
    teeSupported: false,
  },
  'claude-3-7-sonnet': {
    id: 'claude-3-7-sonnet',
    provider: 'Anthropic',
    label: 'Claude 3.7 Sonnet',
    inputPerMUsd: 3.0,
    outputPerMUsd: 15.0,
    teeSupported: false,
  },
  'gemini-2-5-pro': {
    id: 'gemini-2-5-pro',
    provider: 'Google',
    label: 'Gemini 2.5 Pro',
    inputPerMUsd: 1.25,
    outputPerMUsd: 10.0,
    teeSupported: false,
  },
  'aws-bedrock-llama-70b': {
    id: 'aws-bedrock-llama-70b',
    provider: 'AWS Bedrock',
    label: 'AWS Bedrock Llama 3.3 70B',
    inputPerMUsd: 0.72,
    outputPerMUsd: 0.72,
    teeSupported: false,
  },
};

export const WORKLOAD_PROFILES = {
  coding: {
    id: 'coding',
    label: 'Autonomous Coding & PR Agent',
    inputRatio: 0.75,
    outputRatio: 0.25,
    defaultMonthlyMillions: 80,
    defaultBaseline: 'claude-3-7-sonnet',
    preferredKeywords: ['deepseek', 'qwen', 'glm', 'coder', 'kimi', 'gemma'],
    requireTee: false,
  },
  'tee-confidential': {
    id: 'tee-confidential',
    label: 'Confidential TEE Legal / Medical / Finance',
    inputRatio: 0.7,
    outputRatio: 0.3,
    defaultMonthlyMillions: 40,
    defaultBaseline: 'gpt-4o',
    preferredKeywords: ['tee', 'gemma', 'qwen', 'deepseek', 'glm'],
    requireTee: true,
  },
  reasoning: {
    id: 'reasoning',
    label: 'Deep Research & Multi-Step Reasoning',
    inputRatio: 0.6,
    outputRatio: 0.4,
    defaultMonthlyMillions: 50,
    defaultBaseline: 'gemini-2-5-pro',
    preferredKeywords: ['deepseek', 'r1', 'qwen', 'glm', 'gpt-oss', 'kimi'],
    requireTee: false,
  },
  'batch-llm': {
    id: 'batch-llm',
    label: 'High-Volume Classification & Extraction',
    inputRatio: 0.85,
    outputRatio: 0.15,
    defaultMonthlyMillions: 200,
    defaultBaseline: 'aws-bedrock-llama-70b',
    preferredKeywords: ['gemma', 'qwen', 'flash', 'mini', 'a3b', 'a4b'],
    requireTee: false,
  },
};

/**
 * Transparent reference spot hourly rates on Bittensor SN51 (Lium / Celium)
 * decentralized bare-metal GPU compute for serverless SN64 vs dedicated SN51 break-even modeling.
 */
export const SN51_DEDICATED_BENCHMARKS = {
  'rtx-4090': {
    id: 'rtx-4090',
    label: 'SN51 Lium · 1× RTX 4090 (24GB)',
    hourlyUsd: 0.34,
    notes: 'Ideal for 7B–32B quantized vLLM endpoints',
  },
  'a100-80gb': {
    id: 'a100-80gb',
    label: 'SN51 Lium · 1× A100 SXM (80GB)',
    hourlyUsd: 1.15,
    notes: 'Ideal for 70B FP8 or heavy concurrent batching',
  },
  'h100-80gb': {
    id: 'h100-80gb',
    label: 'SN51 Lium · 1× H100 SXM (80GB)',
    hourlyUsd: 2.1,
    notes: 'High-throughput dedicated vLLM + TensorRT-LLM',
  },
};

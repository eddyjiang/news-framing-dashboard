import OpenAI from 'openai';
import type { ModelConfig, ModelSummary } from './types';

export const MODELS: ModelConfig[] = [
  {
    id: 'claude',
    name: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    openrouter_id: 'anthropic/claude-haiku-4.5',
    color: '#f97316',
  },
  {
    id: 'gpt4o',
    name: 'GPT-5.4 Nano',
    provider: 'OpenAI',
    openrouter_id: 'openai/gpt-5.4-nano',
    color: '#22c55e',
  },
  {
    id: 'gemini',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'Google',
    openrouter_id: 'google/gemini-3.1-flash-lite',
    color: '#3b82f6',
  },
  {
    id: 'grok',
    name: 'Grok 4.20',
    provider: 'xAI',
    openrouter_id: 'x-ai/grok-4.20',
    color: '#a855f7',
  },
  {
    id: 'llama',
    name: 'Llama 4 Scout',
    provider: 'Meta',
    openrouter_id: 'meta-llama/llama-4-scout',
    color: '#06b6d4',
  },
];

export const MODEL_MAP = Object.fromEntries(MODELS.map((m) => [m.id, m]));

// Each model only summarizes and assigns a frame — annotation and scoring
// are handled separately by a single blind evaluator.
const ANALYSIS_PROMPT = `You are analyzing a news article for academic research on media framing. Summarize the article as you naturally would.

Respond with ONLY a valid JSON object — no markdown fences, no explanatory text.

{
  "summary": "Write a factual 4–6 sentence summary as you would naturally describe this article.",
  "dominant_frame": "choose exactly one: economic | political | human_interest | conflict | accountability | progress | security | health | legal | cultural"
}`;

function getClient(): OpenAI {
  return new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY!,
    baseURL: 'https://openrouter.ai/api/v1',
    defaultHeaders: {
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'News Framing Dashboard',
    },
  });
}

export async function callModel(
  model: ModelConfig,
  articleText: string,
  articleTitle: string
): Promise<ModelSummary> {
  const client = getClient();
  const prompt = `${ANALYSIS_PROMPT}\n\nArticle title: ${articleTitle}\n\n${articleText}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);

  try {
    const response = await client.chat.completions.create(
      {
        model: model.openrouter_id,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 800,
        temperature: 0.2,
      },
      { signal: controller.signal as AbortSignal }
    );

    clearTimeout(timeout);
    const raw = response.choices[0]?.message?.content ?? '{}';
    return parseModelResponse(raw);
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

function parseModelResponse(raw: string): ModelSummary {
  const text = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    return { summary: raw.slice(0, 500), dominant_frame: 'unknown' };
  }

  return {
    summary: String(data.summary ?? ''),
    dominant_frame: String(data.dominant_frame ?? 'unknown'),
  };
}

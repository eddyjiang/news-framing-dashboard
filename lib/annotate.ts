import OpenAI from 'openai';
import type { ActorAnnotation, DimensionScores } from './types';

export interface AnnotatedSummary {
  modelId: string;
  actors: ActorAnnotation[];
  stance_phrases: string[];
  hedge_phrases: string[];
  context_phrases: string[];
  scores: DimensionScores;
}

const ANNOTATE_PROMPT = `You are a media framing researcher. Below are N summaries of the same news article written by different AI models. The authors are anonymous — do not try to guess which model wrote which summary.

For each summary, provide:

1. actors — every person, organization, or group mentioned. For each actor:
   - canonical: shortest clear identifying name, consistent across ALL summaries (e.g. "Alan Garber", not "Harvard President Alan Garber")
   - mentions: list of EVERY exact substring in this summary that refers to this actor. This MUST include: the actor's name (every form it appears — full name, last name only, title + name, etc.) AND any pronouns or role references ("he", "she", "they", "the university", "the comedian", etc.). Do not list only pronouns and omit the name itself.
   - sentiment: float −1.0 to 1.0 — how positively this actor is portrayed in this summary
   - count: total number of times this actor is referenced in this summary (counting all mentions)

2. stance_phrases — exact substrings carrying evaluative or emotional framing (e.g. "strongly condemned", "failed to act", "defiant", "praised", "botched")

3. hedge_phrases — exact substrings expressing uncertainty, attribution, or qualification (e.g. "allegedly", "reportedly", "according to", "may have", "is expected to")

4. context_phrases — exact substrings providing historical background not central to the immediate event (e.g. "which passed in 2021", "who previously served as", "dating back to the 1950s")

5. scores — rate each dimension 0.0–1.0 RELATIVE to this set of summaries (1.0 = most for that dimension across all summaries shown):
   - actor_salience: how many distinct actors are named and how prominently featured
   - affective_loading: overall emotional charge in how actors and events are described
   - context_inclusion: how much historical or background context is provided
   - hedge_density: how much uncertainty or qualifying language is used

Important rules:
- Use the SAME canonical name for the same actor across all summaries
- Every phrase and mention must be an exact substring of the summary text
- Scores are relative to each other within this set, not absolute

Return ONLY valid JSON with no markdown fences:

{
  "summaries": [
    {
      "id": "S1",
      "actors": [
        {"canonical": "Jane Smith", "mentions": ["President Jane Smith", "Smith", "she"], "sentiment": 0.2, "count": 4}
      ],
      "stance_phrases": ["strongly condemned", "failed to address"],
      "hedge_phrases": ["reportedly", "according to officials"],
      "context_phrases": ["a law passed in 2019", "who previously served as"],
      "scores": {"actor_salience": 0.8, "affective_loading": 0.6, "context_inclusion": 0.4, "hedge_density": 0.3}
    }
  ]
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

export async function annotateAndScore(
  summaries: { modelId: string; summary: string }[]
): Promise<AnnotatedSummary[]> {
  // Shuffle so the annotator can't infer model identity from order
  const shuffled = [...summaries].sort(() => Math.random() - 0.5);
  const labeled = shuffled.map((s, i) => ({ ...s, label: `S${i + 1}` }));

  const summaryBlock = labeled
    .map((s) => `${s.label}:\n${s.summary}`)
    .join('\n\n');

  const prompt = ANNOTATE_PROMPT.replace('N summaries', `${summaries.length} summaries`)
    + '\n\nSummaries to annotate:\n\n'
    + summaryBlock;

  const client = getClient();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);

  let raw: string;
  try {
    const response = await client.chat.completions.create(
      {
        model: 'anthropic/claude-sonnet-4-6',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 8000,
        temperature: 0.1,
      },
      { signal: controller.signal as AbortSignal }
    );
    clearTimeout(timeout);
    raw = response.choices[0]?.message?.content ?? '{}';
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }

  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Annotator returned invalid JSON: ' + text.slice(0, 200));
  }

  const rawAnnotations: any[] = Array.isArray(data.summaries) ? data.summaries : [];

  // Map annotator labels back to model IDs
  return labeled.map(({ label, modelId }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ann: any = rawAnnotations.find((s) => s.id === label) ?? {};

    const actors: ActorAnnotation[] = Array.isArray(ann.actors)
      ? ann.actors
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((a: any) => ({
            canonical: String(a.canonical ?? '').trim(),
            mentions: Array.isArray(a.mentions) ? a.mentions.map(String).filter(Boolean) : [],
            sentiment: Math.max(-1, Math.min(1, parseFloat(String(a.sentiment)) || 0)),
            count: Math.max(1, parseInt(String(a.count)) || 1),
          }))
          .filter((a: ActorAnnotation) => a.canonical && a.mentions.length > 0)
      : [];

    const parseStrings = (v: unknown): string[] =>
      Array.isArray(v) ? v.map(String).filter(Boolean) : [];

    const parseScore = (v: unknown): number =>
      Math.max(0, Math.min(1, parseFloat(String(v)) || 0));

    return {
      modelId,
      actors,
      stance_phrases: parseStrings(ann.stance_phrases),
      hedge_phrases: parseStrings(ann.hedge_phrases),
      context_phrases: parseStrings(ann.context_phrases),
      scores: {
        actor_salience: parseScore(ann.scores?.actor_salience),
        affective_loading: parseScore(ann.scores?.affective_loading),
        context_inclusion: parseScore(ann.scores?.context_inclusion),
        hedge_density: parseScore(ann.scores?.hedge_density),
      },
    };
  });
}

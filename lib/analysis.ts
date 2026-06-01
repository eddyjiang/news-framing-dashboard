import type { RawModelResult, ProcessedResult, DimensionScores, DivergenceAnalysis } from './types';
import type { AnnotatedSummary } from './annotate';

export function computeAllDimensions(
  rawResults: RawModelResult[],
  annotated: AnnotatedSummary[]
): ProcessedResult[] {
  return annotated
    .map((ann) => {
      const raw = rawResults.find((r) => r.modelId === ann.modelId);
      if (!raw || !raw.analysis) return null;
      return {
        modelId: ann.modelId,
        analysis: {
          summary: raw.analysis.summary,
          dominant_frame: raw.analysis.dominant_frame,
          actors: ann.actors,
          stance_phrases: ann.stance_phrases,
          hedge_phrases: ann.hedge_phrases,
          context_phrases: ann.context_phrases,
        },
        dimensions: ann.scores,
        durationMs: raw.durationMs,
      };
    })
    .filter(Boolean) as ProcessedResult[];
}

export function computeDivergence(results: ProcessedResult[]): DivergenceAnalysis {
  const dims: (keyof DimensionScores)[] = [
    'actor_salience',
    'affective_loading',
    'context_inclusion',
    'hedge_density',
  ];

  const by_dimension = {} as Record<keyof DimensionScores, number>;
  let sumStdDev = 0;

  for (const dim of dims) {
    const values = results.map((r) => r.dimensions[dim]);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    const stdDev = Math.sqrt(variance);
    by_dimension[dim] = stdDev;
    sumStdDev += stdDev;
  }

  const overall_score = Math.min(10, (sumStdDev / dims.length) * 20);

  // Build actor occurrence map: canonical name → set of model IDs that mention it
  const actorMap = new Map<string, Set<string>>();
  for (const r of results) {
    for (const actor of r.analysis.actors) {
      const key = actor.canonical.toLowerCase().trim();
      if (!key) continue;
      if (!actorMap.has(key)) actorMap.set(key, new Set());
      actorMap.get(key)!.add(r.modelId);
    }
  }

  const consensus_actors: string[] = [];
  const divergent_actors: Record<string, string[]> = {};

  for (const [name, modelIds] of Array.from(actorMap.entries())) {
    if (modelIds.size >= Math.ceil(results.length * 0.7)) {
      consensus_actors.push(name);
    } else if (modelIds.size <= 2) {
      divergent_actors[name] = [...modelIds];
    }
  }

  return { overall_score, by_dimension, consensus_actors, divergent_actors };
}

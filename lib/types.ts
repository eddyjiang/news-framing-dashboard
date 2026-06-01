export interface ArticleInfo {
  url: string;
  title: string;
  text: string;
  domain: string;
  wordCount: number;
}

// What each of the 5 comparison models returns
export interface ModelSummary {
  summary: string;
  dominant_frame: string;
}

// Actor as annotated by the blind evaluator
export interface ActorAnnotation {
  canonical: string;   // consistent name across all summaries
  mentions: string[];  // every exact substring in this summary referring to this actor
  sentiment: number;   // -1 to 1: how positively portrayed in this summary
  count: number;       // total mention occurrences in this summary
}

// Full per-model analysis: model's own summary + annotator's annotations merged
export interface ModelAnalysis {
  summary: string;
  dominant_frame: string;
  actors: ActorAnnotation[];
  stance_phrases: string[];
  hedge_phrases: string[];
  context_phrases: string[];
}

export interface ModelConfig {
  id: string;
  name: string;
  provider: string;
  openrouter_id: string;
  color: string;
}

export interface DimensionScores {
  actor_salience: number;
  affective_loading: number;
  context_inclusion: number;
  hedge_density: number;
}

// Raw result from a model call — only has summary + frame, no annotations yet
export interface RawModelResult {
  modelId: string;
  analysis: ModelSummary | null;
  error?: string;
  durationMs: number;
}

// Fully processed result with annotator data merged in
export interface ProcessedResult {
  modelId: string;
  analysis: ModelAnalysis;
  dimensions: DimensionScores;
  durationMs: number;
}

export interface DivergenceAnalysis {
  overall_score: number;
  by_dimension: Record<keyof DimensionScores, number>;
  consensus_actors: string[];
  divergent_actors: Record<string, string[]>;
}

export type SSEEvent =
  | { type: 'article'; data: ArticleInfo }
  | { type: 'model_raw'; data: RawModelResult }
  | { type: 'analysis_complete'; data: { results: ProcessedResult[]; divergence: DivergenceAnalysis } }
  | { type: 'error'; data: { message: string } }
  | { type: 'done' };

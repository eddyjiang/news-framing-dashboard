'use client';
import { useState, useCallback } from 'react';
import { AlertCircle, ExternalLink } from 'lucide-react';
import ArticleInput from '@/components/ArticleInput';
import ResultsDashboard from '@/components/ResultsDashboard';
import { MODELS } from '@/lib/models';
import type {
  ArticleInfo,
  RawModelResult,
  ProcessedResult,
  DivergenceAnalysis,
  SSEEvent,
} from '@/lib/types';

type Phase = 'idle' | 'loading' | 'complete' | 'error';

interface AppState {
  phase: Phase;
  article: ArticleInfo | null;
  rawResults: Record<string, RawModelResult>;
  processedResults: ProcessedResult[];
  divergence: DivergenceAnalysis | null;
  error: string | null;
}

const INITIAL: AppState = {
  phase: 'idle',
  article: null,
  rawResults: {},
  processedResults: [],
  divergence: null,
  error: null,
};

const DIMENSIONS = [
  { title: 'Actor Salience', desc: 'Who each model names — and how often', color: '#DC2626', bg: '#FEE2E2' },
  { title: 'Affective Loading', desc: 'Emotional charge in how actors are described', color: '#C2410C', bg: '#FFEDD5' },
  { title: 'Context Inclusion', desc: 'Which background facts each model volunteers', color: '#92400E', bg: '#FEF3C7' },
  { title: 'Hedge Density', desc: 'How much uncertainty language each model applies', color: '#1E40AF', bg: '#DBEAFE' },
];

export default function Home() {
  const [state, setState] = useState<AppState>(INITIAL);

  const handleSubmit = useCallback(
    async (payload: { url?: string; pastedText?: string; pastedTitle?: string }) => {
      setState({ ...INITIAL, phase: 'loading' });

      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!response.ok || !response.body) {
          throw new Error(`Server error: ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            let event: SSEEvent;
            try {
              event = JSON.parse(line.slice(6));
            } catch {
              continue;
            }

            if (event.type === 'article') {
              setState((s) => ({ ...s, article: event.data }));
            } else if (event.type === 'model_raw') {
              setState((s) => ({
                ...s,
                rawResults: { ...s.rawResults, [event.data.modelId]: event.data },
              }));
            } else if (event.type === 'analysis_complete') {
              setState((s) => ({
                ...s,
                processedResults: event.data.results,
                divergence: event.data.divergence,
              }));
            } else if (event.type === 'error') {
              setState((s) => ({ ...s, phase: 'error', error: event.data.message }));
              return;
            } else if (event.type === 'done') {
              setState((s) => ({ ...s, phase: 'complete' }));
            }
          }
        }
      } catch (e) {
        setState((s) => ({
          ...s,
          phase: 'error',
          error: e instanceof Error ? e.message : 'Unknown error',
        }));
      }
    },
    []
  );

  const isLoading = state.phase === 'loading';
  const showResults = state.article !== null && (isLoading || state.phase === 'complete');

  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1440px] mx-auto px-6 py-12">

        {/* Header: full width */}
        <header className="mb-6">
          <p className="text-xs font-medium uppercase tracking-widest text-muted mb-3">
            News Framing Dashboard
          </p>
          <h1 className="text-3xl font-bold text-text tracking-tight leading-tight mb-4">
            How do AI models frame the same news story?
          </h1>
          <p className="text-muted text-[15px] leading-relaxed">
            Submit a news article. Five models analyze it in parallel across four framing
            dimensions — revealing where they agree, where they diverge, and who they
            choose to name or omit.
          </p>
        </header>

        {/* Input: full width */}
        <div className="mb-4">
          <ArticleInput onSubmit={handleSubmit} loading={isLoading} />

          {state.phase === 'error' && state.error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{state.error}</p>
            </div>
          )}

          {isLoading && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted mb-2">
                <span>Querying {MODELS.length} models…</span>
                <span>
                  {Object.keys(state.rawResults).length} of {MODELS.length} complete
                </span>
              </div>
              <div className="h-px bg-border overflow-hidden">
                <div
                  className="h-full bg-text/30 transition-all duration-500"
                  style={{
                    width: `${(Object.keys(state.rawResults).length / MODELS.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Article info: appears as soon as the article is fetched */}
        {state.article && (
          <div className="mb-4 p-5 bg-surface border border-border rounded-xl">
            <h2 className="font-semibold text-text text-[15px] leading-snug mb-2">
              {state.article.title}
            </h2>
            <div className="flex items-center gap-3 flex-wrap">
              {state.article.domain && (
                <span className="text-xs text-muted">{state.article.domain}</span>
              )}
              <span className="text-xs text-faint">·</span>
              <span className="text-xs text-muted">~{state.article.wordCount} words</span>
              {state.article.url && (
                <>
                  <span className="text-xs text-faint">·</span>
                  <a
                    href={state.article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted hover:text-text flex items-center gap-1 transition-colors"
                  >
                    Source <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
            </div>
          </div>
        )}

        {/* Framing dimensions: always visible, single row */}
        <div className="grid grid-cols-4 gap-2.5 mb-10">
          {DIMENSIONS.map(({ title, desc, color, bg }, i) => (
            <div
              key={title}
              className="p-3.5 rounded-lg border border-border"
              style={{ backgroundColor: bg }}
            >
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-1.5" style={{ color }}>
                {String(i + 1).padStart(2, '0')}
              </p>
              <p className="font-semibold text-sm mb-1" style={{ color }}>{title}</p>
              <p className="text-xs leading-relaxed" style={{ color }}>{desc}</p>
            </div>
          ))}
        </div>

        {/* Results */}
        {showResults && state.article && (
          <ResultsDashboard
            key={state.article.url ?? state.article.title}
            rawResults={state.rawResults}
            processedResults={state.processedResults}
            divergence={state.divergence}
            models={MODELS}
          />
        )}

      </div>
    </div>
  );
}

'use client';
import { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import type {
  RawModelResult,
  ProcessedResult,
  DivergenceAnalysis,
  ModelConfig,
} from '@/lib/types';
import ActorSalienceMap from './ActorSalienceMap';
import SummaryComparison from './SummaryComparison';
import DivergencePanel from './DivergencePanel';

const FramingScatter = dynamic(() => import('./FramingScatter'), { ssr: false });
const ContextHedgeScatter = dynamic(() => import('./ContextHedgeScatter'), { ssr: false });

interface Props {
  rawResults: Record<string, RawModelResult>;
  processedResults: ProcessedResult[];
  divergence: DivergenceAnalysis | null;
  models: ModelConfig[];
}

const FRAME_COLORS: Record<string, string> = {
  economic: '#b45309',
  political: '#c2410c',
  human_interest: '#be185d',
  conflict: '#b91c1c',
  accountability: '#7c3aed',
  progress: '#15803d',
  security: '#0e7490',
  health: '#4d7c0f',
  legal: '#6d28d9',
  cultural: '#92400e',
};

function euclidean(a: ProcessedResult['dimensions'], b: ProcessedResult['dimensions']): number {
  const keys = [
    'actor_salience', 'affective_loading', 'context_inclusion', 'hedge_density',
  ] as const;
  return Math.sqrt(keys.reduce((sum, k) => sum + Math.pow(a[k] - b[k], 2), 0));
}

function findMostDivergentPair(results: ProcessedResult[]): [string, string] {
  let maxDist = -1;
  let a = results[0].modelId, b = results[1].modelId;
  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const d = euclidean(results[i].dimensions, results[j].dimensions);
      if (d > maxDist) { maxDist = d; a = results[i].modelId; b = results[j].modelId; }
    }
  }
  return [a, b];
}

export default function ResultsDashboard({
  rawResults,
  processedResults,
  divergence,
  models,
}: Props) {
  const isComplete = processedResults.length > 0 && divergence !== null;
  const allModelsResponded = Object.keys(rawResults).length === models.length;
  const isAnnotating = !isComplete && allModelsResponded;

  const defaultPair = useMemo<[string, string] | null>(() => {
    if (processedResults.length < 2) return null;
    return findMostDivergentPair(processedResults);
  }, [processedResults]);

  const [userPair, setUserPair] = useState<[string, string] | null>(null);
  const selectedPair: [string, string] | null = userPair ?? defaultPair;

  function handleSelectModel(modelId: string) {
    const current = selectedPair;
    if (!current) return;
    if (current.includes(modelId)) return;
    setUserPair([current[1], modelId]);
  }

  const chartModels = models.filter((m) => processedResults.some((r) => r.modelId === m.id));

  return (
    <div className="space-y-8">

      {/* Charts + divergence panel — only after annotation completes */}
      {isComplete && selectedPair && (
        <div className="grid gap-5" style={{ gridTemplateColumns: '3fr 1fr' }}>
          <div className="p-6 bg-surface border border-border rounded-xl">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-4">
              Framing Maps
            </p>
            <div className="grid grid-cols-2 gap-6" style={{ minHeight: 300 }}>
              <div className="flex flex-col">
                <FramingScatter
                  results={processedResults}
                  models={models}
                  selectedPair={selectedPair}
                  onSelectModel={handleSelectModel}
                />
              </div>
              <div className="flex flex-col">
                <ContextHedgeScatter
                  results={processedResults}
                  models={models}
                  selectedPair={selectedPair}
                  onSelectModel={handleSelectModel}
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2 mt-4 pt-4 border-t border-border">
              {chartModels.map((model) => {
                const isSelected = selectedPair.includes(model.id);
                return (
                  <button
                    key={model.id}
                    onClick={() => handleSelectModel(model.id)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-all"
                    style={{
                      backgroundColor: isSelected ? model.color + '12' : 'transparent',
                      color: isSelected ? model.color : '#676880',
                      fontWeight: 600,
                      border: `1px solid ${isSelected ? model.color + '44' : 'transparent'}`,
                    }}
                  >
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: model.color }} />
                    {model.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="p-6 bg-surface border border-border rounded-xl">
            <DivergencePanel pairIds={selectedPair} results={processedResults} models={models} />
          </div>
        </div>
      )}

      {/* Summaries — column layout throughout loading and complete states */}
      {isComplete && selectedPair ? (
        <SummaryComparison
          results={processedResults}
          models={models}
          selectedPair={selectedPair}
          onSelectModel={handleSelectModel}
        />
      ) : (
        <>
          {/* Annotation status */}
          {isAnnotating && (
            <p className="text-xs text-muted text-center -mb-4">
              Annotating summaries…
            </p>
          )}

          {/* Raw summary columns — same layout as SummaryComparison, plain text */}
          <div
            className="grid gap-px bg-border rounded-xl overflow-hidden"
            style={{ gridTemplateColumns: `repeat(${models.length}, minmax(0, 1fr))` }}
          >
            {models.map((model) => {
              const raw = rawResults[model.id];
              const analysis = raw?.analysis ?? null;
              const frameColor = FRAME_COLORS[analysis?.dominant_frame ?? ''] ?? '#676880';

              return (
                <div
                  key={model.id}
                  className="flex flex-col bg-surface"
                  style={{ borderTopWidth: 3, borderTopStyle: 'solid', borderTopColor: model.color }}
                >
                  {/* Header — matches SummaryComparison header style */}
                  <div className="px-4 pt-4 pb-3 border-b border-border">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className="rounded-full flex-shrink-0"
                        style={{ width: 8, height: 8, backgroundColor: model.color }}
                      />
                      <span className="text-xs font-semibold leading-tight" style={{ color: model.color }}>
                        {model.name}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted mb-2">{model.provider}</p>
                    <div className="flex items-center gap-3" style={{ minHeight: 20 }}>
                      {analysis ? (
                        <>
                          <span
                            className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded"
                            style={{ color: frameColor, backgroundColor: frameColor + '15' }}
                          >
                            {analysis.dominant_frame}
                          </span>
                          <span className="text-[10px] text-muted">
                            {(raw!.durationMs / 1000).toFixed(1)}s
                          </span>
                        </>
                      ) : (
                        <div className="shimmer h-4 rounded w-20" />
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex-1 px-4 py-4 text-sm text-text leading-relaxed">
                    {analysis ? (
                      analysis.summary
                    ) : (
                      <div className="space-y-2">
                        <div className="shimmer h-3 rounded w-full" />
                        <div className="shimmer h-3 rounded w-5/6" />
                        <div className="shimmer h-3 rounded w-4/6" />
                        <div className="shimmer h-3 rounded w-full" />
                        <div className="shimmer h-3 rounded w-3/4" />
                        <div className="shimmer h-3 rounded w-5/6" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Actor salience map — only after annotation */}
      {isComplete && processedResults.length >= 2 && (
        <div className="p-6 bg-surface border border-border rounded-xl overflow-x-auto">
          <ActorSalienceMap results={processedResults} models={models} />
        </div>
      )}
    </div>
  );
}

'use client';
import type { ProcessedResult, ModelConfig } from '@/lib/types';

interface Props {
  pairIds: [string, string];
  results: ProcessedResult[];
  models: ModelConfig[];
}

const DIMENSIONS = [
  { key: 'actor_salience',    label: 'Actor Salience'    },
  { key: 'affective_loading', label: 'Affective Loading' },
  { key: 'context_inclusion', label: 'Context Inclusion' },
  { key: 'hedge_density',     label: 'Hedge Density'     },
] as const;

function euclidean(a: ProcessedResult['dimensions'], b: ProcessedResult['dimensions']): number {
  return Math.sqrt(
    DIMENSIONS.reduce((sum, { key }) => sum + Math.pow(a[key] - b[key], 2), 0)
  );
}

function scoreColor(s: number): string {
  if (s <= 3) return '#16a34a';
  if (s <= 5) return '#d97706';
  if (s <= 7) return '#ea580c';
  return '#dc2626';
}

function scoreLabel(s: number): string {
  if (s <= 2) return 'Near-consensus';
  if (s <= 4) return 'Low';
  if (s <= 6) return 'Moderate';
  if (s <= 8) return 'High';
  return 'Extreme';
}

export default function DivergencePanel({ pairIds, results, models }: Props) {
  const pairA = results.find((r) => r.modelId === pairIds[0]);
  const pairB = results.find((r) => r.modelId === pairIds[1]);
  if (!pairA || !pairB) return null;

  const modelA = models.find((m) => m.id === pairA.modelId)!;
  const modelB = models.find((m) => m.id === pairB.modelId)!;

  const dist = euclidean(pairA.dimensions, pairB.dimensions);
  const score = Math.min(10, (dist / Math.sqrt(4)) * 10);
  const color = scoreColor(score);

  return (
    <div className="flex flex-col h-full gap-5">
      {/* Score */}
      <div className="flex-shrink-0">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-2">
          Divergence
        </p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-4xl font-bold tabular-nums leading-none" style={{ color }}>
            {score.toFixed(1)}
          </span>
          <span className="text-sm text-muted">/ 10</span>
        </div>
        <p className="text-xs text-muted mt-1">{scoreLabel(score)}</p>
      </div>

      {/* Per-dimension comparison */}
      <div className="flex-1 flex flex-col justify-between gap-3">
        {DIMENSIONS.map(({ key, label }) => {
          const valA = pairA.dimensions[key];
          const valB = pairB.dimensions[key];
          return (
            <div key={key}>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-1.5">
                {label}
              </p>
              {([{ model: modelA, val: valA }, { model: modelB, val: valB }] as const).map(
                ({ model, val }) => (
                  <div key={model.id} className="flex items-center gap-2 mb-1 last:mb-0">
                    <span
                      className="text-[10px] font-semibold flex-shrink-0 w-16 truncate"
                      style={{ color: model.color }}
                    >
                      {model.name.split(/[\s-]/)[0]}
                    </span>
                    <div className="flex-1 h-1.5 bg-border rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${val * 100}%`, backgroundColor: model.color }}
                      />
                    </div>
                    <span className="text-[10px] tabular-nums text-muted w-5 text-right flex-shrink-0">
                      {Math.round(val * 100)}
                    </span>
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

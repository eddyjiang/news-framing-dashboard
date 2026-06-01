'use client';
import type { ProcessedResult, ModelConfig } from '@/lib/types';

interface Props {
  results: ProcessedResult[];
  models: ModelConfig[];
}

export default function ActorSalienceMap({ results, models }: Props) {
  // Canonical actor name → per-model cell (annotator already canonicalized, no resolver needed)
  const actorMap = new Map<string, Map<string, { count: number; sentiment: number }>>();

  for (const r of results) {
    for (const actor of r.analysis.actors) {
      if (!actorMap.has(actor.canonical)) actorMap.set(actor.canonical, new Map());
      const modelMap = actorMap.get(actor.canonical)!;
      const existing = modelMap.get(r.modelId);
      if (existing) {
        // Merge if same actor appears multiple times (shouldn't happen but be safe)
        const totalCount = existing.count + actor.count;
        modelMap.set(r.modelId, {
          count: totalCount,
          sentiment: (existing.sentiment * existing.count + actor.sentiment * actor.count) / totalCount,
        });
      } else {
        modelMap.set(r.modelId, { count: actor.count, sentiment: actor.sentiment });
      }
    }
  }

  const sortedActors = Array.from(actorMap.entries())
    .sort((a, b) => {
      const aTotal = [...a[1].values()].reduce((s, v) => s + v.count, 0);
      const bTotal = [...b[1].values()].reduce((s, v) => s + v.count, 0);
      return bTotal - aTotal;
    })
    .slice(0, 10);

  // Total unique actors per model (across all actors, not just top 10)
  const totalActorsByModel = new Map<string, number>();
  for (const [, cells] of actorMap) {
    for (const [modelId] of cells) {
      totalActorsByModel.set(modelId, (totalActorsByModel.get(modelId) ?? 0) + 1);
    }
  }

  const presentModels = models.filter((m) => results.some((r) => r.modelId === m.id));

  if (sortedActors.length === 0) return null;

  const maxCount = Math.max(
    ...sortedActors.flatMap(([, cells]) => [...cells.values()].map((v) => v.count))
  );

  function sentimentColor(s: number): string {
    if (s > 0.25) return '#16a34a';
    if (s < -0.25) return '#dc2626';
    return '#9ca3af';
  }

  return (
    <div>
      <div className="mb-4">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-1">
          Actor Salience Map
        </p>
        <p className="text-xs text-muted">
          Circle size = mention frequency · Color = sentiment
        </p>
      </div>

      <div className="min-w-max">
        {/* Header */}
        <div
          className="grid items-center mb-2"
          style={{ gridTemplateColumns: `160px repeat(${presentModels.length}, 80px)` }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-widest text-faint">Actor</span>
          {presentModels.map((m) => (
            <div key={m.id} className="text-center">
              <span className="text-[10px] font-semibold" style={{ color: m.color }}>{m.name.split(/[\s-]/)[0]}</span>
            </div>
          ))}
        </div>

        {/* Rows */}
        {sortedActors.map(([actorName, cells]) => (
          <div
            key={actorName}
            className="grid items-center py-1.5 border-t border-border"
            style={{ gridTemplateColumns: `160px repeat(${presentModels.length}, 80px)` }}
          >
            <span className="text-xs text-text truncate pr-3" title={actorName}>
              {actorName}
            </span>
            {presentModels.map((m) => {
              const cell = cells.get(m.id);
              if (!cell) {
                return (
                  <div key={m.id} className="flex items-center justify-center h-10" />
                );
              }
              const size = Math.max(10, Math.round((cell.count / maxCount) * 34));
              const sColor = sentimentColor(cell.sentiment);
              return (
                <div key={m.id} className="flex items-center justify-center h-10">
                  <div
                    title={`${actorName} · ${m.name} · ${cell.count} mention${cell.count > 1 ? 's' : ''} · sentiment ${cell.sentiment.toFixed(2)}`}
                    style={{
                      width: size,
                      height: size,
                      borderRadius: '50%',
                      backgroundColor: sColor + '20',
                      border: `1px solid ${sColor}`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        ))}

        {/* Total actors row */}
        <div
          className="grid items-center py-1.5 border-t-2 border-border mt-1"
          style={{ gridTemplateColumns: `160px repeat(${presentModels.length}, 80px)` }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
            Total Actors
          </span>
          {presentModels.map((m) => {
            const total = totalActorsByModel.get(m.id) ?? 0;
            return (
              <div key={m.id} className="flex items-center justify-center h-8">
                <span className="text-xs font-semibold" style={{ color: m.color }}>
                  {total > 0 ? total : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

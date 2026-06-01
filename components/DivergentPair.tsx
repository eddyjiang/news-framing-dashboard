'use client';
import type { ProcessedResult, ModelConfig } from '@/lib/types';
import { buildSegments } from '@/lib/segmentText';

interface Props {
  pairIds: [string, string];
  results: ProcessedResult[];
  models: ModelConfig[];
}

const STANCE_STYLE  = { bg: '#FFEDD5', text: '#C2410C' } as const;
const CONTEXT_STYLE = { bg: '#FEF3C7', text: '#92400E' } as const;
const HEDGE_STYLE   = { bg: '#DBEAFE', text: '#1E40AF' } as const;
const SHARED_STYLE  = { bg: '#FEE2E2', text: '#991B1B' } as const;

const DIM_LABELS: Record<string, string> = {
  actor_salience: 'Actor Salience',
  affective_loading: 'Affect',
  context_inclusion: 'Context',
  hedge_density: 'Hedge Density',
};

function euclidean(a: ProcessedResult['dimensions'], b: ProcessedResult['dimensions']): number {
  const keys = [
    'actor_salience', 'affective_loading', 'context_inclusion', 'hedge_density',
  ] as const;
  return Math.sqrt(keys.reduce((sum, k) => sum + Math.pow(a[k] - b[k], 2), 0));
}

function divergenceScore(dist: number): number {
  return Math.min(10, (dist / Math.sqrt(4)) * 10);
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

export default function DivergentPair({ pairIds, results, models }: Props) {
  const pairA = results.find((r) => r.modelId === pairIds[0]);
  const pairB = results.find((r) => r.modelId === pairIds[1]);
  if (!pairA || !pairB) return null;

  const modelA = models.find((m) => m.id === pairA.modelId)!;
  const modelB = models.find((m) => m.id === pairB.modelId)!;

  // Sets of canonical actor names each model's annotator reported
  const namesA = new Set(pairA.analysis.actors.map((a) => a.canonical));
  const namesB = new Set(pairB.analysis.actors.map((a) => a.canonical));

  const dist = euclidean(pairA.dimensions, pairB.dimensions);
  const score = divergenceScore(dist);
  const color = scoreColor(score);

  // Each model uses its own annotated phrases (no pooling — annotator was blind and consistent)
  const segA = buildSegments(
    pairA.analysis.summary,
    pairA.analysis.actors,
    pairA.analysis.hedge_phrases,
    pairA.analysis.stance_phrases,
    pairA.analysis.context_phrases
  );
  const segB = buildSegments(
    pairB.analysis.summary,
    pairB.analysis.actors,
    pairB.analysis.hedge_phrases,
    pairB.analysis.stance_phrases,
    pairB.analysis.context_phrases
  );

  function renderSegments(
    segments: ReturnType<typeof buildSegments>,
    model: ModelConfig,
    myNames: Set<string>,
    otherNames: Set<string>
  ) {
    return segments.map((seg, i) => {
      if (seg.kind === 'text') return seg.text;

      if (seg.kind === 'hedge') {
        return (
          <mark key={i} style={{
            backgroundColor: HEDGE_STYLE.bg,
            color: HEDGE_STYLE.text,
            borderRadius: 3,
            padding: '0 2px',
            fontStyle: 'italic',
          }}>
            {seg.text}
          </mark>
        );
      }

      if (seg.kind === 'stance') {
        return (
          <mark key={i} style={{
            backgroundColor: STANCE_STYLE.bg,
            color: STANCE_STYLE.text,
            borderRadius: 3,
            padding: '0 2px',
          }}>
            {seg.text}
          </mark>
        );
      }

      if (seg.kind === 'context') {
        return (
          <mark key={i} style={{
            backgroundColor: CONTEXT_STYLE.bg,
            color: CONTEXT_STYLE.text,
            borderRadius: 3,
            padding: '0 2px',
          }}>
            {seg.text}
          </mark>
        );
      }

      // Actor — classify as shared or unique to this model
      const inOther = otherNames.has(seg.canonical);

      if (!inOther) {
        return (
          <mark key={i} style={{
            backgroundColor: model.color + '20',
            color: model.color,
            borderRadius: 3,
            padding: '0 2px',
            fontWeight: 600,
          }}>
            {seg.text}
          </mark>
        );
      }

      return (
        <mark key={i} style={{
          backgroundColor: SHARED_STYLE.bg,
          color: SHARED_STYLE.text,
          borderRadius: 3,
          padding: '0 2px',
        }}>
          {seg.text}
        </mark>
      );
    });
  }

  const dimGaps = (
    ['actor_salience', 'affective_loading', 'context_inclusion', 'hedge_density'] as const
  )
    .map((key) => ({ key, diff: pairA.dimensions[key] - pairB.dimensions[key] }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .filter((g) => Math.abs(g.diff) > 0.05)
    .slice(0, 3);

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
          Comparison
        </p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-bold tabular-nums" style={{ color }}>
            {score.toFixed(1)}
          </span>
          <span className="text-xs text-muted">/ 10</span>
          <span className="text-xs text-muted">· {scoreLabel(score)} divergence</span>
        </div>
      </div>

      {/* Side-by-side summaries */}
      <div className="flex-1 grid grid-cols-2 gap-px bg-border rounded-xl overflow-hidden min-h-0">
        {([
          { model: modelA, segs: segA, my: namesA, other: namesB },
          { model: modelB, segs: segB, my: namesB, other: namesA },
        ] as const).map(({ model, segs, my, other }) => (
          <div key={model.id} className="flex flex-col bg-surface min-h-0"
            style={{ borderTopWidth: 3, borderTopStyle: 'solid', borderTopColor: model.color }}
          >
            <div className="px-3 py-2 border-b border-border flex-shrink-0">
              <p className="text-xs font-semibold" style={{ color: model.color }}>{model.name}</p>
              <p className="text-[10px] text-muted">{model.provider}</p>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3 text-xs text-text leading-relaxed">
              {renderSegments(segs, model, my, other)}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap flex-shrink-0">
        <span className="text-[9px] text-faint uppercase tracking-widest">Legend</span>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <mark style={{ backgroundColor: SHARED_STYLE.bg, color: SHARED_STYLE.text, borderRadius: 3, padding: '0 3px' }}>actor</mark>
          both models
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <mark style={{ backgroundColor: modelA.color + '30', color: modelA.color, borderRadius: 3, padding: '0 3px', fontWeight: 600 }}>actor</mark>
          only {modelA.name}
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <mark style={{ backgroundColor: modelB.color + '30', color: modelB.color, borderRadius: 3, padding: '0 3px', fontWeight: 600 }}>actor</mark>
          only {modelB.name}
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <mark style={{ backgroundColor: STANCE_STYLE.bg, color: STANCE_STYLE.text, borderRadius: 3, padding: '0 3px' }}>phrase</mark>
          Affective
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <mark style={{ backgroundColor: CONTEXT_STYLE.bg, color: CONTEXT_STYLE.text, borderRadius: 3, padding: '0 3px' }}>phrase</mark>
          Context
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted">
          <mark style={{ backgroundColor: HEDGE_STYLE.bg, color: HEDGE_STYLE.text, borderRadius: 3, padding: '0 3px', fontStyle: 'italic' }}>phrase</mark>
          Hedge
        </span>
      </div>

      {/* Dimension gaps */}
      {dimGaps.length > 0 && (
        <div className="flex-shrink-0 pt-2 border-t border-border">
          <p className="text-[9px] font-semibold uppercase tracking-widest text-muted mb-1.5">
            Largest Gaps
          </p>
          <div className="flex gap-4 flex-wrap">
            {dimGaps.map(({ key, diff }) => {
              const higher = diff > 0 ? modelA : modelB;
              return (
                <span key={key} className="text-[10px] text-muted">
                  {DIM_LABELS[key]}
                  <span className="font-mono text-text mx-1">+{Math.abs(diff * 100).toFixed(0)}</span>
                  <span style={{ color: higher.color }}>{higher.name}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

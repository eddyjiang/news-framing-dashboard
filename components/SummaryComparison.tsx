'use client';
import { useState, useMemo } from 'react';
import type { ProcessedResult, ModelConfig } from '@/lib/types';
import { buildSegments } from '@/lib/segmentText';

interface Props {
  results: ProcessedResult[];
  models: ModelConfig[];
  selectedPair: [string, string];
  onSelectModel: (modelId: string) => void;
}

const ACTOR_STYLE   = { bg: '#FEE2E2', text: '#991B1B' } as const;
const STANCE_STYLE  = { bg: '#FFEDD5', text: '#C2410C' } as const;
const CONTEXT_STYLE = { bg: '#FEF3C7', text: '#92400E' } as const;
const HEDGE_STYLE   = { bg: '#DBEAFE', text: '#1E40AF' } as const;
const SELECTED_STYLE = { bg: '#7F1D1D', text: '#FFFFFF' } as const;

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

export default function SummaryComparison({ results, models, selectedPair, onSelectModel }: Props) {
  const [selectedActor, setSelectedActor] = useState<string | null>(null);

  // Build segments for each model using its own annotated phrases
  const segmentsMap = useMemo(
    () =>
      new Map(
        results.map((r) => [
          r.modelId,
          buildSegments(
            r.analysis.summary,
            r.analysis.actors,
            r.analysis.hedge_phrases,
            r.analysis.stance_phrases,
            r.analysis.context_phrases
          ),
        ])
      ),
    [results]
  );

  // Canonical actor → set of modelIds that mention it (from annotator data directly)
  const actorTextPresence = useMemo(() => {
    const presence = new Map<string, Set<string>>();
    for (const r of results) {
      for (const actor of r.analysis.actors) {
        if (!presence.has(actor.canonical)) presence.set(actor.canonical, new Set());
        presence.get(actor.canonical)!.add(r.modelId);
      }
    }
    return presence;
  }, [results]);

  function handleActorClick(canonical: string) {
    setSelectedActor((prev) => (prev === canonical ? null : canonical));
  }

  const mentioningModels = selectedActor
    ? [...(actorTextPresence.get(selectedActor) ?? [])]
        .map((id) => models.find((m) => m.id === id)!)
        .filter(Boolean)
    : [];

  return (
    <div>
      {/* Legend */}
      <div className="flex items-center gap-4 mb-3 flex-wrap">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">Summaries</p>
        <span className="flex items-center gap-1.5 text-[10px] text-muted">
          <mark style={{ backgroundColor: ACTOR_STYLE.bg, color: ACTOR_STYLE.text, borderRadius: 3, padding: '0 4px' }}>actor</mark>
          Actor Salience
        </span>
        <span className="flex items-center gap-1.5 text-[10px] text-muted">
          <mark style={{ backgroundColor: STANCE_STYLE.bg, color: STANCE_STYLE.text, borderRadius: 3, padding: '0 4px' }}>framing</mark>
          Affective Loading
        </span>
        <span className="flex items-center gap-1.5 text-[10px] text-muted">
          <mark style={{ backgroundColor: CONTEXT_STYLE.bg, color: CONTEXT_STYLE.text, borderRadius: 3, padding: '0 4px' }}>context</mark>
          Context Inclusion
        </span>
        <span className="flex items-center gap-1.5 text-[10px] text-muted">
          <mark style={{ backgroundColor: HEDGE_STYLE.bg, color: HEDGE_STYLE.text, borderRadius: 3, padding: '0 4px', fontStyle: 'italic' }}>hedge</mark>
          Hedge Density
        </span>
      </div>

      {/* Selected actor trace strip */}
      {selectedActor && (
        <div className="mb-3 px-3 py-2 bg-surface border border-border rounded-lg flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">Tracing</span>
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded"
            style={{ backgroundColor: SELECTED_STYLE.bg, color: SELECTED_STYLE.text }}
          >
            {selectedActor}
          </span>
          <span className="text-[10px] text-muted">
            named by {mentioningModels.length} of {results.length} models:
          </span>
          {mentioningModels.map((model) => (
            <span
              key={model.id}
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
              style={{ color: model.color, backgroundColor: model.color + '18' }}
            >
              {model.name}
            </span>
          ))}
          <button
            onClick={() => setSelectedActor(null)}
            className="ml-auto text-[10px] text-muted hover:text-text transition-colors"
          >
            Clear ×
          </button>
        </div>
      )}

      {/* Side-by-side columns */}
      <div
        className="grid gap-px bg-border rounded-xl overflow-hidden"
        style={{ gridTemplateColumns: `repeat(${results.length}, minmax(0, 1fr))` }}
      >
        {results.map((result) => {
          const model = models.find((m) => m.id === result.modelId);
          if (!model) return null;

          const segments = segmentsMap.get(result.modelId) ?? [];
          const frameColor = FRAME_COLORS[result.analysis.dominant_frame] ?? '#676880';
          const isSelected = selectedPair.includes(result.modelId);

          return (
            <div
              key={result.modelId}
              className="flex flex-col bg-surface"
              style={{ borderTopWidth: 3, borderTopStyle: 'solid', borderTopColor: model.color }}
            >
              {/* Column header */}
              <button
                type="button"
                onClick={() => onSelectModel(result.modelId)}
                className="w-full text-left px-4 pt-4 pb-3 border-b border-border transition-colors"
                style={{
                  backgroundColor: isSelected ? model.color + '0d' : 'transparent',
                  cursor: isSelected ? 'default' : 'pointer',
                }}
                title={isSelected ? 'Currently comparing' : `Compare with ${model.name}`}
              >
                <div className="flex items-center justify-between mb-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="rounded-full flex-shrink-0"
                      style={{ width: 8, height: 8, backgroundColor: model.color }}
                    />
                    <span
                      className="text-xs font-semibold leading-tight"
                      style={{ color: isSelected ? model.color : '#111118' }}
                    >
                      {model.name}
                    </span>
                  </div>
                  <span
                    className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded"
                    style={{
                      color: model.color,
                      backgroundColor: model.color + '18',
                      visibility: isSelected ? 'visible' : 'hidden',
                    }}
                  >
                    Comparing
                  </span>
                </div>
                <p className="text-[10px] text-muted mb-2">{model.provider}</p>
                <div className="flex items-center gap-3 flex-wrap">
                  <span
                    className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded"
                    style={{ color: frameColor, backgroundColor: frameColor + '15' }}
                  >
                    {result.analysis.dominant_frame}
                  </span>
                  <span className="text-[10px] text-muted">{(result.durationMs / 1000).toFixed(1)}s</span>
                </div>
              </button>

              {/* Summary text */}
              <div className="flex-1 px-4 py-4 text-sm text-text leading-relaxed">
                {segments.map((seg, i) => {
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

                  // Actor segment
                  const isSelectedActor = selectedActor === seg.canonical;
                  const hasSelection = selectedActor !== null;

                  let bg: string;
                  let textColor: string;

                  if (isSelectedActor) {
                    bg = SELECTED_STYLE.bg;
                    textColor = SELECTED_STYLE.text;
                  } else if (hasSelection) {
                    bg = 'transparent';
                    textColor = '#C4C6D0';
                  } else {
                    bg = ACTOR_STYLE.bg;
                    textColor = ACTOR_STYLE.text;
                  }

                  return (
                    <mark
                      key={i}
                      onClick={() => handleActorClick(seg.canonical)}
                      style={{
                        backgroundColor: bg,
                        color: textColor,
                        borderRadius: 3,
                        padding: '0 2px',
                        cursor: 'pointer',
                      }}
                      title={`Trace "${seg.canonical}" across all models`}
                    >
                      {seg.text}
                    </mark>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

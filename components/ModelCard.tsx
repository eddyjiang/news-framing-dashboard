'use client';
import { Clock, AlertCircle } from 'lucide-react';
import type { ModelConfig, RawModelResult } from '@/lib/types';

interface Props {
  model: ModelConfig;
  raw: RawModelResult | null;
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

export default function ModelCard({ model, raw }: Props) {
  const isLoading = raw === null;
  const isError = raw?.analysis === null;
  const analysis = raw?.analysis ?? null;

  return (
    <div
      className="flex flex-col rounded-xl border bg-surface overflow-hidden"
      style={{
        borderColor: model.color + '55',
        borderTopWidth: '3px',
        borderTopColor: model.color,
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: model.color }} />
          <span className="font-semibold text-sm text-text truncate">{model.name}</span>
        </div>
        {raw && (
          <div className="flex items-center gap-1 text-xs text-muted flex-shrink-0 ml-2">
            <Clock className="w-3 h-3" />
            {(raw.durationMs / 1000).toFixed(1)}s
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 p-4 space-y-3">
        {isLoading && (
          <div className="space-y-2">
            <div className="shimmer h-3 rounded w-full" />
            <div className="shimmer h-3 rounded w-5/6" />
            <div className="shimmer h-3 rounded w-4/6" />
            <div className="shimmer h-3 rounded w-full mt-3" />
            <div className="shimmer h-3 rounded w-3/4" />
            <p className="text-xs mt-3" style={{ color: model.color + 'bb' }}>
              Waiting for {model.name}…
            </p>
          </div>
        )}

        {isError && (
          <div className="flex items-start gap-2 text-sm text-red-600">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{raw?.error ?? 'Model returned an error'}</span>
          </div>
        )}

        {analysis && (
          <>
            <span
              className="inline-block px-2 py-0.5 rounded text-xs font-medium uppercase tracking-wide"
              style={{
                backgroundColor: (FRAME_COLORS[analysis.dominant_frame] ?? '#676880') + '15',
                color: FRAME_COLORS[analysis.dominant_frame] ?? '#676880',
              }}
            >
              {analysis.dominant_frame}
            </span>
            <p className="text-sm text-text leading-relaxed">{analysis.summary}</p>
          </>
        )}
      </div>
    </div>
  );
}

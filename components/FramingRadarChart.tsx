'use client';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { ProcessedResult, ModelConfig } from '@/lib/types';

interface Props {
  results: ProcessedResult[];
  models: ModelConfig[];
}

const DIM_LABELS: Record<string, string> = {
  actor_salience: 'Actor Salience',
  causal_attribution: 'Causal Agency',
  affective_loading: 'Affect',
  context_inclusion: 'Context',
  hedge_density: 'Hedge Density',
};

export default function FramingRadarChart({ results, models }: Props) {
  const resultMap = Object.fromEntries(results.map((r) => [r.modelId, r]));

  const data = Object.keys(DIM_LABELS).map((dim) => {
    const row: Record<string, number | string> = { dimension: DIM_LABELS[dim] };
    for (const r of results) {
      row[r.modelId] = parseFloat(
        (r.dimensions[dim as keyof typeof r.dimensions] ?? 0).toFixed(3)
      );
    }
    return row;
  });

  return (
    <div className="w-full">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-4">
        Framing Radar
      </p>
      <ResponsiveContainer width="100%" height={320}>
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="68%">
          <PolarGrid stroke="#DFE0EA" strokeDasharray="0" />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fill: '#676880', fontSize: 11, fontFamily: 'system-ui' }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 1]}
            tick={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #DFE0EA',
              borderRadius: '8px',
              color: '#111118',
              fontSize: 12,
              boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
            }}
            formatter={(value: number, name: string) => [
              value.toFixed(2),
              models.find((m) => m.id === name)?.name ?? name,
            ]}
          />
          {models
            .filter((m) => resultMap[m.id])
            .map((model) => (
              <Radar
                key={model.id}
                name={model.id}
                dataKey={model.id}
                stroke={model.color}
                fill={model.color}
                fillOpacity={0.07}
                strokeWidth={1.5}
              />
            ))}
          <Legend
            formatter={(value) => models.find((m) => m.id === value)?.name ?? value}
            wrapperStyle={{ fontSize: 11, color: '#676880', paddingTop: 12 }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

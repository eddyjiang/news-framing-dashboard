'use client';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import type { ProcessedResult, ModelConfig } from '@/lib/types';

interface Props {
  results: ProcessedResult[];
  models: ModelConfig[];
  selectedPair: [string, string];
  onSelectModel: (modelId: string) => void;
}

function CustomDot(props: any) {
  const { cx, cy, payload, selectedPair, onSelectModel } = props;
  if (cx == null || cy == null) return null;

  const isSelected = selectedPair.includes(payload.modelId);
  const r = isSelected ? 9 : 7;

  return (
    <g
      onClick={() => onSelectModel(payload.modelId)}
      style={{ cursor: 'pointer' }}
    >
      {isSelected && (
        <circle
          cx={cx}
          cy={cy}
          r={r + 5}
          fill="none"
          stroke={payload.modelColor}
          strokeWidth={1.5}
          opacity={0.35}
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={payload.modelColor}
        fillOpacity={isSelected ? 1 : 0.45}
        stroke="white"
        strokeWidth={2}
      />
    </g>
  );
}

export default function FramingScatter({ results, models, selectedPair, onSelectModel }: Props) {
  const data = results.map((r) => {
    const model = models.find((m) => m.id === r.modelId)!;
    return {
      x: r.dimensions.actor_salience,
      y: parseFloat(r.dimensions.affective_loading.toFixed(3)),
      modelId: r.modelId,
      modelName: model.name,
      modelColor: model.color,
    };
  });

  // Pass selection state into the custom dot via a wrapper
  const DotWithState = (props: any) => (
    <CustomDot {...props} selectedPair={selectedPair} onSelectModel={onSelectModel} />
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="mb-1 flex-shrink-0">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
          Framing Maps
        </p>
      </div>

      <div className="flex-1 min-h-0" style={{ minHeight: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 55 }}>
          <CartesianGrid stroke="#DFE0EA" />
          <XAxis
            type="number"
            dataKey="x"
            domain={[0, 1]}
            name="Actor Salience"
            tick={{ fill: '#676880', fontSize: 10, fontFamily: 'system-ui' }}
            tickLine={false}
            axisLine={{ stroke: '#DFE0EA' }}
            label={{
              value: 'Actor Salience →',
              position: 'insideBottom',
              offset: -24,
              fill: '#676880',
              fontSize: 10,
              fontFamily: 'system-ui',
            }}
          />
          <YAxis
            type="number"
            dataKey="y"
            domain={[0, 1]}
            name="Affective Loading"
            tick={{ fill: '#676880', fontSize: 10, fontFamily: 'system-ui' }}
            tickLine={false}
            axisLine={{ stroke: '#DFE0EA' }}
            label={{
              value: 'Affective Loading →',
              angle: -90,
              position: 'insideLeft',
              offset: 5,
              fill: '#676880',
              fontSize: 10,
              fontFamily: 'system-ui',
              style: { textAnchor: 'middle' },
            }}
          />
          <ReferenceLine x={0.5} stroke="#DFE0EA" strokeDasharray="4 4" />
          <ReferenceLine y={0.5} stroke="#DFE0EA" strokeDasharray="4 4" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #DFE0EA',
              borderRadius: '8px',
              fontSize: 12,
              fontFamily: 'system-ui',
              boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
            }}
            cursor={{ strokeDasharray: '3 3', stroke: '#DFE0EA' }}
            formatter={(value: number, name: string) => [
              value.toFixed(2),
              name === 'x' ? 'Actor Salience' : 'Affective Loading',
            ]}
            labelFormatter={() => ''}
          />
          <Scatter data={data} shape={<DotWithState />} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
      </div>

    </div>
  );
}

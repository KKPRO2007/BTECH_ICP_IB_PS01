'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

const PALETTE = [
  '#4F46E5',
  '#A3E635',
  '#06B6D4',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#64748B',
];

interface LanguageDonutProps {
  languages?: Record<string, number>;
  dark?: boolean;
}

export function LanguageDonut({ languages = {}, dark = true }: LanguageDonutProps) {
  const entries = Object.entries(languages).sort((a, b) => b[1] - a[1]);
  const totalBytes = entries.reduce((sum, [, val]) => sum + val, 0);

  if (!totalBytes || entries.length === 0) {
    return (
      <p className={`text-sm ${dark ? 'text-white/60' : 'text-slate-500'}`}>
        No language breakdown detected across public non-fork repositories.
      </p>
    );
  }

  const topSix = entries.slice(0, 6);
  const restBytes = entries.slice(6).reduce((s, [, v]) => s + v, 0);
  const chartData = [
    ...topSix.map(([name, value]) => ({
      name,
      value,
      pct: Math.round((value / totalBytes) * 1000) / 10,
    })),
    ...(restBytes > 0
      ? [
          {
            name: 'Other',
            value: restBytes,
            pct: Math.round((restBytes / totalBytes) * 1000) / 10,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={48}
              outerRadius={76}
              paddingAngle={2}
            >
              {chartData.map((entry, idx) => (
                <Cell key={entry.name} fill={PALETTE[idx % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) =>
                `${Math.round((value / totalBytes) * 100)}%`
              }
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="grid w-full grid-cols-2 gap-2 text-xs">
        {chartData.map((entry, idx) => (
          <li key={entry.name} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 truncate">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: PALETTE[idx % PALETTE.length] }}
              />
              <span className="truncate font-medium">{entry.name}</span>
            </span>
            <span className={dark ? 'text-white/60' : 'text-slate-500'}>
              {entry.pct}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

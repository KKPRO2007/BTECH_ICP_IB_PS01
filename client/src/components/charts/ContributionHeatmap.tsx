'use client';

import type { ContributionWeek } from '@/types/portfolio';

interface ContributionHeatmapProps {
  totalContributions?: number;
  weeks?: ContributionWeek[];
  accent?: string;
  dark?: boolean;
}

export function ContributionHeatmap({
  totalContributions = 0,
  weeks = [],
  accent = '#A3E635',
  dark = true,
}: ContributionHeatmapProps) {
  if (!weeks || weeks.length === 0) {
    return (
      <div
        className={`rounded-lg border p-4 text-xs ${
          dark
            ? 'border-white/10 bg-black/20 text-white/60'
            : 'border-slate-200 bg-slate-50 text-slate-500'
        }`}
      >
        Contribution calendar requires a GitHub API token on the server or signed-in GitHub OAuth session.
      </div>
    );
  }

  const recentWeeks = weeks.slice(-26);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className={dark ? 'text-white/70' : 'text-slate-600'}>
          {totalContributions.toLocaleString()} contributions in the last year
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1">
          {recentWeeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {(week.contributionDays || []).map((day, dIdx) => {
                const count = day.contributionCount || 0;
                const opacity =
                  count === 0 ? 0.12 : count < 3 ? 0.35 : count < 6 ? 0.65 : 1;
                return (
                  <div
                    key={`${wIdx}-${dIdx}`}
                    title={`${day.date}: ${count} contributions`}
                    className="h-3 w-3 rounded-[2px]"
                    style={{
                      backgroundColor:
                        count === 0
                          ? dark
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(15,23,42,0.08)'
                          : accent,
                      opacity: count === 0 ? 1 : opacity,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

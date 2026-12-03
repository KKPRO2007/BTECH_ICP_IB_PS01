import { CheckCircle2, Circle, Sparkles } from 'lucide-react';
import type { PortfolioData } from '@/types/portfolio';
import { getResumeReadiness, type ResumeEditorTab } from '@/lib/resume-readiness';

interface ResumeReadinessProps {
  portfolio: PortfolioData;
  onImprove: (tab: ResumeEditorTab) => void;
}

export function ResumeReadiness({ portfolio, onImprove }: ResumeReadinessProps) {
  const readiness = getResumeReadiness(portfolio);
  const tone = readiness.score >= 80 ? 'text-accent' : readiness.score >= 50 ? 'text-amber-400' : 'text-ink';
  return (
    <aside className="rounded-xl border border-white/10 bg-surface p-4 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink/70"><Sparkles className="h-3.5 w-3.5 text-primary" /> Resume readiness</p>
          <p className="mt-1 text-xs text-ink/60">A quick check of the information included in your PDF.</p>
        </div>
        <div className={`rounded-lg bg-shell px-2.5 py-1.5 text-right ${tone}`}><strong className="text-lg leading-none">{readiness.score}</strong><span className="text-xs">/100</span></div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-shell"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${readiness.score}%` }} /></div>
      <ul className="mt-3 space-y-2">
        {readiness.checks.map((check) => (
          <li key={check.id} className="flex items-start gap-2 text-xs">
            {check.complete ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink/40" />}
            <div className="min-w-0 flex-1"><p className={check.complete ? 'text-ink/80' : 'text-white'}>{check.label}</p>{!check.complete && <p className="mt-0.5 text-ink/55">{check.hint}</p>}</div>
            {!check.complete && <button type="button" onClick={() => onImprove(check.tab)} className="shrink-0 text-primary hover:underline">Fix</button>}
          </li>
        ))}
      </ul>
    </aside>
  );
}

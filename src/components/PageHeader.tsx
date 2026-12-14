import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';

export interface GuideStep {
  title: string;
  detail: string;
}

interface PageHeaderProps {
  title: string;
  subtitle: string;
  kicker?: string;
  actions?: React.ReactNode;
  guideTitle?: string;
  guideSteps?: GuideStep[];
  defaultGuideOpen?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  kicker,
  actions,
  guideTitle = 'Kurzanleitung',
  guideSteps,
  defaultGuideOpen = false,
}) => {
  const [guideOpen, setGuideOpen] = useState(defaultGuideOpen);
  const hasGuide = Boolean(guideSteps && guideSteps.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div className="space-y-1.5 min-w-0">
          {kicker && (
            <div className="text-xs font-medium text-sky-400">
              {kicker}
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        </div>

        {(actions || hasGuide) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasGuide && (
              <button
                type="button"
                onClick={() => setGuideOpen((prev) => !prev)}
                aria-expanded={guideOpen}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  guideOpen
                    ? 'bg-[#111c36] border-blue-500/50 text-sky-300'
                    : 'bg-[#0b1224] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{guideTitle}</span>
                {guideOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </button>
            )}
            {actions}
          </div>
        )}
      </div>

      {hasGuide && guideOpen && guideSteps && (
        <div className="bg-[#0a1122] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800/80">
            {guideSteps.map((step, index) => (
              <div key={step.title} className="p-4 sm:p-5 flex items-start gap-3.5">
                <span className="font-mono-tabular text-xs font-semibold text-sky-400 pt-0.5 shrink-0">
                  0{index + 1}
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold text-white">{step.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

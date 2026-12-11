import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ShieldAlert, Wand2 } from 'lucide-react';
import { useSolarStore } from '@/store/useSolarStore';

export interface AlertStripProps {
  onViewDetail: () => void;
}

export function AlertStrip({ onViewDetail }: AlertStripProps) {
  const validationIssues = useSolarStore((s) => s.validationIssues);
  const applyAutoSizing = useSolarStore((s) => s.applyAutoSizing);

  if (validationIssues.length === 0) return null;

  const primaryIssue =
    validationIssues.find((i) => i.severity === 'CRITICAL') ??
    validationIssues.find((i) => i.severity === 'WARNING') ??
    validationIssues[0];

  const isCritical = primaryIssue.severity === 'CRITICAL';
  const extraCount = validationIssues.length - 1;

  return (
    <AnimatePresence>
      <motion.div
        key={primaryIssue.id}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        role="alert"
        className="pointer-events-none fixed inset-x-0 top-[112px] z-20 flex justify-center px-2 sm:top-[106px] lg:top-[64px]"
      >
        <div
          className={`pointer-events-auto cad-panel flex max-w-2xl flex-wrap items-center justify-between gap-2.5 rounded-xl border-l-4 px-3 py-2 sm:flex-nowrap sm:px-3.5 ${
            isCritical
              ? 'border-l-[#DC2626] dark:border-l-red-500'
              : 'border-l-[#D97706] dark:border-l-amber-400'
          }`}
        >
          <div className="flex min-w-0 items-start gap-2">
            {isCritical ? (
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-red-400"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706] dark:text-amber-400"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                {primaryIssue.title}
                {extraCount > 0 && (
                  <span className="ml-1.5 font-mono text-[10px] font-normal text-zinc-500 dark:text-zinc-400">
                    (+{extraCount} lainnya)
                  </span>
                )}
              </p>
              <p className="hidden truncate text-[11px] text-zinc-600 sm:block dark:text-zinc-400">
                {primaryIssue.recommendation}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={applyAutoSizing}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-zinc-100"
            >
              <Wand2 className="h-3 w-3" aria-hidden="true" />
              <span>Perbaiki Otomatis</span>
            </button>
            <button
              type="button"
              onClick={onViewDetail}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Lihat Detail
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

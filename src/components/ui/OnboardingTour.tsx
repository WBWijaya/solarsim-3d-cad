import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

export const TOUR_STORAGE_KEY = 'solarsim_tour_done_v5';

interface TourStep {
  target: string;
  title: string;
  description: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="scenario-nav"]',
    title: 'Pilih Bangunan & Sistem',
    description:
      'Mulai dengan memilih skala bangunan (Rumah, Perumahan, Kantor, Industri, atau Pembangkit), lalu tentukan sistem On-Grid, Hybrid, atau Off-Grid di panel kiri.',
  },
  {
    target: '[data-tour="config-btn"]',
    title: 'Isi Daftar Beban Listrik',
    description:
      'Buka panel kiri ke tab 2. Beban untuk mengisi pemakaian harian atau alat listrik agar target kapasitas kWp, inverter, dan baterai terhitung otomatis.',
  },
  {
    target: '[data-tour="audit-status"]',
    title: 'Pilih Perangkat Hingga Status Aman',
    description:
      'Bandingkan modul PV, inverter, dan baterai di tab 3. Perangkat (atau klik Auto-Sizing) sampai status audit kelistrikan di sini aman (LOLOS).',
  },
  {
    target: '[data-tour="view-dropdown"]',
    title: 'Cek Tata Letak, Kabel & Simulasi 24j',
    description:
      'Lewat dropdown View, tinjau array atap, jalur kabel nyata di Ruang Inverter & Panel, atau Exploded View, lalu geser jam untuk simulasi 24 jam.',
  },
  {
    target: '[data-tour="export-rab"]',
    title: 'Pelajari Edukasi & Unduh RAB (.xlsx)',
    description:
      'Klik komponen 3D atau buka tab Edukasi di panel kanan untuk mempelajari fungsi alat, lalu unduh rincian biaya lengkap lewat tombol Export RAB (.xlsx).',
  },
];

export interface OnboardingTourProps {
  open: boolean;
  onClose: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingTour({ open, onClose }: OnboardingTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1024, h: 768 });

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const updateRect = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      const currentStep = TOUR_STEPS[stepIdx];
      if (!currentStep) return;
      const el = document.querySelector(currentStep.target);
      if (!el) {
        setTargetRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    };

    updateRect();
    const rafId = window.requestAnimationFrame(updateRect);
    window.addEventListener('resize', updateRect);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateRect);
    };
  }, [open, stepIdx]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (stepIdx < TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        if (stepIdx > 0) setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, stepIdx, onClose]);

  const currentStep = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Hitung posisi bubble yang selalu aman di dalam viewport (termasuk 375px mobile)
  const bubbleWidth = Math.min(324, Math.max(248, viewport.w - 24));
  const estBubbleHeight = 188;
  const margin = 12;

  let bubbleLeft = Math.round((viewport.w - bubbleWidth) / 2);
  let bubbleTop = Math.round((viewport.h - estBubbleHeight) / 2);
  let placeBelow = true;

  if (targetRect) {
    const targetCenterX = targetRect.left + targetRect.width / 2;
    bubbleLeft = Math.max(
      margin,
      Math.min(
        viewport.w - bubbleWidth - margin,
        Math.round(targetCenterX - bubbleWidth / 2),
      ),
    );

    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    placeBelow = spaceBelow >= estBubbleHeight + 18 || spaceBelow >= spaceAbove;

    if (placeBelow) {
      bubbleTop = Math.min(
        viewport.h - estBubbleHeight - margin,
        Math.round(targetRect.top + targetRect.height + 12),
      );
    } else {
      bubbleTop = Math.max(
        margin,
        Math.round(targetRect.top - estBubbleHeight - 12),
      );
    }
  }

  const arrowLeft = targetRect
    ? Math.max(
        18,
        Math.min(
          bubbleWidth - 26,
          Math.round(targetRect.left + targetRect.width / 2 - bubbleLeft - 6),
        ),
      )
    : bubbleWidth / 2 - 6;

  return (
    <AnimatePresence>
      {open && currentStep && (
        <div
          className="fixed inset-0 z-50"
          role="dialog"
          aria-modal="true"
          aria-label={`Panduan Penggunaan Langkah ${stepIdx + 1} dari ${TOUR_STEPS.length}`}
        >
          {/* Backdrop tipis; klik di luar menutup panduan */}
          <div
            onClick={onClose}
            className="fixed inset-0 bg-black/30 dark:bg-black/50"
          />

          {/* Sorotan cincin di sekitar kontrol target */}
          {targetRect && (
            <motion.div
              layout
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              style={{
                top: Math.max(2, targetRect.top - 4),
                left: Math.max(2, targetRect.left - 4),
                width: targetRect.width + 8,
                height: targetRect.height + 8,
              }}
              className="pointer-events-none fixed rounded-xl border-2 border-[#D97706] shadow-[0_0_0_4px_rgba(217,119,6,0.18)] dark:border-amber-400 dark:shadow-[0_0_0_4px_rgba(251,191,36,0.2)]"
            />
          )}

          {/* Bubble Tooltip */}
          <motion.div
            key={stepIdx}
            initial={{ opacity: 0, y: placeBelow ? -6 : 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            style={{
              top: bubbleTop,
              left: bubbleLeft,
              width: bubbleWidth,
            }}
            className="fixed rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-2xl dark:border-zinc-700 dark:bg-[#18181B]"
          >
            {/* Panah kecil mengarah ke kontrol target */}
            {targetRect && (
              <span
                aria-hidden="true"
                style={{ left: arrowLeft }}
                className={`absolute h-3 w-3 rotate-45 border-zinc-200 bg-white dark:border-zinc-700 dark:bg-[#18181B] ${
                  placeBelow
                    ? '-top-1.5 border-t border-l'
                    : '-bottom-1.5 border-r border-b'
                }`}
              />
            )}

            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums dark:bg-zinc-100 dark:text-zinc-950">
                  {stepIdx + 1}/{TOUR_STEPS.length}
                </span>
                <h3 className="text-xs font-bold text-[#111113] dark:text-[#FAFAFA]">
                  {currentStep.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panduan"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {currentStep.description}
            </p>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Lewati
              </button>

              <div className="flex items-center gap-1.5">
                {stepIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    <span>Kembali</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (isLast) onClose();
                    else setStepIdx((i) => i + 1);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-zinc-900 px-2.5 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  <span>{isLast ? 'Selesai' : 'Lanjut'}</span>
                  {!isLast && (
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

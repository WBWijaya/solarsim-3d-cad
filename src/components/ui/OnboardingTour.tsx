import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';

export const TOUR_STORAGE_KEY = 'solarsim_tour_done_v6';
export const TOUR_STEP_COUNT = 6;

interface TourStep {
  target: string;
  title: string;
  description: string;
  outcome: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="scenario-nav"]',
    title: 'Tentukan Skenario & Sistem',
    description:
      'Pilih profil bangunan (Rumah, Perumahan, Kantor, Industri, atau Pembangkit PLTS) beserta topologi sistem (On-Grid, Hybrid, atau Off-Grid) sesuai kebutuhan lokasi.',
    outcome:
      'Luas atap, batas jumlah panel, dan arsitektur kelistrikan sistem langsung ditetapkan.',
  },
  {
    target: '[data-tour="left-loads-panel"]',
    title: 'Susun Kebutuhan Beban Listrik',
    description:
      'Pada panel kiri tab 2. Beban, isi estimasi pemakaian harian atau tambahkan daftar peralatan dan Beban Custom lengkap dengan jam pakai siang dan malam.',
    outcome:
      'Total energi harian (kWh/hari), daya puncak (W), serta target kapasitas PV dan baterai terhitung otomatis.',
  },
  {
    target: '[data-tour="left-equipment-panel"]',
    title: 'Pilih & Bandingkan Perangkat',
    description:
      'Bandingkan Modul PV (Wp, efisiensi, tipe sel PERC/TOPCon/Bifacial) dan inverter tersekat kategori (On-Grid, Hybrid, Off-Grid), atau klik Auto-Sizing.',
    outcome:
      'Kombinasi Modul PV, Inverter, dan bank baterai paling efisien dan sesuai anggaran langsung terpilih.',
  },
  {
    target: '[data-tour="alert-strip"]',
    title: 'Cek Evaluasi Audit & Keamanan Sistem',
    description:
      'Periksa strip evaluasi audit IEC/SNI untuk memverifikasi keamanan tegangan string, jatuh tegangan kabel DC/AC, serta kecukupan cadangan baterai.',
    outcome:
      'Kepastian desain berstatus LOLOS, rugi tegangan aman, dan baterai terisi penuh / cadangan terjamin.',
  },
  {
    target: '[data-tour="bottom-toolbar"]',
    title: 'Inspeksi 3D, Kabel Nyata & Simulasi 24 Jam',
    description:
      'Buka dropdown View untuk meninjau Ruang Inverter & Panel (jalur kabel fisik), Exploded View, dan lapisan konstruksi, lalu geser Slider Waktu 24 jam.',
    outcome:
      'Jalur kabel DC/AC fisik dan pergerakan bayangan matahari sepanjang hari tervalidasi secara visual.',
  },
  {
    target: '[data-tour="right-drawer"]',
    title: 'Edukasi Komponen & Unduh RAB (.xlsx)',
    description:
      'Pelajari cara kerja, diagram, dan tips K3 tiap komponen di panel kanan (Edukasi), lalu unduh RAB lengkap (.xlsx) lewat tombol Export RAB di bar atas.',
    outcome:
      'Pemahaman fungsi seluruh perangkat PLTS beserta dokumen RAB (.xlsx) siap pakai untuk proyek.',
  },
];

export interface OnboardingTourProps {
  open: boolean;
  stepIdx: number;
  onStepChange: (nextStepIdx: number) => void;
  onClose: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PADDING_PX = 8;

function measureClampedTargetRect(targetSelector: string): TargetRect | null {
  const el = document.querySelector(targetSelector);
  if (!el) return null;

  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  let top = rect.top;
  let left = rect.left;
  let right = rect.right;
  let bottom = rect.bottom;

  // Prioritaskan batas viewport scroll body drawer agar spotlight tidak menumpuk di atas header/footer
  const scrollParent =
    el.closest('[data-tour="left-scroll-body"], [data-tour="right-scroll-body"]') ??
    el.closest('[data-tour="left-drawer"], [data-tour="right-drawer"]');

  if (scrollParent && scrollParent !== el) {
    const pRect = scrollParent.getBoundingClientRect();
    top = Math.max(top, pRect.top);
    left = Math.max(left, pRect.left);
    right = Math.min(right, pRect.right);
    bottom = Math.min(bottom, pRect.bottom);
  }

  const clampedWidth = Math.max(0, right - left);
  const clampedHeight = Math.max(0, bottom - top);
  if (clampedWidth === 0 || clampedHeight === 0) return null;

  return {
    top,
    left,
    width: clampedWidth,
    height: clampedHeight,
  };
}

function rectsNearlyEqual(a: TargetRect | null, b: TargetRect | null): boolean {
  if (!a || !b) return false;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

export function OnboardingTour({
  open,
  stepIdx,
  onStepChange,
  onClose,
}: OnboardingTourProps) {
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1024, h: 768 });
  const [measuredHeight, setMeasuredHeight] = useState(248);
  const bubbleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setTargetRect(null);
      return;
    }

    const currentStep = TOUR_STEPS[stepIdx];
    if (!currentStep) return;

    setViewport({ w: window.innerWidth, h: window.innerHeight });
    // Kosongkan sorotan sejenak sampai animasi buka/tutup drawer & strip stabil sempurna
    setTargetRect(null);

    let cancelled = false;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let observedTarget: Element | null = null;
    let observedDrawer: Element | null = null;
    let lastCandidate: TargetRect | null = null;
    let stableFrames = 0;
    let locked = false;
    const startTs = performance.now();

    const attachObservers = (el: Element) => {
      if (typeof ResizeObserver === 'undefined') return;
      const drawer = el.closest(
        '[data-tour="left-drawer"], [data-tour="right-drawer"]',
      );
      if (observedTarget === el && observedDrawer === drawer) return;
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(() => {
        if (locked) {
          const next = measureClampedTargetRect(currentStep.target);
          if (next) setTargetRect(next);
        }
      });
      resizeObserver.observe(el);
      if (drawer && drawer !== el) resizeObserver.observe(drawer);
      observedTarget = el;
      observedDrawer = drawer;
    };

    const tickStabilize = (now: number) => {
      if (cancelled) return;

      const el = document.querySelector(currentStep.target);
      const next = measureClampedTargetRect(currentStep.target);
      const elapsed = now - startTs;

      if (el) {
        attachObservers(el);
      }

      if (next && rectsNearlyEqual(next, lastCandidate)) {
        stableFrames += 1;
      } else {
        stableFrames = 0;
      }
      lastCandidate = next;

      // Tunggu minimal 160ms & 3 frame berurutan stabil (atau fallback 580ms) sebelum mengunci kotak oranye
      if (next && ((elapsed >= 160 && stableFrames >= 3) || elapsed >= 580)) {
        locked = true;
        setTargetRect(next);
        return;
      }

      if (elapsed < 900) {
        rafId = window.requestAnimationFrame(tickStabilize);
      } else if (next) {
        locked = true;
        setTargetRect(next);
      }
    };

    rafId = window.requestAnimationFrame(tickStabilize);

    const handleSync = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!locked) return;
      const next = measureClampedTargetRect(currentStep.target);
      if (next) setTargetRect(next);
    };

    window.addEventListener('resize', handleSync);
    window.addEventListener('scroll', handleSync, true);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleSync);
      window.removeEventListener('scroll', handleSync, true);
    };
  }, [open, stepIdx]);

  useLayoutEffect(() => {
    if (!open || !bubbleRef.current) return;
    const h = bubbleRef.current.getBoundingClientRect().height;
    if (h > 0) {
      setMeasuredHeight(Math.round(h));
    }
  }, [open, stepIdx, viewport.w]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (stepIdx < TOUR_STEPS.length - 1) onStepChange(stepIdx + 1);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        if (stepIdx > 0) onStepChange(stepIdx - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, stepIdx, onStepChange, onClose]);

  const currentStep = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Hitung posisi kartu panduan agar selalu aman di Desktop, Tablet, & Mobile 375px
  const margin = 12;
  const bubbleWidth = Math.min(352, Math.max(248, viewport.w - margin * 2));
  const estBubbleHeight = Math.min(measuredHeight, viewport.h - margin * 2);

  let bubbleLeft = Math.round((viewport.w - bubbleWidth) / 2);
  let bubbleTop = Math.round((viewport.h - estBubbleHeight) / 2);

  if (targetRect) {
    const gap = 14;
    const spaceRight = viewport.w - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;

    if (
      viewport.w >= 768 &&
      targetRect.width < viewport.w * 0.55 &&
      targetRect.left < viewport.w * 0.4 &&
      spaceRight >= bubbleWidth + gap + margin
    ) {
      // Panel kiri terbuka -> letakkan kartu di sebelah kanan panel
      bubbleLeft = Math.round(targetRect.left + targetRect.width + gap);
      bubbleTop = Math.max(
        margin,
        Math.min(
          viewport.h - estBubbleHeight - margin,
          Math.round(targetRect.top + 8),
        ),
      );
    } else if (
      viewport.w >= 768 &&
      targetRect.width < viewport.w * 0.55 &&
      targetRect.left > viewport.w * 0.35 &&
      spaceLeft >= bubbleWidth + gap + margin
    ) {
      // Panel kanan terbuka -> letakkan kartu di sebelah kiri panel
      bubbleLeft = Math.round(targetRect.left - bubbleWidth - gap);
      bubbleTop = Math.max(
        margin,
        Math.min(
          viewport.h - estBubbleHeight - margin,
          Math.round(targetRect.top + 8),
        ),
      );
    } else {
      const targetCenterX = targetRect.left + targetRect.width / 2;
      bubbleLeft = Math.max(
        margin,
        Math.min(
          viewport.w - bubbleWidth - margin,
          Math.round(targetCenterX - bubbleWidth / 2),
        ),
      );

      if (spaceBelow >= estBubbleHeight + gap || spaceBelow >= spaceAbove) {
        bubbleTop = Math.max(
          margin,
          Math.min(
            viewport.h - estBubbleHeight - margin,
            Math.round(targetRect.top + targetRect.height + gap),
          ),
        );
      } else {
        bubbleTop = Math.max(
          margin,
          Math.round(targetRect.top - estBubbleHeight - gap),
        );
      }
    }
  }

  if (!open || !currentStep) return null;

  const spotlightBox = targetRect
    ? (() => {
        const left = Math.max(4, Math.round(targetRect.left - SPOTLIGHT_PADDING_PX));
        const top = Math.max(4, Math.round(targetRect.top - SPOTLIGHT_PADDING_PX));
        const right = Math.min(
          viewport.w - 4,
          Math.round(targetRect.left + targetRect.width + SPOTLIGHT_PADDING_PX),
        );
        const bottom = Math.min(
          viewport.h - 4,
          Math.round(targetRect.top + targetRect.height + SPOTLIGHT_PADDING_PX),
        );
        return {
          left,
          top,
          width: Math.max(0, right - left),
          height: Math.max(0, bottom - top),
        };
      })()
    : null;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Panduan Penggunaan Langkah ${stepIdx + 1} dari ${TOUR_STEPS.length}`}
    >
      {/* Scrim klik untuk menutup panduan (bebas backdrop-blur) */}
      <div
        onClick={onClose}
        className={`fixed inset-0 ${
          spotlightBox
            ? 'bg-transparent'
            : 'bg-zinc-950/45 dark:bg-black/60'
        }`}
      />

      {/* Sorotan cincin oranye GPU-composited dengan padding seragam 8px */}
      {spotlightBox && spotlightBox.width > 0 && spotlightBox.height > 0 && (
        <motion.div
          key={`spotlight-${stepIdx}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          style={{
            top: 0,
            left: 0,
            width: spotlightBox.width,
            height: spotlightBox.height,
            transform: `translate3d(${spotlightBox.left}px, ${spotlightBox.top}px, 0)`,
            willChange: 'opacity, transform',
          }}
          className="pointer-events-none fixed rounded-xl border-2 border-[#D97706] shadow-[0_0_0_9999px_rgba(17,17,19,0.44)] dark:border-amber-400 dark:shadow-[0_0_0_9999px_rgba(0,0,0,0.62)]"
        />
      )}

      {/* Kartu Panduan Profesional */}
      <div
        style={{
          top: 0,
          left: 0,
          width: bubbleWidth,
          transform: `translate3d(${bubbleLeft}px, ${bubbleTop}px, 0)`,
          willChange: 'transform',
        }}
        className="fixed"
      >
        <motion.div
          ref={bubbleRef}
          key={stepIdx}
          initial={{ opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-2xl sm:p-4 dark:border-zinc-700 dark:bg-[#18181B]"
        >
            {/* Header & Indikator Langkah */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums dark:bg-zinc-100 dark:text-zinc-950">
                    {stepIdx + 1}/{TOUR_STEPS.length}
                  </span>
                  <div
                    className="flex items-center gap-1"
                    aria-hidden="true"
                  >
                    {TOUR_STEPS.map((st, idx) => (
                      <span
                        key={st.title}
                        className={`h-1 rounded-full transition-[width,background-color] duration-150 ${
                          idx === stepIdx
                            ? 'w-4 bg-[#D97706] dark:bg-amber-400'
                            : idx < stepIdx
                              ? 'w-2 bg-zinc-700 dark:bg-zinc-300'
                              : 'w-2 bg-zinc-200 dark:bg-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <h3 className="text-xs font-bold text-[#111113] sm:text-[13px] dark:text-[#FAFAFA]">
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

            {/* Ringkasan Hasil yang Didapat */}
            <div className="mt-2.5 rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-2.5 py-2 dark:border-emerald-900/70 dark:bg-emerald-950/35">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Hasil yang didapat</span>
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-700 dark:text-zinc-200">
                {currentStep.outcome}
              </p>
            </div>

            {/* Navigasi */}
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
                    onClick={() => onStepChange(Math.max(0, stepIdx - 1))}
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
                    else onStepChange(stepIdx + 1);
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
    </div>
  );
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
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
      'Pilih profil bangunan (Rumah, Perumahan, Kantor, Industri, atau Pembangkit PLTS) dari pemilih skenario di header atas sesuai kebutuhan lokasi.',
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
    title: 'Cek Status Monitoring & Keamanan Sistem',
    description:
      'Periksa strip status monitoring IEC/SNI untuk memverifikasi keamanan tegangan string, jatuh tegangan kabel DC/AC, serta kecukupan cadangan baterai.',
    outcome:
      'Status aman berikon centang hijau, rugi tegangan terkendali, dan cadangan baterai terjamin.',
  },
  {
    target: '[data-tour="bottom-toolbar"]',
    title: 'Inspeksi 3D, SLD, Edukasi & Simulasi 24j',
    description:
      'Gunakan toolbar bawah untuk mengatur sudut kamera View, lapisan konstruksi, mode X-Ray, SLD IEC, materi Edukasi, serta Slider Waktu 24 jam.',
    outcome:
      'Jalur kabel DC/AC fisik, skema SLD, dan pergerakan bayangan matahari sepanjang hari tervalidasi visual.',
  },
  {
    target: '[data-tour="right-drawer"]',
    title: 'Inspeksi Proteksi, Monitoring & Unduh RAB',
    description:
      'Uji proteksi breaker, pantau grafik daya 24 jam di panel Monitoring, buka modal Edukasi (23 topik), lalu unduh RAB lengkap (.xlsx) lewat tombol Export RAB.',
    outcome:
      'Pemahaman lengkap perangkat PLTS beserta dokumen RAB (.xlsx) siap pakai untuk proyek.',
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

function getDrawerTransformOffset(el: Element): { tx: number; ty: number } {
  const drawer = el.closest(
    '[data-tour="left-drawer"], [data-tour="right-drawer"]',
  );
  if (!drawer || typeof window === 'undefined') return { tx: 0, ty: 0 };
  const transform = window.getComputedStyle(drawer).transform;
  if (!transform || transform === 'none') return { tx: 0, ty: 0 };
  try {
    const matrix = new DOMMatrix(transform);
    return { tx: matrix.m41 || 0, ty: matrix.m42 || 0 };
  } catch {
    return { tx: 0, ty: 0 };
  }
}

function measureRestingTargetRect(targetSelector: string): TargetRect | null {
  const el = document.querySelector(targetSelector);
  if (!el) return null;

  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  // Kompensasi offset animasi slide drawer agar posisi tujuan akhir langsung terbaca pada frame ke-1
  const { tx, ty } = getDrawerTransformOffset(el);
  let top = rect.top - ty;
  let left = rect.left - tx;
  let right = rect.right - tx;
  let bottom = rect.bottom - ty;

  const scrollParent =
    el.closest('[data-tour="left-scroll-body"], [data-tour="right-scroll-body"]') ??
    el.closest('[data-tour="left-drawer"], [data-tour="right-drawer"]');

  if (scrollParent && scrollParent !== el) {
    const pRect = scrollParent.getBoundingClientRect();
    const pOffset = getDrawerTransformOffset(scrollParent);
    top = Math.max(top, pRect.top - pOffset.ty);
    left = Math.max(left, pRect.left - pOffset.tx);
    right = Math.min(right, pRect.right - pOffset.tx);
    bottom = Math.min(bottom, pRect.bottom - pOffset.ty);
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

function computeBubblePosition(
  targetRect: TargetRect | null,
  viewport: { w: number; h: number },
  measuredHeight: number,
): { left: number; top: number; width: number } {
  const margin = 12;
  const bubbleWidth = Math.min(352, Math.max(248, viewport.w - margin * 2));
  const estBubbleHeight = Math.min(measuredHeight, viewport.h - margin * 2);

  if (!targetRect) {
    return {
      left: Math.round((viewport.w - bubbleWidth) / 2),
      top: Math.round((viewport.h - estBubbleHeight) / 2),
      width: bubbleWidth,
    };
  }

  const gap = 14;
  const spaceRight = viewport.w - (targetRect.left + targetRect.width);
  const spaceLeft = targetRect.left;
  const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
  const spaceAbove = targetRect.top;

  let bubbleLeft = Math.round((viewport.w - bubbleWidth) / 2);
  let bubbleTop = Math.round((viewport.h - estBubbleHeight) / 2);

  if (
    viewport.w >= 768 &&
    targetRect.width < viewport.w * 0.55 &&
    targetRect.left < viewport.w * 0.4 &&
    spaceRight >= bubbleWidth + gap + margin
  ) {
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

  return { left: bubbleLeft, top: bubbleTop, width: bubbleWidth };
}

export function OnboardingTour({
  open,
  stepIdx,
  onStepChange,
  onClose,
}: OnboardingTourProps) {
  const shouldReduceMotion = useReducedMotion();
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [hasAnchoredOnce, setHasAnchoredOnce] = useState(false);
  const [viewport, setViewport] = useState({ w: 1024, h: 768 });
  const [measuredHeight, setMeasuredHeight] = useState(248);
  const bubbleRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) {
      setTargetRect(null);
      setHasAnchoredOnce(false);
      return;
    }

    const currentStep = TOUR_STEPS[stepIdx];
    if (!currentStep) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport((prev) => (prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }));

    const commitTargetRect = (next: TargetRect) => {
      setTargetRect((prev) => {
        if (
          prev &&
          Math.abs(prev.top - next.top) < 0.5 &&
          Math.abs(prev.left - next.left) < 0.5 &&
          Math.abs(prev.width - next.width) < 0.5 &&
          Math.abs(prev.height - next.height) < 0.5
        ) {
          return prev;
        }
        return next;
      });
      setHasAnchoredOnce(true);
    };

    // Ukur langsung secara sinkron sebelum browser menggambar frame agar tidak pernah lompat ke tengah layar
    const immediate = measureRestingTargetRect(currentStep.target);
    if (immediate) {
      commitTargetRect(immediate);
    }

    let cancelled = false;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let observedEl: Element | null = null;
    const startTs = performance.now();

    const syncRect = () => {
      if (cancelled) return;
      const next = measureRestingTargetRect(currentStep.target);
      if (next) {
        commitTargetRect(next);
      }
      const el = document.querySelector(currentStep.target);
      if (el && el !== observedEl && typeof ResizeObserver !== 'undefined') {
        resizeObserver?.disconnect();
        resizeObserver = new ResizeObserver(() => {
          const updated = measureRestingTargetRect(currentStep.target);
          if (updated) {
            commitTargetRect(updated);
          }
        });
        resizeObserver.observe(el);
        observedEl = el;
      }
    };

    const tickRefine = (now: number) => {
      if (cancelled) return;
      syncRect();
      if (now - startTs < 420) {
        rafId = window.requestAnimationFrame(tickRefine);
      }
    };

    rafId = window.requestAnimationFrame(tickRefine);

    // Fallback aman hanya bila target DOM memang tidak muncul setelah 500ms
    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setHasAnchoredOnce(true);
    }, 500);

    const handleSync = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      setViewport((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH },
      );
      syncRect();
    };

    window.addEventListener('resize', handleSync);
    window.addEventListener('scroll', handleSync, true);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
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
  }, [open, stepIdx, viewport.w, hasAnchoredOnce]);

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

  if (!open || !currentStep || !hasAnchoredOnce) return null;

  const bubblePose = computeBubblePosition(
    targetRect,
    viewport,
    measuredHeight,
  );

  const spotlightBox = targetRect
    ? (() => {
        const left = Math.max(
          4,
          Math.round(targetRect.left - SPOTLIGHT_PADDING_PX),
        );
        const top = Math.max(
          4,
          Math.round(targetRect.top - SPOTLIGHT_PADDING_PX),
        );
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

  const hasSpotlight =
    spotlightBox !== null &&
    spotlightBox.width > 0 &&
    spotlightBox.height > 0;
  const gpuTransformTransition = shouldReduceMotion
    ? 'none'
    : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
  const safeVw = Math.max(1, viewport.w);
  const safeVh = Math.max(1, viewport.h);
  const spotScaleX = hasSpotlight ? spotlightBox.width / safeVw : 1;
  const spotScaleY = hasSpotlight ? spotlightBox.height / safeVh : 1;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Panduan Penggunaan Langkah ${stepIdx + 1} dari ${TOUR_STEPS.length}`}
    >
      {/* 4 Panel Scrim GPU-composited (hanya transform: translate3d, bebas shadow/layout paint) */}
      {hasSpotlight ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden opacity-45 dark:opacity-[0.62]"
        >
          <div
            className="fixed left-0 top-0 bg-[#111113] dark:bg-black"
            style={{
              width: safeVw,
              height: safeVh,
              transform: `translate3d(0, ${spotlightBox.top - safeVh}px, 0)`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
          <div
            className="fixed left-0 top-0 bg-[#111113] dark:bg-black"
            style={{
              width: safeVw,
              height: safeVh,
              transform: `translate3d(0, ${spotlightBox.top + spotlightBox.height}px, 0)`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
          <div
            className="fixed left-0 top-0 bg-[#111113] dark:bg-black"
            style={{
              width: safeVw,
              height: safeVh,
              transform: `translate3d(${spotlightBox.left - safeVw}px, 0, 0)`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
          <div
            className="fixed left-0 top-0 bg-[#111113] dark:bg-black"
            style={{
              width: safeVw,
              height: safeVh,
              transform: `translate3d(${spotlightBox.left + spotlightBox.width}px, 0, 0)`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
        </div>
      ) : null}

      {/* Scrim klik untuk menutup panduan */}
      <div
        onClick={onClose}
        className={`fixed inset-0 ${
          hasSpotlight ? 'bg-transparent' : 'bg-zinc-950/45 dark:bg-black/60'
        }`}
      />

      {/* Cincin sorotan oranye GPU-composited (hanya translate3d + scaleX/scaleY, tanpa animasi width/height/shadow) */}
      {hasSpotlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div
            className="fixed left-0 top-0 bg-[#D97706] dark:bg-amber-400"
            style={{
              width: safeVw,
              height: 2,
              transformOrigin: '0 0',
              transform: `translate3d(${spotlightBox.left}px, ${spotlightBox.top}px, 0) scaleX(${spotScaleX})`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
          <div
            className="fixed left-0 top-0 bg-[#D97706] dark:bg-amber-400"
            style={{
              width: safeVw,
              height: 2,
              transformOrigin: '0 0',
              transform: `translate3d(${spotlightBox.left}px, ${spotlightBox.top + spotlightBox.height - 2}px, 0) scaleX(${spotScaleX})`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
          <div
            className="fixed left-0 top-0 bg-[#D97706] dark:bg-amber-400"
            style={{
              width: 2,
              height: safeVh,
              transformOrigin: '0 0',
              transform: `translate3d(${spotlightBox.left}px, ${spotlightBox.top}px, 0) scaleY(${spotScaleY})`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
          <div
            className="fixed left-0 top-0 bg-[#D97706] dark:bg-amber-400"
            style={{
              width: 2,
              height: safeVh,
              transformOrigin: '0 0',
              transform: `translate3d(${spotlightBox.left + spotlightBox.width - 2}px, ${spotlightBox.top}px, 0) scaleY(${spotScaleY})`,
              transition: gpuTransformTransition,
              willChange: 'transform',
            }}
          />
        </div>
      )}

      {/* Kartu Panduan bergerak mulus 60 FPS antar target via GPU translate3d + scale */}
      <motion.div
        initial={{
          x: bubblePose.left,
          y: bubblePose.top,
          opacity: 0,
          scale: 0.98,
        }}
        animate={{
          x: bubblePose.left,
          y: bubblePose.top,
          opacity: 1,
          scale: 1,
        }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
        }
        transformTemplate={({ x, y, scale }) => {
          const tx = typeof x === 'number' ? `${x}px` : (x ?? '0px');
          const ty = typeof y === 'number' ? `${y}px` : (y ?? '0px');
          return `translate3d(${tx}, ${ty}, 0) scale(${scale ?? 1})`;
        }}
        style={{
          top: 0,
          left: 0,
          width: bubblePose.width,
          willChange: 'transform, opacity',
        }}
        className="fixed"
      >
        <div
          ref={bubbleRef}
          className="max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-2xl sm:p-4 dark:border-zinc-700 dark:bg-[#18181B]"
        >
          {/* Header & Indikator Langkah */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums dark:bg-zinc-100 dark:text-zinc-950">
                  {stepIdx + 1}/{TOUR_STEPS.length}
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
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
        </div>
      </motion.div>
    </div>
  );
}

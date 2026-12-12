import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Camera,
  Check,
  ChevronUp,
  Layers,
  Pause,
  Play,
  RotateCw,
  ScanEye,
  Sun,
  Workflow,
} from 'lucide-react';
import { useSolarStore } from '@/store/useSolarStore';
import {
  CAMERA_PRESET_OPTIONS,
  CONSTRUCTION_LAYERS,
  formatTimeHours,
} from './formatters';

declare global {
  interface Window {
    __SOLARSIM_AUTO_ROTATE__?: boolean;
  }
}

export interface BottomToolbarProps {
  onOpenSld?: () => void;
  onOpenEducation?: () => void;
}

export function BottomToolbar({
  onOpenSld,
  onOpenEducation,
}: BottomToolbarProps) {
  const cameraPreset = useSolarStore((s) => s.cameraPreset);
  const setCameraPreset = useSolarStore((s) => s.setCameraPreset);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const toggleLayerVisibility = useSolarStore((s) => s.toggleLayerVisibility);
  const showXrayPv = useSolarStore((s) => s.showXrayPv);
  const toggleXrayPv = useSolarStore((s) => s.toggleXrayPv);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const setTimeOfDayHours = useSolarStore((s) => s.setTimeOfDayHours);

  const [viewOpen, setViewOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const viewPopoverRef = useRef<HTMLDivElement>(null);
  const layersPopoverRef = useRef<HTMLDivElement>(null);

  const activeLayerCount = CONSTRUCTION_LAYERS.filter(
    (layer) => visibleLayers[layer.id],
  ).length;

  const activePresetOption =
    CAMERA_PRESET_OPTIONS.find((opt) => opt.id === cameraPreset) ??
    CAMERA_PRESET_OPTIONS[0];

  useEffect(() => {
    if (!viewOpen && !layersOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        viewOpen &&
        viewPopoverRef.current &&
        !viewPopoverRef.current.contains(target)
      ) {
        setViewOpen(false);
      }
      if (
        layersOpen &&
        layersPopoverRef.current &&
        !layersPopoverRef.current.contains(target)
      ) {
        setLayersOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setViewOpen(false);
        setLayersOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [viewOpen, layersOpen]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const current = useSolarStore.getState().timeOfDayHours;
      let next = current + dtSec * 2;
      if (next >= 24) next = 0;
      setTimeOfDayHours(Math.round(next * 20) / 20);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, setTimeOfDayHours]);

  const handleToggleAutoRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.__SOLARSIM_AUTO_ROTATE__ = next;
        window.dispatchEvent(
          new CustomEvent('solarsim:auto-rotate', { detail: { enabled: next } }),
        );
      }
      return next;
    });
  };

  const sliderValue = Math.max(0, Math.min(24, timeOfDayHours));
  const phase =
    sliderValue < 6
      ? 'Malam'
      : sliderValue < 10
        ? 'Pagi'
        : sliderValue < 15
          ? 'Siang'
          : sliderValue < 18
            ? 'Sore'
            : 'Malam';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex justify-center px-2 pb-[env(safe-area-inset-bottom)] sm:bottom-3 sm:px-4">
      <div
        data-tour="bottom-toolbar"
        className="pointer-events-auto cad-panel flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2 lg:flex-nowrap lg:gap-2.5"
      >
        {/* Dropdown View (Semua Sudut Kamera + Auto-Rotasi) */}
        <div className="relative" ref={viewPopoverRef} data-tour="view-dropdown">
          <button
            type="button"
            onClick={() => {
              setLayersOpen(false);
              setViewOpen((prev) => !prev);
            }}
            aria-expanded={viewOpen}
            aria-haspopup="true"
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              viewOpen || autoRotate
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>View</span>
            <span
              className={`hidden text-[11px] font-normal md:inline ${
                viewOpen || autoRotate
                  ? 'text-zinc-200 dark:text-zinc-700'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              · {activePresetOption.shortLabel}
            </span>
            {autoRotate && (
              <RotateCw
                className="h-3 w-3 shrink-0 animate-spin"
                aria-hidden="true"
              />
            )}
            <ChevronUp
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                viewOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence>
            {viewOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="cad-panel absolute bottom-11 left-0 z-30 w-60 max-w-[calc(100vw-1.5rem)] rounded-xl p-2"
              >
                <p className="mb-1.5 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Sudut Kamera
                </p>
                <div className="flex flex-col gap-1">
                  {CAMERA_PRESET_OPTIONS.map((preset) => {
                    const active = cameraPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCameraPreset(preset.id);
                          setViewOpen(false);
                        }}
                        aria-pressed={active}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white'
                        }`}
                      >
                        <span>{preset.label}</span>
                        {active && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="my-2 border-t border-zinc-200 dark:border-zinc-800" />

                <button
                  type="button"
                  role="switch"
                  aria-checked={autoRotate}
                  onClick={handleToggleAutoRotate}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2">
                    <RotateCw
                      className={`h-3.5 w-3.5 ${
                        autoRotate ? 'text-[#D97706] dark:text-amber-400' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>Auto-Rotasi</span>
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      autoRotate
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {autoRotate ? 'ON' : 'OFF'}
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

        {/* Toggle 6 Lapisan Konstruksi */}
        <div className="relative" ref={layersPopoverRef}>
          <button
            type="button"
            onClick={() => {
              setViewOpen(false);
              setLayersOpen((prev) => !prev);
            }}
            aria-expanded={layersOpen}
            aria-haspopup="true"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              layersOpen
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lapisan</span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                layersOpen
                  ? 'bg-white/15 text-white dark:bg-zinc-900/15 dark:text-zinc-950'
                  : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {activeLayerCount}/6
            </span>
          </button>

          <AnimatePresence>
            {layersOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="cad-panel absolute bottom-11 left-1/2 z-30 w-64 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-xl p-2.5 sm:left-0 sm:translate-x-0"
              >
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Lapisan Konstruksi
                </p>
                <div className="flex flex-col gap-1">
                  {CONSTRUCTION_LAYERS.map((layer) => {
                    const checked = visibleLayers[layer.id];
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => toggleLayerVisibility(layer.id)}
                        aria-pressed={checked}
                        className={`flex items-start gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                          checked
                            ? 'border-zinc-300 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                            : 'border-transparent bg-transparent text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900/60'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                              : 'border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-950'
                          }`}
                        >
                          {checked && (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-medium leading-tight">
                            {layer.label}
                          </span>
                          <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                            {layer.detail}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Tombol X-Ray Panel PV */}
        <button
          type="button"
          onClick={toggleXrayPv}
          aria-pressed={showXrayPv}
          title="Mode X-Ray Panel PV (tembus pandang ke rail, klem & kabel bawah panel)"
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
            showXrayPv
              ? 'border-[#D97706] bg-amber-50 text-[#B45309] dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-300'
              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white'
          }`}
        >
          <ScanEye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>X-Ray</span>
        </button>

        {/* Tombol Single Line Diagram (SLD IEC 60617) */}
        {onOpenSld && (
          <button
            type="button"
            onClick={onOpenSld}
            title="Buka Single Line Diagram (SLD) Standar IEC 60617 & PUIL"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white dark:focus-visible:ring-zinc-100"
          >
            <Workflow className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>SLD</span>
          </button>
        )}

        {/* Tombol Edukasi Komponen (Akses cepat dari Toolbar bawah) */}
        {onOpenEducation && (
          <button
            type="button"
            onClick={onOpenEducation}
            title="Buka Ensiklopedia Edukasi Komponen & K3 (23 Topik)"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white dark:focus-visible:ring-zinc-100"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Edukasi</span>
          </button>
        )}

        <div className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

        {/* Slider Jam Matahari + Play/Pause */}
        <div className="flex items-center gap-1.5 sm:gap-2" data-tour="time-slider">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            aria-label={
              isPlaying ? 'Jeda simulasi matahari' : 'Putar simulasi matahari'
            }
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              isPlaying
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
            }`}
            title={
              isPlaying
                ? 'Jeda simulasi 00:00 - 24:00'
                : 'Putar lintasan matahari'
            }
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <Sun
            className="h-3.5 w-3.5 shrink-0 text-[#D97706] dark:text-amber-400"
            aria-hidden="true"
          />

          <label className="flex items-center">
            <span className="sr-only">Jam Matahari</span>
            <input
              type="range"
              min={0}
              max={24}
              step={1 / 12}
              value={sliderValue}
              onChange={(e) => {
                setIsPlaying(false);
                setTimeOfDayHours(parseFloat(e.target.value));
              }}
              className="h-1.5 w-20 cursor-pointer accent-zinc-900 sm:w-24 dark:accent-zinc-100"
            />
          </label>

          <span className="min-w-[46px] rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-[#111113] tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
            {formatTimeHours(sliderValue)}
          </span>
          <span className="hidden min-w-10 text-[10px] text-zinc-500 md:inline">
            {phase}
          </span>
        </div>
      </div>
    </div>
  );
}

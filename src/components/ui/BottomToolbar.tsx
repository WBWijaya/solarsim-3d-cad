import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, Layers, Pause, Play, Sun } from 'lucide-react';
import { useSolarStore } from '@/store/useSolarStore';
import {
  CAMERA_PRESET_OPTIONS,
  CONSTRUCTION_LAYERS,
  formatTimeHours,
} from './formatters';

export function BottomToolbar() {
  const cameraPreset = useSolarStore((s) => s.cameraPreset);
  const setCameraPreset = useSolarStore((s) => s.setCameraPreset);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const toggleLayerVisibility = useSolarStore((s) => s.toggleLayerVisibility);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const setTimeOfDayHours = useSolarStore((s) => s.setTimeOfDayHours);

  const [layersOpen, setLayersOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const layersPopoverRef = useRef<HTMLDivElement>(null);

  const activeLayerCount = CONSTRUCTION_LAYERS.filter(
    (layer) => visibleLayers[layer.id],
  ).length;

  useEffect(() => {
    if (!layersOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        layersPopoverRef.current &&
        !layersPopoverRef.current.contains(event.target as Node)
      ) {
        setLayersOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLayersOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [layersOpen]);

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

  const sliderValue = Math.max(0, Math.min(24, timeOfDayHours));
  const phase = sliderValue < 6 ? 'Malam' : sliderValue < 10 ? 'Pagi' : sliderValue < 15 ? 'Siang' : sliderValue < 18 ? 'Sore' : 'Malam';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex justify-center px-2 sm:bottom-3 sm:px-4">
      <div className="pointer-events-auto cad-panel flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-2.5 py-2 sm:flex-nowrap sm:gap-3 sm:px-3.5">
        {/* Preset Kamera */}
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label="Preset sudut kamera 3D"
        >
          <Camera
            className="mr-0.5 hidden h-3.5 w-3.5 text-zinc-500 sm:block dark:text-zinc-400"
            aria-hidden="true"
          />
          {CAMERA_PRESET_OPTIONS.map((preset) => {
            const active = cameraPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setCameraPreset(preset.id)}
                aria-pressed={active}
                title={preset.label}
                className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:px-2.5 sm:text-xs dark:focus-visible:ring-zinc-100 ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-transparent bg-zinc-100 text-zinc-700 hover:border-zinc-300 hover:text-zinc-950 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white'
                }`}
              >
                <span className="hidden lg:inline">{preset.label}</span>
                <span className="lg:hidden">{preset.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

        {/* Toggle 6 Lapisan Konstruksi */}
        <div className="relative" ref={layersPopoverRef}>
          <button
            type="button"
            onClick={() => setLayersOpen((prev) => !prev)}
            aria-expanded={layersOpen}
            aria-haspopup="true"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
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
                className="cad-panel absolute bottom-12 left-1/2 z-30 w-64 -translate-x-1/2 rounded-xl p-2.5 sm:left-0 sm:translate-x-0"
              >
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Filter 6 Lapisan Konstruksi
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

        <div className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />

        {/* Slider Jam Matahari + Play/Pause */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            aria-label={
              isPlaying ? 'Jeda simulasi matahari' : 'Putar simulasi matahari'
            }
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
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

          <label className="flex items-center gap-2">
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
              className="h-1.5 w-20 cursor-pointer accent-zinc-900 sm:w-28 dark:accent-zinc-100"
            />
          </label>

          <span className="min-w-[46px] rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-[#111113] tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
            {formatTimeHours(sliderValue)}
          </span>
          <span className="hidden min-w-10 text-[10px] text-zinc-500 sm:inline">{phase}</span>
        </div>
      </div>
    </div>
  );
}

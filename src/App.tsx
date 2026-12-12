import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AlertStrip } from '@/components/ui/AlertStrip';
import { BottomToolbar } from '@/components/ui/BottomToolbar';
import { DesignWizard } from '@/components/ui/DesignWizard';
import { EducationModal } from '@/components/ui/EducationModal';
import {
  LeftConfigDrawer,
  type LeftStepId,
} from '@/components/ui/LeftConfigDrawer';
import {
  OnboardingTour,
  TOUR_STORAGE_KEY,
} from '@/components/ui/OnboardingTour';
import {
  RightInspectorDrawer,
  type RightTabId,
} from '@/components/ui/RightInspectorDrawer';
import { SingleLineDiagramModal } from '@/components/ui/SingleLineDiagramModal';
import { TopBar } from '@/components/ui/TopBar';
import { useSolarStore } from '@/store/useSolarStore';

const SolarCanvas = lazy(() => import('./components/canvas/SolarCanvas'));

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class WebGLErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error.message || 'Terjadi kesalahan saat merender viewport 3D WebGL.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error sudah ditangkap oleh fallback state agar antarmuka tetap berfungsi
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#F8F8F7] p-6 dark:bg-[#111113]">
          <div className="cad-panel max-w-md rounded-xl p-5 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-[#D97706] dark:border-zinc-800 dark:bg-zinc-900">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-sm font-bold text-[#111113] dark:text-[#FAFAFA]">
              Viewport 3D WebGL Tidak Tersedia
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {this.state.errorMessage}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Panel perancangan, kalkulator beban, monitoring kelistrikan
              IEC/SNI, dan ekspor Excel RAB tetap dapat digunakan secara penuh.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coba Muat Ulang 3D</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CanvasFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#F8F8F7] dark:bg-[#111113]">
      <div className="cad-panel rounded-xl px-5 py-3.5 text-center">
        <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100" />
        <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Memuat Studio 3D CAD...
        </p>
      </div>
    </div>
  );
}

function getViewportFlags() {
  if (typeof window === 'undefined') {
    return { isMobile: false, isDesktop: true };
  }
  return {
    isMobile: window.innerWidth < 768,
    isDesktop: window.innerWidth >= 1024,
  };
}

export default function App() {
  const initialViewport = getViewportFlags();
  const [isMobile, setIsMobile] = useState(initialViewport.isMobile);
  const [isDesktop, setIsDesktop] = useState(initialViewport.isDesktop);
  const [leftOpen, setLeftOpen] = useState(initialViewport.isDesktop);
  const [leftStep, setLeftStep] = useState<LeftStepId>('location');
  const [rightOpen, setRightOpen] = useState(
    () => initialViewport.isDesktop && useSolarStore.getState().hasCompletedWizard,
  );
  const [rightTab, setRightTab] = useState<RightTabId>('telemetry');
  const [sldOpen, setSldOpen] = useState(false);
  const [eduOpen, setEduOpen] = useState(false);
  const [eduTopicId, setEduTopicId] = useState<string | null>(null);

  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIdx, setTourStepIdx] = useState(0);

  const [canvasBlurPx, setCanvasBlurPx] = useState<number>(() =>
    useSolarStore.getState().hasCompletedWizard ? 0 : 12,
  );
  const [hasCanvasFilter, setHasCanvasFilter] = useState<boolean>(
    () => !useSolarStore.getState().hasCompletedWizard,
  );

  const themeMode = useSolarStore((s) => s.themeMode);
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const hasCompletedWizard = useSolarStore((s) => s.hasCompletedWizard);
  const isWizardOpen = !hasCompletedWizard;
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const setSelectedComponent3D = useSolarStore(
    (s) => s.setSelectedComponent3D,
  );
  const setCameraPreset = useSolarStore((s) => s.setCameraPreset);
  const prevSelectedRef = useRef<string | null>(selectedComponent3D);
  const prevWizardDoneRef = useRef<boolean>(hasCompletedWizard);
  const prevScenarioRef = useRef<string>(scenarioId);
  const blurClearTimerRef = useRef<number | null>(null);
  const blurRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (blurClearTimerRef.current !== null) {
        window.clearTimeout(blurClearTimerRef.current);
      }
      if (blurRafRef.current !== null) {
        window.cancelAnimationFrame(blurRafRef.current);
      }
    };
  }, []);

  // Unblur kanvas 3D mulus (blur(12px) -> blur(0px)) saat Wizard ditutup atau ganti skenario
  useEffect(() => {
    if (blurClearTimerRef.current !== null) {
      window.clearTimeout(blurClearTimerRef.current);
      blurClearTimerRef.current = null;
    }
    if (blurRafRef.current !== null) {
      window.cancelAnimationFrame(blurRafRef.current);
      blurRafRef.current = null;
    }

    if (!hasCompletedWizard) {
      setHasCanvasFilter(true);
      setCanvasBlurPx(12);
      setTourOpen(false);
      prevWizardDoneRef.current = false;
      prevScenarioRef.current = scenarioId;
      return;
    }

    const enteredStudio = !prevWizardDoneRef.current && hasCompletedWizard;
    const switchedScenario = prevScenarioRef.current !== scenarioId;

    prevWizardDoneRef.current = hasCompletedWizard;
    prevScenarioRef.current = scenarioId;

    if (enteredStudio) {
      const desktopViewport = getViewportFlags().isDesktop;
      setSelectedComponent3D(null);
      setCameraPreset('ISO');
      setRightTab('telemetry');
      setRightOpen(desktopViewport);
      setHasCanvasFilter(true);
      setCanvasBlurPx(0);
      blurClearTimerRef.current = window.setTimeout(() => {
        setHasCanvasFilter(false);
        blurClearTimerRef.current = null;
      }, 520);
    } else if (switchedScenario) {
      setHasCanvasFilter(true);
      setCanvasBlurPx(6);
      blurRafRef.current = window.requestAnimationFrame(() => {
        blurRafRef.current = window.requestAnimationFrame(() => {
          setCanvasBlurPx(0);
          blurRafRef.current = null;
        });
      });
      blurClearTimerRef.current = window.setTimeout(() => {
        setHasCanvasFilter(false);
        blurClearTimerRef.current = null;
      }, 460);
    }
  }, [hasCompletedWizard, scenarioId, setSelectedComponent3D, setCameraPreset]);

  const applyTourPanelState = useCallback((step: number) => {
    if (step === 0) {
      setRightOpen(false);
      setLeftOpen(false);
    } else if (step === 1) {
      setRightOpen(false);
      setLeftOpen(true);
      setLeftStep('loads');
    } else if (step === 2) {
      setRightOpen(false);
      setLeftOpen(true);
      setLeftStep('equipment');
    } else if (step === 3) {
      setLeftOpen(false);
      setRightOpen(false);
    } else if (step === 4) {
      setLeftOpen(false);
      setRightOpen(false);
    } else if (step === 5) {
      setLeftOpen(false);
      setRightOpen(true);
      setRightTab('telemetry');
    }
  }, []);

  const handleOpenTour = useCallback(() => {
    setTourStepIdx(0);
    applyTourPanelState(0);
    setTourOpen(true);
  }, [applyTourPanelState]);

  const handleTourStepChange = useCallback(
    (nextStep: number) => {
      setTourStepIdx(nextStep);
      applyTourPanelState(nextStep);
    },
    [applyTourPanelState],
  );

  const handleCloseTour = useCallback(() => {
    setTourOpen(false);
    setSelectedComponent3D(null);
    setCameraPreset('ISO');
    setRightTab('telemetry');
    setRightOpen(isDesktop);
    setLeftStep('location');
    setLeftOpen(isDesktop);
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Abaikan jika storage diblokir
    }
  }, [isDesktop, setCameraPreset, setSelectedComponent3D]);

  // Tampilkan panduan interaktif otomatis saat pertama kali masuk Studio 3D (setelah transisi blur-dissolve)
  useEffect(() => {
    if (!hasCompletedWizard) return;
    try {
      if (window.localStorage.getItem(TOUR_STORAGE_KEY) !== '1') {
        const timer = window.setTimeout(() => {
          handleOpenTour();
        }, 560);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Abaikan jika storage diblokir
    }
  }, [hasCompletedWizard, handleOpenTour]);

  // Sinkronisasi kelas dark mode pada elemen root <html>
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeMode]);

  // Sinkronisasi breakpoint responsif Desktop (1440px), Tablet (768px), Mobile (375px)
  useEffect(() => {
    const handleResize = () => {
      const next = getViewportFlags();
      setIsMobile(next.isMobile);
      setIsDesktop(next.isDesktop);
      if (next.isMobile) {
        setLeftOpen(false);
      } else if (!next.isDesktop) {
        setRightOpen((prevRight) => {
          if (prevRight) setLeftOpen(false);
          return prevRight;
        });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Saat pengguna mengklik komponen di 3D, tampilkan ringkasannya di Inspektor tanpa menutupi kanvas 3D
  useEffect(() => {
    if (
      hasCompletedWizard &&
      selectedComponent3D &&
      selectedComponent3D !== prevSelectedRef.current
    ) {
      setRightTab('controls');
      setRightOpen(true);
      if (!isDesktop) {
        setLeftOpen(false);
      }
    }
    prevSelectedRef.current = selectedComponent3D;
  }, [selectedComponent3D, isDesktop, hasCompletedWizard]);

  const handleToggleLeft = () => {
    setLeftOpen((prev) => {
      const next = !prev;
      if (next && !isDesktop) {
        setRightOpen(false);
      }
      return next;
    });
  };

  const handleToggleRight = () => {
    setRightOpen((prev) => {
      const next = !prev;
      if (next && !isDesktop) {
        setLeftOpen(false);
      }
      return next;
    });
  };

  const handleOpenMonitoringPanel = () => {
    setRightTab('telemetry');
    setRightOpen(true);
    if (!isDesktop) {
      setLeftOpen(false);
    }
  };

  const handleOpenEducation = useCallback((topicId?: string | null) => {
    setEduTopicId(topicId ?? null);
    setEduOpen(true);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-screen w-screen overflow-hidden bg-[#F8F8F7] text-[#111113] transition-colors duration-200 select-none dark:bg-[#111113] dark:text-[#FAFAFA]">
        {/* Layer 0: Viewport 3D CAD Penuh */}
        <main
          className="h-full w-full"
          aria-label="Viewport 3D SolarSim CAD"
          style={
            hasCanvasFilter
              ? {
                  filter: `blur(${canvasBlurPx}px)`,
                  transition: 'filter 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                }
              : undefined
          }
        >
          <WebGLErrorBoundary>
            <Suspense fallback={<CanvasFallback />}>
              <SolarCanvas isWizardOpen={isWizardOpen} />
            </Suspense>
          </WebGLErrorBoundary>
        </main>

        {/* Layer 1: Studio CAD HUD */}
        {hasCompletedWizard && (
          <>
            <TopBar
              leftOpen={leftOpen}
              rightOpen={rightOpen}
              onToggleLeft={handleToggleLeft}
              onToggleRight={handleToggleRight}
              onOpenAuditPanel={handleOpenMonitoringPanel}
              onOpenEducation={() => handleOpenEducation(selectedComponent3D)}
              onOpenTour={handleOpenTour}
            />

            <AlertStrip
              onViewDetail={handleOpenMonitoringPanel}
              tourAuditPreview={tourOpen && tourStepIdx === 3}
            />

            <LeftConfigDrawer
              open={leftOpen}
              onClose={() => setLeftOpen(false)}
              activeStep={leftStep}
              onStepChange={setLeftStep}
            />

            <RightInspectorDrawer
              open={rightOpen}
              activeTab={rightTab}
              onTabChange={setRightTab}
              onOpenEducation={handleOpenEducation}
              onClose={() => setRightOpen(false)}
              isMobile={isMobile}
            />

            {!(isMobile && rightOpen) && (
              <BottomToolbar
                onOpenSld={() => setSldOpen(true)}
                onOpenEducation={() => handleOpenEducation(selectedComponent3D)}
              />
            )}

            <SingleLineDiagramModal
              open={sldOpen}
              onClose={() => setSldOpen(false)}
            />

            <EducationModal
              open={eduOpen}
              initialTopicId={eduTopicId}
              onClose={() => setEduOpen(false)}
            />

            <OnboardingTour
              open={tourOpen}
              stepIdx={tourStepIdx}
              onStepChange={handleTourStepChange}
              onClose={handleCloseTour}
            />
          </>
        )}

        {/* Layer 2: Guided Design Wizard 3 Langkah */}
        <AnimatePresence initial={false}>
          {!hasCompletedWizard && <DesignWizard />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

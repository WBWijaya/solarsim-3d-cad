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
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AlertStrip } from '@/components/ui/AlertStrip';
import { BottomToolbar } from '@/components/ui/BottomToolbar';
import { DesignWizard } from '@/components/ui/DesignWizard';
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
              Panel perancangan, kalkulator beban, audit IEC/SNI, dan ekspor
              Excel RAB tetap dapat digunakan secara penuh.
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
        <p className="mt-2 font-mono text-xs text-zinc-700 dark:text-zinc-300">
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
  const [rightOpen, setRightOpen] = useState(false);
  const [rightTab, setRightTab] = useState<RightTabId>('education');

  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIdx, setTourStepIdx] = useState(0);

  const [isSceneDissolving, setIsSceneDissolving] = useState(false);
  const [sceneDissolveKey, setSceneDissolveKey] = useState(0);

  const themeMode = useSolarStore((s) => s.themeMode);
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const hasCompletedWizard = useSolarStore((s) => s.hasCompletedWizard);
  const isWizardOpen = !hasCompletedWizard;
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const prevSelectedRef = useRef<string | null>(selectedComponent3D);
  const prevWizardDoneRef = useRef<boolean>(hasCompletedWizard);
  const prevScenarioRef = useRef<string>(scenarioId);
  const dissolveTimerRef = useRef<number | null>(null);

  const triggerSceneDissolve = useCallback(() => {
    if (dissolveTimerRef.current !== null) {
      window.clearTimeout(dissolveTimerRef.current);
    }
    setSceneDissolveKey((k) => k + 1);
    setIsSceneDissolving(true);
    dissolveTimerRef.current = window.setTimeout(() => {
      setIsSceneDissolving(false);
      dissolveTimerRef.current = null;
    }, 520);
  }, []);

  useEffect(() => {
    return () => {
      if (dissolveTimerRef.current !== null) {
        window.clearTimeout(dissolveTimerRef.current);
      }
    };
  }, []);

  // Tirai transisi blur-dissolve halus saat masuk ke Studio 3D dari Wizard atau ganti skenario
  useEffect(() => {
    if (!hasCompletedWizard) {
      setIsSceneDissolving(false);
      setTourOpen(false);
      prevWizardDoneRef.current = false;
      prevScenarioRef.current = scenarioId;
      return;
    }

    const enteredStudio = !prevWizardDoneRef.current && hasCompletedWizard;
    const switchedScenario = prevScenarioRef.current !== scenarioId;

    prevWizardDoneRef.current = hasCompletedWizard;
    prevScenarioRef.current = scenarioId;

    if (enteredStudio || switchedScenario) {
      triggerSceneDissolve();
    }
  }, [hasCompletedWizard, scenarioId, triggerSceneDissolve]);

  const applyTourPanelState = useCallback(
    (step: number) => {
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
        setRightTab('education');
      }
    },
    [],
  );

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
    setRightOpen(false);
    setLeftStep('location');
    setLeftOpen(isDesktop);
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Abaikan jika storage diblokir
    }
  }, [isDesktop]);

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

  // Saat pengguna mengklik komponen di 3D, buka Inspektor Edukasi secara otomatis
  useEffect(() => {
    if (
      hasCompletedWizard &&
      selectedComponent3D &&
      selectedComponent3D !== prevSelectedRef.current
    ) {
      setRightTab('education');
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

  const handleOpenAuditPanel = () => {
    setRightTab('telemetry');
    setRightOpen(true);
    if (!isDesktop) {
      setLeftOpen(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative h-screen w-screen overflow-hidden bg-[#F8F8F7] text-[#111113] transition-colors duration-200 select-none dark:bg-[#111113] dark:text-[#FAFAFA]">
        {/* Layer 0: Viewport 3D CAD Penuh (dijeda otomatis saat Wizard terbuka agar GPU ringan) */}
        <main
          className="h-full w-full"
          aria-label="Viewport 3D SolarSim CAD"
        >
          <WebGLErrorBoundary>
            <Suspense fallback={<CanvasFallback />}>
              <SolarCanvas isWizardOpen={isWizardOpen} />
            </Suspense>
          </WebGLErrorBoundary>
        </main>

        {/* Tirai transisi blur-dissolve ringan saat masuk Studio 3D atau ganti skenario */}
        {isSceneDissolving && hasCompletedWizard && (
          <motion.div
            key={`scene-dissolve-${sceneDissolveKey}`}
            aria-hidden="true"
            initial={{ opacity: 0.94, backdropFilter: 'blur(10px)' }}
            animate={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-[15] bg-[#F8F8F7]/85 dark:bg-[#111113]/85"
          />
        )}

        {/* Layer 1: Studio CAD HUD (aktif setelah Guided Design Wizard selesai) */}
        {hasCompletedWizard && (
          <>
            <TopBar
              leftOpen={leftOpen}
              rightOpen={rightOpen}
              onToggleLeft={handleToggleLeft}
              onToggleRight={handleToggleRight}
              onOpenAuditPanel={handleOpenAuditPanel}
              onOpenTour={handleOpenTour}
            />

            <AlertStrip
              onViewDetail={handleOpenAuditPanel}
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
              onClose={() => setRightOpen(false)}
              isMobile={isMobile}
            />

            {!(isMobile && rightOpen) && <BottomToolbar />}

            <OnboardingTour
              open={tourOpen}
              stepIdx={tourStepIdx}
              onStepChange={handleTourStepChange}
              onClose={handleCloseTour}
            />
          </>
        )}

        {/* Layer 2: Guided Design Wizard 3 Langkah */}
        <AnimatePresence>
          {!hasCompletedWizard && <DesignWizard />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  Moon,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Save,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import allvashLogo from '@/assets/allvash-logo-transparent.png';
import { useSolarStore } from '@/store/useSolarStore';
import { downloadSolarExcel } from '@/utils/excelExporter';
import {
  downloadProjectFile,
  readProjectFile,
} from '@/utils/projectSerializer';
import { SCENARIO_OPTIONS } from './formatters';

export interface TopBarProps {
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onOpenAuditPanel: () => void;
  onOpenEducation: () => void;
  onOpenTour?: () => void;
}

export function TopBar({
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  onOpenAuditPanel,
  onOpenEducation,
  onOpenTour,
}: TopBarProps) {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const setScenario = useSolarStore((s) => s.setScenario);
  const themeMode = useSolarStore((s) => s.themeMode);
  const toggleThemeMode = useSolarStore((s) => s.toggleThemeMode);
  const setHasCompletedWizard = useSolarStore((s) => s.setHasCompletedWizard);
  const loadProjectData = useSolarStore((s) => s.loadProjectData);
  const auditStatus = useSolarStore((s) => s.electricalSummary.auditStatus);
  const installedPvKwp = useSolarStore(
    (s) => s.electricalSummary.installedPvKwp,
  );
  const issueCount = useSolarStore((s) => s.validationIssues.length);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scenarioDropdownRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);
  const [scenarioMenuOpen, setScenarioMenuOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!scenarioMenuOpen && !projectMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        scenarioMenuOpen &&
        scenarioDropdownRef.current &&
        !scenarioDropdownRef.current.contains(target)
      ) {
        setScenarioMenuOpen(false);
      }
      if (
        projectMenuOpen &&
        projectMenuRef.current &&
        !projectMenuRef.current.contains(target)
      ) {
        setProjectMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setScenarioMenuOpen(false);
        setProjectMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [scenarioMenuOpen, projectMenuOpen]);

  const activeScenario =
    SCENARIO_OPTIONS.find((item) => item.id === scenarioId) ??
    SCENARIO_OPTIONS[0];

  const topologyLabel =
    topology === 'ON_GRID'
      ? 'On-Grid'
      : topology === 'HYBRID'
        ? 'Hybrid'
        : 'Off-Grid';

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleSaveProject = () => {
    const state = useSolarStore.getState();
    const filename = downloadProjectFile(state);
    setProjectMenuOpen(false);
    showNotice('ok', `Proyek disimpan: ${filename}`);
  };

  const handleLoadClick = () => {
    setProjectMenuOpen(false);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const result = await readProjectFile(file);
    if (!result.ok) {
      showNotice('err', result.error);
      return;
    }

    loadProjectData(result.project.data);
    showNotice('ok', `Proyek dimuat: ${result.project.projectName}`);
  };

  const handleExportExcel = () => {
    const state = useSolarStore.getState();
    const filename = downloadSolarExcel(state);
    showNotice('ok', `RAB Excel diunduh: ${filename}`);
  };

  const monitoringConfig =
    auditStatus === 'LOLOS'
      ? {
          cls: 'border-emerald-200 bg-emerald-50/80 text-[#059669] hover:bg-emerald-100/80 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-400',
          Icon: CheckCircle2,
          title: 'Monitoring Kelistrikan: Aman (Klik untuk detail)',
          aria: 'Monitoring kelistrikan aman',
        }
      : auditStatus === 'PERINGATAN'
        ? {
            cls: 'border-amber-300 bg-amber-50 text-[#D97706] hover:bg-amber-100/70 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-400',
            Icon: AlertTriangle,
            title: `Monitoring Kelistrikan: ${issueCount} Peringatan`,
            aria: `Monitoring kelistrikan ${issueCount} peringatan`,
          }
        : {
            cls: 'border-red-300 bg-red-50 text-[#DC2626] hover:bg-red-100/70 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-400',
            Icon: ShieldAlert,
            title: `Monitoring Kelistrikan: ${issueCount} Masalah Kritis`,
            aria: `Monitoring kelistrikan ${issueCount} masalah kritis`,
          };

  const MonitoringIcon = monitoringConfig.Icon;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-[35] flex flex-col gap-1.5 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-3 sm:py-2.5">
      <div className="pointer-events-auto cad-panel flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 sm:px-3">
        {/* Kiri: Toggle Drawer + Brand + Kapasitas */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            data-tour="config-btn"
            onClick={onToggleLeft}
            aria-label={
              leftOpen ? 'Tutup panel konfigurasi' : 'Buka panel konfigurasi'
            }
            aria-pressed={leftOpen}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              leftOpen
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
            title="Konfigurasi & Beban"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 sm:flex dark:border-zinc-700 dark:bg-zinc-900">
              <img
                src={allvashLogo}
                alt="Allvash"
                width={22}
                height={22}
                className="h-5 w-5 object-contain dark:invert dark:brightness-110"
              />
            </div>
            <h1 className="hidden truncate text-sm font-bold tracking-tight text-[#111113] sm:block dark:text-[#FAFAFA]">
              SolarSim 3D
            </h1>
            <span className="hidden rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-800 tabular-nums lg:inline-block dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              {installedPvKwp.toFixed(2)} kWp
            </span>
          </div>
        </div>

        {/* Tengah: Selector Dropdown Skenario Ringkas + Info Topologi */}
        <div
          ref={scenarioDropdownRef}
          data-tour="scenario-nav"
          className="relative min-w-0"
        >
          <button
            type="button"
            onClick={() => {
              setProjectMenuOpen(false);
              setScenarioMenuOpen((prev) => !prev);
            }}
            aria-expanded={scenarioMenuOpen}
            aria-haspopup="listbox"
            aria-label="Pilih skenario PLTS"
            className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-[#111113] transition-colors hover:border-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:px-3 dark:border-zinc-700 dark:bg-zinc-900 dark:text-[#FAFAFA] dark:hover:border-zinc-500 dark:focus-visible:ring-zinc-100"
          >
            <Building2
              className="hidden h-3.5 w-3.5 shrink-0 text-zinc-500 sm:inline dark:text-zinc-400"
              aria-hidden="true"
            />
            <span className="truncate">{activeScenario.shortLabel}</span>
            <span className="hidden items-center gap-1 rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-zinc-600 sm:inline-flex dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  topology === 'ON_GRID'
                    ? 'bg-[#0284C7]'
                    : topology === 'HYBRID'
                      ? 'bg-[#D97706]'
                      : 'bg-[#059669]'
                }`}
              />
              {topologyLabel}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform ${
                scenarioMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {scenarioMenuOpen && (
            <div
              role="listbox"
              aria-label="Daftar skenario bangunan PLTS"
              className="cad-panel absolute left-1/2 top-10 z-40 w-64 -translate-x-1/2 rounded-xl p-1.5 sm:w-72"
            >
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Pilih Skenario PLTS
              </p>
              <div className="space-y-0.5">
                {SCENARIO_OPTIONS.map((item) => {
                  const active = scenarioId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setScenario(item.id);
                        setScenarioMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">
                          {item.fullLabel}
                        </p>
                        <p
                          className={`font-mono text-[10px] tabular-nums ${
                            active
                              ? 'text-zinc-300 dark:text-zinc-700'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {item.capacityRange}
                        </p>
                      </div>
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
            </div>
          )}
        </div>

        {/* Kanan: Ikon Monitoring, Edukasi, Tema, Menu Proyek, Export RAB, Inspektor */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Status Monitoring (Centang bersih saat aman, klik -> tab Monitoring) */}
          <button
            type="button"
            data-tour="audit-status"
            onClick={onOpenAuditPanel}
            aria-label={monitoringConfig.aria}
            title={monitoringConfig.title}
            className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${monitoringConfig.cls}`}
          >
            <MonitoringIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {issueCount > 0 && (
              <span className="rounded bg-black/5 px-1 py-0.5 font-mono text-[10px] tabular-nums dark:bg-white/10">
                {issueCount}
              </span>
            )}
          </button>

          {/* Tombol Edukasi Lengkap (Modal 4 Kategori, 23 Topik) */}
          <button
            type="button"
            onClick={onOpenEducation}
            aria-label="Buka ensiklopedia edukasi komponen"
            title="Edukasi Komponen & Rumus BPVP (23 Topik)"
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:inline-flex md:w-auto md:gap-1.5 md:px-2.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden text-xs font-semibold md:inline">
              Edukasi
            </span>
          </button>

          {/* Tombol Panduan Interaktif */}
          <button
            type="button"
            onClick={() => onOpenTour?.()}
            aria-label="Buka panduan penggunaan"
            title="Panduan Penggunaan"
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:inline-flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>

          {/* Toggle Tema Terang / Gelap */}
          <button
            type="button"
            onClick={toggleThemeMode}
            aria-label={
              themeMode === 'light'
                ? 'Ubah ke mode gelap'
                : 'Ubah ke mode terang'
            }
            title={themeMode === 'light' ? 'Mode Gelap' : 'Mode Terang'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
          >
            {themeMode === 'light' ? (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {/* Menu Proyek & Aksi Sekunder (Simpan, Muat, Wizard, Panduan di Mobile) */}
          <div className="relative" ref={projectMenuRef}>
            <button
              type="button"
              onClick={() => {
                setScenarioMenuOpen(false);
                setProjectMenuOpen((prev) => !prev);
              }}
              aria-expanded={projectMenuOpen}
              aria-haspopup="menu"
              aria-label="Menu proyek dan pengaturan"
              title="Simpan / Muat Proyek & Wizard"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {projectMenuOpen && (
              <div
                role="menu"
                className="cad-panel absolute right-0 top-10 z-40 w-52 rounded-xl p-1.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSaveProject}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Simpan Proyek (.json)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLoadClick}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Muat Proyek</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    setHasCompletedWizard(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka Ulang Wizard</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    onOpenTour?.();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 sm:hidden dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Panduan Interaktif</span>
                </button>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.solarproj.json,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Pilih file proyek .solarproj.json"
          />

          <button
            type="button"
            data-tour="export-rab"
            onClick={handleExportExcel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1 sm:px-3 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-zinc-100"
            title="Export RAB ke Excel (.xlsx)"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Export RAB</span>
            <span className="md:hidden">RAB</span>
          </button>

          <button
            type="button"
            data-tour="inspector-btn"
            onClick={onToggleRight}
            aria-label={
              rightOpen
                ? 'Tutup inspektor komponen'
                : 'Buka inspektor komponen'
            }
            aria-pressed={rightOpen}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              rightOpen
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
            title="Inspeksi & Monitoring"
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Notifikasi ringan untuk aksi simpan/muat/export */}
      {notice && (
        <div className="pointer-events-auto mx-auto">
          <div
            role="status"
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm ${
              notice.type === 'ok'
                ? 'border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                : 'border-red-300 bg-red-50 text-[#DC2626] dark:border-red-900 dark:bg-red-950 dark:text-red-300'
            }`}
          >
            {notice.text}
          </div>
        </div>
      )}
    </header>
  );
}

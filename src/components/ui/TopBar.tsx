import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  Moon,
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
  onOpenTour?: () => void;
}

export function TopBar({
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  onOpenAuditPanel,
  onOpenTour,
}: TopBarProps) {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const setScenario = useSolarStore((s) => s.setScenario);
  const setTopology = useSolarStore((s) => s.setTopology);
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
  const [notice, setNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleCycleTopology = () => {
    const order = ['ON_GRID', 'HYBRID', 'OFF_GRID'] as const;
    const nextIdx = (order.indexOf(topology) + 1) % order.length;
    setTopology(order[nextIdx]);
  };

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
    showNotice('ok', `Proyek disimpan: ${filename}`);
  };

  const handleLoadClick = () => {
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

  const auditConfig =
    auditStatus === 'LOLOS'
      ? {
          cls: 'border-zinc-200 bg-white text-[#059669] hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-emerald-400',
          Icon: CheckCircle2,
        }
      : auditStatus === 'PERINGATAN'
        ? {
            cls: 'border-amber-300 bg-amber-50 text-[#D97706] hover:bg-amber-100/70 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-400',
            Icon: AlertTriangle,
          }
        : {
            cls: 'border-red-300 bg-red-50 text-[#DC2626] hover:bg-red-100/70 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-400',
            Icon: ShieldAlert,
          };

  const AuditIcon = auditConfig.Icon;

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-1.5 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:p-3">
        <div className="pointer-events-auto cad-panel flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
          {/* Kiri: Toggle Drawer + Logo Allvash */}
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

            <div className="flex min-w-0 items-center gap-1.5 pr-0.5 sm:gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900">
                <img
                  src={allvashLogo}
                  alt="Allvash"
                  width={22}
                  height={22}
                  className="h-5 w-5 object-contain dark:invert dark:brightness-110"
                />
              </div>
              <div className="flex min-w-0 items-center gap-1.5">
                <h1 className="truncate text-xs font-bold tracking-tight text-[#111113] sm:text-sm dark:text-[#FAFAFA]">
                  SolarSim 3D
                </h1>
                <span className="hidden rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-800 tabular-nums sm:inline-block dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {installedPvKwp.toFixed(2)} kWp
                </span>
              </div>
            </div>
          </div>

          {/* Tengah: Pemilih 5 Skenario */}
          <nav
            data-tour="scenario-nav"
            aria-label="Pemilih skenario PLTS"
            className="order-3 flex w-full items-center lg:order-2 lg:w-auto"
          >
            <div className="flex w-full flex-wrap items-center justify-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5 lg:w-auto dark:border-zinc-800 dark:bg-zinc-900">
              {SCENARIO_OPTIONS.map((item) => {
                const active = scenarioId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScenario(item.id)}
                    aria-pressed={active}
                    title={item.fullLabel}
                    className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 sm:px-2.5 sm:text-xs dark:focus-visible:ring-zinc-100 ${
                      active
                        ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleCycleTopology}
                title="Klik untuk ganti sistem (On-Grid / Hybrid / Off-Grid)"
                aria-label={`Sistem aktif ${topologyLabel}. Klik untuk mengganti`}
                className="ml-0.5 hidden shrink-0 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-zinc-800 transition-colors hover:border-zinc-500 sm:inline-flex dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    topology === 'ON_GRID'
                      ? 'bg-[#0284C7]'
                      : topology === 'HYBRID'
                        ? 'bg-[#D97706]'
                        : 'bg-[#059669]'
                  }`}
                />
                <span>{topologyLabel}</span>
              </button>
            </div>
          </nav>

          {/* Kanan: Audit, Panduan Tour (?), Wizard, Tema, Simpan/Muat, Export RAB, Inspektor */}
          <div className="order-2 flex shrink-0 items-center gap-1 sm:gap-1.5 lg:order-3">
            <button
              type="button"
              data-tour="audit-status"
              onClick={onOpenAuditPanel}
              aria-label={`Status audit ${auditStatus}`}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${auditConfig.cls}`}
              title="Audit Kelistrikan"
            >
              <AuditIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{auditStatus}</span>
              {issueCount > 0 && (
                <span className="rounded bg-black/5 px-1 py-0.5 font-mono text-[10px] tabular-nums dark:bg-white/10">
                  {issueCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenTour?.()}
              aria-label="Buka panduan penggunaan"
              title="Panduan Penggunaan"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 xl:w-auto xl:gap-1.5 xl:px-2.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs font-medium xl:inline">
                Panduan
              </span>
            </button>

            <button
              type="button"
              onClick={() => setHasCompletedWizard(false)}
              title="Buka Ulang Wizard"
              aria-label="Buka wizard awal"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 md:inline-flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleThemeMode}
              aria-label={
                themeMode === 'light'
                  ? 'Ubah ke mode gelap'
                  : 'Ubah ke mode terang'
              }
              title={
                themeMode === 'light' ? 'Mode Gelap' : 'Mode Terang'
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
            >
              {themeMode === 'light' ? (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={handleSaveProject}
                aria-label="Simpan proyek"
                title="Simpan Proyek"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleLoadClick}
                aria-label="Muat proyek"
                title="Muat Proyek"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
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
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1 sm:gap-1.5 sm:px-3 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-zinc-100"
              title="Export RAB ke Excel (.xlsx)"
            >
              <FileSpreadsheet
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className="hidden md:inline">Export RAB</span>
              <span className="md:hidden">RAB</span>
              <Download
                className="hidden h-3 w-3 sm:inline"
                aria-hidden="true"
              />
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
              title="Inspektor Komponen & Telemetri"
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
    </>
  );
}

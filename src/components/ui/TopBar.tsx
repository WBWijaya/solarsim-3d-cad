import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Moon,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Save,
  ShieldAlert,
  Sun,
} from 'lucide-react';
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
}

export function TopBar({
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  onOpenAuditPanel,
}: TopBarProps) {
  const scenarioId = useSolarStore((s) => s.scenarioId);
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
  const [notice, setNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-1.5 p-2 sm:p-3">
      <div className="pointer-events-auto cad-panel flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-2 sm:px-3">
        {/* Kiri: Toggle Drawer + Identitas */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLeft}
            aria-label={
              leftOpen ? 'Tutup panel konfigurasi' : 'Buka panel konfigurasi'
            }
            aria-pressed={leftOpen}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              leftOpen
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
            title="Panel Alur Perancangan (1-4)"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2 pr-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                  SolarSim 3D CAD
                </h1>
                <span className="hidden rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-800 tabular-nums sm:inline-block dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {installedPvKwp.toFixed(2)} kWp
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tengah: Pemilih 5 Skenario */}
        <nav
          aria-label="Pemilih skenario PLTS"
          className="order-3 flex w-full items-center gap-1 overflow-visible pb-0.5 lg:order-2 lg:w-auto lg:pb-0"
        >
          <div className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {SCENARIO_OPTIONS.map((item) => {
              const active = scenarioId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenario(item.id)}
                  aria-pressed={active}
                  title={item.fullLabel}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                    active
                      ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Kanan: Audit, Panduan Ulang, Theme Toggle, Simpan/Muat, Export RAB, Inspektor */}
        <div className="order-2 flex items-center gap-1.5 lg:order-3">
          <button
            type="button"
            onClick={onOpenAuditPanel}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${auditConfig.cls}`}
            title="Lihat detail Audit IEC/SNI"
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
            onClick={() => setHasCompletedWizard(false)}
            title="Buka kembali panduan perancangan 3 langkah"
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 md:inline-flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Panduan Ulang</span>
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
              themeMode === 'light'
                ? 'Mode Gelap Studio CAD'
                : 'Mode Terang Studio CAD'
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
              aria-label="Simpan proyek .solarproj.json"
              title="Simpan Proyek (.solarproj.json)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleLoadClick}
              aria-label="Muat proyek .solarproj.json"
              title="Muat Proyek (.solarproj.json)"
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
            onClick={handleExportExcel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1 sm:px-3 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-zinc-100"
            title="Unduh file Excel 5-sheet dengan rumus aktif"
          >
            <FileSpreadsheet
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="hidden md:inline">Export RAB (.xlsx)</span>
            <span className="md:hidden">RAB</span>
            <Download className="hidden h-3 w-3 sm:inline" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleRight}
            aria-label={
              rightOpen
                ? 'Tutup inspektor komponen'
                : 'Buka inspektor komponen'
            }
            aria-pressed={rightOpen}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              rightOpen
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
            title="Inspektor Edukasi, Proteksi & Telemetri"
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

import type { ReactNode } from 'react';

export interface ComponentDiagramProps {
  componentId: string;
  title?: string;
}

interface DiagramMeta {
  caption: string;
  render: () => ReactNode;
}

const STROKE_MAIN = 'stroke-zinc-800 dark:stroke-zinc-200';
const STROKE_SUB = 'stroke-zinc-500 dark:stroke-zinc-400';
const STROKE_FAINT = 'stroke-zinc-300 dark:stroke-zinc-700';
const FILL_SOFT = 'fill-zinc-100 dark:fill-zinc-800/80';
const FILL_MID = 'fill-zinc-200 dark:fill-zinc-700/80';
const FILL_DARK = 'fill-zinc-800 dark:fill-zinc-200';
const TEXT_LABEL = 'fill-zinc-600 dark:fill-zinc-300 font-mono text-[8px]';
const TEXT_BOLD = 'fill-zinc-900 dark:fill-zinc-100 font-mono text-[8.5px] font-bold';

const DIAGRAMS: Record<string, DiagramMeta> = {
  pv_module: {
    caption: 'Tampak Depan & Potongan Lapisan Modul PV',
    render: () => (
      <>
        {/* Bingkai modul PV */}
        <rect x="22" y="16" width="104" height="88" rx="3" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="2" />
        <rect x="27" y="21" width="94" height="78" rx="1.5" className="fill-zinc-900/90 dark:fill-zinc-950 stroke-zinc-600" strokeWidth="1" />
        {/* Grid sel surya */}
        {[42, 58, 74, 90, 106].map((x) => (
          <line key={x} x1={x} y1="21" x2={x} y2="99" className="stroke-zinc-600/80" strokeWidth="0.7" />
        ))}
        {[36, 52, 68, 84].map((y) => (
          <line key={y} x1="27" y1={y} x2="121" y2={y} className="stroke-zinc-600/80" strokeWidth="0.7" />
        ))}
        {/* Busbar tipis */}
        {[35, 50, 66, 82, 98, 113].map((x) => (
          <line key={`b-${x}`} x1={x} y1="22" x2={x} y2="98" className="stroke-amber-500/45" strokeWidth="0.5" />
        ))}
        {/* Potongan lapisan kanan */}
        <g transform="translate(134, 22)">
          <rect x="0" y="0" width="42" height="10" className="fill-sky-500/20 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1" />
          <rect x="0" y="12" width="42" height="8" className={`${FILL_MID} ${STROKE_SUB}`} strokeWidth="1" />
          <rect x="0" y="22" width="42" height="10" className="fill-amber-500/25 stroke-amber-600 dark:stroke-amber-400" strokeWidth="1" />
          <rect x="0" y="34" width="42" height="8" className={`${FILL_MID} ${STROKE_SUB}`} strokeWidth="1" />
          <rect x="0" y="44" width="42" height="10" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1" />
          <text x="48" y="8" className={TEXT_LABEL}>Kaca Tempered</text>
          <text x="48" y="19" className={TEXT_LABEL}>EVA Atas</text>
          <text x="48" y="30" className={TEXT_BOLD}>Sel Silikon</text>
          <text x="48" y="41" className={TEXT_LABEL}>EVA Bawah</text>
          <text x="48" y="52" className={TEXT_LABEL}>Backsheet</text>
        </g>
        <text x="22" y="114" className={TEXT_LABEL}>Frame Aluminium Anodized 35mm</text>
      </>
    ),
  },

  l_feet: {
    caption: 'Potongan Samping Dudukan L-Feet pada Atap Spandek',
    render: () => (
      <>
        {/* Profil gelombang atap spandek */}
        <path
          d="M 16 94 L 56 94 L 68 78 L 120 78 L 132 94 L 220 94"
          fill="none"
          className={STROKE_MAIN}
          strokeWidth="2"
        />
        {/* Gording baja ringan di bawah atap */}
        <rect x="74" y="95" width="40" height="16" className={`${FILL_MID} ${STROKE_SUB}`} strokeWidth="1.2" />
        <text x="122" y="106" className={TEXT_LABEL}>Gording / Reng</text>
        {/* Pad karet EPDM kedap air */}
        <rect x="76" y="73" width="36" height="5" rx="1" className="fill-zinc-900 dark:fill-zinc-300" />
        {/* Badan L-Feet Aluminium berbentuk L nyata */}
        <path
          d="M 80 73 L 80 24 L 90 24 L 90 63 L 112 63 L 112 73 Z"
          className={`${FILL_SOFT} ${STROKE_MAIN}`}
          strokeWidth="1.8"
        />
        {/* Slot vertikal T-Bolt */}
        <rect x="83" y="31" width="4" height="22" rx="2" className="fill-white dark:fill-zinc-950 stroke-zinc-500" strokeWidth="0.8" />
        {/* Baut T-Bolt ke Rel Aluminium */}
        <rect x="52" y="34" width="26" height="16" rx="1.5" className="fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.3" />
        <line x1="78" y1="42" x2="96" y2="42" className={STROKE_MAIN} strokeWidth="2.5" />
        {/* Lag Screw menembus spandek ke gording */}
        <rect x="97" y="57" width="8" height="5" className={FILL_DARK} />
        <line x1="101" y1="62" x2="101" y2="107" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2.2" strokeDasharray="3 1.5" />
        {/* Callout label */}
        <line x1="90" y1="29" x2="148" y2="24" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="151" y="27" className={TEXT_BOLD}>Bracket L-Feet</text>
        <line x1="105" y1="60" x2="148" y2="54" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="151" y="57" className={TEXT_LABEL}>Baut Lag Screw</text>
        <line x1="112" y1="75" x2="148" y2="75" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="151" y="78" className={TEXT_LABEL}>Karet EPDM Anti-Bocor</text>
        <text x="20" y="45" className={TEXT_LABEL}>Rel</text>
      </>
    ),
  },

  tile_hook: {
    caption: 'Kait Genteng SUS304 Lengkung S/Z di Bawah Genteng',
    render: () => (
      <>
        {/* Kaso / Reng kayu */}
        <rect x="26" y="88" width="52" height="18" className="fill-amber-700/20 stroke-amber-700 dark:stroke-amber-500" strokeWidth="1.3" />
        <text x="32" y="100" className={TEXT_LABEL}>Reng Kayu</text>
        {/* Genteng keramik bergelombang */}
        <path
          d="M 18 74 Q 44 62 72 74 T 130 74 T 186 74"
          fill="none"
          className="stroke-amber-600 dark:stroke-amber-400"
          strokeWidth="3.5"
        />
        <text x="148" y="88" className={TEXT_LABEL}>Genteng Keramik</text>
        {/* Kait Genteng SUS304 lengkung Z/S */}
        <path
          d="M 38 88 L 70 88 L 70 79 L 116 79 L 116 44 L 128 44 L 128 24"
          fill="none"
          className={STROKE_MAIN}
          strokeWidth="4.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Sekrup ke reng */}
        <line x1="48" y1="84" x2="48" y2="104" className={STROKE_MAIN} strokeWidth="2" />
        <line x1="60" y1="84" x2="60" y2="104" className={STROKE_MAIN} strokeWidth="2" />
        {/* Rel di ujung atas kait */}
        <rect x="132" y="22" width="24" height="16" rx="1.5" className="fill-sky-500/20 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.3" />
        {/* Callouts */}
        <line x1="128" y1="30" x2="164" y2="26" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="167" y="29" className={TEXT_BOLD}>Rel + Baut</text>
        <line x1="116" y1="54" x2="164" y2="50" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="167" y="53" className={TEXT_LABEL}>Lengan SUS304</text>
        <text x="20" y="24" className={TEXT_LABEL}>Tanpa melubangi genteng</text>
      </>
    ),
  },

  seam_clamp: {
    caption: 'Penjepit Standing Seam Tanpa Bor (Non-Penetrative)',
    render: () => (
      <>
        {/* Lembaran atap standing seam + lipatan vertikal */}
        <path
          d="M 20 96 L 92 96 L 92 58 L 100 58 L 100 96 L 176 96"
          fill="none"
          className={STROKE_MAIN}
          strokeWidth="2.2"
        />
        <text x="24" y="109" className={TEXT_LABEL}>Lipatan Seng Standing Seam</text>
        {/* Blok penjepit U terbalik */}
        <path
          d="M 76 80 L 76 46 L 116 46 L 116 80 L 103 80 L 103 56 L 89 56 L 89 80 Z"
          className={`${FILL_SOFT} ${STROKE_MAIN}`}
          strokeWidth="1.8"
        />
        {/* 2 Baut tanam (Set Screws) menyamping */}
        <rect x="116" y="61" width="14" height="5" rx="1" className="fill-amber-600 dark:fill-amber-400" />
        <rect x="116" y="70" width="14" height="5" rx="1" className="fill-amber-600 dark:fill-amber-400" />
        {/* Dudukan rel di atas */}
        <rect x="84" y="24" width="24" height="18" rx="1.5" className="fill-sky-500/20 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.3" />
        <line x1="96" y1="42" x2="96" y2="48" className={STROKE_MAIN} strokeWidth="3" />
        {/* Callouts */}
        <line x1="108" y1="32" x2="152" y2="28" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="155" y="31" className={TEXT_BOLD}>Rel Aluminium</text>
        <line x1="116" y1="50" x2="152" y2="48" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="155" y="51" className={TEXT_LABEL}>Blok Seam Clamp</text>
        <line x1="130" y1="68" x2="152" y2="68" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="155" y="71" className={TEXT_LABEL}>Baut Tanam (2x)</text>
      </>
    ),
  },

  ballast_mount: {
    caption: 'Dudukan Pemberat Beton Dak Datar (Non-Bor)',
    render: () => (
      <>
        {/* Permukaan dak beton */}
        <line x1="16" y1="96" x2="236" y2="96" className={STROKE_MAIN} strokeWidth="2" />
        <line x1="16" y1="101" x2="236" y2="101" className={STROKE_FAINT} strokeWidth="1" strokeDasharray="4 3" />
        {/* Bantalan karet pelindung waterproofing */}
        <rect x="44" y="91" width="122" height="5" className="fill-zinc-900 dark:fill-zinc-300" />
        {/* Blok beton pemberat */}
        <rect x="54" y="72" width="44" height="19" rx="2" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.5" />
        <rect x="114" y="72" width="44" height="19" rx="2" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.5" />
        {/* Rangka segitiga tilt 10-15 deg */}
        <path d="M 52 72 L 154 72 L 154 38 Z" fill="none" className={STROKE_MAIN} strokeWidth="2.2" />
        {/* Modul PV miring di atas */}
        <line x1="44" y1="70" x2="162" y2="33" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="4" strokeLinecap="round" />
        {/* Callouts */}
        <text x="172" y="40" className={TEXT_BOLD}>Tilt 10 - 15 deg</text>
        <text x="172" y="64" className={TEXT_LABEL}>Rangka Segitiga</text>
        <text x="172" y="83" className={TEXT_LABEL}>Blok Beton</text>
        <text x="172" y="109" className={TEXT_LABEL}>Dak Beton + Karet</text>
      </>
    ),
  },

  ground_pile: {
    caption: 'Pondasi Pedestal Beton & Tiang Pancang H-Beam',
    render: () => (
      <>
        {/* Garis permukaan tanah y=0 */}
        <line x1="16" y1="86" x2="244" y2="86" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="1.8" />
        <text x="14" y="114" className={TEXT_LABEL}>Tanah (y=0m)</text>
        {/* Pondasi pedestal beton */}
        <rect x="86" y="74" width="38" height="32" rx="2" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.5" />
        {/* Tiang H-Beam galvanis */}
        <rect x="100" y="34" width="10" height="44" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.6" />
        {/* Bracing miring */}
        <line x1="105" y1="60" x2="136" y2="41" className={STROKE_SUB} strokeWidth="1.8" />
        {/* Modul PV miring */}
        <line x1="62" y1="54" x2="152" y2="26" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="4.5" strokeLinecap="round" />
        {/* Callouts */}
        <line x1="152" y1="26" x2="174" y2="24" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="177" y="27" className={TEXT_BOLD}>Array PV</text>
        <line x1="110" y1="50" x2="174" y2="50" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="177" y="53" className={TEXT_LABEL}>Tiang H-Beam</text>
        <line x1="124" y1="82" x2="174" y2="82" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="177" y="85" className={TEXT_LABEL}>Pedestal Beton</text>
      </>
    ),
  },

  aluminum_rail: {
    caption: 'Penampang Ekstrusi Rel Aluminium 40x40mm (T-Slot)',
    render: () => (
      <>
        {/* Profil penampang T-slot kiri */}
        <g transform="translate(34, 24)">
          <rect x="0" y="0" width="54" height="62" rx="3" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="2" />
          {/* Rongga dalam */}
          <rect x="12" y="14" width="30" height="34" rx="2" className="fill-white dark:fill-zinc-950 stroke-zinc-500" strokeWidth="1.2" />
          {/* Kanal T-slot atas */}
          <path d="M 21 0 L 21 8 L 15 8 L 15 14 L 39 14 L 39 8 L 33 8 L 33 0" className="fill-white dark:fill-zinc-950 stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.2" />
          {/* Kanal T-slot samping kanan */}
          <path d="M 54 24 L 46 24 L 46 18 L 42 18 L 42 44 L 46 44 L 46 38 L 54 38" className="fill-white dark:fill-zinc-950 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.2" />
        </g>
        {/* Callouts */}
        <line x1="61" y1="24" x2="122" y2="24" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="126" y="27" className={TEXT_BOLD}>Kanal Atas (Klem PV)</text>
        <line x1="88" y1="55" x2="122" y2="55" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="126" y="58" className={TEXT_LABEL}>Kanal Samping (L-Feet)</text>
        <line x1="61" y1="86" x2="122" y2="86" className={STROKE_SUB} strokeWidth="0.8" />
        <text x="126" y="89" className={TEXT_LABEL}>Alloy AL6005-T5 Anodized</text>
      </>
    ),
  },

  mid_clamp: {
    caption: 'Klem Tengah (T-Shape) Mengunci Dua Bingkai Modul PV',
    render: () => (
      <>
        {/* Rel bawah */}
        <rect x="26" y="78" width="144" height="22" rx="2" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.6" />
        {/* Bingkai PV Kiri & Kanan */}
        <rect x="26" y="42" width="54" height="36" rx="1.5" className="fill-sky-500/15 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.5" />
        <rect x="116" y="42" width="54" height="36" rx="1.5" className="fill-sky-500/15 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.5" />
        <text x="37" y="63" className={TEXT_LABEL}>PV Kiri</text>
        <text x="125" y="63" className={TEXT_LABEL}>PV Kanan</text>
        {/* Profil T-Shape Mid Clamp */}
        <path
          d="M 72 34 L 124 34 L 124 44 L 106 44 L 106 76 L 90 76 L 90 44 L 72 44 Z"
          className={`${FILL_MID} ${STROKE_MAIN}`}
          strokeWidth="1.6"
        />
        {/* Baut Hex M8 + Mur T-Slot */}
        <rect x="93" y="24" width="10" height="8" rx="1" className="fill-amber-600 dark:fill-amber-400" />
        <line x1="98" y1="32" x2="98" y2="88" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2.5" />
        <rect x="89" y="84" width="18" height="6" rx="1" className={FILL_DARK} />
        {/* Callouts */}
        <text x="180" y="34" className={TEXT_BOLD}>Baut Hex M8</text>
        <text x="180" y="56" className={TEXT_LABEL}>Profil T-Clamp</text>
        <text x="180" y="88" className={TEXT_LABEL}>Mur T-Slot</text>
      </>
    ),
  },

  end_clamp: {
    caption: 'Klem Ujung (Z-Shape) Mengunci Tepi Terluar Array PV',
    render: () => (
      <>
        {/* Rel bawah */}
        <rect x="26" y="78" width="144" height="22" rx="2" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.6" />
        {/* Bingkai PV sisi kanan */}
        <rect x="90" y="42" width="80" height="36" rx="1.5" className="fill-sky-500/15 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.5" />
        <text x="108" y="63" className={TEXT_LABEL}>Bingkai PV</text>
        {/* Profil Z-Shape End Clamp */}
        <path
          d="M 60 78 L 60 34 L 104 34 L 104 42 L 70 42 L 70 78 Z"
          className={`${FILL_MID} ${STROKE_MAIN}`}
          strokeWidth="1.6"
        />
        {/* Baut Hex M8 */}
        <rect x="75" y="46" width="9" height="6" rx="1" className="fill-amber-600 dark:fill-amber-400" />
        <line x1="79.5" y1="52" x2="79.5" y2="88" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2.5" />
        <rect x="71" y="84" width="17" height="6" rx="1" className={FILL_DARK} />
        {/* Callouts */}
        <text x="180" y="38" className={TEXT_BOLD}>Klem Ujung Z</text>
        <text x="180" y="60" className={TEXT_LABEL}>Tinggi 35mm</text>
        <text x="180" y="88" className={TEXT_LABEL}>Rel T-Slot</text>
      </>
    ),
  },

  mc4_connector: {
    caption: 'Pasangan Konektor Surya MC4 IP67 (Snap-Lock)',
    render: () => (
      <>
        {/* Kabel kiri */}
        <line x1="14" y1="58" x2="42" y2="58" className="stroke-red-600 dark:stroke-red-400" strokeWidth="4" />
        {/* Male MC4 */}
        <rect x="42" y="48" width="16" height="20" rx="2" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.5" />
        <rect x="58" y="44" width="42" height="28" rx="3" className={`${FILL_DARK}`} />
        {/* Pin & klip tengah */}
        <rect x="100" y="54" width="22" height="8" rx="1" className="fill-amber-500" />
        {/* Female MC4 */}
        <rect x="128" y="44" width="42" height="28" rx="3" className={`${FILL_DARK}`} />
        <rect x="170" y="48" width="16" height="20" rx="2" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.5" />
        {/* Kabel kanan */}
        <line x1="186" y1="58" x2="226" y2="58" className="stroke-zinc-800 dark:stroke-zinc-300" strokeWidth="4" />
        {/* Labels */}
        <text x="20" y="42" className="fill-red-600 dark:fill-red-400 font-mono text-[9px] font-bold">+ DC</text>
        <text x="196" y="42" className={TEXT_BOLD}>- DC</text>
        <text x="48" y="88" className={TEXT_LABEL}>Mur Kelenjar</text>
        <text x="104" y="34" className={TEXT_BOLD}>Snap-Lock IP67</text>
        <text x="132" y="88" className={TEXT_LABEL}>1000-1500V DC</text>
      </>
    ),
  },

  dc_combiner_box: {
    caption: 'Tata Letak Internal DC Combiner Box IP65',
    render: () => (
      <>
        {/* Box IP65 */}
        <rect x="26" y="16" width="134" height="88" rx="6" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="2" />
        {/* DIN Rail */}
        <line x1="34" y1="60" x2="152" y2="60" className={STROKE_SUB} strokeWidth="3" />
        {/* Fuse DC */}
        <rect x="40" y="34" width="24" height="44" rx="2" className="fill-white dark:fill-zinc-900 stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.5" />
        <text x="44" y="59" className={TEXT_LABEL}>Fuse</text>
        {/* SPD Tipe 2 */}
        <rect x="74" y="34" width="32" height="44" rx="2" className="fill-white dark:fill-zinc-900 stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="1.5" />
        <rect x="86" y="40" width="8" height="6" className="fill-emerald-500" />
        <text x="80" y="59" className={TEXT_LABEL}>SPD</text>
        {/* MCB DC */}
        <rect x="116" y="34" width="30" height="44" rx="2" className="fill-white dark:fill-zinc-900 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.5" />
        <rect x="123" y="52" width="16" height="8" rx="1" className={FILL_DARK} />
        <text x="121" y="47" className={TEXT_LABEL}>MCB</text>
        {/* Cable Glands bawah */}
        {[48, 76, 108, 134].map((x) => (
          <rect key={x} x={x} y="104" width="10" height="9" rx="1" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1" />
        ))}
        {/* Callouts */}
        <text x="172" y="34" className={TEXT_BOLD}>Box IP65</text>
        <text x="172" y="50" className={TEXT_LABEL}>1. Fuse 1000V</text>
        <text x="172" y="64" className={TEXT_LABEL}>2. SPD Tipe 2</text>
        <text x="172" y="78" className={TEXT_LABEL}>3. MCB DC 2P</text>
        <text x="172" y="96" className={TEXT_LABEL}>4. Gland MC4</text>
      </>
    ),
  },

  dc_fuse: {
    caption: 'Sekring Kartrid gPV 10x38mm & Holder DIN-Rail',
    render: () => (
      <>
        {/* Holder */}
        <rect x="34" y="18" width="44" height="84" rx="3" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.8" />
        <rect x="44" y="34" width="24" height="48" rx="2" className={`${FILL_MID} ${STROKE_SUB}`} strokeWidth="1.2" />
        <text x="48" y="61" className={TEXT_BOLD}>15A</text>
        {/* Kartrid terpisah di kanan */}
        <g transform="translate(106, 36)">
          <rect x="0" y="0" width="16" height="48" rx="2" className="fill-white dark:fill-zinc-900 stroke-zinc-700 dark:stroke-zinc-300" strokeWidth="1.5" />
          <rect x="0" y="0" width="16" height="10" className="fill-amber-500/80" />
          <rect x="0" y="38" width="16" height="10" className="fill-amber-500/80" />
          <line x1="8" y1="12" x2="8" y2="36" className="stroke-red-500" strokeWidth="1.2" strokeDasharray="2 2" />
        </g>
        <text x="136" y="42" className={TEXT_BOLD}>Kartrid gPV</text>
        <text x="136" y="56" className={TEXT_LABEL}>1000V DC</text>
        <text x="136" y="70" className={TEXT_LABEL}>Putus saat</text>
        <text x="136" y="82" className={TEXT_LABEL}>arus balik</text>
      </>
    ),
  },

  dc_spd: {
    caption: 'Penangkal Surja Petir DC SPD Tipe 2 (3-Kutub)',
    render: () => (
      <>
        <rect x="30" y="20" width="96" height="78" rx="3" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.8" />
        {/* 3 modul MOV */}
        {[38, 68, 98].map((x, idx) => (
          <g key={x}>
            <rect x={x} y="30" width="22" height="58" rx="2" className="fill-white dark:fill-zinc-900 stroke-zinc-500" strokeWidth="1.2" />
            <rect x={x + 6} y="36" width="10" height="6" rx="1" className="fill-emerald-500" />
            <text x={x + 6} y="76" className={TEXT_BOLD}>{idx === 0 ? '+' : idx === 1 ? 'PE' : '-'}</text>
          </g>
        ))}
        {/* Simbol Grounding PE di bawah */}
        <line x1="79" y1="98" x2="79" y2="108" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="2" />
        <line x1="69" y1="108" x2="89" y2="108" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="2" />
        <line x1="73" y1="112" x2="85" y2="112" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="1.5" />
        {/* Callouts */}
        <text x="140" y="38" className={TEXT_BOLD}>Indikator Hijau</text>
        <text x="140" y="50" className={TEXT_LABEL}>(Merah = Ganti)</text>
        <text x="140" y="72" className={TEXT_LABEL}>Alirkan surja ke</text>
        <text x="140" y="84" className={TEXT_LABEL}>Grounding (PE)</text>
      </>
    ),
  },

  dc_mcb: {
    caption: 'Pemutus Sirkuit DC 2-Pole Non-Polar / Polarized',
    render: () => (
      <>
        <rect x="40" y="18" width="76" height="86" rx="3" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.8" />
        <line x1="78" y1="18" x2="78" y2="104" className={STROKE_SUB} strokeWidth="1" />
        {/* Terminal atas/bawah */}
        <circle cx="59" cy="28" r="4" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.2" />
        <circle cx="97" cy="28" r="4" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.2" />
        <circle cx="59" cy="94" r="4" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.2" />
        <circle cx="97" cy="94" r="4" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.2" />
        {/* Tuas saklar ganda */}
        <rect x="49" y="54" width="58" height="14" rx="2" className="fill-zinc-900 dark:fill-zinc-100" />
        <text x="64" y="64" className="fill-white dark:fill-zinc-950 font-mono text-[8px] font-bold">I - ON</text>
        {/* Callouts */}
        <text x="132" y="34" className={TEXT_BOLD}>2-Pole 1000V DC</text>
        <text x="132" y="52" className={TEXT_LABEL}>Ruang pemadam</text>
        <text x="132" y="64" className={TEXT_LABEL}>busur api (Arc)</text>
        <text x="132" y="84" className={TEXT_LABEL}>Isolasi perawatan</text>
      </>
    ),
  },

  scc_mppt: {
    caption: 'Solar Charge Controller MPPT (PV -> Baterai)',
    render: () => (
      <>
        <rect x="34" y="18" width="90" height="84" rx="6" className="fill-sky-600/15 stroke-sky-700 dark:stroke-sky-400" strokeWidth="1.8" />
        {/* Layar LCD */}
        <rect x="46" y="30" width="66" height="28" rx="2" className="fill-zinc-900 dark:fill-zinc-950 stroke-zinc-600" strokeWidth="1" />
        <text x="52" y="42" className="fill-emerald-400 font-mono text-[8px]">MPPT 98%</text>
        <text x="52" y="53" className="fill-amber-400 font-mono text-[8px]">128V -&gt; 53.2V</text>
        {/* Terminal bawah */}
        <rect x="44" y="76" width="22" height="16" rx="1.5" className="fill-amber-500/25 stroke-amber-600" strokeWidth="1" />
        <rect x="70" y="76" width="22" height="16" rx="1.5" className="fill-emerald-500/25 stroke-emerald-600" strokeWidth="1" />
        <rect x="96" y="76" width="20" height="16" rx="1.5" className="fill-sky-500/25 stroke-sky-600" strokeWidth="1" />
        <text x="50" y="87" className={TEXT_BOLD}>PV</text>
        <text x="74" y="87" className={TEXT_BOLD}>BAT</text>
        <text x="100" y="87" className={TEXT_LABEL}>LD</text>
        {/* Callouts */}
        <text x="138" y="38" className={TEXT_BOLD}>Pelacak MPPT</text>
        <text x="138" y="54" className={TEXT_LABEL}>Konversi tegangan</text>
        <text x="138" y="66" className={TEXT_LABEL}>tinggi PV ke bank</text>
        <text x="138" y="78" className={TEXT_LABEL}>baterai 48V</text>
      </>
    ),
  },

  inverter: {
    caption: 'Inverter Surya (Konversi DC Array -> AC 220/380V)',
    render: () => (
      <>
        {/* Bodi Inverter */}
        <rect x="30" y="16" width="96" height="86" rx="6" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="2" />
        {/* Layar & LED */}
        <rect x="44" y="30" width="68" height="26" rx="2" className="fill-zinc-900 dark:fill-zinc-950" />
        <text x="50" y="42" className="fill-emerald-400 font-mono text-[8px]">AC 230V 50Hz</text>
        <text x="50" y="52" className="fill-amber-400 font-mono text-[7.5px]">MPPT LOCKED</text>
        {/* Indikator LED */}
        <circle cx="52" cy="68" r="3" className="fill-emerald-500" />
        <circle cx="64" cy="68" r="3" className="fill-amber-500" />
        <circle cx="76" cy="68" r="3" className="fill-sky-500" />
        {/* Port bawah */}
        <rect x="42" y="84" width="18" height="12" rx="1" className="fill-amber-500/25 stroke-amber-600" strokeWidth="1" />
        <rect x="68" y="84" width="20" height="12" rx="1" className="fill-emerald-500/25 stroke-emerald-600" strokeWidth="1" />
        <rect x="96" y="84" width="20" height="12" rx="1" className="fill-sky-500/25 stroke-sky-600" strokeWidth="1" />
        <text x="45" y="93" className={TEXT_LABEL}>PV</text>
        <text x="71" y="93" className={TEXT_LABEL}>BAT</text>
        <text x="100" y="93" className={TEXT_LABEL}>AC</text>
        {/* Callouts */}
        <text x="138" y="34" className={TEXT_BOLD}>Inverter Pure Sine</text>
        <text x="138" y="50" className={TEXT_LABEL}>DC -&gt; AC 50Hz</text>
        <text x="138" y="64" className={TEXT_LABEL}>Anti-Islanding</text>
        <text x="138" y="78" className={TEXT_LABEL}>Heatsink Aluminium</text>
      </>
    ),
  },

  battery_lifepo4: {
    caption: 'Modul Baterai LiFePO4 48V (16 Sel Prismatik + BMS)',
    render: () => (
      <>
        <rect x="22" y="20" width="128" height="80" rx="5" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="2" />
        {/* 8 sel prismatik representatif */}
        {[30, 42, 54, 66, 78, 90, 102, 114].map((x) => (
          <rect key={x} x={x} y="34" width="9" height="54" rx="1" className="fill-emerald-500/25 stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="1" />
        ))}
        {/* Modul Smart BMS */}
        <rect x="128" y="30" width="16" height="62" rx="2" className="fill-zinc-900 dark:fill-zinc-100" />
        <text x="132" y="64" className="fill-white dark:fill-zinc-950 font-mono text-[6.5px] font-bold">BMS</text>
        {/* Terminal + dan - */}
        <rect x="34" y="14" width="12" height="6" className="fill-red-600" />
        <rect x="54" y="14" width="12" height="6" className={FILL_DARK} />
        {/* Callouts */}
        <text x="160" y="38" className={TEXT_BOLD}>16S LiFePO4</text>
        <text x="160" y="52" className={TEXT_LABEL}>51.2V Nominal</text>
        <text x="160" y="66" className={TEXT_LABEL}>Smart BMS</text>
        <text x="160" y="80" className={TEXT_LABEL}>6.000+ Siklus</text>
      </>
    ),
  },

  ac_mccb: {
    caption: 'Panel Proteksi AC (MCCB Utama & AC SPD)',
    render: () => (
      <>
        <rect x="26" y="16" width="116" height="88" rx="4" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.8" />
        {/* MCCB Utama */}
        <rect x="38" y="30" width="44" height="56" rx="2" className="fill-white dark:fill-zinc-900 stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.6" />
        <rect x="50" y="50" width="20" height="12" rx="1.5" className={FILL_DARK} />
        <text x="47" y="44" className={TEXT_BOLD}>MCCB</text>
        {/* AC SPD */}
        <rect x="92" y="36" width="38" height="44" rx="2" className="fill-white dark:fill-zinc-900 stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.4" />
        <text x="98" y="60" className={TEXT_LABEL}>AC SPD</text>
        {/* Callouts */}
        <text x="154" y="38" className={TEXT_BOLD}>Proteksi Sisi AC</text>
        <text x="154" y="54" className={TEXT_LABEL}>Arus Lebih &amp;</text>
        <text x="154" y="66" className={TEXT_LABEL}>Hubung Singkat</text>
        <text x="154" y="84" className={TEXT_LABEL}>Menuju MDP / PLN</text>
      </>
    ),
  },

  kwh_exim: {
    caption: 'Meteran kWh Ekspor-Impor 2 Arah (Net Metering)',
    render: () => (
      <>
        <rect x="36" y="18" width="96" height="86" rx="6" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="2" />
        {/* Layar LCD */}
        <rect x="48" y="30" width="72" height="28" rx="2" className="fill-emerald-950/90 stroke-zinc-600" strokeWidth="1" />
        <text x="54" y="43" className="fill-emerald-300 font-mono text-[8.5px] font-bold">00428.5 kWh</text>
        <text x="54" y="53" className="fill-amber-300 font-mono text-[7px]">&lt;- EXP | IMP -&gt;</text>
        {/* Panah 2 arah */}
        <path d="M 52 72 L 76 72 M 52 72 L 58 68 M 52 72 L 58 76" fill="none" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.8" />
        <path d="M 116 72 L 92 72 M 116 72 L 110 68 M 116 72 L 110 76" fill="none" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.8" />
        {/* Blok terminal */}
        <rect x="48" y="84" width="72" height="12" rx="1.5" className={`${FILL_MID} ${STROKE_SUB}`} strokeWidth="1" />
        {/* Callouts */}
        <text x="144" y="38" className={TEXT_BOLD}>Smart Meter 2-Arah</text>
        <text x="144" y="54" className={TEXT_LABEL}>Ukur Ekspor PLTS</text>
        <text x="144" y="68" className={TEXT_LABEL}>&amp; Impor PLN</text>
        <text x="144" y="84" className={TEXT_LABEL}>(Atau Zero-Export)</text>
      </>
    ),
  },

  k3_apd_helm: {
    caption: 'APD Kelistrikan PLTS: Helm Kelas E/G, Sarung Tangan 1 kV & Sepatu EH',
    render: () => (
      <>
        {/* Helm Kelas E/G */}
        <path
          d="M 30 62 C 30 34, 86 34, 86 62 L 94 65 L 24 65 Z"
          className="fill-amber-500/25 stroke-amber-600 dark:stroke-amber-400"
          strokeWidth="1.8"
        />
        <line x1="46" y1="40" x2="70" y2="40" className={STROKE_MAIN} strokeWidth="2" />
        <text x="34" y="78" className={TEXT_BOLD}>Helm E/G</text>
        {/* Sarung tangan isolasi 1000V */}
        <path
          d="M 110 38 L 120 38 L 120 26 L 126 26 L 126 38 L 132 38 L 132 28 L 138 28 L 138 56 L 110 56 Z"
          className="fill-red-500/20 stroke-red-600 dark:stroke-red-400"
          strokeWidth="1.5"
        />
        <rect x="110" y="56" width="28" height="14" rx="2" className={`${FILL_MID} ${STROKE_MAIN}`} strokeWidth="1.2" />
        <text x="104" y="84" className={TEXT_LABEL}>Gloves 1000V</text>
        {/* Keterangan rating */}
        <text x="156" y="34" className={TEXT_BOLD}>Kelas E: 20 kV</text>
        <text x="156" y="48" className={TEXT_LABEL}>Kelas G: 2.2 kV</text>
        <text x="156" y="64" className={TEXT_LABEL}>Class 0: 1.000V DC</text>
        <text x="156" y="80" className={TEXT_LABEL}>Sepatu Sol EH</text>
      </>
    ),
  },

  k3_tangga_harness: {
    caption: 'Rasio Tangga 4:1 (~75 deg) + Overhang 1 m & Full Body Harness',
    render: () => (
      <>
        {/* Dinding & tepi atap */}
        <path d="M 106 38 L 106 102 L 24 102" fill="none" className={STROKE_MAIN} strokeWidth="2" />
        <line x1="106" y1="38" x2="152" y2="38" className={STROKE_MAIN} strokeWidth="2" />
        {/* Tangga miring 4:1 menjulur +1m di atas atap */}
        <line x1="78" y1="102" x2="112" y2="18" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2.6" />
        <line x1="88" y1="102" x2="122" y2="18" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2.6" />
        {[30, 44, 58, 72, 86].map((y, idx) => (
          <line
            key={y}
            x1={106 - idx * 6.5}
            y1={y}
            x2={116 - idx * 6.5}
            y2={y}
            className="stroke-amber-600 dark:stroke-amber-400"
            strokeWidth="1.6"
          />
        ))}
        {/* Dimensi 4:1 */}
        <line x1="78" y1="108" x2="106" y2="108" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth="1.2" />
        <text x="78" y="117" className={TEXT_BOLD}>1x (Jarak)</text>
        <text x="112" y="72" className={TEXT_LABEL}>4x (Tinggi)</text>
        {/* Callouts kanan */}
        <text x="158" y="34" className={TEXT_BOLD}>Overhang +1 m</text>
        <text x="158" y="52" className={TEXT_LABEL}>Sudut ~75 deg</text>
        <text x="158" y="70" className={TEXT_LABEL}>Body Harness</text>
        <text x="158" y="82" className={TEXT_LABEL}>Wajib &gt;= 1.8 m</text>
      </>
    ),
  },

  k3_alat_ukur: {
    caption: 'Uji Pembumian 3-Pole (<= 5 Ohm) & Tang Ampere DC True-RMS',
    render: () => (
      <>
        {/* Earth Tester unit */}
        <rect x="20" y="24" width="60" height="66" rx="4" className={`${FILL_SOFT} ${STROKE_MAIN}`} strokeWidth="1.8" />
        <rect x="28" y="32" width="44" height="20" rx="2" className="fill-emerald-950/90 stroke-zinc-600" strokeWidth="1" />
        <text x="32" y="45" className="fill-emerald-300 font-mono text-[8.5px] font-bold">2.4 Ohm</text>
        <text x="30" y="66" className={TEXT_LABEL}>E   P   C</text>
        <circle cx="34" cy="78" r="3" className="fill-emerald-500" />
        <circle cx="50" cy="78" r="3" className="fill-amber-500" />
        <circle cx="66" cy="78" r="3" className="fill-red-500" />
        {/* Garis ke 3 pasak tanah */}
        <line x1="20" y1="100" x2="238" y2="100" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="1.5" />
        <line x1="34" y1="81" x2="34" y2="92" className="stroke-emerald-600" strokeWidth="1.2" />
        <line x1="50" y1="81" x2="128" y2="92" className="stroke-amber-600" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="66" y1="81" x2="188" y2="92" className="stroke-red-500" strokeWidth="1.2" strokeDasharray="3 2" />
        {/* Pasak P & C */}
        <line x1="128" y1="90" x2="128" y2="109" className={STROKE_MAIN} strokeWidth="2" />
        <line x1="188" y1="90" x2="188" y2="109" className={STROKE_MAIN} strokeWidth="2" />
        <text x="122" y="86" className={TEXT_BOLD}>P (10m)</text>
        <text x="182" y="86" className={TEXT_BOLD}>C (20m)</text>
        {/* Clamp meter info */}
        <text x="108" y="34" className={TEXT_BOLD}>Earth Tester &lt;= 5 Ohm</text>
        <text x="108" y="50" className={TEXT_LABEL}>Clamp Meter DC 1000V</text>
        <text x="108" y="64" className={TEXT_LABEL}>Megger Isolasi 1000V</text>
      </>
    ),
  },

  k3_checklist_instalasi: {
    caption: 'Alur Kerja K3 & Komisioning Aman Standar BPVP / IEC 62446-1',
    render: () => (
      <>
        {[
          { x: 20, label: '1. APD & LOTO', sub: 'Kunci MCB', color: 'stroke-red-500' },
          { x: 82, label: '2. Uji Earth', sub: '<= 5 Ohm', color: 'stroke-emerald-600' },
          { x: 144, label: '3. Cek Voc +/-', sub: 'Polaritas', color: 'stroke-amber-600' },
          { x: 204, label: '4. Energize', sub: 'Bat-DC-AC', color: 'stroke-sky-600' },
        ].map((step, i) => (
          <g key={step.label}>
            <rect
              x={step.x}
              y="34"
              width="52"
              height="48"
              rx="4"
              className={`fill-white dark:fill-zinc-900 ${step.color}`}
              strokeWidth="1.6"
            />
            <text x={step.x + 5} y="53" className={TEXT_BOLD}>{step.label}</text>
            <text x={step.x + 6} y="69" className={TEXT_LABEL}>{step.sub}</text>
            {i < 3 && (
              <line
                x1={step.x + 52}
                y1="58"
                x2={step.x + 62}
                y2="58"
                className={STROKE_MAIN}
                strokeWidth="1.8"
              />
            )}
          </g>
        ))}
        <text x="22" y="102" className={TEXT_LABEL}>Verifikasi torsi klem (10-15 Nm), MC4 &amp; Anti-Islanding</text>
      </>
    ),
  },
};

export function ComponentDiagram({ componentId, title }: ComponentDiagramProps) {
  const meta = DIAGRAMS[componentId] ?? DIAGRAMS.pv_module;

  return (
    <figure className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/90 dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-white/80 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/70">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Diagram Teknis CAD
        </span>
        <span className="truncate pl-2 text-[10px] text-zinc-500 dark:text-zinc-400">
          {meta.caption}
        </span>
      </div>
      <div className="p-2">
        <svg
          viewBox="0 0 260 122"
          role="img"
          aria-label={title ? `Diagram teknis ${title}` : meta.caption}
          className="h-auto w-full max-h-[148px]"
        >
          {/* Latar grid CAD halus */}
          <defs>
            <pattern
              id={`cad-grid-${componentId}`}
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 12 0 L 0 0 0 12"
                fill="none"
                className="stroke-zinc-200/70 dark:stroke-zinc-800/60"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect
            x="0"
            y="0"
            width="260"
            height="122"
            rx="6"
            fill={`url(#cad-grid-${componentId})`}
          />
          {meta.render()}
        </svg>
      </div>
    </figure>
  );
}

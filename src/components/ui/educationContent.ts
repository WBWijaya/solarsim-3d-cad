import type { ComponentEducationEntry } from '@/types/solar';

export type EducationCategoryId =
  | 'array_structure'
  | 'power_storage'
  | 'protection_grounding'
  | 'k3_field';

export interface EducationCategoryMeta {
  id: EducationCategoryId;
  label: string;
  shortLabel: string;
  entryIds: string[];
}

export interface EducationKeyFigure {
  label: string;
  value: string;
}

export type FormulaPart =
  | { kind: 'text'; value: string }
  | { kind: 'var'; sym: string; sub?: string; sup?: string }
  | { kind: 'frac'; num: FormulaPart[]; den: FormulaPart[] }
  | { kind: 'op'; value: string }
  | { kind: 'bracket'; open: string; close: string; inner: FormulaPart[] };

export interface FormulaVariableDef {
  sym: string;
  sub?: string;
  sup?: string;
  meaning: string;
  unit: string;
}

export interface StructuredFormula {
  label?: string;
  lhs: FormulaPart[];
  op?: string;
  rhs: FormulaPart[];
  condition?: string;
  unit?: string;
  variables: FormulaVariableDef[];
}

export interface BPVPFormulaItem {
  title: string;
  formulas?: StructuredFormula[];
  explanation: string;
}

export interface EducationRichMeta {
  categoryId: EducationCategoryId;
  has3DPose: boolean;
  keyFigures: [EducationKeyFigure, EducationKeyFigure, EducationKeyFigure];
  bpvpTopics: BPVPFormulaItem[];
}

const t = (value: string): FormulaPart => ({ kind: 'text', value });
const v = (sym: string, sub?: string, sup?: string): FormulaPart => ({
  kind: 'var',
  sym,
  sub,
  sup,
});
const op = (value: string): FormulaPart => ({ kind: 'op', value });
const frac = (num: FormulaPart[], den: FormulaPart[]): FormulaPart => ({
  kind: 'frac',
  num,
  den,
});
const br = (
  open: string,
  close: string,
  inner: FormulaPart[],
): FormulaPart => ({
  kind: 'bracket',
  open,
  close,
  inner,
});

export const EDUCATION_CATEGORIES: EducationCategoryMeta[] = [
  {
    id: 'array_structure',
    label: 'Array & Struktur',
    shortLabel: 'Array & Struktur',
    entryIds: [
      'pv_module',
      'l_feet',
      'tile_hook',
      'seam_clamp',
      'ballast_mount',
      'ground_pile',
      'aluminum_rail',
      'mid_clamp',
      'end_clamp',
    ],
  },
  {
    id: 'power_storage',
    label: 'Daya & Penyimpanan',
    shortLabel: 'Daya & Baterai',
    entryIds: ['inverter', 'scc_mppt', 'battery_lifepo4'],
  },
  {
    id: 'protection_grounding',
    label: 'Proteksi & Grounding',
    shortLabel: 'Proteksi & PE',
    entryIds: [
      'mc4_connector',
      'dc_combiner_box',
      'dc_fuse',
      'dc_spd',
      'dc_mcb',
      'ac_mccb',
      'kwh_exim',
    ],
  },
  {
    id: 'k3_field',
    label: 'K3 & Lapangan',
    shortLabel: 'K3 & Lapangan',
    entryIds: [
      'k3_apd_helm',
      'k3_tangga_harness',
      'k3_alat_ukur',
      'k3_checklist_instalasi',
    ],
  },
];

export const K3_EDUCATION_ENTRIES: Record<string, ComponentEducationEntry> = {
  k3_apd_helm: {
    id: 'k3_apd_helm',
    name: 'APD Helm Kelas E/G & Isolasi Listrik',
    category: 'Electrical BOS & Protection',
    shortRole:
      'Alat Pelindung Diri wajib teknisi PLTS untuk mencegah sengatan listrik DC/AC tegangan tinggi, benturan kepala, dan cedera busur api.',
    howItWorks:
      'Helm proyek berstandar ANSI Z89.1 Kelas E (High-Voltage 20.000V) atau Kelas G (General 2.200V) melindungi kepala dari kontak konduktor bertegangan. Dipadukan dengan sarung tangan isolasi dielektrik Class 0 (1.000V AC / 1.500V DC), kacamata safety anti-UV/arc flash, serta sepatu safety bersol karet isolatif.',
    installationTips: [
      'Periksa kondisi fisik helm, tali dagu (chin strap), dan tanggal kedaluwarsa cangkang sebelum naik ke atap.',
      'Lakukan uji tiup (air-leak test) pada sarung tangan isolasi karet sebelum menyentuh terminal Combiner Box atau DC MCB.',
      'Lepaskan seluruh aksesoris logam (cincin, jam tangan, gelang) sebelum bekerja di dekat baterai atau panel listrik.',
    ],
    safetyWarnings: [
      'Dilarang memakai helm aluminium atau kelas C (conductive) saat mengerjakan instalasi kelistrikan PLTS.',
      'Sarung tangan kulit pelindung luar tidak menggantikan fungsi sarung tangan karet dielektrik terisolasi 1.000V.',
    ],
    keySpecsSummary:
      'Helm Kelas E (20 kV) / G (2.2 kV) | Sarung Tangan Class 0 (1.000V) | Sepatu Sol Dielektrik EH',
    relatedStandards: ['ANSI Z89.1', 'IEC 60903', 'Permenaker No. 8/2010'],
  },

  k3_tangga_harness: {
    id: 'k3_tangga_harness',
    name: 'Tangga Rasio 4:1 & Full Body Harness',
    category: 'Mounting Structure',
    shortRole:
      'Akses naik atap yang stabil (kemiringan 4:1) dan sistem penahan jatuh aktif untuk pekerjaan ketinggian di atas 1,8 meter.',
    howItWorks:
      'Aturan rasio tangga 4:1 menempatkan jarak kaki tangga sebesar 1/4 dari tinggi titik sandar (sudut sekitar 75,5 derajat) dengan ujung tangga melebihi tepi atap minimal 1 meter. Untuk pekerjaan di ketinggian >= 1,8 m, Full Body Harness dengan double lanyard dan shock absorber dikaitkan ke lifeline atau struktur atap kuat.',
    installationTips: [
      'Ikat bagian atas dan tahan kaki tangga pada permukaan rata dan tidak licin sebelum memanjat.',
      'Gunakan metode 3 titik kontak (2 tangan + 1 kaki, atau 1 tangan + 2 kaki) saat naik turun tangga tanpa menenteng panel.',
      'Kaitkan lanyard harness pada titik jangkar (anchor point) yang lebih tinggi dari posisi pinggang teknisi untuk meminimalkan jarak jatuh.',
    ],
    safetyWarnings: [
      'Bekerja di atap miring tanpa body harness pada ketinggian >= 1,8 m melanggar aturan K3 ketinggian dan berisiko fatal.',
      'Jauhkan tangga berbahan aluminium dari jaringan kabel listrik PLN terbuka; gunakan tangga fiberglass untuk area bertegangan.',
    ],
    keySpecsSummary:
      'Rasio Tangga 4:1 (~75,5 deg) | Overhang Atap >= 1 m | Harness Wajib >= 1.8 m | Kapasitas Anchor >= 22 kN',
    relatedStandards: ['Permenaker No. 9/2016', 'OSHA 1926.1053', 'EN 361'],
  },

  k3_alat_ukur: {
    id: 'k3_alat_ukur',
    name: 'Alat Ukur Earth Tester & Clamp Meter DC',
    category: 'Electrical BOS & Protection',
    shortRole:
      'Instrumen uji wajib saat instalasi dan komisioning PLTS untuk memastikan pembumian <= 5 Ohm, polaritas benar, dan arus string sehat.',
    howItWorks:
      'Digital Earth Tester metode 3-pole (E, P, C) mengukur resistansi tanah aktual menuju bak kontrol grounding. Tang Ampere (Clamp Meter) DC True-RMS membaca arus string tanpa memutus kabel, sedangkan Multimeter CAT III/IV 1000V DC mengecek Voc dan polaritas sebelum kabel masuk ke inverter.',
    installationTips: [
      'Tancapkan pasak bantu P dan C pada jarak lurus 5-10 meter dan 10-20 meter dari elektroda utama E saat memakai Earth Tester 3-pole.',
      'Lakukan kalibrasi nol (Zero Adjust) pada Clamp Meter DC sebelum menjepit kabel string positif agar pembacaan akurat.',
      'Catat suhu modul dan iradiasi saat mengukur Voc/Isc agar hasil uji lapangan bisa dibandingkan dengan nilai koreksi STC.',
    ],
    safetyWarnings: [
      'Pastikan alat ukur memiliki rating minimal CAT III 1000V DC atau CAT IV 600V; multimeter murah berisiko meledak saat mengukur string tegangan tinggi.',
      'Jangan mengukur tahanan isolasi (Megger) saat inverter atau SPD masih terhubung ke sirkuit.',
    ],
    keySpecsSummary:
      'Earth Tester <= 5 Ohm | Clamp Meter DC True-RMS 1000V | Multimeter CAT III/IV 1000V | Megger 500-1000V',
    relatedStandards: ['IEC 62446-1', 'PUIL 2020', 'IEC 61010-1'],
  },

  k3_checklist_instalasi: {
    id: 'k3_checklist_instalasi',
    name: 'Checklist K3, LOTO & Komisioning Lapangan',
    category: 'Electrical BOS & Protection',
    shortRole:
      'Daftar periksa wajib sebelum, selama, dan sesudah pemasangan PLTS untuk menjamin zero-accident dan sistem siap beroperasi aman.',
    howItWorks:
      'Mencakup prosedur Lockout-Tagout (LOTO) pada panel MDP dan DC Isolator, verifikasi mekanis kekencangan klem dan baut anchor, uji kontinuitas kabel PE (hijau-kuning) dan tahanan pembumian <= 5 Ohm, hingga uji polaritas Voc tiap string sebelum menyalakan inverter.',
    installationTips: [
      'Terapkan LOTO (gembok dan label peringatan) pada MCB/MCCB PLN serta DC Isolator sebelum menyambung kabel.',
      'Uji polaritas (+ / -) dan ukur Voc setiap string terlebih dahulu sebelum mencolokkan konektor MC4 ke DC Combiner Box atau Inverter.',
      'Verifikasi seluruh label bahaya ("AWAS TEGANGAN DC TINGGI" dan "DUAL POWER SUPPLY") terpasang jelas di Combiner dan MDP.',
    ],
    safetyWarnings: [
      'Menghidupkan inverter dengan polaritas string terbalik atau tahanan isolasi bocor dapat merusak unit seketika dan memicu kebakaran.',
      'Jangan menyerahkan instalasi kepada pemilik bangunan sebelum uji Anti-Islanding (untuk On-Grid) dan pengukuran grounding <= 5 Ohm dinyatakan lulus.',
    ],
    keySpecsSummary:
      'Prosedur LOTO | Uji Voc & Polaritas | Kontinuitas PE & Earth <= 5 Ohm | Uji Anti-Islanding',
    relatedStandards: ['IEC 62446-1', 'IEC 62116', 'SNI PUIL 2020'],
  },
};

export const EDUCATION_RICH_META: Record<string, EducationRichMeta> = {
  pv_module: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Kapasitas', value: '410 - 700 Wp' },
      { label: 'Efisiensi', value: '21.0 - 22.5%' },
      { label: 'Umur / Garansi', value: '25 - 30 Thn' },
    ],
    bpvpTopics: [
      {
        title: 'STC vs NMOT / NOCT & Efek Suhu Tropis',
        formulas: [
          {
            label: 'Estimasi Suhu Sel Aktual (NMOT / NOCT)',
            lhs: [v('T', 'sel')],
            rhs: [
              v('T', 'amb'),
              op('+'),
              frac([v('NOCT'), op('-'), t('20')], [t('800')]),
              op('×'),
              v('G'),
            ],
            unit: '°C',
            variables: [
              { sym: 'T', sub: 'sel', meaning: 'Suhu kerja aktual sel silikon PV', unit: '°C' },
              { sym: 'T', sub: 'amb', meaning: 'Suhu udara lingkungan sekitar atap', unit: '°C' },
              { sym: 'NOCT', meaning: 'Nominal Operating Cell Temperature (umumnya 45 °C pada datasheet)', unit: '°C' },
              { sym: 'G', meaning: 'Iradiasi matahari aktual pada bidang panel', unit: 'W/m²' },
            ],
          },
          {
            label: 'Koreksi Tegangan Rangkaian Terbuka Suhu Dingin',
            lhs: [v('V', 'oc,dingin')],
            rhs: [
              v('V', 'oc,STC'),
              op('×'),
              br('[', ']', [
                t('1'),
                op('+'),
                v('β', 'Voc'),
                op('×'),
                br('(', ')', [v('T', 'min'), op('-'), t('25')]),
              ]),
            ],
            unit: 'V',
            variables: [
              { sym: 'V', sub: 'oc,dingin', meaning: 'Tegangan string maksimal pada pagi dingin (harus < Max DC Voltage inverter)', unit: 'V' },
              { sym: 'V', sub: 'oc,STC', meaning: 'Tegangan Voc total string pada kondisi standar 25 °C', unit: 'V' },
              { sym: 'β', sub: 'Voc', meaning: 'Koefisien suhu tegangan Voc (bernilai negatif, sekitar -0,26% s.d. -0,30% per °C)', unit: '/°C' },
              { sym: 'T', sub: 'min', meaning: 'Suhu lingkungan terendah lokasi (Indonesia sekitar 15 °C)', unit: '°C' },
            ],
          },
        ],
        explanation:
          'Datasheet panel selalu diukur pada kondisi laboratorium STC (1.000 W/m2, suhu sel 25 °C, spektrum AM 1.5), sedangkan kondisi lapangan lebih mendekati NMOT/NOCT (800 W/m2, suhu udara 20 °C, angin 1 m/s). Di Indonesia, suhu sel siang hari di atas atap mencapai 55-65 °C sehingga tegangan operasi Vmp turun, sementara saat pagi dingin 15 °C tegangan Voc melonjak dan wajib tetap aman di bawah batas Max DC Voltage inverter.',
      },
      {
        title: 'Shading Parsial, Daya Aktual & Fungsi Bypass Diode',
        formulas: [
          {
            label: 'Daya Output Aktual Modul PV terhadap Suhu & Bayangan',
            lhs: [v('P', 'aktual')],
            rhs: [
              v('P', 'STC'),
              op('×'),
              br('[', ']', [
                t('1'),
                op('+'),
                v('γ', 'Pmax'),
                op('×'),
                br('(', ')', [v('T', 'sel'), op('-'), t('25')]),
              ]),
              op('×'),
              frac([v('G')], [t('1000')]),
              op('×'),
              br('(', ')', [t('1'), op('-'), v('f', 'shading')]),
            ],
            unit: 'W',
            variables: [
              { sym: 'P', sub: 'aktual', meaning: 'Daya DC keluaran sesaat dari array PV', unit: 'W' },
              { sym: 'P', sub: 'STC', meaning: 'Kapasitas puncak terpasang pada kondisi STC', unit: 'Wp' },
              { sym: 'γ', sub: 'Pmax', meaning: 'Koefisien suhu daya Pmax (sekitar -0,34% s.d. -0,40% per °C)', unit: '/°C' },
              { sym: 'f', sub: 'shading', meaning: 'Fraksi kehilangan daya akibat bayangan (0 sampai 1)', unit: 'rasio' },
            ],
          },
        ],
        explanation:
          'Bayangan pohon, antena, atau bangunan pada sebagian kecil sel saja dapat menghambat arus satu string penuh dan memicu titik panas (hot-spot) yang merusak enkapsulasi. Karena itu modul modern dilengkapi 3 buah bypass diode di dalam Junction Box dan arsitektur half-cut cell agar arus listrik dapat membelok melewati sub-string yang terbayangi tanpa mematikan seluruh panel.',
      },
    ],
  },

  l_feet: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Material', value: 'AL 6005-T5' },
      { label: 'Jarak Span', value: 'Maks 1.2 m' },
      { label: 'Proteksi Air', value: 'EPDM Seal' },
    ],
    bpvpTopics: [
      {
        title: 'Penempatan Puncak Gelombang & Kebutuhan Anchor per Rel',
        formulas: [
          {
            label: 'Jumlah Titik Dudukan L-Feet per Jalur Rel',
            lhs: [v('N', 'anchor')],
            rhs: [
              t('ceil'),
              br('(', ')', [
                frac([v('L', 'rel'), op('-'), t('0,20')], [v('S', 'maks')]),
              ]),
              op('+'),
              t('1'),
            ],
            unit: 'pcs / rel',
            variables: [
              { sym: 'N', sub: 'anchor', meaning: 'Jumlah minimal bracket L-Feet pada satu jalur rel', unit: 'pcs' },
              { sym: 'L', sub: 'rel', meaning: 'Panjang total jalur rel aluminium dalam satu baris panel', unit: 'm' },
              { sym: 'S', sub: 'maks', meaning: 'Jarak bentang maksimal antar anchor standar struktur (1,20 m)', unit: 'm' },
              { sym: '0,20', meaning: 'Total inset 0,10 m di kedua ujung rel sebelum titik jangkar pertama/terakhir', unit: 'm' },
            ],
          },
        ],
        explanation:
          'Sesuai panduan teknis BPVP, sekrup baja tahan karat (lag screw) wajib menancap kuat ke gording baja atau rangka utama melalui puncak gelombang (crest) atap spandek, bukan di lembah aliran air. Bantalan karet EPDM di bawah kaki L-Feet berfungsi sebagai perapat kedap air untuk mencegah kebocoran atap sekaligus meredam korosi galvanik.',
      },
    ],
  },

  tile_hook: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Material', value: 'SUS 304' },
      { label: 'Celah Aman', value: '3 - 5 mm' },
      { label: 'Lubang Genteng', value: '0 Lubang' },
    ],
    bpvpTopics: [
      {
        title: 'Distribusi Beban pada Kaso/Reng Genteng Keramik',
        formulas: [
          {
            label: 'Celah Aman Bebas Tekan Genteng',
            lhs: [v('δ', 'celah')],
            op: '>=',
            rhs: [t('3'), op('s.d.'), t('5')],
            unit: 'mm',
            variables: [
              { sym: 'δ', sub: 'celah', meaning: 'Jarak bebas antara bagian bawah lengan kait SUS 304 dengan punggung genteng di bawahnya', unit: 'mm' },
            ],
          },
        ],
        explanation:
          'Lengan kait berbahan baja tahan karat SUS 304 diselipkan di bawah lipatan genteng dan meneruskan beban mati serta beban angin panel langsung ke kaso kayu atau baja ringan melalui minimal 2 sekrup struktur. Wajib menyisakan celah 3-5 mm di atas punggung genteng bawah agar defleksi angin tidak menekan dan memecahkan genteng keramik.',
      },
    ],
  },

  seam_clamp: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Torsi Kunci', value: '12 - 15 Nm' },
      { label: 'Penetrasi Atap', value: '0 Lubang' },
      { label: 'Material', value: 'AL 6005-T5' },
    ],
    bpvpTopics: [
      {
        title: 'Kalibrasi Kunci Torsi Atap Klip-Lok / Standing Seam',
        formulas: [
          {
            label: 'Rentang Torsi Pengencangan Set-Screw',
            lhs: [v('τ', 'clamp')],
            op: '=',
            rhs: [t('12'), op('s.d.'), t('15')],
            unit: 'N·m',
            variables: [
              { sym: 'τ', sub: 'clamp', meaning: 'Torsi penguncian baut tanam M8 pada penjepit standing seam', unit: 'N·m' },
            ],
          },
        ],
        explanation:
          'Penjepit non-penetrating mengunci lipatan vertikal atap pabrik tanpa melubangi lembaran seng sama sekali. Karena mengandalkan gaya gesek murni terhadap bibir seam, pengencangan wajib memakai kunci torsi terkalibrasi (12-15 Nm): torsi yang terlalu lemah berisiko selip saat angin kencang, sedangkan torsi berlebih dapat merusak lapisan pelindung galvalum.',
      },
    ],
  },

  ballast_mount: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Sudut Tilt', value: '10 - 15 deg' },
      { label: 'Beban Blok', value: '20 - 35 kg' },
      { label: 'Pelindung Dak', value: 'EPDM Pad' },
    ],
    bpvpTopics: [
      {
        title: 'Sudut Self-Cleaning Tropis & Jarak Bebas Bayangan Antar Baris',
        formulas: [
          {
            label: 'Jarak Pitch Minimum Antar Baris Array (Anti-Shading)',
            lhs: [v('D', 'baris')],
            rhs: [
              v('L', 'panel'),
              op('×'),
              t('cos'),
              br('(', ')', [v('θ', 'tilt')]),
              op('+'),
              frac(
                [v('L', 'panel'), op('×'), t('sin'), br('(', ')', [v('θ', 'tilt')])],
                [t('tan'), br('(', ')', [v('α', 'min')])],
              ),
            ],
            unit: 'm',
            variables: [
              { sym: 'D', sub: 'baris', meaning: 'Jarak dari tepi depan baris pertama ke tepi depan baris berikutnya', unit: 'm' },
              { sym: 'L', sub: 'panel', meaning: 'Panjang miring modul PV pada orientasi terpasang', unit: 'm' },
              { sym: 'θ', sub: 'tilt', meaning: 'Sudut kemiringan bracket panel terhadap bidang dak datar', unit: 'derajat' },
              { sym: 'α', sub: 'min', meaning: 'Sudut ketinggian matahari terendah jam desain (mis. jam 09:00 / 15:00)', unit: 'derajat' },
            ],
          },
        ],
        explanation:
          'Modul pelatihan BPVP merekomendasikan sudut kemiringan minimal 10-15 derajat di iklim tropis agar air hujan mampu membilas debu, polusi, dan kotoran burung (efek self-cleaning) sehingga hotspot di tepi bingkai bawah dapat dicegah. Pada dak beton datar, rangka segitiga ditahan oleh blok pemberat beton di atas bantalan karet EPDM tanpa mengebor membran kedap air.',
      },
    ],
  },

  ground_pile: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Pedestal Beton', value: '>= 35x35 cm' },
      { label: 'Lapisan Seng', value: 'HDG >= 80 um' },
      { label: 'Tinggi Bawah', value: '60 - 80 cm' },
    ],
    bpvpTopics: [
      {
        title: 'Pondasi Pedestal Beton Base-Plate & Jaringan Pembumian Lahan',
        formulas: [
          {
            label: 'Tinggi Bebas Tepi Bawah Panel terhadap Tanah',
            lhs: [v('H', 'clearance')],
            op: '>=',
            rhs: [t('0,60'), op('s.d.'), t('0,80')],
            unit: 'm',
            variables: [
              { sym: 'H', sub: 'clearance', meaning: 'Jarak vertikal tepi bawah modul PV ke permukaan tanah untuk mencegah percikan lumpur dan pertumbuhan gulma menutupi sel', unit: 'm' },
            ],
          },
        ],
        explanation:
          'Pada PLTS lahan terbuka (ground-mount), setiap tiang H-Beam baja galvanis panas (Hot-Dip Galvanized minimal 80 mikron) bertumpu pada blok pondasi pedestal beton cor (>= 35x35 cm menonjol di atas tanah) lengkap dengan pelat dasar dan 4 baut angkur M16. Tujuannya agar pangkal baja tidak terendam genangan air dan korosi, sekaligus seluruh deretan meja struktur diikat ke jaringan pembumian lahan <= 5 Ohm.',
      },
    ],
  },

  aluminum_rail: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Panjang Std', value: '4.2 meter' },
      { label: 'Profil', value: '40x40 mm' },
      { label: 'Celah Muai', value: '10 - 20 mm' },
    ],
    bpvpTopics: [
      {
        title: 'Pemuaian Termal Panjang & Equipotential Bonding Rel',
        formulas: [
          {
            label: 'Pertambahan Panjang Termal Rel Aluminium',
            lhs: [t('ΔL')],
            rhs: [v('α', 'Al'), op('×'), v('L', 'rel'), op('×'), t('ΔT')],
            unit: 'm',
            variables: [
              { sym: 'ΔL', meaning: 'Perubahan panjang rel aluminium akibat fluktuasi suhu siang-malam', unit: 'm' },
              { sym: 'α', sub: 'Al', meaning: 'Koefisien muai linier aluminium alloy 6005-T5 (23 × 10⁻⁶ /°C)', unit: '/°C' },
              { sym: 'L', sub: 'rel', meaning: 'Panjang bentang rel yang tersambung menerus', unit: 'm' },
              { sym: 'ΔT', meaning: 'Selisih suhu ekstrem atap (sekitar 40 °C antara malam dan siang terik)', unit: '°C' },
            ],
          },
        ],
        explanation:
          'Untuk bentang rel di atas 12 meter, pemuaian aluminium dapat mencapai lebih dari 11 mm sehingga berpotensi membengkokkan struktur atau melonggarkan klem. Wajib disediakan celah muai 10-20 mm pada sambungan rail splice serta dipasang kabel jumper grounding tembaga agar kontinuitas pembumian (Equipotential Bonding <= 5 Ohm) tetap tersambung melewati celah muai.',
      },
    ],
  },

  mid_clamp: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Torsi Baut', value: '10 - 12 Nm' },
      { label: 'Celah Modul', value: '20 mm' },
      { label: 'Baut', value: 'M8 SUS304' },
    ],
    bpvpTopics: [
      {
        title: 'Gigi Bonding Pembumian & Zona Penjepitan Frame',
        formulas: [
          {
            label: 'Kebutuhan Klem Tengah per Baris Array',
            lhs: [v('N', 'mid')],
            rhs: [t('2'), op('×'), v('R'), op('×'), br('(', ')', [v('C'), op('-'), t('1')])],
            unit: 'pcs',
            variables: [
              { sym: 'N', sub: 'mid', meaning: 'Jumlah total Mid Clamp (2 jalur rel per baris modul)', unit: 'pcs' },
              { sym: 'R', meaning: 'Jumlah baris (rows) susunan panel surya', unit: 'baris' },
              { sym: 'C', meaning: 'Jumlah kolom (columns) modul dalam satu baris', unit: 'kolom' },
            ],
          },
        ],
        explanation:
          'Gigi tajam (grounding pin) pada pelat dasar Mid Clamp menembus lapisan isolator anodized pada rangka aluminium modul PV untuk menyatukan potensial listrik antar modul ke rel. Pastikan posisi rel menumpu pada zona seperempat (1/4) panjang panel sesuai gambar datasheet pabrikan agar defleksi beban angin merata.',
      },
    ],
  },

  end_clamp: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Overhang Rel', value: '30 - 50 mm' },
      { label: 'Tinggi Frame', value: '30 / 35 mm' },
      { label: 'Kebutuhan', value: '4 pcs/baris' },
    ],
    bpvpTopics: [
      {
        title: 'Kesesuaian Tinggi Frame & Beban Angin Tepi Array',
        formulas: [
          {
            label: 'Kebutuhan Klem Ujung per Proyek',
            lhs: [v('N', 'end')],
            rhs: [t('4'), op('×'), v('R')],
            unit: 'pcs',
            variables: [
              { sym: 'N', sub: 'end', meaning: 'Jumlah total End Clamp (2 ujung kiri + 2 ujung kanan pada 2 jalur rel tiap baris)', unit: 'pcs' },
              { sym: 'R', meaning: 'Jumlah baris (rows) susunan panel surya', unit: 'baris' },
            ],
          },
        ],
        explanation:
          'Sisi terluar baris panel menerima gaya pusaran angin (wind uplift) tertinggi di atap bangunan. Tinggi bibir End Clamp harus sama persis dengan ketebalan bingkai modul PV (umumnya 30 mm atau 35 mm) dan ujung rel menyisakan overhang 30-50 mm agar mur T-Slot terpegang penuh oleh profil rel.',
      },
    ],
  },

  inverter: {
    categoryId: 'power_storage',
    has3DPose: true,
    keyFigures: [
      { label: 'Rasio On-Grid', value: '0.90 - 1.25x' },
      { label: 'Efisiensi', value: '93 - 99.0%' },
      { label: 'Output AC', value: '220V / 380V' },
    ],
    bpvpTopics: [
      {
        title: 'Rasio Daya Inverter/PV (Standar BPVP) & Inverter Loading Ratio',
        formulas: [
          {
            label: 'Rasio Daya Inverter terhadap Array PV (Acuan On-Grid BPVP)',
            lhs: [t('Rasio Inv/PV')],
            rhs: [frac([v('P', 'inv,AC')], [v('P', 'pv,STC')])],
            condition: 'Rentang ideal On-Grid: 0,90 hingga 1,25 kali',
            unit: 'x',
            variables: [
              { sym: 'P', sub: 'inv,AC', meaning: 'Total daya nominal keluaran AC seluruh unit inverter', unit: 'W atau kW' },
              { sym: 'P', sub: 'pv,STC', meaning: 'Total kapasitas puncak array PV terpasang pada kondisi STC', unit: 'Wp atau kWp' },
            ],
          },
          {
            label: 'Inverter Loading Ratio (ILR / DC-to-AC Ratio)',
            lhs: [t('ILR')],
            rhs: [
              frac([v('P', 'pv,STC')], [v('P', 'inv,AC')]),
              op('='),
              frac([t('1')], [t('Rasio Inv/PV')]),
            ],
            unit: 'x',
            variables: [
              { sym: 'ILR', meaning: 'Rasio pembebanan DC ke AC; nilai > 1,35x berisiko memicu clipping daya di siang terik', unit: 'x' },
            ],
          },
        ],
        explanation:
          'Sesuai modul BPVP, kapasitas nominal inverter On-Grid idealnya berada di rentang 0,90 hingga 1,25 kali kapasitas array PV. Selain pencocokan daya, perancang wajib memverifikasi Voc dingin string selalu lebih kecil dari Max DC Voltage inverter dan tegangan Vmp panas tetap berada di dalam rentang kerja MPPT agar produksi tidak drop di siang hari.',
      },
      {
        title: 'Proteksi Anti-Islanding Otomatis (IEC 62116)',
        explanation:
          'Inverter On-Grid dan Hybrid bersertifikat wajib mendeteksi hilangnya tegangan atau frekuensi jaringan PLN dan memutus suplai AC secara otomatis dalam waktu kurang dari 2 detik. Proteksi ini mencegah fenomena islanding yang membahayakan keselamatan petugas PLN saat memperbaiki jaringan distribusi.',
      },
    ],
  },

  scc_mppt: {
    categoryId: 'power_storage',
    has3DPose: true,
    keyFigures: [
      { label: 'Efisiensi MPPT', value: '97 - 99%' },
      { label: 'Efisiensi PWM', value: '70 - 75%' },
      { label: 'Batas PWM', value: '<= 250 Wp' },
    ],
    bpvpTopics: [
      {
        title: 'Perbandingan Efisiensi & Arus Pengisian MPPT vs PWM',
        formulas: [
          {
            label: 'Arus Pengisian Baterai Menggunakan Kontroler MPPT',
            lhs: [v('I', 'charge,MPPT')],
            rhs: [
              frac(
                [v('V', 'mp'), op('×'), v('I', 'mp'), op('×'), v('η', 'MPPT')],
                [v('V', 'baterai')],
              ),
            ],
            unit: 'A',
            variables: [
              { sym: 'I', sub: 'charge,MPPT', meaning: 'Arus DC aktual yang masuk mengisi bank baterai', unit: 'A' },
              { sym: 'V', sub: 'mp', meaning: 'Tegangan titik daya maksimum string PV', unit: 'V' },
              { sym: 'I', sub: 'mp', meaning: 'Arus titik daya maksimum string PV', unit: 'A' },
              { sym: 'η', sub: 'MPPT', meaning: 'Efisiensi konversi DC-DC MPPT (97% hingga 99%)', unit: 'rasio' },
              { sym: 'V', sub: 'baterai', meaning: 'Tegangan terminal pengisian bank baterai (mis. 52-56 V)', unit: 'V' },
            ],
          },
          {
            label: 'Arus Pengisian Kontroler PWM (Tanpa Konversi Tegangan)',
            lhs: [v('I', 'charge,PWM')],
            op: '≈',
            rhs: [v('I', 'mp')],
            condition: 'Layak hanya untuk sistem kecil <= 250 Wp dengan panel Vmp <= 22 V',
            unit: 'A',
            variables: [
              { sym: 'I', sub: 'charge,PWM', meaning: 'Arus pengisian langsung mengikuti arus panel karena tegangan ditarik turun ke tegangan baterai', unit: 'A' },
            ],
          },
        ],
        explanation:
          'Kontroler PWM bekerja seperti saklar cepat yang menarik tegangan panel turun ke tegangan baterai (12V atau 24V) sehingga kelebihan tegangan panel terbuang menjadi rugi daya; karena itu PWM hanya cocok untuk sistem kecil <= 250 Wp dengan modul 36 sel (Vmp <= 22V). Sebaliknya, MPPT menggunakan konverter buck DC-DC untuk melacak titik daya puncak dan mengubah kelebihan tegangan menjadi arus ekstra hingga 25-30% lebih besar.',
      },
      {
        title: '4 Tahap Pengisian Baterai (Bulk, Absorption, Float, Equalization)',
        explanation:
          '1) Bulk: pengisian arus konstan maksimal sampai tegangan baterai mencapai batas serap; 2) Absorption: tegangan ditahan konstan agar baterai terisi penuh hingga 100% tanpa gassing berlebih; 3) Float: tegangan pemeliharaan rendah untuk mengganti rugi self-discharge saat baterai penuh; 4) Equalization: peningkatan tegangan terukur berkala khusus baterai aki basah/lead-acid untuk menyamakan tegangan antar sel (jangan diaktifkan pada baterai LiFePO4).',
      },
    ],
  },

  battery_lifepo4: {
    categoryId: 'power_storage',
    has3DPose: true,
    keyFigures: [
      { label: 'DoD LiFePO4', value: '90 - 95%' },
      { label: 'Siklus Hidup', value: '6.000+ Cyc' },
      { label: 'End of Life', value: 'SoH >= 80%' },
    ],
    bpvpTopics: [
      {
        title: 'Energi Terpakai (DoD), C-Rate & State of Health (SoH)',
        formulas: [
          {
            label: 'Energi Terpakai Bank Baterai (Usable Energy)',
            lhs: [v('E', 'usable')],
            rhs: [
              frac(
                [v('V', 'nom'), op('×'), v('C', 'Ah'), op('×'), t('DoD')],
                [t('1000')],
              ),
            ],
            unit: 'kWh',
            variables: [
              { sym: 'E', sub: 'usable', meaning: 'Energi bersih yang aman diambil tanpa merusak umur baterai', unit: 'kWh' },
              { sym: 'V', sub: 'nom', meaning: 'Tegangan nominal bank baterai (mis. 51,2 V untuk 16S LiFePO4)', unit: 'V' },
              { sym: 'C', sub: 'Ah', meaning: 'Kapasitas total ampere-jam bank baterai', unit: 'Ah' },
              { sym: 'DoD', meaning: 'Depth of Discharge izin pemakaian (LiFePO4 90-95%, VRLA 50%)', unit: 'rasio' },
            ],
          },
          {
            label: 'Laju Arus Pengisian / Pengosongan (C-Rate) & Kesehatan Sel (SoH)',
            lhs: [t('C-Rate')],
            rhs: [frac([v('I', 'beban')], [v('C', 'Ah')])],
            condition: 'SoH (%) = (C_aktual / C_baru) × 100%, batas End-of-Life >= 80%',
            unit: 'C',
            variables: [
              { sym: 'I', sub: 'beban', meaning: 'Arus DC aktual yang ditarik atau diisi ke baterai', unit: 'A' },
              { sym: 'C-Rate', meaning: 'Kecepatan pengosongan relatif kapasitas (mis. 0,5C pada 100 Ah = maks 50 A)', unit: 'C' },
            ],
          },
        ],
        explanation:
          'Depth of Discharge (DoD) baterai LiFePO4 mencapai 90-95% dengan umur pakai 6.000+ siklus, jauh melampaui baterai VRLA yang dibatasi DoD 50%. Menjaga C-Rate pengisian/pengosongan sesuai spesifikasi datasheet (umumnya <= 0,5C hingga 1C) mencegah panas berlebih pada sel dan menjaga nilai State of Health (SoH) tetap di atas ambang End-of-Life 80% selama bertahun-tahun.',
      },
      {
        title: 'Komunikasi Smart BMS (CAN-Bus / RS485)',
        explanation:
          'Battery Management System (BMS) memantau tegangan tiap sel (16S), suhu modul, serta State of Charge (SoC), lalu berkomunikasi dua arah secara real-time dengan Inverter Hybrid lewat port CAN-Bus atau RS485 untuk mengatur batas arus charge/discharge dinamis dan proteksi cut-off otomatis.',
      },
    ],
  },

  mc4_connector: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Rating DC', value: '1000 - 1500V' },
      { label: 'Arus Maks', value: '30A - 40A' },
      { label: 'Proteksi', value: 'IP67 / IP68' },
    ],
    bpvpTopics: [
      {
        title: 'Standar Krimping & Pencegahan Busur Api DC (DC Arc Flash)',
        formulas: [
          {
            label: 'Batas Tahanan Kontak Aman Pasangan Konektor MC4',
            lhs: [v('R', 'kontak')],
            op: '<=',
            rhs: [t('0,5')],
            unit: 'mΩ',
            variables: [
              { sym: 'R', sub: 'kontak', meaning: 'Resistansi sambungan pin tembaga berlapis timah di dalam konektor MC4 hasil crimping presisi', unit: 'mΩ' },
            ],
          },
        ],
        explanation:
          'Gunakan tang crimping khusus MC4 (bukan tang biasa) dan selalu pasangkan konektor dari satu merek serta seri yang identik (matching pair) agar tahanan kontak tetap di bawah 0,5 mili-Ohm dan segel karet IP67 kedap air sempurna. Jangan pernah mencabut sambungan MC4 saat inverter masih menyala atau string berbeban karena busur api DC bersuhu ribuan derajat Celsius dapat memicu kebakaran.',
      },
    ],
  },

  dc_combiner_box: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Proteksi Box', value: 'IP65 Outdoor' },
      { label: 'Tegangan', value: '1000V DC' },
      { label: 'Isi Utama', value: 'Fuse+SPD+MCB' },
    ],
    bpvpTopics: [
      {
        title: 'Koordinasi Proteksi String Paralel & Terminasi Pembumian PE',
        formulas: [
          {
            label: 'Arus Desain Busbar Pengumpul DC Combiner',
            lhs: [v('I', 'desain')],
            rhs: [t('1,25'), op('×'), v('I', 'sc,total')],
            condition: 'Jatuh tegangan kabel DC PV1-F <= 1,5%',
            unit: 'A',
            variables: [
              { sym: 'I', sub: 'desain', meaning: 'Kapasitas arus minimum busbar tembaga dan terminal isolator DC Combiner Box', unit: 'A' },
              { sym: 'I', sub: 'sc,total', meaning: 'Penjumlahan arus hubung singkat seluruh string paralel yang masuk ke combiner', unit: 'A' },
            ],
          },
        ],
        explanation:
          'DC Combiner Box menggabungkan beberapa string paralel secara aman melalui Sekring gPV dua kutub (+ dan -), menyalurkan lonjakan tegangan petir ke tanah melalui DC SPD Tipe 2 yang terhubung langsung ke busbar PE <= 5 Ohm, serta menyediakan pemutus isolasi utama lewat DC MCB atau DC Isolator.',
      },
    ],
  },

  dc_fuse: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Tipe Kartrid', value: 'gPV 10x38' },
      { label: 'Rating Arus', value: '1.5 - 2.0x Isc' },
      { label: 'Breaking Cap', value: '20 - 33 kA' },
    ],
    bpvpTopics: [
      {
        title: 'Rumus Pemilihan Sekring String gPV (IEC 62548)',
        formulas: [
          {
            label: 'Rentang Rating Arus Sekring Kartrid gPV per String',
            lhs: [t('1,5'), op('×'), v('I', 'sc,modul')],
            op: '<=',
            rhs: [
              v('I', 'fuse'),
              op('<='),
              v('I', 'max,series'),
            ],
            unit: 'A',
            variables: [
              { sym: 'I', sub: 'sc,modul', meaning: 'Arus hubung singkat satu buah string pada kondisi STC', unit: 'A' },
              { sym: 'I', sub: 'fuse', meaning: 'Rating sekring gPV 1000V DC (umumnya 15 A atau 20 A)', unit: 'A' },
              { sym: 'I', sub: 'max,series', meaning: 'Batas Max Series Fuse Rating pada datasheet modul PV (biasanya 20-30 A)', unit: 'A' },
            ],
          },
        ],
        explanation:
          'Wajib memasang sekring gPV khusus DC pada kedua kutub (+ dan -) apabila terdapat 3 atau lebih string paralel. Jika salah satu string mengalami hubung singkat, arus balik gabungan dari string-string lain yang sehat akan mengalir balik ke string bermasalah dan membakar kabel apabila tidak segera diputus oleh sekring gPV.',
      },
    ],
  },

  dc_spd: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Gelombang Uji', value: 'Type 2 (8/20us)' },
      { label: 'Imax Surja', value: '40 kA' },
      { label: 'Tahanan Bumi', value: '<= 5 Ohm' },
    ],
    bpvpTopics: [
      {
        title: 'Koordinasi SPD Tipe 1 / Tipe 2 / Tipe 3 & Jalur Bonding PE',
        formulas: [
          {
            label: 'Batas Panjang Kabel Pembumian SPD & Resistansi Tanah',
            lhs: [v('L', 'kabel,PE')],
            op: '<=',
            rhs: [t('0,50')],
            condition: 'Wajib terhubung ke sistem pembumian R_earth <= 5 Ohm (PUIL / IEC 62548)',
            unit: 'm',
            variables: [
              { sym: 'L', sub: 'kabel,PE', meaning: 'Panjang total konduktor penghubung terminal PE SPD menuju busbar pembumian (harus sependek mungkin untuk meminimalkan induktansi tegangan sisa)', unit: 'm' },
              { sym: 'R', sub: 'earth', meaning: 'Tahanan pembumian total yang diukur di Earth Pit', unit: 'Ω' },
            ],
          },
        ],
        explanation:
          'SPD Tipe 1 (uji gelombang 10/350 us) dipasang di titik masuk utama bangunan yang memiliki sistem penangkal petir eksternal; SPD Tipe 2 (uji 8/20 us) wajib dipasang di sisi DC Combiner dan Panel AC untuk meredam induksi surja petir dan switching; SPD Tipe 3 dipasang dekat perangkat kontrol sensitif. Pastikan kabel hijau-kuning SPD menuju busbar PE sependek mungkin (<= 0,5 m) agar efek proteksi efektif.',
      },
    ],
  },

  dc_mcb: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Faktor MCB', value: '1.25 x Isc' },
      { label: 'Tegangan', value: '500 - 1000V DC' },
      { label: 'Syarat Kabel', value: 'KHA >= I_mcb' },
    ],
    bpvpTopics: [
      {
        title: 'Perhitungan Rating MCB DC 1,25x Isc & Verifikasi KHA Kabel',
        formulas: [
          {
            label: 'Penentuan Rating Minimum MCB DC Utama & KHA Kabel PV',
            lhs: [v('I', 'MCB')],
            op: '>=',
            rhs: [t('1,25'), op('×'), v('I', 'sc,total')],
            condition: 'Syarat wajib koordinasi kabel: KHA_kabel >= I_MCB',
            unit: 'A',
            variables: [
              { sym: 'I', sub: 'MCB', meaning: 'Rating arus nominal pemutus DC 2-Pole berstandar IEC 60947-2 / DC', unit: 'A' },
              { sym: 'I', sub: 'sc,total', meaning: 'Arus hubung singkat total array atau string yang dilindungi', unit: 'A' },
              { sym: 'KHA', sub: 'kabel', meaning: 'Kuat Hantar Arus kabel surya PV1-F (4 mm²: 41 A; 6 mm²: 53 A; 10 mm²: 74 A; 16 mm²: 98 A)', unit: 'A' },
            ],
          },
        ],
        explanation:
          'Sesuai modul BPVP dan standar IEC 62548, rating MCB DC minimal 1,25 kali arus hubung singkat (Isc) untuk mengantisipasi lonjakan iradiasi pantulan awan di atas 1.000 W/m2 tanpa tripping palsu. Selain itu, Kuat Hantar Arus (KHA) kabel PV1-F tidak boleh lebih kecil dari rating MCB pengamannya agar kabel tidak meleleh sebelum MCB trip.',
      },
    ],
  },

  ac_mccb: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Faktor AC', value: '1.25 x I_inv' },
      { label: 'Drop Tegangan', value: '<= 3.0%' },
      { label: 'Tahanan Bumi', value: '<= 5 Ohm' },
    ],
    bpvpTopics: [
      {
        title: 'Jatuh Tegangan Kabel AC & Equipotential Bonding Panel MDP',
        formulas: [
          {
            label: 'Persentase Jatuh Tegangan Sisi AC (Standar PUIL <= 3,0%)',
            lhs: [t('ΔV'), t('%')],
            rhs: [
              frac(
                [v('k'), op('×'), v('ρ', 'Cu'), op('×'), v('L'), op('×'), v('I', 'AC')],
                [v('A'), op('×'), v('V', 'AC')],
              ),
              op('×'),
              t('100%'),
            ],
            condition: 'Batas aman jatuh tegangan AC <= 3,0% dan tahanan pembumian <= 5 Ohm',
            unit: '%',
            variables: [
              { sym: 'k', meaning: 'Faktor fasa rangkaian (k = 2 untuk sistem 1-Fasa 220V; k = √3 ≈ 1,732 untuk 3-Fasa 380V)', unit: 'konstanta' },
              { sym: 'ρ', sub: 'Cu', meaning: 'Hambat jenis konduktor tembaga pada suhu kerja (~0,0178 Ω·mm²/m)', unit: 'Ω·mm²/m' },
              { sym: 'L', meaning: 'Panjang jalur kabel AC satu arah dari inverter ke panel MDP', unit: 'm' },
              { sym: 'I', sub: 'AC', meaning: 'Arus keluaran maksimal inverter AC', unit: 'A' },
              { sym: 'A', meaning: 'Luas penampang inti tembaga kabel AC (NYY / NYM)', unit: 'mm²' },
              { sym: 'V', sub: 'AC', meaning: 'Tegangan nominal jaringan AC (220 V atau 380 V)', unit: 'V' },
            ],
          },
        ],
        explanation:
          'Kabel pembumian hijau-kuning (BC atau NYAF) menyatukan bodi panel AC MDP, rangka modul PV, rel aluminium, Combiner Box, dan sasis inverter ke satu busbar pembumian utama (MEB) menuju bak kontrol Earth Pit <= 5 Ohm agar pemutus arus bocor (RCCB/RCBO) dan SPD AC bekerja cepat dan presisi.',
      },
    ],
  },

  kwh_exim: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Kelas Akurasi', value: 'Class 1.0' },
      { label: 'Protokol', value: 'RS485 Modbus' },
      { label: 'Sensor Arus', value: 'CT K -> L' },
    ],
    bpvpTopics: [
      {
        title: 'Arah Sensor CT (K -> L) & Pengaturan Ekspor-Impor / Zero-Export',
        formulas: [
          {
            label: 'Neraca Aliran Daya Bersih pada Titik Sambung PLN',
            lhs: [v('P', 'PLN')],
            rhs: [v('P', 'beban'), op('-'), v('P', 'inverter')],
            condition: 'Mode Zero-Export menjaga P_PLN >= 0 W (tidak ada arus balik ke jaringan)',
            unit: 'W',
            variables: [
              { sym: 'P', sub: 'PLN', meaning: 'Daya yang terbaca sensor CT di kabel masuk utama (positif = impor PLN, negatif = ekspor)', unit: 'W' },
              { sym: 'P', sub: 'beban', meaning: 'Total daya beban listrik bangunan saat itu', unit: 'W' },
              { sym: 'P', sub: 'inverter', meaning: 'Daya AC yang disuplai oleh sistem PLTS', unit: 'W' },
            ],
          },
        ],
        explanation:
          'Smart Meter dua arah membaca arah arus dan besaran daya melalui sensor Current Transformer (CT) yang menjepit kabel fasa utama dari KWH PLN (tanda panah K menghadap sumber PLN, L menghadap beban). Pada mode Zero-Export, data RS485 dikirim setiap detik ke inverter untuk membatasi daya produksi saat beban kecil agar tidak mengekspor arus balik ke jaringan PLN.',
      },
    ],
  },

  k3_apd_helm: {
    categoryId: 'k3_field',
    has3DPose: false,
    keyFigures: [
      { label: 'Helm Kelas E', value: 'Uji 20.000 V' },
      { label: 'Helm Kelas G', value: 'Uji 2.200 V' },
      { label: 'Sarung Tangan', value: 'Class 0 (1 kV)' },
    ],
    bpvpTopics: [
      {
        title: 'Klasifikasi Helm K3 Listrik (Kelas E vs G vs C)',
        explanation:
          'Helm Kelas E (Electrical) diuji dielektrik hingga 20.000 V untuk pekerjaan instalasi kelistrikan tegangan tinggi; Helm Kelas G (General) diuji hingga 2.200 V untuk pekerjaan konstruksi umum dengan paparan listrik tegangan rendah; sedangkan Helm Kelas C (Conductive) yang memiliki lubang ventilasi logam atau berbahan konduktif DILARANG keras digunakan pada pekerjaan PLTS.',
      },
    ],
  },

  k3_tangga_harness: {
    categoryId: 'k3_field',
    has3DPose: false,
    keyFigures: [
      { label: 'Rasio Tangga', value: '4 : 1 (~75,5 deg)' },
      { label: 'Batas Harness', value: 'Tinggi >= 1.8 m' },
      { label: 'Ujung Tangga', value: '+1.0 m di Atap' },
    ],
    bpvpTopics: [
      {
        title: 'Rumus Kemiringan Tangga Aman 4:1 & Batas Ketinggian Harness',
        formulas: [
          {
            label: 'Jarak Posisi Kaki Tangga dari Dinding Bangunan',
            lhs: [v('d', 'kaki')],
            rhs: [frac([v('H', 'sandar')], [t('4')])],
            condition: 'Ujung atas tangga wajib menjulur >= 1,0 m di atas tepi atap; tinggi >= 1,8 m wajib Full Body Harness',
            unit: 'm',
            variables: [
              { sym: 'd', sub: 'kaki', meaning: 'Jarak horizontal antara kaki tangga dan dinding sandaran (sudut aman ~75,5°)', unit: 'm' },
              { sym: 'H', sub: 'sandar', meaning: 'Tinggi vertikal titik sandar tepi atap dari permukaan tanah', unit: 'm' },
            ],
          },
        ],
        explanation:
          'Sebagai contoh, bila tinggi tepi atap rumah adalah 4 meter, maka kaki tangga harus diletakkan tepat 1 meter dari dinding dengan ujung tangga menjulur minimal 1 meter di atas tepi atap sebagai pegangan aman saat berpindah ke atap. Untuk semua pekerjaan di ketinggian >= 1,8 meter, teknisi wajib mengenakan Full Body Harness dengan double lanyard dan shock absorber.',
      },
    ],
  },

  k3_alat_ukur: {
    categoryId: 'k3_field',
    has3DPose: false,
    keyFigures: [
      { label: 'Resistansi Tanah', value: '<= 5 Ohm' },
      { label: 'Safety Rating', value: 'CAT III 1000V' },
      { label: 'Uji Megger', value: '500 - 1000V DC' },
    ],
    bpvpTopics: [
      {
        title: 'Metode Uji Earth Tester 3-Pole & Verifikasi Arus String',
        formulas: [
          {
            label: 'Syarat Lolos Uji Tahanan Pembumian PLTS',
            lhs: [v('R', 'earth')],
            op: '<=',
            rhs: [t('5,0')],
            condition: 'Konfigurasi jarak pasak uji 3-Pole: E (0 m) - P (10 m) - C (20 m)',
            unit: 'Ω',
            variables: [
              { sym: 'R', sub: 'earth', meaning: 'Tahanan pembumian aktual yang terukur antara elektroda utama E dan tanah', unit: 'Ω' },
              { sym: 'P / C', meaning: 'Pasak bantu potensial (10 m) dan pasak arus (20 m) pada garis lurus bebas benda logam', unit: 'm' },
            ],
          },
        ],
        explanation:
          'Digital Earth Tester 3-pole memastikan tahanan pembumian bak kontrol tidak melebihi 5 Ohm agar surja petir terbuang aman. Saat komisioning, Clamp Meter DC True-RMS dipakai memeriksa keseimbangan arus antar string paralel (selisih ideal < 5%), dan Insulation Tester (Megger) memastikan tidak ada kebocoran isolasi kabel (+) maupun (-) terhadap rangka ground.',
      },
    ],
  },

  k3_checklist_instalasi: {
    categoryId: 'k3_field',
    has3DPose: false,
    keyFigures: [
      { label: 'Tahap 1', value: 'LOTO & APD' },
      { label: 'Tahap 2', value: 'Voc & Polaritas' },
      { label: 'Tahap 3', value: 'Earth <= 5 Ohm' },
    ],
    bpvpTopics: [
      {
        title: 'Urutan Wajib K3 & Komisioning Standar BPVP / IEC 62446-1',
        explanation:
          '1) Gunakan APD kelistrikan lengkap dan pasang pengunci LOTO pada panel sumber AC/DC; 2) Periksa torsi seluruh klem panel (10-15 Nm) dan uji tarik konektor MC4; 3) Ukur kontinuitas PE hijau-kuning serta tahanan Earth Pit <= 5 Ohm; 4) Ukur Voc dan pastikan polaritas (+) / (-) setiap string tepat sebelum masuk combiner/inverter; 5) Nyalakan sakelar secara berurutan: Breaker Baterai -> DC Isolator -> AC MCCB.',
      },
    ],
  },
};

export function getCategoryForEntry(entryId: string): EducationCategoryId {
  return EDUCATION_RICH_META[entryId]?.categoryId ?? 'array_structure';
}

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

export interface BPVPFormulaItem {
  title: string;
  formula?: string;
  explanation: string;
}

export interface EducationRichMeta {
  categoryId: EducationCategoryId;
  has3DPose: boolean;
  keyFigures: [EducationKeyFigure, EducationKeyFigure, EducationKeyFigure];
  bpvpTopics: BPVPFormulaItem[];
}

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
      'Rasio Tangga 4:1 (~75 deg) | Overhang Atap >= 1 m | Harness Wajib >= 1.8 m | Kapasitas Anchor >= 22 kN',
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
      { label: 'Kapasitas', value: '410-700 Wp' },
      { label: 'Efisiensi', value: '21.0-22.5%' },
      { label: 'Umur / Garansi', value: '25-30 Thn' },
    ],
    bpvpTopics: [
      {
        title: 'STC vs NMOT / NOCT & Efek Suhu Tropis',
        formula:
          'T_cell = T_amb + ((NOCT - 20) / 800) x G | Voc_dingin = Voc x [1 + bVoc x (T_min - 25)]',
        explanation:
          'Datasheet menggunakan STC (1.000 W/m2, suhu sel 25 C, AM 1.5), sedangkan kondisi lapangan mengacu NMOT/NOCT (800 W/m2, suhu udara 20 C, angin 1 m/s). Di Indonesia, suhu sel siang hari mencapai 55-65 C sehingga tegangan Vmp turun, sementara saat pagi dingin 15 C tegangan Voc naik dan wajib aman di bawah Max DC Voltage inverter.',
      },
      {
        title: 'Shading Parsial & Fungsi Bypass Diode',
        formula:
          'P_actual = P_stc x [1 + gPmax x (T_cell - 25)] x (G / 1000) x (1 - Shading)',
        explanation:
          'Bayangan pohon atau antena pada 1 sel saja dapat memutus arus seluruh string dan memicu titik panas (hot-spot). Modul modern dilengkapi 3 buah bypass diode di Junction Box dan arsitektur half-cut cell untuk membelokkan arus melewati sub-string yang terbayangi.',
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
        title: 'Penempatan Puncak Gelombang & Beban Angin',
        formula: 'N_anchor = ceil(L_rel / 1.2 m) + 1 per jalur rel',
        explanation:
          'Sesuai panduan BPVP, baut lag screw wajib menancap ke gording baja/kayu melalui puncak gelombang (crest) atap spandek agar tidak terendam aliran air hujan dan mencegah gaya cabut (uplift) angin.',
      },
    ],
  },

  tile_hook: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Material', value: 'SUS 304' },
      { label: 'Celah Aman', value: '3-5 mm' },
      { label: 'Lubang Genteng', value: '0 Lubang' },
    ],
    bpvpTopics: [
      {
        title: 'Distribusi Beban pada Kaso/Reng Genteng',
        explanation:
          'Lengan kait SUS304 meneruskan beban langsung ke kaso utama melalui minimal 2 sekrup struktur. Sisakan celah 3-5 mm di atas punggung genteng bawah agar defleksi angin tidak memecahkan genteng keramik.',
      },
    ],
  },

  seam_clamp: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Torsi Kunci', value: '12-15 Nm' },
      { label: 'Penetrasi Atap', value: '0 Lubang' },
      { label: 'Material', value: 'AL 6005-T5' },
    ],
    bpvpTopics: [
      {
        title: 'Kalibrasi Kunci Torsi Atap Klip-Lok',
        formula: 'Torsi Set-Screw = 12-15 Nm (periksa ulang tiap 1 tahun)',
        explanation:
          'Penjepit non-penetrating mengandalkan gaya gesek dua rahang terhadap lipatan standing seam. Torsi kurang menyebabkan selip saat badai, sedangkan torsi berlebih dapat merusak lapisan galvalum.',
      },
    ],
  },

  ballast_mount: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Sudut Tilt', value: '10-15 deg' },
      { label: 'Beban Blok', value: '20-35 kg' },
      { label: 'Pelindung Dak', value: 'EPDM Pad' },
    ],
    bpvpTopics: [
      {
        title: 'Sudut Self-Cleaning Tropis & Jarak Bayangan Antar Baris',
        formula: 'D_row = H_panel x cos(tilt) + H_panel x sin(tilt) / tan(el_min)',
        explanation:
          'Modul BPVP merekomendasikan sudut kemiringan minimal 10-15 derajat di iklim tropis untuk efek self-cleaning air hujan agar debu dan lumut tidak menumpuk di tepi bawah kaca.',
      },
    ],
  },

  ground_pile: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Pedestal Beton', value: '>= 35x35 cm' },
      { label: 'Lapisan Seng', value: 'HDG >= 80 um' },
      { label: 'Tinggi Bawah', value: '60-80 cm' },
    ],
    bpvpTopics: [
      {
        title: 'Pondasi Beton Base-Plate & Grounding Grid Lahan',
        explanation:
          'Pada instalasi ground-mount, blok pondasi beton (>= 35x35 cm menonjol di atas tanah) dilengkapi pelat dasar dan 4 baut angkur M16 untuk mencegah korosi pangkal tiang akibat genangan air, sekaligus dihubungkan ke jaringan pembumian <= 5 Ohm.',
      },
    ],
  },

  aluminum_rail: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Panjang Std', value: '4.2 meter' },
      { label: 'Profil', value: '40x40 mm' },
      { label: 'Celah Muai', value: '10-20 mm' },
    ],
    bpvpTopics: [
      {
        title: 'Pemuaian Termal & Equipotential Bonding Rel',
        formula: 'DeltaL = alpha_Al x L x DeltaT (alpha_Al ~ 23 x 10^-6 /C)',
        explanation:
          'Untuk bentang rel di atas 12 meter, sisakan celah muai 10-20 mm di sambungan rail splice dan pasang jumper grounding tembaga agar kontinuitas pembumian (Equipotential Bonding <= 5 Ohm) tetap tersambung.',
      },
    ],
  },

  mid_clamp: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Torsi Baut', value: '10-12 Nm' },
      { label: 'Celah Modul', value: '20 mm' },
      { label: 'Baut', value: 'M8 SUS304' },
    ],
    bpvpTopics: [
      {
        title: 'Pin Bonding & Zona Penjepitan Frame',
        explanation:
          'Gigi bonding pada Mid Clamp menembus lapisan anodized rangka PV untuk menyatukan potensial listrik antar modul. Pastikan rel menumpu pada zona 1/4 panjang panel sesuai manual datasheet.',
      },
    ],
  },

  end_clamp: {
    categoryId: 'array_structure',
    has3DPose: true,
    keyFigures: [
      { label: 'Overhang Rel', value: '30-50 mm' },
      { label: 'Tinggi Frame', value: '30 / 35 mm' },
      { label: 'Kebutuhan', value: '4 pcs/baris' },
    ],
    bpvpTopics: [
      {
        title: 'Kesesuaian Tebal Frame & Beban Tepi Array',
        explanation:
          'Sisi ujung baris menerima beban pusaran angin tertinggi. Tinggi End Clamp wajib sama persis dengan tebal frame modul (30 mm atau 35 mm) agar bidang tekan rata dan tidak miring.',
      },
    ],
  },

  inverter: {
    categoryId: 'power_storage',
    has3DPose: true,
    keyFigures: [
      { label: 'Rasio On-Grid', value: '0.90-1.25x' },
      { label: 'Efisiensi', value: '93-99.0%' },
      { label: 'Output AC', value: '220V / 380V' },
    ],
    bpvpTopics: [
      {
        title: 'Rasio Daya Inverter/PV (BPVP) & ILR',
        formula:
          'Rasio Inv/PV = P_inverter_AC / P_pv_Wp (Ideal On-Grid 0.90 - 1.25x) | ILR = 1 / Rasio',
        explanation:
          'Sesuai modul BPVP, daya nominal inverter On-Grid idealnya berada di rentang 0,90 hingga 1,25 kali kapasitas array PV. Sistem juga wajib memeriksa Voc dingin < Max DC Voltage dan Vmp panas >= MPPT Min Voltage.',
      },
      {
        title: 'Proteksi Anti-Islanding (IEC 62116)',
        explanation:
          'Inverter On-Grid dan Hybrid wajib memutus ekspor AC secara otomatis dalam waktu < 2 detik saat jaringan PLN padam untuk melindungi petugas PLN yang bekerja di tiang distribusi.',
      },
    ],
  },

  scc_mppt: {
    categoryId: 'power_storage',
    has3DPose: true,
    keyFigures: [
      { label: 'Efisiensi MPPT', value: '97-99%' },
      { label: 'Efisiensi PWM', value: '70-75%' },
      { label: 'Batas PWM', value: '<= 250 Wp' },
    ],
    bpvpTopics: [
      {
        title: 'Perbandingan PWM vs MPPT',
        formula:
          'MPPT: P_in = Vmp x Imp -> I_charge = (P_in x eta) / V_batt | PWM: I_charge ~ Imp',
        explanation:
          'PWM menarik tegangan panel turun ke tegangan baterai (12/24V) sehingga selisih tegangan terbuang sebagai panas; hanya layak untuk sistem kecil <= 250 Wp dengan modul <= 36 sel (Vmp <= 22V). MPPT mengonversi kelebihan tegangan menjadi arus pengisian ekstra hingga 25-30% lebih tinggi.',
      },
      {
        title: '4 Tahap Pengisian Baterai (Bulk, Absorption, Float, Equalization)',
        explanation:
          '1) Bulk: pengisian arus konstan maksimal hingga tegangan target; 2) Absorption: tegangan ditahan konstan agar baterai terisi 100% tanpa gassing; 3) Float: tegangan pemeliharaan rendah untuk mengganti self-discharge; 4) Equalization (khusus aki basah/lead-acid berkala, tidak untuk LiFePO4): penyetaraan tegangan antar sel.',
      },
    ],
  },

  battery_lifepo4: {
    categoryId: 'power_storage',
    has3DPose: true,
    keyFigures: [
      { label: 'DoD LiFePO4', value: '90-95%' },
      { label: 'Siklus Hidup', value: '6.000+ Cyc' },
      { label: 'End of Life', value: 'SoH >= 80%' },
    ],
    bpvpTopics: [
      {
        title: 'Perhitungan DoD, SoH & C-Rate Baterai',
        formula:
          'E_usable = V_nom x Ah x DoD | C-Rate = Arus_A / Kapasitas_Ah | SoH = C_aktual / C_baru',
        explanation:
          'Depth of Discharge (DoD) LiFePO4 mencapai 90-95% dibanding VRLA 50%. C-Rate 0,5C pada baterai 100 Ah berarti arus aman maks 50 A (pengisian 2 jam). State of Health (SoH) memantau degradasi kapasitas dari 100% hingga batas End-of-Life 80%.',
      },
      {
        title: 'Komunikasi BMS CAN-Bus / RS485',
        explanation:
          'BMS (Battery Management System) berkomunikasi real-time dengan Inverter Hybrid melalui protokol CAN-Bus atau RS485 untuk mengirim batas arus charge/discharge dinamis, suhu sel, dan persentase SoC akurat.',
      },
    ],
  },

  mc4_connector: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Rating DC', value: '1000-1500V' },
      { label: 'Arus Maks', value: '30A-40A' },
      { label: 'Proteksi', value: 'IP67 / IP68' },
    ],
    bpvpTopics: [
      {
        title: 'Standar Krimping & Pencegahan Busur Api DC',
        explanation:
          'Gunakan tang crimping khusus MC4 dan konektor satu merek (matching pair) agar tahanan kontak tetap < 0,5 mOhm. Jangan mencabut MC4 saat berbeban karena busur api DC bersuhu ribuan derajat Celsius.',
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
        title: 'Koordinasi Proteksi String & Terminasi PE',
        formula: 'I_desain = 1.25 x Isc_total | DeltaV_DC <= 1.5%',
        explanation:
          'DC Combiner Box menggabungkan string paralel lewat Fuse gPV dua kutub (+ dan -), melindungi lonjakan petir via DC SPD Tipe 2 yang tersambung ke busbar PE <= 5 Ohm, serta mengisolasi output lewat DC MCB/Isolator.',
      },
    ],
  },

  dc_fuse: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Tipe Kartrid', value: 'gPV 10x38' },
      { label: 'Rating Arus', value: '1.5-2.0x Isc' },
      { label: 'Breaking Cap', value: '20-33 kA' },
    ],
    bpvpTopics: [
      {
        title: 'Rumus Pemilihan Sekring String gPV (IEC 62548)',
        formula: '1.5 x Isc <= I_fuse <= Max_Series_Fuse_Datasheet (umumnya 15A-20A)',
        explanation:
          'Pasang DC Fuse pada kedua kutub (+ dan -) bila terdapat >= 3 string paralel agar arus balik dari string sehat tidak membakar kabel string yang mengalami hubung singkat.',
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
        title: 'Koordinasi SPD Tipe 1 / Tipe 2 / Tipe 3 & Bonding PE',
        formula: 'L_kabel_SPD_ke_PE <= 0.5 meter | R_ground <= 5 Ohm (PUIL / IEC 62548)',
        explanation:
          'SPD Tipe 1 (10/350 us) dipasang di titik masuk utama bangunan dengan penangkal petir eksternal; SPD Tipe 2 (8/20 us) wajib ada di DC Combiner dan Panel AC untuk meredam surja induksi; SPD Tipe 3 dipasang dekat peralatan sensitif. Semua terminal PE wajib terikat Equipotential Bonding <= 5 Ohm.',
      },
    ],
  },

  dc_mcb: {
    categoryId: 'protection_grounding',
    has3DPose: true,
    keyFigures: [
      { label: 'Faktor MCB', value: '1.25 x Isc' },
      { label: 'Tegangan', value: '500-1000V DC' },
      { label: 'Syarat Kabel', value: 'KHA >= I_mcb' },
    ],
    bpvpTopics: [
      {
        title: 'Perhitungan Rating MCB DC 1,25x & Verifikasi KHA Kabel',
        formula: 'I_mcb >= 1.25 x Isc | KHA Kabel PV1-F >= I_mcb (4mm2: 41A, 6mm2: 53A)',
        explanation:
          'Sesuai modul BPVP dan IEC 62548, rating MCB DC minimal 1,25 kali arus hubung singkat (Isc) untuk memperhitungkan lonjakan iradiasi di atas 1.000 W/m2, dan Kuat Hantar Arus (KHA) kabel DC tidak boleh lebih kecil dari rating MCB pengamannya.',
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
        title: 'Equipotential Bonding Panel AC & Proteksi Arus Bocor',
        formula: 'DeltaV_AC = (k x L x I x rho) / (A x V_ac) x 100% <= 3%',
        explanation:
          'Kabel pembumian hijau-kuning (BC/NYAF) menyatukan bodi panel AC, rangka modul PV, Combiner Box, dan inverter ke satu busbar pembumian utama (MEB) dan Earth Pit <= 5 Ohm agar RCCB/SPD bekerja presisi.',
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
        title: 'Arah Sensor CT & Regulasi Ekspor-Impor / Zero-Export',
        explanation:
          'Smart Meter membaca aliran daya lewat sensor CT di kabel fasa utama PLN. Pada mode Zero-Export, inverter langsung membatasi daya produksi agar tidak ada aliran balik ke jaringan PLN.',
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
          'Helm Kelas E (Electrical) diuji hingga 20.000 V untuk pekerjaan kelistrikan tegangan tinggi; Kelas G (General) diuji 2.200 V untuk pekerjaan konstruksi umum dengan risiko listrik rendah; Kelas C (Conductive) berventilasi logam DILARANG untuk instalasi PLTS.',
      },
    ],
  },

  k3_tangga_harness: {
    categoryId: 'k3_field',
    has3DPose: false,
    keyFigures: [
      { label: 'Rasio Tangga', value: '4 : 1 (~75 deg)' },
      { label: 'Batas Harness', value: 'Tinggi >= 1.8 m' },
      { label: 'Ujung Tangga', value: '+1.0 m di Atap' },
    ],
    bpvpTopics: [
      {
        title: 'Rumus Kemiringan Tangga 4:1 & Faktor Jatuh',
        formula: 'Jarak_Kaki_Tangga = 0.25 x Tinggi_Sandaran | Lebihan_Atas >= 1.0 m',
        explanation:
          'Jika tinggi atap 4 meter, kaki tangga diletakkan tepat 1 meter dari dinding dan ujung tangga menjulur minimal 1 meter di atas tepi atap sebagai pegangan aman. Pada ketinggian >= 1,8 m wajib memakai Full Body Harness dengan double lanyard.',
      },
    ],
  },

  k3_alat_ukur: {
    categoryId: 'k3_field',
    has3DPose: false,
    keyFigures: [
      { label: 'Resistansi Tanah', value: '<= 5 Ohm' },
      { label: 'Safety Rating', value: 'CAT III 1000V' },
      { label: 'Uji Megger', value: '500-1000V DC' },
    ],
    bpvpTopics: [
      {
        title: 'Metode Uji Earth Tester 3-Pole & Komisioning String',
        formula: 'Jarak Pasak E - P - C = 0 m - 10 m - 20 m | Syarat Lulus R_earth <= 5 Ohm',
        explanation:
          'Earth Tester 3-pole mengukur hambatan tanah di bak kontrol pembumian. Clamp Meter DC memastikan arus antar string paralel seimbang (selisih < 5%), dan Insulation Tester memverifikasi tidak ada kebocoran isolasi kabel (+) maupun (-) ke rangka PE.',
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
          '1) Pakai APD lengkap & pasang LOTO pada sumber AC/DC; 2) Cek torsi klem (10-15 Nm) & MC4; 3) Ukur kontinuitas PE dan Earth Pit <= 5 Ohm; 4) Ukur Voc dan polaritas tiap string sebelum koneksi; 5) Nyalakan Breaker Baterai -> DC Isolator -> AC MCCB secara berurutan.',
      },
    ],
  },
};

export function getCategoryForEntry(entryId: string): EducationCategoryId {
  return EDUCATION_RICH_META[entryId]?.categoryId ?? 'array_structure';
}

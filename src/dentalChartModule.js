/**
 * dentalChartModule.js
 * แผนผังฟันคลิกได้ (ฟันแท้ 32 / ฟันน้ำนม 20) + คำนวณค่าเข้า visitdentalcheck อัตโนมัติ (ไม่ต้องคีย์ซ้ำ)
 * + กรองรหัส ICD-10 เฉพาะ K00–K14.99 และเตรียมแถว visitdrugdental (tootharea char(2), surface varchar(5))
 */

const DENTAL_STYLE_ID = 'mhs-dental-chart-styles';
export const DENTAL_ICD10_REGEX = /^K(0[0-9]|1[0-4])(\.[0-9]{1,2})?$/i;

export const DEFAULT_DENTAL_ICD10 = [
  { code: 'K02.0', name: 'ฟันผุจำกัดอยู่แค่เคลือบฟัน' },
  { code: 'K02.1', name: 'ฟันผุถึงชั้นเนื้อฟัน' },
  { code: 'K02.9', name: 'ฟันผุ ไม่ระบุรายละเอียด' },
  { code: 'K03.6', name: 'คราบและหินปูนบนผิวฟัน' },
  { code: 'K04.0', name: 'โพรงประสาทฟันอักเสบ (Pulpitis)' },
  { code: 'K04.7', name: 'ฝีปลายรากฟันไม่มีรูทะลุ' },
  { code: 'K05.0', name: 'เหงือกอักเสบเฉียบพลัน' },
  { code: 'K05.1', name: 'เหงือกอักเสบเรื้อรัง' },
  { code: 'K05.2', name: 'โรคปริทันต์อักเสบเฉียบพลัน' },
  { code: 'K05.3', name: 'โรคปริทันต์อักเสบเรื้อรัง' },
  { code: 'K07.3', name: 'การเรียงตัวของฟันผิดปกติ' },
  { code: 'K08.3', name: 'รากฟันที่ยังตกค้าง (Retained root)' },
  { code: 'K12.0', name: 'แผลร้อนใน (Recurrent oral aphthae)' },
  { code: 'K13.7', name: 'รอยโรคอื่นของเยื่อเมือกช่องปาก' },
];

export const DEFAULT_DENTAL_PROCEDURES = [
  { code: '2387010', name: 'การขูดและขัดฟันในผู้ใหญ่ (Prophylaxis-adult)', price: 250, costprice: 0, fullMouth: true },
  { code: '2387020', name: 'การขูดและขัดฟันในเด็ก (Prophylaxis-child)', price: 150, costprice: 0, fullMouth: true },
  { code: '2330011', name: 'อุดฟันด้วยอมัลกัม 1 ด้าน', price: 200, costprice: 0, fullMouth: false },
  { code: '2330013', name: 'อุดฟันด้วยวัสดุสีเหมือนฟัน 1 ด้าน', price: 250, costprice: 0, fullMouth: false },
  { code: '2387110', name: 'ถอนฟันแท้ (Simple Extraction)', price: 200, costprice: 0, fullMouth: false },
  { code: '2387120', name: 'ถอนฟันน้ำนม', price: 100, costprice: 0, fullMouth: false },
  { code: '2377010', name: 'เคลือบหลุมร่องฟัน (Sealant)', price: 120, costprice: 0, fullMouth: false },
  { code: '2377020', name: 'เคลือบฟลูออไรด์เฉพาะที่ (Topical Fluoride)', price: 100, costprice: 0, fullMouth: true },
  { code: '2390010', name: 'ตรวจสุขภาพช่องปากและให้คำแนะนำ', price: 50, costprice: 0, fullMouth: false },
];

const PAINT_TOOLS = [
  { id: 'proc', label: 'หัตถการ', dot: '#10b981', desc: 'แตะซี่ฟันเพื่อผูกบริการหัตถการ' },
  { id: 'decay', label: 'ผุ', dot: '#ef4444', desc: 'ผุไม่ได้อุด + ต้องรักษา-อุด' },
  { id: 'filled', label: 'อุดแล้ว', dot: '#3b82f6', desc: 'ฟันที่ได้รับการอุดแล้ว' },
  { id: 'missing', label: 'ถอน/หลุด', dot: '#475569', desc: 'ถอน/หลุด (หักฟันที่มีและคู่สบ)' },
  { id: 'need_extract', label: 'ต้องถอน/ราก', dot: '#8b5cf6', desc: 'ต้องถอน/รักษารากฟัน' },
  { id: 'need_sealant', label: 'เคลือบหลุมฯ', dot: '#eab308', desc: 'ต้องเคลือบหลุมร่องฟัน' },
  { id: 'clear', label: 'ล้างซี่', dot: '#ffffff', desc: 'แตะเพื่อล้างสถานะซี่ฟัน' },
];

const STATUS_STYLE = {
  decay: { fill: '#ef4444', stroke: '#b91c1c', text: '#ffffff', label: 'ผุ' },
  filled: { fill: '#3b82f6', stroke: '#1d4ed8', text: '#ffffff', label: 'อุดแล้ว' },
  missing: { fill: '#475569', stroke: '#1e293b', text: '#ffffff', label: 'ถอน/หลุด' },
  need_extract: { fill: '#8b5cf6', stroke: '#6d28d9', text: '#ffffff', label: 'ต้องถอน/ราก' },
  need_sealant: { fill: '#eab308', stroke: '#a16207', text: '#ffffff', label: 'เคลือบหลุมฯ' },
};

const TOOTH_POSITION_NAMES = {
  1: 'ฟันตัดกลาง', 2: 'ฟันตัดข้าง', 3: 'ฟันเขี้ยว',
  4: 'ฟันกรามน้อยซี่ที่ 1', 5: 'ฟันกรามน้อยซี่ที่ 2',
  6: 'ฟันกรามแท้ซี่ที่ 1', 7: 'ฟันกรามแท้ซี่ที่ 2', 8: 'ฟันกรามแท้ซี่ที่ 3',
};
const PRIMARY_POSITION_NAMES = {
  1: 'ฟันตัดกลางน้ำนม', 2: 'ฟันตัดข้างน้ำนม', 3: 'ฟันเขี้ยวน้ำนม',
  4: 'ฟันกรามน้ำนมซี่ที่ 1', 5: 'ฟันกรามน้ำนมซี่ที่ 2',
};
const QUADRANT_NAMES = {
  1: 'บนขวา (Q1)', 2: 'บนซ้าย (Q2)', 3: 'ล่างซ้าย (Q3)', 4: 'ล่างขวา (Q4)',
  5: 'บนขวา น้ำนม (Q5)', 6: 'บนซ้าย น้ำนม (Q6)', 7: 'ล่างซ้าย น้ำนม (Q7)', 8: 'ล่างขวา น้ำนม (Q8)',
};

const PERM_HALF = [
  { pos: 1, dx: 15, y: 44 }, { pos: 2, dx: 42, y: 51 }, { pos: 3, dx: 66, y: 66 },
  { pos: 4, dx: 84, y: 89 }, { pos: 5, dx: 96, y: 116 }, { pos: 6, dx: 104, y: 144 },
  { pos: 7, dx: 109, y: 172 }, { pos: 8, dx: 112, y: 200 },
];
const PRIM_HALF = [
  { pos: 1, dx: 19, y: 66 }, { pos: 2, dx: 52, y: 78 }, { pos: 3, dx: 78, y: 102 },
  { pos: 4, dx: 95, y: 135 }, { pos: 5, dx: 104, y: 171 },
];
const SURFACES = ['ทั้งซี่', 'M', 'O', 'D', 'B', 'L', 'I', 'F', 'P'];

const CPI_OPTIONS = [
  { value: '', label: '-- ไม่ระบุ --' },
  { value: '0', label: '0 - ปกติ' },
  { value: '1', label: '1 - เหงือกอักเสบมีเลือดออก' },
  { value: '2', label: '2 - มีหินน้ำลาย' },
  { value: '3', label: '3 - ร่องลึกปริทันต์ 4-5 มม.' },
  { value: '4', label: '4 - ร่องลึกปริทันต์ >= 6 มม.' },
  { value: '9', label: '9 - ไม่ตรวจ / ไม่มีฟัน' },
];

const CPI_FIELDS = [
  { key: 'gum', label: 'หลักที่ 1: ฟันหลังบนด้านขวา' },
  { key: 'gum2', label: 'หลักที่ 2: ฟันหน้าบน' },
  { key: 'gum3', label: 'หลักที่ 3: ฟันหลังบนด้านซ้าย' },
  { key: 'gum4', label: 'หลักที่ 4: ฟันหลังล่างด้านซ้าย' },
  { key: 'gum5', label: 'หลักที่ 5: ฟันหน้าล่าง' },
  { key: 'gum6', label: 'หลักที่ 6: ฟันหลังล่างด้านขวา' },
];

const GROUP_OPTIONS = {
  permanent: [
    { value: 'U1_L1', label: 'ทั้งปาก (U1 + L1 — 32 ซี่)' },
    { value: 'U1', label: 'ฟันบนทั้งหมด (U1 — 16 ซี่)' },
    { value: 'L1', label: 'ฟันล่างทั้งหมด (L1 — 16 ซี่)' },
    { value: 'Q1', label: 'บนขวา Q1 (11–18)' },
    { value: 'Q2', label: 'บนซ้าย Q2 (21–28)' },
    { value: 'Q3', label: 'ล่างซ้าย Q3 (31–38)' },
    { value: 'Q4', label: 'ล่างขวา Q4 (41–48)' },
  ],
  primary: [
    { value: 'PU_PL', label: 'ทั้งปากฟันน้ำนม (20 ซี่)' },
    { value: 'PU', label: 'ฟันน้ำนมบนทั้งหมด (10 ซี่)' },
    { value: 'PL', label: 'ฟันน้ำนมล่างทั้งหมด (10 ซี่)' },
    { value: 'Q5', label: 'บนขวา Q5 (51–55)' },
    { value: 'Q6', label: 'บนซ้าย Q6 (61–65)' },
    { value: 'Q7', label: 'ล่างซ้าย Q7 (71–75)' },
    { value: 'Q8', label: 'ล่างขวา Q8 (81–85)' },
  ],
};

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function isPermanentFdi(fdi) {
  const n = Number(fdi);
  return (n >= 11 && n <= 18) || (n >= 21 && n <= 28) || (n >= 31 && n <= 38) || (n >= 41 && n <= 48);
}

function isPrimaryFdi(fdi) {
  const n = Number(fdi);
  return (n >= 51 && n <= 55) || (n >= 61 && n <= 65) || (n >= 71 && n <= 75) || (n >= 81 && n <= 85);
}

function getSextantKeyForTooth(fdi) {
  const n = Number(fdi);
  if ((n >= 14 && n <= 18) || (n >= 54 && n <= 55)) return 'gum';
  if ((n >= 11 && n <= 13) || (n >= 21 && n <= 23) || (n >= 51 && n <= 53) || (n >= 61 && n <= 63)) return 'gum2';
  if ((n >= 24 && n <= 28) || (n >= 64 && n <= 65)) return 'gum3';
  if ((n >= 34 && n <= 38) || (n >= 74 && n <= 75)) return 'gum4';
  if ((n >= 31 && n <= 33) || (n >= 41 && n <= 43) || (n >= 71 && n <= 73) || (n >= 81 && n <= 83)) return 'gum5';
  if ((n >= 44 && n <= 48) || (n >= 84 && n <= 85)) return 'gum6';
  return null;
}

function getToothLabel(fdi) {
  const s = String(fdi);
  const q = Number(s[0]), p = Number(s[1]);
  const name = (q >= 5 ? PRIMARY_POSITION_NAMES[p] : TOOTH_POSITION_NAMES[p]) || 'ซี่ฟัน';
  return `ซี่ ${fdi} — ${name} ${QUADRANT_NAMES[q] || ''}`.trim();
}

function buildTeethCoords(mode) {
  const half = mode === 'primary' ? PRIM_HALF : PERM_HALF;
  const qUR = mode === 'primary' ? 5 : 1;
  const qUL = mode === 'primary' ? 6 : 2;
  const qLL = mode === 'primary' ? 7 : 3;
  const qLR = mode === 'primary' ? 8 : 4;
  const r = mode === 'primary' ? 14.5 : 12;
  const labelDist = mode === 'primary' ? 28 : 25;
  const teeth = [];
  const pushTooth = (fdi, cx, cy, centerY) => {
    const vx = cx - 180, vy = cy - centerY;
    const len = Math.hypot(vx, vy) || 1;
    teeth.push({
      fdi: String(fdi), cx, cy, r,
      lx: +(cx + (vx / len) * labelDist).toFixed(1),
      ly: +(cy + (vy / len) * labelDist).toFixed(1),
    });
  };
  for (const h of half) {
    pushTooth(qUR * 10 + h.pos, 180 - h.dx, h.y, 158);
    pushTooth(qUL * 10 + h.pos, 180 + h.dx, h.y, 158);
    pushTooth(qLR * 10 + h.pos, 180 - h.dx, 460 - h.y, 302);
    pushTooth(qLL * 10 + h.pos, 180 + h.dx, 460 - h.y, 302);
  }
  return teeth;
}

function getTeethByGroup(groupKey) {
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
  switch (groupKey) {
    case 'U1': return [...range(11, 18), ...range(21, 28)];
    case 'L1': return [...range(31, 38), ...range(41, 48)];
    case 'U1_L1': return [...range(11, 18), ...range(21, 28), ...range(31, 38), ...range(41, 48)];
    case 'Q1': return range(11, 18);
    case 'Q2': return range(21, 28);
    case 'Q3': return range(31, 38);
    case 'Q4': return range(41, 48);
    case 'PU': return [...range(51, 55), ...range(61, 65)];
    case 'PL': return [...range(71, 75), ...range(81, 85)];
    case 'PU_PL': return [...range(51, 55), ...range(61, 65), ...range(71, 75), ...range(81, 85)];
    case 'Q5': return range(51, 55);
    case 'Q6': return range(61, 65);
    case 'Q7': return range(71, 75);
    case 'Q8': return range(81, 85);
    default: return [];
  }
}

export function buildVisitDrugDentalRows(items = []) {
  const rows = [];
  const seen = new Set();
  for (const it of items) {
    const dentcode = String(it.code || '').trim().slice(0, 24);
    if (!dentcode) continue;
    for (const d of (it.details || [])) {
      const rawTooth = String(d.tooth || '').trim().toUpperCase();
      const areas = rawTooth === 'U1+L1' ? ['U1', 'L1'] : [rawTooth.slice(0, 2)];
      const rawSurf = String(d.surface || '').trim();
      const surface = (rawSurf === 'ทั้งซี่' || rawSurf === '-') ? '' : rawSurf.replace(/[^A-Za-z0-9]/g, '').slice(0, 5);
      const comment = String(d.note || '').trim().slice(0, 300);
      for (const tootharea of areas) {
        if (!tootharea) continue;
        const key = dentcode + '|' + tootharea;
        if (seen.has(key)) continue;
        seen.add(key);
        rows.push({ dentcode, tootharea, surface, comment });
      }
    }
  }
  return rows;
}

export function createInitialDentalCheck(defaultProvider = '') {
  return {
    enabled: false,
    gumstatus: '0',
    tartar: '0',
    needfluoride: '2',
    needscaling: '2',
    toothmilk: '',
    toothmilkcorrupt: '',
    dfilling: '',
    dextract: '',
    dfillingneed: '',
    toothpermanent: '',
    toothpermanentcorrupt: '',
    pfilling: '',
    pextract: '',
    pfillingneed: '',
    needsealant: '',
    needpextract: '',
    needdextract: '',
    permanentperma: '',
    permanentprost: '',
    prosthesisprost: '',
    nprosthesis: '4',
    gum: '',
    gum2: '',
    gum3: '',
    gum4: '',
    gum5: '',
    gum6: '',
    memorec: '',
    provider: defaultProvider,
  };
}

function injectStyles() {
  const existing = document.getElementById(DENTAL_STYLE_ID);
  if (existing) existing.remove();
  const style = document.createElement('style');
  style.id = DENTAL_STYLE_ID;
  style.textContent = `
    .mhs-dent, .mhs-dent * { box-sizing: border-box; }
    .mhs-dent { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Sarabun", sans-serif; color: #0f172a; width: 100%; max-width: 100%; overflow-x: hidden; }
    .mhs-dent-grid { display: grid; grid-template-columns: 365px minmax(0, 1fr); gap: 14px; align-items: start; width: 100%; }
    .mhs-dent-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 14px; box-shadow: 0 2px 10px rgba(15, 23, 42, .04); min-width: 0; width: 100%; max-width: 100%; }
    .mhs-dent-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
    .mhs-dent-title { font-size: 15px; font-weight: 700; color: #0f172a; }
    .mhs-dent-sub { font-size: 12px; color: #64748b; }
    .mhs-dent-seg { display: inline-flex; background: #f1f5f9; border-radius: 10px; padding: 3px; gap: 3px; margin: 8px 0; }
    .mhs-dent-seg button { border: 0; background: transparent; padding: 7px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; color: #475569; cursor: pointer; touch-action: manipulation; }
    .mhs-dent-seg button.active { background: #007AFF; color: #fff; box-shadow: 0 1px 4px rgba(0, 122, 255, .32); }
    .mhs-dent-scaling { display: flex; align-items: flex-start; gap: 8px; padding: 9px 10px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 13px; cursor: pointer; }
    .mhs-dent-tools { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 4px; }
    .mhs-tool-pill { display: inline-flex; align-items: center; gap: 5px; border: 1.5px solid #cbd5e1; background: #fff; color: #334155; border-radius: 999px; padding: 5px 10px; font-size: 12px; font-weight: 700; cursor: pointer; touch-action: manipulation; transition: .12s; }
    .mhs-tool-pill.active { border-color: #007AFF; background: #eff6ff; color: #0051cc; box-shadow: 0 1px 4px rgba(0, 122, 255, .2); }
    .mhs-dent-summary { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 8px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 11.5px; color: #334155; }
    .mhs-sum-chip { background: #fff; border: 1px solid #e2e8f0; border-radius: 999px; padding: 2px 8px; font-weight: 600; }
    .mhs-dent-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; width: 100%; }
    .mhs-dent-btn { border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 9px; padding: 7px 11px; font-size: 12.5px; font-weight: 600; cursor: pointer; touch-action: manipulation; white-space: nowrap; }
    .mhs-dent-btn:hover { background: #f1f5f9; }
    .mhs-dent-btn:disabled { opacity: .45; cursor: not-allowed; }
    .mhs-dent-btn.primary { background: #007AFF; border-color: #007AFF; color: #fff; }
    .mhs-dent-btn.danger { background: #fef2f2; border-color: #fecaca; color: #b91c1c; }
    .mhs-dent-select, .mhs-dent-input { border: 1px solid #cbd5e1; border-radius: 9px; padding: 7px 9px; font-size: 13px; background: #fff; color: #0f172a; max-width: 100%; min-width: 0; }
    .mhs-w-search { width: 185px; }
    .mhs-w-flex { flex: 1 1 180px; min-width: 0; }
    .mhs-w-num { width: 64px; }
    .mhs-w-staff { width: 110px; }
    .mhs-w-full { width: 100%; }
    .mhs-dent-svg { width: 100%; max-width: 335px; height: auto; display: block; margin: 4px auto 2px; user-select: none; touch-action: manipulation; }
    .mhs-tooth { cursor: pointer; -webkit-tap-highlight-color: transparent; }
    .mhs-tooth:hover circle { stroke: #007AFF; stroke-width: 2.6; }
    .mhs-dent-legend { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 11.5px; color: #475569; margin-top: 6px; justify-content: center; }
    .mhs-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 4px; vertical-align: middle; border: 1px solid rgba(15,23,42,.25); flex-shrink: 0; }
    .mhs-dent-table-wrap { width: 100%; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid #e2e8f0; border-radius: 10px; margin-top: 8px; }
    .mhs-dent-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    .mhs-dent-table th { background: #f8fafc; color: #334155; font-weight: 700; text-align: left; padding: 7px 8px; border-bottom: 1px solid #e2e8f0; white-space: nowrap; }
    .mhs-dent-table td { padding: 6px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    .mhs-dent-table tr.active-row { background: #e0f2fe; }
    .mhs-dent-table tbody tr { cursor: pointer; }
    .mhs-dent-badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #e0f2fe; color: #0369a1; }
    .mhs-dent-badge.warn { background: #fef3c7; color: #92400e; }
    .mhs-dent-badge.auto { background: #dcfce7; color: #166534; }
    .mhs-dent-section { margin-top: 14px; padding-top: 12px; border-top: 1px dashed #cbd5e1; }
    .mhs-chk-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
    .mhs-chk-grid-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
    .mhs-chk-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
    .mhs-chk-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .mhs-chk-field label { font-size: 11.5px; font-weight: 600; color: #475569; line-height: 1.25; }
    .mhs-chk-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; margin-top: 8px; }

    @media (max-width: 1024px) {
      .mhs-dent-grid { grid-template-columns: minmax(0, 1fr); }
      .mhs-chk-grid, .mhs-chk-grid-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }

    @media (max-width: 640px) {
      .mhs-dent-grid { gap: 10px; }
      .mhs-dent-card { padding: 12px; border-radius: 14px; }
      .mhs-dent-seg { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
      .mhs-dent-seg button { padding: 9px 8px; font-size: 14px; }
      .mhs-dent-tools { gap: 6px; }
      .mhs-tool-pill { padding: 7px 10px; font-size: 13px; }
      .mhs-dent-svg { max-width: min(100%, 305px); }
      .mhs-dent-row { gap: 8px; }
      .mhs-w-search, .mhs-w-flex { width: 100%; flex: 1 1 100%; }
      .mhs-dent-row .mhs-dent-btn { flex: 1 1 auto; min-height: 40px; font-size: 14px; text-align: center; }
      .mhs-dent-select, .mhs-dent-input { font-size: 16px; min-height: 40px; width: 100%; }
      .mhs-w-num, .mhs-w-staff { width: 100%; }
      .mhs-chk-grid, .mhs-chk-grid-5, .mhs-chk-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }

      .mhs-dent-table-wrap { border: 0; background: transparent; overflow: visible; }
      .mhs-dent-table, .mhs-dent-table tbody { display: block; width: 100%; }
      .mhs-dent-table thead { display: none; }
      .mhs-dent-table tbody tr {
        display: grid; grid-template-columns: 1fr 1fr; gap: 8px;
        background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; margin-bottom: 8px;
      }
      .mhs-dent-table tbody tr.active-row { background: #e0f2fe; border-color: #38bdf8; }
      .mhs-dent-table tbody tr.mhs-dent-empty { display: block; background: #f8fafc; }
      .mhs-dent-table tbody tr.mhs-dent-empty td { display: block; width: 100%; padding: 10px 6px; border: 0; }
      .mhs-dent-table tbody tr.mhs-dent-empty td::before { content: none; }
      .mhs-dent-table td { display: flex; flex-direction: column; gap: 4px; padding: 0; border: 0; min-width: 0; font-size: 13.5px; }
      .mhs-dent-table td.mhs-span-2 { grid-column: 1 / -1; }
      .mhs-dent-table td::before { content: attr(data-label); font-size: 11px; font-weight: 700; color: #64748b; }
      .mhs-dent-table td[data-inline="1"] { flex-direction: row; align-items: center; justify-content: space-between; }
      .mhs-dent-table td input[type="checkbox"] { width: 20px; height: 20px; min-height: 20px; }
    }
  `;
  document.head.appendChild(style);
}

export function createInitialDentalState(defaultDentist = '') {
  return {
    chartMode: 'permanent',
    paintTool: 'proc', // 'proc' | 'decay' | 'filled' | 'missing' | 'need_extract' | 'need_sealant' | 'clear'
    toothStatus: {},   // { '18': 'decay', '26': 'filled', ... }
    manualCheckFields: {},
    dentalCheckManualOff: false,
    fullMouthScaling: false,
    groupChoice: 'U1_L1',
    selectedTeeth: [],
    items: [],
    activeItemIndex: -1,
    activeDetailIndex: -1,
    opdDiags: [],
    procSearch: '',
    pickerProcCode: '',
    icdSearch: '',
    pickerIcdCode: '',
    defaultDentist,
    dentalCheck: createInitialDentalCheck(defaultDentist),
  };
}

export function mountDentalTab(container, options = {}) {
  injectStyles();

  const state = options.externalState || createInitialDentalState(options.defaultDentist || '');
  if (!state.dentalCheck) state.dentalCheck = createInitialDentalCheck(options.defaultDentist || '');
  if (!state.toothStatus) state.toothStatus = {};
  if (!state.paintTool) state.paintTool = 'proc';
  if (!state.manualCheckFields) state.manualCheckFields = {};

  let procedures = (options.procedures && options.procedures.length ? options.procedures : DEFAULT_DENTAL_PROCEDURES);
  let icd10List = (options.icd10List && options.icd10List.length ? options.icd10List : DEFAULT_DENTAL_ICD10)
    .filter((i) => DENTAL_ICD10_REGEX.test(String(i.code || '').trim()));

  if (!state.pickerProcCode && procedures[0]) state.pickerProcCode = procedures[0].code;
  if (!state.pickerIcdCode && icd10List[0]) state.pickerIcdCode = icd10List[0].code;

  const selectedSet = new Set(state.selectedTeeth || []);
  const syncSelected = () => { state.selectedTeeth = Array.from(selectedSet); };

  // คำนวณค่าทุกช่องของ visitdentalcheck อัตโนมัติจากแผนผังฟัน + หัตถการ + รหัสโรค
  function recalcDentalCheckFromChart(forceAll = false) {
    if (forceAll) state.manualCheckFields = {};
    const ck = state.dentalCheck;
    const manual = state.manualCheckFields;
    const setAuto = (key, val) => {
      if (forceAll || !manual[key]) ck[key] = val;
    };

    const pDecay = new Set(), pFilled = new Set(), pMissing = new Set(), pNeedExt = new Set(), pSealant = new Set();
    const dDecay = new Set(), dFilled = new Set(), dMissing = new Set(), dNeedExt = new Set();
    const scalingSextants = new Set();
    const gumSextants = new Set();

    let hasScaling = Boolean(state.fullMouthScaling);
    let hasFluoride = false;
    let hasGumIssue = false;
    let hasPermTouch = false;
    let hasPrimTouch = false;

    const addToBucket = (fdi, kind) => {
      const s = String(fdi || '').trim();
      if (isPermanentFdi(s)) {
        hasPermTouch = true;
        if (kind === 'decay') pDecay.add(s);
        else if (kind === 'filled') pFilled.add(s);
        else if (kind === 'missing') pMissing.add(s);
        else if (kind === 'need_extract') pNeedExt.add(s);
        else if (kind === 'need_sealant') pSealant.add(s);
      } else if (isPrimaryFdi(s)) {
        hasPrimTouch = true;
        if (kind === 'decay') dDecay.add(s);
        else if (kind === 'filled') dFilled.add(s);
        else if (kind === 'missing') dMissing.add(s);
        else if (kind === 'need_extract') dNeedExt.add(s);
        else if (kind === 'need_sealant') pSealant.add(s);
      }
    };

    // 1. จากการแตะสถานะซี่ฟันบนแผนผัง (ผุ / อุดแล้ว / ถอน-หลุด / ต้องถอน / เคลือบหลุมฯ)
    for (const [fdi, st] of Object.entries(state.toothStatus || {})) {
      if (st) addToBucket(fdi, st);
    }

    // 2. จากรายการหัตถการ + ซี่ฟันที่เลือก + โรคของซี่ฟัน
    const procMemoParts = [];
    for (const it of (state.items || [])) {
      const name = String(it.name || '');
      const code = String(it.code || '');
      const isScalingProc = /ขูด|หินปูน|scaling|prophylaxis/i.test(name) || code === '2387010' || code === '2387020';
      const isFluorideProc = /ฟลูออไรด์|fluoride/i.test(name) || code === '2377020';
      const isSealantProc = /เคลือบหลุม|sealant/i.test(name) || code === '2377010';
      const isFillingProc = /อุดฟัน|อมัลกัม|วัสดุสีเหมือนฟัน|filling|composite/i.test(name);
      const isExtractProc = /ถอนฟัน|ผ่าฟันคุด|extract/i.test(name);
      const isGumProc = /เหงือก|ปริทันต์|gingiv|perio/i.test(name);

      if (isScalingProc) hasScaling = true;
      if (isFluorideProc) hasFluoride = true;
      if (isGumProc) hasGumIssue = true;

      const teethInItem = [];
      for (const d of (it.details || [])) {
        const t = String(d.tooth || '').trim().toUpperCase();
        if (!t) continue;
        teethInItem.push(t);
        if (t === 'U1+L1') {
          if (isScalingProc) ['gum', 'gum2', 'gum3', 'gum4', 'gum5', 'gum6'].forEach((k) => scalingSextants.add(k));
          if (state.chartMode === 'primary') hasPrimTouch = true;
          else hasPermTouch = true;
        } else {
          if (isPermanentFdi(t)) hasPermTouch = true;
          if (isPrimaryFdi(t)) hasPrimTouch = true;
          const sx = getSextantKeyForTooth(t);
          if (sx && isScalingProc) scalingSextants.add(sx);
          if (sx && isGumProc) gumSextants.add(sx);
          if (isFillingProc) addToBucket(t, 'filled');
          if (isExtractProc) addToBucket(t, 'missing');
          if (isSealantProc) addToBucket(t, 'need_sealant');

          const dc = String(d.diagCode || '').toUpperCase();
          if (dc.startsWith('K02')) addToBucket(t, 'decay');
          if (dc === 'K03.6') { hasScaling = true; if (sx) scalingSextants.add(sx); }
          if (dc.startsWith('K05')) { hasGumIssue = true; if (sx) gumSextants.add(sx); }
          if (dc === 'K08.3') addToBucket(t, 'need_extract');
        }
      }
      if (teethInItem.length > 0) {
        procMemoParts.push(`${name}(${teethInItem.join(',')})`);
      }
    }

    // 3. จากรหัสวินิจฉัย OPD
    for (const dx of (state.opdDiags || [])) {
      const c = String(dx.code || '').toUpperCase();
      if (c === 'K03.6') hasScaling = true;
      if (c.startsWith('K05')) hasGumIssue = true;
    }

    const hasAnyChartData =
      Object.keys(state.toothStatus || {}).length > 0 ||
      (state.items && state.items.length > 0) ||
      (state.opdDiags && state.opdDiags.length > 0);

    if (!state.dentalCheckManualOff && hasAnyChartData) {
      ck.enabled = true;
    }

    // ตั้งค่าฟันแท้
    const usePerm = hasPermTouch || (hasAnyChartData && state.chartMode === 'permanent');
    if (usePerm) {
      setAuto('toothpermanent', String(Math.max(0, 32 - pMissing.size)));
      setAuto('toothpermanentcorrupt', String(pDecay.size));
      setAuto('pfilling', String(pFilled.size));
      setAuto('pextract', String(pMissing.size));
      setAuto('pfillingneed', String(pDecay.size));
      setAuto('needpextract', String(pNeedExt.size));
      setAuto('needsealant', String(pSealant.size));

      // นับคู่สบฟันแท้กับฟันแท้ (11-18 คู่กับ 41-48 และ 21-28 คู่กับ 31-38 = สูงสุด 16 คู่)
      let pairs = 0;
      for (let pos = 1; pos <= 8; pos++) {
        if (!pMissing.has('1' + pos) && !pMissing.has('4' + pos)) pairs++;
        if (!pMissing.has('2' + pos) && !pMissing.has('3' + pos)) pairs++;
      }
      setAuto('permanentperma', String(pairs));
    }

    // ตั้งค่าฟันน้ำนม
    const usePrim = hasPrimTouch || (hasAnyChartData && state.chartMode === 'primary');
    if (usePrim) {
      setAuto('toothmilk', String(Math.max(0, 20 - dMissing.size)));
      setAuto('toothmilkcorrupt', String(dDecay.size));
      setAuto('dfilling', String(dFilled.size));
      setAuto('dextract', String(dMissing.size));
      setAuto('dfillingneed', String(dDecay.size));
      setAuto('needdextract', String(dNeedExt.size));
    }

    // ตั้งค่าเหงือก / หินน้ำลาย / ฟลูออไรด์ / CPI 6 หลัก
    setAuto('gumstatus', hasGumIssue ? '1' : '0');
    setAuto('tartar', hasScaling ? '1' : '0');
    setAuto('needscaling', hasScaling ? '1' : '2');
    setAuto('needfluoride', hasFluoride ? '1' : '2');

    if (hasScaling || hasGumIssue) {
      const allSextants = ['gum', 'gum2', 'gum3', 'gum4', 'gum5', 'gum6'];
      for (const sx of allSextants) {
        if (scalingSextants.has(sx) || (hasScaling && scalingSextants.size === 0)) {
          setAuto(sx, '2');
        } else if (gumSextants.has(sx) || (hasGumIssue && gumSextants.size === 0)) {
          setAuto(sx, '1');
        } else {
          setAuto(sx, '0');
        }
      }
    }

    // สรุปข้อความลงบันทึกเพิ่มเติม (memorec)
    const memoParts = [];
    const joinSorted = (setA, setB) => [...setA, ...setB].sort((a, b) => Number(a) - Number(b)).join(',');
    const sDecay = joinSorted(pDecay, dDecay);
    const sFilled = joinSorted(pFilled, dFilled);
    const sMissing = joinSorted(pMissing, dMissing);
    const sNeedExt = joinSorted(pNeedExt, dNeedExt);
    const sSeal = [...pSealant].sort((a, b) => Number(a) - Number(b)).join(',');

    if (sDecay) memoParts.push('ผุ: ' + sDecay);
    if (sFilled) memoParts.push('อุด: ' + sFilled);
    if (sMissing) memoParts.push('ถอน/หลุด: ' + sMissing);
    if (sNeedExt) memoParts.push('ต้องถอน/ราก: ' + sNeedExt);
    if (sSeal) memoParts.push('เคลือบหลุมฯ: ' + sSeal);
    if (procMemoParts.length) memoParts.push('บริการ: ' + procMemoParts.join('; '));

    if (memoParts.length > 0 || forceAll) {
      setAuto('memorec', memoParts.join(' | ').slice(0, 500));
    }
  }

  function getPayload() {
    return {
      visitNo: options.visitNo || '',
      chartMode: state.chartMode,
      fullMouthScaling: state.fullMouthScaling,
      items: state.items,
      opdDiags: state.opdDiags,
      visitDrugDental: buildVisitDrugDentalRows(state.items),
      dentalCheck: state.dentalCheck,
    };
  }

  function notifyChange(skipRecalc = false) {
    syncSelected();
    if (!skipRecalc) recalcDentalCheckFromChart(false);
    if (typeof options.onChange === 'function') options.onChange(getPayload());
  }

  function getRecordedTeethSet() {
    const set = new Set();
    for (const it of state.items) {
      for (const d of (it.details || [])) {
        if (d.tooth === 'U1+L1') {
          getTeethByGroup(state.chartMode === 'primary' ? 'PU_PL' : 'U1_L1').forEach((t) => set.add(t));
        } else if (d.tooth) {
          set.add(String(d.tooth));
        }
      }
    }
    return set;
  }

  function filteredProcs() {
    const q = (state.procSearch || '').trim().toLowerCase();
    if (!q) return procedures;
    return procedures.filter((p) => String(p.code).toLowerCase().includes(q) || String(p.name).toLowerCase().includes(q));
  }

  function filteredIcd10() {
    const q = (state.icdSearch || '').trim().toLowerCase();
    if (!q) return icd10List;
    return icd10List.filter((i) => String(i.code).toLowerCase().includes(q) || String(i.name).toLowerCase().includes(q));
  }

  function ensureActiveItem() {
    if (state.activeItemIndex >= 0 && state.items[state.activeItemIndex]) {
      return state.items[state.activeItemIndex];
    }
    const list = filteredProcs();
    const p = list.find((x) => x.code === state.pickerProcCode) || list[0] || procedures[0];
    if (!p) return null;
    state.items.push({
      id: Date.now() + Math.random(),
      code: p.code, name: p.name, qty: 1,
      price: Number(p.price || 0), costprice: Number(p.costprice || 0),
      dentist: options.defaultDentist || state.defaultDentist || '', assistant: '',
      details: [],
    });
    state.activeItemIndex = state.items.length - 1;
    return state.items[state.activeItemIndex];
  }

  function addToothToActiveItem(fdi) {
    const item = ensureActiveItem();
    if (!item) return;
    const exists = item.details.find((d) => String(d.tooth) === String(fdi));
    if (exists) {
      selectedSet.delete(String(fdi));
      item.details = item.details.filter((d) => String(d.tooth) !== String(fdi));
    } else {
      item.details.push({ tooth: String(fdi), surface: 'ทั้งซี่', note: '', diagCode: '' });
      selectedSet.add(String(fdi));
    }
    state.activeDetailIndex = item.details.length - 1;
    notifyChange();
  }

  function applyPaintToTooth(fdi) {
    const s = String(fdi);
    const tool = state.paintTool || 'proc';
    if (tool === 'proc') {
      addToothToActiveItem(s);
      return;
    }
    if (tool === 'clear') {
      delete state.toothStatus[s];
      notifyChange();
      return;
    }
    if (state.toothStatus[s] === tool) {
      delete state.toothStatus[s];
    } else {
      state.toothStatus[s] = tool;
    }
    notifyChange();
  }

  function applyFullMouthScaling(checked) {
    state.fullMouthScaling = checked;
    if (checked) {
      const p = procedures.find((x) => x.fullMouth || /scaling|ขูด.*หินปูน|prophylaxis/i.test(x.name)) || procedures[0];
      let idx = state.items.findIndex((it) => it.code === p.code);
      if (idx === -1) {
        state.items.push({
          id: Date.now() + Math.random(),
          code: p.code, name: p.name, qty: 1,
          price: Number(p.price || 0), costprice: Number(p.costprice || 0),
          dentist: options.defaultDentist || state.defaultDentist || '', assistant: '',
          details: [{ tooth: 'U1+L1', surface: 'ทั้งซี่', note: 'ขูดหินปูนทั้งปาก (Upper U1 + Lower L1)', diagCode: 'K03.6' }],
        });
        idx = state.items.length - 1;
      } else if (!state.items[idx].details.some((d) => d.tooth === 'U1+L1')) {
        state.items[idx].details.push({ tooth: 'U1+L1', surface: 'ทั้งซี่', note: 'ขูดหินปูนทั้งปาก (Upper U1 + Lower L1)', diagCode: 'K03.6' });
      }
      state.activeItemIndex = idx;
    }
    notifyChange();
  }

  function renderSvgChart() {
    const isPrim = state.chartMode === 'primary';
    const coords = buildTeethCoords(state.chartMode);
    const recorded = getRecordedTeethSet();
    const gumColor = isPrim ? '#38bdf8' : '#e11d48';
    const gumBg = isPrim ? '#e0f2fe' : '#ffe4e6';
    const upperPath = isPrim
      ? 'M 76 173 C 82 104, 116 66, 180 66 C 244 66, 278 104, 284 173'
      : 'M 68 202 C 74 96, 110 44, 180 44 C 250 44, 286 96, 292 202';
    const lowerPath = isPrim
      ? 'M 76 287 C 82 356, 116 394, 180 394 C 244 394, 278 356, 284 287'
      : 'M 68 258 C 74 364, 110 416, 180 416 C 250 416, 286 364, 292 258';

    const teethNodes = coords.map((t) => {
      const st = state.toothStatus[t.fdi];
      const stCfg = st ? STATUS_STYLE[st] : null;
      const isRec = recorded.has(t.fdi);
      const isSel = selectedSet.has(t.fdi);

      let fill = '#ffffff', textFill = '#0f172a', stroke = '#64748b', strokeW = '1.6';
      if (stCfg) {
        fill = stCfg.fill;
        textFill = stCfg.text;
        stroke = isRec ? '#059669' : stCfg.stroke;
        strokeW = isRec ? '2.8' : '1.8';
      } else if (isRec) {
        fill = '#10b981';
        textFill = '#ffffff';
        stroke = '#047857';
      } else if (isSel) {
        fill = '#f59e0b';
        textFill = '#ffffff';
        stroke = '#b45309';
      }

      const slash = st === 'missing'
        ? `<line x1="${t.cx - 8}" y1="${t.cy - 8}" x2="${t.cx + 8}" y2="${t.cy + 8}" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />`
        : '';

      const tip = getToothLabel(t.fdi) + (stCfg ? ` [${stCfg.label}]` : '') + (isRec ? ' [มีหัตถการ]' : '');
      return `
        <g class="mhs-tooth" data-action="toggle-tooth" data-fdi="${t.fdi}">
          <title>${esc(tip)}</title>
          <text x="${t.lx}" y="${t.ly}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="#1e293b">${t.fdi}</text>
          <circle cx="${t.cx}" cy="${t.cy}" r="${t.r}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" />
          ${slash}
          <text x="${t.cx}" y="${t.cy}" text-anchor="middle" dominant-baseline="central" font-size="${isPrim ? 10 : 9.2}" font-weight="700" fill="${textFill}">${t.fdi}</text>
        </g>`;
    }).join('');

    return `
      <svg class="mhs-dent-svg" viewBox="0 0 360 460">
        <path d="${upperPath}" fill="${gumBg}" stroke="${gumColor}" stroke-width="${isPrim ? 44 : 36}" stroke-linecap="round" stroke-linejoin="round" opacity="0.72" />
        <path d="${lowerPath}" fill="${gumBg}" stroke="${gumColor}" stroke-width="${isPrim ? 44 : 36}" stroke-linecap="round" stroke-linejoin="round" opacity="0.72" />
        <text x="180" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="${isPrim ? '#0369a1' : '#9f1239'}">ฟันบน (Upper)</text>
        <text x="180" y="328" text-anchor="middle" font-size="11" font-weight="700" fill="${isPrim ? '#0369a1' : '#9f1239'}">ฟันล่าง (Lower)</text>
        <line x1="28" y1="230" x2="332" y2="230" stroke="#e2e8f0" stroke-dasharray="4 4" />
        <text x="112" y="234" text-anchor="middle" font-size="10.5" font-weight="700" fill="#64748b">ขวา (R)</text>
        <text x="248" y="234" text-anchor="middle" font-size="10.5" font-weight="700" fill="#64748b">ซ้าย (L)</text>
        ${teethNodes}
      </svg>`;
  }

  function render() {
    const activeItem = (state.activeItemIndex >= 0 && state.items[state.activeItemIndex]) || null;
    const groups = GROUP_OPTIONS[state.chartMode];
    if (!groups.some((g) => g.value === state.groupChoice)) state.groupChoice = groups[0].value;
    const procList = filteredProcs();
    const icdFiltered = filteredIcd10();
    const ck = state.dentalCheck;
    const activeToolObj = PAINT_TOOLS.find((t) => t.id === state.paintTool) || PAINT_TOOLS[0];

    const numField = (key, label, max = 32) => `
      <div class="mhs-chk-field">
        <label>${label}</label>
        <input class="mhs-dent-input mhs-w-full" type="number" min="0" max="${max}" inputmode="numeric" value="${esc(ck[key])}" placeholder="0" data-action="edit-check" data-field="${key}" />
      </div>`;

    const isPrim = state.chartMode === 'primary';
    const sumTotal = isPrim ? (ck.toothmilk || '20') : (ck.toothpermanent || '32');
    const sumDecay = isPrim ? (ck.toothmilkcorrupt || '0') : (ck.toothpermanentcorrupt || '0');
    const sumFill = isPrim ? (ck.dfilling || '0') : (ck.pfilling || '0');
    const sumExt = isPrim ? (ck.dextract || '0') : (ck.pextract || '0');

    container.innerHTML = `
      <div class="mhs-dent">
        <div class="mhs-dent-grid">
          <div class="mhs-dent-card">
            <div class="mhs-dent-head">
              <div>
                <div class="mhs-dent-title">🦷 แผนผังฟัน (แตะซี่ฟัน → กรอกด้านล่างอัตโนมัติ)</div>
                <div class="mhs-dent-sub">${isPrim ? 'รูปฟันน้ำนม (20 ซี่)' : 'รูปฟันแท้ (32 ซี่)'}</div>
              </div>
              <button type="button" class="mhs-dent-btn" data-action="clear-all-status">ล้างผัง</button>
            </div>

            <label class="mhs-dent-scaling">
              <input type="checkbox" data-action="toggle-scaling" ${state.fullMouthScaling ? 'checked' : ''} style="margin-top:2px" />
              <span>
                <strong>ให้บริการขูดหินปูนทั้งปาก (Full Mouth Scaling)</strong><br />
                <span class="mhs-dent-sub">เพิ่ม U1+L1 + ติ๊กพบหินน้ำลาย/จำเป็นต้องขูดอัตโนมัติ</span>
              </span>
            </label>

            <div class="mhs-dent-seg">
              <button type="button" class="${!isPrim ? 'active' : ''}" data-action="mode-perm">ฟันแท้ (32)</button>
              <button type="button" class="${isPrim ? 'active' : ''}" data-action="mode-prim">ฟันน้ำนม (20)</button>
            </div>

            <div style="font-size:12px;font-weight:700;color:#334155;margin-top:4px;">เลือกโหมดแล้วแตะซี่ฟัน: <span style="color:#007AFF;font-weight:600;">${esc(activeToolObj.desc)}</span></div>
            <div class="mhs-dent-tools">
              ${PAINT_TOOLS.map((tool) => `
                <button type="button" class="mhs-tool-pill ${state.paintTool === tool.id ? 'active' : ''}" data-action="set-tool" data-tool="${tool.id}">
                  <span class="mhs-dot" style="background:${tool.dot};margin:0"></span>${esc(tool.label)}
                </button>`).join('')}
            </div>

            <div class="mhs-dent-row">
              <select class="mhs-dent-select mhs-w-flex" data-action="select-group">
                ${groups.map((g) => `<option value="${g.value}" ${g.value === state.groupChoice ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
              </select>
              <button type="button" class="mhs-dent-btn primary" data-action="add-group">+ ใช้กับทั้งกลุ่ม</button>
            </div>

            ${renderSvgChart()}

            <div class="mhs-dent-summary">
              <span class="mhs-sum-chip">ฟันที่มี: <strong>${esc(sumTotal)}</strong></span>
              <span class="mhs-sum-chip" style="color:#b91c1c;">ผุ: <strong>${esc(sumDecay)}</strong></span>
              <span class="mhs-sum-chip" style="color:#1d4ed8;">อุด: <strong>${esc(sumFill)}</strong></span>
              <span class="mhs-sum-chip" style="color:#334155;">ถอน/หลุด: <strong>${esc(sumExt)}</strong></span>
              ${!isPrim && ck.permanentperma !== '' ? `<span class="mhs-sum-chip" style="color:#047857;">คู่สบ: <strong>${esc(ck.permanentperma)}</strong></span>` : ''}
            </div>
          </div>

          <div class="mhs-dent-card">
            <div class="mhs-dent-head">
              <div>
                <div class="mhs-dent-title">บันทึกรายการบริการทันตกรรม</div>
                <div class="mhs-dent-sub">ผู้รับบริการ: <strong>${esc(options.patientLabel || '-')}</strong> · กดปุ่ม "บันทึก" ด้านบนเพื่อส่งเข้า JHCIS</div>
              </div>
            </div>

            <div class="mhs-dent-row">
              <input class="mhs-dent-input mhs-w-search" type="text" data-action="search-proc" placeholder="ค้นหาหัตถการทันตฯ (cdrug)..." value="${esc(state.procSearch)}" />
              <select class="mhs-dent-select mhs-w-flex" data-action="pick-proc">
                ${procList.map((p) => `<option value="${esc(p.code)}" ${p.code === state.pickerProcCode ? 'selected' : ''}>[${esc(p.code)}] ${esc(p.name)} (${Number(p.price || 0)} บ.)</option>`).join('')}
              </select>
              <button type="button" class="mhs-dent-btn primary" data-action="add-proc">+ เพิ่มรายการ</button>
              <button type="button" class="mhs-dent-btn danger" data-action="del-proc" ${activeItem ? '' : 'disabled'}>ลบรายการ</button>
            </div>

            <div class="mhs-dent-table-wrap">
              <table class="mhs-dent-table">
                <thead>
                  <tr><th>รหัส</th><th>รายการทันตกรรม</th><th style="width:68px">จำนวน</th><th style="width:80px">ราคา</th><th>ทันตแพทย์</th><th>ผู้ช่วยฯ</th></tr>
                </thead>
                <tbody>
                  ${state.items.length === 0
                    ? `<tr class="mhs-dent-empty"><td colspan="6" style="text-align:center;color:#64748b;padding:14px">เลือกหัตถการแล้วกด "+ เพิ่มรายการ" หรือแตะซี่ฟันด้านบนได้เลย</td></tr>`
                    : state.items.map((it, idx) => `
                      <tr class="${idx === state.activeItemIndex ? 'active-row' : ''}" data-action="select-item" data-idx="${idx}">
                        <td class="mhs-span-2" data-label="รหัส / หัตถการ"><strong>${esc(it.code)}</strong></td>
                        <td class="mhs-span-2" data-label="รายการทันตกรรม">${esc(it.name)} <span class="mhs-dent-badge">${(it.details || []).length} จุด</span></td>
                        <td data-label="จำนวน"><input class="mhs-dent-input mhs-w-num" type="number" min="1" value="${esc(it.qty)}" data-action="edit-item" data-idx="${idx}" data-field="qty" /></td>
                        <td data-label="ราคา (บาท)"><input class="mhs-dent-input mhs-w-num" type="number" min="0" value="${esc(it.price)}" data-action="edit-item" data-idx="${idx}" data-field="price" /></td>
                        <td data-label="ทันตแพทย์"><input class="mhs-dent-input mhs-w-staff" type="text" placeholder="ผู้ให้บริการ" value="${esc(it.dentist)}" data-action="edit-item" data-idx="${idx}" data-field="dentist" /></td>
                        <td data-label="ผู้ช่วยฯ"><input class="mhs-dent-input mhs-w-staff" type="text" placeholder="ผู้ช่วยฯ" value="${esc(it.assistant)}" data-action="edit-item" data-idx="${idx}" data-field="assistant" /></td>
                      </tr>`).join('')}
                </tbody>
              </table>
            </div>

            <div class="mhs-dent-section">
              <div class="mhs-dent-head" style="margin-bottom:6px">
                <div class="mhs-dent-title" style="font-size:13.5px">รายละเอียดซี่ฟัน (visitdrugdental)${activeItem ? `: ${esc(activeItem.name)}` : ''}</div>
                <div class="mhs-dent-row" style="margin:0;width:auto">
                  <button type="button" class="mhs-dent-btn" data-action="add-fullmouth">U1+L1 ทั้งปาก</button>
                  <button type="button" class="mhs-dent-btn danger" data-action="del-detail" ${activeItem && state.activeDetailIndex >= 0 ? '' : 'disabled'}>ลบซี่ที่เลือก</button>
                </div>
              </div>
              <div class="mhs-dent-table-wrap">
                <table class="mhs-dent-table">
                  <thead>
                    <tr><th style="width:76px">#tooth</th><th style="width:104px">surface</th><th>บันทึกเพิ่มเติม</th><th style="width:165px">โรคของซี่ฟัน (K00–K14.99)</th></tr>
                  </thead>
                  <tbody>
                    ${!activeItem || (activeItem.details || []).length === 0
                      ? `<tr class="mhs-dent-empty"><td colspan="4" style="text-align:center;color:#64748b;padding:12px">แตะซี่ฟันบนแผนผัง (โหมดหัตถการ) เพื่อเพิ่มรายละเอียดทันที</td></tr>`
                      : activeItem.details.map((d, di) => `
                        <tr class="${di === state.activeDetailIndex ? 'active-row' : ''}" data-action="select-detail" data-didx="${di}">
                          <td data-label="ซี่ฟัน (#tooth)"><strong>${esc(d.tooth)}</strong></td>
                          <td data-label="ด้านฟัน (surface)">
                            <select class="mhs-dent-select mhs-w-full" data-action="edit-detail" data-didx="${di}" data-field="surface">
                              ${SURFACES.map((s) => `<option value="${s}" ${d.surface === s ? 'selected' : ''}>${s}</option>`).join('')}
                            </select>
                          </td>
                          <td class="mhs-span-2" data-label="บันทึกเพิ่มเติม"><input class="mhs-dent-input mhs-w-full" type="text" placeholder="บันทึกเพิ่มเติม" value="${esc(d.note)}" data-action="edit-detail" data-didx="${di}" data-field="note" /></td>
                          <td class="mhs-span-2" data-label="โรคของซี่ฟัน (K00–K14.99)">
                            <select class="mhs-dent-select mhs-w-full" data-action="edit-detail" data-didx="${di}" data-field="diagCode">
                              <option value="">-- ไม่ระบุ --</option>
                              ${icd10List.map((i) => `<option value="${esc(i.code)}" ${d.diagCode === i.code ? 'selected' : ''}>${esc(i.code)} ${esc(i.name)}</option>`).join('')}
                            </select>
                          </td>
                        </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="mhs-dent-section">
              <div class="mhs-dent-head" style="margin-bottom:6px">
                <div class="mhs-dent-title" style="font-size:13.5px">รหัสวินิจฉัยโรคทางทันตกรรม OPD <span class="mhs-dent-badge warn">เฉพาะ K00–K14.99</span></div>
              </div>
              <div class="mhs-dent-row">
                <input class="mhs-dent-input mhs-w-search" type="text" data-action="search-icd" placeholder="ค้นหารหัส/ชื่อโรค K00–K14..." value="${esc(state.icdSearch)}" />
                <select class="mhs-dent-select mhs-w-flex" data-action="pick-icd">
                  ${icdFiltered.map((i) => `<option value="${esc(i.code)}" ${i.code === state.pickerIcdCode ? 'selected' : ''}>${esc(i.code)} — ${esc(i.name)}</option>`).join('')}
                </select>
                <button type="button" class="mhs-dent-btn primary" data-action="add-icd">+ เพิ่มรหัสวินิจฉัย</button>
              </div>
              <div class="mhs-dent-table-wrap">
                <table class="mhs-dent-table">
                  <thead>
                    <tr><th>รหัสวินิจฉัยโรค (K00–K14.99)</th><th style="width:130px">ลำดับ</th><th style="width:76px;text-align:center">ต่อเนื่อง</th><th style="width:130px">วันนัด</th><th style="width:48px">ลบ</th></tr>
                  </thead>
                  <tbody>
                    ${state.opdDiags.length === 0
                      ? `<tr class="mhs-dent-empty"><td colspan="5" style="text-align:center;color:#64748b;padding:12px">ยังไม่มีรหัสวินิจฉัยโรค OPD</td></tr>`
                      : state.opdDiags.map((dx, xi) => `
                        <tr>
                          <td class="mhs-span-2" data-label="รหัสวินิจฉัยโรค"><strong>${esc(dx.code)}</strong> — ${esc(dx.name)}</td>
                          <td data-label="ลำดับความสำคัญ">
                            <select class="mhs-dent-select mhs-w-full" data-action="edit-dx" data-xidx="${xi}" data-field="diagType">
                              <option value="01" ${dx.diagType === '01' ? 'selected' : ''}>01 หลัก</option>
                              <option value="02" ${dx.diagType === '02' ? 'selected' : ''}>02 ร่วม</option>
                              <option value="04" ${dx.diagType === '04' ? 'selected' : ''}>04 แทรก</option>
                              <option value="05" ${dx.diagType === '05' ? 'selected' : ''}>05 อื่นๆ</option>
                            </select>
                          </td>
                          <td data-label="วันนัดครั้งต่อไป"><input class="mhs-dent-input mhs-w-full" type="date" value="${esc(dx.nextDate)}" data-action="edit-dx" data-xidx="${xi}" data-field="nextDate" /></td>
                          <td data-label="ป่วยต่อเนื่อง" data-inline="1"><input type="checkbox" data-action="edit-dx" data-xidx="${xi}" data-field="continuous" ${dx.continuous ? 'checked' : ''} /></td>
                          <td data-label="จัดการ" data-inline="1"><button type="button" class="mhs-dent-btn danger" style="padding:5px 10px" data-action="del-dx" data-xidx="${xi}">ลบ</button></td>
                        </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- การตรวจสุขภาพช่องปาก (visitdentalcheck) -->
            <div class="mhs-dent-section">
              <div class="mhs-dent-head" style="margin-bottom:6px">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;font-weight:700;">
                  <input type="checkbox" data-action="toggle-check" ${ck.enabled ? 'checked' : ''} style="width:18px;height:18px" />
                  <span>บันทึกการตรวจสุขภาพช่องปาก (visitdentalcheck) <span class="mhs-dent-badge auto">ซิงค์จากแผนผังอัตโนมัติ</span></span>
                </label>
                <div class="mhs-dent-row" style="margin:0;width:auto">
                  <button type="button" class="mhs-dent-btn" data-action="sync-from-chart">🔄 ซิงค์จากแผนผัง</button>
                  <button type="button" class="mhs-dent-btn" data-action="cpi-normal">ปกติทั้งหมด (CPI 0)</button>
                </div>
              </div>

              <div class="mhs-chk-box">
                <div class="mhs-chk-grid">
                  <div class="mhs-chk-field">
                    <label>สุขภาพเหงือก</label>
                    <select class="mhs-dent-select mhs-w-full" data-action="edit-check" data-field="gumstatus">
                      <option value="0" ${ck.gumstatus === '0' ? 'selected' : ''}>0: ปกติ</option>
                      <option value="1" ${ck.gumstatus === '1' ? 'selected' : ''}>1: อักเสบ</option>
                    </select>
                  </div>
                  <div class="mhs-chk-field">
                    <label>หินน้ำลายหรือไม่</label>
                    <select class="mhs-dent-select mhs-w-full" data-action="edit-check" data-field="tartar">
                      <option value="0" ${ck.tartar === '0' ? 'selected' : ''}>0: ไม่พบ</option>
                      <option value="1" ${ck.tartar === '1' ? 'selected' : ''}>1: พบ</option>
                    </select>
                  </div>
                  <div class="mhs-chk-field">
                    <label>จำเป็นต้องเคลือบฟลูออไรด์</label>
                    <select class="mhs-dent-select mhs-w-full" data-action="edit-check" data-field="needfluoride">
                      <option value="2" ${ck.needfluoride === '2' ? 'selected' : ''}>2: ไม่จำเป็น</option>
                      <option value="1" ${ck.needfluoride === '1' ? 'selected' : ''}>1: จำเป็น</option>
                    </select>
                  </div>
                  <div class="mhs-chk-field">
                    <label>จำเป็นต้องขูดหินน้ำลาย</label>
                    <select class="mhs-dent-select mhs-w-full" data-action="edit-check" data-field="needscaling">
                      <option value="2" ${ck.needscaling === '2' ? 'selected' : ''}>2: ไม่จำเป็น</option>
                      <option value="1" ${ck.needscaling === '1' ? 'selected' : ''}>1: จำเป็น</option>
                    </select>
                  </div>
                </div>

                <div class="mhs-chk-grid-5">
                  ${numField('toothmilk', 'ฟันน้ำนมที่มี (ซี่)', 20)}
                  ${numField('toothmilkcorrupt', 'น้ำนมผุไม่ได้อุด', 20)}
                  ${numField('dfilling', 'น้ำนมได้รับการอุด', 20)}
                  ${numField('dextract', 'น้ำนมถอน/หลุด', 20)}
                  ${numField('dfillingneed', 'น้ำนมต้องรักษา-อุด', 20)}
                </div>

                <div class="mhs-chk-grid-5">
                  ${numField('toothpermanent', 'ฟันแท้ที่มี (ซี่)', 32)}
                  ${numField('toothpermanentcorrupt', 'ฟันแท้ผุไม่ได้อุด', 32)}
                  ${numField('pfilling', 'ฟันแท้ได้รับการอุด', 32)}
                  ${numField('pextract', 'ฟันแท้ถอน/หลุด', 32)}
                  ${numField('pfillingneed', 'ฟันแท้ต้องรักษา-อุด', 32)}
                </div>

                <div class="mhs-chk-grid">
                  ${numField('needsealant', 'ต้องเคลือบหลุมร่องฟัน', 32)}
                  ${numField('needpextract', 'ฟันแท้ต้องถอน/รากฟัน', 32)}
                  ${numField('needdextract', 'น้ำนมต้องถอน/รากฟัน', 20)}
                  ${numField('permanentperma', 'คู่สบฟันแท้กับฟันแท้', 16)}
                  ${numField('permanentprost', 'คู่สบฟันแท้-ฟันเทียม (>=60)', 16)}
                  ${numField('prosthesisprost', 'คู่สบฟันเทียม-เทียม (>=60)', 16)}
                  <div class="mhs-chk-field">
                    <label>จำเป็นเรื่องฟันเทียม</label>
                    <select class="mhs-dent-select mhs-w-full" data-action="edit-check" data-field="nprosthesis">
                      <option value="4" ${ck.nprosthesis === '4' ? 'selected' : ''}>4: ไม่ต้องใส่</option>
                      <option value="1" ${ck.nprosthesis === '1' ? 'selected' : ''}>1: ต้องใส่บนและล่าง</option>
                      <option value="2" ${ck.nprosthesis === '2' ? 'selected' : ''}>2: ต้องใส่ฟันบน</option>
                      <option value="3" ${ck.nprosthesis === '3' ? 'selected' : ''}>3: ต้องใส่ฟันล่าง</option>
                    </select>
                  </div>
                  <div class="mhs-chk-field">
                    <label>บันทึกเพิ่มเติม (memorec)</label>
                    <input class="mhs-dent-input mhs-w-full" type="text" placeholder="สรุปจากแผนผังฟันอัตโนมัติ..." value="${esc(ck.memorec)}" data-action="edit-check" data-field="memorec" />
                  </div>
                </div>

                <div style="margin-top:10px;font-size:12px;font-weight:700;color:#4f46e5;">สภาวะปริทันต์ (CPI 6 หลัก)</div>
                <div class="mhs-chk-grid-2">
                  ${CPI_FIELDS.map((f) => `
                    <div class="mhs-chk-field">
                      <label>${f.label}</label>
                      <select class="mhs-dent-select mhs-w-full" data-action="edit-check" data-field="${f.key}">
                        ${CPI_OPTIONS.map((o) => `<option value="${o.value}" ${ck[f.key] === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                      </select>
                    </div>`).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  let searchProcTimer = null;
  let searchIcdTimer = null;

  container.onclick = (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !container.contains(el)) return;
    const act = el.dataset.action;

    if (act === 'mode-perm') { state.chartMode = 'permanent'; notifyChange(); render(); }
    else if (act === 'mode-prim') { state.chartMode = 'primary'; notifyChange(); render(); }
    else if (act === 'set-tool') { state.paintTool = el.dataset.tool || 'proc'; render(); }
    else if (act === 'toggle-tooth') { applyPaintToTooth(el.dataset.fdi); render(); }
    else if (act === 'clear-all-status') {
      state.toothStatus = {};
      state.manualCheckFields = {};
      notifyChange(); render();
    }
    else if (act === 'add-group') {
      const teeth = getTeethByGroup(state.groupChoice);
      const tool = state.paintTool || 'proc';
      if (tool === 'proc') {
        const item = ensureActiveItem();
        if (item) {
          for (const t of teeth) {
            if (!item.details.some((d) => String(d.tooth) === t)) {
              item.details.push({ tooth: t, surface: 'ทั้งซี่', note: `กลุ่ม ${state.groupChoice}`, diagCode: '' });
              selectedSet.add(t);
            }
          }
          state.activeDetailIndex = item.details.length - 1;
        }
      } else if (tool === 'clear') {
        teeth.forEach((t) => delete state.toothStatus[t]);
      } else {
        teeth.forEach((t) => { state.toothStatus[t] = tool; });
      }
      notifyChange(); render();
    } else if (act === 'add-proc') {
      const list = filteredProcs();
      const p = list.find((x) => x.code === state.pickerProcCode) || list[0];
      if (p) {
        state.items.push({
          id: Date.now() + Math.random(),
          code: p.code, name: p.name, qty: 1,
          price: Number(p.price || 0), costprice: Number(p.costprice || 0),
          dentist: options.defaultDentist || state.defaultDentist || '', assistant: '',
          details: p.fullMouth ? [{ tooth: 'U1+L1', surface: 'ทั้งซี่', note: 'ทั้งปาก', diagCode: '' }] : [],
        });
        state.activeItemIndex = state.items.length - 1;
        notifyChange(); render();
      }
    } else if (act === 'del-proc') {
      if (state.activeItemIndex >= 0 && state.items[state.activeItemIndex]) {
        state.items.splice(state.activeItemIndex, 1);
        state.activeItemIndex = state.items.length - 1;
        selectedSet.clear();
        notifyChange(); render();
      }
    } else if (act === 'select-item') {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.closest('button')) return;
      state.activeItemIndex = Number(el.dataset.idx);
      const it = state.items[state.activeItemIndex];
      selectedSet.clear();
      (it && it.details || []).forEach((d) => selectedSet.add(String(d.tooth)));
      syncSelected();
      render();
    } else if (act === 'add-fullmouth') {
      const item = ensureActiveItem();
      if (item && !item.details.some((d) => d.tooth === 'U1+L1')) {
        item.details.push({ tooth: 'U1+L1', surface: 'ทั้งซี่', note: 'ทั้งปาก (Upper U1 + Lower L1)', diagCode: '' });
        state.activeDetailIndex = item.details.length - 1;
        notifyChange(); render();
      }
    } else if (act === 'select-detail') {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.closest('button')) return;
      state.activeDetailIndex = Number(el.dataset.didx);
      render();
    } else if (act === 'del-detail') {
      const item = state.items[state.activeItemIndex];
      if (item && state.activeDetailIndex >= 0 && item.details[state.activeDetailIndex]) {
        const rm = item.details.splice(state.activeDetailIndex, 1)[0];
        selectedSet.delete(String(rm.tooth));
        state.activeDetailIndex = item.details.length - 1;
        notifyChange(); render();
      }
    } else if (act === 'add-icd') {
      const list = filteredIcd10();
      const target = list.find((i) => i.code === state.pickerIcdCode) || list[0];
      if (target && DENTAL_ICD10_REGEX.test(target.code) && !state.opdDiags.some((d) => d.code === target.code)) {
        state.opdDiags.push({
          code: target.code, name: target.name,
          diagType: state.opdDiags.length === 0 ? '01' : '02',
          continuous: false, nextDate: '',
        });
        notifyChange();
      }
      render();
    } else if (act === 'del-dx') {
      state.opdDiags.splice(Number(el.dataset.xidx), 1);
      notifyChange(); render();
    } else if (act === 'sync-from-chart') {
      recalcDentalCheckFromChart(true);
      notifyChange(true);
      render();
    } else if (act === 'cpi-normal') {
      state.dentalCheck.enabled = true;
      state.dentalCheckManualOff = false;
      ['gumstatus', 'tartar', 'gum', 'gum2', 'gum3', 'gum4', 'gum5', 'gum6'].forEach((k) => {
        state.dentalCheck[k] = '0';
        state.manualCheckFields[k] = true;
      });
      notifyChange(true); render();
    }
  };

  container.onchange = (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !container.contains(el)) return;
    const act = el.dataset.action;
    if (act === 'toggle-scaling') { applyFullMouthScaling(el.checked); render(); }
    else if (act === 'toggle-check') { state.dentalCheck.enabled = el.checked; state.dentalCheckManualOff = !el.checked; notifyChange(true); }
    else if (act === 'edit-check') {
      state.dentalCheck.enabled = true;
      state.dentalCheckManualOff = false;
      state.dentalCheck[el.dataset.field] = el.value;
      state.manualCheckFields[el.dataset.field] = true;
      const cb = container.querySelector('[data-action="toggle-check"]');
      if (cb) cb.checked = true;
      notifyChange(true);
    }
    else if (act === 'select-group') { state.groupChoice = el.value; }
    else if (act === 'pick-proc') { state.pickerProcCode = el.value; }
    else if (act === 'pick-icd') { state.pickerIcdCode = el.value; }
    else if (act === 'edit-item') {
      const item = state.items[Number(el.dataset.idx)];
      if (item) {
        const f = el.dataset.field;
        item[f] = (f === 'qty' || f === 'price') ? Number(el.value || 0) : el.value;
        notifyChange();
      }
    } else if (act === 'edit-detail') {
      const item = state.items[state.activeItemIndex];
      const d = item && item.details[Number(el.dataset.didx)];
      if (d) {
        if (el.dataset.field === 'diagCode' && el.value && !DENTAL_ICD10_REGEX.test(el.value)) return;
        d[el.dataset.field] = el.value;
        notifyChange();
        render();
      }
    } else if (act === 'edit-dx') {
      const dx = state.opdDiags[Number(el.dataset.xidx)];
      if (dx) {
        dx[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value;
        notifyChange();
      }
    }
  };

  container.oninput = (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !container.contains(el)) return;
    if (el.dataset.action === 'edit-check') {
      state.dentalCheck.enabled = true;
      state.dentalCheckManualOff = false;
      state.dentalCheck[el.dataset.field] = el.value;
      state.manualCheckFields[el.dataset.field] = true;
      const cb = container.querySelector('[data-action="toggle-check"]');
      if (cb) cb.checked = true;
      notifyChange(true);
      return;
    }
    if (el.dataset.action === 'search-proc') {
      state.procSearch = el.value;
      const updateSel = () => {
        const list = filteredProcs();
        const sel = container.querySelector('[data-action="pick-proc"]');
        if (sel) {
          sel.innerHTML = list.map((p) => `<option value="${esc(p.code)}">[${esc(p.code)}] ${esc(p.name)} (${Number(p.price || 0)} บ.)</option>`).join('');
          state.pickerProcCode = list[0] ? list[0].code : '';
        }
      };
      updateSel();
      if (typeof options.onSearchProc === 'function' && state.procSearch.trim().length >= 2) {
        clearTimeout(searchProcTimer);
        searchProcTimer = setTimeout(async () => {
          const remote = await options.onSearchProc(state.procSearch.trim());
          if (remote && remote.length) {
            const map = new Map(procedures.map((p) => [p.code, p]));
            remote.forEach((p) => map.set(p.code, p));
            procedures = Array.from(map.values());
            updateSel();
          }
        }, 280);
      }
    } else if (el.dataset.action === 'search-icd') {
      state.icdSearch = el.value;
      const updateSel = () => {
        const list = filteredIcd10();
        const sel = container.querySelector('[data-action="pick-icd"]');
        if (sel) {
          sel.innerHTML = list.map((i) => `<option value="${esc(i.code)}">${esc(i.code)} — ${esc(i.name)}</option>`).join('');
          state.pickerIcdCode = list[0] ? list[0].code : '';
        }
      };
      updateSel();
      if (typeof options.onSearchIcd === 'function' && state.icdSearch.trim().length >= 2) {
        clearTimeout(searchIcdTimer);
        searchIcdTimer = setTimeout(async () => {
          const remote = (await options.onSearchIcd(state.icdSearch.trim()) || [])
            .filter((i) => DENTAL_ICD10_REGEX.test(String(i.code || '').trim()));
          if (remote.length) {
            const map = new Map(icd10List.map((i) => [i.code, i]));
            remote.forEach((i) => map.set(i.code, i));
            icd10List = Array.from(map.values());
            updateSel();
          }
        }, 280);
      }
    }
  };

  render();
  return { getPayload };
}

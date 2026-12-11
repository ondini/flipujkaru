/* Filtry „Doporučené flipy" (spec „Doporučené flipy – základní filtry",
   30. 11. 2026). Stejný soubor žije v algdash (src/lib/flipFilters.js) —
   při změně uprav oba.

   Stav filtrů: čísla jako řetězce číslic ('' = nevyplněno), štítky jako pole
   kanonických hodnot API. toApiParams() z nich dělá parametry /api/undervalued. */
import { supabase } from './supabase.js';

export const DEFAULT_FLIP_FILTERS = {
  manufacturer: '',
  model: '',
  min_year: '',
  max_year: '',
  min_km: '',
  max_km: '',
  min_kw: '',
  max_kw: '',
  fuel_type: [],
  body_type: [],
  gearbox: [],
  drive_type: [],
  min_price: '',
  max_price: '',
  min_gap_czk: '',
  min_gap_pct: '',
  reference: 'median',
  import_cost: '25000',
  net_diff: true,
  min_sample_size: 5,
  sort: 'gap_czk',
  order: 'desc',
};

// Hodnoty, které API umí (sauto/vocabulary.py). Plug-in hybrid backend pozná
// z textu inzerátu (sauto/plugin_hybrid.py), u mobile.de i jemnou karoserii
// a pohon (sauto/body_drive.py): přední/zadní = inzerát 4×4 nezmiňuje.
export const FUEL_OPTIONS = [
  ['petrol', 'Benzín'],
  ['diesel', 'Diesel'],
  ['hybrid', 'Hybrid'],
  ['plugin_hybrid', 'Plug-in hybrid'],
  ['electric', 'Elektro'],
  ['lpg_cng', 'LPG/CNG'],
];
export const BODY_OPTIONS = [
  ['sedan', 'Sedan'],
  ['estate', 'Kombi'],
  ['suv', 'SUV'],
  ['hatchback', 'Hatchback'],
  ['liftback', 'Liftback'],
  ['mpv', 'MPV'],
  ['coupe', 'Kupé'],
  ['convertible', 'Cabrio'],
  ['pickup', 'Pick-up'],
  ['van', 'Dodávka'],
];
export const DRIVE_OPTIONS = [
  ['all_wheel', '4×4'],
  ['front_wheel', 'Přední'],
  ['rear_wheel', 'Zadní'],
];
export const GEARBOX_OPTIONS = [
  ['automatic', 'Automat'],
  ['manual', 'Manuál'],
];
export const PRICE_PRESETS = [
  [150000, 'do 150k'],
  [300000, 'do 300k'],
  [500000, 'do 500k'],
  [1000000, 'do 1 mil.'],
];
export const SAMPLE_OPTIONS = [
  [3, '3'],
  [5, '5'],
  [10, '10'],
  [20, '20+'],
];
export const SORT_OPTIONS = [
  ['gap_czk', 'Rozdíl v Kč'],
  ['ref_pct', 'Sleva vůči trhu v %'],
  ['gap_pct', 'Rozdíl v %'],
  ['price_czk', 'Cena'],
  ['mileage_km', 'Nájezd'],
  ['year', 'Rok výroby'],
  ['newest', 'Nejnovější inzeráty'],
];
export const REFERENCE_OPTIONS = [
  ['median', 'Medián sauto.cz'],
  ['p25', 'Spodní čtvrtina sauto.cz'],
];

const MULTI_KEYS = ['fuel_type', 'body_type', 'gearbox', 'drive_type'];
const NUMBER_KEYS = [
  'min_year', 'max_year', 'min_km', 'max_km', 'min_kw', 'max_kw',
  'min_price', 'max_price', 'min_gap_czk', 'min_gap_pct', 'import_cost',
];

/** 1234567 -> „1 234 567" (mezery po tisících). */
export const fmtNum = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('cs-CZ'));
/** Vstup s mezerami/tečkami -> řetězec číslic. */
export const digitsOnly = (s) => String(s ?? '').replace(/\D/g, '');

/** Doplní chybějící klíče a převede starý tvar (jednoduchý výběr jako řetězec). */
export function normalizeFilters(raw) {
  const f = { ...DEFAULT_FLIP_FILTERS, ...(raw && typeof raw === 'object' ? raw : {}) };
  for (const k of MULTI_KEYS) {
    if (!Array.isArray(f[k])) f[k] = f[k] ? String(f[k]).split(',').filter(Boolean) : [];
  }
  for (const k of NUMBER_KEYS) f[k] = f[k] === '' || f[k] == null ? '' : digitsOnly(f[k]);
  f.min_sample_size = Number(f.min_sample_size) || DEFAULT_FLIP_FILTERS.min_sample_size;
  f.net_diff = Boolean(f.net_diff);
  // Starý štítek „Sedan / hatchback“ -> tři jemné karoserie.
  if (f.body_type.includes('sedan_hatchback')) {
    f.body_type = [...new Set(f.body_type.flatMap((v) => (v === 'sedan_hatchback' ? ['sedan', 'hatchback', 'liftback'] : [v])))];
  }
  // Filtr „Zobrazit i havarovaná“ byl odebrán (crawl bere jen nehavarovaná);
  // starý uložený výchozí stav ho nesmí dál posílat do API.
  delete f.include_damaged;
  return f;
}

/** Filtry -> query parametry /api/undervalued (prázdné vynechá). */
export function toApiParams(f) {
  const out = {};
  for (const [k, v] of Object.entries(f)) {
    if (MULTI_KEYS.includes(k)) {
      if (v.length) out[k] = v.join(',');
    } else if (k === 'min_gap_pct') {
      if (v !== '') out[k] = Number(v) / 100;
    } else if (NUMBER_KEYS.includes(k)) {
      if (v !== '') out[k] = Number(v);
    } else if (v !== '' && v != null) {
      out[k] = v;
    }
  }
  return out;
}

const labelOf = (options, v) => (options.find(([k]) => k === v) || [v, v])[1];
const range = (from, to, unit) => {
  if (from !== '' && to !== '') return `${fmtNum(from)}–${fmtNum(to)}${unit}`;
  if (from !== '') return `od ${fmtNum(from)}${unit}`;
  return `do ${fmtNum(to)}${unit}`;
};

/** Aktivní filtry jako štítky: [{ id, label, clear(filters) -> filters }].
    modelGroups = [{ value, label }] z /api/meta/mobilede/model-groups (název modelu). */
export function activeChips(f, modelGroups = []) {
  const chips = [];
  const add = (id, label, patch) => chips.push({ id, label, clear: (cur) => ({ ...cur, ...patch }) });
  if (f.manufacturer) {
    const modelName = modelGroups.find((g) => g.value === f.model)?.label || f.model;
    add('brand', `Značka: ${f.manufacturer}${f.model ? ` ${modelName}` : ''}`, { manufacturer: '', model: '' });
  }
  if (f.min_year !== '' || f.max_year !== '') {
    add('year', `Rok: ${range(f.min_year, f.max_year, '').replace(/ /g, '')}`, { min_year: '', max_year: '' });
  }
  if (f.min_km !== '' || f.max_km !== '') add('km', `Nájezd: ${range(f.min_km, f.max_km, ' km')}`, { min_km: '', max_km: '' });
  if (f.min_kw !== '' || f.max_kw !== '') add('kw', `Výkon: ${range(f.min_kw, f.max_kw, ' kW')}`, { min_kw: '', max_kw: '' });
  if (f.fuel_type.length) add('fuel', `Palivo: ${f.fuel_type.map((v) => labelOf(FUEL_OPTIONS, v)).join(', ')}`, { fuel_type: [] });
  if (f.body_type.length) add('body', `Karoserie: ${f.body_type.map((v) => labelOf(BODY_OPTIONS, v)).join(', ')}`, { body_type: [] });
  if (f.drive_type.length) add('drive', `Pohon: ${f.drive_type.map((v) => labelOf(DRIVE_OPTIONS, v)).join(', ')}`, { drive_type: [] });
  if (f.gearbox.length) {
    add('gearbox', `Převodovka: ${f.gearbox.map((v) => labelOf(GEARBOX_OPTIONS, v).toLowerCase()).join(', ')}`, { gearbox: [] });
  }
  if (f.min_price !== '' || f.max_price !== '') {
    add('price', range(f.min_price === '' && f.max_price !== '' ? '0' : f.min_price, f.max_price, ' Kč'), { min_price: '', max_price: '' });
  }
  if (f.min_gap_czk !== '') add('gap_czk', `Marže ≥ ${fmtNum(f.min_gap_czk)} Kč`, { min_gap_czk: '' });
  if (f.min_gap_pct !== '') add('gap_pct', `Marže ≥ ${f.min_gap_pct} %`, { min_gap_pct: '' });
  if (f.min_sample_size !== DEFAULT_FLIP_FILTERS.min_sample_size) {
    add('samples', `Vzorek ≥ ${f.min_sample_size}`, { min_sample_size: DEFAULT_FLIP_FILTERS.min_sample_size });
  }
  if (f.reference !== DEFAULT_FLIP_FILTERS.reference) {
    add('reference', labelOf(REFERENCE_OPTIONS, f.reference), { reference: DEFAULT_FLIP_FILTERS.reference });
  }
  return chips;
}

/** Ukázkový výpočet pod filtrem: cena = horní mez ceny (jinak 500 000), reference o 15 % výš. */
export function exampleCalc(f) {
  const price = f.max_price !== '' ? Number(f.max_price) : 500000;
  const reference = Math.round(price * 1.15);
  const cost = f.net_diff && f.import_cost !== '' ? Number(f.import_cost) : 0;
  const gap = reference - price - cost;
  // % vůči nákupní ceně (návratnost vložených peněz), stejně jako API net_gap_pct.
  const pct = price > 0 ? (gap / price) * 100 : 0;
  const passes =
    gap > 0 &&
    (f.min_gap_czk === '' || gap >= Number(f.min_gap_czk)) &&
    (f.min_gap_pct === '' || pct >= Number(f.min_gap_pct));
  return { price, reference, cost, gap, pct, passes };
}

/* Uložit jako výchozí: k účtu (Supabase user_metadata, stejné v algdash i na
   webu) + localStorage jako rychlý start / záloha bez přihlášení. */
const LOCAL_KEY = 'fk_flip_defaults';
const META_KEY = 'flip_defaults';

const storable = (f) => {
  const out = {};
  for (const k of Object.keys(DEFAULT_FLIP_FILTERS)) out[k] = f[k];
  return out;
};

export function loadLocalDefaults() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    return raw ? normalizeFilters(raw) : null;
  } catch {
    return null;
  }
}

export async function loadAccountDefaults() {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getUser();
    const raw = data?.user?.user_metadata?.[META_KEY];
    return raw ? normalizeFilters(raw) : null;
  } catch {
    return null;
  }
}

/** Vrací true, když se uložilo aspoň lokálně. */
export async function saveDefaults(f) {
  const value = storable(f);
  let ok = false;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(value));
    ok = true;
  } catch {
    /* plný / zakázaný localStorage */
  }
  if (supabase) {
    try {
      const { error } = await supabase.auth.updateUser({ data: { [META_KEY]: value } });
      if (!error) ok = true;
    } catch {
      /* offline -- zůstane lokální kopie */
    }
  }
  return ok;
}

/** „Vrátit základní": smaže uložené výchozí filtry lokálně i u účtu. */
export async function clearDefaults() {
  try {
    localStorage.removeItem(LOCAL_KEY);
  } catch {
    /* ignore */
  }
  if (supabase) {
    try {
      await supabase.auth.updateUser({ data: { [META_KEY]: null } });
    } catch {
      /* ignore */
    }
  }
}

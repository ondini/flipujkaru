/* Panel filtrů „Doporučené flipy" podle specu „Doporučené flipy – základní
   filtry" (30. 11. 2026). Stejná komponenta je v algdash
   (src/components/FlipFilterPanel.jsx) — liší se jen import cesty. */
import { ArrowDown, ArrowUp, Check, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  BODY_OPTIONS, DRIVE_OPTIONS, FUEL_OPTIONS, GEARBOX_OPTIONS, PRICE_PRESETS, REFERENCE_OPTIONS, SAMPLE_OPTIONS, SORT_OPTIONS,
  activeChips, digitsOnly, exampleCalc, fmtNum,
} from '../../lib/flipFilters.js';

const inputClass =
  'h-10 w-full rounded-xl border border-white/10 bg-ink-950 px-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-accent/60 focus:ring-2 focus:ring-accent/20 disabled:opacity-40';

function Section({ title, children }) {
  return (
    <section className="border-t border-white/5 pt-4 first:border-t-0 first:pt-0">
      <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{title}</h4>
      {children}
    </section>
  );
}

function Field({ label, hint, children, className = '' }) {
  return (
    <div className={className}>
      <span className="mb-1.5 block text-xs font-medium text-zinc-400">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-zinc-500">{hint}</span>}
    </div>
  );
}

function NumInput({ value, onChange, placeholder, suffix, ariaLabel }) {
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={fmtNum(value)}
        onChange={(e) => onChange(digitsOnly(e.target.value))}
        placeholder={placeholder}
        className={`${inputClass} ${suffix ? 'pr-10' : ''}`}
      />
      {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500">{suffix}</span>}
    </div>
  );
}

function Range({ from, to, onFrom, onTo, label }) {
  return (
    <div className="flex items-center gap-2">
      <NumInput value={from} onChange={onFrom} placeholder="od" ariaLabel={`${label} od`} />
      <span className="text-zinc-600">–</span>
      <NumInput value={to} onChange={onTo} placeholder="do" ariaLabel={`${label} do`} />
    </div>
  );
}

function Chips({ options, value, onChange }) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([v, label]) => {
        const on = value.includes(v);
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(v)}
            className={`h-8 rounded-full border px-3 text-xs font-medium transition ${
              on ? 'border-accent/70 bg-accent/10 text-accent' : 'border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="flex h-10 rounded-xl border border-white/10 bg-ink-950 p-1">
      {options.map(([v, label, Icon]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg text-xs font-medium transition ${
            value === v ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          {Icon && <Icon className="h-3.5 w-3.5" />} {label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-start gap-3 text-left">
      <span className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${checked ? 'bg-accent' : 'bg-white/15'}`}>
        <span className={`h-4 w-4 rounded-full bg-white transition ${checked ? 'translate-x-4' : ''}`} />
      </span>
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        {hint && <span className="block text-[11px] text-zinc-500">{hint}</span>}
      </span>
    </button>
  );
}

const czk = (n) => `${fmtNum(Math.round(n))} Kč`;

export default function FlipFilterPanel({
  filters, setFilters, onApply, onReset, onSaveDefault, saveState, dirty, manufacturers = [], models = [],
}) {
  const set = (key) => (val) => setFilters((f) => ({ ...f, [key]: val, ...(key === 'manufacturer' ? { model: '' } : {}) }));
  const chips = activeChips(filters, models);
  const ex = exampleCalc(filters);

  return (
    <form onSubmit={(e) => { e.preventDefault(); onApply(); }} className="rounded-2xl border border-white/10 bg-ink-850 p-5">
      <h3 className="mb-4 inline-flex items-center gap-2 font-display font-bold text-white">
        <SlidersHorizontal className="h-4 w-4 text-accent" /> Filtry
      </h3>

      <div className="space-y-5">
        <Section title="Auto">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Značka">
              <select value={filters.manufacturer} onChange={(e) => set('manufacturer')(e.target.value)} className={inputClass}>
                <option value="">Jakákoliv</option>
                {manufacturers.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Model">
              <select value={filters.model} onChange={(e) => set('model')(e.target.value)} disabled={!filters.manufacturer} className={inputClass}>
                <option value="">{filters.manufacturer ? 'Jakýkoliv' : 'Nejdřív vyber značku'}</option>
                {filters.manufacturer && models.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </Field>
            <Field label="Rok výroby">
              <div className="flex items-center gap-2">
                <input type="text" inputMode="numeric" aria-label="Rok od" value={filters.min_year} onChange={(e) => set('min_year')(digitsOnly(e.target.value).slice(0, 4))} placeholder="od" className={inputClass} />
                <span className="text-zinc-600">–</span>
                <input type="text" inputMode="numeric" aria-label="Rok do" value={filters.max_year} onChange={(e) => set('max_year')(digitsOnly(e.target.value).slice(0, 4))} placeholder="do" className={inputClass} />
              </div>
            </Field>
            <Field label="Nájezd (km)">
              <Range label="Nájezd" from={filters.min_km} to={filters.max_km} onFrom={set('min_km')} onTo={set('max_km')} />
            </Field>

            <Field label="Palivo" className="sm:col-span-2">
              <Chips options={FUEL_OPTIONS} value={filters.fuel_type} onChange={set('fuel_type')} />
            </Field>
            <Field label="Typ karoserie" className="sm:col-span-2">
              <Chips options={BODY_OPTIONS} value={filters.body_type} onChange={set('body_type')} />
            </Field>
            <Field label="Převodovka" className="sm:col-span-2">
              <Chips options={GEARBOX_OPTIONS} value={filters.gearbox} onChange={set('gearbox')} />
            </Field>
            <Field label="Výkon (kW)" className="sm:col-span-2 lg:col-span-1">
              <Range label="Výkon" from={filters.min_kw} to={filters.max_kw} onFrom={set('min_kw')} onTo={set('max_kw')} />
            </Field>
            <Field label="Pohon" className="sm:col-span-2 lg:col-span-1" hint="4×4 podle textu inzerátu">
              <Chips options={DRIVE_OPTIONS} value={filters.drive_type} onChange={set('drive_type')} />
            </Field>
          </div>
        </Section>

        <Section title="Cena a marže">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Nákupní cena (Kč)" className="sm:col-span-2">
              <Range label="Nákupní cena" from={filters.min_price} to={filters.max_price} onFrom={set('min_price')} onTo={set('max_price')} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRICE_PRESETS.map(([v, label]) => {
                  const on = filters.max_price === String(v) && filters.min_price === '';
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setFilters((f) => ({ ...f, min_price: '', max_price: on ? '' : String(v) }))}
                      className={`h-7 rounded-full border px-3 text-xs font-medium transition ${
                        on ? 'border-accent/70 bg-accent/10 text-accent' : 'border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label="Min. rozdíl v Kč" hint="kolik minimálně vyděláš na autě">
              <NumInput value={filters.min_gap_czk} onChange={set('min_gap_czk')} placeholder="0" suffix="Kč" ariaLabel="Min. rozdíl v Kč" />
            </Field>
            <Field label="Min. rozdíl v %" hint="čistý rozdíl vůči nákupní ceně">
              <NumInput value={filters.min_gap_pct} onChange={(v) => set('min_gap_pct')(v.slice(0, 2))} placeholder="0" suffix="%" ariaLabel="Min. rozdíl v %" />
            </Field>

            <Field label="Referenční cena">
              <select value={filters.reference} onChange={(e) => set('reference')(e.target.value)} className={inputClass}>
                {REFERENCE_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </Field>
            <Field label="Náklady na dovoz (Kč)" hint="doprava, STK, emise, registrace">
              <NumInput value={filters.import_cost} onChange={set('import_cost')} placeholder="25 000" suffix="Kč" ariaLabel="Náklady na dovoz" />
            </Field>
            <div className="sm:col-span-2 sm:pt-6">
              <Toggle
                checked={filters.net_diff}
                onChange={set('net_diff')}
                label="Počítat čistý rozdíl"
                hint="rozdíl = referenční cena − nákupní cena − náklady na dovoz"
              />
            </div>

            <div
              className={`rounded-xl border p-3 text-xs leading-relaxed sm:col-span-2 ${
                ex.passes ? 'border-accent/30 bg-accent/5 text-zinc-300' : 'border-white/10 bg-ink-950 text-zinc-400'
              }`}
            >
              Příklad: auto za <b className="text-accent">{czk(ex.price)}</b>, referenční cena {czk(ex.reference)}
              {ex.cost > 0 && <>, náklady {czk(ex.cost)}</>} → {filters.net_diff ? 'čistý' : 'hrubý'} rozdíl{' '}
              <b className="text-accent">{czk(ex.gap)}</b> ({ex.pct.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} %){' '}
              {ex.passes ? '✓ projde filtrem' : '✗ neprojde filtrem'}
            </div>
          </div>
        </Section>

        <Section title="Spolehlivost a řazení">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Min. počet vzorků" hint="kolik českých inzerátů tvoří srovnání">
              <Segmented options={SAMPLE_OPTIONS} value={filters.min_sample_size} onChange={set('min_sample_size')} />
            </Field>
            <Field label="Řadit podle">
              <select value={filters.sort} onChange={(e) => set('sort')(e.target.value)} className={inputClass}>
                {SORT_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </Field>
            <Field label="Pořadí">
              <Segmented
                options={[['desc', 'Sestupně', ArrowDown], ['asc', 'Vzestupně', ArrowUp]]}
                value={filters.order}
                onChange={set('order')}
              />
            </Field>
          </div>
        </Section>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-white/5 pt-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c.id} className="inline-flex h-7 items-center gap-1 rounded-full border border-white/10 bg-white/5 pl-3 pr-1.5 text-xs text-zinc-200">
              {c.label}
              <button type="button" aria-label={`Zrušit ${c.label}`} onClick={() => setFilters(c.clear)} className="rounded-full p-0.5 text-zinc-500 transition hover:bg-white/10 hover:text-white">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {dirty && <span className="self-center text-xs text-amber-400/90">Změny ještě nejsou použité</span>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button type="button" onClick={onReset} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 px-4 text-sm font-semibold text-white transition hover:bg-white/5">
            <RotateCcw className="h-4 w-4" /> Vymazat
          </button>
          {onSaveDefault && (
            <button type="button" onClick={onSaveDefault} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 px-4 text-sm font-semibold text-white transition hover:bg-white/5">
              {saveState === 'saved' ? <><Check className="h-4 w-4 text-accent" /> Uloženo</> : saveState === 'error' ? 'Nepodařilo se uložit' : 'Uložit jako výchozí'}
            </button>
          )}
          <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-ink-950 transition hover:brightness-110">
            <Search className="h-4 w-4" /> Hledat
            {chips.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink-950/20 px-1.5 text-xs font-bold">{chips.length}</span>}
          </button>
        </div>
      </div>
    </form>
  );
}

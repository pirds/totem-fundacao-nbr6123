import { useState, useEffect } from 'react';
import { calcTotem, CAT_PARAMS } from '@/lib/totemCalc';
import type { TotemInputs, TotemResult, Categoria, DirResult } from '@/lib/totemCalc';
import { Plus, X, Star, ChevronDown, ChevronUp, Wind } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ─── Types ──────────────────────────────────────────────────────────────── */

interface Obra {
  id: string;
  nome: string;
  cliente: string;
  data: string;
  inputs: TotemInputs;
}

/* ─── Constants ──────────────────────────────────────────────────────────── */

const STORAGE_KEY = 'totem_obras';

const DEFAULT_INPUTS: TotemInputs = {
  tipo: '2f',
  D: 0.219,
  H: 7.0,
  P: 250,
  Cd_poste: 0.7,
  L: 2.0,
  h_p: 1.2,
  e: 0.15,
  alpha: 0,
  Cd_placa: 1.3,
  V0: 35,
  S1: 1.0,
  S3: 1.0,
  categoria: 'II',
};

const CAT_LABELS: Record<Categoria, string> = {
  I:   'I — Mar aberto, praias, campos sem obstáculos',
  II:  'II — Campos abertos com poucos obstáculos isolados',
  III: 'III — Terreno plano com obstáculos baixos e esparsos',
  IV:  'IV — Terreno coberto por obstáculos numerosos e baixos',
  V:   'V — Centros urbanos com edifícios altos e numerosos',
};

const today = () => new Date().toISOString().slice(0, 10);
const fmt4 = (n: number) => n.toFixed(4);
const fmt1 = (n: number) => n.toFixed(1);

/* ─── localStorage helpers ───────────────────────────────────────────────── */

function loadObras(): Obra[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}

function persistObras(obras: Obra[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(obras));
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */

function Field({
  label,
  unit,
  hint,
  children,
}: {
  label: string;
  unit?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline gap-1">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {unit && <span className="text-[11px] text-muted-foreground/60">[{unit}]</span>}
      </div>
      {children}
      {hint && <p className="text-[10px] text-muted-foreground/60 leading-tight">{hint}</p>}
    </div>
  );
}

const inputCls =
  'w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50';

function NumInput({
  value,
  step = 'any',
  min,
  onChange,
  disabled,
}: {
  value: number;
  step?: string | number;
  min?: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <input
      type="number"
      step={step}
      min={min}
      className={inputCls}
      value={value}
      disabled={disabled}
      onChange={e => {
        const n = parseFloat(e.target.value);
        if (!isNaN(n)) onChange(n);
      }}
    />
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-primary border-b border-border pb-2">{title}</h3>
      {children}
    </div>
  );
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900 space-y-0.5">
      {children}
    </div>
  );
}

/* ─── Results ────────────────────────────────────────────────────────────── */

function ResultCard({
  label,
  unit,
  value,
  highlight,
}: {
  label: string;
  unit: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border p-3 flex flex-col gap-1',
        highlight
          ? 'border-primary/40 bg-primary/5'
          : 'border-border bg-card',
      )}
    >
      <span className="text-[11px] font-medium text-muted-foreground leading-tight">{label}</span>
      <span
        className={cn(
          'text-xl font-bold tabular-nums',
          highlight ? 'text-primary' : 'text-foreground',
        )}
      >
        {fmt4(value)}
      </span>
      <span className="text-[10px] text-muted-foreground">{unit}</span>
    </div>
  );
}

function EnvoltoriaTable({ directions, critical }: { directions: DirResult[]; critical: DirResult }) {
  const keys: (keyof DirResult)[] = ['N', 'Vx', 'Vy', 'Mx', 'My', 'T', 'M_res'];
  const labels = ['N (tf)', 'Vx (tf)', 'Vy (tf)', 'Mx (tf·m)', 'My (tf·m)', 'T (tf·m)', '|M| (tf·m)'];
  const highlightCols = new Set(['Vx', 'Vy', 'Mx', 'My', 'M_res']);

  const maxVals = keys.reduce(
    (acc, k) => {
      acc[k as string] = Math.max(...directions.map(d => Math.abs(d[k] as number)));
      return acc;
    },
    {} as Record<string, number>,
  );

  const envelop = keys.reduce(
    (acc, k) => {
      acc[k as string] = Math.max(...directions.map(d => Math.abs(d[k] as number)));
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-muted/50">
            <th className="border border-border px-2 py-1.5 text-left font-semibold text-muted-foreground whitespace-nowrap">
              Dir. (°)
            </th>
            {labels.map(l => (
              <th
                key={l}
                className="border border-border px-2 py-1.5 text-right font-semibold text-muted-foreground whitespace-nowrap"
              >
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {directions.map(d => {
            const isCritical = d.theta === critical.theta;
            return (
              <tr
                key={d.theta}
                className={cn(
                  'transition-colors',
                  isCritical ? 'bg-primary/[0.08] font-semibold' : 'hover:bg-muted/30',
                )}
              >
                <td className="border border-border px-2 py-1.5 whitespace-nowrap">
                  <span className="flex items-center gap-1">
                    {isCritical && <Star className="h-3 w-3 text-amber-500 fill-amber-500" />}
                    {d.theta}°
                  </span>
                </td>
                {keys.map(k => {
                  const val = d[k] as number;
                  const isMax =
                    highlightCols.has(k as string) &&
                    Math.abs(val) === maxVals[k as string] &&
                    maxVals[k as string] > 0;
                  return (
                    <td
                      key={k as string}
                      className={cn(
                        'border border-border px-2 py-1.5 text-right tabular-nums whitespace-nowrap',
                        isMax && 'text-primary font-bold',
                      )}
                    >
                      {fmt4(val)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {/* Envelope row */}
          <tr className="bg-primary/10 font-bold">
            <td className="border border-border px-2 py-1.5 text-primary">Envoltória</td>
            {keys.map(k => (
              <td
                key={k as string}
                className="border border-border px-2 py-1.5 text-right text-primary tabular-nums whitespace-nowrap"
              >
                {fmt4(envelop[k as string])}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="text-[10px] text-muted-foreground mt-2 leading-relaxed">
        * Esforços calculados para 8 direções de vento (0° a 315°, a cada 45°). A direção crítica (★) corresponde ao
        maior momento resultante |M| = √(Mx² + My²). A linha Envoltória representa os valores máximos absolutos de
        cada componente para uso no dimensionamento da fundação.
      </p>
    </div>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */

export default function TotemFundacao() {
  const [obras, setObras] = useState<Obra[]>(loadObras);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [inputs, setInputs] = useState<TotemInputs>(DEFAULT_INPUTS);
  const [nome, setNome] = useState('');
  const [cliente, setCliente] = useState('');
  const [data, setData] = useState(today);
  const [result, setResult] = useState<TotemResult | null>(null);
  const [showEnvoltoria, setShowEnvoltoria] = useState(false);

  // Auto-calculate whenever inputs change
  useEffect(() => {
    setResult(calcTotem(inputs));
  }, [inputs]);

  /* ── helpers ── */

  function set<K extends keyof TotemInputs>(key: K, value: TotemInputs[K]) {
    setInputs(prev => ({ ...prev, [key]: value }));
  }

  function setNum(key: keyof TotemInputs, val: string) {
    const n = parseFloat(val);
    if (!isNaN(n)) set(key, n as TotemInputs[typeof key]);
  }

  function handleTipo(tipo: '2f' | '3f') {
    setInputs(prev => ({
      ...prev,
      tipo,
      Cd_placa: tipo === '2f' ? 1.3 : 1.5,
    }));
  }

  function handleNova() {
    setActiveId(null);
    setInputs(DEFAULT_INPUTS);
    setNome('');
    setCliente('');
    setData(today());
    setShowEnvoltoria(false);
  }

  function loadObra(obra: Obra) {
    setActiveId(obra.id);
    setNome(obra.nome);
    setCliente(obra.cliente);
    setData(obra.data);
    setInputs(obra.inputs);
    setShowEnvoltoria(false);
  }

  function handleSave() {
    if (!nome.trim()) {
      alert('Informe o nome/código da obra antes de salvar.');
      return;
    }
    if (activeId) {
      const updated = obras.map(o =>
        o.id === activeId ? { ...o, nome: nome.trim(), cliente, data, inputs } : o,
      );
      setObras(updated);
      persistObras(updated);
    } else {
      const newObra: Obra = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        nome: nome.trim(),
        cliente,
        data,
        inputs,
      };
      const updated = [newObra, ...obras];
      setObras(updated);
      persistObras(updated);
      setActiveId(newObra.id);
    }
  }

  function handleDelete(id: string) {
    if (!window.confirm('Excluir esta obra? Esta ação não pode ser desfeita.')) return;
    const updated = obras.filter(o => o.id !== id);
    setObras(updated);
    persistObras(updated);
    if (activeId === id) {
      handleNova();
    }
  }

  const cat = CAT_PARAMS[inputs.categoria];
  const r = result;

  /* ── layout ── */

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      {/* Header */}
      <header className="h-14 shrink-0 bg-primary text-primary-foreground flex items-center px-6 gap-3 shadow-sm z-10">
        <Wind className="h-5 w-5 opacity-80 shrink-0" />
        <div>
          <h1 className="text-sm font-bold leading-tight">Totem de Propaganda — Esforços na Fundação</h1>
          <p className="text-[11px] opacity-70 leading-tight">NBR 6123</p>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* ── Sidebar ── */}
        <aside className="w-[280px] shrink-0 border-r border-border bg-card flex flex-col overflow-hidden">
          <div className="p-3 border-b border-border shrink-0">
            <button
              onClick={handleNova}
              className="w-full flex items-center justify-center gap-1.5 rounded-md bg-primary text-primary-foreground text-sm font-medium py-2 px-3 hover:bg-primary/90 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Nova obra
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {obras.length === 0 && (
              <p className="text-xs text-muted-foreground text-center mt-6 leading-relaxed">
                Nenhuma obra salva.<br />
                Preencha o formulário e clique em Salvar obra.
              </p>
            )}
            {obras.map(obra => (
              <div
                key={obra.id}
                onClick={() => loadObra(obra)}
                className={cn(
                  'group relative rounded-md border cursor-pointer transition-colors p-3',
                  activeId === obra.id
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                    : 'border-border hover:border-primary/40 hover:bg-muted/40',
                )}
              >
                <button
                  onClick={e => { e.stopPropagation(); handleDelete(obra.id); }}
                  className="absolute top-2 right-2 h-5 w-5 rounded flex items-center justify-center text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all"
                  title="Excluir obra"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <p className="text-sm font-semibold text-foreground truncate pr-6">{obra.nome}</p>
                {obra.cliente && (
                  <p className="text-xs text-muted-foreground truncate">{obra.cliente}</p>
                )}
                <p className="text-[10px] text-muted-foreground/70 mt-0.5">{obra.data}</p>
              </div>
            ))}
          </div>
        </aside>

        {/* ── Main ── */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto p-6 space-y-4">

            {/* Bloco 0 — Identificação */}
            <Block title="0 — Identificação da Obra">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nome / Código da obra">
                  <input
                    type="text"
                    className={inputCls}
                    value={nome}
                    onChange={e => setNome(e.target.value)}
                    placeholder="Ex.: T-001"
                  />
                </Field>
                <Field label="Cliente / Contratante">
                  <input
                    type="text"
                    className={inputCls}
                    value={cliente}
                    onChange={e => setCliente(e.target.value)}
                  />
                </Field>
                <Field label="Data do cálculo">
                  <input
                    type="date"
                    className={inputCls}
                    value={data}
                    onChange={e => setData(e.target.value)}
                  />
                </Field>
                <div className="flex items-end">
                  <button
                    onClick={handleSave}
                    className="w-full rounded-md border border-primary text-primary text-sm font-medium py-1.5 px-3 hover:bg-primary/5 transition-colors"
                  >
                    {activeId ? 'Atualizar obra' : 'Salvar obra'}
                  </button>
                </div>
              </div>
            </Block>

            {/* Bloco 1 — Tipo de placa */}
            <Block title="1 — Tipo de Placa">
              <div className="flex gap-2">
                {(['2f', '3f'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => handleTipo(t)}
                    className={cn(
                      'flex-1 rounded-md border py-2 px-3 text-sm font-medium transition-colors',
                      inputs.tipo === t
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:border-primary/50 hover:bg-muted/40',
                    )}
                  >
                    {t === '2f' ? '2 Faces (dupla — paralelas)' : '3 Faces (triangular)'}
                  </button>
                ))}
              </div>
            </Block>

            {/* Bloco 2 — Dados do poste */}
            <Block title="2 — Dados do Poste">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Diâmetro D" unit="m" hint="4″=0,114 / 6″=0,168 / 8″=0,219">
                  <NumInput value={inputs.D} step={0.001} min={0} onChange={v => set('D', v)} />
                </Field>
                <Field label="Altura do poste H" unit="m" hint="A placa inicia no topo do poste">
                  <NumInput value={inputs.H} step={0.1} min={0} onChange={v => set('H', v)} />
                </Field>
                <Field label="Peso próprio total P" unit="kgf" hint="Poste + placa + fixações">
                  <NumInput value={inputs.P} step={1} min={0} onChange={v => set('P', v)} />
                </Field>
                <Field label="Cd — coef. arrasto poste" hint="NBR 6123 Tab.1 — circular: 0,70">
                  <NumInput value={inputs.Cd_poste} step={0.01} min={0} onChange={v => set('Cd_poste', v)} />
                </Field>
              </div>
            </Block>

            {/* Bloco 3 — Dados da placa */}
            <Block title="3 — Dados da Placa">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Largura da face L" unit="m">
                  <NumInput value={inputs.L} step={0.01} min={0} onChange={v => set('L', v)} />
                </Field>
                <Field label="Altura da placa h_p" unit="m">
                  <NumInput value={inputs.h_p} step={0.01} min={0} onChange={v => set('h_p', v)} />
                </Field>
                {inputs.tipo === '2f' && (
                  <Field label="Espessura / profundidade e" unit="m">
                    <NumInput value={inputs.e} step={0.01} min={0} onChange={v => set('e', v)} />
                  </Field>
                )}
                {inputs.tipo === '3f' && (
                  <Field label="Ângulo de rotação α" unit="°" hint="0° = face A ⊥ eixo X">
                    <NumInput value={inputs.alpha} step={1} onChange={v => set('alpha', v)} />
                  </Field>
                )}
                <Field label="Cd — coef. arrasto placa">
                  <NumInput value={inputs.Cd_placa} step={0.01} min={0} onChange={v => set('Cd_placa', v)} />
                </Field>
              </div>
              <InfoBox>
                <p className="font-semibold">Classe A — Edificação (NBR 6123 §6.2)</p>
                <p>Maior dimensão (L={inputs.L} m, h_p={inputs.h_p} m) ≤ 20 m. Totens sempre Classe A.</p>
              </InfoBox>
            </Block>

            {/* Bloco 4 — Parâmetros de vento */}
            <Block title="4 — Parâmetros de Vento (NBR 6123)">
              <div className="grid grid-cols-3 gap-3">
                <Field label="V₀ — velocidade básica" unit="m/s" hint="Isopletas NBR 6123 Fig.1">
                  <NumInput value={inputs.V0} step={1} min={0} onChange={v => set('V0', v)} />
                </Field>
                <Field label="S1 — fator topográfico" hint="Plano=1,00 / Vale=0,90 / Topo=1,10">
                  <NumInput value={inputs.S1} step={0.01} min={0} onChange={v => set('S1', v)} />
                </Field>
                <Field label="S3 — fator estatístico" hint="Geral=1,00 / Temporário=0,88">
                  <NumInput value={inputs.S3} step={0.01} min={0} onChange={v => set('S3', v)} />
                </Field>
              </div>
              <Field label="Categoria de rugosidade">
                <select
                  className={inputCls}
                  value={inputs.categoria}
                  onChange={e => set('categoria', e.target.value as Categoria)}
                >
                  {(Object.keys(CAT_LABELS) as Categoria[]).map(c => (
                    <option key={c} value={c}>{CAT_LABELS[c]}</option>
                  ))}
                </select>
              </Field>
              <InfoBox>
                <p className="font-semibold">Categoria {inputs.categoria} — Parâmetros S2 (NBR 6123 §6.3)</p>
                <div className="grid grid-cols-4 gap-x-4 mt-1">
                  <span>b = {cat.b.toFixed(2)}</span>
                  <span>Fr = {cat.Fr.toFixed(2)}</span>
                  <span>p = {cat.p.toFixed(3)}</span>
                  <span>z<sub>min</sub> = {cat.z_min} m</span>
                </div>
              </InfoBox>
            </Block>

            {/* ── Results ── */}
            {r && (
              <div className="space-y-4">
                <div className="rounded-lg border border-primary/30 bg-primary/[0.03] p-4 space-y-4">
                  {/* Critical direction header */}
                  <div className="flex items-center gap-2">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                    <span className="text-sm font-semibold text-foreground">
                      Direção crítica: {r.critical.theta}°
                    </span>
                    <span className="text-sm text-muted-foreground">
                      — |M| resultante = <span className="font-bold text-primary">{fmt4(r.critical.M_res)} tf·m</span>
                    </span>
                  </div>

                  {/* Cards */}
                  <div className="grid grid-cols-3 gap-3">
                    <ResultCard label="N — Normal (peso próprio)" unit="tf" value={r.critical.N} />
                    <ResultCard label="Vx — Cortante X" unit="tf" value={r.critical.Vx} />
                    <ResultCard label="Vy — Cortante Y" unit="tf" value={r.critical.Vy} />
                    <ResultCard label="Mx — Momento em X" unit="tf·m" value={r.critical.Mx} highlight />
                    <ResultCard label="My — Momento em Y" unit="tf·m" value={r.critical.My} highlight />
                    <ResultCard label="T — Torção" unit="tf·m" value={0} />
                  </div>

                  {/* Wind info */}
                  <div className="rounded-md bg-muted/40 border border-border px-3 py-2 text-[11px] text-muted-foreground space-y-1 font-mono">
                    <p className="font-sans font-medium text-foreground text-xs mb-1">
                      Parâmetros de vento — V₀·S1·S3 = {inputs.V0}·{inputs.S1}·{inputs.S3} / Cat.{inputs.categoria}
                    </p>
                    <p>
                      S2(z_cp = {fmt1(r.wind.z_cp)} m) = {fmt4(r.wind.S2_cp)}
                      {'  →  '}Vp = {r.wind.Vp_cp.toFixed(2)} m/s
                      {'  →  '}q = {fmt1(r.wind.q_cp_Pa)} Pa
                    </p>
                    <p>
                      S2(z_topo = {fmt1(inputs.H)} m) = {fmt4(r.wind.S2_topo)}
                      {'  →  '}Vp = {r.wind.Vp_topo.toFixed(2)} m/s
                      {'  →  '}q = {fmt1(r.wind.q_topo_Pa)} Pa
                    </p>
                  </div>

                  {/* Toggle envoltória */}
                  <button
                    onClick={() => setShowEnvoltoria(v => !v)}
                    className="flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                  >
                    {showEnvoltoria ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    {showEnvoltoria ? 'Ocultar' : 'Ver'} envoltória de esforços
                  </button>

                  {showEnvoltoria && (
                    <EnvoltoriaTable directions={r.directions} critical={r.critical} />
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

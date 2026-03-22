import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calculator, 
  Layers, 
  Settings2, 
  Info, 
  ChevronRight, 
  AlertCircle,
  Download,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { cn } from './lib/utils';

// --- Types ---
interface CalculationResults {
  as: number; // mm2
  asCm2: number; // cm2
  rho: number;
  rhoMin: number;
  rhoMax: number;
  a: number; // cm
  c: number; // cm
  phi: number;
  status: 'ok' | 'warning' | 'error';
  message?: string;
  // Shear results
  vc: number; // kg
  vs: number; // kg
  vn: number; // kg
  stirrupDiameter: number; // mm
  stirrupSpacing: number; // cm
  stirrupStatus: 'ok' | 'warning' | 'error';
  stirrupMessage?: string;
  av: number; // cm2
}

export default function App() {
  // --- State ---
  const [mu, setMu] = useState<number>(15); // t.m
  const [vu, setVu] = useState<number>(8); // t
  const [b, setB] = useState<number>(30); // cm
  const [h, setH] = useState<number>(60); // cm
  const [fc, setFc] = useState<number>(210); // kg/cm2
  const [fy, setFy] = useState<number>(4200); // kg/cm2
  const [fyt, setFyt] = useState<number>(4200); // kg/cm2
  const [rec, setRec] = useState<number>(4); // cm
  const [stirrupPhi, setStirrupPhi] = useState<number>(8); // mm
  
  const [results, setResults] = useState<CalculationResults | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // --- Calculation Function ---
  const handleCalculate = () => {
    setIsCalculating(true);
    
    // Simulate a brief calculation delay for UX
    setTimeout(() => {
      // --- Flexion ---
      const phi = 0.9;
      const beta1 = fc <= 280 ? 0.85 : Math.max(0.65, 0.85 - (0.05 * (fc - 280)) / 70);
      const muKgCm = mu * 1000 * 100;
      const d = h - rec;
      
      const rhoMin1 = (0.8 * Math.sqrt(fc)) / fy;
      const rhoMin2 = 14 / fy;
      const rhoMin = Math.max(rhoMin1, rhoMin2);
      const rhoMax = (0.85 * fc * beta1 / fy) * (0.003 / (0.003 + 0.005));

      const rn = muKgCm / (phi * b * Math.pow(d, 2));
      const discriminant = 1 - (2 * rn) / (0.85 * fc);
      
      let flexionRes: any = { as: 0, rho: 0, rhoMin, rhoMax, a: 0, c: 0, phi, status: 'ok' };

      if (discriminant < 0) {
        flexionRes = { ...flexionRes, status: 'error', message: 'Sección insuficiente para Mu.' };
      } else {
        const rho = (0.85 * fc / fy) * (1 - Math.sqrt(discriminant));
        let asCm2 = rho * b * d;
        
        // Apply minimum reinforcement
        if (rho < rhoMin) {
          asCm2 = rhoMin * b * d;
          flexionRes.status = 'warning';
          flexionRes.message = 'Cuantía inferior a la mínima. Se ha ajustado al acero mínimo reglamentario.';
        } else if (rho > rhoMax) {
          flexionRes.status = 'error';
          flexionRes.message = 'Sección sobre-reforzada. Se requiere armadura de refuerzo a compresión (doble refuerzo) o se recomienda aumentar el peralte H para cumplir con la ductilidad (εt ≥ 0.005).';
        }

        const a = (asCm2 * fy) / (0.85 * fc * b);
        flexionRes = {
          ...flexionRes,
          as: asCm2 * 100, // mm2
          asCm2: asCm2, // cm2
          rho,
          a,
          c: a / beta1,
        };
      }

      // --- Shear ---
      const phiV = 0.75;
      const vuKg = vu * 1000;
      const vc = 0.53 * Math.sqrt(fc) * b * d;
      let vs = 0;
      let stirrupSpacing = 0;
      let stirrupStatus: 'ok' | 'warning' | 'error' = 'ok';
      let stirrupMessage = '';

      const av = 2 * (Math.PI * Math.pow(stirrupPhi / 10, 2) / 4); // cm2

      if (vuKg > phiV * 2.1 * Math.sqrt(fc) * b * d) {
        stirrupStatus = 'error';
        stirrupMessage = 'Sección insuficiente para cortante.';
      } else {
        if (vuKg > phiV * vc) {
          vs = (vuKg / phiV) - vc;
          stirrupSpacing = (av * fyt * d) / vs;
        } else {
          vs = 0;
          const sMin1 = (av * fyt) / (0.2 * Math.sqrt(fc) * b);
          const sMin2 = (av * fyt) / (3.5 * b);
          stirrupSpacing = Math.min(sMin1, sMin2);
          stirrupMessage = vuKg < 0.5 * phiV * vc ? 'Refuerzo mín. recomendado' : 'Refuerzo mín. requerido';
        }

        let sMax = Math.min(d / 2, 60);
        if (vs > 1.1 * Math.sqrt(fc) * b * d) sMax = Math.min(d / 4, 30);
        stirrupSpacing = Math.min(stirrupSpacing, sMax);
      }

      setResults({
        ...flexionRes,
        vc,
        vs,
        vn: vc + vs,
        stirrupDiameter: stirrupPhi,
        stirrupSpacing,
        stirrupStatus,
        stirrupMessage,
        av
      });
      setIsCalculating(false);
    }, 400);
  };

  // Initial calculation
  useEffect(() => {
    handleCalculate();
  }, []);

  const finalAs = results?.as || 0;
  const finalAsCm2 = results?.asCm2 || 0;

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 data-grid-bg pointer-events-none" />
      
      {/* Header */}
      <header className="border-b border-brand-primary/10 bg-brand-secondary/80 backdrop-blur-md z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-primary flex items-center justify-center rounded-sm">
              <Layers className="text-brand-accent w-6 h-6" />
            </div>
            <div>
              <h1 className="font-serif italic text-xl tracking-tight leading-none">ConcreteSection</h1>
              <p className="text-[10px] font-mono uppercase tracking-widest opacity-50">RC Beam Designer v1.0</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button className="p-2 hover:bg-brand-primary hover:text-brand-secondary transition-colors rounded-full">
              <Settings2 size={18} />
            </button>
            <button className="px-4 py-1.5 bg-brand-primary text-brand-secondary text-xs font-mono uppercase tracking-wider rounded-sm hover:bg-brand-primary/90 transition-all flex items-center gap-2">
              <Download size={14} />
              Export PDF
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 z-10">
        
        {/* Left Column: Inputs */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-brand-primary/10 p-6 rounded-sm shadow-sm">
            <div className="flex items-center gap-2 mb-6">
              <Calculator size={16} className="text-brand-primary/60" />
              <h2 className="font-serif italic text-lg">Parámetros de Diseño</h2>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <InputGroup 
                  label="Momento (Mu)" 
                  value={mu} 
                  onChange={setMu} 
                  unit="t·m" 
                  step={0.1}
                />
                <InputGroup 
                  label="Cortante (Vu)" 
                  value={vu} 
                  onChange={setVu} 
                  unit="t" 
                  step={0.1}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <InputGroup 
                  label="Base (b)" 
                  value={b} 
                  onChange={setB} 
                  unit="cm" 
                />
                <InputGroup 
                  label="Peralte (H)" 
                  value={h} 
                  onChange={setH} 
                  unit="cm" 
                />
              </div>

              <div className="pt-4 border-t border-brand-primary/5">
                <div className="flex items-center gap-2 mb-4">
                  <Settings2 size={14} className="text-brand-primary/40" />
                  <span className="text-[10px] font-mono uppercase tracking-wider opacity-40">Materiales & Estribos</span>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <InputGroup 
                    label="f'c" 
                    value={fc} 
                    onChange={setFc} 
                    unit="kg/cm²" 
                  />
                  <InputGroup 
                    label="fy" 
                    value={fy} 
                    onChange={setFy} 
                    unit="kg/cm²" 
                  />
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <InputGroup 
                    label="Ø Estribo" 
                    value={stirrupPhi} 
                    onChange={setStirrupPhi} 
                    unit="mm" 
                  />
                  <InputGroup 
                    label="Recub." 
                    value={rec} 
                    onChange={setRec} 
                    unit="cm" 
                  />
                </div>
              </div>

              <button 
                onClick={handleCalculate}
                disabled={isCalculating}
                className={cn(
                  "w-full py-4 bg-brand-primary text-brand-secondary font-mono uppercase tracking-widest text-sm rounded-sm transition-all flex items-center justify-center gap-3",
                  isCalculating ? "opacity-50 cursor-not-allowed" : "hover:bg-brand-primary/90 active:scale-[0.98]"
                )}
              >
                {isCalculating ? (
                  <div className="w-4 h-4 border-2 border-brand-accent border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Calculator size={18} className="text-brand-accent" />
                )}
                {isCalculating ? 'Calculando...' : 'Realizar Cálculo'}
              </button>
            </div>
          </section>

          <section className="bg-brand-primary text-brand-secondary p-6 rounded-sm">
            <div className="flex items-center gap-2 mb-4">
              <Info size={16} className="text-brand-accent" />
              <h3 className="font-serif italic text-md">Nota Técnica</h3>
            </div>
            <p className="text-xs leading-relaxed opacity-70">
              Cálculo basado en ACI 318. φ_flexión = 0.9, φ_cortante = 0.75. Los estribos se calculan para 2 ramas.
            </p>
          </section>
        </div>

        {/* Right Column: Results & Visualization */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Main Result Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Flexion Results */}
            <div className="bg-white border border-brand-primary/10 rounded-sm shadow-sm overflow-hidden">
              <div className="p-6 border-b border-brand-primary/5">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-40 block mb-2">Armadura Principal (As)</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-serif font-bold tracking-tighter">
                    {!results || results.status === 'error' ? '---' : finalAsCm2.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-lg font-mono opacity-40">cm²</span>
                </div>
                <div className="text-[10px] font-mono opacity-30 mt-1">
                  Equivalente a {finalAs.toLocaleString(undefined, { maximumFractionDigits: 1 })} mm²
                </div>
                <div className={cn(
                  "mt-4 px-3 py-1 rounded-full inline-flex items-center gap-2 border text-[10px] font-bold uppercase tracking-wider",
                  results?.status === 'ok' && "bg-emerald-50 border-emerald-200 text-emerald-700",
                  results?.status === 'warning' && "bg-amber-50 border-amber-200 text-amber-700",
                  results?.status === 'error' && "bg-red-50 border-red-200 text-red-700"
                )}>
                  {results?.status === 'ok' ? 'Diseño Dúctil' : results?.status === 'warning' ? 'Cuantía Mínima' : 'Rediseño Requerido'}
                </div>
                {results?.message && (
                  <div className={cn(
                    "mt-3 p-3 rounded-sm border text-[10px] font-mono leading-relaxed",
                    results.status === 'error' ? "bg-red-50 border-red-100 text-red-800" : "bg-amber-50 border-amber-100 text-amber-800"
                  )}>
                    <div className="flex gap-2">
                      <AlertCircle size={12} className="shrink-0 mt-0.5" />
                      <span>{results.message}</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 divide-x divide-brand-primary/5">
                <StatBox label="Cuantía ρ" value={results?.rho.toFixed(5) || '---'} />
                <StatBox label="Eje Neutro c" value={results ? `${results.c.toFixed(2)} cm` : '---'} />
              </div>
            </div>

            {/* Shear Results */}
            <div className="bg-white border border-brand-primary/10 rounded-sm shadow-sm overflow-hidden">
              <div className="p-6 border-b border-brand-primary/5">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-40 block mb-2">Estribos (Distribución)</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-serif font-bold tracking-tighter">
                    {!results || results.stirrupStatus === 'error' ? '---' : `Ø${results.stirrupDiameter}`}
                  </span>
                  <span className="text-lg font-mono opacity-40">@</span>
                  <span className="text-4xl font-serif font-bold tracking-tighter">
                    {!results || results.stirrupStatus === 'error' ? '---' : Math.floor(results.stirrupSpacing * 10)}
                  </span>
                  <span className="text-lg font-mono opacity-40">mm</span>
                </div>
                <div className="text-[10px] font-mono opacity-30 mt-1">
                  Sección Av: {(results?.av || 0).toFixed(2)} cm² (2 ramas)
                </div>
                <div className={cn(
                  "mt-4 px-3 py-1 rounded-full inline-flex items-center gap-2 border text-[10px] font-bold uppercase tracking-wider",
                  results?.stirrupStatus === 'ok' && "bg-emerald-50 border-emerald-200 text-emerald-700",
                  results?.stirrupStatus === 'warning' && "bg-amber-50 border-amber-200 text-amber-700",
                  results?.stirrupStatus === 'error' && "bg-red-50 border-red-200 text-red-700"
                )}>
                  {results?.stirrupStatus === 'ok' ? 'OK' : results?.stirrupStatus === 'warning' ? 'Aviso' : 'Error'}
                </div>
              </div>
              <div className="grid grid-cols-2 divide-x divide-brand-primary/5">
                <StatBox label="Vs Requerido" value={results ? `${(results.vs / 1000).toFixed(2)} t` : '---'} />
                <StatBox label="Separación" value={results ? `${(results.stirrupSpacing).toFixed(1)} cm` : '---'} />
              </div>
            </div>
          </div>

          {/* Visualization Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white border border-brand-primary/10 p-6 rounded-sm shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Maximize2 size={16} className="text-brand-primary/60" />
                  <h3 className="font-serif italic text-lg">Esquema de Sección</h3>
                </div>
              </div>
              
              <div className="flex-1 flex items-center justify-center p-8 bg-brand-secondary/30 rounded-sm border border-dashed border-brand-primary/10 min-h-[300px]">
                {results ? (
                  <BeamDiagram b={b} h={h} rec={rec} as={finalAs} stirrupPhi={results.stirrupDiameter} stirrupS={results.stirrupSpacing} />
                ) : (
                  <p className="text-xs font-mono opacity-30">Realice el cálculo para ver el esquema</p>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-white border border-brand-primary/10 p-6 rounded-sm shadow-sm">
                <h3 className="font-serif italic text-lg mb-4">Detalles de Cortante</h3>
                <div className="space-y-3">
                  <SummaryRow label="Vn (Nominal)" value={results ? `${(results.vn / 1000).toFixed(2)} t` : '---'} />
                  <SummaryRow label="phi * Vn" value={results ? `${(0.75 * results.vn / 1000).toFixed(2)} t` : '---'} />
                  <SummaryRow label="Sección Estribo (Av)" value={results ? `${results.av.toFixed(2)} cm²` : '---'} />
                  <SummaryRow label="Estado" value={results?.stirrupMessage || '---'} />
                </div>
              </div>
              
              <div className="bg-brand-accent/10 border border-brand-accent/20 p-4 rounded-sm">
                <p className="text-[10px] font-mono text-brand-primary/80 leading-relaxed">
                  * El área de acero calculada es el valor teórico. Se debe seleccionar una combinación de barras comerciales que cubra este requerimiento.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-6 border-t border-brand-primary/5 text-center">
        <p className="text-[10px] font-mono uppercase tracking-widest opacity-30">
          Engineering Tool &copy; 2024 • Built for Precision
        </p>
      </footer>
    </div>
  );
}

// --- Subcomponents ---

function InputGroup({ label, value, onChange, unit, step = 1, description }: { 
  label: string, 
  value: number, 
  onChange: (v: number) => void, 
  unit: string,
  step?: number,
  description?: string
}) {
  return (
    <div className="group">
      <div className="flex justify-between items-baseline mb-1.5">
        <label className="text-[11px] font-mono uppercase tracking-wider opacity-60 group-hover:opacity-100 transition-opacity">
          {label}
        </label>
        {description && (
          <span className="text-[9px] font-serif italic opacity-30">{description}</span>
        )}
      </div>
      <div className="relative">
        <input 
          type="number" 
          value={value} 
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          step={step}
          className="w-full bg-brand-secondary/50 border border-brand-primary/10 px-3 py-2.5 font-mono text-sm focus:outline-none focus:border-brand-primary focus:bg-white transition-all rounded-sm"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono opacity-40 pointer-events-none">
          {unit}
        </span>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string, value: string }) {
  return (
    <div className="p-4 flex flex-col gap-1">
      <span className="text-[9px] font-mono uppercase tracking-wider opacity-40">{label}</span>
      <span className="text-sm font-mono font-medium">{value}</span>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string, value: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-brand-primary/5 last:border-0">
      <span className="text-xs opacity-60">{label}</span>
      <span className="text-xs font-mono font-bold">{value}</span>
    </div>
  );
}

function BeamDiagram({ b, h, rec, as, stirrupPhi, stirrupS }: { b: number, h: number, rec: number, as: number, stirrupPhi: number, stirrupS: number }) {
  // Scale factor to fit in container
  const maxDim = Math.max(b, h);
  const scale = 200 / maxDim;
  
  const width = b * scale;
  const height = h * scale;
  const d = (h - rec) * scale;
  const stirrupOffset = 5; // visual offset for stirrup from edge
  
  return (
    <svg width={width + 60} height={height + 60} viewBox={`-30 -30 ${width + 60} ${height + 60}`} className="overflow-visible">
      {/* Beam Body */}
      <rect 
        x="0" 
        y="0" 
        width={width} 
        height={height} 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="2" 
        className="text-brand-primary"
      />
      
      {/* Concrete Hatch Pattern */}
      <pattern id="concrete" width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.5" fill="currentColor" className="text-brand-primary/20" />
        <circle cx="7" cy="8" r="0.5" fill="currentColor" className="text-brand-primary/20" />
      </pattern>
      <rect x="0" y="0" width={width} height={height} fill="url(#concrete)" />

      {/* Stirrup (Estribo) */}
      <rect 
        x={stirrupOffset} 
        y={stirrupOffset} 
        width={width - stirrupOffset * 2} 
        height={height - stirrupOffset * 2} 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="1.5" 
        rx="4"
        className="text-brand-primary/40"
      />

      {/* Reinforcement (Bottom) */}
      <line 
        x1={stirrupOffset + 5} 
        y1={d} 
        x2={width - stirrupOffset - 5} 
        y2={d} 
        stroke="currentColor" 
        strokeWidth="4" 
        strokeLinecap="round"
        className="text-brand-primary"
      />
      
      {/* Labels & Dimensions */}
      <g className="text-[10px] font-mono opacity-40">
        <line x1="0" y1={height + 10} x2={width} y2={height + 10} stroke="currentColor" strokeWidth="1" />
        <text x={width / 2} y={height + 25} textAnchor="middle">{b} cm</text>
        
        <line x1={width + 10} y1="0" x2={width + 10} y2={height} stroke="currentColor" strokeWidth="1" />
        <text x={width + 25} y={height / 2} textAnchor="middle" transform={`rotate(90, ${width + 25}, ${height / 2})`}>{h} cm</text>
      </g>

      {/* Info Callout */}
      <g transform={`translate(${width / 2}, ${d + 20})`}>
        <text textAnchor="middle" className="text-[9px] font-mono font-bold fill-brand-primary">
          As: {as.toFixed(0)} mm²
        </text>
        <text textAnchor="middle" dy="12" className="text-[8px] font-mono fill-brand-primary/60">
          Est: Ø{stirrupPhi} @ {Math.floor(stirrupS * 10)}mm
        </text>
      </g>
    </svg>
  );
}

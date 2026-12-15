'use client';

export default function ConfiguracionPage() {
  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      <div>
        <h1 className="text-xl font-black text-slate-800">⚙️ Configuración</h1>
        <p className="text-xs text-slate-400 mt-0.5">Ajustes generales del sistema</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
        <p className="text-4xl mb-3">🚧</p>
        <p className="text-slate-600 font-bold text-sm">Módulo en construcción</p>
        <p className="text-slate-400 text-xs mt-1">Pronto podrás ajustar la configuración del sistema aquí.</p>
      </div>
    </div>
  );
}

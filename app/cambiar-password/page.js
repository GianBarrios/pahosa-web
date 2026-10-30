'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

export default function CambiarPasswordPage() {
  const router = useRouter();
  const [nuevaPass,    setNuevaPass]    = useState('');
  const [confirmaPass, setConfirmaPass] = useState('');
  const [verPass,      setVerPass]      = useState(false);
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');
  const [nombre,       setNombre]       = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) { router.replace('/login'); return; }
      const { data: p } = await supabase.from('profiles').select('nombre, must_change_password').eq('id', session.user.id).single();
      // Si ya cambió la contraseña, redirigir al dashboard
      if (p && !p.must_change_password) { router.replace('/dashboard'); return; }
      setNombre(p?.nombre || '');
    });
  }, [router]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (nuevaPass.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nuevaPass !== confirmaPass) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setGuardando(true);
    try {
      // 1. Cambiar la contraseña en Supabase Auth
      const { error: errPass } = await supabase.auth.updateUser({ password: nuevaPass });
      if (errPass) throw errPass;

      // 2. Marcar que ya no necesita cambiar contraseña
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('profiles').update({ must_change_password: false }).eq('id', user.id);

      // 3. Ir al dashboard
      router.replace('/dashboard');
    } catch (err) {
      setError(err.message || 'Error al cambiar la contraseña.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="min-h-full flex items-center justify-center bg-[#f5f5f5] px-4 py-12">
      <div className="w-full max-w-md">

        {/* Encabezado */}
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 rounded-[18px] bg-[#f5f5f5] border-2 border-[#171717] items-center justify-center mb-4">
            <svg className="w-8 h-8 text-[#0a0a0a]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-[#0a0a0a]">Cambio de contraseña</h1>
          <p className="text-[#737373] text-sm mt-2">
            {nombre ? `Hola ${nombre}, debes` : 'Debes'} crear una contraseña nueva antes de continuar.
          </p>
        </div>

        {/* Aviso */}
        <div className="flex items-start gap-3 bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-4 py-3 mb-6">
          <svg className="w-5 h-5 text-[#0a0a0a] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="text-[#0a0a0a] text-sm">
            Tu cuenta fue creada con una contraseña temporal. Por seguridad, debes establecer una contraseña personal.
          </p>
        </div>

        {/* Formulario */}
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-6">
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Nueva contraseña */}
            <div>
              <label className="block text-sm font-medium text-[#0a0a0a] mb-1.5">Nueva contraseña</label>
              <div className="relative">
                <input
                  type={verPass ? 'text' : 'password'}
                  value={nuevaPass}
                  onChange={e => setNuevaPass(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  required
                  minLength={8}
                  className="w-full pr-11 pl-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-[#f5f5f5] focus:bg-white focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]"
                />
                <button type="button" onClick={() => setVerPass(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#171717]">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    {verPass
                      ? <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                      : <><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></>
                    }
                  </svg>
                </button>
              </div>
              {/* Indicador de fortaleza */}
              {nuevaPass && (
                <div className="mt-2 flex gap-1">
                  {[1,2,3,4].map(i => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${
                      nuevaPass.length >= i * 2
                        ? nuevaPass.length >= 12 ? 'bg-[#0a0a0a]'
                          : nuevaPass.length >= 8  ? 'bg-[#171717]'
                          : 'bg-[#e7000b]'
                        : 'bg-[#e5e5e5]'
                    }`} />
                  ))}
                  <span className="text-xs text-[#737373] ml-1 self-center">
                    {nuevaPass.length < 8 ? 'Muy corta' : nuevaPass.length < 12 ? 'Aceptable' : 'Segura'}
                  </span>
                </div>
              )}
            </div>

            {/* Confirmar contraseña */}
            <div>
              <label className="block text-sm font-medium text-[#0a0a0a] mb-1.5">Confirmar contraseña</label>
              <input
                type={verPass ? 'text' : 'password'}
                value={confirmaPass}
                onChange={e => setConfirmaPass(e.target.value)}
                placeholder="Repite la contraseña"
                required
                className={`w-full px-4 py-2.5 border rounded-[18px] text-sm bg-[#f5f5f5] focus:bg-white focus:outline-none focus:ring-2 ${
                  confirmaPass && nuevaPass !== confirmaPass
                    ? 'border-[#e7000b] focus:border-[#e7000b] focus:ring-[#fee2e2]'
                    : confirmaPass && nuevaPass === confirmaPass
                    ? 'border-[#171717] focus:border-[#0a0a0a] focus:ring-[#f5f5f5]'
                    : 'border-[#e5e5e5] focus:border-[#0a0a0a] focus:ring-[#f5f5f5]'
                }`}
              />
              {confirmaPass && nuevaPass === confirmaPass && (
                <p className="text-[#0a0a0a] text-xs mt-1 flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  Las contraseñas coinciden
                </p>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-4 py-3">
                <svg className="w-4 h-4 text-[#e7000b] mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                </svg>
                <p className="text-[#e7000b] text-sm">{error}</p>
              </div>
            )}

            {/* Botón */}
            <button
              type="submit"
              disabled={guardando || nuevaPass !== confirmaPass || nuevaPass.length < 8}
              className="w-full bg-[#0a0a0a] hover:bg-[#0a0a0a] disabled:opacity-50 disabled:cursor-not-allowed text-[#0a0a0a] font-semibold rounded-[18px] py-2.5 text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {guardando ? (
                <>
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Guardando...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  Establecer nueva contraseña
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-[#737373] text-xs mt-6">Soporte Tecnico · v2.0.0</p>
      </div>
    </div>
  );
}

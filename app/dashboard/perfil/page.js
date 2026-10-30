'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';

const AVATAR_COLORS = [
  'bg-[#0a0a0a]','bg-[#0a0a0a]','bg-[#0a0a0a]',
  'bg-[#0a0a0a]','bg-[#f5f5f5]','bg-[#f5f5f5]',
];

export default function PerfilPage() {
  const [perfil,       setPerfil]       = useState(null);
  const [nuevaPass,    setNuevaPass]    = useState('');
  const [confirmaPass, setConfirmaPass] = useState('');
  const [verPass,      setVerPass]      = useState(false);
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');
  const [exito,        setExito]        = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return;
      const { data } = await supabase
        .from('profiles')
        .select('nombre, rol')
        .eq('id', session.user.id)
        .single();
      setPerfil({ ...data, email: session.user.email });
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setExito(false);
    if (nuevaPass.length < 8) { setError('La contraseña debe tener al menos 8 caracteres.'); return; }
    if (nuevaPass !== confirmaPass) { setError('Las contraseñas no coinciden.'); return; }
    setGuardando(true);
    try {
      const { error: errPass } = await supabase.auth.updateUser({ password: nuevaPass });
      if (errPass) throw errPass;
      setNuevaPass('');
      setConfirmaPass('');
      setExito(true);
    } catch (err) {
      setError(err.message || 'Error al cambiar la contraseña.');
    } finally {
      setGuardando(false);
    }
  }

  const nombre       = perfil?.nombre || 'Usuario';
  const iniciales    = nombre.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const avatarColor  = AVATAR_COLORS[nombre.charCodeAt(0) % AVATAR_COLORS.length];
  const esSupervisor = perfil?.rol === 'supervisor';

  const fortaleza = nuevaPass.length >= 12 ? 'Segura'
    : nuevaPass.length >= 8  ? 'Aceptable'
    : 'Muy corta';
  const barColor = nuevaPass.length >= 12 ? 'bg-[#0a0a0a]'
    : nuevaPass.length >= 8  ? 'bg-[#171717]'
    : 'bg-[#e7000b]';

  return (
    <div className="p-6 max-w-lg mx-auto space-y-5">

      {/* Encabezado */}
      <div>
        <h1 className="text-xl font-black text-[#0a0a0a]">Mi Perfil</h1>
        <p className="text-sm text-[#737373] mt-0.5">Información de tu cuenta y seguridad</p>
      </div>

      {/* Tarjeta de usuario */}
      <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5 flex items-center gap-4">
        <div className={`w-14 h-14 ${avatarColor} rounded-[18px] flex items-center justify-center font-bold text-white text-lg shrink-0`}>
          {iniciales}
        </div>
        <div>
          <p className="text-[#0a0a0a] font-bold text-base">{nombre}</p>
          <p className="text-[#737373] text-sm mt-0.5">{perfil?.email || '—'}</p>
          <span className={`inline-flex items-center text-[10px] font-semibold rounded-full px-2 py-0.5 mt-1.5 border ${
            esSupervisor
              ? 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
              : 'bg-[#e5e5e5] text-[#171717] border-[#e5e5e5]'
          }`}>
            {esSupervisor ? '★ Supervisor' : '⚙ Técnico'}
          </span>
        </div>
      </div>

      {/* Formulario cambio de contraseña */}
      <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-8 h-8 rounded-[18px] bg-[#f5f5f5] border border-[#f5f5f5] flex items-center justify-center">
            <svg className="w-4 h-4 text-[#0a0a0a]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#0a0a0a]">Cambiar contraseña</h2>
            <p className="text-xs text-[#737373]">Mínimo 8 caracteres</p>
          </div>
        </div>

        {exito && (
          <div className="flex items-start gap-2.5 bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-4 py-3 mb-4">
            <svg className="w-4 h-4 text-[#0a0a0a] mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            <p className="text-[#0a0a0a] text-sm font-medium">Contraseña actualizada correctamente.</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Nueva contraseña */}
          <div>
            <label className="block text-sm font-medium text-[#0a0a0a] mb-1.5">Nueva contraseña</label>
            <div className="relative">
              <input
                type={verPass ? 'text' : 'password'}
                value={nuevaPass}
                onChange={e => { setNuevaPass(e.target.value); setExito(false); }}
                placeholder="Mínimo 8 caracteres"
                required
                minLength={8}
                className="w-full pr-11 pl-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm text-[#0a0a0a] placeholder-[#737373] bg-[#f5f5f5] focus:bg-white focus:border-[#0a0a0a] focus:outline-none"
              />
              <button type="button" onClick={() => setVerPass(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#171717] p-0.5">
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
              <div className="mt-2 flex items-center gap-1">
                {[1,2,3,4].map(i => (
                  <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${
                    nuevaPass.length >= i * 2 ? barColor : 'bg-[#e5e5e5]'
                  }`} />
                ))}
                <span className="text-xs text-[#737373] ml-1">{fortaleza}</span>
              </div>
            )}
          </div>

          {/* Confirmar contraseña */}
          <div>
            <label className="block text-sm font-medium text-[#0a0a0a] mb-1.5">Confirmar contraseña</label>
            <input
              type={verPass ? 'text' : 'password'}
              value={confirmaPass}
              onChange={e => { setConfirmaPass(e.target.value); setExito(false); }}
              placeholder="Repite la contraseña"
              required
              className={`w-full px-4 py-2.5 border rounded-[18px] text-sm text-[#0a0a0a] placeholder-[#737373] bg-[#f5f5f5] focus:bg-white focus:outline-none ${
                confirmaPass && nuevaPass !== confirmaPass
                  ? 'border-[#e7000b] focus:border-[#e7000b]'
                  : confirmaPass && nuevaPass === confirmaPass
                  ? 'border-[#171717] focus:border-[#0a0a0a]'
                  : 'border-[#e5e5e5] focus:border-[#0a0a0a]'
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
            className="w-full bg-[#0a0a0a] hover:bg-[#0a0a0a] disabled:opacity-50 disabled:cursor-not-allowed text-[#0a0a0a] font-semibold rounded-[18px] py-2.5 text-sm flex items-center justify-center gap-2 transition-colors mt-1"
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
                Actualizar contraseña
              </>
            )}
          </button>
        </form>
      </div>

    </div>
  );
}

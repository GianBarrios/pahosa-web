'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { dominioDeArea } from '../../../lib/areas';
import { MODULOS_ASIGNABLES } from '../../../lib/modulos';

const AREAS_RESPALDO = [{ nombre: 'Pahosa' }, { nombre: 'Alamo' }];

function Avatar({ nombre, size = 'md' }) {
  const iniciales = (nombre || 'U').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const colores   = ['bg-emerald-500','bg-teal-500','bg-indigo-600','bg-sky-600','bg-indigo-500','bg-indigo-500','bg-pink-500','bg-rose-500'];
  const color     = colores[(nombre || 'U').charCodeAt(0) % colores.length];
  const sz        = size === 'lg' ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm';
  return (
    <div className={`${sz} ${color} rounded-2xl flex items-center justify-center font-bold text-white shrink-0`}>
      {iniciales}
    </div>
  );
}

export default function UsuariosPage() {
  const router = useRouter();
  const [usuarios,    setUsuarios]    = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [perfil,      setPerfil]      = useState(null);
  const [busqueda,    setBusqueda]    = useState('');
  const [guardando,   setGuardando]   = useState(null);
  const [modal,       setModal]       = useState(false);
  const [nuevoNombre,  setNuevoNombre]  = useState('');
  const [nuevoRol,     setNuevoRol]     = useState('tecnico');
  const [nuevoEmail,   setNuevoEmail]   = useState('');
  const [nuevaPass,    setNuevaPass]    = useState('');
  const [areas,        setAreas]        = useState(AREAS_RESPALDO);
  const [nuevaArea,    setNuevaArea]    = useState('Pahosa');
  const [errorModal,   setErrorModal]   = useState('');
  const [creando,      setCreando]      = useState(false);
  const [verPass,      setVerPass]      = useState(false);
  const [permisoUsuario,   setPermisoUsuario]   = useState(null); // usuario del que se editan permisos
  const [permisoSeleccion, setPermisoSeleccion] = useState([]);   // módulos o áreas marcadas
  const [permisoTodo,      setPermisoTodo]      = useState(true); // true = sin restricción
  const [passUsuario,      setPassUsuario]      = useState(null); // usuario al que se le resetea la contraseña
  const [passNueva,        setPassNueva]        = useState('');
  const [passVer,          setPassVer]          = useState(false);
  const [passError,        setPassError]        = useState('');
  const [passGuardando,    setPassGuardando]    = useState(false);

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace('/login'); return; }
      const { data: p } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      if (p?.rol !== 'supervisor') { router.replace('/dashboard'); return; }
      setPerfil(p);
      await cargar();
      const { data: a } = await supabase.from('areas_atencion').select('nombre').order('nombre');
      if (a && a.length > 0) { setAreas(a); setNuevaArea(a[0].nombre); }
    }
    init();
  }, [router]);

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (!error) setUsuarios(data || []);
    setCargando(false);
  }

  async function authHeaders() {
    const { data: { session } } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    };
  }

  async function cambiarRol(id, nuevoRol) {
    setGuardando(id);
    const res = await fetch('/api/admin-perfil', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ id, rol: nuevoRol }),
    });
    if (res.ok) setUsuarios(prev => prev.map(u => u.id === id ? { ...u, rol: nuevoRol } : u));
    setGuardando(null);
  }

  async function cambiarEmpresa(id, nuevaEmpresa) {
    setGuardando(id);
    const res = await fetch('/api/admin-perfil', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ id, empresa: nuevaEmpresa }),
    });
    if (res.ok) setUsuarios(prev => prev.map(u => u.id === id ? { ...u, empresa: nuevaEmpresa } : u));
    setGuardando(null);
  }

  function abrirResetPass(u) {
    setPassUsuario(u);
    setPassNueva('');
    setPassVer(false);
    setPassError('');
  }

  async function guardarResetPass(e) {
    e.preventDefault();
    if (passNueva.length < 6) { setPassError('La contraseña debe tener al menos 6 caracteres.'); return; }
    setPassGuardando(true); setPassError('');
    try {
      const res = await fetch('/api/resetear-password', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ id: passUsuario.id, password: passNueva }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al restablecer la contraseña');
      setPassUsuario(null);
    } catch (err) {
      setPassError(err.message || 'Error al restablecer la contraseña');
    } finally {
      setPassGuardando(false);
    }
  }

  function abrirPermisos(u) {
    const esSup = u.rol === 'supervisor';
    const lista = esSup ? u.areas_permitidas : u.modulos_permitidos;
    setPermisoUsuario(u);
    if (Array.isArray(lista) && lista.length > 0) {
      setPermisoTodo(false);
      setPermisoSeleccion(lista);
    } else {
      setPermisoTodo(true);
      setPermisoSeleccion([]);
    }
  }

  function toggleSeleccionPermiso(valor) {
    setPermisoSeleccion(prev => prev.includes(valor) ? prev.filter(v => v !== valor) : [...prev, valor]);
  }

  async function guardarPermisos() {
    if (!permisoUsuario) return;
    const esSup  = permisoUsuario.rol === 'supervisor';
    const campo  = esSup ? 'areas_permitidas' : 'modulos_permitidos';
    const valor  = permisoTodo ? null : permisoSeleccion;
    setGuardando(permisoUsuario.id);
    const res = await fetch('/api/admin-perfil', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ id: permisoUsuario.id, [campo]: valor }),
    });
    if (res.ok) setUsuarios(prev => prev.map(u => u.id === permisoUsuario.id ? { ...u, [campo]: valor } : u));
    setGuardando(null);
    setPermisoUsuario(null);
  }

  function resumenPermiso(u) {
    const esSup = u.rol === 'supervisor';
    const lista = esSup ? u.areas_permitidas : u.modulos_permitidos;
    if (!Array.isArray(lista) || lista.length === 0) return esSup ? 'Todas las áreas' : 'Todos los módulos';
    return esSup ? `${lista.length} área${lista.length !== 1 ? 's' : ''}` : `${lista.length} módulo${lista.length !== 1 ? 's' : ''}`;
  }

  async function eliminarUsuario(id, nombre) {
    if (!confirm(`¿Eliminar permanentemente a "${nombre}"? Esta acción no se puede deshacer.`)) return;
    setGuardando(id);
    try {
      const res = await fetch('/api/eliminar-usuario', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al eliminar');
      setUsuarios(prev => prev.filter(u => u.id !== id));
    } catch (err) {
      alert(`Error al eliminar: ${err.message}`);
    } finally {
      setGuardando(null);
    }
  }

  async function toggleActivo(id, activo) {
    setGuardando(id);
    const res = await fetch('/api/admin-perfil', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ id, activo: !activo }),
    });
    if (res.ok) setUsuarios(prev => prev.map(u => u.id === id ? { ...u, activo: !activo } : u));
    setGuardando(null);
  }

  async function crearUsuario(e) {
    e.preventDefault();
    setErrorModal('');
    setCreando(true);
    try {
      const dominio = dominioDeArea(nuevaArea);
      const email = nuevoEmail.includes('@') ? nuevoEmail : `${nuevoEmail}${dominio}`;
      const res = await fetch('/api/crear-usuario', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ email, password: nuevaPass, nombre: nuevoNombre, rol: nuevoRol, empresa: nuevaArea }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al crear usuario');
      setModal(false);
      setNuevoNombre(''); setNuevoRol('tecnico'); setNuevoEmail(''); setNuevaPass(''); setNuevaArea(areas[0]?.nombre || 'Pahosa');
      await cargar();
    } catch (err) {
      setErrorModal(err.message || 'Error al crear usuario');
    } finally {
      setCreando(false);
    }
  }

  const filtrados = usuarios.filter(u => {
    const q = busqueda.toLowerCase();
    return !q ||
      (u.nombre  || '').toLowerCase().includes(q) ||
      (u.empresa || '').toLowerCase().includes(q) ||
      (u.rol     || '').toLowerCase().includes(q);
  });

  const supervisores = filtrados.filter(u => u.rol === 'supervisor');
  const tecnicos     = filtrados.filter(u => u.rol !== 'supervisor');

  const opcionesPermiso = permisoUsuario
    ? (permisoUsuario.rol === 'supervisor'
        ? areas.map(a => ({ valor: a.nombre, label: a.nombre }))
        : MODULOS_ASIGNABLES.map(m => ({ valor: m.href, label: m.label })))
    : [];

  function UserCard({ u }) {
    const esMiPerfil = u.id === perfil?.id;
    const esSup      = u.rol === 'supervisor';
    const activo     = u.activo !== false;
    return (
      <div className={`bg-white border-2 rounded-2xl p-4 flex gap-4 items-start shadow transition-all card-hover ${
        !activo ? 'opacity-60 border-slate-300' : 'border-slate-300 hover:border-indigo-300'
      }`}>
        <Avatar nombre={u.nombre} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-slate-800 text-sm truncate">
                {u.nombre || 'Sin nombre'}
                {esMiPerfil && <span className="ml-1.5 text-[10px] bg-indigo-100 text-indigo-700 rounded-full px-1.5 py-0.5 font-medium">Tú</span>}
              </p>
              <p className="text-slate-400 text-xs mt-0.5">{u.empresa || 'Sin empresa'}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold rounded-full px-2 py-1 border ${
                activo ? 'bg-emerald-100 text-emerald-800 border-emerald-400' : 'bg-red-100 text-red-800 border-red-400'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${activo ? 'bg-emerald-500' : 'bg-red-500'}`} />
                {activo ? 'Activo' : 'Inactivo'}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
            {/* Selector de rol */}
            <div className="flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
              </svg>
              <select
                value={u.rol || 'tecnico'}
                disabled={guardando === u.id || esMiPerfil}
                onChange={e => cambiarRol(u.id, e.target.value)}
                className="text-xs border border-slate-400 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-slate-700"
              >
                <option value="tecnico">Técnico</option>
                <option value="supervisor">Supervisor</option>
              </select>
            </div>

            {/* Selector de área de atención */}
            <div className="flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-19.5 0v6a2.25 2.25 0 002.25 2.25h15a2.25 2.25 0 002.25-2.25v-6m-19.5 0h19.5M6 15h.008v.008H6V15zm3 0h.008v.008H9V15z" />
              </svg>
              <select
                value={areas.find(a => a.nombre.toUpperCase() === (u.empresa || '').toUpperCase())?.nombre || ''}
                disabled={guardando === u.id}
                onChange={e => cambiarEmpresa(u.id, e.target.value)}
                className="text-xs border border-slate-400 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-slate-700"
              >
                {!areas.some(a => a.nombre.toUpperCase() === (u.empresa || '').toUpperCase()) && (
                  <option value="" disabled>{u.empresa || 'Sin empresa'}</option>
                )}
                {areas.map(a => <option key={a.nombre} value={a.nombre}>{a.nombre}</option>)}
              </select>
            </div>

            {/* Módulos (técnico) o áreas (supervisor) asignados */}
            <button
              onClick={() => abrirPermisos(u)}
              disabled={guardando === u.id}
              className="text-xs rounded-xl px-3 py-1.5 font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08M8.25 6.108c0-1.135.845-2.098 1.976-2.192a48.424 48.424 0 011.548-.08m0 0V2.25m0 1.586c.17-.01.339-.018.509-.023M12 3.836c-.17-.01-.339-.018-.509-.023M4.875 9.75h.008v.008h-.008V9.75zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
              </svg>
              {resumenPermiso(u)}
            </button>

            {/* Restablecer contraseña */}
            {!esMiPerfil && (
              <button
                onClick={() => abrirResetPass(u)}
                disabled={guardando === u.id}
                className="text-xs rounded-xl px-3 py-1.5 font-semibold border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                Contraseña
              </button>
            )}

            {/* Botones activar/desactivar y eliminar */}
            {!esMiPerfil && (
              <div className="flex items-center gap-1.5">
                <button
                  disabled={guardando === u.id}
                  onClick={() => toggleActivo(u.id, activo)}
                  className={`text-xs rounded-xl px-3 py-1.5 font-semibold border transition-all disabled:opacity-50 ${
                    activo
                      ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  {guardando === u.id ? (
                    <svg className="w-3 h-3 animate-spin inline" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                  ) : activo ? 'Desactivar' : 'Activar'}
                </button>
                <button
                  disabled={guardando === u.id}
                  onClick={() => eliminarUsuario(u.id, u.nombre)}
                  className="text-xs rounded-xl px-2.5 py-1.5 font-semibold border border-slate-200 bg-slate-50 text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-500 transition-all disabled:opacity-50"
                  title="Eliminar usuario"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          <p className="text-slate-300 text-[10px] mt-2">
            Creado: {u.created_at ? new Date(u.created_at).toLocaleDateString('es-MX') : '—'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {/* ── Banner ── */}
      <div className="bg-gradient-to-r from-[#0B1020] to-[#141B34] px-6 py-5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">Usuarios</h1>
            <p className="text-indigo-300 text-sm mt-0.5">Gestión de técnicos y supervisores</p>
          </div>
          <button onClick={() => setModal(true)}
            className="flex items-center gap-2 bg-white hover:bg-indigo-50 text-indigo-900 text-sm rounded-xl px-4 py-2.5 font-bold shadow">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nuevo usuario
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5 max-w-5xl mx-auto">
      {/* Búsqueda + stats */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input type="text" placeholder="Buscar por nombre, empresa o rol..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-indigo-500 focus:outline-none" />
        </div>
        <div className="flex gap-2 text-xs">
          <span className="bg-amber-200 text-amber-900 border border-amber-400 rounded-xl px-3 py-1.5 font-bold">{supervisores.length} supervisores</span>
          <span className="bg-blue-200 text-blue-900 border border-blue-400 rounded-xl px-3 py-1.5 font-bold">{tecnicos.length} técnicos</span>
        </div>
      </div>

      {cargando ? (
        <div className="flex justify-center py-16">
          <svg className="w-8 h-8 animate-spin text-indigo-700" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
            <svg className="w-7 h-7 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
            </svg>
          </div>
          <p className="text-slate-700 font-medium text-sm">Sin usuarios</p>
          <p className="text-slate-400 text-xs mt-1">{busqueda ? 'Prueba con otra búsqueda' : 'Aún no hay usuarios registrados'}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {supervisores.length > 0 && (
            <div>
              <p className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-300 rounded-xl px-3 py-1.5 inline-flex items-center gap-2 mb-3">
                ★ Supervisores
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {supervisores.map(u => <UserCard key={u.id} u={u} />)}
              </div>
            </div>
          )}
          {tecnicos.length > 0 && (
            <div>
              <p className="text-xs font-bold text-blue-800 bg-blue-100 border border-blue-300 rounded-xl px-3 py-1.5 inline-flex items-center gap-2 mb-3">
                Técnicos
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {tecnicos.map(u => <UserCard key={u.id} u={u} />)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Modal nuevo usuario ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0B1020] rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                  <svg className="w-4 h-4 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
                  </svg>
                </div>
                <h2 className="text-base font-bold text-white">Nuevo usuario</h2>
              </div>
              <button onClick={() => { setModal(false); setErrorModal(''); }}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={crearUsuario} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Nombre completo</label>
                <input type="text" value={nuevoNombre} onChange={e => setNuevoNombre(e.target.value)} required
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:border-indigo-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Usuario</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input type="text" value={nuevoEmail} onChange={e => setNuevoEmail(e.target.value)}
                    placeholder="nombre.apellido" required
                    className="flex-1 min-w-0 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:border-indigo-500 focus:outline-none" />
                  <select value={nuevaArea} onChange={e => setNuevaArea(e.target.value)}
                    className="w-full sm:w-auto sm:max-w-[160px] border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-indigo-500 focus:outline-none text-slate-700 font-medium">
                    {areas.map(a => <option key={a.nombre} value={a.nombre}>{a.nombre}</option>)}
                  </select>
                </div>
                <p className="text-xs text-slate-400 mt-1">El usuario iniciará sesión con este nombre y la empresa seleccionada</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Contraseña</label>
                <div className="relative">
                  <input type={verPass ? 'text' : 'password'} value={nuevaPass} onChange={e => setNuevaPass(e.target.value)}
                    required minLength={6}
                    className="w-full pr-10 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white focus:border-indigo-500 focus:outline-none" />
                  <button type="button" onClick={() => setVerPass(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      {verPass
                        ? <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                        : <><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></>
                      }
                    </svg>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Rol</label>
                <div className="grid grid-cols-2 gap-2">
                  {[['tecnico','Técnico','Registra y gestiona bajas'],['supervisor','Supervisor','Acceso completo al sistema']].map(([val, lbl, desc]) => (
                    <button type="button" key={val} onClick={() => setNuevoRol(val)}
                      className={`text-left rounded-xl p-3 border-2 transition-all ${
                        nuevoRol === val ? 'border-indigo-600 bg-indigo-50' : 'border-slate-300 bg-white hover:border-slate-400'
                      }`}>
                      <p className={`text-sm font-bold ${nuevoRol === val ? 'text-indigo-900' : 'text-slate-700'}`}>{lbl}</p>
                      <p className={`text-xs mt-0.5 ${nuevoRol === val ? 'text-indigo-700' : 'text-slate-500'}`}>{desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {errorModal && (
                <div className="flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  {errorModal}
                </div>
              )}

              <div className="flex gap-3 pt-2 border-t border-slate-200 mt-2">
                <button type="button" onClick={() => { setModal(false); setErrorModal(''); }}
                  className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                  Cancelar
                </button>
                <button type="submit" disabled={creando}
                  className="flex-1 bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm flex items-center justify-center gap-2">
                  {creando ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                      Creando...
                    </>
                  ) : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal de permisos (módulos para técnico / áreas para supervisor) ── */}
      {permisoUsuario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4" onClick={() => setPermisoUsuario(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md modal-enter border border-slate-300 max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 bg-[#0B1020] rounded-t-2xl shrink-0">
              <h2 className="text-base font-bold text-white">
                {permisoUsuario.rol === 'supervisor' ? 'Áreas asignadas' : 'Módulos permitidos'}
              </h2>
              <button onClick={() => setPermisoUsuario(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="px-6 py-4 overflow-y-auto flex-1 space-y-3">
              <p className="text-xs text-slate-500">
                {permisoUsuario.rol === 'supervisor'
                  ? `${permisoUsuario.nombre || 'Este supervisor'} verá únicamente la información de las áreas marcadas, en todos los módulos.`
                  : `${permisoUsuario.nombre || 'Este técnico'} solo podrá abrir los módulos marcados.`}
              </p>

              <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 cursor-pointer">
                <input type="checkbox" checked={permisoTodo} onChange={e => setPermisoTodo(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600" />
                <span className="text-sm font-semibold text-slate-700">
                  {permisoUsuario.rol === 'supervisor' ? 'Sin restricción (ve todas las áreas)' : 'Sin restricción (ve todos los módulos)'}
                </span>
              </label>

              {!permisoTodo && (
                <div className="space-y-1.5 pt-1">
                  {opcionesPermiso.map(({ valor, label }) => {
                    const checked = permisoSeleccion.includes(valor);
                    return (
                      <label key={valor}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border cursor-pointer transition-all ${
                          checked ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}>
                        <input type="checkbox" checked={checked} onChange={() => toggleSeleccionPermiso(valor)}
                          className="w-4 h-4 accent-indigo-600" />
                        <span className="text-sm text-slate-700">{label}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex gap-3 px-6 py-4 border-t border-slate-200 shrink-0">
              <button onClick={() => setPermisoUsuario(null)}
                className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                Cancelar
              </button>
              <button onClick={guardarPermisos} disabled={guardando === permisoUsuario.id}
                className="flex-1 bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal de restablecer contraseña ── */}
      {passUsuario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4" onClick={() => setPassUsuario(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm modal-enter border border-slate-300" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 bg-[#0B1020] rounded-t-2xl">
              <h2 className="text-base font-bold text-white">Restablecer contraseña</h2>
              <button onClick={() => setPassUsuario(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={guardarResetPass} className="px-6 py-5 space-y-4">
              <p className="text-xs text-slate-500">
                Vas a asignarle una nueva contraseña a <strong>{passUsuario.nombre || 'este usuario'}</strong>. La tendrá que
                cambiar por una propia la próxima vez que ingrese.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Nueva contraseña</label>
                <div className="relative">
                  <input type={passVer ? 'text' : 'password'} value={passNueva} onChange={e => setPassNueva(e.target.value)}
                    required minLength={6} autoFocus
                    className="w-full pr-10 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-slate-50 focus:bg-white focus:border-indigo-500 focus:outline-none" />
                  <button type="button" onClick={() => setPassVer(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      {passVer
                        ? <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                        : <><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></>
                      }
                    </svg>
                  </button>
                </div>
              </div>

              {passError && (
                <div className="flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  {passError}
                </div>
              )}

              <div className="flex gap-3 pt-2 border-t border-slate-200 mt-2">
                <button type="button" onClick={() => setPassUsuario(null)}
                  className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                  Cancelar
                </button>
                <button type="submit" disabled={passGuardando}
                  className="flex-1 bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                  {passGuardando ? 'Guardando...' : 'Restablecer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

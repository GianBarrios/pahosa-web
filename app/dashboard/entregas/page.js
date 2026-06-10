'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtFecha(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

function s(v) { return v ? String(v).trim() : ''; }

function siNo(val) {
  return val
    ? '<span style="font-weight:bold;color:#1a5e20;">✓ SI</span>&nbsp;&nbsp;&nbsp;NO'
    : 'SI&nbsp;&nbsp;&nbsp;<span style="font-weight:bold;color:#1a5e20;">✓ NO</span>';
}

// ─── Genera HTML de impresión (replica GAFS-F-236) ────────────────────────────
function generarHtmlImpresion(e) {
  const ahora = new Date();
  const fechaImp = `${String(ahora.getDate()).padStart(2,'0')}/${String(ahora.getMonth()+1).padStart(2,'0')}/${ahora.getFullYear()}`;

  const CHECKLIST = [
    ['dominio',             'Equipo agregado a Dominio'],
    ['correo',              'Configuración de Correo'],
    ['drivers',             'Actualización de Drivers'],
    ['so_actualizado',      'Actualización de Sistema Operativo'],
    ['usuario_admin',       'Usuario Administrador Local'],
    ['usuario_soporte',     'Usuario Local Soporte'],
    ['software_inventario', 'Software de inventario'],
    ['antivirus',           'Antivirus'],
    ['cifrado',             'Cifrado'],
    ['adobe_reader',        'Adobe Reader'],
    ['team_viewer',         'Team Viewer'],
    ['backup',              'Backup (DLO / OneDrive)'],
    ['impresoras',          'Impresoras'],
    ['team_mate',           'Team Mate (Jefaturas, Gerencias y Subdirecciones)'],
    ['office',              'Office 365 / Office Standard'],
  ];

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Entrega Equipo - ${s(e.no_activo)}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box;}
body{font-family:Arial,sans-serif;font-size:7.5pt;color:#000;}
.page{padding:8mm 10mm;}
table{width:100%;border-collapse:collapse;}
td,th{border:1px solid #888;padding:2px 4px;vertical-align:middle;}
.header-main{text-align:center;font-weight:bold;font-size:8.5pt;line-height:1.4;}
.header-right{text-align:center;font-size:6.5pt;}
.section-bar{background:#c8c8c8;font-weight:bold;padding:2px 4px;border:1px solid #888;margin:4px 0 0 0;font-size:7.5pt;}
.label{background:#f0f0f0;font-weight:bold;width:35%;white-space:nowrap;}
.hw-sub{font-size:6.5pt;background:#f8f8f8;font-weight:bold;text-align:center;}
.si-no-row td{padding:1.5px 4px;font-size:7pt;}
.check-label{width:55%;}
.check-val{width:45%;}
.conditions{font-size:6pt;line-height:1.5;border:1px solid #888;padding:5px;margin:5px 0;}
.conditions-title{font-weight:bold;font-size:7pt;margin-bottom:2px;}
.sig-name{font-weight:bold;font-size:8pt;}
.page-break{page-break-after:always;}
@media print{@page{margin:8mm 10mm;}}
</style></head><body>

<div class="page">
  <table style="margin-bottom:5px;">
    <tr>
      <td style="width:22%;font-size:6.5pt;">Fecha emisión:<br>2017-09-28</td>
      <td class="header-main">FORMATO<br>ENTREGA DE EQUIPO DE CÓMPUTO<br>CÓDIGO: GAFS-F-236</td>
      <td class="header-right" style="width:28%;">SISTEMA DE GESTIÓN<br>DE SOSTENIBILIDAD<br>No. edición: 05<br>Fecha edición: 2025-07-22</td>
    </tr>
  </table>

  <table style="margin-bottom:4px;">
    <tr><td class="label">Lugar y Fecha</td><td colspan="3">${s(e.lugar_fecha)}</td></tr>
    <tr><td class="label">Nombre del colaborador</td><td colspan="3">${s(e.nombre_colaborador)}</td></tr>
    <tr><td class="label">Localidad</td><td colspan="3">${s(e.localidad)}</td></tr>
  </table>

  <p style="margin:3px 0;font-size:7pt;">Por medio de la presente se hace entrega del equipo que a continuación se detalla:</p>

  <div class="section-bar">Descripción del equipo:</div>
  <table style="margin-bottom:4px;">
    <tr>
      <th class="hw-sub" style="width:25%;">Marca</th>
      <th class="hw-sub" style="width:35%;">Modelo</th>
      <th class="hw-sub" style="width:25%;">No. Serie</th>
      <th class="hw-sub" style="width:15%;">No. Activo</th>
    </tr>
    <tr>
      <td style="text-align:center;">${s(e.marca)}</td>
      <td style="text-align:center;">${s(e.modelo)}</td>
      <td style="text-align:center;">${s(e.no_serie)}</td>
      <td style="text-align:center;">${s(e.no_activo)}</td>
    </tr>
  </table>

  <div class="section-bar">Características del Hardware:</div>
  <table style="margin-bottom:4px;">
    <tr>
      <th class="hw-sub" colspan="4">Procesador</th>
      <th class="hw-sub" style="width:16%;">Disco Duro<br>(GB, TB)</th>
      <th class="hw-sub" style="width:14%;">Memoria RAM<br>(GB)</th>
    </tr>
    <tr>
      <th class="hw-sub" style="width:12%;">Arquitectura</th>
      <th class="hw-sub" style="width:18%;">Familia</th>
      <th class="hw-sub" style="width:30%;">Generación, SKU y Sufijo</th>
      <th class="hw-sub" style="width:10%;">Frecuencia</th>
      <td></td><td></td>
    </tr>
    <tr>
      <td style="text-align:center;">${s(e.procesador_arquitectura)}</td>
      <td style="text-align:center;">${s(e.procesador_familia)}</td>
      <td style="text-align:center;">${s(e.procesador_generacion)}</td>
      <td style="text-align:center;">${s(e.procesador_frecuencia)}</td>
      <td style="text-align:center;">${s(e.disco_duro)}</td>
      <td style="text-align:center;">${s(e.memoria_ram)}</td>
    </tr>
  </table>

  <div class="section-bar">Software Instalado:</div>
  <table style="margin-bottom:2px;">
    <tr><td class="label">Programas o Sistema Operativo</td><td>${s(e.software_so)}</td></tr>
  </table>

  <table class="si-no-row">
    ${CHECKLIST.map(([key, label]) => `<tr><td class="check-label">${label}</td><td class="check-val">${siNo(e[key])}</td></tr>`).join('')}
  </table>

  <table style="margin-top:4px;margin-bottom:4px;">
    <tr>
      <td class="label" style="width:25%;">No. Orden de Compra</td>
      <td style="width:25%;">${s(e.no_orden_compra)}</td>
      <td class="label" style="width:15%;">Empresa</td>
      <td>${s(e.empresa)}</td>
    </tr>
    <tr>
      <td class="label">Observaciones</td>
      <td colspan="3" style="min-height:28px;">${s(e.observaciones)}</td>
    </tr>
  </table>
</div>

<div class="page page-break" style="padding-top:8mm;">
  <table style="margin-bottom:5px;">
    <tr>
      <td style="width:22%;font-size:6.5pt;">Fecha emisión:<br>2017-09-28</td>
      <td class="header-main">FORMATO<br>ENTREGA DE EQUIPO DE CÓMPUTO<br>CÓDIGO: GAFS-F-236</td>
      <td class="header-right" style="width:28%;">SISTEMA DE GESTIÓN<br>DE SOSTENIBILIDAD<br>No. edición: 05<br>Fecha edición: 2025-07-22</td>
    </tr>
  </table>

  <table style="margin-bottom:5px;">
    <tr><td class="label" style="width:25%;">Estado Físico</td><td style="font-weight:bold;">${s(e.estado_fisico)||'EQUIPO NUEVO'}</td></tr>
  </table>

  <div class="conditions"><div class="conditions-title">Condiciones de uso:</div>
    Se hace entrega de este equipo tal y como se describe en la presente carta, cualquier modificación que se haga, tanto de Hardware como de Software, así como la instalación de programas sin la previa autorización y consentimiento del departamento de informática del Grupo HAME y esto ocasionará repercusiones legales o fallas en el uso del mismo, las reparaciones serán responsabilidad de la persona a que se le hizo entrega del equipo.
  </div>
  <div class="conditions"><div class="conditions-title">Soporte al equipo:</div>
    Cuando el equipo en mención sufriera algún desperfecto de hardware o software por el uso continuo del mismo y no haya sufrido modificación o instalación alguna (Hardware, software) por parte del usuario, se debe notificar inmediatamente al departamento de informática (Service Desk) a través de ticket, para proceder a dicha reparación.
  </div>
  <div class="conditions"><div class="conditions-title">Garantía del equipo:</div>
    El equipo goza de un periodo de (3 años) de garantía, el cual se debe de verificar en su momento con el departamento de informática (Service Desk) cuando el equipo sufra algún desperfecto de fábrica y que no fuera causado por mal uso por parte del usuario.
  </div>

  <table style="margin:6px 0;">
    <tr>
      <td class="label" style="width:38%;">Estado físico en que se entregó el equipo</td>
      <td style="min-height:24px;">${s(e.estado_fisico_entrega)}</td>
    </tr>
  </table>

  <table style="margin-top:32px;">
    <tr>
      <td style="width:50%;border:none;padding:0 8px 0 0;">
        <div style="border-top:1px solid #000;padding-top:4px;text-align:center;">
          ${e.firma_tecnico ? `<img src="${e.firma_tecnico}" style="height:48px;max-width:100%;object-fit:contain;" />` : '<div style="height:48px;"></div>'}
          <div class="sig-name">${s(e.nombre_colaborador)}</div>
          <div style="font-size:6.5pt;color:#555;">Nombre y firma de aceptado</div>
        </div>
      </td>
      <td style="width:50%;border:none;padding:0 0 0 8px;">
        <div style="border-top:1px solid #000;padding-top:4px;text-align:center;">
          <div style="height:48px;"></div>
          <div class="sig-name">${s(e.nombre_tecnico)}</div>
          <div style="font-size:6.5pt;color:#555;">Nombre y firma del Usuario</div>
        </div>
      </td>
    </tr>
  </table>

  <p style="margin-top:12px;font-size:6pt;color:#999;text-align:right;">
    Impreso el ${fechaImp} · GAFS-F-236 · No. edición 05
  </p>
</div>
</body></html>`;
}

function imprimirEntrega(entrega) {
  const html = generarHtmlImpresion(entrega);
  const ventana = window.open('', '_blank', 'width=900,height=700');
  ventana.document.write(html);
  ventana.document.close();
  ventana.focus();
  setTimeout(() => ventana.print(), 500);
}

function YesNo({ val }) {
  return val
    ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">✓ SI</span>
    : <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 bg-slate-100 border border-slate-200 rounded-full px-2 py-0.5">— NO</span>;
}

// ─── Modal de detalle ─────────────────────────────────────────────────────────

function ModalDetalle({ entrega, onCerrar, onEliminar, confirmando, setConfirmando, onImprimir }) {
  if (!entrega) return null;

  const CHECKLIST = [
    ['dominio',             'Equipo agregado a Dominio'],
    ['correo',              'Configuración de Correo'],
    ['drivers',             'Actualización de Drivers'],
    ['so_actualizado',      'S.O. Actualizado'],
    ['usuario_admin',       'Usuario Admin Local'],
    ['usuario_soporte',     'Usuario Soporte Local'],
    ['software_inventario', 'Software de Inventario'],
    ['antivirus',           'Antivirus'],
    ['cifrado',             'Cifrado'],
    ['adobe_reader',        'Adobe Reader'],
    ['team_viewer',         'Team Viewer'],
    ['backup',              'Backup (DLO/OneDrive)'],
    ['impresoras',          'Impresoras'],
    ['team_mate',           'Team Mate'],
    ['office',              'Office 365 / Standard'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onCerrar}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Entrega de Equipo</h2>
            <p className="text-xs text-slate-400 mt-0.5">{fmtFecha(entrega.created_at)}</p>
          </div>
          <button onClick={onCerrar} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">

          {/* Datos colaborador */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Datos del Colaborador
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Nombre</p>
                <p className="text-sm font-semibold text-slate-800">{s(entrega.nombre_colaborador) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Lugar y Fecha</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.lugar_fecha) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Localidad</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.localidad) || '—'}</p>
              </div>
            </div>
          </section>

          {/* Equipo */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Descripción del Equipo
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Marca</p>
                <p className="text-sm font-semibold text-slate-800">{s(entrega.marca) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Modelo</p>
                <p className="text-sm font-semibold text-slate-800">{s(entrega.modelo) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">No. Serie</p>
                <p className="text-sm font-medium text-slate-700 font-mono">{s(entrega.no_serie) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">No. Activo</p>
                <p className="text-sm font-medium text-slate-700 font-mono">{s(entrega.no_activo) || '—'}</p>
              </div>
            </div>

            <div className="mt-3 bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-2 font-medium">Procesador</p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  ['Arq.', entrega.procesador_arquitectura],
                  ['Familia', entrega.procesador_familia],
                  ['Gen/SKU', entrega.procesador_generacion],
                  ['Frec.', entrega.procesador_frecuencia],
                ].map(([l, v]) => v ? (
                  <div key={l}>
                    <p className="text-[10px] text-slate-400">{l}</p>
                    <p className="text-xs font-medium text-slate-700">{v}</p>
                  </div>
                ) : null)}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Disco</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.disco_duro) ? `${entrega.disco_duro} GB/TB` : '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">RAM</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.memoria_ram) ? `${entrega.memoria_ram} GB` : '—'}</p>
              </div>
              <div className="col-span-1 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">S.O. / Software</p>
                <p className="text-xs text-slate-700 leading-snug">{s(entrega.software_so) || '—'}</p>
              </div>
            </div>
          </section>

          {/* Checklist */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Configuración (SI / NO)
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {CHECKLIST.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                  <span className="text-xs text-slate-600">{label}</span>
                  <YesNo val={entrega[key]} />
                </div>
              ))}
            </div>
          </section>

          {/* OC + Entrega */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Datos de Entrega
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {entrega.no_orden_compra && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">No. OC</p>
                  <p className="text-sm font-medium text-slate-700">{entrega.no_orden_compra}</p>
                </div>
              )}
              {entrega.empresa && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Empresa</p>
                  <p className="text-sm font-medium text-slate-700">{entrega.empresa}</p>
                </div>
              )}
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Estado Físico</p>
                <p className="text-sm font-semibold text-emerald-700">{s(entrega.estado_fisico) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Técnico</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.nombre_tecnico) || '—'}</p>
              </div>
              {entrega.estado_fisico_entrega && (
                <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Estado al entregar</p>
                  <p className="text-sm text-slate-700 leading-snug">{entrega.estado_fisico_entrega}</p>
                </div>
              )}
              {entrega.observaciones && (
                <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Observaciones</p>
                  <p className="text-sm text-slate-700 leading-snug">{entrega.observaciones}</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
          {confirmando
            ? <div className="flex items-center gap-3">
                <p className="text-sm text-red-600 font-medium">¿Eliminar este registro?</p>
                <button onClick={onEliminar} className="bg-red-500 hover:bg-red-600 text-white text-sm font-bold px-4 py-2 rounded-xl">
                  Confirmar
                </button>
                <button onClick={() => setConfirmando(false)} className="text-sm text-slate-500 hover:text-slate-700 px-4 py-2 rounded-xl border border-slate-200">
                  Cancelar
                </button>
              </div>
            : <button
                onClick={() => setConfirmando(true)}
                className="flex items-center gap-2 text-sm text-red-500 hover:text-red-600 hover:bg-red-50 px-3 py-2 rounded-xl transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
                Eliminar
              </button>
          }
          <div className="flex items-center gap-2">
            <button
              onClick={onImprimir}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z" />
              </svg>
              Imprimir
            </button>
            <button onClick={onCerrar} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-5 py-2 rounded-xl transition-colors">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Tarjeta de resumen ───────────────────────────────────────────────────────

function TarjetaEntrega({ e, onClick }) {
  const checklist = ['dominio','correo','drivers','so_actualizado','usuario_admin','usuario_soporte',
    'software_inventario','antivirus','cifrado','adobe_reader','team_viewer','backup','impresoras','team_mate','office'];
  const configurados = checklist.filter(k => e[k]).length;

  return (
    <div
      className="bg-white border border-slate-200 rounded-2xl p-4 hover:shadow-md hover:border-emerald-200 transition-all cursor-pointer group"
      onClick={() => onClick(e)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-center text-xl shrink-0">
            💻
          </div>
          <div>
            <p className="font-semibold text-slate-800 text-sm leading-tight group-hover:text-emerald-700 transition-colors">
              {s(e.nombre_colaborador) || 'Sin nombre'}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {fmtFecha(e.created_at)}
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2.5 py-1">
          {s(e.estado_fisico).replace('EQUIPO ', '') || 'NUEVO'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">Equipo</p>
          <p className="text-xs font-medium text-slate-700 truncate">{[s(e.marca), s(e.modelo)].filter(Boolean).join(' ') || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">No. Activo</p>
          <p className="text-xs font-medium text-slate-700 font-mono">{s(e.no_activo) || '—'}</p>
        </div>
      </div>

      {/* Barra de progreso configuración */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="text-[10px] text-slate-400">Configuración</p>
          <p className="text-[10px] text-emerald-700 font-semibold">{configurados}/{checklist.length}</p>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all"
            style={{ width: `${(configurados / checklist.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function EntregasPage() {
  const [entregas,    setEntregas]    = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [busqueda,    setBusqueda]    = useState('');
  const [seleccion,   setSeleccion]   = useState(null);
  const [confirmando, setConfirmando] = useState(false);

  const cargar = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('entregas')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setEntregas(data || []);
    setCargando(false);
  };

  useEffect(() => { cargar(); }, []);

  const handleEliminar = async () => {
    if (!seleccion) return;
    const { error } = await supabase.from('entregas').delete().eq('id', seleccion.id);
    if (!error) {
      setSeleccion(null);
      setConfirmando(false);
      cargar();
    }
  };

  const cerrarModal = () => {
    setSeleccion(null);
    setConfirmando(false);
  };

  const filtradas = entregas.filter(e => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      (e.nombre_colaborador || '').toLowerCase().includes(q) ||
      (e.marca || '').toLowerCase().includes(q) ||
      (e.modelo || '').toLowerCase().includes(q) ||
      (e.no_activo || '').toLowerCase().includes(q) ||
      (e.no_serie || '').toLowerCase().includes(q) ||
      (e.nombre_tecnico || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-full bg-slate-50 p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Entrega de Equipos</h1>
        <p className="text-sm text-slate-500 mt-1">Historial de entregas de equipo de cómputo — GAFS-F-236</p>
      </div>

      {/* Buscador + stats */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1 relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por nombre, equipo, activo, técnico..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400"
          />
        </div>
        <div className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 shrink-0">
          <span className="text-emerald-600 font-bold">{filtradas.length}</span>
          <span>registro{filtradas.length !== 1 ? 's' : ''}</span>
        </div>
        <button
          onClick={cargar}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:border-emerald-300 text-slate-600 hover:text-emerald-700 rounded-xl text-sm font-medium transition-colors shrink-0"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          Actualizar
        </button>
      </div>

      {/* Contenido */}
      {cargando ? (
        <div className="flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <svg className="w-8 h-8 animate-spin text-emerald-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <p className="text-slate-500 text-sm">Cargando entregas...</p>
          </div>
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-3xl mb-4">📦</div>
          <p className="text-slate-600 font-semibold text-lg mb-2">
            {busqueda ? 'Sin resultados' : 'Sin registros de entrega'}
          </p>
          <p className="text-slate-400 text-sm">
            {busqueda ? `No se encontró ningún resultado para "${busqueda}"` : 'Las entregas registradas desde la app aparecerán aquí.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtradas.map(e => (
            <TarjetaEntrega key={e.id} e={e} onClick={setSeleccion} />
          ))}
        </div>
      )}

      {/* Modal */}
      {seleccion && (
        <ModalDetalle
          entrega={seleccion}
          onCerrar={cerrarModal}
          onEliminar={handleEliminar}
          confirmando={confirmando}
          setConfirmando={setConfirmando}
          onImprimir={() => imprimirEntrega(seleccion)}
        />
      )}
    </div>
  );
}

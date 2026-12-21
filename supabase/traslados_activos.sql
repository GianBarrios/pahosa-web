-- Traslado o cambio de responsable de activos fijos — formato GCTS-F-1083.
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.

create table if not exists public.traslados_activos (
  id                    uuid primary key default gen_random_uuid(),
  created_at            timestamptz not null default now(),
  tecnico_id            uuid references auth.users(id) on delete set null,
  tecnico_nombre        text,
  compania              text not null,
  no_compania           text not null,
  codigo_activo         text not null,
  fecha                 date not null,
  descripcion           text not null,
  motivo_responsable    text,                   -- sección 6, vacío si solo cambia la ubicación
  ubicacion             text,                   -- sección 7: 'Temporal' | 'Definitiva', vacío si no cambia
  tiempo_prestamo       text,                   -- solo si es temporal
  entrega_nombre        text not null,          -- sección 8
  entrega_codigo        text,
  entrega_unidad        text,
  entrega_codigo_unidad text,
  recibe_nombre         text not null,          -- sección 9
  recibe_codigo         text not null,
  recibe_unidad         text,
  recibe_codigo_unidad  text,
  envia_autoriza        text,                   -- sección 10
  envia_puesto          text,
  envia_gestor          text,
  recibe_autoriza       text,                   -- sección 11
  recibe_puesto         text,
  recibe_gestor         text,
  firmas                jsonb not null default '{}'::jsonb, -- { envia_autoriza, envia_gestor, recibe_autoriza, recibe_gestor }
  estado                text not null default 'Pendiente de firmar'
);

create index if not exists traslados_activos_fecha_idx on public.traslados_activos (created_at desc);

alter table public.traslados_activos enable row level security;

drop policy if exists "traslados_activos_leer"       on public.traslados_activos;
drop policy if exists "traslados_activos_crear"      on public.traslados_activos;
drop policy if exists "traslados_activos_actualizar" on public.traslados_activos;
drop policy if exists "traslados_activos_borrar"     on public.traslados_activos;

-- Solo usuarios con sesión. Borra quien creó el registro o un supervisor.
create policy "traslados_activos_leer" on public.traslados_activos
  for select to authenticated using (true);
create policy "traslados_activos_crear" on public.traslados_activos
  for insert to authenticated with check (tecnico_id = auth.uid());
create policy "traslados_activos_actualizar" on public.traslados_activos
  for update to authenticated using (true) with check (true);
create policy "traslados_activos_borrar" on public.traslados_activos
  for delete to authenticated using (
    tecnico_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor')
  );

-- Avisa a la API que hay una tabla nueva
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra una fila: TABLA CREADA
select 'TABLA CREADA' as resultado, count(*) as registros from public.traslados_activos;

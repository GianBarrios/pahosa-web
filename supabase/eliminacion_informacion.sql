-- Módulo Eliminación de Información (formato GINFS-F-1621).
-- Ejecutar una sola vez en Supabase → SQL Editor. Se puede repetir sin perder datos.

create table if not exists public.eliminacion_informacion (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  tecnico_id     uuid not null references auth.users(id),
  tecnico_nombre text,
  fecha          date not null,
  codigo_activo  text not null,
  tipo_activo    text not null,
  marca          text,
  modelo         text,
  numero_serie   text,
  motivo         text not null,
  motivo_otro    text,
  tipos          text[] not null default '{}',
  tipo_otro      text,
  observaciones  text,
  fotos          jsonb not null default '{}'::jsonb,
  elaborado_por  text not null,
  firma          text,
  estado         text not null default 'Pendiente de firmar'
);

create index if not exists eliminacion_informacion_fecha_idx
  on public.eliminacion_informacion (created_at desc);

alter table public.eliminacion_informacion enable row level security;

drop policy if exists "eliminacion_leer"       on public.eliminacion_informacion;
drop policy if exists "eliminacion_crear"      on public.eliminacion_informacion;
drop policy if exists "eliminacion_actualizar" on public.eliminacion_informacion;
drop policy if exists "eliminacion_borrar"     on public.eliminacion_informacion;

-- Solo usuarios con sesión. Borra quien creó el registro o un supervisor.
create policy "eliminacion_leer" on public.eliminacion_informacion
  for select to authenticated using (true);
create policy "eliminacion_crear" on public.eliminacion_informacion
  for insert to authenticated with check (tecnico_id = auth.uid());
create policy "eliminacion_actualizar" on public.eliminacion_informacion
  for update to authenticated using (true) with check (true);
create policy "eliminacion_borrar" on public.eliminacion_informacion
  for delete to authenticated using (
    tecnico_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor')
  );

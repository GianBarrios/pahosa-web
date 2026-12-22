-- Activación de Office.
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.

create table if not exists public.activaciones_office (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  tecnico_id       uuid references auth.users(id) on delete set null,
  tecnico_nombre   text,
  nombre           text not null,
  apellido         text not null,
  depto            text not null,
  localidad        text not null,
  producto         text not null,
  ticket           text,
  service_tag      text not null,
  codigo_activo    text not null,
  nombre_equipo    text not null,
  fecha_activacion date not null,
  empresa          text not null,
  unidad_negocio   text,
  cuenta_contable  text,
  autoriza         text not null,
  tecnico_envia    text not null,
  fotos            jsonb not null default '{}'::jsonb -- { teamviewer, autorizacion }
);

create index if not exists activaciones_office_fecha_idx on public.activaciones_office (created_at desc);

alter table public.activaciones_office enable row level security;

drop policy if exists "activaciones_office_leer"       on public.activaciones_office;
drop policy if exists "activaciones_office_crear"      on public.activaciones_office;
drop policy if exists "activaciones_office_actualizar" on public.activaciones_office;
drop policy if exists "activaciones_office_borrar"     on public.activaciones_office;

-- Solo usuarios con sesión. Borra quien creó el registro o un supervisor.
create policy "activaciones_office_leer" on public.activaciones_office
  for select to authenticated using (true);
create policy "activaciones_office_crear" on public.activaciones_office
  for insert to authenticated with check (tecnico_id = auth.uid());
create policy "activaciones_office_actualizar" on public.activaciones_office
  for update to authenticated using (true) with check (true);
create policy "activaciones_office_borrar" on public.activaciones_office
  for delete to authenticated using (
    tecnico_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor')
  );

-- Avisa a la API que hay una tabla nueva
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra una fila: TABLA CREADA
select 'TABLA CREADA' as resultado, count(*) as registros from public.activaciones_office;

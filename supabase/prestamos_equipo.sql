-- Préstamo de equipo de informática — formato INFO-DG-FOR-16.
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.

create table if not exists public.prestamos_equipo (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  tecnico_id          uuid references auth.users(id) on delete set null,
  tecnico_nombre      text,
  solicitud           text not null,            -- tipo de equipo solicitado
  codigo_colaborador  text not null,
  area                text not null,
  nombre_colaborador  text not null,
  puesto              text not null,
  empresa             text not null,
  lugar_trabajo       text not null,
  correo              text,
  jefe_inmediato      text not null,
  ticket              text,
  motivo              text not null,
  observaciones       text,
  tecnico_entrega     text not null,
  fecha_entrega       date not null,
  fecha_devolucion    date not null,            -- fecha acordada
  autorizaciones      jsonb not null default '{}'::jsonb, -- { solicitante | autorizador | service_desk: { nombre, firma, fecha } }
  estado              text not null default 'Prestado',
  devuelto_el         date                      -- día en que se marcó como devuelto
);

create index if not exists prestamos_equipo_fecha_idx on public.prestamos_equipo (created_at desc);

alter table public.prestamos_equipo enable row level security;

drop policy if exists "prestamos_equipo_leer"       on public.prestamos_equipo;
drop policy if exists "prestamos_equipo_crear"      on public.prestamos_equipo;
drop policy if exists "prestamos_equipo_actualizar" on public.prestamos_equipo;
drop policy if exists "prestamos_equipo_borrar"     on public.prestamos_equipo;

-- Solo usuarios con sesión. Borra quien creó el registro o un supervisor.
create policy "prestamos_equipo_leer" on public.prestamos_equipo
  for select to authenticated using (true);
create policy "prestamos_equipo_crear" on public.prestamos_equipo
  for insert to authenticated with check (tecnico_id = auth.uid());
create policy "prestamos_equipo_actualizar" on public.prestamos_equipo
  for update to authenticated using (true) with check (true);
create policy "prestamos_equipo_borrar" on public.prestamos_equipo
  for delete to authenticated using (
    tecnico_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor')
  );

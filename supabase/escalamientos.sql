-- Escalamientos de Soporte Técnico a Infraestructura.
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.

create table if not exists public.escalamientos (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  tecnico_id          uuid references auth.users(id) on delete set null,
  tecnico_nombre      text,
  sede                text not null,
  ticket              text,
  fecha               date not null,
  hora_escalamiento   text not null,            -- 'HH:MM', 24 horas
  tipo_requerimiento  text not null,
  tecnico_asignado    text not null,
  telefono            text not null,
  area_afectada       text not null,
  equipo_afectado     text not null,
  prioridad           text not null,
  ip_equipo           text,
  servicio_afectado   text not null,
  descripcion         text not null,
  pruebas             text not null,
  estado              text not null default 'Escalado'
);

create index if not exists escalamientos_fecha_idx on public.escalamientos (created_at desc);

alter table public.escalamientos enable row level security;

drop policy if exists "escalamientos_leer"       on public.escalamientos;
drop policy if exists "escalamientos_crear"      on public.escalamientos;
drop policy if exists "escalamientos_actualizar" on public.escalamientos;
drop policy if exists "escalamientos_borrar"     on public.escalamientos;

-- Solo usuarios con sesión. Borra quien creó el registro o un supervisor.
create policy "escalamientos_leer" on public.escalamientos
  for select to authenticated using (true);
create policy "escalamientos_crear" on public.escalamientos
  for insert to authenticated with check (tecnico_id = auth.uid());
create policy "escalamientos_actualizar" on public.escalamientos
  for update to authenticated using (true) with check (true);
create policy "escalamientos_borrar" on public.escalamientos
  for delete to authenticated using (
    tecnico_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor')
  );



-- Diagnóstico técnico para equipos de cómputo — formato GCTS-F-726.
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.

create table if not exists public.diagnosticos_tecnicos (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  tecnico_id        uuid references auth.users(id) on delete set null,
  tecnico_nombre    text,
  codigo_activo     text not null,
  fecha             date not null,
  equipo            text not null,
  marca_modelo      text not null,
  procesador        text,
  memoria_ram       text,
  tarjeta_madre     text,
  sistema_operativo text,
  disco_usado       text,
  disco_libre       text,
  nombre            text not null,          -- usuario responsable del activo
  codigo_empleado   text not null,
  empresa           text not null,
  puesto            text,
  area              text not null,
  descripcion_falla text not null,          -- hasta cuatro renglones, separados por salto de línea
  causa_falla       text not null,
  solucion          text not null,
  observaciones     text,
  evaluador         text,                   -- nombres de quienes firman
  responsable       text,
  gestor            text,
  firmas            jsonb not null default '{}'::jsonb, -- { evaluador, responsable, gestor }
  estado            text not null default 'Pendiente de firmar'
);

create index if not exists diagnosticos_tecnicos_fecha_idx on public.diagnosticos_tecnicos (created_at desc);

alter table public.diagnosticos_tecnicos enable row level security;

drop policy if exists "diagnosticos_tecnicos_leer"       on public.diagnosticos_tecnicos;
drop policy if exists "diagnosticos_tecnicos_crear"      on public.diagnosticos_tecnicos;
drop policy if exists "diagnosticos_tecnicos_actualizar" on public.diagnosticos_tecnicos;
drop policy if exists "diagnosticos_tecnicos_borrar"     on public.diagnosticos_tecnicos;

-- Solo usuarios con sesión. Borra quien creó el registro o un supervisor.
create policy "diagnosticos_tecnicos_leer" on public.diagnosticos_tecnicos
  for select to authenticated using (true);
create policy "diagnosticos_tecnicos_crear" on public.diagnosticos_tecnicos
  for insert to authenticated with check (tecnico_id = auth.uid());
create policy "diagnosticos_tecnicos_actualizar" on public.diagnosticos_tecnicos
  for update to authenticated using (true) with check (true);
create policy "diagnosticos_tecnicos_borrar" on public.diagnosticos_tecnicos
  for delete to authenticated using (
    tecnico_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor')
  );

-- Avisa a la API que hay una tabla nueva
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra una fila: TABLA CREADA
select 'TABLA CREADA' as resultado, count(*) as registros from public.diagnosticos_tecnicos;

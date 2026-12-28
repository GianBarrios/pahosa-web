-- Empresas y proveedores (Configuración).
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.

create table if not exists public.empresas (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  numero     text not null unique, -- texto para conservar los ceros iniciales
  nombre     text not null
);

create table if not exists public.proveedores (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre     text not null unique,
  direccion  text
);

alter table public.empresas    enable row level security;
alter table public.proveedores enable row level security;

drop policy if exists "empresas_leer"         on public.empresas;
drop policy if exists "empresas_administrar"  on public.empresas;
drop policy if exists "proveedores_leer"        on public.proveedores;
drop policy if exists "proveedores_administrar" on public.proveedores;

-- Cualquier usuario con sesión puede consultarlas; solo un supervisor las cambia.
create policy "empresas_leer" on public.empresas
  for select to authenticated using (true);
create policy "empresas_administrar" on public.empresas
  for all to authenticated
  using      (exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor'));

create policy "proveedores_leer" on public.proveedores
  for select to authenticated using (true);
create policy "proveedores_administrar" on public.proveedores
  for all to authenticated
  using      (exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.rol = 'supervisor'));

-- Avisa a la API que hay tablas nuevas
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra una fila: TABLAS CREADAS
select 'TABLAS CREADAS' as resultado,
  (select count(*) from public.empresas)    as empresas,
  (select count(*) from public.proveedores) as proveedores;

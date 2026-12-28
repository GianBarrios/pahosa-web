-- Conecta Bajas, Traslados, Entregas y Préstamos con el inventario de cómputo.
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.
-- Aplica a lo que se guarde desde ahora: no cambia el inventario por documentos anteriores.

alter table public.prestamos_equipo add column if not exists codigo_activo text;
-- Estado que tenía el equipo antes de su baja, para devolverlo si la baja se borra
alter table public.inventario add column if not exists estado_antes_baja text;

-- Equipo del inventario con ese código. Nulo si no existe o si el código está repetido.
create or replace function public.equipo_por_activo(codigo text) returns text
language sql stable security definer set search_path = '' as $$
  select min(i.id::text) from public.inventario i
  where upper(trim(i.activo::text)) = upper(trim(codigo)) and trim(codigo) <> ''
  having count(*) = 1
$$;

-- ── Bajas ── al crearla: "Proceso de baja"; al quedar "De baja": "Baja"
create or replace function public.baja_a_inventario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  antes text := case when tg_op <> 'INSERT' then upper(trim(old.diagnostico->>'codigoActivo')) end;
  ahora text := case when tg_op <> 'DELETE' then upper(trim(new.diagnostico->>'codigoActivo')) end;
begin
  if tg_op = 'UPDATE' and antes is not distinct from ahora and old.estado is not distinct from new.estado then
    return null;
  end if;

  -- Se borró la baja o se corrigió su código: el equipo anterior recupera su estado
  if antes is not null and antes is distinct from ahora and not exists (
    select 1 from public.registros r where upper(trim(r.diagnostico->>'codigoActivo')) = antes
  ) then
    update public.inventario set estado = estado_antes_baja, estado_antes_baja = null
    where id::text = public.equipo_por_activo(antes) and estado_antes_baja is not null and estado in ('Proceso de baja', 'Baja');
  end if;

  if ahora is not null then
    update public.inventario set
      estado_antes_baja = case when estado in ('Proceso de baja', 'Baja') then estado_antes_baja else coalesce(nullif(estado, ''), 'Activo') end,
      estado = case when new.estado = 'De baja' then 'Baja' else 'Proceso de baja' end
    where id::text = public.equipo_por_activo(ahora)
      -- Una baja nueva no reabre un equipo que ya está de baja
      and not (tg_op = 'INSERT' and estado = 'Baja');
  end if;
  return null;
exception when others then
  raise warning 'baja_a_inventario: %', sqlerrm; -- el documento se guarda aunque esto falle
  return null;
end $$;

-- ── Traslados ── al quedar firmado, si cambia el responsable: pasa a ser quien recibe
create or replace function public.traslado_a_inventario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare corrige boolean := false;
begin
  if new.estado is distinct from 'Firmado' or new.motivo_responsable is null or trim(new.recibe_nombre) = '' then return null; end if;
  if tg_op = 'UPDATE' then
    corrige := old.estado = 'Firmado' and old.motivo_responsable is not null
      and upper(trim(old.codigo_activo)) = upper(trim(new.codigo_activo));
    if corrige and old.recibe_nombre = new.recibe_nombre then return null; end if;
  end if;
  update public.inventario set responsable_activo = upper(trim(new.recibe_nombre))
  where id::text = public.equipo_por_activo(new.codigo_activo)
    -- Corregir un nombre no pisa a un responsable puesto después
    and (not corrige or upper(trim(responsable_activo)) = upper(trim(old.recibe_nombre)));
  return null;
exception when others then
  raise warning 'traslado_a_inventario: %', sqlerrm;
  return null;
end $$;

-- ── Entregas ── al guardarla: el responsable pasa a ser el colaborador
create or replace function public.entrega_a_inventario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare corrige boolean := false;
begin
  if coalesce(trim(new.nombre_colaborador), '') = '' then return null; end if;
  if tg_op = 'UPDATE' then
    corrige := upper(trim(old.no_activo::text)) is not distinct from upper(trim(new.no_activo::text));
    if corrige and old.nombre_colaborador is not distinct from new.nombre_colaborador then return null; end if;
  end if;
  update public.inventario set responsable_activo = upper(trim(new.nombre_colaborador))
  where id::text = public.equipo_por_activo(new.no_activo::text)
    and (not corrige or upper(trim(coalesce(responsable_activo, ''))) = upper(trim(coalesce(old.nombre_colaborador, ''))));
  return null;
exception when others then
  raise warning 'entrega_a_inventario: %', sqlerrm;
  return null;
end $$;

drop trigger if exists baja_a_inventario     on public.registros;
drop trigger if exists traslado_a_inventario on public.traslados_activos;
drop trigger if exists entrega_a_inventario  on public.entregas;
create trigger baja_a_inventario     after insert or update or delete on public.registros
  for each row execute function public.baja_a_inventario();
create trigger traslado_a_inventario after insert or update on public.traslados_activos
  for each row execute function public.traslado_a_inventario();
create trigger entrega_a_inventario  after insert or update on public.entregas
  for each row execute function public.entrega_a_inventario();

-- ── Historial ── documentos de un activo, del más reciente al más antiguo.
-- Cada usuario ve solo los documentos que ya tiene permiso de ver.
create or replace function public.historial_activo(codigo text)
returns table (tipo text, id text, fecha timestamptz, estado text, detalle text)
language sql stable security invoker set search_path = '' as $$
  with c as (select upper(trim(codigo)) as k)
  select * from (
    select 'Baja', r.id::text, r.created_at::timestamptz, coalesce(r.estado, 'Pendiente de firmar'),
           coalesce(nullif(r.diagnostico->>'nombre', ''), '')
      from public.registros r, c where upper(trim(r.diagnostico->>'codigoActivo')) = c.k
    union all
    select 'Entrega', e.id::text, e.created_at::timestamptz, null, 'A ' || coalesce(e.nombre_colaborador, '')
      from public.entregas e, c where upper(trim(e.no_activo::text)) = c.k
    union all
    select 'Traslado', t.id::text, t.created_at, t.estado, 'De ' || t.entrega_nombre || ' a ' || t.recibe_nombre
      from public.traslados_activos t, c where upper(trim(t.codigo_activo)) = c.k
    union all
    select 'Préstamo', p.id::text, p.created_at, p.estado, 'A ' || p.nombre_colaborador
      from public.prestamos_equipo p, c where upper(trim(p.codigo_activo)) = c.k
    union all
    select 'Activación de Office', a.id::text, a.created_at, null, a.producto || ', para ' || a.nombre || ' ' || a.apellido
      from public.activaciones_office a, c where upper(trim(a.codigo_activo)) = c.k
  ) h (tipo, id, fecha, estado, detalle)
  where codigo is not null and trim(codigo) <> ''
  order by h.fecha desc
$$;

revoke execute on function public.historial_activo(text)  from public, anon;
grant  execute on function public.historial_activo(text)  to authenticated;
revoke execute on function public.equipo_por_activo(text) from public, anon, authenticated;

-- Avisa a la API de los cambios
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra una fila: CONEXIÓN LISTA, con 3 reglas
select 'CONEXIÓN LISTA' as resultado, count(*) as reglas from pg_trigger
where tgname in ('baja_a_inventario', 'traslado_a_inventario', 'entrega_a_inventario');

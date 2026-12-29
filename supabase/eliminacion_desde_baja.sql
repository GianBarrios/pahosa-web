-- Al registrar la baja de una computadora se crea su formato de Eliminación de Información,
-- con los datos del equipo y estado "Por realizar".
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.
-- Aplica a las bajas registradas desde el 28/12/2026.

-- Técnico que registró la baja: la web lo guarda aquí y sin esta columna no deja crear bajas
alter table public.registros add column if not exists tecnico_nombre text;

-- Baja que originó el formato; vacío en los que se llenan a mano
alter table public.eliminacion_informacion add column if not exists baja_id text;
create unique index if not exists eliminacion_informacion_baja_idx
  on public.eliminacion_informacion (baja_id) where baja_id is not null;

-- ¿El tipo de equipo es laptop, computadora de escritorio o portátil?
-- Mira cómo empieza el texto: "CARGADOR DE LAPTOP" o "TELÉFONO DE ESCRITORIO" no cuentan.
create or replace function public.es_computadora(tipo text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    trim(regexp_replace(translate(lower(tipo), 'áéíóú', 'aeiou'), '[^a-z0-9]+', ' ', 'g'))
      ~ '^((equipo|mini) )*(lap ?tops?|desktops?|notebooks?|computador(a|as|es)?|cpu|pc|portatil|escritorio)( |$)', false)
$$;

-- Tipo de activo con que se crea el formato de esa baja, o nulo si no le corresponde
create or replace function public.tipo_para_eliminacion(diag jsonb) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when public.es_computadora(diag->>'equipo') then upper(trim(diag->>'equipo'))
    else (select upper(trim(i.tipo::text)) from public.inventario i
          where i.id::text = public.equipo_por_activo(diag->>'codigoActivo') and public.es_computadora(i.tipo::text))
  end
$$;

create or replace function public.baja_a_eliminacion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  codigo  text;
  v_tipo  text;
  texto   text;
  v_marca text;
  v_modelo text;
  v_serie text;
  v_tecnico text;
begin
  -- Solo se quita o se corrige el formato que nadie ha llenado todavía
  if tg_op = 'DELETE' then
    delete from public.eliminacion_informacion where baja_id = old.id::text and estado = 'Por realizar';
    return null;
  end if;

  if tg_op = 'UPDATE'
    and new.diagnostico->>'codigoActivo' is not distinct from old.diagnostico->>'codigoActivo'
    and new.diagnostico->>'equipo'       is not distinct from old.diagnostico->>'equipo'
    and new.diagnostico->>'marcaModelo'  is not distinct from old.diagnostico->>'marcaModelo' then
    return null;
  end if;

  codigo := upper(trim(coalesce(new.diagnostico->>'codigoActivo', '')));
  v_tipo := public.tipo_para_eliminacion(new.diagnostico);
  if v_tipo is null or codigo = '' then
    delete from public.eliminacion_informacion where baja_id = new.id::text and estado = 'Por realizar';
    return null;
  end if;

  -- La baja lleva marca y modelo juntos y no lleva serie: se toman del inventario si el equipo está ahí
  select nullif(upper(trim(i.marca::text)), ''), nullif(upper(trim(i.modelo::text)), ''), nullif(upper(trim(i.serie::text)), '')
    into v_marca, v_modelo, v_serie
    from public.inventario i where i.id::text = public.equipo_por_activo(codigo);
  if v_marca is null and v_modelo is null then
    texto    := upper(trim(regexp_replace(coalesce(new.diagnostico->>'marcaModelo', ''), '\s+', ' ', 'g')));
    v_marca  := split_part(texto, ' ', 1);
    v_modelo := trim(substr(texto, length(v_marca) + 1));
  end if;

  update public.eliminacion_informacion
    set codigo_activo = codigo, tipo_activo = v_tipo, marca = v_marca, modelo = v_modelo, numero_serie = v_serie
    where baja_id = new.id::text and estado = 'Por realizar';
  if found then return null; end if;

  -- Corregir una baja no crea otro formato, salvo que antes no fuera de una computadora
  if tg_op = 'UPDATE' then
    if public.tipo_para_eliminacion(old.diagnostico) is not null then return null; end if;
  end if;

  -- La app no manda el nombre del técnico: se toma de su perfil
  v_tecnico := coalesce(nullif(new.tecnico_nombre, ''), (select p.nombre::text from public.profiles p where p.id = new.tecnico_id));

  insert into public.eliminacion_informacion
    (baja_id, tecnico_id, tecnico_nombre, fecha, codigo_activo, tipo_activo, marca, modelo, numero_serie, motivo, elaborado_por, estado)
  values
    (new.id::text, new.tecnico_id, v_tecnico, (now() at time zone 'America/Guatemala')::date,
     codigo, v_tipo, v_marca, v_modelo, v_serie, '', '', 'Por realizar')
  on conflict do nothing;
  return null;
exception when others then
  raise warning 'baja_a_eliminacion: %', sqlerrm; -- la baja se guarda aunque esto falle
  return null;
end $$;

drop trigger if exists baja_a_eliminacion on public.registros;
create trigger baja_a_eliminacion after insert or update or delete on public.registros
  for each row execute function public.baja_a_eliminacion();

revoke execute on function public.tipo_para_eliminacion(jsonb) from public, anon, authenticated;

-- Crea el formato de las bajas de computadoras que se quedaron sin él desde el 28/12/2026.
-- Se salta los equipos que ya tienen un formato de eliminación.
insert into public.eliminacion_informacion
  (baja_id, tecnico_id, tecnico_nombre, fecha, codigo_activo, tipo_activo, marca, modelo, numero_serie, motivo, elaborado_por, estado)
select distinct on (c.codigo)
  r.id::text, r.tecnico_id,
  coalesce(nullif(r.tecnico_nombre, ''), (select p.nombre::text from public.profiles p where p.id = r.tecnico_id)),
  (r.created_at at time zone 'America/Guatemala')::date, c.codigo, c.tipo,
  case when i.marca is null and i.modelo is null then split_part(c.texto, ' ', 1) else i.marca end,
  case when i.marca is null and i.modelo is null then trim(substr(c.texto, length(split_part(c.texto, ' ', 1)) + 1)) else i.modelo end,
  i.serie, '', '', 'Por realizar'
from public.registros r
cross join lateral (
  select upper(trim(coalesce(r.diagnostico->>'codigoActivo', ''))) as codigo,
         public.tipo_para_eliminacion(r.diagnostico) as tipo,
         upper(trim(regexp_replace(coalesce(r.diagnostico->>'marcaModelo', ''), '\s+', ' ', 'g'))) as texto
) c
left join lateral (
  select nullif(upper(trim(v.marca::text)), '') as marca, nullif(upper(trim(v.modelo::text)), '') as modelo, nullif(upper(trim(v.serie::text)), '') as serie
  from public.inventario v where v.id::text = public.equipo_por_activo(c.codigo)
) i on true
where r.created_at >= '2026-12-28 00:00:00-06' and c.tipo is not null and c.codigo <> ''
  and not exists (select 1 from public.eliminacion_informacion e
                  where e.baja_id = r.id::text or upper(trim(e.codigo_activo)) = c.codigo)
order by c.codigo, r.created_at desc
on conflict do nothing;

-- Avisa a la API de los cambios
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra los formatos que están por realizar
select fecha, codigo_activo, tipo_activo, marca, modelo, numero_serie, tecnico_nombre
from public.eliminacion_informacion where estado = 'Por realizar' order by created_at desc;

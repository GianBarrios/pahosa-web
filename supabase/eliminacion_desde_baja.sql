-- Al registrar la baja de una computadora se crea su formato de Eliminación de Información,
-- con los datos del equipo y estado "Por realizar".
-- Ejecutar una vez en Supabase: SQL Editor → pegar → Run. Se puede repetir sin perder datos.
-- Aplica a las bajas que se registren desde ahora.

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

  insert into public.eliminacion_informacion
    (baja_id, tecnico_id, tecnico_nombre, fecha, codigo_activo, tipo_activo, marca, modelo, numero_serie, motivo, elaborado_por, estado)
  values
    (new.id::text, new.tecnico_id, new.tecnico_nombre, (now() at time zone 'America/Guatemala')::date,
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

-- Avisa a la API de los cambios
notify pgrst, 'reload schema';

-- Si todo salió bien, muestra los tipos de equipo del inventario y cuáles crean el formato
select upper(trim(tipo::text)) as tipo_de_equipo, count(*) as equipos,
       case when public.es_computadora(tipo::text) then 'SÍ' else 'no' end as crea_formato
from public.inventario group by 1, 3 order by 3 desc, 2 desc;

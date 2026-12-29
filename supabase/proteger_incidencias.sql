-- Quita el acceso sin iniciar sesión a cinco tablas de incidencias y comentarios.
-- No borra ni cambia datos, y quienes inician sesión conservan los mismos permisos.
-- Se puede ejecutar más de una vez.
begin;

revoke all on table
  public.incidencias_equipos,
  public.incidencias_red,
  public.incidencias_energia,
  public.comentarios_red,
  public.comentarios_equipo
from anon, public;

commit;

-- Comprobación: sin_sesion debe salir false y con_sesion true en las cinco filas
select t as tabla,
       has_table_privilege('anon', 'public.' || t, 'select, insert, update, delete') as sin_sesion,
       has_table_privilege('authenticated', 'public.' || t, 'select')
         and has_table_privilege('authenticated', 'public.' || t, 'insert')
         and has_table_privilege('authenticated', 'public.' || t, 'update') as con_sesion
from unnest(array['incidencias_equipos', 'incidencias_red', 'incidencias_energia', 'comentarios_red', 'comentarios_equipo']) as t;

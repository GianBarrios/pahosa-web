-- Entrega de Equipos: espacio para la firma del técnico.
-- La columna firma_tecnico ya existía, pero guarda la firma del colaborador
-- (así la imprime el formato desde el inicio), por eso la nueva lleva otro nombre.
alter table public.entregas add column if not exists firma_entrega text;

comment on column public.entregas.firma_tecnico is 'Firma del colaborador que recibe el equipo';
comment on column public.entregas.firma_entrega is 'Firma del técnico que entrega el equipo';

notify pgrst, 'reload schema';

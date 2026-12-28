-- Categoría de los artículos: Activo o Artículo.
-- Los artículos que ya existen quedan sin categoría hasta que se editen.
-- Se puede ejecutar más de una vez sin problema.
alter table public.articulos add column if not exists categoria text;

notify pgrst, 'reload schema';

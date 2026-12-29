import { supabase } from './supabase';

// Supabase entrega como máximo 1000 filas por consulta: para contar bien hay que pedirlas por partes.
const PARTE = 1000;

/** Todas las filas de una tabla, de la más reciente a la más antigua, o null si no se pudieron leer.
    filtrar: consulta => consulta, para añadir condiciones. */
export async function traerTodo(tabla, campos, filtrar = q => q) {
  const filas = [];
  for (;;) {
    const { data, error } = await filtrar(supabase.from(tabla).select(campos))
      .order('created_at', { ascending: false }).order('id').range(filas.length, filas.length + PARTE - 1);
    if (error) return null;
    filas.push(...data);
    if (data.length < PARTE) return filas;
  }
}

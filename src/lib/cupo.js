import { veTodasLasTiendas } from "./permisos.js";

/**
 * Tope de WhatsApp por día y por número de tienda.
 *
 * WhatsApp no banea por escribir mucho, sino porque mucha gente te bloquee o
 * te reporte en poco tiempo. Repartir los envíos en varios días es lo que
 * baja ese riesgo. Con ~118 clientes por tienda, 40 al día cubre toda la
 * cartera en tres días.
 */
export const TOPE_DIARIO = 40;

export function tiendasCupo(perfil, filtro, tiendas) {
  if (veTodasLasTiendas(perfil)) return tiendas.filter(t => !filtro || t === filtro);
  return perfil?.rol === "tienda" && perfil.tienda ? [perfil.tienda] : [];
}

export function contarPorTienda(filas) {
  const conteo = {};
  for (const { tienda } of filas) conteo[tienda] = (conteo[tienda] || 0) + 1;
  return conteo;
}

export function estadoCupo(usados) {
  return {
    quedan: Math.max(0, TOPE_DIARIO - usados),
    nivel: usados >= TOPE_DIARIO ? "pausa" : usados >= TOPE_DIARIO * 0.8 ? "alerta" : "normal",
  };
}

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

/**
 * De dónde salió cada WhatsApp. Se guarda en la columna "origen" y es lo que
 * después separa los reportes.
 *
 * CUMPLE_ANTIGUO es el valor que se usaba antes de separar saludo y cupón: en
 * esas filas no se puede saber cuál de los dos se mandó, así que los reportes
 * las muestran aparte en vez de sumarlas a uno de los dos.
 */
export const ORIGEN = {
  CAMPANA: "campana",
  CATALOGO: "catalogo",
  CUMPLE_SALUDO: "cumpleanos_saludo",
  CUMPLE_CUPON: "cumpleanos_cupon",
  CUMPLE_ANTIGUO: "cumpleanos",
};

export function resumenMes(filas, dia) {
  const desde = dia.slice(0, 7) + "-01";
  const r = { total: 0, catalogos: 0, saludos: 0, cupones: 0, sinDetalle: 0, campanas: 0 };
  for (const { fecha, origen } of filas) {
    if (fecha < desde || fecha > dia) continue;
    r.total++;
    switch (origen) {
      case ORIGEN.CATALOGO: r.catalogos++; break;
      case ORIGEN.CUMPLE_SALUDO: r.saludos++; break;
      case ORIGEN.CUMPLE_CUPON: r.cupones++; break;
      case ORIGEN.CUMPLE_ANTIGUO: r.sinDetalle++; break;
      case ORIGEN.CAMPANA: r.campanas++; break;
    }
  }
  return { ...r, cumpleanos: r.saludos + r.cupones + r.sinDetalle };
}

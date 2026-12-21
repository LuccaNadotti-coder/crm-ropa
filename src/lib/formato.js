// Helpers de texto y fechas usados en toda la app.

/** Quita tabulaciones, espacios al inicio/fin y espacios dobles internos. */
export function normalizarTexto(v) {
  if (v == null) return "";
  return String(v).replace(/[\t\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

/** Igual que normalizarTexto pero devuelve null si queda vacío (para columnas opcionales). */
export function normalizarOpcional(v) {
  const limpio = normalizarTexto(v);
  return limpio === "" ? null : limpio;
}

/** Para buscar: minúsculas y sin tildes, de modo que "MARIA" encuentre "María". */
export function paraBuscar(v) {
  return normalizarTexto(v)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export const soloNumeros = (v) => String(v || "").replace(/\D/g, "");

/** Permite letras, espacios y tildes; se guarda en mayúsculas como venía haciendo la app. */
export const soloLetras = (v) =>
  String(v || "").toUpperCase().replace(/[^A-ZÁÉÍÓÚÑÜ\s]/g, "").replace(/\s{2,}/g, " ");

export const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];

/**
 * Formatea "1990-04-23" como "23 Abr 1990".
 * Se parte el string a mano porque new Date("1990-04-23") lo interpreta en UTC
 * y en Perú (UTC-5) mostraría el día anterior.
 */
export function fechaCorta(iso) {
  if (!iso) return "—";
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  if (!a || !m || !d) return "—";
  return `${Number(d)} ${MESES_CORTOS[Number(m) - 1]} ${a}`;
}

/**
 * El día de un created_at, en hora de Lima, como "YYYY-MM-DD".
 *
 * created_at guarda un INSTANTE, no un día, y las tiendas están en Lima. Hay
 * que decir en qué zona se lo quiere leer o el resultado cambia solo:
 *
 *   - Dejándoselo al navegador, una PC con la zona mal configurada cambia los
 *     números del reporte sin que nadie se entere.
 *   - Usando .toISOString() se lee en UTC, que en Lima adelanta 5 horas: todo
 *     lo cargado después de las 7 pm aparecía al día siguiente.
 *
 * Por eso se pide America/Lima explícitamente. Una misma alta da el mismo día
 * en la lista, en el Excel y en el gráfico por mes, se mire desde donde se
 * mire. Ver supabase-migracion-v9-fecha-de-alta-en-hora-de-lima.sql, que es
 * la otra mitad del arreglo.
 */
const DIA_LIMA = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit",
});

export function diaEnLima(instante) {
  if (!instante) return null;
  const f = new Date(instante);
  return isNaN(f) ? null : DIA_LIMA.format(f);
}

/** El mismo día, ya escrito para mostrar: "20 Set 2026". */
export function fechaCortaEnLima(instante) {
  return fechaCorta(diaEnLima(instante));
}

/** "23 de abril" — para mostrar cumpleaños sin el año. */
export function diaYMes(iso) {
  if (!iso) return "—";
  const [, m, d] = String(iso).slice(0, 10).split("-");
  if (!m || !d) return "—";
  return `${Number(d)} ${MESES_CORTOS[Number(m) - 1]}`;
}

// UTC solo para aritmética de fechas. El 29/2 pasa al 1/3 en años comunes.
export function cumpleEnAnio(iso, anio) {
  if (!iso) return null;
  const [, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return m && d ? Date.UTC(anio, m - 1, d) : null;
}

export function diasHastaCumple(iso, diaLima) {
  const anio = Number(diaLima.slice(0, 4));
  const hoy = Date.parse(diaLima);
  let proximo = cumpleEnAnio(iso, anio);
  if (proximo === null) return null;
  if (proximo < hoy) proximo = cumpleEnAnio(iso, anio + 1);
  return (proximo - hoy) / 86400000;
}

export function ordenarCumpleanos(filas, diaLima) {
  return filas
    .map((c) => ({ ...c, dias_faltantes: diasHastaCumple(c.fecha_nacimiento, diaLima) }))
    .filter((c) => c.dias_faltantes !== null)
    .sort((a, b) => a.dias_faltantes - b.dias_faltantes);
}

export function edadDesde(iso, diaLima = diaEnLima(new Date())) {
  const nacimiento = Number(String(iso).slice(0, 4));
  const anio = Number(diaLima.slice(0, 4));
  const cumple = cumpleEnAnio(iso, anio);
  if (!nacimiento || cumple === null) return null;
  let edad = anio - nacimiento;
  if (Date.parse(diaLima) < cumple) edad--;
  return edad >= 0 && edad < 130 ? edad : null;
}

/**
 * "buenos días" / "buenas tardes" / "buenas noches" según la hora de quien
 * escribe. Los cortes son los de uso corriente en Perú: la tarde empieza al
 * mediodía y la noche a las 7.
 */
export function saludoDelDia(fecha = new Date()) {
  const hora = fecha.getHours();
  if (hora < 12) return "buenos días";
  if (hora < 19) return "buenas tardes";
  return "buenas noches";
}

/** Tiempo relativo en español: "hoy", "hace 3 días", "hace 2 meses". */
export function haceCuanto(iso) {
  if (!iso) return null;
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (dias < 0) return "hoy";
  if (dias === 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 30) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses === 1) return "hace 1 mes";
  if (meses < 12) return `hace ${meses} meses`;
  const anios = Math.floor(meses / 12);
  return anios === 1 ? "hace 1 año" : `hace ${anios} años`;
}

/** Iniciales para el avatar: "MARIA PEREZ LOPEZ" -> "MP". */
export function iniciales(nombre) {
  const partes = normalizarTexto(nombre).split(" ").filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}

/**
 * Color estable a partir del nombre, para que cada avatar sea siempre igual.
 * Los cinco tonos llevan texto blanco encima y todos pasan 4.5:1.
 */
export function colorAvatar(nombre) {
  const paleta = ["bg-wine", "bg-brass-deep", "bg-ink-soft", "bg-exito", "bg-alerta"];
  let suma = 0;
  for (const ch of normalizarTexto(nombre)) suma += ch.charCodeAt(0);
  return paleta[suma % paleta.length];
}

/**
 * Un celular peruano son 9 dígitos y empieza en 9. Los fijos (7-8 dígitos) no
 * reciben WhatsApp, y en la base hay números pegados de 17 dígitos y rellenos
 * tipo 999999999 que generaban enlaces rotos.
 */
export function telefonoEsValido(telefono) {
  const d = soloNumeros(telefono);
  if (d.length === 9) return d.startsWith("9");
  if (d.length === 11 && d.startsWith("51")) return d[2] === "9"; // ya trae el país
  return false;
}

/** Enlace de WhatsApp con prefijo de Perú. Devuelve null si el número no sirve. */
export function enlaceWhatsApp(telefono, texto) {
  if (!telefonoEsValido(telefono)) return null;
  const d = soloNumeros(telefono);
  const conPais = d.length === 9 ? `51${d}` : d;
  return `https://wa.me/${conPais}?text=${encodeURIComponent(texto)}`;
}

/** "987654321" -> "987 654 321" */
export function telefonoLegible(telefono) {
  const d = soloNumeros(telefono);
  if (d.length === 9) return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  return d || "—";
}

/**
 * Nombre de pila presentable: "MARIA FERNANDA PEREZ" -> "Maria".
 * Los nombres se guardan en mayúsculas, y un WhatsApp que empieza con
 * "Hola MARIA FERNANDA PEREZ LOPEZ" se lee como un grito y como un formulario.
 */
export function nombrePila(nombre) {
  const primero = normalizarTexto(nombre).split(" ").filter(Boolean)[0] || "";
  if (!primero) return "";
  return primero.charAt(0).toUpperCase() + primero.slice(1).toLowerCase();
}

/**
 * Cómo se le habla al cliente en los mensajes y en la tarjeta.
 *
 * Por defecto es la primera palabra del nombre, pero hay fichas cargadas con
 * el apellido adelante ("VILLANUEVA BRAVO SOFIA IRENE"), y ahí saldría
 * "Hola Villanueva". Para esos casos la ficha tiene un campo opcional,
 * nombre_pila: si está lleno, manda ese.
 *
 * Adivinar cuál de las palabras es el nombre no se puede hacer bien: hay
 * apellidos que son nombres y al revés. Por eso se pregunta en vez de suponer.
 */
export function nombreDeTrato(cliente) {
  const propio = normalizarTexto(cliente?.nombre_pila);
  if (!propio) return nombrePila(cliente?.nombre);
  return propio
    .split(" ")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Texto de "te compartimos nuestro catálogo", con {nombre} por reemplazar.
 *
 * Del 15 de noviembre al 24 de diciembre (día de Lima) sale la versión
 * navideña con el 20% en la segunda prenda; el 25 vuelve sola al texto de
 * siempre, sin tener que tocar nada. Si cambia la promo, se edita aquí.
 */
export function textoCatalogoBase(fecha = new Date()) {
  const mesDia = (diaEnLima(fecha) || "").slice(5); // "MM-DD"
  const navidad = mesDia >= "11-15" && mesDia <= "12-24";
  return navidad
    ? "Hola {nombre} 🎄 Te compartimos nuestro nuevo catálogo navideño con las últimas novedades y promociones de la temporada. Del 1 al 24 de diciembre llévate un 20% de descuento en la segunda prenda de menor precio, acumulable en toda la tienda. ¡Esperamos que te encante y que tengas unas lindas fiestas! 🎁"
    : "Hola {nombre}, te compartimos nuestro nuevo catálogo con las últimas novedades y promociones. ¡Esperamos que te encante! 🛍️";
}

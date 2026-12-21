"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ConDiaLima } from "@/lib/useDiaLima";
import { supabase } from "@/lib/supabase";
import { traerTodas, existeColumna } from "@/lib/db";
import CupoDiario, { useRegistroDiario } from "@/components/CupoDiario";
import { ORIGEN } from "@/lib/envios";
import { TIENDAS } from "@/lib/peru-ubigeo";
import {
  paraBuscar, ordenarCumpleanos, diaYMes, edadDesde, enlaceWhatsApp, telefonoEsValido, nombreDeTrato,
  saludoDelDia,
} from "@/lib/formato";
import { veTodasLasTiendas, puedeEditar, puedeEnviarWhatsApp } from "@/lib/permisos";
import { copiarImagenAlPortapapeles, descargarBlob } from "@/lib/portapapeles";
import {
  hayTarjeta, generarTarjeta, primerNombre, nombreArchivoTarjeta,
} from "@/lib/tarjeta-cumple";
import { BotonWhatsApp } from "@/components/ModoWhatsApp";
import Marco from "@/components/Marco";
import { useAvisos } from "@/components/Avisos";
import {
  Avatar, Insignia, TarjetaKpi, EstadoVacio, FilasEsqueleto, TelefonoCopiable, BotonCopiar,
  Modal, IconoTorta, IconoWhatsApp, IconoBuscar, IconoX, IconoDescargar, IconoCopiar,
} from "@/components/ui";

const RANGOS = [
  { id: "hoy", etiqueta: "Hoy", dias: 0 },
  { id: "semana", etiqueta: "7 días", dias: 7 },
  { id: "quincena", etiqueta: "15 días", dias: 15 },
  { id: "mes", etiqueta: "30 días", dias: 30 },
];

/**
 * Cierre del mensaje del cupón, en el género del cliente.
 *
 * "Género" en la ficha es Dama, Caballero o Ambos, y puede estar vacío. Ambos
 * y vacío caen en una frase sin género en vez de adivinar: es preferible un
 * "gracias por tu preferencia" a tratar de clienta a un señor.
 */
function agradecimiento(genero) {
  if (genero === "Dama") return "como agradecimiento por ser nuestra clienta";
  if (genero === "Caballero") return "como agradecimiento por ser nuestro cliente";
  return "como agradecimiento por tu preferencia";
}

export default function PaginaCumpleanos() {
  return (
    <Marco titulo="Cumpleaños" descripcion="Saluda a tiempo y registra lo que ya enviaste.">
      {(perfil) => <ConDiaLima>{(diaLima) => <Contenido perfil={perfil} diaLima={diaLima} />}</ConDiaLima>}
    </Marco>
  );
}

function Contenido({ perfil, diaLima }) {
  const avisos = useAvisos();
  const verTodo = veTodasLasTiendas(perfil);
  const puedeMarcar = puedeEditar(perfil);
  const mandarWhatsApp = puedeEnviarWhatsApp(perfil);

  const [filas, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [rango, setRango] = useState("semana");
  const [busqueda, setBusqueda] = useState("");
  const { registrar, revision } = useRegistroDiario(diaLima);
  const [filtroTienda, setFiltroTienda] = useState("");
  const [marcandoId, setMarcandoId] = useState(null);

  const anio = Number(diaLima.slice(0, 4));
  const clientes = useMemo(() => ordenarCumpleanos(filas, diaLima), [filas, diaLima]);

  const cargar = async () => {
    try {
      const data = await traerTodas(() =>
        supabase.from("vista_cumpleanos").select("*").order("id")
      );
      setClientes(data);
    } catch (e) {
      avisos.error("No se pudieron cargar los cumpleaños: " + e.message);
    }
    setCargando(false);
  };

  useEffect(() => { cargar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  /**
   * Tildar una casilla guarda el año Y el día.
   *
   * El año solo no alcanzaba: Reportes se pide por rango de fechas y con
   * "2026" a secas no hay forma de saber si la tilde cae dentro del rango o
   * fuera, así que las casillas tildadas no se contaban en ninguna parte. De
   * ahí venía ver diez tildes en esta pantalla y un 1 en el reporte.
   *
   * La columna de fecha llega con la migración v8; si todavía no se corrió,
   * se guarda solo el año, como antes, en vez de romper el guardado.
   */
  const marcarTarea = async (cliente, campo) => {
    if (!puedeMarcar) return;
    const campoFecha = campo === "saludo_cumple_anio" ? "saludo_cumple_fecha" : "promo_enviada_fecha";
    const yaHecho = cliente[campo] === anio;
    const nuevo = yaHecho ? null : anio;
    const nuevaFecha = yaHecho ? null : diaLima;
    setMarcandoId(cliente.id + campo);

    const cambio = { [campo]: nuevo };
    if (await existeColumna("clientes", campoFecha, supabase)) cambio[campoFecha] = nuevaFecha;

    // Se actualiza en pantalla de inmediato y se revierte si falla.
    setClientes((prev) => prev.map((c) => (c.id === cliente.id ? { ...c, ...cambio } : c)));

    const { error } = await supabase.from("clientes").update(cambio).eq("id", cliente.id);
    setMarcandoId(null);

    if (error) {
      setClientes((prev) => prev.map((c) => (
        c.id === cliente.id
          ? { ...c, [campo]: cliente[campo], [campoFecha]: cliente[campoFecha] }
          : c
      )));
      avisos.error("No se pudo guardar: " + error.message);
    }
  };

  const filtrados = useMemo(() => {
    const limite = RANGOS.find((r) => r.id === rango).dias;
    const q = paraBuscar(busqueda);
    return clientes.filter((c) => {
      if (c.dias_faltantes > limite) return false;
      if (filtroTienda && c.tienda !== filtroTienda) return false;
      if (!q) return true;
      return paraBuscar([c.nombre, c.telefono, c.distrito, c.asesora].join(" ")).includes(q);
    });
  }, [clientes, rango, busqueda, filtroTienda]);

  const hoy = clientes.filter((c) => c.dias_faltantes === 0);
  const semana = clientes.filter((c) => c.dias_faltantes <= 7);
  const pendientesSaludo = filtrados.filter(
    (c) => c.dias_faltantes === 0 && c.saludo_cumple_anio !== anio
  ).length;

  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TarjetaKpi etiqueta="Cumplen hoy" valor={hoy.length} tono="wine" icono={<IconoTorta />} cargando={cargando} />
        <TarjetaKpi etiqueta="Próximos 7 días" valor={semana.length} cargando={cargando} />
        <TarjetaKpi
          etiqueta="Saludos pendientes hoy"
          valor={pendientesSaludo}
          detalle={pendientesSaludo === 0 ? "Todo al día" : "Sin carta enviada"}
          tono={pendientesSaludo > 0 ? "brass" : "exito"}
          cargando={cargando}
        />
      </div>

      <CupoDiario perfil={perfil} filtro={filtroTienda} dia={diaLima} revision={revision} />

      <div className="carta mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"><IconoBuscar /></span>
            <input className="input pl-9" placeholder="Buscar cliente..." value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar" />
            {busqueda && (
              <button onClick={() => setBusqueda("")} className="absolute right-2 top-1/2 -translate-y-1/2 btn-icono" aria-label="Limpiar"><IconoX /></button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="flex rounded-lg border border-borde bg-white p-0.5">
              {RANGOS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRango(r.id)}
                  aria-pressed={rango === r.id}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    rango === r.id ? "bg-ink text-white" : "text-ink-mute hover:bg-cream"
                  }`}
                >
                  {r.etiqueta}
                </button>
              ))}
            </div>
            {verTodo && (
              <select className="input w-auto" value={filtroTienda} onChange={(e) => setFiltroTienda(e.target.value)} aria-label="Tienda">
                <option value="">Todas las tiendas</option>
                {TIENDAS.map((t) => <option key={t}>{t}</option>)}
              </select>
            )}
          </div>
        </div>
      </div>

      {cargando ? (
        <div className="carta overflow-hidden"><FilasEsqueleto filas={6} columnas={3} /></div>
      ) : filtrados.length === 0 ? (
        <div className="carta">
          <EstadoVacio
            icono={<IconoTorta size={34} />}
            titulo="Sin cumpleaños en este rango"
            texto="Prueba ampliando el rango de días o quitando los filtros."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((c) => (
            <TarjetaCumple
              key={c.id + diaLima}
              cliente={c}
              anio={anio}
              diaLima={diaLima}
              verTodo={verTodo}
              puedeMarcar={puedeMarcar}
              mandarWhatsApp={mandarWhatsApp}
              registrar={registrar}
              marcandoId={marcandoId}
              onMarcar={marcarTarea}
            />
          ))}
        </div>
      )}
    </>
  );
}

function TarjetaCumple({ cliente: c, diaLima, anio, verTodo, puedeMarcar, mandarWhatsApp, registrar, marcandoId, onMarcar }) {
  const avisos = useAvisos();
  const esHoy = c.dias_faltantes === 0;
  const edad = edadDesde(c.fecha_nacimiento, diaLima);
  const cumpleAnios = edad != null ? edad + (esHoy ? 0 : 1) : null;

  // En el mensaje va el nombre de pila, no el completo en mayúsculas: queda
  // igual que en la tarjeta y se lee como un saludo, no como un grito. Si la
  // ficha trae un nombre de saludo propio, manda ese.
  const pila = nombreDeTrato(c);
  const texto = esHoy
    ? `Hola ${pila}, ${saludoDelDia()}.

Desde SFIDA queremos enviarte un saludo muy especial por tu cumpleaños 🎉
Gracias por formar parte de nuestra familia y por confiar siempre en nosotros.
¡Que este nuevo año de vida esté lleno de alegría y éxitos! ✨`
    : `Hola ${pila}, ${saludoDelDia()}.

En Sfida estamos celebrando por adelantado tu cumpleaños 🎉 y queremos regalarte un 15% de promoción ${agradecimiento(c.genero)}.
¡Esperamos que lo disfrutes y tengas un excelente día!`;

  /* ------------------------------------------------------------ Tarjeta */

  const [tarjetaDisponible, setTarjetaDisponible] = useState(false);
  const [vistaAbierta, setVistaAbierta] = useState(false);
  const [vistaUrl, setVistaUrl] = useState(null);
  const blobRef = useRef(null);

  useEffect(() => { hayTarjeta().then(setTarjetaDisponible); }, []);
  useEffect(() => () => { if (vistaUrl) URL.revokeObjectURL(vistaUrl); }, [vistaUrl]);

  /**
   * Deja la tarjeta copiada justo antes de abrir el chat. WhatsApp no admite
   * imágenes en el enlace, así que este es el único camino: copiar acá y que
   * la persona pegue con Ctrl+V.
   */
  const copiarTarjeta = async () => {
    if (!tarjetaDisponible) return;
    const blob = await generarTarjeta(pila, c.dias_faltantes);
    if (!blob) return;
    blobRef.current = blob;
    if (await copiarImagenAlPortapapeles(blob)) {
      avisos.exito(`Tarjeta de ${primerNombre(pila)} copiada. Pégala en el chat con Ctrl+V.`);
    } else {
      avisos.error("No se pudo copiar la tarjeta. Ábrela con “Ver tarjeta” y descárgala.");
    }
  };

  /**
   * Lo que pasa al tocar el botón verde: queda la constancia del envío (es lo
   * que cuentan los Reportes) y además se marca sola la casilla de abajo.
   *
   * Antes eran dos cosas sueltas: el botón anotaba el envío y la casilla se
   * tildaba a mano, así que Reportes y las casillas nunca daban lo mismo.
   * Quien no use el botón puede seguir tildando la casilla a mano.
   */
  const anotarEnvio = async () => {
    const campo = esHoy ? "saludo_cumple_anio" : "promo_enviada_anio";
    await registrar(c, esHoy ? ORIGEN.CUMPLE_SALUDO : ORIGEN.CUMPLE_CUPON);
    if (puedeMarcar && c[campo] !== anio) await onMarcar(c, campo);
  };

  const abrirVista = async () => {
    const blob = blobRef.current || (await generarTarjeta(pila, c.dias_faltantes));
    if (!blob) return;
    blobRef.current = blob;
    setVistaUrl((previo) => { if (previo) URL.revokeObjectURL(previo); return URL.createObjectURL(blob); });
    setVistaAbierta(true);
  };

  return (
    <article className={`carta flex flex-col p-5 ${esHoy ? "border-wine/30 bg-wine text-white" : ""}`}>
      <div className="flex items-start gap-3">
        <Avatar nombre={c.nombre} />
        <div className="min-w-0 flex-1">
          <h3 className={`truncate font-semibold leading-tight ${esHoy ? "text-white" : "text-ink"}`}>{c.nombre}</h3>
          <p className={`mt-0.5 truncate text-xs ${esHoy ? "text-white/75" : "text-ink-mute"}`}>
            {c.asesora || "Sin asesora"} · {c.distrito || "—"}
            {verTodo && c.tienda ? ` · ${c.tienda.replace(" SFIDA", "")}` : ""}
          </p>
          <p className={`flex items-center gap-1.5 text-xs ${esHoy ? "text-white/75" : "text-ink-mute"}`}>
            <TelefonoCopiable telefono={c.telefono} soloIcono />
          </p>
        </div>
        <Insignia tono={esHoy ? "neutro" : c.dias_faltantes <= 3 ? "vino" : "laton"} className="shrink-0">
          {esHoy ? "🎉 Hoy" : c.dias_faltantes === 1 ? "Mañana" : `${c.dias_faltantes} días`}
        </Insignia>
      </div>

      <p className={`mt-3 text-xs ${esHoy ? "text-white/80" : "text-ink-mute"}`}>
        {diaYMes(c.fecha_nacimiento)}
        {cumpleAnios != null ? ` · cumple ${cumpleAnios} años` : ""}
      </p>

      {telefonoEsValido(c.telefono) ? (
        mandarWhatsApp ? (
          <BotonWhatsApp
            telefono={c.telefono}
            texto={texto}
            etiqueta={tarjetaDisponible ? "Copiar tarjeta y escribir" : "Enviar saludo"}
            className={`mt-4 ${esHoy ? "btn bg-white text-wine hover:bg-cream" : "btn-excel"}`}
            alEnviar={anotarEnvio}
            preparar={tarjetaDisponible ? copiarTarjeta : undefined}
          />
        ) : (
          <BotonCopiar
            variante="boton"
            texto={texto}
            etiqueta="Copiar el saludo"
            etiquetaCopiada="Saludo copiado"
            className="mt-4 w-full"
          />
        )
      ) : (
        <p className={`mt-4 rounded-lg px-3 py-2.5 text-center text-xs ${esHoy ? "bg-white/15 text-white" : "bg-alerta-soft text-alerta"}`}>
          Teléfono inválido · no se puede enviar
        </p>
      )}

      {tarjetaDisponible && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            onClick={abrirVista}
            className={`text-[11px] font-semibold underline-offset-2 hover:underline ${
              esHoy ? "text-white/80" : "text-ink-mute"
            }`}
          >
            Ver tarjeta de {primerNombre(pila)}
          </button>
          <span className={`text-[11px] ${esHoy ? "text-white/60" : "text-ink-faint"}`}>
            luego Ctrl+V en el chat
          </span>
        </div>
      )}

      <Modal
        abierto={vistaAbierta}
        onCerrar={() => setVistaAbierta(false)}
        titulo={`Tarjeta de ${primerNombre(pila)}`}
        descripcion="Así le va a llegar. Cópiala y pégala en el chat con Ctrl+V."
        ancho="max-w-sm"
      >
        {vistaUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={vistaUrl}
            alt={`Tarjeta de cumpleaños de ${primerNombre(pila)}`}
            className="mx-auto w-full max-w-[300px] rounded-lg border border-borde"
          />
        )}
        <div className="mt-5 flex gap-2">
          <button
            onClick={async () => {
              if (await copiarImagenAlPortapapeles(blobRef.current)) {
                avisos.exito("Tarjeta copiada. Pégala con Ctrl+V.");
                setVistaAbierta(false);
              } else {
                avisos.error("Este navegador no dejó copiar la imagen. Descárgala y arrástrala al chat.");
              }
            }}
            className="btn-primario flex-1"
          >
            <IconoCopiar size={16} />
            Copiar tarjeta
          </button>
          <button
            onClick={() => blobRef.current && descargarBlob(nombreArchivoTarjeta(pila), blobRef.current)}
            className="btn-contorno"
          >
            <IconoDescargar size={16} />
            Descargar
          </button>
        </div>
      </Modal>

      <div className={`mt-4 space-y-2 border-t pt-3 ${esHoy ? "border-white/20" : "border-borde"}`}>
        <Casilla
          hecho={c.saludo_cumple_anio === anio}
          texto="Carta de cumpleaños enviada"
          oscuro={esHoy}
          cargando={marcandoId === c.id + "saludo_cumple_anio"}
          bloqueada={!puedeMarcar}
          onCambiar={() => onMarcar(c, "saludo_cumple_anio")}
        />
        <Casilla
          hecho={c.promo_enviada_anio === anio}
          texto="Tarjeta de invitación / descuento"
          oscuro={esHoy}
          cargando={marcandoId === c.id + "promo_enviada_anio"}
          bloqueada={!puedeMarcar}
          onCambiar={() => onMarcar(c, "promo_enviada_anio")}
        />
      </div>
    </article>
  );
}

function Casilla({ hecho, texto, oscuro, cargando, bloqueada, onCambiar }) {
  return (
    <label
      className={`flex items-center gap-2 text-xs ${cargando ? "opacity-50" : ""} ${
        bloqueada ? "cursor-default" : "cursor-pointer"
      }`}
      title={bloqueada ? "Cuenta de solo lectura" : undefined}
    >
      <input
        type="checkbox"
        checked={hecho}
        disabled={cargando || bloqueada}
        onChange={onCambiar}
        className="h-4 w-4 shrink-0 cursor-pointer accent-brass disabled:cursor-not-allowed"
      />
      <span className={hecho ? (oscuro ? "text-white/60 line-through" : "text-ink-faint line-through") : oscuro ? "text-white" : "text-ink-soft"}>
        {texto}
      </span>
    </label>
  );
}


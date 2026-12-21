"use client";

import { useEffect, useMemo, useState } from "react";
import { TIENDAS } from "@/lib/peru-ubigeo";
import { contarPorTienda, resumenMes, estadoCupo, tiendasCupo, TOPE_DIARIO } from "@/lib/cupo";
import { aperturasCupo, registrarEnvio } from "@/lib/envios";
import { useAvisos } from "./Avisos";

export function useRegistroDiario(dia) {
  const avisos = useAvisos();
  const [revision, actualizar] = useState(0);

  async function registrar(cliente, origen) {
    const ok = dia && await registrarEnvio(cliente, origen, dia).catch(() => false);
    if (ok) actualizar(n => n + 1);
    else avisos.error("No se pudo registrar la apertura en Reportes. El conteo de hoy puede estar incompleto.");
  }

  return { registrar, revision };
}

export default function CupoDiario({ perfil, filtro, dia, revision }) {
  const tiendas = useMemo(() => tiendasCupo(perfil, filtro, TIENDAS), [perfil, filtro]);
  if (!tiendas.length) return null;
  if (!dia) return <p role="status" className="mb-4 text-sm">Confirmando la fecha de Lima… Si falla la conexión, se reintentará automáticamente.</p>;
  return <Conteo key={JSON.stringify([dia, tiendas])} dia={dia} tiendas={tiendas} revision={revision} />;
}

function useAperturas(dia, tiendas, anteriores, revision) {
  const [conteo, guardar] = useState(null);

  useEffect(() => {
    let solicitud = 0;
    let ultimaCarga = 0;
    async function cargar() {
      const id = ++solicitud;
      try {
        const datos = await aperturasCupo(dia, tiendas, anteriores);
        if (id === solicitud) {
          ultimaCarga = Date.now();
          guardar(datos);
        }
      } catch {
        if (id === solicitud) guardar(false);
      }
    }
    function alVolver() {
      // Volver de WhatsApp no requiere releer los días anteriores en cada apertura.
      if (!anteriores || Date.now() - ultimaCarga >= 60000) cargar();
    }
    cargar();
    const timer = setInterval(cargar, 60000);
    window.addEventListener("focus", alVolver);
    return () => {
      solicitud++;
      clearInterval(timer);
      window.removeEventListener("focus", alVolver);
    };
  }, [dia, tiendas, anteriores, revision]);
  return conteo;
}

function Conteo({ dia, tiendas, revision }) {
  const hoy = useAperturas(dia, tiendas, false, revision);
  const anteriores = useAperturas(dia, tiendas, true);
  const conteo = hoy && contarPorTienda(hoy);
  const mes = hoy && anteriores && resumenMes([...anteriores, ...hoy], dia);
  const periodo = new Intl.DateTimeFormat("es-PE", {
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(dia));

  return (
    <section className="carta mb-5 p-4" aria-label="Cupo diario por tienda">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="etiqueta">Cupo de hoy · Lima</h2>
        <p className="text-xs text-ink-mute">Aperturas desde el CRM, incluidas Campañas. No es una cuota oficial de WhatsApp.</p>
      </div>
      {!conteo ? (
        <p role="status" className="mt-2 text-sm">{conteo === false
          ? "No se pudo cargar el conteo. Se reintentará automáticamente."
          : "Cargando aperturas…"}</p>
      ) : (
        <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
          {tiendas.map(tienda => {
            const usados = conteo[tienda] ?? 0;
            const { nivel, quedan } = estadoCupo(usados);
            const tono = nivel === "pausa" ? "text-red-700" : nivel === "alerta" ? "text-amber-700" : "text-wine";
            return (
              <div key={tienda} className={`text-xs tabular-nums ${tono}`}>
                <div className="flex flex-wrap justify-between gap-x-2">
                  <span className="font-medium text-ink">{tienda}</span>
                  <span><strong>{usados}/{TOPE_DIARIO}</strong> · {quedan} restantes</span>
                </div>
                <div role="progressbar" aria-label={`Aperturas de ${tienda}`} aria-valuemin={0}
                  aria-valuemax={TOPE_DIARIO} aria-valuenow={Math.min(usados, TOPE_DIARIO)}
                  aria-valuetext={`${usados} de ${TOPE_DIARIO}, ${quedan} restantes`}
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-borde">
                  <div className="h-full rounded-full bg-current" style={{ width: Math.min(100, usados * 100 / TOPE_DIARIO) + "%" }} />
                </div>
                {nivel === "pausa" && <p className="mt-1 font-medium">Cupo alcanzado. Recomendamos pausar hasta mañana.</p>}
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-3 border-t border-borde pt-2 text-xs tabular-nums">
        <strong>Aperturas · {periodo} hasta hoy ({Number(dia.slice(8))}, Lima)</strong>
        {mes ? (
          <span> · Total <strong>{mes.total}</strong> · Catálogos {mes.catalogos}
            {" · "}Cumpleaños {mes.cumpleanos} (saludos {mes.saludos}, cupones {mes.cupones}
            {mes.sinDetalle > 0 && `, sin detalle ${mes.sinDetalle}`})
            {" · "}Campañas {mes.campanas}
          </span>
        ) : (
          <span role="status">{hoy === false || anteriores === false
            ? " · No se pudo cargar el mes. Se reintentará automáticamente."
            : " · Cargando…"}</span>
        )}
      </div>
    </section>
  );
}

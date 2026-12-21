import { createElement, useEffect, useState } from "react";
import { diaEnLima } from "./formato.js";

export function useDiaLima() {
  const [dia, setDia] = useState(null);
  useEffect(() => observarDia(setDia), []);
  return dia;
}

export function ConDiaLima({ children }) {
  const dia = useDiaLima();
  return dia ? children(dia) : createElement("p", { role: "status" },
    "Confirmando la fecha de Lima… Si falla la conexión, se reintentará automáticamente.");
}

export function observarDia(setDia, reloj = () => performance.now(), programar = setTimeout) {
  let timer, solicitud, limite;

  async function actualizar() {
    clearTimeout(timer);
    solicitud?.abort();
    const control = new AbortController();
    solicitud = control;
    const restante = limite == null ? 0 : limite - reloj();
    if (restante <= 0) setDia(null);
    else timer = programar(actualizar, restante);
    const timeout = setTimeout(() => control.abort(), 10000);
    try {
      const respuesta = await fetch("/api/hora", { cache: "no-store", signal: control.signal });
      if (!respuesta.ok) throw Error();
      const { epoch } = await respuesta.json();
      if (control.signal.aborted) return;
      const dia = Number.isSafeInteger(epoch) && epoch > 0 && diaEnLima(epoch);
      if (!dia) throw Error();
      const medianoche = Date.parse(dia + "T00:00:00-05:00") + 86400000;
      clearTimeout(timer);
      limite = reloj() + (medianoche - epoch);
      setDia(dia);
      timer = programar(actualizar, limite - reloj());
    } catch {
      if (solicitud !== control) return;
      clearTimeout(timer);
      const restante = limite == null ? 0 : limite - reloj();
      if (restante <= 0) setDia(null);
      timer = programar(actualizar, restante > 0 ? Math.min(restante, 5000) : 5000);
    } finally {
      clearTimeout(timeout);
    }
  }

  function alVolver() {
    if (!document.hidden) actualizar();
  }
  actualizar();
  window.addEventListener("focus", actualizar);
  document.addEventListener("visibilitychange", alVolver);
  return () => {
    clearTimeout(timer);
    solicitud.abort();
    solicitud = null;
    window.removeEventListener("focus", actualizar);
    document.removeEventListener("visibilitychange", alVolver);
  };
}

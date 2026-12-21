import test from "node:test";
import assert from "node:assert/strict";
import { diaEnLima, diasHastaCumple, ordenarCumpleanos } from "./src/lib/formato.js";

function dias(nacimiento, instante) {
  return diasHastaCumple(nacimiento, diaEnLima(instante));
}

test("el 22 sigue siendo mañana hasta medianoche en Lima", () => {
  assert.equal(dias("1990-12-22", "2026-12-22T04:59:59Z"), 1);
  assert.equal(dias("1990-12-22", "2026-12-22T05:00:00Z"), 0);
});

test("sin fecha, cambio de año y 29 de febrero", () => {
  assert.equal(dias(null, "2026-12-21T12:00Z"), null);
  assert.equal(dias("1990-01-01", "2027-01-01T01:00Z"), 1);
  assert.equal(dias("2000-02-29", "2026-03-01T12:00Z"), 0);
  assert.equal(dias("2000-02-29", "2028-02-29T12:00Z"), 0);
});

test("recalcula la vista antes de ordenar y descarta fechas nulas", () => {
  const filas = [
    { fecha_nacimiento: "1990-12-22", dias_faltantes: 0 },
    { fecha_nacimiento: null, dias_faltantes: 0 },
    { fecha_nacimiento: "1990-12-21", dias_faltantes: 364 },
  ];
  assert.deepEqual(ordenarCumpleanos(filas, "2026-12-21"), [
    { ...filas[2], dias_faltantes: 0 },
    { ...filas[0], dias_faltantes: 1 },
  ]);
  assert.equal(ordenarCumpleanos(filas, "2026-12-22")[0].fecha_nacimiento, "1990-12-22");
});

import test from "node:test";
import assert from "node:assert/strict";
import { estadoCupo, tiendasCupo, contarPorTienda } from "./src/lib/cupo.js";

test("80%, tope y exceso", () => {
  for (const [n, nivel, quedan] of [[0,"normal",40],[31,"normal",9],[32,"alerta",8],[39,"alerta",1],[40,"pausa",0],[45,"pausa",0]]) {
    assert.deepEqual(estadoCupo(n), { nivel, quedan });
  }
});

test("alcance de lectura y filtro", () => {
  for (const rol of ["admin", "supervisor"]) {
    assert.deepEqual(tiendasCupo({ rol }, "", ["A","B"]), ["A","B"]);
    assert.deepEqual(tiendasCupo({ rol }, "B", ["A","B"]), ["B"]);
  }
  assert.deepEqual(tiendasCupo({ rol:"tienda", tienda:"A" }, "B", ["A","B"]), ["A"]);
  assert.deepEqual(tiendasCupo({ rol:"tienda" }, "", ["A"]), []);
  assert.deepEqual(tiendasCupo(null, "", ["A"]), []);
});

test("cada apertura suma en su tienda sin distinguir origen", () => {
  assert.deepEqual(contarPorTienda([
    { tienda:"A", origen:"campana" }, { tienda:"B", origen:"catalogo" },
    { tienda:"A", origen:"cumpleanos_saludo" },
  ]), { A:2, B:1 });
});

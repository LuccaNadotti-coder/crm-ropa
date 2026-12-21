import test from "node:test";
import assert from "node:assert/strict";
import { observarDia } from "./src/lib/useDiaLima.js";
import { diasHastaCumple, edadDesde } from "./src/lib/formato.js";

for (const desfase of [-1, 1]) {
  test("reloj del dispositivo desplazado " + desfase + " día", async (t) => {
    let epoch = Date.parse("2026-12-22T00:00Z");
    let ms = 0, fallo = true, dia = null, tarea, espera;
    const RealDate = Date;
    t.mock.method(globalThis, "Date", class extends RealDate {
      static now() { return epoch + desfase * 86400000; }
      constructor(...args) { super(...(args.length ? args : [epoch + desfase * 86400000])); }
    });
    t.mock.method(globalThis, "fetch", async (url, opts) => {
      assert.equal(url, "/api/hora");
      assert.equal(opts.cache, "no-store");
      if (fallo) throw Error("offline");
      return Response.json({ epoch });
    });
    const ventana = new EventTarget();
    const documento = new EventTarget();
    Object.assign(globalThis, { window: ventana, document: documento });
    const tick = () => new Promise(resolve => setImmediate(resolve));
    const parar = observarDia(d => dia = d, () => ms, (fn, delay) => {
      tarea = fn;
      espera = delay;
    });
    t.after(() => { parar(); delete globalThis.window; delete globalThis.document; });
    await tick();
    assert.equal(dia, null);
    assert.ok(espera > 0);
    fallo = false;
    ventana.dispatchEvent(new Event("focus"));
    await tick();
    assert.equal(dia, "2026-12-21");
    assert.equal(diasHastaCumple("1990-12-22", dia), 1);
    assert.equal(edadDesde("1990-12-22", dia), 35);
    assert.equal(espera, 18000000);
    ms += espera;
    epoch += espera;
    fallo = true;
    tarea();
    await tick();
    assert.equal(dia, null);
    fallo = false;
    documento.dispatchEvent(new Event("visibilitychange"));
    await tick();
    assert.equal(dia, "2026-12-22");
    assert.equal(diasHastaCumple("1990-12-22", dia), 0);
    assert.equal(edadDesde("1990-12-22", dia), 36);
  });
}

test("hora dinámica del servidor sin caché", async () => {
  const { GET, dynamic } = await import("./src/app/api/hora/route.js");
  const antes = Date.now();
  const respuesta = GET();
  const { epoch } = await respuesta.json();
  assert.ok(epoch >= antes && epoch <= Date.now());
  assert.equal(dynamic, "force-dynamic");
  assert.equal(respuesta.headers.get("cache-control"), "no-store");
});

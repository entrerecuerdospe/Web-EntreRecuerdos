// Ejecutar con node --test src/app/admin/admin.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import ts from "typescript"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"

// Adaptador TSX limitado al proceso de pruebas de Node.
const load = createRequire(import.meta.url)
for (const ext of [".tsx", ".ts"]) {
  load.extensions[ext] = (mod, file) => mod._compile(ts.transpileModule(
    readFileSync(file, "utf8"),
    { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  ).outputText, file)
}
const { Orders } = load("./orders.tsx")
const { Catalog, Settings } = load("./catalog.tsx")
const { Support, Audit, Reviews } = load("./service.tsx")

function view(component, tab, payment = "review", role = "owner") {
  const order = {
    created_at: new Date().toISOString(), archived: false, code: "ER-TEST",
    total: 1500, discount: 0, fee: 0, status: "received", payment,
    method: "yape", lines: [], name: "<script>"
  }
  const db = {
    role, categories: [], orders: [order], settings: {}, messages: [], reviews: [], audit: [],
    proofs: [
      { code: order.code, id: "x", reference: "007", created_at: order.created_at, hash: "abc" },
      { code: "other", id: "y", hash: "abc" }
    ],
    discounts: [],
    items: [{ id: "x", kind: "box", price: 2500, stock: 9, reserved: 3, sold: 1, name: "test" }]
  }
  return renderToStaticMarkup(React.createElement(component, { db, tab, run() {} }))
}

test("Referencia, posible duplicado y texto escapado", () => {
  const html = view(Orders, "Pagos")
  assert.match(html, /007/)
  assert.match(html, /Posible duplicado/)
  assert.doesNotMatch(html, /<script>/)
})
test("El panel separa cobros de pagos en revisión y evita aprobar dos veces", () => {
  const pending = view(Orders, "Ventas")
  const paid = view(Orders, "Ventas", "confirmed")
  assert.match(pending, /S\/ 0\.00 en cobros/)
  assert.match(pending, /Confirmar abono/)
  assert.doesNotMatch(paid, /Confirmar abono/)
  assert.match(paid, /S\/ 15\.00 en cobros/)
})
test("Inventario descuenta las reservas", () => {
  assert.match(view(Catalog, "Inventario"), /Disponible 6/)
})
test("Secciones iniciales vacías", () => {
  for (const C of [Audit, Reviews, Support, Settings]) assert.ok(view(C).length)
})
test("Los perfiles operativos ven únicamente sus acciones", () => {
  const shipping = view(Orders, "Pedidos", "review", "orders")
  assert.doesNotMatch(shipping, /Confirmar abono|Consultar comprobante/)
  assert.match(shipping, /Guardar pedido/)
  const payments = view(Orders, "Pagos", "review", "payments")
  assert.match(payments, /Pedir corrección/)
  assert.doesNotMatch(payments, /Guardar pedido/)
  assert.match(view(Catalog, "Productos", "review", "catalog"), /Crear categoría/)
})

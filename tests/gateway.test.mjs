import {test} from "node:test"
import assert from "node:assert/strict"
import {admin,hash,upload,validateSettings} from "../src/server/gateway.ts"

test("Métodos desactivados hasta completar la configuración",()=>{
 assert.doesNotThrow(()=>validateSettings({open:false}))
 assert.throws(()=>validateSettings({open:true}))
 assert.throws(()=>validateSettings({bank:true,bank_name:"Prueba"}))
 assert.throws(()=>validateSettings({yape:true,holder:"Prueba"}))
 assert.throws(()=>validateSettings({instagram:"http://example.org"}))
})
test("Rechaza formatos de número no admitidos",()=>{
 for(const number of ["",null,{},false,"1 ".repeat(5),"0".repeat(12),"00000000a"]){
 assert.throws(()=>validateSettings({number,yape:true,qr:"https://example.org",holder:"Prueba"}))
 }
})
test("No confía en el tipo MIME declarado",async()=>{
 await assert.rejects(upload(new File(["texto"],"imagen.jpg",{type:"image/jpeg"}),true))
 await assert.rejects(upload(new File([new Uint8Array(4194305)],"imagen.png"),true))
})
test("La falta de sesión bloquea el panel",async()=>{
 await assert.rejects(admin(),{status:401})
})
test("Identificadores derivados coherentes",()=>{
 assert.equal(hash("prueba"),hash(Buffer.from("prueba")))
 assert.notEqual(hash("prueba"),hash("otro"))
})

import {test} from "node:test"
import assert from "node:assert/strict"
import {boxes,available,wa,line,money} from "../src/app/shop.ts"
const item={id:"box",kind:"box",price:1235,stock:4,reserved:3,active:true}
test("Solo cajas activas con stock libre",()=>{
 assert.equal(available(item),1)
 assert.deepEqual(boxes({items:[item,{...item,archived:true},{...item,active:false},{...item,reserved:4}]}),[item])
})
test("Aplica solo la mejor oferta vigente y respeta mínimos y tope",()=>{
 const d={item_id:"box",minimum:2,active:true,percent:10}
 assert.equal(line(item,1,[d]).discount,0)
 assert.equal(line(item,2,[d,{...d,percent:0,amount:80}]).discount,124)
 assert.equal(line(item,2,[{...d,ends:"2000-01-01"}]).discount,0)
 assert.equal(line(item,2,[{...d,percent:0,amount:8000}]).discount,item.price)
 assert.equal(money(item.price),"S/ 12.35")
})
test("WhatsApp solo prepara un mensaje",()=>{
 const link=new URL(wa("+51 000 000 000","Pedido & importe"))
 assert.equal(link.hostname,"wa.me")
 assert.equal(link.searchParams.get("text"),"Pedido & importe")
})
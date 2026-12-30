import fs from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'

const source=fs.readFileSync(new URL('../network.js',import.meta.url),'utf8').split('setInterval(()=>{for(const r')[0].replace('const gameRequest=(()=>{','')
const {player,deal,think,expire,action,forcedAsk,rooms,six,ask,answer,claim,takeTurn}=new Function(source+
 'return {player,deal,think,expire,action,forcedAsk,rooms,six,ask,answer,claim,takeTurn}')()

// Each digit names the seat holding the corresponding card in a six-card set.
function fixture(owners,botFrom=6){
 const r={code:'REGRES',ps:six(0).map(i=>player('P'+i,i>=botFrom))}
 rooms.set(r.code,r)
 deal(r)
 r.turn=0
 r.autoAt=null
 r.ps.forEach(p=>p.hand=[])
 owners.forEach((seats,g)=>[...seats].forEach((j,k)=>r.ps[j].hand.push(6*g+k)))
 assert(r.ps.every(p=>p.hand.length===8))
 return r
}
function declare(r,g,next){
 claim(r,r.turn,g)
 r.collecting=1
 expire(r)
 if(next!=null)takeTurn(r,next,r.offer.id)
}
const endgame=['000001','211111','012345','012345','023445','223455','233445','233455']
test('Standard bots break the four-seat denial loop after one pass',()=>{
 const r=fixture(['000000','001111','111145','222224','333335','555553','444442','223345'],2)
 declare(r,0)
 declare(r,1,1)
 declare(r,2,2)
 let misses=0
 while(!r.collecting&&misses<25){
  think(r)
  if(!r.pending)break
  think(r)
  if(r.lastReply.yes)break
  misses++
 }
 assert(misses<=4,'consecutive misses: '+misses)
 assert(r.collecting&&r.lastSet.ok)
 assert.equal(r.misses,0)
 assert.equal(r.recent.length,3)
})
test('a deal that would already have auto-scored cannot turn a certainty into a guess',()=>{
 const r=fixture(endgame)
 r.turn=2
 for(const [k,next] of [3,4,5,2,3,0].entries())declare(r,k+2,next)
 assert.deepEqual(r.ps.map(p=>p.hand.length),[5,6,1,0,0,0])
 ask(r,0,1,5)
 answer(r,1,r.pending.id,true)
 assert.equal(r.stats[0].certain,1)
 assert.equal(r.stats[0].correct,1)
 assert.equal(r.autoAt,null) // High spades are still split after the transfer.
})
test('a playable alternative still counts as a guess even if another would auto-score',()=>{
 const v={me:0,sets:[null,null,0,1,0,1,0,1],hand:[0,1,2,3],counts:[4,6,2,0,0,0],known:{},minimum:{},miss:{}}
 assert.equal(forcedAsk(v,1,5),false)
 // The only split can also be in a set with no fixed owner.
 const other={...v,hand:[0,1,2,3,4],counts:[5,6,7,0,0,0],sets:[null,null,null,1,0,1,0,1]}
 assert.equal(forcedAsk(other,1,5),false)
})
test('a replacement between ask and reply keeps the ask with the human, even across reload',()=>{
 let r=fixture(endgame)
 const host=(op,j)=>action({op,j,code:r.code,key:r.ps[0].key})
 r.turn=1
 ask(r,1,0,0)
 r.ps[1].seen=0
 assert.equal(host('replace',1).stats,undefined)
 r=JSON.parse(JSON.stringify(r))
 rooms.set(r.code,r)
 answer(r,0,r.pending.id,true)
 ask(r,1,0,1)
 answer(r,0,r.pending.id,true)
 ask(r,1,0,6)
 answer(r,0,r.pending.id,false)
 const original=r.stats[1]
 assert.equal(original.asked,1)
 assert.equal(original.correct,1)
 assert.equal(original.bot,false)
 assert.equal(original.substitute.bot,true)
 assert.equal(original.substitute.asked,2)
 assert.equal(original.substitute.correct,1)
 assert.equal(r.misses,1)
 ask(r,0,1,0)
 answer(r,1,r.pending.id,true)
 assert.equal(r.misses,0)
 r.phase='done'
 const results=structuredClone(host('poll').stats)
 r.ps[2].seen=0
 assert.deepEqual(host('replace',2).stats,results)
 assert.equal(results[2].bot,false)
 deal(r)
 assert.equal(r.stats[1].bot,true)
 assert.equal(r.stats[1].asked,0)
 assert.equal(r.stats[1].substitute,undefined)
})

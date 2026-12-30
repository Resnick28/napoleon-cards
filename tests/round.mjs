import fs from 'node:fs'
import assert from 'node:assert/strict'
const source=fs.readFileSync(new URL('../network.js',import.meta.url),'utf8').split('setInterval(()=>{for(const r')[0].replace('const gameRequest=(()=>{','')
// Load just the room engine, without browser timers, sockets or saved rooms.
// Run with node tests/round.mjs
const {player,deal,observe,log,think,expire,action,playerView,forcedAsk,rooms,six}=new Function(source+
 'return {player,deal,observe,log,think,expire,action,playerView,forcedAsk,rooms,six}')()
const view={me:0,hand:[0,1],counts:[2,2,1,1,0,0],sets:[null,0,1,0,1,0,1,0],known:{},miss:{},minimum:{}}
assert(!forcedAsk(view,1,2))
assert(forcedAsk({...view,known:{2:1}},1,2))
assert(forcedAsk({...view,miss:{'2:2':1,'2:3':1}},1,2))
assert(forcedAsk({...view,miss:{'3:1':1,'4:1':1}},1,2))
assert(!forcedAsk({...view,miss:{'3:1':1}},1,2))
const test={ps:six(0).map(i=>player('P'+i,i!==0)),code:'ABCDEF',phase:'lobby'}
rooms.set(test.code,test)
const act=(op,data={})=>action({op,code:test.code,key:test.ps[0].key,...data})
assert.throws(()=>act('difficulty',{level:'wrong'}))
act('difficulty',{level:'hard'})
act('start')
assert.throws(()=>act('difficulty',{level:'easy'}))
assert.equal(act('poll').stats,undefined)
const history=[2,4,8,11].map(c=>({i:1,j:2,c,yes:true}))
for(const move of history){observe(test,move);log(test,'ask '+move.c,move)}
assert.deepEqual(act('poll').log,['ask 11','ask 8','ask 4'])
assert.equal(Object.keys(playerView(test,1).known).length,4)
test.level='standard';assert.equal(Object.keys(playerView(test,1).known).length,3)
test.level='easy';assert.equal(Object.keys(playerView(test,1).known).length,1)
assert.equal(Object.keys(playerView(test,0).known).length,4)
for(const level of ['easy','standard','hard']){
 let asks=0,hits=0,proven=0
 for(let n=0;n<100;n++){
 const r={level,ps:six(0).map(i=>player('P'+i,true))}
 deal(r)
 let resolved=0,yes=0
 for(let k=0;k<1200&&r.phase==='play';k++){
  if(r.autoAt){r.autoAt=1;expire(r)}
  else if(r.collecting){r.collecting=1;expire(r)}
  else {
   const pending=r.pending
   if(pending){
    assert(!('certain' in pending))
    if(r.pendingCertain)assert(r.ps[pending.j].hand.includes(pending.c),'impossible certainty')
   }
   think(r)
   if(pending){resolved++;if(r.lastReply.yes)yes++}
  }
  assert(r.log.length<=3)
 }
 assert.equal(r.phase,'done',level+' stalled')
 assert.equal(r.stats.reduce((v,x)=>v+x.asked,0),resolved)
 assert.equal(r.stats.reduce((v,x)=>v+x.correct,0),yes)
 for(const x of r.stats){assert(x.certain<=x.correct);asks+=x.asked;hits+=x.correct;proven+=x.certain}
 deal(r);assert(r.stats.every(x=>!x.asked&&!x.correct&&!x.certain))
 }
 console.log({level,asks,hits,proven})
}

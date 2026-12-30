// Playout must absorb a network stall and then win the delay back during nonstop speech.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const {scheduleVoice}=runInNewContext(readFileSync(new URL('../relay.js',import.meta.url),'utf8')+';({scheduleVoice})',{})
function simulate(frames,late){
 const link={},queued=[]
 let end=0,gaps=0
 for(let k=0;k<frames;k++){
  const now=1+k*.04+late(k),start=scheduleVoice(link,now,.04)
  if(start===null)continue
  assert(start>=now&&start>=end-1e-9,'frames must not overlap or start in the past')
  if(end&&start>end+1e-9)gaps++
  end=link.next
  queued.push(start-now)
 }
 return {gaps,last:Math.max(...queued.slice(-20)),peak:Math.max(...queued)}
}
const steady=simulate(500,()=>0)
assert.equal(steady.gaps,0)
assert(steady.last<=.031)
// Frames 50-57 are held back and arrive together, as TCP does after a lost packet.
const stall=simulate(200,k=>k>=50&&k<58?(58-k)*.04:0)
assert(stall.peak>.1,'the stall must fill the queue')
assert(stall.last<=.045,'left '+stall.last.toFixed(3)+' s queued')
const jitter=simulate(1500,k=>(k*7919%23)/1000)
assert(jitter.gaps<12,jitter.gaps+' gaps with 0-22 ms jitter')
assert(jitter.last<=.075)
console.log('relay playout ok',{steady:steady.last.toFixed(3),afterStall:stall.last.toFixed(3),jitterGaps:jitter.gaps,jitter:jitter.last.toFixed(3)})

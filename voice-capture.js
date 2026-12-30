// Telephone-quality mono for the backup path. Average to 8 kHz and pack
// each sample as G.711 μ-law. Skip quiet frames after a short speech tail.
class VoiceCapture extends AudioWorkletProcessor {
 constructor(){
  super()
  this.phase=this.sum=this.count=this.pos=this.tail=this.peak=0
  this.frame=new Uint8Array(960)
 }
 process(inputs){
  const input=inputs[0][0]
  if(!input)return true
  for(const sample of input){
   this.sum+=sample
   this.count++
   this.phase+=8000
   if(this.phase<sampleRate)continue
   this.phase-=sampleRate
   const value=this.sum/this.count
   this.count=this.sum=0
   this.peak=Math.max(this.peak,Math.abs(value))
   const magnitude=Math.min(32635,Math.round(Math.abs(value)*32768))+132
   const exponent=24-Math.clz32(magnitude)
   this.frame[this.pos++]=~((value<0?128:0)|(exponent<<4)|((magnitude>>(exponent+3))&15))
   if(this.pos===this.frame.length){
    if(this.peak>.004)this.tail=4
    if(this.tail>0){
     this.tail--
     this.port.postMessage({samples:this.frame,time:currentTime})
    }
    this.pos=this.peak=0
   }
  }
  return true
 }
}
registerProcessor('voice-capture',VoiceCapture)

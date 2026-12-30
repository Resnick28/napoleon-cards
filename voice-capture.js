// Capture one 40 ms frame per socket write, independent of the number of listeners.
class VoiceCapture extends AudioWorkletProcessor {
 constructor(){
  super()
  this.pos=this.tail=this.peak=0
  this.frame=new Float32Array(Math.round(sampleRate/25))
 }
 process(inputs){
  const input=inputs[0][0]
  if(!input)return true
  for(const sample of input){
   this.frame[this.pos++]=sample
   this.peak=Math.max(this.peak,Math.abs(sample))
   if(this.pos===this.frame.length){
    if(this.peak>.004)this.tail=12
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

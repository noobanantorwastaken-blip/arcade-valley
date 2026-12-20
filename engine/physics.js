export class PhysicsBridge {
  constructor(onStep=()=>{}){
    this.onStep=onStep;this.pending=false;this.worker=null;
    try{
      this.worker=new Worker("/engine/physics-worker.js");
      this.worker.onmessage=e=>{
        this.pending=false;
        if(e.data?.type==="step")this.onStep(e.data.positions||[]);
      };
      this.worker.onerror=()=>{this.stop();};
    }catch{this.worker=null;}
  }
  step(bodies,dt){
    if(!this.worker||this.pending)return;
    this.pending=true;
    this.worker.postMessage({type:"step",bodies,dt,gravity:-22});
  }
  reset(){this.pending=false;this.worker?.postMessage({type:"reset"});}
  stop(){this.reset();this.worker?.terminate();this.worker=null;}
}

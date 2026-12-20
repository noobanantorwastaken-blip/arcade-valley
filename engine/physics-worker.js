"use strict";
const velocity=new Map();
self.onmessage=event=>{
  const data=event.data||{};
  if(data.type==="reset"){velocity.clear();self.postMessage({type:"reset"});return;}
  if(data.type!=="step")return;
  const dt=Math.max(0,Math.min(.05,Number(data.dt)||0));
  const gravity=Number(data.gravity)||-22;
  const positions=[];
  for(const body of data.bodies||[]){
    if(body.anchored)continue;
    const id=String(body.id);
    const v=velocity.get(id)||{y:0};
    v.y+=gravity*dt;
    let y=Number(body.y||0)+v.y*dt;
    const floor=Number(body.floorY??.5);
    if(y<floor){y=floor;v.y=body.bounce?Math.abs(v.y)*.18:0;}
    velocity.set(id,v);
    positions.push({id,y,velocityY:v.y});
  }
  self.postMessage({type:"step",positions});
};

export const WEBPLACE_VERSION=1;
const MAX_BYTES=8*1024*1024;
export function serializePlace({name="Untitled place",model,uiItems=[]}={}){
  if(!model?.toJSON)throw new TypeError("A DataModel is required");
  return {format:"ArcadeValleyPlace",version:WEBPLACE_VERSION,metadata:{name:String(name).slice(0,80),createdAt:new Date().toISOString()},workspace:model.toJSON(),uiItems};
}
export function stringifyPlace(place){
  return JSON.stringify(place,null,2);
}
export function parsePlace(text){
  if(typeof text!=="string"||text.length>MAX_BYTES)throw new Error("Place file is too large (8 MB maximum).");
  const data=JSON.parse(text);
  if(!data||data.format!=="ArcadeValleyPlace")throw new Error("This is not an Arcade Valley .webplace file.");
  if(!Number.isInteger(data.version)||data.version<1||data.version>WEBPLACE_VERSION)throw new Error("This place file uses an unsupported version.");
  if(!data.workspace||typeof data.workspace!=="object")throw new Error("The place file has no Workspace.");
  return {...data,uiItems:Array.isArray(data.uiItems)?data.uiItems.slice(0,500):[]};
}
export function downloadPlace(place,filename="my-place.webplace"){
  const blob=new Blob([stringifyPlace(place)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

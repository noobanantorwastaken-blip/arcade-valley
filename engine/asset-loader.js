const MAX_MODEL_BYTES=2*1024*1024;
export function fileToBase64(file){
  return new Promise((resolve,reject)=>{
    if(!file||file.size>MAX_MODEL_BYTES){reject(new Error("Models must be 2 MB or smaller for browser saves."));return;}
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("Could not read that model file."));
    reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");
    reader.readAsDataURL(file);
  });
}
export function base64ToBuffer(base64){
  const binary=atob(base64),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes.buffer;
}
export async function parseGLB(base64){
  const [{GLTFLoader},buffer]=await Promise.all([
    import("https://esm.sh/three@0.160.1/examples/jsm/loaders/GLTFLoader.js?deps=three@0.160.1"),
    Promise.resolve(base64ToBuffer(base64))
  ]);
  const loader=new GLTFLoader();
  const gltf=await new Promise((resolve,reject)=>loader.parse(buffer,"",resolve,reject));
  return gltf.scene;
}

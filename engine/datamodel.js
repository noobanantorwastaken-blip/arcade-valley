const DEFAULTS = {
  Workspace: {},
  Folder: {},
  Model: {},
  Part: {type:"cube",x:0,y:.5,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:"#a78bfa",anchored:true,collidable:true},
  Sphere: {type:"sphere",x:0,y:.5,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:"#ffad72",anchored:true,collidable:true},
  Cylinder: {type:"cylinder",x:0,y:.5,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:"#76d6e8",anchored:true,collidable:true},
  Ground: {type:"ground",x:0,y:-.02,z:0,rx:-90,ry:0,rz:0,sx:.5,sy:1,sz:.5,color:"#26334a",anchored:true,collidable:true},
  PointLight: {type:"light",x:0,y:2,z:0,color:"#fff0bf",intensity:1.7,anchored:true},
  ImportedModel: {type:"model",x:0,y:.5,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:"#ffffff",anchored:true}
};
const uid=()=>globalThis.crypto?.randomUUID?.()||("av-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10));
export class Instance {
  constructor(className="Part", options={}) {
    this.id=options.id||uid();
    this.className=className;
    this.name=String(options.name||className).slice(0,64);
    this.parent=null;
    this.children=[];
    this.attributes={...(options.attributes||{})};
    this.properties={...(DEFAULTS[className]||{}),...(options.properties||{})};
    for(const key of Object.keys(this.properties)){
      if(!(key in this))Object.defineProperty(this,key,{enumerable:false,configurable:true,get:()=>this.properties[key],set:value=>this.set(key,value)});
    }
  }
  set(key,value){
    if(typeof key!=="string"||key.length>64)throw new TypeError("Invalid property name");
    this.properties[key]=value;
    this._notify({type:"property",instance:this,key,value});
    return this;
  }
  setAttribute(key,value){
    if(typeof key!=="string"||key.length>64)throw new TypeError("Invalid attribute name");
    this.attributes[key]=value;
    this._notify({type:"attribute",instance:this,key,value});
  }
  addChild(child,index=this.children.length){
    if(!(child instanceof Instance))throw new TypeError("Child must be an Instance");
    if(child===this||child.contains(this))throw new Error("An instance cannot be parented to itself or its descendant");
    child.parent?.removeChild(child);
    child.parent=this;
    this.children.splice(Math.max(0,Math.min(index,this.children.length)),0,child);
    this._notify({type:"child-added",instance:child,parent:this});
    return child;
  }
  removeChild(child){
    const index=this.children.indexOf(child);
    if(index<0)return false;
    this.children.splice(index,1);
    child.parent=null;
    this._notify({type:"child-removed",instance:child,parent:this});
    return true;
  }
  contains(candidate){
    for(const child of this.children){if(child===candidate||child.contains(candidate))return true;}
    return false;
  }
  find(id){
    if(this.id===id)return this;
    for(const child of this.children){const found=child.find(id);if(found)return found;}
    return null;
  }
  descendants(){
    const out=[];
    const visit=node=>node.children.forEach(child=>{out.push(child);visit(child)});
    visit(this);return out;
  }
  _notify(event){
    let root=this;while(root.parent)root=root.parent;
    root._listeners?.forEach(fn=>{try{fn(event)}catch(error){console.error("DataModel listener:",error)}});
  }
  toJSON(){
    return {id:this.id,className:this.className,name:this.name,properties:{...this.properties},attributes:{...this.attributes},children:this.children.map(child=>child.toJSON())};
  }
  static fromJSON(data,depth=0,counter={value:0}){
    if(depth>32||++counter.value>10000)throw new Error("Place hierarchy is too large");
    if(!data||typeof data!=="object")throw new Error("Invalid place instance");
    const className=Object.hasOwn(DEFAULTS,data.className)?data.className:"Part";
    const properties=data.properties&&typeof data.properties==="object"?data.properties:{};
    const safeProps={};
    for(const [key,value] of Object.entries(properties)){
      if(typeof key!=="string"||key.length>64)continue;
      if(["string","number","boolean"].includes(typeof value)||value===null)safeProps[key]=value;
    }
    const node=new Instance(className,{id:String(data.id||uid()).slice(0,80),name:String(data.name||className).slice(0,64),properties:safeProps,attributes:data.attributes&&typeof data.attributes==="object"?data.attributes:{}});
    for(const child of Array.isArray(data.children)?data.children:[])node.addChild(Instance.fromJSON(child,depth+1,counter));
    return node;
  }
}
export class DataModel {
  constructor(rootName="Workspace"){
    this.root=new Instance("Workspace",{name:rootName});
    this.root._listeners=new Set();
  }
  onChange(callback){this.root._listeners.add(callback);return()=>this.root._listeners.delete(callback)}
  create(className,name,properties,parent=this.root){
    const node=new Instance(className,{name,properties});
    return parent.addChild(node);
  }
  find(id){return this.root.find(id)}
  remove(id){const node=this.find(id);return node?.parent?.removeChild(node)||false}
  toJSON(){return this.root.toJSON()}
  static fromJSON(data){const model=new DataModel();model.root=Instance.fromJSON(data);model.root._listeners=new Set();return model}
}
export const INSTANCE_DEFAULTS=DEFAULTS;

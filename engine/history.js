export class SnapshotHistory {
  constructor(limit=80){this.limit=Math.max(10,limit);this.entries=[];this.index=-1;}
  reset(snapshot){this.entries=[snapshot];this.index=0;}
  push(snapshot){
    if(this.index>=0&&this.entries[this.index]===snapshot)return;
    this.entries=this.entries.slice(0,this.index+1);
    this.entries.push(snapshot);
    if(this.entries.length>this.limit)this.entries.shift();
    this.index=this.entries.length-1;
  }
  undo(){if(this.index<=0)return null;this.index--;return this.entries[this.index];}
  redo(){if(this.index>=this.entries.length-1)return null;this.index++;return this.entries[this.index];}
  get canUndo(){return this.index>0;}
  get canRedo(){return this.index>=0&&this.index<this.entries.length-1;}
}

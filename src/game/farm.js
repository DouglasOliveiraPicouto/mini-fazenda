import { CONFIG } from "../config.js";
import { isoToScreen } from "./tiles.js";

export class FarmRenderer {
  constructor(canvas, onPlotClick) {
    this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.onPlotClick = onPlotClick;
    this.state = null; this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener("click", e => this.handlePointer(e));
    canvas.addEventListener("pointerup", e => { if (e.pointerType === "touch") this.handlePointer(e); });
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(rect.width*dpr); this.canvas.height = Math.round(rect.height*dpr);
    this.ctx.setTransform(dpr,0,0,dpr,0,0); this.width=rect.width; this.height=rect.height;
    const {tileW,tileH,cols,rows}=CONFIG.grid;
    this.scale=Math.min((this.width-34)/(cols*tileW*.72+rows*tileW*.5),(this.height-80)/(rows+cols)*2.15,1.12);
    this.tileW=tileW*this.scale; this.tileH=tileH*this.scale;
    this.origin={x:this.width/2,y:Math.max(72,(this.height-(cols+rows)*this.tileH/2)/2+25)};
    this.draw();
  }
  setState(state) { this.state=state; this.draw(); }
  draw() {
    if (!this.ctx || !this.state) return;
    const c=this.ctx; c.clearRect(0,0,this.width,this.height);
    this.drawCloud(c,this.width*.18,this.height*.16,.8); this.drawCloud(c,this.width*.82,this.height*.12,.55);
    const {cols,rows}=CONFIG.grid;
    for(let sum=0;sum<cols+rows-1;sum++) for(let col=0;col<cols;col++){
      const row=sum-col;if(row<0||row>=rows)continue;
      const p=isoToScreen(col,row,this.origin.x,this.origin.y,this.tileW,this.tileH);
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+this.tileW/2,p.y+this.tileH/2);c.lineTo(p.x,p.y+this.tileH);c.lineTo(p.x-this.tileW/2,p.y+this.tileH/2);c.closePath();
      c.fillStyle=(col+row)%2?"#83bd68":"#8bc875";c.fill();c.strokeStyle="#a7d58b";c.lineWidth=1;c.stroke();
      const plot=this.state.plots.find(v=>v.col===col&&v.row===row);
      if(plot)this.drawPlot(c,p,plot);
    }
    this.drawHouse(c);this.drawBarn(c);this.drawDecoration(c);
  }
  drawPlot(c,p,plot) {
    const w=this.tileW*.38,h=this.tileH*.30;
    c.fillStyle="#8a603c";c.beginPath();c.ellipse(p.x,p.y+this.tileH*.49,w,h,0,0,Math.PI*2);c.fill();
    c.strokeStyle="#b98555";c.lineWidth=2; c.stroke();
    if(!plot.crop)return;
    const crop=CONFIG.crops[plot.crop],progress=Math.min(1,(Date.now()-plot.plantedAt)/(crop.seconds*1000));
    const stage=progress>=1?3:progress>=.55?2:progress>=.2?1:0;
    c.font=`${Math.round(13+stage*3)*this.scale}px serif`;c.textAlign="center";c.textBaseline="middle";
    c.fillText(stage===0?"🌱":stage===1?"🌿":crop.emoji,p.x,p.y+this.tileH*.34);
    if(progress>=1){c.font=`${Math.max(8,Math.round(9*this.scale))}px Nunito`;c.fillStyle="#fff";c.fillText("PRONTO",p.x,p.y+this.tileH*.75);}
  }
  drawHouse(c) {
    const x=this.width*.18,y=this.height*.34,s=this.scale;
    c.fillStyle="#b66e4b";c.beginPath();c.moveTo(x-26*s,y);c.lineTo(x,y-31*s);c.lineTo(x+27*s,y);c.lineTo(x+27*s,y+37*s);c.lineTo(x-26*s,y+37*s);c.closePath();c.fill();
    c.fillStyle="#8b4938";c.beginPath();c.moveTo(x-32*s,y);c.lineTo(x,y-42*s);c.lineTo(x+33*s,y);c.lineTo(x+24*s,y+4*s);c.lineTo(x,y-28*s);c.lineTo(x-24*s,y+4*s);c.closePath();c.fill();
    c.fillStyle="#f2d5a4";c.fillRect(x-6*s,y+12*s,13*s,25*s);c.fillStyle="#a7d5e6";c.fillRect(x-20*s,y+8*s,10*s,10*s);
  }
  drawBarn(c) {
    const x=this.width*.81,y=this.height*.43,s=this.scale;
    c.fillStyle="#c86c54";c.fillRect(x-26*s,y-5*s,52*s,36*s);
    c.fillStyle="#9d4f43";c.beginPath();c.moveTo(x-32*s,y-5*s);c.lineTo(x,y-34*s);c.lineTo(x+32*s,y-5*s);c.closePath();c.fill();
    c.fillStyle="#f5dfb9";c.fillRect(x-12*s,y+8*s,24*s,23*s);c.strokeStyle="#b66a54";c.lineWidth=2;c.beginPath();c.moveTo(x,y+8*s);c.lineTo(x,y+31*s);c.moveTo(x-12*s,y+19*s);c.lineTo(x+12*s,y+19*s);c.stroke();
  }
  drawCloud(c,x,y,s){c.fillStyle="#ffffff99";c.beginPath();c.arc(x,y,13*s,0,Math.PI*2);c.arc(x+13*s,y-5*s,17*s,0,Math.PI*2);c.arc(x+29*s,y,12*s,0,Math.PI*2);c.fill();}
  drawDecoration(c){const s=this.scale;c.font=`${18*s}px serif`;c.fillText("🌳",this.width*.12,this.height*.64);c.fillText("🌳",this.width*.88,this.height*.68);c.fillText("🌼",this.width*.34,this.height*.83);c.fillText("🌷",this.width*.72,this.height*.79);}
  handlePointer(e){const r=this.canvas.getBoundingClientRect();this.pick(e.clientX-r.left,e.clientY-r.top);}
  pick(x,y){
    const {cols,rows}=CONFIG.grid;let best=null,bestD=Infinity;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const p=isoToScreen(col,row,this.origin.x,this.origin.y,this.tileW,this.tileH);
      const d=((x-p.x)/(this.tileW*.62))**2+((y-(p.y+this.tileH*.5))/(this.tileH*.9))**2;
      if(d<bestD){bestD=d;best={col,row};}
    }
    if(best&&bestD<1.15)this.onPlotClick(best.col,best.row);
  }
}
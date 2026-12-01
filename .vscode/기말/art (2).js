/* 绘画、图像切片和粒子渲染。调整 SPEED_RANGE 可改变音量对应的速度。 */
(() => {
  const media=window.GALLERY_ASSETS??{};
  const artworks=[
    {id:'starry-night',title:'星月夜',artist:'文森特·梵高',anchor:.49,tint:'#162b51',accent:['#ffde8c','#9ad0ef','#bedcee','#6d97d5']},
    {id:'great-wave',title:'神奈川冲浪里',artist:'葛饰北斋',anchor:.39,tint:'#21475d',accent:['#f9efdb','#add5db','#74a9cb','#d5e8df']},
    {id:'water-lilies',title:'睡莲',artist:'克洛德·莫奈',anchor:.61,tint:'#29433a',accent:['#ffe0c7','#b8d67f','#9ed6bc','#f4d9e5']},
  ].map(item=>({...item,src:media[item.id]??`assets/${item.id}.jpg`}));
  const SPEED_RANGE={ quiet:.35, loud:3.8 };
  const tau=Math.PI*2;
  const clamp=value=>Math.max(0,Math.min(1,value));
  const speedForLevel=value=>SPEED_RANGE.quiet+(SPEED_RANGE.loud-SPEED_RANGE.quiet)*clamp(value)**1.22;

  class ArtworkCanvas {
    constructor(canvas){
      this.canvas=canvas;this.g=canvas.getContext('2d');
      this.imageLayer=document.createElement('canvas');this.bg=this.imageLayer.getContext('2d');
      this.time=0;this.motion=0;this.paused=false;this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
      this.assetCache=new Map();this.selected=artworks[0];this.image=null;
      let state=41523;
      const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
      this.particles=Array.from({length:290},(_,i)=>{
        const y=1-2*(i+.5)/290;
        const r=Math.sqrt(1-y*y),a=i*Math.PI*(3-Math.sqrt(5));
        return {x:r*Math.cos(a),y,z:r*Math.sin(a),phase:random()*tau,seed:random(),tone:i%4};
      });
      new ResizeObserver(()=>this.resize()).observe(canvas);
      this.resize();this.select(artworks[0]);
    }

    select(artwork){
      this.selected=artwork;this.image=null;
      this.paintImage();
      let image=this.assetCache.get(artwork.id);
      if(!image){
        image=new Image();image.src=artwork.src;
        this.assetCache.set(artwork.id,image);
      }
      const update=()=>{if(this.selected===artwork){this.image=image;this.paintImage();}};
      if(image.complete&&image.naturalWidth)update();else image.addEventListener('load',update,{once:true});
    }

    resize(){
      const {clientWidth,clientHeight}=this.canvas;
      this.width=clientWidth;this.height=clientHeight;this.dpr=Math.min(devicePixelRatio||1,1.75);
      this.canvas.width=this.imageLayer.width=Math.round(clientWidth*this.dpr);
      this.canvas.height=this.imageLayer.height=Math.round(clientHeight*this.dpr);
      this.paintImage();
    }

    paintImage(){
      const {width:w,height:h,dpr,g,bg,image}=this;
      if(!w||!h)return;
      bg.setTransform(dpr,0,0,dpr,0,0);
      bg.fillStyle=this.selected.tint;bg.fillRect(0,0,w,h);
      if(image){
        const factor=Math.max(w/image.naturalWidth,h/image.naturalHeight)*1.12;
        const iw=image.naturalWidth*factor,ih=image.naturalHeight*factor;
        bg.drawImage(image,-(iw-w)*this.selected.anchor,-(ih-h)*.48,iw,ih);
      }else{
        const fill=g.createRadialGradient(w*.58,h*.39,0,w*.58,h*.39,h*.75);
        fill.addColorStop(0,this.selected.accent[0]);fill.addColorStop(1,this.selected.tint);
        bg.globalAlpha=.55;bg.fillStyle=fill;bg.fillRect(0,0,w,h);bg.globalAlpha=1;
      }
    }

    render(level,dt){
      const {g,width:w,height:h,dpr}=this;
      const speed=this.paused?0:speedForLevel(level);
      if(!this.paused)this.motion+=(level-this.motion)*(1-Math.exp(-dt*12));
      this.time+=dt*speed*(this.reduced.matches?.22:1);
      if(!w||!h)return speed;
      const energy=this.reduced.matches?this.motion*.34:this.motion;
      const t=this.time;
      g.setTransform(dpr,0,0,dpr,0,0);
      g.drawImage(this.imageLayer,0,0,w,h);
      const slices=43, slice=h/slices;
      // 一层细小的连续切片在画面上滑动，保留笔触和原作的结构。
      g.globalAlpha=.56;
      for(let i=0;i<slices;i++){
        const y=i*slice;
        const wave=Math.sin(y*.026+t*1.38)+.39*Math.cos(y*.057-t*1.23);
        const shift=wave*(1.3+energy*10.4);
        const sample=Math.floor(y*dpr);
        const sh=Math.min(this.imageLayer.height-sample,Math.ceil((slice+1)*dpr));
        if(sh>0)g.drawImage(this.imageLayer,0,sample,this.imageLayer.width,sh,shift,y,w,sh/dpr);
      }
      g.globalAlpha=1;
      const cx=w*.52,cy=h*.46,radius=Math.min(w*.36,h*.34),a=t*.45;
      const sn=Math.sin(a),cs=Math.cos(a);
      const hStyle=g.createRadialGradient(cx,cy,0,cx,cy,radius*1.4);
      hStyle.addColorStop(0,this.selected.accent[1]+'11');hStyle.addColorStop(1,this.selected.accent[1]+'00');
      g.fillStyle=hStyle;g.fillRect(cx-radius*1.4,cy-radius*1.4,radius*2.8,radius*2.8);
      g.lineCap='round';
      for(const p of this.particles){
        const x=p.x*cs-p.z*sn,z=p.x*sn+p.z*cs;
        const y=p.y*.94-z*.34,depth=p.y*.34+z*.94;
        const surge=(.18+p.seed*.50)*energy;
        const distance=1+surge*(.45+.68*Math.sin(p.phase+t*3.3+z*2));
        const scale=3.6/(3.6-depth*distance);
        const px=cx+x*radius*distance*scale,py=cy+y*radius*distance*scale;
        const direction=Math.atan2(py-cy,px-cx)+Math.PI*.55;
        const length=(1.15+p.seed*3.2+energy*6.6)*scale;
        g.globalAlpha=(.20+.34*(depth+1)*.5+energy*.17)*(this.selected.id==='great-wave'?.78:1);
        g.strokeStyle=this.selected.accent[p.tone];g.lineWidth=(.64+p.seed*.92+energy*.67)*scale;
        g.beginPath();
        g.moveTo(px-Math.cos(direction)*length,py-Math.sin(direction)*length);
        g.quadraticCurveTo(px,py+length*.20,px+Math.cos(direction)*length,py+Math.sin(direction)*length);g.stroke();
      }
      g.globalAlpha=.18+energy*.30;g.lineWidth=1.1+energy*.87;g.strokeStyle=this.selected.accent[0];
      for(let i=0;i<3;i++){
        g.beginPath();g.ellipse(cx,cy,radius*(1.16+i*.12+energy*.32),radius*(.53+i*.075+energy*.24),-.37,t*.27+i*.43,t*.27+i*.43+1.02+energy*.47);g.stroke();
      }
      g.globalAlpha=1;
      return speed;
    }
  }
  window.GalleryArt={ artworks, ArtworkCanvas, speedForLevel };
})();

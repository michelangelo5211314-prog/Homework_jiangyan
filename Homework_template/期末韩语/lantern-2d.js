(() => {
  const canvas=document.getElementById('lantern-canvas'),ctx=canvas.getContext('2d');
  const colors=['#42c7d8','#e6ae52','#ffaabc','#98da9a'],bubbleColors=['#c6f5faee','#ffe7b7ee','#ffd9e4ee','#dcf8d4ee'];
  const labels=colors.map((color,i)=>{const el=document.createElement('div');el.className='fish-message';el.style.background=bubbleColors[i];el.style.borderColor=color;el.hidden=true;document.body.append(el);return el;});
  let players=[],zoom=1,light=true;
  window.addEventListener('lantern-players',e=>{players=e.detail});
  window.addEventListener('lantern-zoom',e=>{zoom=Math.max(.65,Math.min(1.8,zoom*(e.detail>0?1.06:.94)))});
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.65,Math.min(1.8,zoom*(e.deltaY<0?1.08:.92)))},{passive:false});
  document.getElementById('toggle').onclick=()=>{light=!light};
  function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
  function draw(now){
    const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const bg=ctx.createRadialGradient(w*.5,h*.46,0,w*.5,h*.46,Math.max(w,h)*.75);bg.addColorStop(0,light?'#213b29':'#1b2820');bg.addColorStop(1,'#050907');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    const s=Math.min(w/600,h/720)*zoom,cx=w*.5,cy=h*.52,t=now/1000;
    ctx.save();ctx.translate(cx,cy);ctx.scale(s,s);
    ellipse(0,295,205,26,'#0009');
    const metal=ctx.createLinearGradient(-150,0,150,0);metal.addColorStop(0,'#281d18');metal.addColorStop(.24,'#8d6851');metal.addColorStop(.48,'#c6a183');metal.addColorStop(.72,'#715040');metal.addColorStop(1,'#231b17');
    ctx.strokeStyle=metal;ctx.lineWidth=22;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-117,210);ctx.bezierCurveTo(-195,166,-164,-155,-109,-222);ctx.moveTo(117,210);ctx.bezierCurveTo(195,166,164,-155,109,-222);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-96,-200);ctx.bezierCurveTo(-195,-50,-160,180,-90,222);ctx.lineTo(90,222);ctx.bezierCurveTo(160,180,195,-50,96,-200);ctx.closePath();
    const glass=ctx.createLinearGradient(-150,0,150,0);glass.addColorStop(0,'#6d9e7e55');glass.addColorStop(.22,'#c6f4d01c');glass.addColorStop(.5,'#baffc22c');glass.addColorStop(.82,'#dbffe45e');glass.addColorStop(1,'#568c6c55');ctx.fillStyle=glass;ctx.fill();ctx.strokeStyle='#d6ffdf88';ctx.lineWidth=4;ctx.stroke();
    ctx.save();ctx.clip();
    const glow=ctx.createRadialGradient(0,-150,0,0,-30,240);glow.addColorStop(0,light?'#e5ffb288':'#6070601a');glow.addColorStop(1,'#72995a00');ctx.fillStyle=glow;ctx.fillRect(-180,-230,360,480);
    ellipse(0,185,115,37,'#304122');for(let i=0;i<55;i++){const x=Math.sin(i*31.1)*92,y=182+Math.cos(i*8.7)*20;ellipse(x,y,5+(i%4),3,'#779b45');}
    for(let i=0;i<4;i++){
      const player=players[i],a=t*(.55+i*.07)+i*1.7,x=Math.cos(a)*(64+i*10),y=-70+i*65+Math.sin(t+i)*10;
      if(!player){labels[i].hidden=true;continue;}
      ctx.save();ctx.translate(x,y);ctx.scale(Math.cos(a)>0?1:-1,1);ellipse(0,0,22,10,colors[i]);ctx.beginPath();ctx.moveTo(-17,0);ctx.lineTo(-31,-11);ctx.lineTo(-31,11);ctx.closePath();ctx.fillStyle=colors[i];ctx.fill();ellipse(12,-3,2,2,'#14271d');ctx.restore();
      const msg=player.message,node=labels[i];if(msg&&Date.now()-msg.time<12000){node.textContent=msg.text;node.hidden=false;node.style.left=(cx+x*s)+'px';node.style.top=(cy+(y-14)*s)+'px'}else node.hidden=true;
    }
    for(let i=0;i<18;i++){const x=Math.sin(i*4.3)*100,y=190-((t*28+i*27)%360);ctx.strokeStyle='#d2ffdf70';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,3+i%4,0,Math.PI*2);ctx.stroke()}
    ctx.restore();
    ctx.fillStyle=metal;ctx.beginPath();ctx.roundRect(-133,205,266,38,12);ctx.fill();ellipse(0,244,145,20,metal);ctx.beginPath();ctx.roundRect(-109,-232,218,36,10);ctx.fill();ellipse(0,-233,112,13,metal);ctx.beginPath();ctx.roundRect(-58,-257,116,25,8);ctx.fill();ellipse(0,-259,48,9,metal);
    ctx.strokeStyle='#e8ffdc77';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-120,-155);ctx.bezierCurveTo(-143,-72,-139,50,-116,135);ctx.stroke();ctx.restore();requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();

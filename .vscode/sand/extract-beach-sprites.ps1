Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;
public static class SpriteCutout {
public static void Save(Bitmap source, string output, int x, int y, int w, int h) {
  using (var crop = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
    using (var g = Graphics.FromImage(crop))
      g.DrawImage(source, new Rectangle(0, 0, w, h), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
    var seen = new bool[w*h]; var q = new Queue<int>();
    for (int px=0;px<w;px++) { Add(crop,seen,q,px,w); Add(crop,seen,q,(h-1)*w+px,w); }
    for (int py=0;py<h;py++) { Add(crop,seen,q,py*w,w); Add(crop,seen,q,py*w+w-1,w); }
    while(q.Count>0) {
      int i=q.Dequeue(), px=i%w, py=i/w;
      Visit(crop,seen,q,px-1,py,w,h); Visit(crop,seen,q,px+1,py,w,h);
      Visit(crop,seen,q,px,py-1,w,h); Visit(crop,seen,q,px,py+1,w,h);
    }
    int minX=w,minY=h,maxX=-1,maxY=-1;
    for(int py=0;py<h;py++) for(int px=0;px<w;px++) {
      if(seen[py*w+px]) { var c=crop.GetPixel(px,py); crop.SetPixel(px,py,Color.FromArgb(0,c.R,c.G,c.B)); }
      else { minX=Math.Min(minX,px); minY=Math.Min(minY,py); maxX=Math.Max(maxX,px); maxY=Math.Max(maxY,py); }
    }
    if(maxX<minX||maxY<minY) return;
    using(var cut=crop.Clone(new Rectangle(minX,minY,maxX-minX+1,maxY-minY+1),PixelFormat.Format32bppArgb))
      cut.Save(output,ImageFormat.Png);
  }
}
static void Add(Bitmap crop,bool[] seen,Queue<int> q,int i,int w) { if(!seen[i]&&IsBackground(crop.GetPixel(i%w,i/w))) { seen[i]=true; q.Enqueue(i); } }
static void Visit(Bitmap crop,bool[] seen,Queue<int> q,int x,int y,int w,int h) { if(x>=0&&x<w&&y>=0&&y<h) Add(crop,seen,q,y*w+x,w); }
static bool IsBackground(Color c) { return c.R>242&&c.G>242&&c.B>242&&Math.Max(c.R,Math.Max(c.G,c.B))-Math.Min(c.R,Math.Min(c.G,c.B))<18; }
}
"@ -ReferencedAssemblies System.Drawing.dll
$sourcePath='C:\Users\miche\AppData\Roaming\Code\agentSessionData\9b6f3df4-efe3-438e-8ebc-d1f17eb419c3\attachments\ae7b38ed-9d5b-439d-8b6f-f629446612f9\粘贴的图像.png'
$outPath='Homework_template\期中考试3\assets\washed-items'
New-Item -ItemType Directory -Force -Path $outPath | Out-Null
$source=[System.Drawing.Bitmap]::FromFile($sourcePath)
$specs=@(
@{name='oyster';x=8;y=24;w=296;h=244},
@{name='scallop';x=314;y=24;w=245;h=240},
@{name='crab';x=10;y=210;w=375;h=302},
@{name='starfish-pair';x=482;y=108;w=285;h=368},
@{name='coconut';x=388;y=358;w=210;h=190},
@{name='conch';x=22;y=504;w=268;h=290},
@{name='pineapple';x=287;y=586;w=200;h=202},
@{name='message-bottle';x=38;y=710;w=184;h=376},
@{name='bucket';x=24;y=1058;w=278;h=307},
@{name='surfboard';x=282;y=1084;w=225;h=280}
)
foreach($s in $specs) {
[SpriteCutout]::Save($source,(Join-Path $outPath ($s.name+'.png')),$s.x,$s.y,$s.w,$s.h)
}
$source.Dispose()
Get-ChildItem -LiteralPath $outPath | Select-Object Name,Length

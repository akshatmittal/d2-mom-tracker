// Search a cropped achievement panel at several scales, using luminance for
// identity and chroma for completion. Leave uncertain portraits unselected.
const w=16,h=9
function raster(image:ImageData){
const canvas=new OffscreenCanvas(image.width,image.height)
canvas.getContext('2d')!.putImageData(image,0,0)
return canvas
}
function resize(source:OffscreenCanvas,width:number,height:number){
const ctx=new OffscreenCanvas(width,height).getContext('2d')!
ctx.imageSmoothingQuality='high'
ctx.drawImage(source,0,0,width,height)
return ctx.getImageData(0,0,width,height).data
}
function read(data:Uint8ClampedArray,stride:number,x:number,y:number,out:Float32Array){
let sum=0,c=0,n=0
for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
const k=((y+j)*stride+x+i)*4,r=data[k],g=data[k+1],b=data[k+2]
c+=Math.max(r,g,b)-Math.min(r,g,b)
sum+=out[n++]=.299*r+.587*g+.114*b
}
let sq=0
for(let i=0;i<n;i++){out[i]-=sum/n;sq+=out[i]**2}
if(sq<n*64)return -1
const factor=1/Math.sqrt(sq)
for(let i=0;i<n;i++)out[i]*=factor
return c/n
}
self.onmessage=({data:{full,atlas,count}}:MessageEvent<{full:ImageData,atlas:ImageData,count:number}>)=>{
const refs=resize(raster(atlas),4*w,8*h),source=raster(full)
const sample=new Float32Array((w-2)*(h-2))
const templates=Array.from({length:count},(_,i)=>{
const v=sample.slice()
read(refs,4*w,i%4*w,Math.floor(i/4)*h,v)
return v
})
const candidates:{id:number,x:number,y:number,width:number,color:number,score:number}[]=[]
for(let size=Math.max(24,full.width/20);size<=Math.min(full.width*1.03,full.height*1.85);size*=1.085){
const scale=w/size,width=Math.round(full.width*scale),height=Math.round(full.height*scale)
const data=resize(source,width,height)
for(let y=0;y<=height-h;y++)for(let x=0;x<=width-w;x++){
const color=read(data,width,x,y,sample)
if(color<0)continue
let score=.78,id=-1
for(let i=0;i<count;i++){
const t=templates[i]
let s=0
for(let j=0;j<t.length;j++)s+=t[j]*sample[j]
if(s>score){id=i;score=s}
}
if(id>=0)candidates.push({id,x:(x+w/2)/scale,y:(y+h/2)/scale,width:size,color,score})
}
}
const hits:typeof candidates=[]
for(const c of candidates.sort((a,b)=>b.score-a.score)){
if(!hits.some(a=>a.id===c.id||(Math.abs(a.x-c.x)<c.width*.6&&Math.abs(a.y-c.y)<c.width*.35)))hits.push(c)
}
self.postMessage(hits)
}
export {}

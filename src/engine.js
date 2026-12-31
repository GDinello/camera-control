// The picture engine: camera frame in, slow glitchy picture out. Everything runs on the graphics card (WebGL2).
// Each frame: crop the camera, learn the empty scene, find who moves, remember the last seconds, then mix
// slow time, traces and colour, and last a guard that keeps the whole picture from flashing.
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
in vec2 uv; out vec4 o; const float PI=3.14159265;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 hsv(float h,float s,float v){return v*mix(vec3(1.),clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.),s);}
vec3 hue(vec3 c,float a){float s=sin(a),k=cos(a);vec3 w=vec3(.57735);return c*k+cross(w,c)*s+w*dot(w,c)*(1.-k);}
`;
// Looks up the picture of d seconds ago, softly between two remembered frames.
const GLSL_PAST = `
uniform sampler2DArray hist; uniform sampler2D cam,mask; uniform float head,layers,have,every,since;
vec4 at(vec2 p,float i){return texture(hist,vec3(p,mod(head-min(i,max(have-1.,0.))+layers*4.,layers)));}
vec4 past(vec2 p,float d){
  float q=(d-since)/every;
  if(q<=0.||have<1.){vec4 now=vec4(texture(cam,p).rgb,texture(mask,p).r);if(have<1.||d<=0.)return now;return mix(now,at(p,0.),clamp(d/max(since,1e-4),0.,1.));}
  float i=floor(q);return mix(at(p,i),at(p,i+1.),q-i);}
`;
const SHADERS = {
crop:`uniform sampler2D raw;uniform vec2 fit;uniform float mirror;
void main(){vec2 p=(uv-.5)*fit;if(mirror>.5)p.x=-p.x;o=vec4(texture(raw,p+.5).rgb,1.);}`,
// low light: what doesn't move is averaged with the pictures before (noise goes), what moves stays fresh but a little softer. a: how settled it is
calm:`uniform sampler2D cam,prev;uniform vec2 px;uniform float noise;
void main(){vec3 c=texture(cam,uv).rgb,s=vec3(0.),p=vec3(0.),n=vec3(0.);float w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=uv+vec2(x,y)*px*1.5;vec3 k=texture(cam,q).rgb;s+=k;p+=texture(prev,q).rgb;vec3 d=k-c;float g=exp(-dot(d,d)/(18.*noise*noise+1e-6));n+=k*g;w+=g;}
s/=25.;p/=25.;vec4 z=texture(prev,uv);vec3 d=abs(s-p);float go=smoothstep(noise*.35+.001,noise*.8+.003,max(d.r,max(d.g,d.b))),a=min(8.,z.a*(1.-go)+1.);
o=vec4(mix(z.rgb,mix(c,n/w,.85),1./a),a);}`,
night:`uniform sampler2D pic;uniform float gain;void main(){vec3 c=texture(pic,uv).rgb;float l=lum(c),k=gain/(1.+l*(gain-1.));c*=k;float m=lum(c);c=mix(vec3(m),c,1.-.25*smoothstep(3.,8.,k));o=vec4(min(c,1.),1.);}`,
// small, soft brightness of now (r) and of the camera frame before (g)
small:`uniform sampler2D cam,prev;uniform vec2 px;
void main(){float s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)s+=lum(texture(cam,uv+vec2(x,y)*px*1.2).rgb);o=vec4(s/25.,texture(prev,uv).r,0.,1.);}`,
// the empty scene: creeps towards the camera in tiny steps, so passers-by leave no mark in it
// where people are recognized, and well around them, nothing is learnt. Elsewhere the camera is right: what is new is learnt within a second,
// and what looks quite different (somebody the recognition missed?) after three, so nobody stays printed
// its fourth number says how sure it is that nobody stands in it: 1 sure, .5 learnt before the recognition was ready, 0 a person has always been in front of it
// warp: how a camera in the hand moved (steady.js); the remembered room moves along
scene:`uniform sampler2D cam,prev,still,clear;uniform float soft,stepsize,known,first,wait,sure,lost,hand,mirror;uniform vec2 span;uniform vec4 warp;
void main(){vec2 q=(uv-.5)*span*vec2(mirror>.5?-1.:1.,-1.);q+=warp.xy+vec2(warp.z*q.x-warp.w*q.y,warp.w*q.x+warp.z*q.y);vec2 at=q/(span*vec2(mirror>.5?-1.:1.,-1.))+.5;if(warp==vec4(0.))at=uv;bool in_=all(greaterThanEqual(at,vec2(0.)))&&all(lessThanEqual(at,vec2(1.)));
vec4 z=texture(prev,at);if(known>.5&&(!in_||lost>.5))z.a=0.;vec3 b=z.rgb,d=texture(cam,uv).rgb-b;if(first>.5){o=vec4(b+d,sure);return;}
if(known<.5){o=vec4(b+(soft>0.?d*soft:clamp(d*.5,-stepsize,stepsize)),max(z.a,sure));return;}
float free=texture(clear,uv).r,rest=texture(still,uv).a;
if(z.a<.9){if(free<.4)o=vec4(b,0.);else{float a=z.a+wait*2.;o=vec4(b+d*(z.a<.05?1.:1.-exp(-wait/.2)),a>.9?1.:a);}return;}
float far=smoothstep(.06,.14,max(abs(d.r),max(abs(d.g),abs(d.b)))),go=far<.5?step(.6,free):step(3.,free)*step(1.5,rest+hand*9.);
o=vec4(b+d*go*(1.-exp(-wait/.4)),1.);}`,
// for how many seconds nobody has been recognized here or close by. box: people whom only the squares see, not the silhouettes
clear:`uniform sampler2D mask,prev;uniform float aspect,dt,n;uniform vec4 a[6];
void main(){float m=texture(mask,uv).b;for(int i=0;i<16;i++){float g=float(i)*.3927;vec2 q=vec2(cos(g)/aspect,sin(g));m=max(m,max(texture(mask,uv+q*.022).b,max(texture(mask,uv+q*.05).b,texture(mask,uv+q*.085).b)));}
for(int i=0;i<6;i++){if(float(i)>=n)break;vec2 e=abs(uv-a[i].xy-a[i].zw*.5)-a[i].zw*.5;if(max(e.x,e.y)<.03)m=1.;}
o=vec4(m>.12?0.:min(60.,texture(prev,uv).r+dt),0.,0.,1.);}`,
// for how many seconds nothing has moved here (a); rgb = a short average to compare with
still:`uniform sampler2D cam,prev;uniform vec2 px;uniform float dt;
void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(cam,uv+vec2(x,y)*px*.7).rgb;c/=9.;vec4 p=texture(prev,uv);vec3 d=abs(c-p.rgb);float m=max(d.r,max(d.g,d.b));
o=vec4(mix(p.rgb,c,1.-exp(-dt/.4)),m>.045?0.:min(20.,p.a+dt));}`,
// what is behind people. The camera of this very moment is shown right up to them; behind them comes the remembered room, its colours bent so that
// they meet the picture around (gap); and where nobody has seen the room yet, the colours around flow softly into the hole
open:`uniform sampler2D cam,mask,scene,clear;uniform float aspect,known;void main(){float m=texture(mask,uv).r;for(int i=0;i<16;i++){float g=float(i)*.3927;vec2 q=vec2(cos(g)/aspect,sin(g));m=max(m,max(texture(mask,uv+q*.018).r,max(texture(mask,uv+q*.036).r,texture(mask,uv+q*.052).r)));}
if(m<.14){float near=0.;for(int i=0;i<8;i++){float g=float(i)*.7854;vec2 q=vec2(cos(g)/aspect,sin(g));near=max(near,max(texture(mask,uv+q*.09).r,texture(mask,uv+q*.15).r));}
if(near>.3){float d=0.;for(int i=0;i<9;i++){vec2 q=vec2(float(i%3-1)/aspect,float(i/3-1))*.008;vec4 z=texture(scene,uv+q);d+=smoothstep(.12,.25,length(texture(cam,uv+q).rgb-z.rgb))*smoothstep(.6,.9,z.a);}m=max(m,smoothstep(3.,6.,d)*.2);}}
if(known>.5)m*=exp(-3.*texture(clear,uv).r);float v=1.-smoothstep(.04,.14,m);o=vec4(texture(cam,uv).rgb*v,v);}`,
gap:`uniform sampler2D open,scene;void main(){vec4 a=texture(open,uv),b=texture(scene,uv);float v=a.a*smoothstep(.2,.45,b.a);o=vec4(a.a>.01?clamp(a.rgb/a.a-b.rgb,-.5,.5)*v:vec3(0.),v);}`,
fill:`uniform sampler2D open;uniform float aspect;void main(){vec4 a=texture(open,uv);if(a.a>.97){o=vec4(a.rgb/a.a,1.);return;}vec4 z=vec4(0.);
for(int i=0;i<20;i++){float g=(float(i)+.5)*.314159;vec2 d=vec2(cos(g)/aspect,sin(g));float t=.004,was=0.;for(int k=0;k<26;k++){vec2 q=uv+d*t;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)break;vec4 b=texture(open,q);if(b.a>.9){for(int j=0;j<4;j++){float h=(was+t)*.5;if(texture(open,uv+d*h).a>.9)t=h;else was=h;}q=uv+d*t;vec4 e=textureLod(open,q+d*.006,clamp(log2(t*60.),0.,4.));float w=(1.+7.*pow(abs(cos(g)),6.))/(t*t);z+=vec4(e.rgb/max(e.a,.05),1.)*w;break;}was=t;t=t*1.13+.006;}}
if(z.a<=0.){for(int i=3;i<9;i++){z=textureLod(open,uv,float(i));if(z.a>.02)break;}if(z.a<=0.)z=vec4(.35,.33,.32,1.);}o=vec4(z.rgb/z.a,1.);}`,
empty:`uniform sampler2D cam,scene,open,gap,fill;uniform float tick;
vec4 pull(sampler2D z,vec2 p,float from){vec4 s=from>0.?vec4(0.):texture(z,p);for(int i=1;i<9;i++){float l=float(i);if(l<from)continue;vec2 r=vec2(.35)*exp2(l)/vec2(textureSize(z,0));vec4 k=(textureLod(z,p+r,l)+textureLod(z,p-r,l)+textureLod(z,p+vec2(r.x,-r.y),l)+textureLod(z,p+vec2(-r.x,r.y),l))*.25;s+=(1.-s.a)*k;if(s.a>.995)break;}return vec4(s.rgb/max(s.a,.001),s.a);}
void main(){vec4 v=texture(open,uv);if(v.a>.995){o=vec4(texture(cam,uv).rgb,1.);return;}vec4 z=texture(scene,uv);float s=smoothstep(.2,.45,z.a);vec3 room=z.rgb,made=room;if(s>0.)room=clamp(z.rgb+pull(gap,uv,0.).rgb,0.,1.);
if(s<1.){vec2 e=1./vec2(textureSize(fill,0));made=vec3(0.);float n=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=exp(-.6*float(x*x+y*y));made+=texture(fill,uv+vec2(x,y)*1.5*e*mix(1.,.3,smoothstep(0.,.3,v.a))).rgb*w;n+=w;}made/=n;vec3 p=fract(vec3(gl_FragCoord.xy*.1031,tick*.0973));p+=dot(p,p.yzx+33.33);made+=(fract((p.x+p.y)*p.z)-.5)*.02;}
o=vec4(clamp(mix(mix(made,room,s),texture(cam,uv).rgb,smoothstep(.8,1.,v.a)),0.,1.),1.);}`,
// who is different from the empty scene
// r = people, g = found by movement, b = found by recognition. how: 0 movement, 1 recognition, 2 both
mask:`uniform sampler2D cam,scene,prev,shapes;uniform vec2 px,fit;uniform float limit,blend,ready,mirror,how;
void main(){vec3 d=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=uv+vec2(x,y)*px;d+=texture(cam,q).rgb-texture(scene,q).rgb;}
d=abs(d)/9.;float m=smoothstep(limit,limit*1.7+.02,max(d.r,max(d.g,d.b)))*smoothstep(.2,.45,texture(scene,uv).a);vec3 n=vec3(0.);vec2 p=(uv-.5)*fit;if(mirror>.5)p.x=-p.x;p+=.5;float k=how>.5?smoothstep(.25,.7,texture(shapes,vec2(p.x,1.-p.y)).r):0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)n+=texture(prev,uv+vec2(x,y)*px).rgb;n/=9.;
float g=mix(n.g,m,blend)*ready,b=mix(n.b,k,blend);o=vec4(how<.5?g:how<1.5?b:max(g,b),g,b,1.);}`,
// which way things move, in picture widths a second
flow:`uniform sampler2D small,prev;uniform vec2 px;uniform float dt,fresh;
void main(){vec2 f=vec2(0.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)f+=texture(prev,uv+vec2(x,y)*px*1.5).rg;f/=25.;
vec2 v=vec2(0.);if(fresh>.5){float a=0.,b=0.,c=0.,d=0.,e=0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=uv+vec2(x,y)*px*2.;
float gx=(texture(small,q+vec2(px.x,0.)).r-texture(small,q-vec2(px.x,0.)).r)*.5,gy=(texture(small,q+vec2(0.,px.y)).r-texture(small,q-vec2(0.,px.y)).r)*.5;vec2 s=texture(small,q).rg;float t=s.r-s.g;
a+=gx*gx;b+=gx*gy;c+=gy*gy;d+=gx*t;e+=gy*t;}
a+=.0004;c+=.0004;float det=a*c-b*b;v=-vec2(c*d-b*e,a*e-b*d)/det;v=clamp(v,-6.,6.)*px/dt;f=mix(f,v,.35);}
o=vec4(clamp(f,-3.,3.),0.,1.);}`,
keep:`uniform sampler2D cam,mask;void main(){o=vec4(texture(cam,uv).rgb,texture(mask,uv).r);}`,
// people stamped into the picture where they were
stay:`uniform sampler2D cam,mask,prev;uniform float press,fade;
void main(){vec4 s=texture(prev,uv);s.a=max(0.,s.a-fade);if(press>.5)s=mix(s,vec4(texture(cam,uv).rgb,1.),smoothstep(.3,.7,texture(mask,uv).r));o=s;}`,
now:GLSL_PAST+`uniform sampler2D small;uniform float d1,d2,w,slices,shape,bands,flip,split,aspect;
vec4 both(float d){vec4 c=past(uv,d+d1);if(w<.999)c=mix(past(uv,d+d2),c,w);return c;}
void main(){float f=0.;
if(slices>0.){vec2 c=(uv-.5)*vec2(aspect,1.);
if(shape<.5)f=uv.x;else if(shape<1.5)f=1.-uv.y;else if(shape<2.5)f=length(c)/length(vec2(aspect,1.)*.5);else if(shape<3.5)f=texture(small,uv).r;else f=abs(atan(c.x,c.y))/PI;
if(bands>.5)f=floor(clamp(f,0.,.999)*(bands+1.))/bands;if(flip>.5)f=1.-f;f=clamp(f,0.,1.)*slices;}
if(split<=0.)o=both(f);else{vec4 a=both(f),b=both(f+split),c=both(f+split*2.);o=vec4(a.r,b.g,c.b,max(a.a,max(b.a,c.a)));}}`,
melt:`uniform sampler2D now,flow,prev;uniform float dt,pull,heal;
void main(){vec2 v=texture(flow,uv).rg;o=mix(texture(prev,clamp(uv-v*dt*pull,0.,1.)),texture(now,uv),heal);}`,
// datamosh: the last picture stays and only the movement goes on, block by block, as when a film has lost its whole pictures.
// Steps of whole pixels, rounded by chance, so that it stays sharp however long it goes on. from..to: which blocks get the clean picture now
mosh:`uniform sampler2D now,flow,prev;uniform float dt,pull,leak,size,from,to,tick,heal;
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){ivec2 at=ivec2(gl_FragCoord.xy),most=textureSize(prev,0);vec2 res=vec2(most),b=floor(gl_FragCoord.xy/size);vec4 n=texelFetch(now,at,0);
float turn=dice(b+7.);if(turn>=from&&turn<to){o=n;return;}
vec2 v=texture(flow,(b+.5)*size/res).rg;float fast=length(v*vec2(res.x/res.y,1.));if(fast<.025){o=dice(b*2.3+tick*1.3)<heal*dt?n:texelFetch(prev,at,0);return;}
vec2 d=v*dt*pull*res;ivec2 s=ivec2(floor(d+vec2(dice(b+tick*1.7),dice(b*1.3+tick*2.3+9.))));vec4 p=texelFetch(prev,clamp(at-s,ivec2(0),most-1),0);
float go=smoothstep(.025,.2,fast);if(dice(b*1.9+tick*3.1)<leak*leak*3.*dt*go)p=n;o=mix(p,n,leak*go*min(1.,dt*1.2));}`,
trails:`uniform sampler2D now,prev;uniform float decay,look,t,dt;uniform vec2 wind;
void main(){vec4 p=wind==vec2(0.)?texture(prev,uv):texture(prev,uv-wind*dt);p.a*=decay;vec4 n=texture(now,uv);float m=smoothstep(.25,.75,n.a);
vec3 c=n.rgb;if(look>.5&&look<1.5)c=hsv(t/8.,.85,.35+.9*lum(n.rgb));o=mix(p,vec4(c,1.),m);}`,
// lays people, copies, stamps and trails over the scene
mix:GLSL_PAST+`uniform sampler2D now,melt,mosh,trails,stay,scene,clear;uniform float only,d1,d2,w,amelt,amosh,avanish,edge,atrails,tlook,astay,aecho,copies,apart,elook,cut,behind,fill,t;uniform vec2 px;
vec3 fire(float a){return clamp(vec3(a*2.4,a*a*1.7,pow(a,5.)*1.1),0.,1.);}
void main(){vec4 s=texture(now,uv);if(amelt>0.)s=mix(s,texture(melt,uv),amelt*(1.-.6*smoothstep(.2,.7,s.a)));if(amosh>0.)s.rgb=mix(s.rgb,texture(mosh,uv).rgb,amosh);
float who=s.a;if(only>.5&&avanish>0.)who*=exp(-3.*texture(clear,uv).r);float seen=who*(1.-avanish);vec3 c=s.rgb;if(only>.5&&avanish>0.)c=mix(c,texture(scene,uv).rgb,avanish);else if(avanish>0.){float g=who;for(int i=0;i<8;i++){float r=float(i)*.7854;vec2 q=vec2(cos(r),sin(r))*px;g=max(g,max(texture(now,uv+q*2.5).a,max(texture(now,uv+q*5.).a*.95,texture(now,uv+q*8.).a*.8)));}c=mix(c,texture(scene,uv).rgb,avanish*smoothstep(.04,.26,g));}float a=seen;
if(cut>0.){vec3 z=behind<.5?vec3(.03,.02,.03):behind<1.5?vec3(.95,.93,.9):behind<2.5?hsv(t/60.+uv.y*.22+uv.x*.1,.75,.62):past(uv,min(6.,have*every*.8)).rgb*vec3(.55,.6,.9);float in_=smoothstep(.3,.62,who);c=mix(c,z,cut*(1.-in_));if(fill>.5)c=mix(c,fill<1.5?vec3(.97,.95,.92):fill<2.5?hsv(uv.x*.8+t/40.,.8,.4+.8*lum(s.rgb)):vec3(.03,.02,.03),cut*in_*(1.-avanish));}float front=1.-smoothstep(.2,.7,who)*(1.-avanish);
if(astay>0.){vec4 q=texture(stay,uv);float k=q.a*astay*front;c=mix(c,q.rgb,k);a=max(a,k);}
if(atrails>0.){vec4 q=texture(trails,uv);float k=q.a*atrails*front;
if(tlook>1.5&&tlook<2.5)c=mix(c,1.-(1.-c)*(1.-fire(q.a)),atrails*front);else if(tlook>2.5)c*=1.-k*.93;else c=mix(c,q.rgb,k);a=max(a,k);}
if(aecho>0.)for(int i=8;i>=1;i--){float n=float(i);if(n>copies+.5)continue;float d=n*apart;vec4 q=past(uv,d+d1);if(w<.999)q=mix(past(uv,d+d2),q,w);
float k=smoothstep(.2,.65,q.a)*aecho*(1.-.75*(n-1.)/max(copies,1.))*front;
if(elook<.5)c=mix(c,q.rgb,k);else if(elook<1.5)c=1.-(1.-c)*(1.-q.rgb*k*.8);else if(elook<2.5)c*=1.-k*.8;else c=mix(c,hsv(n*.13+.02,.85,.25+lum(q.rgb)*1.1),k);a=max(a,k);}
if(edge>0.&&avanish>0.){float gx=texture(now,uv+vec2(px.x,0.)).a-texture(now,uv-vec2(px.x,0.)).a,gy=texture(now,uv+vec2(0.,px.y)).a-texture(now,uv-vec2(0.,px.y)).a;float k=smoothstep(.12,.5,length(vec2(gx,gy)))*edge*avanish;c=mix(c,vec3(1.,.93,.84),k);a=max(a,k);}
o=vec4(c,a);}`,
// the music plays the people: they double, are dragged, grow and send out waves. Only people move, so the picture as a whole stays calm
dance:`uniform sampler2D pic,now;uniform float tint,two,drag,grow,wave,run,side,lift,tone,punch,aspect,n;uniform vec4 a[6];
float who(vec2 p){return p.x<0.||p.y<0.||p.x>1.||p.y>1.?0.:smoothstep(.3,.65,texture(now,p).a);}
void main(){vec2 p=(uv-.5)*(1.-punch)+.5;vec4 s=texture(pic,p);vec3 c=s.rgb;float me=who(p),al=s.a;
if(wave>0.)for(int r=0;r<3;r++){float R=run*.34-float(r)*.055;if(R<=.004)continue;float far=0.,near=0.;for(int i=0;i<14;i++){float g=float(i)*.4488+float(r)*.15;vec2 e=vec2(cos(g)/aspect,sin(g));far=max(far,who(p+e*R));near=max(near,who(p+e*max(0.,R-.028)));}
float k=far*(1.-near)*(1.-me)*wave*(1.-.25*float(r));c=mix(c,mix(vec3(1.,.96,.9),hsv(tone+float(r)*.12,.75,1.),tint),k*.85);al=max(al,k);}
if(drag>0.){vec2 d=vec2(side/aspect,lift)*drag;for(int i=22;i>=1;i--){float f=float(i)/22.;vec2 q=p-d*f;float k=who(q)*(1.-.7*f)*(1.-me)*min(1.,drag*8.);c=mix(c,mix(texture(pic,q).rgb,hue(texture(pic,q).rgb,f*2.2*side),.55*tint),k*.6);al=max(al,k);}}
if(two>0.)for(int i=3;i>=1;i--){float f=float(i);for(int j=0;j<2;j++){float z=j==0?1.:-1.;vec2 q=p-vec2(z*f*two/aspect,-abs(side)*f*two*.06);float k=who(q)*(1.-me)*(1.05-.27*f)*min(1.,two*14.);vec3 g=texture(pic,q).rgb;c=mix(c,mix(g,hsv(tone+f*.11*z,.7,.25+lum(g)*1.1),(.3+.15*f)*tint),k);al=max(al,k);}}
if(grow>0.)for(int r=1;r>=0;r--)for(int i=0;i<6;i++){if(float(i)>=n)break;vec2 m=a[i].xy+a[i].zw*vec2(.5,.42);float g=1.+grow*(r==1?1.9:1.);vec2 q=m+(p-m)/g,e=abs(q-a[i].xy-a[i].zw*.5)/a[i].zw;float bx=1.-smoothstep(.5,.62,max(e.x,e.y));if(bx<=0.)continue;float k=bx*who(q)*(r==1?.42*(1.-me):1.)*min(1.,grow*14.);vec3 g3=texture(pic,q).rgb;c=mix(c,r==1?mix(g3,hsv(tone,.6,.3+lum(g3)),.5*tint):g3,k);al=max(al,k);}
o=vec4(c,al);}`,
// more moves for the music. Here people are taken out of the picture (the empty room is behind them) and put back in another way.
// kind: 0 slices 1 pieces 2 statues 3 rewind 4 jelly 5 jump 6 little army 7 big pixels 8 flower 9 the room bends 10 swap sides 11 stage light
// k: the push of the hit, 0..1. much: how wild. show: fades a move in and out. ago: seconds since the last beats
drop:`uniform sampler2D pic,now;uniform float calm,boom,run,cut,seed,aspect,n;uniform vec4 hub,a[6];
// the song as a whole. calm: a break, the picture gets quiet. boom, run: the drop, everybody bursts out of themselves. cut: the snare slices the picture
float rnd(float x){return fract(sin(x*91.7+seed*13.1)*4375.85);}
float who(vec2 p){return p.x<0.||p.y<0.||p.x>1.||p.y>1.?0.:smoothstep(.3,.65,texture(now,p).a);}
void main(){vec2 p=uv,m=hub.xy+hub.zw*vec2(.5,.5);if(cut>0.){float b=floor(p.y*7.+rnd(1.)*.9),r=rnd(b+2.);if(r>.45)p.x=clamp(p.x+(r>.72?1.:-1.)*cut*(.05+.09*rnd(b+20.)),0.,1.);}
vec2 e=(p-m)*vec2(aspect,1.);float d=length(e),w=0.;vec2 q=p;if(boom>0.){w=exp(-pow((d-run*.9)/.11,2.))*boom;q=clamp(p-e/max(d,.001)/vec2(aspect,1.)*w*.09,0.,1.);}
vec4 s=texture(pic,q);vec3 c=s.rgb;float al=s.a;
if(boom>0.){float me=who(p);c.r=mix(c.r,texture(pic,clamp(q+vec2(w*.012,0.),0.,1.)).r,step(.001,w));c.b=mix(c.b,texture(pic,clamp(q-vec2(w*.012,0.),0.,1.)).b,step(.001,w));
for(int r=3;r>=1;r--)for(int i=0;i<6;i++){if(float(i)>=n)break;vec2 h=a[i].xy+a[i].zw*vec2(.5,.45);float g=1.+run*float(r)*1.1;vec2 z=h+(p-h)/g,b=abs(z-a[i].xy-a[i].zw*.5)/a[i].zw;float bx=1.-smoothstep(.5,.62,max(b.x,b.y));if(bx<=0.)continue;float k=bx*who(z)*(1.-me)*min(1.,boom*1.5)*(.8-.15*float(r));vec3 t=texture(pic,z).rgb;c=mix(c,mix(t,hsv(float(r)*.17+float(i)*.13-.1,.8,.35+.9*lum(t)),.6),k);al=max(al,k);}
float ray=0.;for(int i=1;i<=14;i++)ray+=who(m+(p-m)*(1.-float(i)/15.*.8));c+=mix(vec3(1.,.55,.2),vec3(1.,.3,.55),.5+.5*sin(atan(e.y,e.x)*9.))*ray/14.*boom*.4*(1.-me)*smoothstep(1.1,.1,d);}
if(calm>0.){float far=smoothstep(.15,1.,length((p-m)*vec2(aspect,1.)));c=mix(c,vec3(lum(c))*vec3(.86,.93,1.08),calm*.78);c*=1.-calm*(.12+.5*far);}
o=vec4(c,al);}`,
moves:GLSL_PAST+`uniform sampler2D pic,now,scene;uniform float kind,k,much,show,side,seed,run,flip,aspect,n;uniform vec4 a[6],ago,hub;uniform vec2 px;
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float who(vec2 p){return p.x<0.||p.y<0.||p.x>1.||p.y>1.?0.:smoothstep(.3,.65,texture(now,p).a);}
vec3 person(vec2 p,vec3 c){float w=who(p);return w>0.?mix(c,texture(pic,p).rgb,w):c;}
vec3 room(vec2 p){float g=texture(now,p).a;for(int i=0;i<8;i++){float r=float(i)*.7854;vec2 q=vec2(cos(r),sin(r))*px;g=max(g,max(texture(now,p+q*2.).a,texture(now,p+q*5.).a*.9));}return mix(texture(pic,p).rgb,texture(scene,p).rgb,smoothstep(.04,.3,g));}
void main(){vec2 p=uv,e=vec2(aspect,1.);vec4 s=texture(pic,uv);vec3 c;float me=who(uv),K=k*much;vec4 b=hub;vec2 m=b.xy+b.zw*vec2(.5,.5);
if(kind<.5){float N=15.,i=floor(uv.y*N),d=(dice(vec2(i,seed))-.5)*2.;c=person(uv-vec2(d*K*.42/aspect,0.),room(uv));}
else if(kind<1.5){c=room(uv);vec2 g=vec2(11.*aspect,11.),id=floor(uv*g);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 j=id+vec2(x,y);float h=dice(j+seed),z=(dice(j*1.7+seed)-.5)*5.*K;vec2 fly=vec2(cos(h*6.283),sin(h*6.283)+.35)*K*1.9*(.4+.6*dice(j+3.)),q=uv*g-j-.5-fly;q=mat2(cos(z),sin(z),-sin(z),cos(z))*q;if(max(abs(q.x),abs(q.y))<.5)c=person((j+.5+q)/g,c);}}
else if(kind<2.5){c=s.rgb;for(int i=3;i>=0;i--){float d=i==0?ago.x:i==1?ago.y:i==2?ago.z:ago.w;if(d<.12||d>have*every*.95)continue;vec4 q=past(uv,d);c=mix(c,q.rgb,smoothstep(.3,.65,q.a)*(1.-me)*(1.-.17*float(i))*smoothstep(.12,.3,d));}}
else if(kind<3.5){float d=max(0.,1.25*much-run*2.1);vec4 q=past(uv,d);c=mix(room(uv),q.rgb,smoothstep(.3,.65,q.a));if(d<=0.)c=s.rgb;}
else if(kind<4.5){float z=K*.085;c=person(uv+vec2(sin(uv.y*19.-run*13.+seed)*z/aspect*side,cos(uv.x*aspect*13.+run*11.)*z*.7),room(uv));}
else if(kind<5.5){c=room(uv);float up=K*.34;for(int i=0;i<6;i++){if(float(i)>=n)break;vec2 f=(uv-a[i].xy-vec2(a[i].z*.5,.01))*e/vec2(a[i].z*aspect*(.55-.25*k),.022);c*=1.-.5*k*(1.-smoothstep(.5,1.,length(f)));}float cut=1.-smoothstep(.01,.06,b.y),t=1.+.16*k;vec2 q=uv-vec2(0.,up);q.y=mix((q.y-b.y)/t+b.y,uv.y/(1.+up*1.5),cut);c=person(q,c);}
else if(kind<6.5){c=s.rgb;if(n>0.)for(int r=1;r>=0;r--){float h=r==1?.2:.27,w=max(.05,h*b.z*aspect/b.w)/aspect*1.02,x=uv.x/w+float(r)*.5+run*.0,i=floor(x),hop=mod(i+seed,2.)<.5?k:max(0.,.75-k)*.5;vec2 l=vec2(fract(x),(uv.y-(r==1?.12:-.02)-hop*.07*much)/h);if(mod(i,2.)>.5)l.x=1.-l.x;if(l.y<0.||l.y>1.)continue;c=person(b.xy+vec2(-.04,0.)*b.zw+l*b.zw*vec2(1.08,1.03),c);}}
else if(kind<7.5){float N=mix(120.,13.,sqrt(K));vec2 g=vec2(N*aspect,N),q=(floor(uv*g)+.5)/g;float w=who(q);vec2 j=.25/g;vec3 z=(texture(pic,q+j).rgb+texture(pic,q-j).rgb+texture(pic,q+vec2(j.x,-j.y)).rgb+texture(pic,q+vec2(-j.x,j.y)).rgb)*.25;c=mix(room(uv),z,step(.4,w));}
else if(kind<8.5){c=s.rgb;float R=.1+.34*K;for(int i=0;i<7;i++){float g=float(i)*.8976+seed*.4+side*k*.7;vec2 at=vec2(cos(g),sin(g))*R,q=(uv-m)*e-at;q=mat2(sin(g),-cos(g),cos(g),sin(g))*q/.52;vec2 l=m+q/e;vec2 o=abs(l-m)/b.zw;if(max(o.x,o.y)<.56)c=mix(c,texture(pic,l).rgb,who(l)*smoothstep(.02,.2,K)*(1.-me));}}
else if(kind<9.5){vec2 q=(uv-m)*e;float d=length(q),z=exp(-d*2.2),g=z*K*1.5*side;q=mat2(cos(g),sin(g),-sin(g),cos(g))*q*(1.-.45*K*exp(-d*d*5.));q=m+q/e;q=1.-abs(1.-mod(q,2.));c=mix(room(q),s.rgb,me);}
else if(kind<10.5){vec2 o=vec2(1.-uv.x,uv.y);c=mix(room(uv),mix(s.rgb,room(uv),flip),1.-flip);c=mix(c,texture(pic,o).rgb,who(o)*flip);}
else{vec2 q=(uv-vec2(m.x,1.12))*e;float w=.05+.34*(1.12-uv.y),beam=1.-smoothstep(w*.75,w*1.1,abs(q.x));vec3 z=s.rgb;float l=lum(z);c=mix(vec3(l*.16)*vec3(.7,.75,1.),z*1.05+.05*beam*(.5+.5*k),max(me,beam*.75));}
o=vec4(mix(s.rgb,c,show),s.a);}`,
feedback:`uniform sampler2D pic,prev;uniform float k,look,zoom,turn,drift,aspect;uniform vec2 slide;
void main(){vec4 x=texture(pic,uv);if(k<=0.){o=x;return;}
vec2 p=(uv-.5)*vec2(aspect,1.);float s=sin(turn),c=cos(turn);p=mat2(c,s,-s,c)*p/zoom;p=p/vec2(aspect,1.)+.5-slide;
vec4 f=texture(prev,p);if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)f=look<1.5||look>2.5?vec4(0.):vec4(1.,1.,1.,0.);
if(drift>0.)f.rgb=clamp(hue(f.rgb,drift),0.,1.);
if(look<.5)o=mix(x,f,k);else if(look<1.5)o=max(x,f*k);else if(look<2.5)o=vec4(min(x.rgb,1.-(1.-f.rgb)*k),max(x.a,f.a*k));
else{float m=smoothstep(.02,.4,f.a)*k*(1.-smoothstep(.2,.7,x.a));o=vec4(mix(x.rgb,f.rgb,m),max(x.a,f.a*k));}}`,
// rings on water: r = height, g = height before. Whoever moves pushes it.
water:`uniform sampler2D prev,mask,maskold;uniform vec2 px;uniform float calm,kick;
void main(){vec2 s=texture(prev,uv).rg;float n=texture(prev,uv+vec2(px.x,0.)).r+texture(prev,uv-vec2(px.x,0.)).r+texture(prev,uv+vec2(0.,px.y)).r+texture(prev,uv-vec2(0.,px.y)).r;
float v=(s.r-s.g)*.985+(n-4.*s.r)*.2,h=mix(s.r,n*.25,.06)*calm+v*calm;float d=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=uv+vec2(x,y)*px*2.5;d+=texture(mask,q).r-texture(maskold,q).r;}h+=d*.0034;if(kick>0.)h-=smoothstep(.3,.8,texture(mask,uv).r)*kick*.35;o=vec4(clamp(h,-2.,2.),s.r,0.,1.);}`,
shape:`uniform sampler2D pic,water;uniform float aripple,shine,akal,kind,pieces,turn,near,adrawn,ink,thick,don,adots,size,print,oon,aspect;uniform vec2 px,wpx;
float ok(float on,float a){return on<.5?1.:on<1.5?smoothstep(.08,.45,a):1.-smoothstep(.08,.45,a);}
float l(vec2 p){return lum(texture(pic,p).rgb);}
void main(){vec2 p=uv;
if(akal>0.){vec2 q=(p-.5)*vec2(aspect,1.);vec2 k;
vec2 mid=vec2(.5);if(kind<.5){float a=atan(q.y,q.x)+turn,s=6.2831853/pieces;a=abs(mod(a,s)-s*.5)-s*.25;k=vec2(sin(a),cos(a))*length(q);mid=vec2(.5,.13);}
else if(kind<1.5)k=vec2(-abs(q.x),q.y);else{vec2 g=abs(mod(q*pieces*.5+.5,2.)-1.);k=(g-.5)*vec2(aspect,1.);}
k=k/near/vec2(aspect,1.)+mid;k=1.-abs(1.-mod(k,2.));p=mix(p,k,akal);}
float gl=0.;if(aripple>0.){vec2 g=vec2(texture(water,p+vec2(wpx.x,0.)).r-texture(water,p-vec2(wpx.x,0.)).r,texture(water,p+vec2(0.,wpx.y)).r-texture(water,p-vec2(0.,wpx.y)).r);g=clamp(g,-.5,.5);p-=g*.22*aripple;gl=clamp(dot(g,vec2(.7,.7)),-.5,.5)*shine*aripple*1.4;}
p=clamp(p,0.,1.);vec4 c=texture(pic,p);c.rgb=clamp(c.rgb+gl,0.,1.);
if(adots>0.){float n=mix(130.,26.,size);vec2 q=(p-.5)*vec2(aspect,1.);mat2 r=mat2(.8,.6,-.6,.8);vec2 g=r*q*n,id=floor(g)+.5,f=g-id;vec2 at=(id*r)/n/vec2(aspect,1.)+.5;vec4 d=textureLod(pic,clamp(at,0.,1.),0.);float v=lum(d.rgb),e=n*px.y*1.2;vec3 z;
if(print<1.5){float rad=sqrt(clamp(1.-v,0.,1.))*.72,m=1.-smoothstep(rad-e,rad+e,length(f));z=mix(vec3(.96,.92,.84),print<.5?vec3(.08,.06,.07):d.rgb*d.rgb*.9,m);}
else{float rad=sqrt(v)*.52,m=1.-smoothstep(rad-e-.12,rad+e,length(f));z=vec3(.03,.02,.03)+d.rgb*1.35*m;}
c.rgb=mix(c.rgb,clamp(z,0.,1.),adots*ok(oon,d.a));}
if(adrawn>0.){vec2 e=px*thick;float a=l(p-e),b=l(p+vec2(0.,-e.y)),d=l(p+vec2(e.x,-e.y)),f=l(p+vec2(-e.x,0.)),g=l(p+vec2(e.x,0.)),h=l(p+vec2(-e.x,e.y)),i=l(p+vec2(0.,e.y)),j=l(p+e);
vec2 s=vec2(d+2.*g+j-a-2.*f-h,h+2.*i+j-a-2.*b-d);float m=smoothstep(.1,.55,length(s));vec3 z;
if(ink<.5)z=mix(vec3(.96,.92,.84)*mix(1.,.82+.18*smoothstep(.12,.45,l(p)),.9),vec3(.1,.07,.09),m);else if(ink<1.5)z=hsv(atan(s.y,s.x)/6.2831853+.05,.8,1.)*m*1.2+c.rgb*.07;else z=mix(vec3(.05,.1,.2),vec3(.93,.95,1.),m*.92);
c.rgb=mix(c.rgb,clamp(z,0.,1.),adrawn*ok(don,c.a));}
o=c;}`,
// a small picture for the ghosts: colours, and who is a person as transparency; upside down, because it is read back
peek:`uniform sampler2D cam,mask;void main(){vec2 p=vec2(uv.x,1.-uv.y);o=vec4(texture(cam,p).rgb,smoothstep(.3,.7,texture(mask,p).r));}`,
// people wear each other. a = where somebody is, b = whom they wear (x, y, width, height), k = how far into it
swap:`uniform sampler2D cam,mask,scene,film;uniform float kind,head,n,t,much,aspect,filmfit;uniform vec4 a[12],b[12];uniform float k[12],what[12];
// what: 0 a person wears a person, 1 a person wears a thing, 2 a person alone wears themselves upside down, 3 a thing wears a person
vec4 worn(vec2 p,vec2 mid){for(int i=0;i<9;i++){if(texture(mask,p).r>.6)break;p=mix(p,mid,.16);}return texture(cam,p);}
void main(){vec4 c=texture(cam,uv);float m=smoothstep(.35,.65,texture(mask,uv).r);o=vec4(c.rgb,1.);
float best=9.,on=0.,w=0.;vec4 A=vec4(0.,0.,1.,1.),B=vec4(0.);for(int i=0;i<12;i++){if(float(i)>=n)break;vec2 r=(uv-a[i].xy)/a[i].zw-.5;float d=max(abs(r.x),abs(r.y));
if(what[i]>2.5){if(d<.5&&kind!=1.&&kind!=2.){vec2 p=b[i].xy+(r+.5)*b[i].zw;float e=smoothstep(.4,.7,texture(mask,p).r)*(1.-m)*k[i];o.rgb=mix(o.rgb,texture(cam,p).rgb,e*much);}}
else if(d<.62&&d<best){best=d;A=a[i];B=b[i];on=k[i];w=what[i];}}
if(m<=0.||best>8.)return;vec2 r=clamp((uv-A.xy)/A.zw,0.,1.);vec3 z;
if(kind>1.5&&kind<2.5){vec2 p=(uv-.5)*(filmfit>aspect?vec2(aspect/filmfit,1.):vec2(1.,filmfit/aspect))+.5;z=texture(film,p).rgb;}
else if(kind>.5&&kind<1.5){vec3 room=texture(scene,1.-abs(1.-mod(vec2(uv.x+.37+.06*sin(t*.11),uv.y*.9+.05*sin(t*.07)),2.))).rgb;z=mix(vec3(lum(room)),room,1.35)*.92;}
else if(w>1.5)z=mix(c.rgb,worn(A.xy+vec2(r.x,1.-r.y)*A.zw,A.xy+vec2(.5,.5)*A.zw).rgb,on);
else if(w>.5)z=mix(c.rgb,texture(cam,B.xy+(.06+.88*r)*B.zw).rgb,on);
else z=mix(c.rgb,worn(B.xy+r*B.zw,B.xy+vec2(.5,.45)*B.zw).rgb,on);
m*=1.-smoothstep(.52,.62,best);float h=clamp(.55*A.z*aspect/max(A.w,.01),.13,.52);if(head>.5)m*=1.-smoothstep(1.-h-.04,1.-h+.03,r.y);
o.rgb=mix(c.rgb,z,m*much);}`,
paste:`uniform sampler2D over;uniform float much;void main(){vec4 c=texture(over,vec2(uv.x,uv.y));o=vec4(c.rgb,c.a)*much;}`,
look:GLSL_PAST+`uniform sampler2D pic;uniform float blocks,size,steps,tint,old,bon,acid,pal,bands,flowed,aon,dark,light,bw,aspect,memory;
vec3 pick(float v){float k=1.-abs(1.-2.*fract(v*.5));
if(pal<.5)return hsv(v*.5+.02,.9,.35+.75*k);
if(pal<1.5)return k<.33?mix(vec3(.03,.01,.12),vec3(.55,.04,.5),k*3.):k<.66?mix(vec3(.55,.04,.5),vec3(1.,.35,.1),k*3.-1.):mix(vec3(1.,.35,.1),vec3(1.,.96,.7),k*3.-2.);
return .5+.5*cos(6.28*(v*.5*vec3(1.,1.3,.8)+vec3(.55,.05,.35)));}
void main(){vec2 p=uv;vec4 c=texture(pic,p);
if(blocks>0.){vec2 n=floor(vec2(aspect,1.)*mix(36.,5.,size));vec2 id=floor(uv*n);vec2 big=floor(id/3.);float far=h1(vec3(big,7.))<.4?1.:0.;vec2 cell=far>.5?big*3.+1.:id;
float e=floor(steps+h1(vec3(cell,3.)));vec3 q=vec3(cell,e);vec2 mid=(cell+.5)/n;float who=max(texture(pic,clamp(mid,0.,1.)).a,max(texture(pic,mid+vec2(.3)/n).a,texture(pic,mid-vec2(.3)/n).a));
float ok=bon<.5?1.:bon<1.5?smoothstep(.12,.3,who):1.-smoothstep(.12,.3,who);
if(h1(q)<blocks*.85*ok){vec2 j=vec2(h1(q+11.)-.5,h1(q+23.)-.5);j=h1(q+5.)<.55?vec2(j.x,0.):j;vec2 s=clamp(uv+floor(j*n*(.2+.8*blocks))/n,0.,1.);
c=h1(q+31.)<old?past(s,h1(q+41.)*memory):texture(pic,s);
float y=lum(c.rgb),u=(c.b-y)*.564,v=(c.r-y)*.713;if(h1(q+51.)<tint*.45){u=-u*1.6;v=-v*1.6;}if(h1(q+61.)<tint){u+=(h1(q+71.)-.5)*tint*.7;v+=(h1(q+81.)-.5)*tint*.7;}
c.rgb=clamp(vec3(y+v*1.402,y-u*.344-v*.714,y+u*1.772),0.,1.);}}
if(acid>0.){float ok=aon<.5?1.:aon<1.5?smoothstep(.08,.45,c.a):1.-smoothstep(.08,.45,c.a);float l=lum(c.rgb);vec3 g;
if(pal>2.5)g=1.-abs(1.-2.*fract(c.rgb*bands*.5+flowed*vec3(1.,.8,1.2)+vec3(0.,.12,.3)));else g=pick(l*bands+flowed*2.);c.rgb=mix(c.rgb,g,acid*ok);}
c.rgb=clamp(clamp((c.rgb-dark)/(1.-dark),0.,1.)/(1.-light),0.,1.);
c.rgb=mix(c.rgb,vec3(lum(c.rgb)),bw);o=vec4(c.rgb,1.);}`,
// average brightness, allowed to move only slowly. Taken from a grid over the whole picture: the smallest mipmap leaves out the right side of some sizes
guard:`uniform sampler2D pic,prev;uniform float most;void main(){vec3 z=vec3(0.);vec2 r=vec2(textureSize(pic,0));float l=max(0.,log2(max(r.x,r.y)/16.)-.5);for(int y=0;y<12;y++)for(int x=0;x<12;x++)z+=textureLod(pic,(vec2(x,y)+.5)/12.,l).rgb;float a=lum(z/144.),b=texture(prev,vec2(.5)).r;o=vec4(min(clamp(a,b-most,b+most),a*1.8+.003),a,0.,1.);}`,
final:`uniform sampler2D pic,guard,mask;uniform float show,t;
void main(){vec3 c=texture(pic,uv).rgb;vec2 g=texture(guard,vec2(.5)).rg;c*=clamp((g.r+.004)/(g.g+.004),0.,1.8);
if(show>.5){float m=texture(mask,uv).r;c=mix(c*.35,mix(c,vec3(1.,.44,.24),.55),m);}
o=vec4(c+(h1(vec3(gl_FragCoord.xy,fract(t)*97.))-.5)/255.,1.);}`,
mean:`uniform sampler2D pic;void main(){o=textureLod(pic,vec2(.5),20.);}`
};

function makeEngine(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const FLOAT = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const HALF = FLOAT ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE], BYTE = [gl.RGBA8, gl.UNSIGNED_BYTE];
  const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const vs = compile(gl.VERTEX_SHADER, '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
  const P = {};
  for (const name in SHADERS) {
    const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, GLSL_HEAD + SHADERS[name])); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    P[name] = { p, u };
  }
  gl.bindVertexArray(gl.createVertexArray());
  const smooth = (kind, mips) => { gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  function target(w, h, f, mips) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f[0], w, h); smooth(gl.TEXTURE_2D, mips);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fb, w, h };
  }
  const pair = (w, h, f, m) => { const a = [target(w, h, f, m), target(w, h, f, m)]; return { get now() { return a[0]; }, get old() { return a[1]; }, swap() { a.reverse(); }, all: a }; };
  function draw(name, to, v) {
    const { p, u } = P[name]; gl.useProgram(p); let unit = 0;
    for (const k in u) {
      const [loc, type] = u[k], x = v[k];
      if (type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, x.tex || x); gl.uniform1i(loc, unit++); }
      else if (k.endsWith('[0]')) type === gl.FLOAT_VEC4 ? gl.uniform4fv(loc, x) : gl.uniform1fv(loc, x);
      else if (type === gl.FLOAT_VEC2) gl.uniform2f(loc, x[0], x[1]); else if (type === gl.FLOAT_VEC4) gl.uniform4f(loc, x[0], x[1], x[2], x[3]);
      else { if (typeof x !== 'number' || x !== x) throw new Error('missing ' + name + '.' + k); gl.uniform1f(loc, x); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const raw = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, raw); smooth(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const over = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, over); smooth(gl.TEXTURE_2D);
  function paste(what, to, much) { // a painted sheet (the squares) laid over a picture
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, over); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, what); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); draw('paste', to, { over, much }); gl.disable(gl.BLEND);
  }
  const film = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, film); smooth(gl.TEXTURE_2D);
  function peek() { if (!B) return null; const p = B.peek, data = new Uint8Array(p.w * p.h * 4); draw('peek', p, { cam: B.cam, mask: B.mask.now }); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.UNSIGNED_BYTE, data); return { w: p.w, h: p.h, data }; }
  const shapes = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shapes); smooth(gl.TEXTURE_2D); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
  function setShapes(m) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shapes); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.w, m.h, 0, gl.RED, gl.UNSIGNED_BYTE, m.data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); }
  let B = null, W = 0, H = 0, N = 0;
  function size(w, h, layers, share) { // new picture size: everything remembered starts again
    if (B) { for (const k in B) { const b = B[k]; if (b.layer) { gl.deleteTexture(b.tex); b.layer.forEach(f => gl.deleteFramebuffer(f.fb)); } else (b.all || [b]).forEach(q => { gl.deleteTexture(q.tex); gl.deleteFramebuffer(q.fb); }); } }
    W = canvas.width = w; H = canvas.height = h; N = layers;
    const long = Math.max(w, h), s = n => [Math.max(2, Math.round(w * n / long)), Math.max(2, Math.round(h * n / long))];
    B = { cam: target(w, h, BYTE), crop: target(w, h, BYTE), calm: pair(w, h, HALF), worn: target(w, h, BYTE), peek: target(...s(320), BYTE), small: pair(...s(160), HALF), scene: pair(w, h, HALF), still: pair(...s(320), HALF), clear: pair(...s(320), HALF, true), open: target(...s(320), HALF, true), gap: target(...s(320), HALF, true), fill: target(...s(112), HALF, true), empty: target(w, h, BYTE), mask: pair(...s(320), HALF, true), flow: pair(...s(160), HALF), stay: pair(w, h, HALF), now: target(w, h, BYTE), melt: pair(w, h, HALF), mosh: pair(w, h, BYTE), trails: pair(w, h, HALF), mixed: target(w, h, BYTE), dance: target(w, h, BYTE), moves: target(w, h, BYTE), drop: target(w, h, BYTE), water: pair(...s(320), HALF), shape: target(w, h, BYTE), fb: pair(w, h, HALF), look: target(w, h, BYTE, true), guard: pair(1, 1, HALF), mean: target(1, 1, BYTE) };
    B.mask.all.forEach(q => { gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0); }); // its small copies are only fresh when the average is taken
    const hw = Math.round(w * share), hh = Math.round(h * share), tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, hw, hh, N); smooth(gl.TEXTURE_2D_ARRAY);
    B.hist = { tex, layer: Array.from({ length: N }, (_, i) => { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); return { fb, w: hw, h: hh }; }) };
    M.head = N - 1; M.have = 0; M.since = 1e9; M.boot = 3; M.was = {}; M.phase = 0; M.frames = 0;
  }
  // steps and flowed are counted up, never worked out from t: after hours a small change of a rate would race through hundreds of steps
  const M = { t: 0, steps: 0, flowed: 0, busy: 0, boot: 3, was: {}, frames: 0, sceneWait: 0, decay: 1, fade: 0, press: 0, big: 0, clean: 0, sweep: 1, tick: 0 };

  // src: a video, canvas or picture. v: the settings, already glided (see values() in app.js).
  const NOBODY = new Float32Array(24), STILL = [0, 0, 0, 0];
  function frame(src, sw, sh, fresh, dt, v, sheet) {
    if (gl.isContextLost() || !B) return;
    M.t = (M.t + dt) % 4096; M.frames++; const t = M.t, aspect = W / H;
    if (fresh) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); }
    const sa = sw / sh, fit = sa > aspect ? [aspect / sa, 1] : [1, sa / aspect]; const L = v.night || { gain: 1, noise: 0 }, murky = L.noise > 0 || L.gain > 1.02; draw('crop', murky ? B.crop : B.cam, { raw, fit, mirror: v.mirror });
    if (murky) { let pic = B.crop; if (L.noise > 0) { if (fresh || !M.calmed) { B.calm.swap(); draw('calm', B.calm.now, { cam: B.crop, prev: B.calm.old, px: [1 / W, 1 / H], noise: L.noise }); } pic = B.calm.now; } M.calmed = L.noise > 0; draw('night', B.cam, { pic, gain: L.gain }); } else M.calmed = false;
    const worn = sheet && sheet('camera', W, H, [[0, 1]], fit); if (worn) paste(worn, B.cam, 1); // masks sit on the camera picture itself, so every echo wears them too
    if (fresh) { B.small.swap(); draw('small', B.small.now, { cam: B.cam, prev: B.small.old, px: [1 / B.small.now.w, 1 / B.small.now.h] }); }
    // the empty scene
    M.boot -= dt; M.sceneWait += dt; const rate = .5 / v.forget;
    if (fresh) { B.still.swap(); draw('still', B.still.now, { cam: B.cam, prev: B.still.old, px: [1 / B.still.now.w, 1 / B.still.now.h], dt }); }
    const known = v.how > .5, h = v.help || {}; M.trust = known || !v.expects ? Math.min(1, (M.trust ?? 0) + dt / .8) : 0; v.vanish *= M.trust; // until the machine can see people, taking them away would only print the picture it started with
    const behind = v.vanish > .002 || v.swap > .002 || v.dance && v.dance.show > 0; if (h.lost) M.lost = true;
    if (known) { B.clear.swap(); draw('clear', B.clear.now, { mask: B.mask.now, prev: B.clear.old, aspect, dt, n: h.n || 0, 'a[0]': h.a || NOBODY }); }
    if (M.boot > 0 || rate * M.sceneWait >= .002 || known && (h.move || M.sceneWait > .1)) { B.scene.swap(); draw('scene', B.scene.now, { cam: B.cam, prev: B.scene.old, still: B.still.now, clear: B.clear.now, known: known ? 1 : 0, first: M.frames < 3 ? 1 : 0, soft: M.frames < 3 ? 1 : M.boot > 0 ? 1 - Math.exp(-M.sceneWait / .6) : 0, stepsize: rate * M.sceneWait, wait: Math.min(.5, M.sceneWait), sure: v.expects ? .5 : 1, lost: known && M.lost ? 1 : 0, hand: h.hand || 0, mirror: v.mirror, span: [fit[0] * sa, fit[1]], warp: known && h.move || STILL }); if (known) M.lost = false; M.sceneWait = 0; }
    const small = [1 / B.mask.now.w, 1 / B.mask.now.h];
    // a camera in the hand or party lamps change everything: then only recognition says who is a person
    B.mask.swap(); draw('mask', B.mask.now, { cam: B.cam, scene: B.scene.now, prev: B.mask.old, shapes, fit, mirror: v.mirror, how: v.how > 1.5 && (h.hand > .5 || v.night?.dark > .5) ? 1 : v.how, px: small, limit: v.limit, blend: 1 - Math.exp(-dt / .07), ready: Math.min(1, Math.max(0, -M.boot * 2)) });
    if (behind) { const mips = z => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, z.tex); gl.generateMipmap(gl.TEXTURE_2D); }; draw('open', B.open, { cam: B.cam, mask: B.mask.now, scene: B.scene.now, clear: B.clear.now, known: known ? 1 : 0, aspect }); mips(B.open); draw('gap', B.gap, { open: B.open, scene: B.scene.now }); mips(B.gap);
      draw('fill', B.fill, { open: B.open, aspect }); mips(B.fill);
      draw('empty', B.empty, { fill: B.fill, cam: B.cam, scene: B.scene.now, open: B.open, gap: B.gap, tick: M.tock = ((M.tock || 0) + 1) % 997 }); }
    B.flow.swap(); draw('flow', B.flow.now, { small: B.small.now, prev: B.flow.old, px: [1 / B.flow.now.w, 1 / B.flow.now.h], dt: Math.max(dt, .02), fresh: fresh ? 1 : 0 });
    // people wear each other: from here on every effect and every memory sees them dressed like that
    let cam = B.cam; if (v.swap > .002) { const s = v.swapped; if (s.film && s.film.readyState >= 2) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, film); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.film); } const kind = v['swap.kind'] === 2 && !(s.film && s.film.readyState >= 2) ? 1 : v['swap.kind']; cam = B.worn; draw('swap', cam, { cam: B.cam, mask: B.mask.now, scene: B.empty, film, kind, head: v['swap.head'], n: s.n, t, much: Math.min(1, v.swap * 1.25), aspect, filmfit: s.film && s.film.videoWidth ? s.film.videoWidth / s.film.videoHeight : aspect, 'a[0]': s.a, 'b[0]': s.b, 'k[0]': s.k, 'what[0]': s.what }); }
    // remember
    const every = v.memory / (N - 2); M.since += dt; let writes = 0;
    while (M.since >= every && writes++ < 4) { M.head = (M.head + 1) % N; M.have = Math.min(N, M.have + 1); draw('keep', B.hist.layer[M.head], { cam, mask: B.mask.now }); M.since -= every; }
    if (M.since >= every) M.since = 0;
    // slow time: two reading places run through the memory slower than life, one fades in while the other fades out
    const got = Math.max(0, (M.have - 2) * every), slow = v.slow, reach = got * v['slow.reach'] * Math.min(1, slow * 4), speed = 1 - .93 * slow;
    let d1 = 0, d2 = 0, w = 1;
    if (slow > .002 && reach > .3) { M.phase = (M.phase + dt * (1 - speed) / reach) % 1; const q = (M.phase + .5) % 1; d1 = M.phase * reach; d2 = q * reach; w = Math.sin(Math.PI * M.phase) ** 2; }
    const past = { hist: B.hist.tex, cam, mask: B.mask.now, head: M.head, layers: N, have: M.have, every, since: M.since };
    draw('now', B.now, { ...past, small: B.small.now, d1, d2, w, slices: v.slices ** 1.6 * got * .92, shape: v['slices.shape'], bands: v['slices.bands'], flip: v['slices.flip'], split: v.split * v['split.apart'], aspect });
    const woke = k => { const a = v[k] > .002, r = a && !M.was[k]; M.was[k] = a; return r; };
    const wipe = b => b.all.forEach(q => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb); gl.clear(gl.COLOR_BUFFER_BIT); });
    // people who stay
    if (woke('stay')) { wipe(B.stay); M.press = .3; M.fade = 0; }
    if (M.was.stay) { M.press -= dt; if (v.stamp) M.press = 0; M.fade += dt / v['stay.fade']; const press = M.press <= 0; if (press || M.fade > .006) { B.stay.swap(); draw('stay', B.stay.now, { cam, mask: B.mask.now, prev: B.stay.old, press: press ? 1 : 0, fade: M.fade }); M.fade = 0; if (press) M.press = v['stay.every']; } }
    const melted = woke('melt');
    if (M.was.melt) { B.melt.swap(); draw('melt', B.melt.now, { now: B.now, flow: B.flow.now, prev: B.melt.old, dt, pull: v['melt.pull'], heal: melted ? 1 : 1 - Math.exp(-dt / v['melt.heal']) }); }
    const first = woke('mosh');
    if (M.was.mosh) { // the clean picture comes back block by block within a second, never at once
      M.clean -= dt; if (first) { M.clean = v['mosh.every']; M.sweep = 1; } if (v['mosh.on'] && v.hears ? v.clean : M.clean <= 0) { if (M.sweep >= 1) M.sweep = 0; M.clean = v['mosh.every']; } const from = M.sweep; M.sweep = Math.min(1, M.sweep + dt / 1.1); M.tick = (M.tick + 1) % 997;
      B.mosh.swap(); draw('mosh', B.mosh.now, { now: B.now, flow: B.flow.now, prev: B.mosh.old, dt, pull: v['mosh.smear'] * (.5 + .5 * Math.min(1, v.mosh)), leak: v['mosh.leak'], heal: v.moshHeal || 0, size: Math.max(2, Math.round(v['mosh.size'] * Math.max(W, H) / 1280)), from: first ? 0 : from, to: first ? 1.01 : M.sweep >= 1 && from < 1 ? 1.01 : M.sweep, tick: M.tick }); }
    if (woke('trails')) { wipe(B.trails); M.decay = 1; }
    if (M.was.trails) { M.decay *= Math.exp(-3 * dt / v['trails.length']); const d = M.decay < .99 ? M.decay : 1; if (d < 1) M.decay = 1; B.trails.swap(); draw('trails', B.trails.now, { now: B.now, prev: B.trails.old, decay: d, look: v['trails.look'], t, dt, wind: [v['trails.side'] * .25, v['trails.rise'] * .25] }); }
    const full = [1 / W, 1 / H];
    draw('mix', B.mixed, { ...past, now: B.now, melt: B.melt.now, mosh: B.mosh.now, trails: B.trails.now, stay: B.stay.now, scene: B.empty, clear: B.clear.now, only: known && d1 < .001 && v.slices < .002 && !(M.was.melt && v.melt > 0) && !(M.was.mosh && v.mosh > 0) ? 1 : 0, d1, d2, w, amelt: M.was.melt ? Math.min(1, v.melt * 1.4) : 0, amosh: M.was.mosh ? Math.min(1, v.mosh * 2.2) : 0, avanish: v.vanish, edge: v['vanish.edge'], atrails: M.was.trails ? v.trails : 0, tlook: v['trails.look'], astay: M.was.stay ? v.stay : 0, aecho: v.echoes, copies: v['echoes.copies'], apart: v['echoes.apart'], elook: v['echoes.look'], px: small, cut: v.cutouts, behind: v['cutouts.behind'], fill: v['cutouts.fill'], t });
    const moments = w > .999 ? [[d1, 1]] : [[d1, w], [d2, 1 - w]], inside = sheet && sheet('glitch', W, H, moments, fit); if (inside) paste(inside, B.mixed, 1);
    const D = v.dance, danced = D && D.on, moved = D && D.show > 0; let played = B.mixed;
    if (moved) draw('moves', played = B.moves, { ...past, pic: B.mixed, now: B.now, scene: B.empty, kind: D.kind, k: D.push, much: D.much, show: D.show * D.show * (3 - 2 * D.show), side: D.side, seed: D.seed, run: D.since, flip: D.flip, aspect, n: D.n, px: small, 'a[0]': D.a, ago: D.ago, hub: D.hub });
    if (danced) draw('dance', B.dance, { pic: played, now: B.now, two: D.two, drag: D.drag, grow: D.grow, wave: D.wave, run: D.run, side: D.side, lift: D.lift, tone: D.tone, tint: D.tint, punch: D.punch, aspect, n: D.n, 'a[0]': D.a });
    const Q = v.drop; if (danced) played = B.dance; if (Q) { draw('drop', B.drop, { pic: played, now: B.now, calm: Q.calm, boom: Q.boom, run: Q.run, cut: Q.cut, seed: Q.seed, aspect, hub: D.hub, n: D.n, 'a[0]': D.a }); played = B.drop; }
    const k = v.feedback > .002 ? Math.exp(-dt / (.05 + 5 * v.feedback ** 2)) : 0;
    B.fb.swap(); draw('feedback', B.fb.now, { pic: played, prev: B.fb.old, k, look: v['feedback.look'], zoom: Math.exp(v['feedback.zoom'] * dt * .5), turn: v['feedback.turn'] * dt * .5, drift: v['feedback.drift'] * dt * 2.5, slide: [v['feedback.side'] * dt * .25, 0], aspect });
    if (woke('ripples')) { wipe(B.water); M.wave = 0; } if (v.kick) M.kick = v.kick;
    if (M.was.ripples) { M.wave += dt; if (M.wave > .03) { M.wave = Math.min(.03, M.wave - .033); B.water.swap(); draw('water', B.water.now, { prev: B.water.old, mask: B.mask.now, maskold: B.mask.old, px: [1 / B.water.now.w, 1 / B.water.now.h], calm: Math.exp(-.033 * 3 / v['ripples.calm']), kick: M.kick || 0 }); M.kick = 0; } }
    let pic = B.fb.now;
    if (v.ripples + v.mirrors + v.drawn + v.dots > 0) {
      M.turn = ((M.turn || 0) + dt * v['mirrors.turn'] * .5) % (2 * Math.PI); pic = B.shape;
      draw('shape', pic, { pic: B.fb.now, water: B.water.now, aripple: v.ripples, shine: v['ripples.shine'], akal: v.mirrors, kind: v['mirrors.kind'], pieces: Math.round(v['mirrors.pieces']) * (v['mirrors.kind'] === 0 ? 2 : 1), turn: M.turn, near: v['mirrors.near'], adrawn: v.drawn, ink: v['drawn.look'], thick: v['drawn.thick'] * H / 720, don: v['drawn.on'], adots: v.dots, size: v['dots.size'], print: v['dots.look'], oon: v['dots.on'], aspect, px: full, wpx: [1 / B.water.now.w, 1 / B.water.now.h] });
    }
    const breath = Math.sin(2 * Math.PI * (M.breath = ((M.breath || 0) + dt / Math.max(4, v['pulse.breath'])) % 1));
    draw('look', B.look, { ...past, pic, blocks: v.blocks, size: v['blocks.size'], steps: M.steps = (M.steps + dt / Math.max(1, v['blocks.every'])) % 4096, tint: v['blocks.tint'], old: v['blocks.old'], bon: v['blocks.on'], acid: v.acid, pal: v['acid.colours'], bands: v['acid.bands'], flowed: M.flowed = (M.flowed + dt * Math.min(.12, v['acid.flow'] * .12)) % 20, aon: v['acid.on'], dark: Math.max(0, breath) * .72 * v.pulse, light: Math.max(0, -breath) * .8 * v.pulse, bw: v.bw, aspect, memory: got });
    const above = sheet && sheet('top', W, H, moments, fit); if (above) paste(above, B.look, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B.look.tex); gl.generateMipmap(gl.TEXTURE_2D);
    B.guard.swap(); draw('guard', B.guard.now, { pic: B.look, prev: B.guard.old, most: .5 * dt });
    draw('final', null, { pic: B.look, guard: B.guard.now, mask: B.mask.now, show: v.show, t });
    if (M.frames % 12 === 0) { // how much of the picture moves; when nearly all of it does, the light changed: learn the scene again
      gl.bindTexture(gl.TEXTURE_2D, B.mask.now.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1000); gl.generateMipmap(gl.TEXTURE_2D); draw('mean', B.mean, { pic: B.mask.now }); gl.bindTexture(gl.TEXTURE_2D, B.mask.now.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);
      const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); M.busy = px[0] / 255; M.big = px[1] > 178 ? M.big + 12 * dt : 0; if (M.big > 4) { M.big = 0; M.boot = 2.5; }
    }
  }
  return { gl, frame, peek, setShapes, size, state: M, learn() { M.boot = 3; M.lost = true; }, forget() { M.have = 0; M.since = 1e9; M.boot = 3; M.lost = true; M.trust = 0; M.frames = 0; M.was = {}; }, float: !!FLOAT };
}

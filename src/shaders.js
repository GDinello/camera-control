// The passes of the picture engine, in GLSL. Each one draws a full picture from others; engine.js says in which order.
const GLSL_HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray;
in vec2 uv; out vec4 o; const float PI=3.14159265;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 hsv(float h,float s,float v){return v*mix(vec3(1.),clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.),s);}
vec3 hue(vec3 c,float a){float s=sin(a),k=cos(a);vec3 w=vec3(.57735);return c*k+cross(w,c)*s+w*dot(w,c)*(1.-k);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h1(i),h1(i+vec3(1.,0.,0.)),f.x),mix(h1(i+vec3(0.,1.,0.)),h1(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(h1(i+vec3(0.,0.,1.)),h1(i+vec3(1.,0.,1.)),f.x),mix(h1(i+vec3(0.,1.,1.)),h1(i+vec3(1.)),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float s=0.,a=.5,w=0.;for(int i=0;i<n;i++){s+=a*vn(p);w+=a;p=p*2.03+vec3(17.1,9.3,5.7);a*=.5;}return s/w;}
`;
// reads the memory: the picture d seconds ago, with the figures' outline as its fourth channel
const GLSL_PAST = `uniform sampler2DArray hist; uniform sampler2D cam,mask; uniform float head,layers,have,every,since;
vec4 at(vec2 p,float i){return texture(hist,vec3(p,mod(head-min(i,max(have-1.,0.))+layers*4.,layers)));}
vec4 past(vec2 p,float d){
  float q=(d-since)/every;
  if(q<=0.||have<1.){vec4 now=vec4(texture(cam,p).rgb,texture(mask,p).r);if(have<1.||d<=0.)return now;return mix(now,at(p,0.),clamp(d/max(since,1e-4),0.,1.));}
  float i=floor(q);return mix(at(p,i),at(p,i+1.),q-i);}
`;
const SHADERS = {
  calm: `uniform sampler2D cam,prev;uniform vec2 px;uniform float noise;
void main(){vec3 c=texture(cam,uv).rgb,s=vec3(0.),p=vec3(0.),n=vec3(0.);float w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=uv+vec2(x,y)*px*1.5;vec3 k=texture(cam,q).rgb;s+=k;p+=texture(prev,q).rgb;vec3 d=k-c;float g=exp(-dot(d,d)/(18.*noise*noise+1e-6));n+=k*g;w+=g;}
s/=25.;p/=25.;vec4 z=texture(prev,uv);vec3 d=abs(s-p);float go=smoothstep(noise*.35+.001,noise*.8+.003,max(d.r,max(d.g,d.b))),a=min(8.,z.a*(1.-go)+1.);
o=vec4(mix(z.rgb,mix(c,n/w,.85),1./a),a);}`,
  night: `uniform sampler2D pic;uniform float gain;
void main(){vec3 c=texture(pic,uv).rgb;float l=lum(c),k=gain/(1.+l*(gain-1.));c*=k;float m=lum(c);c=mix(vec3(m),c,1.-.25*smoothstep(3.,8.,k));o=vec4(min(c,1.),1.);}`,
  small: `uniform sampler2D cam,prev;uniform vec2 px;
void main(){float s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)s+=lum(texture(cam,uv+vec2(x,y)*px*1.2).rgb);o=vec4(s/25.,texture(prev,uv).r,0.,1.);}`,
  still: `uniform sampler2D cam,prev;uniform vec2 px;uniform float dt;
void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(cam,uv+vec2(x,y)*px*.7).rgb;c/=9.;vec4 p=texture(prev,uv);vec3 d=abs(c-p.rgb);float m=max(d.r,max(d.g,d.b));
o=vec4(mix(p.rgb,c,1.-exp(-dt/.4)),m>.045?0.:min(20.,p.a+dt));}`,
  clear: `uniform sampler2D mask,prev;uniform float aspect,dt,n;uniform vec4 a[6];
void main(){float m=texture(mask,uv).b;for(int i=0;i<16;i++){float g=float(i)*.3927;vec2 q=vec2(cos(g)/aspect,sin(g));m=max(m,max(texture(mask,uv+q*.022).b,max(texture(mask,uv+q*.05).b,texture(mask,uv+q*.085).b)));}
for(int i=0;i<6;i++){if(float(i)>=n)break;vec2 e=abs(uv-a[i].xy-a[i].zw*.5)-a[i].zw*.5;if(max(e.x,e.y)<.03)m=1.;}
o=vec4(m>.12?0.:min(60.,texture(prev,uv).r+dt),0.,0.,1.);}`,
  scene: `uniform sampler2D cam,prev,still,clear;uniform float soft,stepsize,known,first,wait,sure,lost,hand,mirror;uniform vec2 span;uniform vec4 warp;
void main(){vec2 q=(uv-.5)*span*vec2(mirror>.5?-1.:1.,-1.);q+=warp.xy+vec2(warp.z*q.x-warp.w*q.y,warp.w*q.x+warp.z*q.y);vec2 at=q/(span*vec2(mirror>.5?-1.:1.,-1.))+.5;if(warp==vec4(0.))at=uv;bool in_=all(greaterThanEqual(at,vec2(0.)))&&all(lessThanEqual(at,vec2(1.)));
vec4 z=texture(prev,at);if(known>.5&&(!in_||lost>.5))z.a=0.;vec3 b=z.rgb,d=texture(cam,uv).rgb-b;if(first>.5){o=vec4(b+d,sure);return;}
if(known<.5){o=vec4(b+(soft>0.?d*soft:clamp(d*.5,-stepsize,stepsize)),max(z.a,sure));return;}
float free=texture(clear,uv).r,rest=texture(still,uv).a;
if(z.a<.9){if(free<.4)o=vec4(b,0.);else{float a=z.a+wait*2.;o=vec4(b+d*(z.a<.05?1.:1.-exp(-wait/.2)),a>.9?1.:a);}return;}
float far=smoothstep(.06,.14,max(abs(d.r),max(abs(d.g),abs(d.b)))),go=far<.5?step(.6,free):step(3.,free)*step(1.5,rest+hand*9.);
o=vec4(b+d*go*(1.-exp(-wait/.4)),1.);}`,
  mask: `uniform sampler2D cam,scene,prev,shapes;uniform vec2 px,fit;uniform float limit,blend,ready,mirror,how;
void main(){vec3 d=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=uv+vec2(x,y)*px;d+=texture(cam,q).rgb-texture(scene,q).rgb;}
d=abs(d)/9.;float m=smoothstep(limit,limit*1.7+.02,max(d.r,max(d.g,d.b)))*smoothstep(.2,.45,texture(scene,uv).a);vec3 n=vec3(0.);vec2 p=(uv-.5)*fit;if(mirror>.5)p.x=-p.x;p+=.5;float k=how>.5?smoothstep(.25,.7,texture(shapes,vec2(p.x,1.-p.y)).r):0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)n+=texture(prev,uv+vec2(x,y)*px).rgb;n/=9.;
float g=mix(n.g,m,blend)*ready,b=mix(n.b,k,blend);o=vec4(how<.5?g:how<1.5?b:max(g,b),g,b,1.);}`,
  open: `uniform sampler2D cam,mask,scene,clear;uniform float aspect,known;
void main(){float m=texture(mask,uv).r;for(int i=0;i<16;i++){float g=float(i)*.3927;vec2 q=vec2(cos(g)/aspect,sin(g));m=max(m,max(texture(mask,uv+q*.018).r,max(texture(mask,uv+q*.036).r,texture(mask,uv+q*.052).r)));}
if(m<.14){float near=0.;for(int i=0;i<8;i++){float g=float(i)*.7854;vec2 q=vec2(cos(g)/aspect,sin(g));near=max(near,max(texture(mask,uv+q*.09).r,texture(mask,uv+q*.15).r));}
if(near>.3){float d=0.;for(int i=0;i<9;i++){vec2 q=vec2(float(i%3-1)/aspect,float(i/3-1))*.008;vec4 z=texture(scene,uv+q);d+=smoothstep(.12,.25,length(texture(cam,uv+q).rgb-z.rgb))*smoothstep(.6,.9,z.a);}m=max(m,smoothstep(3.,6.,d)*.2);}}
if(known>.5)m*=exp(-3.*texture(clear,uv).r);float v=1.-smoothstep(.04,.14,m);o=vec4(texture(cam,uv).rgb*v,v);}`,
  gap: `uniform sampler2D open,scene;
void main(){vec4 a=texture(open,uv),b=texture(scene,uv);float v=a.a*smoothstep(.2,.45,b.a);o=vec4(a.a>.01?clamp(a.rgb/a.a-b.rgb,-.5,.5)*v:vec3(0.),v);}`,
  fill: `uniform sampler2D open;uniform float aspect;
void main(){vec4 a=texture(open,uv);if(a.a>.97){o=vec4(a.rgb/a.a,1.);return;}vec4 z=vec4(0.);
for(int i=0;i<20;i++){float g=(float(i)+.5)*.314159;vec2 d=vec2(cos(g)/aspect,sin(g));float t=.004,was=0.;for(int k=0;k<26;k++){vec2 q=uv+d*t;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)break;vec4 b=texture(open,q);if(b.a>.9){for(int j=0;j<4;j++){float h=(was+t)*.5;if(texture(open,uv+d*h).a>.9)t=h;else was=h;}q=uv+d*t;vec4 e=textureLod(open,q+d*.006,clamp(log2(t*60.),0.,4.));float w=(1.+7.*pow(abs(cos(g)),6.))/(t*t);z+=vec4(e.rgb/max(e.a,.05),1.)*w;break;}was=t;t=t*1.13+.006;}}
if(z.a<=0.){for(int i=3;i<9;i++){z=textureLod(open,uv,float(i));if(z.a>.02)break;}if(z.a<=0.)z=vec4(.35,.33,.32,1.);}o=vec4(z.rgb/z.a,1.);}`,
  empty: `uniform sampler2D cam,scene,open,gap,fill;uniform float tick;
vec4 pull(sampler2D z,vec2 p,float from){vec4 s=from>0.?vec4(0.):texture(z,p);for(int i=1;i<9;i++){float l=float(i);if(l<from)continue;vec2 r=vec2(.35)*exp2(l)/vec2(textureSize(z,0));vec4 k=(textureLod(z,p+r,l)+textureLod(z,p-r,l)+textureLod(z,p+vec2(r.x,-r.y),l)+textureLod(z,p+vec2(-r.x,r.y),l))*.25;s+=(1.-s.a)*k;if(s.a>.995)break;}return vec4(s.rgb/max(s.a,.001),s.a);}
void main(){vec4 v=texture(open,uv);if(v.a>.995){o=vec4(texture(cam,uv).rgb,1.);return;}vec4 z=texture(scene,uv);float s=smoothstep(.2,.45,z.a);vec3 room=z.rgb,made=room;if(s>0.)room=clamp(z.rgb+pull(gap,uv,0.).rgb,0.,1.);
if(s<1.){vec2 e=1./vec2(textureSize(fill,0));made=vec3(0.);float n=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=exp(-.6*float(x*x+y*y));made+=texture(fill,uv+vec2(x,y)*1.5*e*mix(1.,.3,smoothstep(0.,.3,v.a))).rgb*w;n+=w;}made/=n;vec3 p=fract(vec3(gl_FragCoord.xy*.1031,tick*.0973));p+=dot(p,p.yzx+33.33);made+=(fract((p.x+p.y)*p.z)-.5)*.02;}
o=vec4(clamp(mix(mix(made,room,s),texture(cam,uv).rgb,smoothstep(.8,1.,v.a)),0.,1.),1.);}`,
  flow: `uniform sampler2D small,prev;uniform vec2 px;uniform float dt,fresh;
void main(){vec2 f=vec2(0.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)f+=texture(prev,uv+vec2(x,y)*px*1.5).rg;f/=25.;
vec2 v=vec2(0.);if(fresh>.5){float a=0.,b=0.,c=0.,d=0.,e=0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=uv+vec2(x,y)*px*2.;
float gx=(texture(small,q+vec2(px.x,0.)).r-texture(small,q-vec2(px.x,0.)).r)*.5,gy=(texture(small,q+vec2(0.,px.y)).r-texture(small,q-vec2(0.,px.y)).r)*.5;vec2 s=texture(small,q).rg;float t=s.r-s.g;
a+=gx*gx;b+=gx*gy;c+=gy*gy;d+=gx*t;e+=gy*t;}
a+=.0004;c+=.0004;float det=a*c-b*b;v=-vec2(c*d-b*e,a*e-b*d)/det;v=clamp(v,-6.,6.)*px/dt;f=mix(f,v,.35);}
o=vec4(clamp(f,-3.,3.),0.,1.);}`,
  swap: `uniform sampler2D cam,mask,scene,film;uniform float kind,head,n,t,much,aspect,filmfit;uniform vec4 a[12],b[12];uniform float k[12],what[12];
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
  keep: `uniform sampler2D cam,mask;
void main(){o=vec4(texture(cam,uv).rgb,texture(mask,uv).r);}`,
  stay: `uniform sampler2D cam,mask,prev;uniform float press,fade;
void main(){vec4 s=texture(prev,uv);s.a=max(0.,s.a-fade);if(press>.5)s=mix(s,vec4(texture(cam,uv).rgb,1.),smoothstep(.3,.7,texture(mask,uv).r));o=s;}`,
  melt: `uniform sampler2D now,flow,prev;uniform float dt,pull,heal;
void main(){vec2 v=texture(flow,uv).rg;o=mix(texture(prev,clamp(uv-v*dt*pull,0.,1.)),texture(now,uv),heal);}`,
  mosh: `uniform sampler2D now,flow,prev;uniform float dt,pull,leak,size,from,to,tick,heal;
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){ivec2 at=ivec2(gl_FragCoord.xy),most=textureSize(prev,0);vec2 res=vec2(most),b=floor(gl_FragCoord.xy/size);vec4 n=texelFetch(now,at,0);
float turn=dice(b+7.);if(turn>=from&&turn<to){o=n;return;}
vec2 v=texture(flow,(b+.5)*size/res).rg;float fast=length(v*vec2(res.x/res.y,1.));if(fast<.025){o=dice(b*2.3+tick*1.3)<heal*dt?n:texelFetch(prev,at,0);return;}
vec2 d=v*dt*pull*res;ivec2 s=ivec2(floor(d+vec2(dice(b+tick*1.7),dice(b*1.3+tick*2.3+9.))));vec4 p=texelFetch(prev,clamp(at-s,ivec2(0),most-1),0);
float go=smoothstep(.025,.2,fast);if(dice(b*1.9+tick*3.1)<leak*leak*3.*dt*go)p=n;o=mix(p,n,leak*go*min(1.,dt*1.2));}`,
  trails: `uniform sampler2D now,prev;uniform float decay,look,t,dt;uniform vec2 wind;
void main(){vec4 p=wind==vec2(0.)?texture(prev,uv):texture(prev,uv-wind*dt);p.a*=decay;vec4 n=texture(now,uv);float m=smoothstep(.25,.75,n.a);
vec3 c=n.rgb;if(look>.5&&look<1.5)c=hsv(t/8.,.85,.35+.9*lum(n.rgb));o=mix(p,vec4(c,1.),m);}`,
  feedback: `uniform sampler2D pic,prev;uniform float k,look,zoom,turn,drift,aspect;uniform vec2 slide;
void main(){vec4 x=texture(pic,uv);if(k<=0.){o=x;return;}
vec2 p=(uv-.5)*vec2(aspect,1.);float s=sin(turn),c=cos(turn);p=mat2(c,s,-s,c)*p/zoom;p=p/vec2(aspect,1.)+.5-slide;
vec4 f=texture(prev,p);if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)f=look<1.5||look>2.5?vec4(0.):vec4(1.,1.,1.,0.);
if(drift>0.)f.rgb=clamp(hue(f.rgb,drift),0.,1.);
if(look<.5)o=mix(x,f,k);else if(look<1.5)o=max(x,f*k);else if(look<2.5)o=vec4(min(x.rgb,1.-(1.-f.rgb)*k),max(x.a,f.a*k));
else{float m=smoothstep(.02,.4,f.a)*k*(1.-smoothstep(.2,.7,x.a));o=vec4(mix(x.rgb,f.rgb,m),max(x.a,f.a*k));}}`,
  peek: `uniform sampler2D cam,mask;
void main(){vec2 p=vec2(uv.x,1.-uv.y);o=vec4(texture(cam,p).rgb,smoothstep(.3,.7,texture(mask,p).r));}`,
  paste: `uniform sampler2D over;uniform float much;
void main(){vec4 c=texture(over,vec2(uv.x,uv.y));o=vec4(c.rgb,c.a)*much;}`,
  guard: `uniform sampler2D pic,prev;uniform float most;
void main(){vec3 z=vec3(0.);vec2 r=vec2(textureSize(pic,0));float l=max(0.,log2(max(r.x,r.y)/16.)-.5);for(int y=0;y<12;y++)for(int x=0;x<12;x++)z+=textureLod(pic,(vec2(x,y)+.5)/12.,l).rgb;float a=lum(z/144.),b=texture(prev,vec2(.5)).r;o=vec4(min(clamp(a,b-most,b+most),a*1.2+.003),a,0.,1.);}`,

  // ---- written for this version
  // figures of input B in this room: what one camera sees, standing where another one looks
  guest: `uniform sampler2D cam,mask,film,shape;uniform float much,look,layer,size,absent,part;uniform vec2 at;
void main(){vec2 q=vec2((uv.x-.5-at.x)/size+.5,(uv.y+at.y)/size);vec4 m=texture(mask,uv);float in_=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.),g=smoothstep(.38,.7,texture(shape,vec2(q.x,1.-q.y)).r)*in_;
if(layer>.5)g*=1.-smoothstep(.3,.7,m.r)*(1.-absent);if(part>.5){float k=g*much*(1.-absent);o=vec4(max(m.r,k),m.g,max(m.b,k),m.a);return;}
vec3 c=texture(cam,uv).rgb,f=texture(film,clamp(q,0.,1.)).rgb;if(look>.5&&look<1.5)f=vec3(lum(f));else if(look>1.5&&look<2.5)f=vec3(.94);else if(look>2.5&&look<3.5)f=vec3(.02);else if(look>3.5)f=mix(c,f,.45);o=vec4(mix(c,f,g*much),1.);}`,
  melt2: `uniform sampler2D pic,old;uniform float k,dim,zoom,was;void main(){vec2 c=uv-.5;o=vec4(mix(texture(pic,c/zoom+.5).rgb,texture(old,c/max(1.,zoom/was)+.5).rgb,k)*dim,1.);}`,
  copy: `uniform sampler2D pic;void main(){o=vec4(texture(pic,uv).rgb,1.);}`,
  now: GLSL_PAST + `
uniform sampler2D small,flow;uniform float d1,d2,w,slices,axis,bands,flip,split,aspect,t;
vec4 both(float d){vec4 c=past(uv,d+d1);if(w<.999)c=mix(past(uv,d+d2),c,w);return c;}
void main(){float f=0.;
if(slices>0.){vec2 c=(uv-.5)*vec2(aspect,1.);
if(axis<.5)f=uv.x;else if(axis<1.5)f=1.-uv.y;else if(axis<2.5)f=length(c)/length(vec2(aspect,1.)*.5);else if(axis<3.5)f=texture(small,uv).r;else if(axis<4.5)f=abs(atan(c.x,c.y))/PI;
else if(axis<5.5)f=smoothstep(.2,.8,fbm(vec3(c*2.2,t*.05),4));else f=1.-smoothstep(0.,.5,length(texture(flow,uv).rg*vec2(aspect,1.)));
if(bands>.5)f=floor(clamp(f,0.,.999)*(bands+1.))/bands;if(flip>.5)f=1.-f;f=clamp(f,0.,1.)*slices;}
if(split<=0.)o=both(f);else{vec4 a=both(f),b=both(f+split),c=both(f+split*2.);o=vec4(a.r,b.g,c.b,max(a.a,max(b.a,c.a)));}}`,
  // lays the layers of time over each other and puts the figures in front, behind or nowhere
  mix: GLSL_PAST + `
uniform sampler2D now,melt,mosh,trails,stay,scene,clear,bus;uniform float only,d1,d2,w,amelt,amosh,avanish,edge,atrails,tlook,astay,aecho,copies,apart,elook,cut,behind,fill;uniform vec2 px;
vec3 heat(float a){return clamp(vec3(a*2.4,a*a*1.7,pow(a,5.)*1.1),0.,1.);}
void main(){vec4 s=texture(now,uv);if(amelt>0.)s=mix(s,texture(melt,uv),amelt*(1.-.6*smoothstep(.2,.7,s.a)));if(amosh>0.)s.rgb=mix(s.rgb,texture(mosh,uv).rgb,amosh);
float who=s.a;if(only>.5&&avanish>0.)who*=exp(-3.*texture(clear,uv).r);float seen=who*(1.-avanish);vec3 c=s.rgb;
if(only>.5&&avanish>0.)c=mix(c,texture(scene,uv).rgb,avanish);else if(avanish>0.){float g=who;for(int i=0;i<8;i++){float r=float(i)*.7854;vec2 q=vec2(cos(r),sin(r))*px;g=max(g,max(texture(now,uv+q*2.5).a,max(texture(now,uv+q*5.).a*.95,texture(now,uv+q*8.).a*.8)));}c=mix(c,texture(scene,uv).rgb,avanish*smoothstep(.04,.26,g));}
float a=seen;
if(cut>0.){vec3 z=behind<.5?vec3(0.):behind<1.5?vec3(.94):behind<2.5?texture(bus,uv).rgb:past(uv,min(6.,have*every*.8)).rgb;float in_=smoothstep(.3,.62,who);c=mix(c,z,cut*(1.-in_));if(fill>.5)c=mix(c,fill<1.5?vec3(.94):fill<2.5?hsv(uv.x*.8,.8,.3+.9*lum(s.rgb)):vec3(0.),cut*in_*(1.-avanish));}
float front=1.-smoothstep(.2,.7,who)*(1.-avanish);
if(astay>0.){vec4 q=texture(stay,uv);float k=q.a*astay*front;c=mix(c,q.rgb,k);a=max(a,k);}
if(atrails>0.){vec4 q=texture(trails,uv);float k=q.a*atrails*front;if(tlook>1.5&&tlook<2.5)c=mix(c,1.-(1.-c)*(1.-heat(q.a)),atrails*front);else if(tlook>2.5)c*=1.-k*.93;else c=mix(c,q.rgb,k);a=max(a,k);}
if(aecho>0.)for(int i=8;i>=1;i--){float n=float(i);if(n>copies+.5)continue;float d=n*apart;vec4 q=past(uv,d+d1);if(w<.999)q=mix(past(uv,d+d2),q,w);
float k=smoothstep(.2,.65,q.a)*aecho*(1.-.75*(n-1.)/max(copies,1.))*front;
if(elook<.5)c=mix(c,q.rgb,k);else if(elook<1.5)c=1.-(1.-c)*(1.-q.rgb*k*.8);else if(elook<2.5)c*=1.-k*.8;else c=mix(c,hsv(n*.11+.02,.75,.2+lum(q.rgb)*1.1),k);a=max(a,k);}
if(edge>0.&&avanish>0.){float gx=texture(now,uv+vec2(px.x,0.)).a-texture(now,uv-vec2(px.x,0.)).a,gy=texture(now,uv+vec2(0.,px.y)).a-texture(now,uv-vec2(0.,px.y)).a;float k=smoothstep(.12,.5,length(vec2(gx,gy)))*edge*avanish;c=mix(c,vec3(1.),k);a=max(a,k);}
o=vec4(c,a);}`,
  // takes the figures apart
  frag: GLSL_PAST + `
uniform sampler2D pic,now,scene;uniform float kind,k,show,seed,aspect,n;uniform vec4 a[6],hub;uniform vec2 px;
float who(vec2 p){return p.x<0.||p.y<0.||p.x>1.||p.y>1.?0.:smoothstep(.3,.65,texture(now,p).a);}
vec3 person(vec2 p,vec3 c){float w=who(p);return w>0.?mix(c,texture(pic,p).rgb,w):c;}
vec3 room(vec2 p){float g=texture(now,p).a;for(int i=0;i<8;i++){float r=float(i)*.7854;vec2 q=vec2(cos(r),sin(r))*px;g=max(g,max(texture(now,p+q*2.).a,texture(now,p+q*5.).a*.9));}return mix(texture(pic,p).rgb,texture(scene,p).rgb,smoothstep(.04,.3,g));}
float die(vec2 p,float e){return mix(h1(vec3(p,floor(seed)+e)),h1(vec3(p,floor(seed)+1.+e)),smoothstep(.6,1.,fract(seed)));}
void main(){vec2 e=vec2(aspect,1.);vec4 s=texture(pic,uv);vec3 c=s.rgb;float me=who(uv);vec4 b=hub;vec2 m=b.xy+b.zw*.5;
if(kind<.5){float N=18.,i=floor(uv.y*N),d=(die(vec2(i,1.),0.)-.5)*2.;c=person(uv-vec2(d*k*.5/aspect,0.),room(uv));}
else if(kind<1.5){c=room(uv);vec2 g=vec2(12.*aspect,12.),id=floor(uv*g);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 j=id+vec2(x,y);float h=die(j,2.),z=(die(j,5.)-.5)*5.*k;vec2 fly=vec2(cos(h*6.283),sin(h*6.283))*k*1.9*(.3+.7*die(j,3.)),q=uv*g-j-.5-fly;q=mat2(cos(z),sin(z),-sin(z),cos(z))*q;if(max(abs(q.x),abs(q.y))<.5)c=person((j+.5+q)/g,c);}}
else if(kind<2.5){if(n>0.)for(int r=3;r>=0;r--){float h=(.16+.07*float(3-r))*(.5+k),w=max(.03,h*b.z*aspect/max(b.w,.05))/aspect*1.02,x=uv.x/w+float(r)*.5,y=(uv.y-(float(r)*.19-.03))/h;if(y<0.||y>1.)continue;vec2 l=vec2(fract(x),y);if(mod(floor(x),2.)>.5)l.x=1.-l.x;c=mix(c,c*.72,.25);c=person(b.xy+vec2(-.04,0.)*b.zw+l*b.zw*vec2(1.08,1.03),c);}}
else if(kind<3.5){float N=mix(140.,9.,sqrt(k));vec2 g=vec2(N*aspect,N),q=(floor(uv*g)+.5)/g;float w=who(q);vec2 j=.25/g;vec3 z=(texture(pic,q+j).rgb+texture(pic,q-j).rgb+texture(pic,q+vec2(j.x,-j.y)).rgb+texture(pic,q+vec2(-j.x,j.y)).rgb)*.25;c=mix(room(uv),z,step(.4,w));}
else if(kind<4.5){float R_=.06+.4*k;for(int i=0;i<9;i++){float g=float(i)*.69813+seed*.35;vec2 at=vec2(cos(g),sin(g))*R_,q=(uv-m)*e-at;q=mat2(sin(g),-cos(g),cos(g),sin(g))*q/.5;vec2 l=m+q/e;vec2 z=abs(l-m)/b.zw;if(max(z.x,z.y)<.56)c=mix(c,texture(pic,l).rgb,who(l)*(1.-me));}}
else if(kind<5.5){vec2 q=(uv-m)*e;float d=length(q),z=exp(-d*2.2),g=z*k*4.*sin(seed*.8);q=mat2(cos(g),sin(g),-sin(g),cos(g))*q*(1.-.5*k*exp(-d*d*5.));q=m+q/e;q=1.-abs(1.-mod(q,2.));c=mix(room(q),s.rgb,me);}
else if(kind<6.5){vec2 q=vec2(1.-uv.x,uv.y);c=person(q,s.rgb);c=mix(s.rgb,c,k);}
else{for(int i=4;i>=1;i--){float d=float(i)*(.3+k*1.6);if(d>have*every*.95)continue;vec4 q=past(uv,d);c=mix(c,q.rgb,smoothstep(.3,.65,q.a)*(1.-me));}}
o=vec4(mix(s.rgb,c,show),s.a);}`,
  height: `uniform sampler2D pic,mask,flow;uniform float aspect;void main(){o=vec4(lum(texture(pic,uv).rgb),texture(mask,uv).r,min(1.,length(texture(flow,uv).rg*vec2(aspect,1.))*1.2),1.);}`,
  blur: `uniform sampler2D pic;uniform vec2 dir;uniform float lod;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);s+=textureLod(pic,uv+dir*float(i),lod)*g;w+=g;}o=s/w;}`,
  relief: `uniform sampler2D pic,height;uniform float lines,rise,from,soft,thick,ink,much;uniform vec2 px;
float up(float x,float y){vec3 h=textureLod(height,vec2(x,y),soft).rgb;return (from<.5?h.r:from<1.5?smoothstep(0.,1.,h.g):h.b)*rise*smoothstep(0.,.04,x)*smoothstep(1.,.96,x);}
void main(){vec3 c=texture(pic,uv).rgb,g=vec3(0.);float top=max(rise,0.),low=min(rise,0.),first=floor((uv.y-top)*lines)-1.,last=ceil((uv.y-low)*lines)+1.,w=thick*px.y;bool hid=false;
for(int i=0;i<64;i++){float n=first+float(i);if(n>last||hid)break;float y=(n+.5)/lines;if(y<0.||y>1.)continue;float h=y+up(uv.x,y),sl=(up(uv.x+px.x,y)-up(uv.x-px.x,y))/(2.*px.x)*px.x/px.y,d=abs(uv.y-h)/sqrt(1.+sl*sl);float k=1.-smoothstep(w*.5,w*.5+px.y*1.2,d);
if(k>0.||uv.y<h){vec3 z=texture(pic,vec2(uv.x,y)).rgb;g=(ink<.5?vec3(.25+.85*lum(z)):ink<1.5?z*1.5+.03:vec3(1.,.44,.26)*(.3+lum(z)))*k;hid=true;}}
o=vec4(mix(c,min(g,1.),much),texture(pic,uv).a);}`,
  half: `uniform sampler2D pic;uniform vec2 off;void main(){o=texture(pic,uv+off);}`, // two neighbours in one: values on their way through the sorting no longer show as a comb
  sort: `uniform sampler2D prev,pic,mask;uniform float axis,level,where,parity,renew,tick,first,fresh;
float key(vec4 c,ivec2 p,ivec2 m){float ok=where<.5?1.:texelFetch(mask,p*textureSize(mask,0)/m,0).r;if(where>1.5)ok=1.-ok;return ok>.4?lum(c.rgb):-1.;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(prev,0);vec4 a=texelFetch(prev,p,0);if(fresh>.5){vec4 n=texture(pic,uv);int q=axis<1.5?p.x:p.y;float d=h1(vec3(float(q/3),tick,2.));o=first>.5||d<renew?n:a;return;}
ivec2 s=axis<1.5?ivec2(0,1):ivec2(1,0);int c=axis<1.5?p.y:p.x,lim=axis<1.5?m.y:m.x;bool lo=((c+int(parity))&1)==0;ivec2 q=p+(lo?s:-s);int qc=lo?c+1:c-1;if(qc<0||qc>=lim){o=a;return;}vec4 b=texelFetch(prev,q,0);
float ka=key(a,p,m),kb=key(b,q,m);if(ka<level||kb<level){o=a;return;}bool up=axis<.5||axis>2.5;float l=lo?ka:kb,h=lo?kb:ka;bool swap_=up?l<h:l>h;o=swap_?b:a;}`,
  // Gray-Scott: two substances, one feeds on the other
  react: `uniform sampler2D prev,height,near;uniform vec2 px;uniform float feed,kill,from,scale,first,seed;void main(){vec2 c=texture(prev,uv).rg,e=px*scale;if(first>.5)c=vec2(1.,0.);
vec2 l=-c;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;l+=texture(prev,uv+vec2(x,y)*e).rg*(x==0||y==0?.2:.05);}
vec3 h=texture(height,uv).rgb,n=texture(near,uv).rgb;float s=from<.5?h.g:from<1.5?h.b:smoothstep(.55,.9,h.r),m=from<.5?n.g:from<1.5?n.b*1.5:smoothstep(.35,.7,n.r),r=c.r*c.g*c.g;
float away=1.-smoothstep(.01,.12,m);c+=vec2(l.r-r+feed*(1.-c.r),l.g*.5+r-(kill+feed+away*.012)*c.g);float drop=step(0.,seed)*step(.985,h1(vec3(floor(uv/px/5.),seed)))*smoothstep(.4,.8,s);c.g+=drop*.25;o=vec4(clamp(c,0.,1.),0.,1.);}`,
  reacted: `uniform sampler2D pic,react;uniform float look,much;uniform vec2 px;float v(vec2 p){return smoothstep(.1,.3,texture(react,p).g);}
void main(){vec4 s=texture(pic,uv);float b=v(uv);vec3 c=s.rgb,z;if(look<.5)z=mix(c,c*.04,b);else if(look<1.5)z=c*b;else if(look<2.5){vec2 g=vec2(v(uv+vec2(px.x,0.))-v(uv-vec2(px.x,0.)),v(uv+vec2(0.,px.y))-v(uv-vec2(0.,px.y)));z=clamp(c*(1.-.25*b)+dot(g,vec2(-.55,.55)),0.,1.);}else z=vec3(b*.94);o=vec4(mix(c,z,much),s.a);}`,
  // the movement field drawn by smearing noise along it
  lines: `uniform sampler2D pic,flow;uniform float span_,grain,ink,under,much,t,aspect;uniform vec2 px;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(vec3(i,1.)),h1(vec3(i+vec2(1.,0.),1.)),f.x),mix(h1(vec3(i+vec2(0.,1.),1.)),h1(vec3(i+1.,1.)),f.x),f.y);}
void main(){vec4 s=texture(pic,uv);vec2 v=texture(flow,uv).rg;float sp=length(v*vec2(aspect,1.)),sum=0.,w=0.;
if(sp>.01){for(int d=0;d<2;d++){vec2 p=uv;float sg=d==0?1.:-1.;for(int i=0;i<18;i++){vec2 q=texture(flow,p).rg;float l=length(q*vec2(aspect,1.));if(l<.004)break;p+=sg*q/l*.0032*span_;float at=sg*float(i)/18.,k=.55+.45*cos(6.283*(at*1.5-t*1.2));k*=1.-abs(at);sum+=n2(p/px/grain)*k;w+=k;}}sum/=max(w,.01);}
float k=smoothstep(.48,.62,sum)*smoothstep(.02,.16,sp);vec3 z=ink<.5?vec3(1.):ink<1.5?min(s.rgb*1.6+.06,1.):hsv(atan(v.y,v.x)/6.283+.5,.7,1.);o=vec4(mix(s.rgb,s.rgb*under*(1.-k)+z*k,much),s.a);}`,
  // few tones: each cell of the screen takes the light of its middle
  dither: `uniform sampler2D pic;uniform float kind,size,levels,punch,ink,much;uniform vec2 px;
float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}float b8(vec2 a){return b2(a*.25)*.0625+b2(a*.5)*.25+b2(a);}
float con(float x){return clamp((x-.5)*(1.+punch*2.5)+.5+punch*.06,0.,1.);}
void main(){float z=kind<.5?size:max(4.,size*(kind>2.5?2.:1.5));vec2 g=gl_FragCoord.xy/z;if(kind>.5&&kind<1.5)g=mat2(.7071,-.7071,.7071,.7071)*g;vec2 i=floor(g),f=fract(g)-.5,m=i+.5;if(kind>1.5&&kind<2.5)m.x=g.x;if(kind>.5&&kind<1.5)m=mat2(.7071,.7071,-.7071,.7071)*m;
vec2 w=m*z*px;vec3 c=textureLod(pic,clamp(w,0.,1.),0.).rgb;float e=1./max(1.,z),l=con(lum(c)),n=levels-1.,k;vec3 s;
if(kind<.5){float d=b8(i)+.008;s=ink>.5&&ink<1.5?floor(vec3(con(c.r),con(c.g),con(c.b))*n+d)/n:vec3(floor(l*n+d)/n);if(ink>1.5)s=mix(vec3(.93,.91,.87),vec3(.06),1.-s);o=vec4(mix(texture(pic,uv).rgb,clamp(s,0.,1.),much),texture(pic,uv).a);return;}
l=mix(l,floor(l*n+.5)/n,step(levels,7.5));
if(kind<1.5){float r=(ink>1.5?1.-l:l);r=sqrt(r)*.72;k=1.-smoothstep(r-e,r+e,length(f));}
else if(kind<2.5){float r=(ink>1.5?1.-l:l)*.5;k=(1.-smoothstep(r-e,r+e,abs(f.y)))*step(.02,r);}
else{float q=ink>1.5?1.-l:l,t_=.07+.09*q,b=step(.5,q);vec2 h=vec2(.25,.36);float zero=abs((length(f/h)-.85)*.27)-t_,one=max(abs(f.x)-t_,abs(f.y)-.36);k=(1.-smoothstep(-e,e,mix(zero,one,b)))*smoothstep(.04,.2,q)*(ink>1.5?1.:mix(.35,1.,q));}
s=ink<.5?vec3(.95)*k:ink<1.5?c/max(.25,lum(c))*.8*k*(.5+.5*l):mix(vec3(.93,.91,.87),vec3(.06),k);o=vec4(mix(texture(pic,uv).rgb,min(s,1.),much),texture(pic,uv).a);}`,
  slices: `uniform sampler2D pic;uniform float axis,many,far,ph,vary,much;uniform vec2 px;
float move(float i,float s){return (vn(vec3(i*3.71,s,ph))-.5)*2.;}
float cell(float x,out float e){float y=x*many;y+=vary*.42*sin(y*2.1+1.3)+vary*.3*sin(y*.77);e=fract(y);return floor(y);}
void main(){vec2 u=uv;float e;if(axis<.5||axis>1.5){float i=cell(u.x,e);u.y+=move(i,1.)*far*much;}if(axis>.5){float i=cell(u.y,e);u.x+=move(i,5.)*far*much;}u=1.-abs(1.-mod(u,2.));o=texture(pic,u);}`,
  displace: `uniform sampler2D pic,height,flow,bus;uniform float by,far,scale,ph,split,much,aspect;
void main(){vec2 d;if(by<.5)d=vec2(fbm(vec3(uv*vec2(aspect,1.)*scale,ph),3),fbm(vec3(uv*vec2(aspect,1.)*scale+7.3,ph),3))*2.-1.;
else if(by>1.5&&by<2.5)d=-texture(flow,uv).rg*1.6;else{vec2 e=vec2(.006,0.);vec4 q;if(by<1.5)d=vec2(textureLod(height,uv+e.xy,2.).r-textureLod(height,uv-e.xy,2.).r,textureLod(height,uv+e.yx,2.).r-textureLod(height,uv-e.yx,2.).r)*4.+vec2(0.,textureLod(height,uv,2.).r-.5);else d=texture(bus,uv).rg*2.-1.;}
d*=far*much/vec2(aspect,1.);vec2 a=uv+d*(1.+split),b=uv+d,c=uv+d*(1.-split);a=1.-abs(1.-mod(a,2.));b=1.-abs(1.-mod(b,2.));c=1.-abs(1.-mod(c,2.));vec4 m=texture(pic,b);o=vec4(texture(pic,a).r,m.g,texture(pic,c).b,m.a);}`,
  blocks: GLSL_PAST + `
uniform sampler2D pic;uniform float blocks,size,steps,tint,old,on,aspect,memory;
void main(){vec4 c=texture(pic,uv);float al=c.a;vec2 n=floor(vec2(aspect,1.)*mix(40.,5.,size)),id=floor(uv*n),big=floor(id/3.);float far=h1(vec3(big,7.))<.4?1.:0.;vec2 cell=far>.5?big*3.+1.:id;
float e=floor(steps+h1(vec3(cell,3.)));vec3 q=vec3(cell,e);vec2 mid=(cell+.5)/n;float who=max(texture(pic,clamp(mid,0.,1.)).a,max(texture(pic,mid+vec2(.3)/n).a,texture(pic,mid-vec2(.3)/n).a)),ok=on<.5?1.:on<1.5?smoothstep(.12,.3,who):1.-smoothstep(.12,.3,who);
if(h1(q)<blocks*.85*ok){vec2 j=vec2(h1(q+11.)-.5,h1(q+23.)-.5);j=h1(q+5.)<.55?vec2(j.x,0.):j;vec2 s=clamp(uv+floor(j*n*(.2+.8*blocks))/n,0.,1.);c=h1(q+31.)<old?past(s,h1(q+41.)*memory):texture(pic,s);
float y=lum(c.rgb),u=(c.b-y)*.564,v=(c.r-y)*.713;if(h1(q+51.)<tint*.45){u=-u*1.6;v=-v*1.6;}if(h1(q+61.)<tint){u+=(h1(q+71.)-.5)*tint*.7;v+=(h1(q+81.)-.5)*tint*.7;}c.rgb=clamp(vec3(y+v*1.402,y-u*.344-v*.714,y+u*1.772),0.,1.);}o=vec4(c.rgb,al);}`,
  // keeps the effects inside the masks that are meant for them, and lets input B through where its masks are open
  within: `uniform sampler2D pic,cam,bus,veil;uniform float usefx,useb;void main(){vec4 s=texture(pic,uv),v=texture(veil,uv);vec3 c=s.rgb;if(usefx>.5)c=mix(texture(cam,uv).rgb,c,v.g);if(useb>.5)c=mix(c,texture(bus,uv).rgb,v.b);o=vec4(c,s.a);}`,
  // limits one effect to a part of the picture: figures, surroundings, movement, bright or dark parts
  only: `uniform sampler2D pic,was,mask,flow;uniform float where,aspect;void main(){vec4 a=texture(was,uv),c=texture(pic,uv);float m=smoothstep(.25,.6,texture(mask,uv).r),l=lum(a.rgb),k=where<1.5?m:where<2.5?1.-m:where<3.5?smoothstep(.02,.14,length(texture(flow,uv).rg*vec2(aspect,1.))):where<4.5?smoothstep(.42,.62,l):1.-smoothstep(.3,.5,l);o=vec4(mix(a.rgb,c.rgb,k),c.a);}`,
  base: `uniform sampler2D pic;uniform float base;void main(){vec4 s=texture(pic,uv);o=vec4(s.rgb*base,s.a);}`,
  heat: `uniform sampler2D prev,mask,flow;uniform float dt,keep,of,aspect;void main(){float h=texture(prev,uv).r,m=of<.5?smoothstep(.3,.7,texture(mask,uv).r):smoothstep(.05,.4,length(texture(flow,uv).rg*vec2(aspect,1.)));o=vec4(h*keep+m*dt,0.,0.,1.);}`,
  heated: `uniform sampler2D pic,heat;uniform float look,much,ref;vec3 thermal(float v){return v<.25?mix(vec3(0.,0.,.05),vec3(.25,.03,.45),v*4.):v<.5?mix(vec3(.25,.03,.45),vec3(.85,.2,.25),v*4.-1.):v<.75?mix(vec3(.85,.2,.25),vec3(1.,.65,.15),v*4.-2.):mix(vec3(1.,.65,.15),vec3(1.,.98,.85),v*4.-3.);}
void main(){vec4 s=texture(pic,uv);float h=1.-exp(-texture(heat,uv).r/ref);vec3 z;float k=smoothstep(0.,.12,h)*much;if(look<.5){z=thermal(h);k*=.45+.45*h;}else if(look<1.5){z=vec3(1.);k=h*much*.85;}else{float g=h*12.,d=abs(fract(g-.5)-.5)/max(fwidth(g),1e-4);z=vec3(1.);k=(1.-smoothstep(.6,1.6,d))*much*step(.02,h);}o=vec4(mix(s.rgb,z,k),s.a);}`,
  contour: `uniform sampler2D pic,near;uniform float of,many,run,thick,colour,much;void main(){vec4 s=texture(pic,uv);vec3 n=texture(near,uv).rgb;float f=of<.5?n.g:of<1.5?n.r:sqrt(n.b),g=f*many*(of<.5?1.15:1.)-run,w=max(fwidth(f*many),1e-5),d=abs(fract(g-.5)-.5)/w,k=(1.-smoothstep(thick*.5,thick*.5+1.,d))*smoothstep(.0015,.012,w)*(of>.5&&of<1.5?1.:smoothstep(.01,.05,f));vec3 z=colour<.5?vec3(1.):colour<1.5?vec3(1.,.44,.26):colour<2.5?min(s.rgb*1.7+.08,1.):hsv(.66-f*.66,.75,1.);o=vec4(mix(s.rgb,z,min(k,1.)*much),s.a);}`,
  // one mask layer
  veil: `uniform sampler2D img,mask,height,heat,react;uniform float kind,scale,ph,level,soft,angle,stretch,invert,aspect,seed,hasimg,ref,place,reach,turned;uniform vec2 off,imgfit,mid;
// how far a point lies inside the clear area: 0 at the edge of the picture, 1 where the mask has ended
float inner(){vec2 h=vec2(aspect,1.)*.5,p=(uv-.5-mid)*vec2(aspect,1.);float s=min(h.x,h.y);vec2 q=(h-abs(p))/s;float e=place<1.5?-log(exp(-7.*q.x)+exp(-7.*q.y))/7.:place<2.5?length(p)/s*.9:place<3.5?(h.y-p.y)/s:place<4.5?(h.y+p.y)/s:place<5.5?(h.x+p.x)/s:place<6.5?(h.x-p.x)/s:length(max(q,0.))*.8;return smoothstep(0.,1.,e/max(reach,.01));}
float cells(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),q=g+vec3(h1(i+g),h1(i+g+31.7),h1(i+g+57.3))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void main(){vec2 p=(uv-.5)*vec2(aspect,1.);float s=sin(angle),c=cos(angle);vec2 r=mat2(c,-s,s,c)*p;r.y/=stretch;vec2 q=(r*scale+seed*vec2(3.1,5.7));float v=0.;
if(kind<.5){vec3 z=vec3(q-vec2(0.,ph),ph*.35);vec2 w=vec2(fbm(z+vec3(1.7,9.2,0.),4),fbm(z+vec3(8.3,2.8,0.),4))*2.-1.;w=vec2(fbm(z+vec3(w*1.3,2.),4),fbm(z+vec3(w*1.3,6.),4))*2.-1.;v=fbm(z+vec3(w*1.5,0.),5);}
else if(kind<1.5)v=fbm(vec3(q-vec2(ph*.4,0.),ph*.3),5);else if(kind<2.5)v=1.-cells(vec3(q,ph*.5));
else if(kind<3.5)v=h1(vec3(floor((uv-.5)*vec2(aspect,1.)*scale*24.),floor(ph*8.)+seed));
else if(kind<4.5)v=.5+.5*sin(6.283*(q.y-ph*.5)+2.5*(fbm(vec3(q*.7,ph*.2),3)-.5));else if(kind<5.5){vec3 z=vec3(q,ph*.25);float a=fbm(z,3)*6.283*2.;v=.5+.5*sin(a+q.x*1.5+ph*.6+3.*fbm(z+4.,3));}
else if(kind<6.5)v=clamp(r.y*scale*.5+.5-off.y,0.,1.);else if(kind<7.5)v=clamp(1.-length(vec2(p.x-off.x,p.y-off.y)/vec2(1.,1./max(stretch,.01)))*scale*.5,0.,1.);
else if(kind<8.5){vec2 e=(uv-.5-off)*imgfit/max(scale,.05);float a=angle;e*=vec2(aspect,1.);e=mat2(cos(a),-sin(a),sin(a),cos(a))*e;e/=vec2(aspect,1.);e+=.5;vec4 k=texture(img,e);v=e.x<0.||e.y<0.||e.x>1.||e.y>1.?0.:lum(k.rgb)*k.a;if(hasimg<.5)v=1.;}
else if(kind<9.5)v=texture(img,uv).r;
else if(kind<10.5)v=texture(mask,uv).r;else if(kind<11.5)v=texture(height,uv).r;else if(kind<12.5)v=texture(height,uv).b;else if(kind<13.5)v=1.-exp(-texture(heat,uv).r/ref);else v=smoothstep(.1,.3,texture(react,uv).g);
float u=place>.5?inner():0.;bool noisy=kind<5.5;if(place>.5&&noisy)v+=mix(-.22,level+soft*.5+.01,u);if(kind<8.5||kind>10.5)v=smoothstep(level-soft*.5-.002,level+soft*.5+.002,v);if(kind>8.5&&kind<9.5)v=clamp(v,0.,1.);if(kind>9.5&&kind<10.5)v=smoothstep(max(0.,.5-soft*.5-.05),min(1.,.5+soft*.5+.05),v);if(place>.5){if(!noisy)v=turned>.5?v*(1.-u):max(v,u);else if(turned>.5)v=1.-v;}o=vec4(invert>.5?1.-v:v);}`,
// how a layer joins the ones above. Worked out on what the layers put there (the hidden part, or for effects and input B the shown part), so that a choice changes only what lies under this layer
  stack: `uniform sampler2D prev,veil;uniform float op,much,chan,start,first;void main(){vec4 p=texture(prev,uv);if(start>.5){o=vec4(1.);return;}float v=texture(veil,uv).r;int i=int(chan);bool shown=i==1||i==2;float c=(shown?v:1.-v)*much,a=first>.5?0.:shown?p[i]:1.-p[i],b;if(first>.5)b=c;else if(op<.5)b=a+c-a*c;else if(op<1.5)b=a*(1.-c);else if(op<2.5)b=a+c-2.*a*c;else b=a*mix(1.,shown?v:1.-v,much);p[i]=shown?b:1.-b;o=p;}`,
  grade: `uniform sampler2D pic,blurred;uniform vec2 px;uniform float exposure,brightness,contrast,gamma,black,white,saturation,hue_,temp,tint,invert,sharpen,blur,glow,glowfrom,aberration,vignette,grain,map,amap,repeat,levels,akey,level,soft,raster,t,aspect;uniform vec4 low,high;
vec3 ramp(float v){if(map<.5)return mix(low.rgb,high.rgb,v);
if(map<1.5)return v<.25?mix(vec3(0.,0.,.06),vec3(.27,.02,.46),v*4.):v<.5?mix(vec3(.27,.02,.46),vec3(.86,.2,.24),v*4.-1.):v<.75?mix(vec3(.86,.2,.24),vec3(1.,.66,.14),v*4.-2.):mix(vec3(1.,.66,.14),vec3(1.,.99,.88),v*4.-3.);
if(map<2.5)return mix(mix(vec3(.02,.05,.12),vec3(.75,.08,.28),smoothstep(0.,.55,v)),vec3(1.,.88,.84),smoothstep(.45,1.,v));if(map<3.5)return vec3(.03,.06,.03)+vec3(.45,1.,.42)*pow(v,1.25);if(map<4.5)return mix(vec3(.02,.09,.24),vec3(.93,.96,.95),pow(v,1.1));
return v<.5?mix(vec3(.01,.03,.1),vec3(.02,.4,.52),v*2.):mix(vec3(.02,.4,.52),vec3(.95,.93,.78),v*2.-1.);}
vec3 src(vec2 p){return blur>0.?mix(texture(pic,p).rgb,texture(blurred,p).rgb,min(1.,blur*5.)):texture(pic,p).rgb;}
void main(){vec2 d=uv-.5;vec3 c=src(uv);if(aberration>0.){vec2 e=d*dot(d,d)*aberration*.14;c.r=src(uv+e).r;c.b=src(uv-e).b;}
if(sharpen>0.){vec3 n=vec3(0.);for(int i=0;i<4;i++){vec2 e=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);n+=texture(pic,uv+e*px*1.3).rgb;}c+=(texture(pic,uv).rgb-n*.25)*sharpen*1.5;}
if(glow>0.){vec3 g=max(textureLod(pic,uv,0.).rgb*0.+texture(blurred,uv).rgb-glowfrom*.6,0.);c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(g*glow*2.6,0.,1.));}
c=clamp((c-black)/max(.02,white-black),0.,1.);c*=exp2(exposure);c=(c-.5)*(contrast>0.?1.+contrast*3.:1.+contrast*.9)+.5+brightness*.6;c=pow(clamp(c,0.,1.),vec3(1./gamma));
c*=vec3(1.+temp*.35-tint*.1,1.+tint*.2,1.-temp*.35-tint*.1);float l=lum(c);c=mix(vec3(l),c,saturation);if(hue_!=0.)c=hue(c,hue_*PI/180.);c=clamp(c,0.,1.);
if(amap>0.){float v=lum(c);if(levels>=1.5)v=floor(min(v,.9999)*levels)/(levels-1.);if(repeat>1.5)v=1.-abs(1.-2.*fract(v*repeat*.5));c=mix(c,ramp(clamp(v,0.,1.)),amap);}
if(akey>0.){float v=lum(c),b=0.;vec2 p=gl_FragCoord.xy;if(raster>.5&&raster<1.5){ivec2 q=ivec2(p/2.)&7;int m=0;for(int k=0;k<3;k++){int a=(q.x>>(2-k))&1,e=(q.y>>(2-k))&1;m|=((a^e)<<(2*k+1))|(e<<(2*k));}b=(float(m)+.5)/64.-.5;}else if(raster>1.5)b=fract(52.9829189*fract(dot(floor(p/1.5),vec2(.06711056,.00583715))))-.5;float e=raster>.5?.02:soft*.5+.003;c=mix(c,vec3(smoothstep(level-e,level+e,v+b*(raster>.5?.9:0.))),akey);}
if(invert>0.)c=mix(c,1.-c,invert);if(vignette>0.)c*=1.-vignette*smoothstep(.2,.85,length(d*vec2(min(aspect,1.4),1.)));if(grain>0.)c+=(h1(vec3(floor(gl_FragCoord.xy/1.4),mod(t*24.,91.)))-.5)*grain*.22;o=vec4(clamp(c,0.,1.),1.);}`,
  out: `uniform sampler2D pic,veil;uniform float use;void main(){o=vec4(texture(pic,uv).rgb*(use>.5?texture(veil,uv).r:1.),1.);}`,
  final: `uniform sampler2D pic,guard;uniform float t,limiter;void main(){vec3 c=texture(pic,uv).rgb;if(limiter>.5){vec2 g=texture(guard,vec2(.5)).rg;c*=clamp((g.r+.004)/(g.g+.004),0.,1.8);}o=vec4(c+(h1(vec3(gl_FragCoord.xy,fract(t)*97.))-.5)/255.,1.);}`,
  view: `uniform sampler2D pic,mask;uniform float show,chan;void main(){vec3 c=texture(pic,uv).rgb;if(show>.5){float v=texture(mask,uv)[int(chan)];c=mix(vec3(lum(c))*.16+vec3(.05,.022,.012),c,v);}o=vec4(c,1.);}`,
  stats: `uniform sampler2D flow,mask,height;void main(){vec2 v=texture(flow,uv).rg/3.;v=sign(v)*sqrt(abs(v))*.5+.5;vec3 h=texture(height,uv).rgb;float e=abs(h.r-texture(height,uv+vec2(.008,0.)).r)+abs(h.r-texture(height,uv+vec2(0.,.012)).r);o=vec4(v,clamp(e*6.,0.,.498)+(texture(mask,uv).r>.45?.502:0.),h.r);}`
};
// the output: surfaces of the mapping, drawn as bent grids
const MAP_VERTEX = `#version 300 es
layout(location=0) in vec3 at;layout(location=1) in vec2 st;out vec2 uv;void main(){uv=st;gl_Position=vec4(at.xy,0.,at.z);}`;
const MAP_PIXEL = `uniform sampler2D pic,veil;uniform vec4 crop,edges,tone;uniform vec2 flip,size;uniform float shape,many,feather,gammae,opacity,card,useveil,bright,contrast,multiply,spin;uniform vec4 pts[16];
vec2 pt(int i){vec4 q=pts[i/2];return (i&1)==0?q.xy:q.zw;}
float poly(vec2 p){int n=int(many);float d=1e9,s=1.;for(int i=0,j=n-1;i<n;j=i,i++){vec2 a=pt(i)*size,b=pt(j)*size,e=b-a,w=p-a,q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.);d=min(d,dot(q,q));bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||!any(c))s*=-1.;}return s*sqrt(d);}
void main(){vec2 p=uv*size;float d;if(shape<.5){vec2 q=abs(uv-.5)*size-.5*size;d=max(q.x,q.y);}else if(shape<1.5){vec2 q=(uv-.5)*2.;float l=length(q);d=(l-1.)*.5*min(size.x,size.y);}else d=poly(p);
float w=max(fwidth(d),1e-5),a=feather>0.?smoothstep(0.,feather,-d):clamp(.5-d/w,0.,1.);
vec4 e=vec4(uv.x,1.-uv.x,1.-uv.y,uv.y);for(int i=0;i<4;i++)if(edges[i]>0.)a*=pow(smoothstep(0.,1.,clamp(e[i]/edges[i],0.,1.)),gammae);
vec2 q=uv;if(flip.x>.5)q.x=1.-q.x;if(flip.y>.5)q.y=1.-q.y;if(spin>2.5)q=vec2(1.-q.y,q.x);else if(spin>1.5)q=1.-q;else if(spin>.5)q=vec2(q.y,1.-q.x);q=crop.xy+q*crop.zw;vec3 c=texture(pic,q).rgb;
if(card>.5){vec2 g=abs(fract(uv*8.-.5)-.5)/fwidth(uv*8.);float l=1.-min(min(g.x,g.y),1.);vec2 k=floor(uv*8.);c=mix(mod(k.x+k.y,2.)<.5?vec3(.1):vec3(.2),vec3(1.),l);float r=abs(length((uv-.5)*size)-.4*min(size.x,size.y))/fwidth(length((uv-.5)*size));c=mix(c,vec3(1.,.44,.26),1.-smoothstep(.8,1.8,r));if(d>-.012*max(size.x,size.y)*.5)c=vec3(1.);c=mix(c,tone.rgb,.15);}
c=clamp(((c-.5)*contrast+.5)*bright,0.,1.)*tone.rgb;a*=opacity;o=multiply>.5?vec4(mix(vec3(1.),c,a),1.):vec4(c*a,a);}`;
// one projector: its part of the whole, soft where others overlap. The light of a screen grows with a power of the signal, so the fade is bent by the same power
const BEAM_PIXEL = `uniform sampler2D pic;uniform vec4 crop,edges,tone;uniform float gammae,bright,lift,card,seen,aspect,number;
void main(){vec4 e=vec4(uv.x,1.-uv.x,1.-uv.y,uv.y);float w=1.,shared=0.;for(int i=0;i<4;i++)if(edges[i]>0.){w*=smoothstep(0.,1.,clamp(e[i]/edges[i],0.,1.));if(e[i]<edges[i])shared=1.;}
vec2 q=crop.xy+uv*crop.zw;vec3 c=texture(pic,q).rgb;
if(card>.5&&card<1.5){vec2 p=vec2((q.x-.5)*aspect,q.y-.5)*10.,g=abs(fract(p)-.5),f=fwidth(p);float l=1.-smoothstep(.6,1.6,min((.5-g.x)/f.x,(.5-g.y)/f.y)),r=length(p),z=1.-smoothstep(.8,2.,abs(r-4.)/fwidth(r));vec3 k=mod(number,3.)<.5?vec3(1.,.44,.26):mod(number,3.)<1.5?vec3(.3,.75,1.):vec3(.6,1.,.45);c=mix(vec3(.06),k,l);c=mix(c,vec3(1.),z);vec2 b=min(uv,1.-uv)/fwidth(uv);if(min(b.x,b.y)<3.)c=vec3(1.);}
else if(card>1.5)c=vec3(.6);
c*=tone.rgb*bright*pow(w,1./gammae);float k=lift*(1.-shared);c=k+c*(1.-k);o=vec4(c*seen,1.);}`;
// light lines: each piece of a line is a small rectangle; the brightest piece wins where they meet
const LINE_VERTEX = `#version 300 es
layout(location=2) in vec4 ends;layout(location=3) in vec2 span;uniform vec2 scale;uniform float thick,glow;out vec2 uv,at;flat out vec4 e;flat out vec2 sp;
void main(){vec2 k=vec2[6](vec2(0.,-1.),vec2(1.,-1.),vec2(0.,1.),vec2(1.,-1.),vec2(1.,1.),vec2(0.,1.))[gl_VertexID],d=ends.zw-ends.xy;float l=length(d),r=thick*.5+glow*.11+.004;d=l>1e-6?d/l:vec2(1.,0.);at=mix(ends.xy-d*r,ends.zw+d*r,k.x)+vec2(-d.y,d.x)*r*k.y;e=ends;sp=span;uv=at*scale;gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,0.,1.);}`;
const LINE_PIXEL = `in vec2 at;flat in vec4 e;flat in vec2 sp;uniform float light,way,ring,all,thick,glow,len,rest,bright,env,q,runs[8];uniform vec4 c0,c1;
void main(){vec2 d=e.zw-e.xy,w=at-e.xy;float k=clamp(dot(w,d)/max(dot(d,d),1e-9),0.,1.),r=length(w-d*k),s=mix(sp.x,sp.y,k),L=all;if(way>1.5){s=abs(s*2.-1.);L*=.5;}else if(way>.5)s=1.-s;
float i=0.,soft=.012/max(L,.05);if(light<.5)i=env;else if(light<1.5){for(int n=0;n<8;n++){float h=runs[n];if(h<-1.)continue;float b=h-s;if(ring>.5)b=fract(b);if(b>-soft&&b<len)i=max(i,smoothstep(-soft,0.,b)*pow(1.-max(b,0.)/len,1.6));}}
else if(light<2.5){for(int n=0;n<8;n++){float h=runs[n];if(h<-1.)continue;float f=h/.55;i=max(i,(1.-smoothstep(f-soft,f,s*(1.+soft)))*(1.-smoothstep(.72,1.,h)));}}
else if(light<3.5){float p=max(len*.3,.012),n=max(1.,floor(L/p+.5)),f=abs(fract(s*n-q*n*.25)-.5),a=.06;i=env*(1.-smoothstep(.25-a,.25+a,f));}
else if(light<4.5){for(int n=0;n<8;n++){float h=runs[n];if(h>-1.)i=max(i,.5-.5*cos(h*6.28318));}}
else if(light>5.5){float u=q*.9+17.,f=fract(u);i=env*mix(h1(vec3(mod(floor(u),4096.),L,3.)),h1(vec3(mod(floor(u)+1.,4096.),L,3.)),f*f*(3.-2.*f))*(.55+.9*vn(vec3(s*max(2.,L*5.),q*.5,L)));i=min(i,1.);}
else{float n=L*42.,c=floor(s*n),f=abs(fract(s*n)-.5)*2.,z=h1(vec3(c,3.,floor(q*1.5+h1(vec3(c,1.,2.))))),p=fract(q*1.5+h1(vec3(c,1.,2.)));i=env*step(1.-len*.8,z)*pow(sin(p*3.14159),2.)*(1.-f*f);}
i=max(i,rest)*bright;float a=fwidth(r)*.8+1e-5,hf=thick*.5,core=1.-smoothstep(hf-a,hf+a,r),g=glow>0.?pow(1.-clamp((r-hf)/(glow*.11),0.,1.),3.)*.75*min(1.,glow*2.):0.;
o=vec4(mix(c1.rgb,c0.rgb,clamp(i*1.2,0.,1.))*core*i+c1.rgb*g*i*(1.-core*.5),1.);}`;
const SHINE_PIXEL = `uniform sampler2D pic;void main(){o=vec4(texture(pic,uv).rgb,0.);}`;
const VEIL_PIXEL = `uniform sampler2D veil;void main(){o=vec4(vec3(texture(veil,uv).a),1.);}`;

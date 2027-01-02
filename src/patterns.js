// The generators: pictures made by calculation alone. One shader, 20 kinds. Every kind gives a value 0..1 that is then coloured.
// scale: how many, a and b: shape (their names depend on the kind, see GENERATORS), warp: bends the space, form: the wave behind it, drive: how much a picture (camera, figures, movement) decides
const GEN_GLSL = `uniform sampler2D from,rows,under;uniform float op,much, kind,t,aspect,scale,a,b,warp,form,drive,seed,angle,soft,steps;uniform vec4 k0,k1,k2;uniform float c,d,corner,spike,teeth,rough,tear,hard,bands;
// Stray: one random value after the other, every second one from the other half, so that it always travels; smooth in between
float stray(float i){float h=h1(vec3(mod(i,4096.),seed,11.)),g=h1(vec3(floor(i*.5),seed,12.));return mod(i+step(.5,g),2.)<.5?h*.5:.5+h*.5;}
float wave(float x){float f=fract(x);return form<.5?.5-.5*cos(6.28318*x):form<1.5?smoothstep(0.,.06,f)*(1.-smoothstep(.5,.56,f)):form<2.5?1.-abs(2.*f-1.):form<3.5?f*(1.-smoothstep(.94,1.,f)):form<4.5?vn(vec3(x*2.,seed,3.)):mix(stray(floor(x)),stray(floor(x)+1.),f*f*f*(f*(f*6.-15.)+10.));}
float aa(float d){float w=fwidth(d)*.75+soft*.1+1e-4;return 1.-smoothstep(-w,w,d);}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
// how far from the middle: round at corner 0, a diamond and then a thorny star below, a square above
float len(vec2 p){if(corner==0.)return length(p);vec2 q=abs(p)+1e-5;float k=corner<0.?mix(2.,.5,-corner):2.+10.*corner*corner;float m=max(q.x,q.y);q/=m;return m*pow(pow(q.x,k)+pow(q.y,k),1./k);}
mat2 back;
// what the camera, the figures, the movement or the sound say at this place
float seen(vec2 p){if(drive<=0.)return 0.;p=back*p;return texture(from,vec2(p.x/aspect+.5,p.y+.5)).r;}
// two slow waves crossing the picture: the field behind the marks
vec2 field(vec2 p,float s){float x=wave(p.x*.55+.25*sin(p.y*2.1+t*.31)-t*.11+seed*.13),y=wave(p.y*.5+.3*sin(p.x*1.7-t*.23)+t*.09+seed*.29),d=vn(vec3(p*1.4,t*.12+seed));vec2 f=vec2(x,y)*.75+d*.25;if(drive>0.)f=mix(f,vec2(s),drive);return f;}
float ridge(vec2 p){float v=0.,w=.0012+.0022*a*1.4,e=exp(-pow(p.x/aspect*3.1,2.))*b*.75,top=e+drive*.14+.05+fwidth(p.y)*3.+w;for(int i=0;i<44;i++){float y=.5-float(i)/43.*.92;if(y-.05>p.y+w*3.)continue;if(y+top<p.y)break;float q=fbm(vec3(p.x*2.2*(.5+scale*.05),float(i)*.13+seed,t*.16),3),l=y-.05+pow(q,.6+c*4.)*e*(.6+c*1.2)+(drive>0.?seen(vec2(p.x,y))*drive*.14:0.);if(p.y<l)v=0.;v=max(v,1.-smoothstep(w*.4,w*.4+2.*fwidth(p.y)+.001,abs(p.y-l)));}return v;}
float value(vec2 p){float n=scale,s=seen(p);vec2 q=p;
if(kind<1.5){vec2 g=p*n,id=floor(g),f=fract(g)-.5;vec2 m=(id+.5)/n;s=seen(m);vec2 w=field(m,s);
 if(kind<.5){float z=.12+.38*clamp(.35+.9*w.y,0.,1.)*mix(1.,.55+.9*h1(vec3(id,1.)),b),bit=smoothstep(.5-.06-a*.3,.5+.06+a*.3,w.x+.5*(h1(vec3(id,seed))-.5)*(.3+b));f.x+=f.y*(d-.5)*1.2;float th=z*(.05+.24*c);vec2 r=vec2(.64,1.)*z*(1.+.4*max(0.,-corner));float e=len(f/r)*z-z*.8,ring=abs(e+z*.02)-th,bar=corner<0.?max(abs(f.x)*(1.-corner*.6)+abs(f.y)*.18*-corner-th,abs(f.y)+abs(f.x)*-corner*2.-z*.95):box(f,vec2(th,z*.92));return aa(mix(ring,bar,bit))*smoothstep(.08,.22,max(w.x,w.y));}
 vec2 r=vec2(mix(.04,.5,a*w.x*1.3),mix(.04,.5,b*w.y*1.3))*smoothstep(.05,.2,w.x+w.y*.4);return aa(box(f,r));}
if(kind<2.5){float y=floor(p.y*n),v=(h1(vec3(y,seed,1.))-.4)*a*3.,l=pow(2.,floor(h1(vec3(y,seed,2.))*4.)),x=p.x*n/l+t*v;float h=h1(vec3(floor(x),y,seed));if(drive>0.)h+=(seen(vec2((floor(x)+.5-t*v)*l/n,(y+.5)/n))-.5)*drive;float e=fract(p.y*n);return step(1.-b,h)*smoothstep(0.,.05,e)*(1.-smoothstep(.97-c*.6,1.02-c*.6,e));}
if(kind<3.5){float x=(p.x+p.y*(c-.5)*2.)*n*.5,w=vn(vec3(x*.6+t*a,seed,t*.15))*.7+vn(vec3(x*2.7-t*a*.6,seed+4.,t*.1))*.3;w=mix(w,s,drive*.7);return aa((fract(x*2.)-.02)-(w-.5)*1.7-b);}
if(kind<4.5){float o_=c*1.5708,k=cos(o_),l=sin(o_);vec2 g=mat2(k,-l,l,k)*p*n,id=floor(g),f=fract(g)-.5;vec2 m=mat2(k,l,-l,k)*(id+.5)/n;float v=fbm(vec3(m*1.6,t*.12+seed),4);v=mix(smoothstep(.3,.7,v),seen(m),drive);return aa(mix(len(f),max(abs(f.x),abs(f.y)),b)-v*.72*a*1.2);}
if(kind<5.5){float v=0.;for(int i=0;i<12;i++){float k=float(i)/11.,y=(k-.5)*.8*b+.22*a*sin(p.x*(2.+n*.12)*(1.+k*.4)+t*(.5+k)+seed)*sin(p.x*1.3-t*.3+k*5.)*2.*(.3+wave(k+t*.07));if(drive>0.)y+=(seen(vec2(p.x,(k-.5)*.8))-.3)*drive*.12;float d=abs(p.y-y);v+=(.0008+.0055*c)/(d+.0016);}return clamp(v*.55,0.,1.);}
if(kind<6.5){vec3 z=vec3(p*n*.18+seed,t*.07);vec2 w=vec2(fbm(z+vec3(1.7,9.2,0.),4),fbm(z+vec3(8.3,2.8,0.),4))*2.-1.;w=vec2(fbm(z+vec3(w*1.3,2.),4),fbm(z+vec3(w*1.3,6.),4))*2.-1.;return smoothstep(.62-.4*b,.66+.25*(1.-a),fbm(z+vec3(w*2.*a+s*drive,0.),5)+s*drive*.25);}
if(kind<7.5){float v=fbm(vec3(p*(1.+n*.04)+seed,t*.05),1+int(c*5.9))+s*drive*.5;v=v*(6.+30.*a);float d=abs(fract(v)-.5),w=fwidth(v);return 1.-smoothstep(w*(.4+b*2.),w*(1.4+b*2.4),.5-d);}
if(kind<8.5){vec2 g=p*n*.35+seed;vec2 i=floor(g),f=fract(g);float d1=9.,d2=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o_=vec2(x,y),h=vec2(h1(vec3(i+o_,1.)),h1(vec3(i+o_,7.)));h=.5+.42*(1.-c)*sin(t*.5+6.283*h);vec2 r=o_+h-f;float d=len(r);d*=d;if(d<d1){d2=d1;d1=d;id=h1(vec3(i+o_,3.));}else if(d<d2)d2=d;}float e=sqrt(d2)-sqrt(d1);return max(1.-smoothstep(.02+b*.1,.05+b*.16,e),a*.85*mix(step(.62,wave(id+t*.06)),s,drive)*smoothstep(.1,.16,e));}
if(kind<9.5){vec2 z=p*(1.+n*.05);for(int i=1;i<6;i++){float k=float(i);z+=a*1.1/k*vec2(sin(k*z.y*1.4+t*.19+seed+.3*k),cos(k*z.x*1.5+t*.16+seed*1.3))+s*drive*.08;}return wave(.25*(z.x+z.y)*(1.+b*3.)+.1*t);}
if(kind<10.5){vec2 z=p*(20.+n*3.);vec2 r=p;float v=0.;for(int i=0;i<18;i++){float g=6.283*fbm(vec3(r*1.3*(.5+a)+seed,t*.04),2)*2.+s*drive*3.;r+=vec2(cos(g),sin(g))*.008;v+=h1(vec3(floor(r*(60.+n*3.)),seed));}v/=18.;return smoothstep(.5+.1*(1.-b)-.07,.5+.1*(1.-b)+.07,v);}
if(kind<11.5){float v=p.y*(.6+a)+.5+.28*sin(p.x*1.8+t*.2+seed)+.35*(fbm(vec3(p*(.2+n*.1),t*.08+seed),3)-.5)*2.*b;return clamp(mix(v,s,drive*.6),0.,1.);}
if(kind<12.5){float k=fbm(vec3(p*1.3+seed,t*.1),3)-.5;q+=(vec2(k,fbm(vec3(p*1.3+9.,t*.1+seed),3)-.5)+vec2(0.,s*drive*.25))*a*.7;vec2 g=abs(fract(q*n*.4)-.5);vec2 w=fwidth(q*n*.4);vec2 l=1.-smoothstep(w*.6+b*.06,w*1.6+b*.1,.5-g);return max(l.x,l.y);}
if(kind<13.5){float x=p.x*n*.35+a*1.4*sin(p.y*2.3+t*.3+seed)+a*(fbm(vec3(p*1.5,t*.1+seed),3)-.5)*3.+s*drive*1.5-t*.15;return form<.5?aa(abs(fract(x)-.5)-.5*b):smoothstep(.8-b,1.2-b,wave(x));}
if(kind<14.5){vec2 m=vec2(cos(t*.21+seed),sin(t*.17+seed*1.7))*.32*a;float d=len(p-m),e=len(p+m),k=n*.55;k*=1.+s*drive*.25;float u=.5+.5*sin(d*k*6.283),v=.5+.5*sin(e*k*6.283*(1.+b*.12));float w=pow(abs(u-v),exp2((.5-c)*4.));return form<1.5&&form>.5?step(.5,w):w;}
if(kind<15.5){vec2 g=p*n*.35,i=floor(g),f=fract(g);float r=h1(vec3(i,floor(t*.12+h1(vec3(i,5.)))+seed));r=mix(r,step(.5,seen((i+.5)/(n*.35))),drive);if(r>.5)f.x=1.-f.x;float d=min(abs(len(f)-.5),abs(len(f-1.)-.5)),w=.04+.2*a;float v=aa(d-w);if(b>.02)v*=1.-b*aa(d-w*.45);return v;}
if(kind<16.5){float g=t*.08*(1.+a),v=0.;vec2 r=p;for(int i=0;i<26;i++){float k=fract((float(i)-t*.35)/26.),z=pow(k,1.7)*1.25,c=a*(1.-k)*2.4*sin(t*.11+seed);vec2 u=mat2(cos(c),-sin(c),sin(c),cos(c))*(p-vec2(sin(t*.2),cos(t*.16))*.18*(1.-k));float d=mix(box(u,vec2(z*.62*mix(aspect,1.,.5),z*.62)),len(u)-z*.7,b);v=max(v,(1.-smoothstep(0.,.0022+.007*k,abs(d)))*(.12+k));}return v;}
if(kind<17.5)return ridge(p);
if(kind<18.5){vec2 g=floor((p/vec2(aspect,1.)+.5)*vec2(256.,144.)/max(1.,floor(6.-n*.1)));return texelFetch(rows,ivec2(g),0).r;}
vec2 g=p*n*.28,i=floor(g),f=fract(g)*7.-1.;float o_=c;ivec2 c=ivec2(floor(f));if(c.x<0||c.y<0||c.x>4||c.y>4)return 0.;s=seen((i+.5)/(n*.28));float k=floor(t*.25*a+h1(vec3(i,2.))*5.)+seed;int x=c.x>2?4-c.x:c.x;float w=fract(t*.25*a+h1(vec3(i,2.))*5.),now=step(.52-.2*b,h1(vec3(i*3.1+vec2(x,c.y),k))),was=step(.52-.2*b,h1(vec3(i*3.1+vec2(x,c.y),k-1.)));vec2 e=abs(fract(f)-.5);float gap=1.-step(.5-o_*.42,corner<0.?len(e):max(e.x,e.y));return gap*mix(was,now,step(h1(vec3(i+vec2(c),9.)),w*3.))*mix(1.,smoothstep(.15,.6,s),drive);}
void main(){vec3 c0=k0.rgb,c1=k1.rgb,c2=k2.rgb;vec2 p=(uv-.5)*vec2(aspect,1.);float z=sin(angle),k=cos(angle);mat2 m=mat2(k,-z,z,k);back=transpose(m);if(steps>1.)p=(floor(p*steps)+.5)/steps;p=m*p;if(warp>0.)p+=(vec2(fbm(vec3(p*2.+seed,t*.07),3),fbm(vec3(p*2.+5.,t*.07+seed),3))-.5)*warp*.6;
if(tear>0.){float y=floor(p.y*(6.+teeth*40.)),g=floor(t*1.5+h1(vec3(y,seed,8.)));p.x+=(h1(vec3(y,g,seed))-.5)*step(1.-tear*.9,h1(vec3(y,g,4.)))*tear*.35;}
if(spike>0.){float f=(.6+teeth*3.4)*max(scale,6.)*.5;vec2 z_=abs(fract(p.yx*f+vec2(0.,.25))-.5)*2.-.5;z_+=.25*(abs(fract(p.yx*f*2.37+.1)-.5)*2.-.5);p+=z_*spike*.75/f;}
if(rough>0.){float f=max(scale,8.)*3.5;p+=(vec2(vn(vec3(p*f,seed+t*.6)),vn(vec3(p*f+31.,seed+t*.6)))-.5+.6*(vec2(vn(vec3(p*f*2.7,seed)),vn(vec3(p*f*2.7+17.,seed)))-.5))*rough*1.3/f;}
float v=clamp(value(p),0.,1.);if(hard>0.)v=clamp((v-.5)*(1.+hard*hard*18.)+.5,0.,1.);if(bands>0.){float q=floor(mix(12.,2.,bands)+.5);v=floor(v*q*.999)/(q-1.);}vec3 c=v<.5?mix(c0,c1,v*2.):mix(c1,c2,v*2.-1.),u=texture(under,uv).rgb,r=op<.5?c:op<1.5?u+c:op<2.5?u*c:op<3.5?abs(u-c):max(u,c);o=vec4(mix(u,clamp(r,0.,1.),much),1.);}`;
// the last step of a pattern: what remains of the picture before, a little larger each time
// glow: what is brighter than the threshold, in a quarter of the size, made soft twice: once near, once far. Streaks pull the far one out sideways
const GEN_BRIGHT = `uniform sampler2D pic;uniform float from_;void main(){vec3 s=vec3(0.);vec2 d=1./vec2(textureSize(pic,0));for(int y=0;y<2;y++)for(int x=0;x<2;x++)s+=textureLod(pic,uv+(vec2(x,y)*2.-1.)*d*1.,1.).rgb*.25;float l=max(s.r,max(s.g,s.b));o=vec4(s*smoothstep(from_,from_+.25,l),1.);}`;
const GEN_SOFTEN = `uniform sampler2D pic;uniform float dx,dy,lod;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);s+=textureLod(pic,uv+vec2(dx,dy)*float(i),lod).rgb*g;w+=g;}o=vec4(s/w,1.);}`;
const GEN_GLOW = `uniform sampler2D pic,near,far;uniform float much,halo,t;void main(){vec3 c=texture(pic,uv).rgb,g=mix(texture(near,uv).rgb*1.2,texture(far,uv).rgb*1.5,.15+.6*halo)*much*1.35;g+=(h1(vec3(gl_FragCoord.xy,t))-.5)/255.;o=vec4(1.-(1.-min(c,1.))*exp(-max(g,0.)*1.25),1.);}`;
const GEN_KEEP = `uniform sampler2D pic,prev;uniform float stay,grow;void main(){vec3 a=texture(pic,uv).rgb,b=texture(prev,(uv-.5)/grow+.5).rgb*stay;o=vec4(max(a,b-1./255.),1.);}`;
// layers that work on each other. Colours are stored multiplied by how solid they are. val(): how strong the marks of the upper layer are, whatever its colours
const GEN_VAL = `uniform vec4 k0,k2;float val(vec3 c){vec3 d=k2.rgb-k0.rgb;return clamp(dot(c-k0.rgb,d)/max(.02,dot(d,d)),0.,1.);}`;
// work: the upper layer bends the lower one or cuts it out; then the layer's own last picture is laid under it, drifting along its own edges
const GEN_WORK = `uniform sampler2D pic,above,prev;uniform float does,hit,self,aspect,reach,mode;uniform vec4 hand0,hand1,hand2,hand3;` + GEN_VAL + `
float up(vec2 p,float l){return val(textureLod(above,p,l).rgb);}
// a hand at h.xy with the strength h.z pulls the picture towards it, pushes it away or turns it
vec2 held(vec2 p,vec4 h){if(h.z<=0.)return p;vec2 d=(p-h.xy)*vec2(aspect,1.);float f=exp(-dot(d,d)/(reach*reach))*h.z;if(mode<.5)d*=1.+f*1.6;else if(mode<1.5)d*=1.-f*.72;else{float a=f*3.4,s=sin(a),k=cos(a);d=mat2(k,-s,s,k)*d;}return h.xy+d/vec2(aspect,1.);}
vec2 inside(vec2 p){p=abs(p);return 1.-abs(1.-p);}
void main(){vec2 p=uv;float solid=1.;if(reach>0.)p=inside(held(held(held(held(p,hand0),hand1),hand2),hand3));
if(does>.5&&does<1.5){float l=log2(float(textureSize(above,0).y)/50.);vec2 g=vec2(0.);for(int i=0;i<20;i++){float r=.02+.0036*float(i),w=float(i)*2.3999;vec2 e=vec2(cos(w),sin(w));g+=e*up(uv+e*r/vec2(aspect,1.),l)/r;}g/=40.;g=g/(1.+length(g)*.35)*hit*hit*.16;p=inside(p-g/vec2(aspect,1.));}
if(does>1.5&&does<2.5)solid=mix(1.,smoothstep(.2,.6,up(uv,1.)),hit);
vec3 c=texture(pic,p).rgb*solid;
if(self>0.){vec2 e=vec2(.006/aspect,.006);vec2 g=vec2(lum(textureLod(prev,uv+vec2(e.x,0.),2.).rgb)-lum(textureLod(prev,uv-vec2(e.x,0.),2.).rgb),lum(textureLod(prev,uv+vec2(0.,e.y),2.).rgb)-lum(textureLod(prev,uv-vec2(0.,e.y),2.).rgb));vec4 b=textureLod(prev,(uv-.5)/1.011+.5-g*.02,0.)*self;c=max(c,b.rgb-1./255.);solid=max(solid,b.a);}
o=vec4(c,solid);}`;
// tune: the finished layer once more, bent as a whole and with its tones changed; the same for every generator
const GEN_TUNE = `uniform sampler2D pic;uniform float aspect,t,across,down,size,stretch,twist,bulge,ripple,ripples,polar,tiles,fold,slip,level,punch,invert,outline,hue_,split,shine,grain;` + GEN_VAL + `
vec2 inside(vec2 p){p=mod(p,2.);return 1.-abs(1.-p);}
float h2(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*17.);}
vec2 way(vec2 u){if(slip>.002){float n=floor(u.y*(6.+slip*26.)+.5),k=floor(t*1.5+h2(vec2(n,3.))*4.);u.x+=(h2(vec2(n,k))-.5)*slip*slip*.9*step(.35,h2(vec2(n,k+9.)));}vec2 p=(u-.5)*vec2(aspect,1.);p-=vec2(across*aspect,down);p/=size;p*=vec2(exp2(-stretch),exp2(stretch));float r=length(p);if(abs(bulge)>.002)p*=bulge>0.?mix(1.,pow(min(1.,r*1.15),1.6)+.12,bulge*exp(-r*r*1.2)):1.-bulge*r*r*2.2;if(ripple>.002){r=length(p);p+=p/max(r,.001)*sin(r*(8.+ripples*70.)-t*2.4)*ripple*.09/(1.+ripples*3.);}
if(abs(twist)>.002){r=length(p);float a=twist*4.5*exp(-r*r*2.2),c=cos(a),s=sin(a);p=mat2(c,-s,s,c)*p;}
if(fold>1.5){float n=floor(fold+.5),a=atan(p.x,p.y),w=6.28318/n;r=length(p);a=abs(mod(a+w*.5,w)-w*.5);p=vec2(sin(a),cos(a))*r;}
if(polar>.002){r=length(p);vec2 q=vec2((abs(atan(p.x,-p.y))/3.14159-.5)*aspect,log(max(r,.004))*.45+.35);p=mix(p,q,polar);}
return inside(p/vec2(aspect,1.)*tiles+.5);}
vec3 turn(vec3 c,float a){const vec3 k=vec3(.57735);float x=cos(a);return c*x+cross(k,c)*sin(a)+k*dot(k,c)*(1.-x);}
void main(){vec2 p=way(uv),dx=dFdx(p),dy=dFdy(p);float l=clamp(log2(max(length(dx*vec2(textureSize(pic,0))),length(dy*vec2(textureSize(pic,0))))),0.,5.);if(l>3.5)l=min(l,log2(max(size<1.?1./size:1.,1.)*tiles)+1.);vec3 c=textureLod(pic,p,l).rgb;
if(split>.002){vec2 d=(uv-.5)*split*.07;c.r=textureLod(pic,way(uv+d),l).r;c.b=textureLod(pic,way(uv-d),l).b;}
if(outline>.002){vec2 e=1.3/vec2(textureSize(pic,0))*(1.+l);float a=val(textureLod(pic,p+vec2(e.x,0.),l).rgb)-val(textureLod(pic,p-vec2(e.x,0.),l).rgb),b=val(textureLod(pic,p+vec2(0.,e.y),l).rgb)-val(textureLod(pic,p-vec2(0.,e.y),l).rgb);c=mix(c,mix(k0.rgb,k2.rgb,min(1.,length(vec2(a,b))*1.6)),outline);}
if(shine>.002)c+=(textureLod(pic,p,3.).rgb+textureLod(pic,p,4.5).rgb+textureLod(pic,p,6.).rgb)*shine*.45;
if(invert>.002)c=mix(c,k0.rgb+k2.rgb-c,invert);c=(c-.5)*(punch<0.?1.+punch*.8:1.+punch*3.)+.5;c*=level;if(abs(hue_)>.002)c=turn(c,hue_*3.14159);if(grain>.002)c+=(h2(gl_FragCoord.xy+floor(t*12.)*17.)-.5)*grain*.5*(.3+dot(c,vec3(.33)));o=vec4(clamp(c,0.,1.),1.);}`;
// grain: the marks of the upper layer as a small grey picture from which the lower one grows, together with what shapes it already
const GEN_GRAIN = `uniform sampler2D above,also;uniform float k;` + GEN_VAL + `void main(){o=vec4(max(val(textureLod(above,uv,2.).rgb),texture(also,uv).r*k));}`;
const GEN_JOIN = `uniform sampler2D pic,under;uniform float op,much;void main(){vec4 c=texture(pic,uv);vec3 u=texture(under,uv).rgb,r=op<.5?c.rgb+u*(1.-c.a):op<1.5?u+c.rgb:op<2.5?u*(1.-c.a+c.rgb):op<3.5?abs(u-c.rgb):max(u,c.rgb);o=vec4(mix(u,clamp(r,0.,1.),much),1.);}`;

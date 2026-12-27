// WebGL 2 fragment program. All dimensions are in pail space.
window.FIELD = `
uniform vec2 uResolution;
uniform float uTime, uEye, uFin, uRipple, uSpots;
uniform int uCount;
uniform vec3 uView, uTarget;
layout(std140) uniform School { vec4 joint[444]; };
const vec3 UP=vec3(0,1,0);
const float water=.65;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float rr(vec2 p,vec2 b,float r){
  vec2 v=abs(p)-b+r;
  return min(max(v.x,v.y),0.)+length(max(v,0.))-r;
}
// Hollow, lightly tapered polypropylene shell with a rounded lip and two beads.
float basin(vec3 p){
  float s=rr(p.xz,vec2(2.54,1.62)+p.y*.135,.35);
  float shell=rr(vec2(s-.026,p.y-.399),vec2(.026,.48),.021);
  float rim=rr(vec2(s-.036,p.y-.886),vec2(.075,.045),.032);
  float lip=rr(vec2(s-.06,p.y-.79),vec2(.039,.014),.012);
  float base=rr(vec2(max(s+.115,0.),p.y+.15),vec2(.16,.15),.109);
  return min(min(shell,rim),min(base,lip));
}
vec3 tubNormal(vec3 p){
  vec2 e=vec2(.0012,0.);
  return normalize(vec3(basin(p+e.xyy)-basin(p-e.xyy),basin(p+e.yxy)-basin(p-e.yxy),basin(p+e.yyx)-basin(p-e.yyx)));
}
float marchTub(vec3 o,vec3 d,float t,float end){
  for(int i=0;i<68;i++){
    float h=basin(o+d*t);
    if(h<.00045)break;
    t+=h*.96;
    if(t>end)return end;
  }
  return min(t,end);
}
// Signed distance to the envelope of a sphere sliding down a segment with
// linearly varying radius. The minimizer includes the two round end caps.
float cone(vec3 q,vec3 axis,float len,float r,float dr,out float h){
  float y=dot(q,axis);
  float x=length(q-axis*y);
  float k=clamp(dr/len,-.9999,.9999);
  h=clamp(y+k*x*inversesqrt(1.-k*k),0.,len)/len;
  return length(vec2(x,y-h*len))-r-h*dr;
}
struct Hit {float t; int idx; float h; int part; vec3 normal;};
void body(vec3 o,vec3 d,int k,inout Hit hit){
  vec4 a=joint[k],b=joint[k+1];
  vec3 ba=b.xyz-a.xyz,qa=o-a.xyz;
  float len=max(.00001,length(ba)),r=max(a.w,b.w);
  vec3 axis=ba/len;
  vec3 side=ba-d*dot(d,ba);
  float u=sat(dot(side,qa)/max(1.e-9,dot(side,side)));
  vec3 near=qa-u*ba;
  near-=d*dot(near,d);
  if(dot(near,near)>r*r)return;
  float mn=-dot(qa,d),mx=mn+dot(ba,d);
  float t=max(0.,min(mn,mx)-r),end=min(hit.t,max(mn,mx)+r);
  for(int j=0;j<19;j++){
    if(t>=end)break;
    float h;
    float ds=cone(qa+t*d,axis,len,a.w,b.w-a.w,h);
    if(ds<.00024){
      hit.t=t;hit.idx=k;hit.h=h;hit.part=0;
      break;
    }
    t+=ds;
  }
}
mat3 frame(vec3 axis){
  vec3 side=normalize(cross(UP,axis));
  return mat3(side,cross(axis,side),axis);
}
// Ellipsoid distance bound. Eyes and fins are independent SDF solids.
void appendage(vec3 o,vec3 d,vec3 center,mat3 basis,vec3 radii,int k,int type,inout Hit hit){
  vec3 q=(o-center)*basis,v=d*basis;
  float bound=max(max(radii.x,radii.y),radii.z);
  float t=-dot(q,v);
  if(length(q+t*v)>bound)return;
  float stop=min(t+bound,hit.t);
  float mi=min(min(radii.x,radii.y),radii.z);
  t=max(0.,t-bound);
  for(int j=0;j<30;j++){
    if(t>=stop)break;
    vec3 z=(q+t*v)/radii;
    float sd=(length(z)-1.)*mi;
    if(sd<.00018){
      hit.t=t;hit.idx=k;hit.part=type;hit.h=0.;
      hit.normal=normalize(basis*(z/radii));break;
    }
    t+=sd;
  }
}
void details(vec3 o,vec3 d,int k,inout Hit hit){
  vec4 head=joint[k+1],neck=joint[k+3];
  mat3 f=frame(normalize(joint[k+2].xyz-joint[k].xyz));
  mat3 g=frame(normalize(joint[k+4].xyz-joint[k+2].xyz));
  for(int i=0;i<2;i++){
    float s=i==0?-1.:1.;
    vec3 p=head.xyz+head.w*(s*.774*f[0]+.555*f[1]+.10*f[2]);
    appendage(o,d,p,f,vec3(.198*head.w*uEye),k,1,hit);
    if(uFin>.01){
      float beat=.16*sin(6.*uTime+float(k));
      vec3 axis=normalize(g[2]+s*(.52+beat)*g[0]-.28*g[1]);
      vec3 side=normalize(cross(g[1],axis));
      mat3 rot=mat3(side,cross(axis,side),axis);
      // Limit the fin envelope to the local free water volume.
      float margin=min(min(neck.y,water-neck.y),-rr(neck.xz,vec2(2.54,1.62),.35));
      float size=min(uFin,max(0.,(margin/neck.w-.78)/2.07));
      if(size<.02)continue;
      p=neck.xyz+neck.w*(.78*s*g[0]+size*.81*axis);
      appendage(o,d,p,rot,neck.w*vec3(.46,.145,1.26)*size,k,2,hit);
    }
  }
}
float shadow(vec3 p,vec4 a,vec4 b){
  vec2 light=vec2(.24,.27);
  vec2 q=p.xz-a.xz-light*a.y;
  vec2 v=b.xz-a.xz+light*(b.y-a.y);
  float h=sat(dot(q,v)/max(.00001,dot(v,v)));
  float r=mix(a.w,b.w,h),y=mix(a.y,b.y,h);
  float dist=length(q-v*h);
  float w=r+.25*y;
  return exp(-sq(dist/w)*1.18)*r/w;
}
vec3 eelColor(vec3 o,vec3 d,Hit hit){
  int k=hit.idx,i=k/37,j=k-i*37;
  float seed=float(i)*16.37,h=hit.h;
  vec3 pos=o+d*hit.t;
  vec4 a=joint[k],b=joint[k+1];
  vec3 v=b.xyz-a.xyz;
  vec3 prev=j>0?a.xyz-joint[k-1].xyz:v;
  vec3 next=j<29?joint[k+2].xyz-b.xyz:v;
  vec3 tangent=normalize(mix(v+prev,v+next,h));
  mat3 basis=frame(tangent);
  vec3 n=normalize(pos-mix(a.xyz,b.xyz,h));
  vec3 surf=normalize(n-basis[2]*clamp(dot(n,basis[2]),-.16,.16)*smoothstep(0.,.85,float(j)+h));
  if(hit.part!=0)surf=hit.normal;
  vec3 R=reflect(d,surf);
  float glint=smoothstep(.992,.999,dot(R,normalize(vec3(-.45,1.,-.4))));
  float light=sat(dot(surf,normalize(vec3(-.44,1.,-.36))));
  if(hit.part==1){
    float iris=dot(surf,normalize(.58*basis[1]+sign(dot(surf,basis[0]))*.81*basis[0]));
    vec3 eye=mix(vec3(.027,.035,.045),vec3(.41,.365,.235),smoothstep(.45,.68,iris)*(1.-smoothstep(.76,.86,iris)));
    return eye+vec3(.12,.16,.2)*light*light+glint+.64*smoothstep(.97,1.,dot(R,UP));
  }
  float side=dot(n,basis[0]),up=dot(n,basis[1]);
  float x=float(j)+h;
  if(j==0)x+=min(0.,dot(n,tangent))*.45;
  float angle=atan(side,up);
  vec2 uv=vec2(x,angle*.84)+seed;
  float mottled=noise(uv*3.5)*.29+noise(uv*8.4)*.32+noise(uv*18.)*.24+noise(uv*31.)*.15;
  float flecks=smoothstep(.55,.74,mottled)*uSpots;
  float shade=hash(vec2(seed,5.));
  vec3 back=mix(vec3(.068,.072,.073),vec3(.233,.203,.129),shade);
  back+=.094*(noise(uv*1.4)-.5);
  vec3 col=back+vec3(.264,.248,.18)*flecks+.125*(mottled-.5);
  float belly=1.-smoothstep(-.29,.24,up+(mottled-.5)*.85);
  col=mix(col,vec3(.84,.79,.602)*(.6+.66*mottled),belly);
  // Paired gill slits, lower jaw seam and a narrow dorsal ridge.
  float gill=abs(x-2.71-.27*up-.17*up*up);
  col*=1.-.55*(1.-smoothstep(.01,.068,gill))*(1.-smoothstep(.28,.7,abs(up)));
  col*=1.-.86*(1.-smoothstep(.02,.09,abs(up+.15-.058*x)))*(1.-smoothstep(1.,1.46,x));
  float ridge=smoothstep(5.,13.,x)*(1.-smoothstep(27.,30.,x));
  col*=1.-.42*ridge*(1.-smoothstep(.014,.085,abs(angle)));
  col+=.075*ridge*(1.-smoothstep(.005,.055,abs(abs(angle)-.085)));
  if(hit.part==2)col=mix(back,vec3(.50,.46,.32),.56)+.053*sin(dot(surf,basis[0])*44.);
  col*=.67+.43*light;
  // Broad overhead light, plus the narrow reflection on a wet convex body.
  float spec=.105*pow(sat(R.y),4.)+.12*pow(sat(dot(R,normalize(vec3(.6,1.,-.6)))),16.);
  float strip=dot(surf,normalize(UP-d))-.997;
  spec+=.60*smoothstep(-.0018,.002,strip)*(.2+.8*noise(uv*2.8));
  spec+=.48*(1.-smoothstep(.0,.035,abs(R.z+.55)))*smoothstep(.3,.85,R.y);
  spec+=.3*glint;
  float fres=pow(1.-sat(dot(-d,surf)),3.);
  col+=vec3(.85,.945,1.)*(spec+.19*fres)*(hit.part==2?.3:1.);
  return col;
}
vec2 waves(vec2 p){
  float t=uTime;
  vec2 v=.33*sin(p.xy*vec2(9.,12.)+p.yx*4.+vec2(t,-t)*2.4)
        +.22*sin(p.yx*vec2(16.,21.)-p.xy*8.+t*2.)
        +.19*cos(p*5.+p.yx*6.-t*1.7);
  for(int i=0;i<12;i++){
    if(i>=uCount)break;
    vec3 head=joint[i*37].xyz;
    vec2 q=p-head.xz;
    float r=length(q);
    v+=q/(.05+r)*sin(34.*r-6.2*t+float(i))*exp(-3.7*r)*smoothstep(.18,.55,head.y)*2.4;
  }
  return v*uRipple;
}
vec3 submerged(vec3 o,vec3 d,float edge,vec2 wave){
  float end=-o.y/d.y;
  vec3 p=o+d*end;
  float wall=rr(p.xz,vec2(2.54,1.62),.35);
  if(wall>-.16){
    end=marchTub(o,d,.0,end);p=o+d*end;
  }
  vec3 norm=wall>-.16?tubNormal(p):UP;
  float facing=dot(norm,normalize(vec3(-.46,1.,-.4)));
  vec3 base=mix(vec3(.693,.751,.793),vec3(.811,.834,.829),sat(norm.y));
  base+=.062*(facing-.62);
  base*=1.-.105*exp(-abs(wall+.09)*6.);
  float ring=abs(rr(p.xz,vec2(2.305,1.385),.26));
  base+=.041*(1.-smoothstep(.004,.014,ring));
  base+=.014*(noise(p.xz*78.)-.5);
  base+=.009*wave.x+.008*sin(p.x*9.+p.z*5.+wave.y);
  Hit hit=Hit(end,0,0.,0,UP);
  float occlusion=1.;
  for(int i=0;i<12;i++){
    if(i>=uCount)break;
    int k=i*37;
    float occ=0.;
    for(int j=0;j<6;j++){
      vec4 bound=joint[k+31+j];
      vec3 q=bound.xyz-o;
      float t=dot(q,d);
      vec3 w=q-d*t;
      bool visible=dot(w,w)<bound.w*bound.w&&t-bound.w<hit.t;
      vec2 offset=bound.xz+bound.y*vec2(.24,.27)-p.xz;
      bool casts=dot(offset,offset)<sq(bound.w+.34);
      if(!casts&&!visible)continue;
      if(j==0&&visible)details(o,d,k,hit);
      for(int l=0;l<5;l++){
        int a=k+j*5+l;
        if(visible)body(o,d,a,hit);
        if(casts)occ=max(occ,shadow(p,joint[a],joint[a+1]));
      }
    }
    occlusion*=1.-.53*occ;
  }
  base*=mix(vec3(.90,.94,.99)*occlusion,vec3(1.),smoothstep(.6,1.,occlusion));
  if(hit.t<end){
    base=eelColor(o,d,hit);
    base=mix(base,vec3(.57,.68,.73),1.-exp(-.32*hit.t));
  }
  return base;
}
vec3 render(vec3 o,vec3 d){
  vec3 top=o+d*((.931-o.y)/d.y);
  float edge=rr(top.xz,vec2(2.624,1.704),.35);
  vec3 q=o+d*((water-o.y)/d.y);
  float line=rr(q.xz,vec2(2.54,1.62)+water*.135,.35);
  if(edge<-.005&&line<-.0001){
    vec2 wave=waves(q.xz);
    vec3 n=normalize(vec3(wave.x*.032,1.,wave.y*.032));
    vec3 rd=refract(d,n,.75188);
    vec3 col=submerged(q,rd,line,wave);
    vec3 refl=reflect(d,n);
    float softbox=smoothstep(.702,.751,refl.y)*(1.-smoothstep(.798,.826,refl.y));
    col+=vec3(.82,.928,1.)*(.015+.035*softbox*(.5+.5*cos(3.*q.x)));
    float flash=dot(refl,normalize(vec3(.127,.80,-.58)));
    col+=.117*smoothstep(.99943,.99999,flash);
    col+=.24*exp(145.*line)+.08*exp(-sq((line+.020)*170.));
    return col;
  }
  float ground=(-.30-o.y)/d.y;
  vec3 p=o+ground*d;
  float s=rr(p.xz-vec2(.09,.11),vec2(2.59,1.67),.38);
  float grain=.057*(noise(p.xz*145.)-.5)+.033*(noise(p.xz*69.)-.5)+.025*(noise(p.xz*10.)-.5);
  vec3 table=vec3(.845,.852,.866)+grain-.077*p.z*.20-.24*exp(-max(s,0.)*5.);
  float t=marchTub(o,d,(.94-o.y)/d.y,ground);
  if(t>=ground-.0005)return table;
  p=o+t*d;
  vec3 n=tubNormal(p);
  float fres=pow(1.-sat(-dot(n,d)),3.);
  float light=dot(n,normalize(vec3(-.5,1.,-.43)));
  vec3 col=vec3(.852,.878,.922)+.099*light+.093*fres;
  col+=.039*pow(sat(dot(reflect(d,n),UP)),12.);
  col-=.031*smoothstep(.01,.24,.88-p.y);
  col+=.057*exp(-abs(p.y-water)*135.);
  if(p.y<water&&edge>=-.005){
    vec3 start=p;
    vec3 ray=refract(d,UP,.75188);
    start+=ray*.17;
    start.y=clamp(p.y*.94,.005,water);
    start.xz*=.976;
    start.xz+=.019*(vec2(hash(gl_FragCoord.xy),hash(gl_FragCoord.yx))-.5);
    vec3 behind=submerged(start,ray,-.1,vec2(0.));
    col=mix(col,behind,.32*smoothstep(.0,.12,p.y)*(1.-smoothstep(.58,.65,p.y)));
    col+=.053*exp(-abs(p.y-.06)*14.);
  }
  return col;
}
void main(){
  vec2 uv=(2.*gl_FragCoord.xy-uResolution)/uResolution.y;
  float yaw=uView.x,pitch=uView.y;
  vec3 forward=-vec3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
  vec3 right=vec3(cos(yaw),0.,-sin(yaw));
  vec3 o=uTarget-forward*11.7;
  vec3 d=normalize(forward+(right*uv.x+cross(right,forward)*uv.y)*uView.z);
  vec3 rgb=render(o,d);
  rgb+=.005*(hash(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
}
`;

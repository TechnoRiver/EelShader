// Periodic guide curves, resampled by travelled distance. Units are relative to the pail.
globalThis.Swim = (() => {
  const sin=Math.sin, cos=Math.cos, hypot=Math.hypot;
  const count=12, segments=30, stride=37, samples=1400;
  const data=new Float32Array(count*stride*4);
  const defaults={count:10,length:1,girth:1,head:1,tail:1,eye:1,fin:.74,
    speed:1,bend:1,spots:1,ripple:1};
  // Each route has its own winding, length, swim speed, depth and start point.
  const tracks=[
    [2.90,.090,.46,.20,0.2190, [-1.1,1.52],[-2.47,1.36],[-2.46,.05],[-1.98,-.74],[.14,-1.21],[2.34,-1.29],[2.39,.48],[1.22,1.24]],
    [3.22,.083,.50,.47,0.3156, [-2.4,-1.41],[-1.52,-1.38],[.12,-.46],[2.38,-.02],[2.38,1.45],[.87,1.36],[-.75,.31],[-2.47,-.04]],
    [2.66,.076,.40,.34,0.5143, [2.33,-1.41],[2.49,-.08],[2.34,1.38],[.49,.26],[-1.81,-.16],[-2.34,-1.48],[-.12,-1.42]],
    [2.95,.082,.54,.16,0.3862, [-2.28,1.51],[.03,1.23],[2.34,1.46],[2.45,-1.44],[1.18,-1.37],[-.8,.07],[-2.45,-.48]],
    [2.34,.069,.45,.32,0.4837, [-2.33,-1.32],[-2.34,.18],[-1.53,1.43],[.38,1.28],[2.33,1.49],[2.40,.03],[.55,-.1],[-1,-1.43]],
    [2.86,.082,.40,.48,0.0882, [-2.32,-1.39],[-2.39,.88],[-.83,1.46],[.72,1.48],[.26,.09],[.58,-1.41],[-.93,-1.46]],
    [3.18,.080,.51,.19,0.3839, [2.46,1.4],[2.4,-.35],[1.9,-1.47],[.05,-1.45],[-2.38,-1.32],[-2.3,.26],[-.75,.04],[.78,1.36]],
    [2.62,.070,.47,.48,0.3438, [1.55,-1.4],[.16,-1.26],[-1.97,-1.34],[-2.45,.41],[-1.47,1.48],[.75,.37],[2.32,.71],[2.43,-1.4]],
    [2.97,.087,.57,.32,0.4412, [.38,1.47],[2.31,1.45],[2.46,.13],[1.62,-1.39],[-.33,-1.42],[-.17,-.3],[-.95,1.38]],
    [2.10,.067,.49,.51,0.7705, [2.44,1.43],[2.29,-.52],[.52,-.41],[-1.38,-1.44],[-2.41,-.08],[-1.94,1.4],[.39,1.4]],
    [2.48,.078,.46,.18,.17, [-2.4,1.3],[0,-.42],[2.15,-1.45],[2.36,.21],[1.19,1.42],[-.91,1.45]],
    [2.70,.072,.48,.37,.59, [-.58,-1.4],[.24,.83],[2.39,1.37],[2.34,-1.26],[.25,-1.33],[-2.36,-.29],[-2.37,1.41],[-.85,1.46]]
  ];
  function makePath([length,radius,speed,depth,phase,...p]) {
    const path=[],n=p.length;
    let total=0;
    for(let i=0;i<=samples;i++){
      const k=i*n/samples,j=Math.floor(k),t=k-j;
      const a=p[(j+n-1)%n],b=p[j%n],c=p[(j+1)%n],d=p[(j+2)%n];
      function spline(m){
        return ((1-t)**3*a[m]+(4-6*t*t+3*t*t*t)*b[m]+
          (1+3*t+3*t*t-3*t*t*t)*c[m]+t*t*t*d[m])/6;
      }
      const x=spline(0),z=spline(1);
      if(i)total+=hypot(x-path[i-1].x,z-path[i-1].z);
      path.push({x,z,s:total});
    }
    // An equally spaced lookup table avoids speeding up in bends.
    const arc=[];
    for(let i=0,j=1;i<samples;i++){
      const s=i*total/samples;
      while(path[j].s<s)j++;
      const a=path[j-1],b=path[j],q=(s-a.s)/(b.s-a.s);
      arc.push([a.x+(b.x-a.x)*q,a.z+(b.z-a.z)*q]);
    }
    for(let i=0;i<samples;i++){
      const a=arc[(i+samples-2)%samples],b=arc[(i+2)%samples];
      const dx=b[0]-a[0],dz=b[1]-a[1],m=hypot(dx,dz);
      arc[i].push(-dz/m,dx/m);
    }
    return {length,radius,speed,depth,phase,total,arc};
  }
  const paths=tracks.map(([l,r,v,y,t,...guide],i)=>{
    const [w,h,x,z]=[
      [1,1,0,0],[.89,.96,.07,.04],[.91,.94,.08,-.06],[1,.97,0,0],
      [.78,.79,-.43,-.18],[.90,.89,-.1,0],[.93,.92,.08,0],
      [.72,.70,.21,.22],[.80,.84,.38,-.12],[.92,.96,.03,0],
      [.88,.91,0,0],[.93,.94,.01,0]
    ][i];
    return makePath([l,r,v*1.15,y,t,...guide.map(([a,b])=>[a*w+x,b*h+z])]);
  });
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function wall(k){
    const r=Math.max(.055,data[k+3])+.036;
    let x=Math.abs(data[k]),z=Math.abs(data[k+2]);
    const a=Math.max(0,x-2.19),b=Math.max(0,z-1.27),q=hypot(a,b);
    const f=Math.max(0,1-(.355-r)/Math.max(q,.001));
    data[k]-=Math.sign(data[k])*a*f;
    data[k+2]-=Math.sign(data[k+2])*b*f;
    data[k+1]=clamp(data[k+1],r,.65-r);
  }
  // Soft separation. Prefer vertical clearance so one animal slips under another.
  const delta=new Float32Array(data.length);
  function separate(n){
    for(let iter=0;iter<4;iter++){
      delta.fill(0);
      for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
        for(let a=i*148;a<=i*148+120;a+=4){
          for(let b=j*148;b<=j*148+120;b+=4){
            const dx=data[a]-data[b];
            if(Math.abs(dx)>.31)continue;
            const dz=data[a+2]-data[b+2],dy=data[a+1]-data[b+1];
            const d2=dx*dx+dz*dz+dy*dy;
            const r=data[a+3]+data[b+3]+.028;
            if(d2>r*r)continue;
            const d=Math.sqrt(d2),f=.32*(r-d)/(d+.024);
            const lift=(dy+.045*clamp(dy*45,-1,1))*f;
            delta[a]+=dx*f*.53;delta[b]-=dx*f*.53;
            delta[a+1]+=lift;delta[b+1]-=lift;
            delta[a+2]+=dz*f*.53;delta[b+2]-=dz*f*.53;
          }
        }
      }
      for(let i=0;i<n;i++){
        const off=i*148;
        for(let j=0;j<=segments;j++){
          const a=off+4*j;
          for(let k=0;k<3;k++){
            let v=0;
            for(let h=-2;h<=2;h++)v+=delta[off+4*clamp(j+h,0,segments)+k]*(3-Math.abs(h));
            data[a+k]+=clamp(v/9,-.04,.04);
          }
          wall(a);
        }
      }
    }
  }
  function frame(t,o=defaults) {
    for(let i=0;i<o.count;i++){
      const {length,radius,speed,depth,phase,total,arc}=paths[i];
      const len=length*o.length, seed=i*2.39;
      const travel=t*speed+.14*sin(t*.96+seed)+.065*sin(.45*t+i);
      const pos=total*phase+travel;
      let back=0;
      for(let j=0;j<=segments;j++){
        const u=j/segments,k=4*(stride*i+j);
        const s=(pos-back)/total,v=(s-Math.floor(s))*samples,m=Math.floor(v);
        const a=arc[m],b=arc[(m+1)%samples],q=v-m;
        const theta=seed+back*4.45-travel*6.4-.32*sin(2*t+seed);
        const amp=o.bend*(.024+.138*u**1.6);
        const wave=amp*sin(theta)+.039*o.bend*sin(2.6*back-2.12*t+seed);
        data[k]=a[0]+q*(b[0]-a[0])+wave*(a[2]+q*(b[2]-a[2]));
        data[k+2]=a[1]+q*(b[1]-a[1])+wave*(a[3]+q*(b[3]-a[3]));
        data[k+1]=depth+.041*sin(1.8*back-1.21*t+seed)+.024*sin(t*.57+seed);
        const face=1+(o.head-1)*Math.exp(-100*u*u);
        const width=(1-.88*u**(3.1/o.tail))*(1+.06*sin(u*6.28));
        data[k+3]=radius*o.girth*face*width*(j===0?.48:j===1?.86:1);
        wall(k);
        back+=len/segments/Math.sqrt(1+(amp*4.45*cos(theta))**2);
      }
    }
    separate(o.count);
    // Low-pass the spine in material coordinates to round the tightest turns.
    for(let pass=0;pass<2;pass++){
      delta.set(data);
      for(let i=0;i<o.count;i++){
        for(let j=1;j<segments;j++){
          const k=148*i+4*j;
          for(let c=k;c<k+3;c++)data[c]=.5*delta[c]+.25*(delta[c-4]+delta[c+4]);
          wall(k);
        }
      }
    }
    // Six conservative bounding spheres per eel for shader packet rejection.
    for(let i=0;i<o.count;i++)for(let j=0;j<6;j++){
      const first=i*148+j*20,b=i*148+124+j*4;
      for(let c=0;c<3;c++)data[b+c]=.5*(data[first+c]+data[first+20+c]);
      let r=0;
      for(let a=first;a<=first+20;a+=4)
        r=Math.max(r,hypot(data[a]-data[b],data[a+1]-data[b+1],data[a+2]-data[b+2])+data[a+3]);
      data[b+3]=r+(j===0?.34:.001);
    }
    return data;
  }
  return {frame,defaults,data};
})();

(function(root){
'use strict';
const EPS=1e-8, clip=z=>Math.max(0,Math.min(1,z));
const defaults={L:90,H:130,c:15,a0:25,a1:50,N:100,s:.5,w:5,probe:65};
function errors(x,mode='two',shape='segmented'){
 let e=[];for(const k of ['L','H','c','a0','a1','probe'])if(!Number.isFinite(x[k])||x[k]<0)e.push(k+' must be a non-negative number.');
 if(!(x.H>x.L))e.push('H must be strictly greater than L.');
 if(!(x.a1>=x.a0))e.push('AI value after must be at least AI value before.');
 if(mode==='continuous'){
 if(!Number.isInteger(x.N)||x.N<1)e.push('N must be a positive whole number.');
 if(shape==='segmented'){
 if(!Number.isFinite(x.s)||x.s<0||x.s>1)e.push('s must be between 0 and 1.');
 if(!Number.isFinite(x.w)||x.w<=0||x.w>(x.H-x.L)/2+EPS)e.push('Segment width w must satisfy 0 < w ≤ (H − L)/2.');
 }}return e;
}
function share(p,a,x,mode='two',shape='segmented'){
 if(p<0)return 0;const t=p+a;
 if(mode==='two')return .5*(+(t<=x.L+EPS)+ +(t<=x.H+EPS));
 if(shape==='uniform')return clip((x.H-t)/(x.H-x.L));
 return (1-x.s)*clip((x.L+x.w-t)/x.w)+x.s*clip((x.H-t)/x.w);
}
function size(x,mode){return mode==='two'?2:x.N;}
function evaluate(p,a,x,mode,shape){let q=share(p,a,x,mode,shape),D=size(x,mode)*q;return {p,q,D,revenue:p*D,cost:x.c*D,profit:(p-x.c)*D,feasible:p>=x.c&&D>EPS};}
function solve(a,x,mode='two',shape='segmented'){
 let prices=[];
 if(mode==='two')prices=[{p:x.L-a,label:'Serve both customers'},{p:x.H-a,label:'Serve customer B only'}];
 else{
 const knots=shape==='uniform'?[x.L-a,x.H-a]:[x.L-a,x.L+x.w-a,x.H-x.w-a,x.H-a];
 let cuts=[...new Set([0,x.c,...knots.filter(v=>v>=0)])].sort((u,v)=>u-v);
 prices=cuts.map(p=>({p,label:'Boundary fee'}));
 for(let i=0;i<cuts.length-1;i++){
 const lo=cuts[i],hi=cuts[i+1];if(hi-lo<EPS)continue;
 let p1=lo+(hi-lo)/3,p2=lo+2*(hi-lo)/3,q1=share(p1,a,x,mode,shape),q2=share(p2,a,x,mode,shape);
 let B=(q1-q2)/(p2-p1),A=q1+B*p1;
 if(B>EPS){let p=(A+B*x.c)/(2*B);if(p>lo+EPS&&p<hi-EPS)prices.push({p,label:'Interior profit maximum'});}
 }}
 let candidates=prices.map(t=>({...evaluate(t.p,a,x,mode,shape),label:t.label}));
 let viable=candidates.filter(t=>t.feasible&&t.profit>EPS).sort((u,v)=>v.profit-u.profit||u.p-v.p);
 if(!viable.length)return {p:null,q:0,D:0,revenue:0,cost:0,profit:0,tie:candidates.some(t=>t.feasible&&Math.abs(t.profit)<EPS),regime:'exit',candidates};
 let max=viable[0].profit,tied=viable.filter(t=>Math.abs(t.profit-max)<EPS),best=tied.sort((u,v)=>u.p-v.p)[0];
 return {...best,tie:tied.length>1,regime:best.q>1-EPS?'all':mode==='two'?'high':'partial',candidates};
}
function density(v,x,shape){if(v<x.L||v>x.H)return 0;if(shape==='uniform')return 1/(x.H-x.L);return (v<x.L+x.w?(1-x.s)/x.w:0)+(v>=x.H-x.w?x.s/x.w:0);}
function mean(x,mode,shape){return mode==='two'||shape==='uniform'?(x.L+x.H)/2:(1-x.s)*(x.L+x.w/2)+x.s*(x.H-x.w/2);}
function criticalAI(x,mode='two',shape='segmented'){
 const end=(mode==='continuous'&&shape==='segmented'&&x.s===0?x.L+x.w:x.H)-x.c;
 if(end<=0)return [];
 if(mode==='two'){
 let a=2*x.L-x.H-x.c,out=[];
 if(a>=0&&a<end)out.push({a,label:'Both → B only',kind:'jump',pLeft:x.L-a,pRight:x.H-a,detail:'Two positive-profit strategies tie. The right-hand price limit exceeds the left by H−L.'});
 out.push({a:end,label:'Exit',kind:'exit',pLeft:x.c,pRight:null,detail:'Even the highest-value customer cannot support a fee above human cost.'});return out;
 }
 if(shape==='uniform'||x.s===0||x.s===1){
 let lo=shape==='uniform'?x.L:x.s===0?x.L:x.H-x.w,hi=shape==='uniform'?x.H:x.s===0?x.L+x.w:x.H;
 let a=2*lo-hi-x.c,out=[];
 if(a>=0&&a<end)out.push({a,label:'All → partial sales',kind:'boundary',pLeft:lo-a,pRight:lo-a,detail:'The full-coverage and interior fees coincide; there is no price jump.'});
 out.push({a:end,label:'Exit',kind:'exit',pLeft:x.c,pRight:null,detail:'No positive-profit human demand remains.'});return out;
 }
 // Four possible profit-maximizing branches for nonoverlapping uniform bands.
 // Each profit is quadratic in a. Roots are candidate global strategy changes.
 let l=x.L,h=x.H,c=x.c,w=x.w,s=x.s,k=l-c+w/(1-s),j=h-c;
 let branches=[
 {id:'Full coverage',lo:0,hi:l-c,poly:[0,-1,l-c],price:a=>l-a},
 {id:'Partial lower group',lo:l-c-w/(1-s),hi:l-c+2*w-w/(1-s),poly:[(1-s)/(4*w),-(1-s)*k/(2*w),(1-s)*k*k/(4*w)],price:a=>(l-a+c+w/(1-s))/2},
 {id:'Whole upper group',lo:0,hi:h-w-c,poly:[0,-s,s*(h-w-c)],price:a=>h-w-a},
 {id:'Partial upper group',lo:h-c-2*w,hi:end,poly:[s/(4*w),-s*j/(2*w),s*j*j/(4*w)],price:a=>(h-a+c)/2}
 ];
 const pv=(b,a)=>b.poly[0]*a*a+b.poly[1]*a+b.poly[2];
 const active=a=>branches.filter(b=>a>=Math.max(0,b.lo)-1e-9&&a<=b.hi+1e-9&&b.price(a)>=c-1e-9&&pv(b,a)>1e-9).sort((u,v)=>pv(v,a)-pv(u,a)||u.price(a)-v.price(a))[0];
 let roots=[0,end,...branches.flatMap(b=>[b.lo,b.hi])];
 for(let i=0;i<branches.length;i++)for(let j=i+1;j<branches.length;j++){
 let z=branches[i].poly.map((v,n)=>v-branches[j].poly[n]),[A,B,C]=z;
 if(Math.abs(A)<1e-12){if(Math.abs(B)>1e-12)roots.push(-C/B);}
 else{let disc=B*B-4*A*C;if(disc>=-1e-10){let q=Math.sqrt(Math.max(0,disc));roots.push((-B-q)/(2*A),(-B+q)/(2*A));}}
 }
 roots=roots.filter(a=>Number.isFinite(a)&&a>=0&&a<=end).sort((a,b)=>a-b).filter((a,i,v)=>i===0||a-v[i-1]>1e-7);
 let out=[];
 roots.forEach((a,i)=>{
 if(a>=end-1e-7)return;
 let left=i>0?active((roots[i-1]+a)/2):null,right=active((a+roots[i+1])/2);
 if(!left||!right||left.id===right.id)return;
 let pl=left.price(a),pr=right.price(a),jump=pr-pl;
 out.push({a,label:Math.abs(jump)>1e-6?'Target-market switch':'Pricing boundary',kind:Math.abs(jump)>1e-6?'jump':'boundary',pLeft:pl,pRight:pr,detail:left.id+' → '+right.id+(Math.abs(jump)>1e-6?'. The limiting optimal fee jumps.':'. The price is continuous here.')});
 });
 out.push({a:end,label:'Exit',kind:'exit',pLeft:c,pRight:null,detail:'No positive-profit human demand remains.'});return out;
}
function rows(x,mode,shape){let aMax=Math.max(x.H-x.c+10,x.a1+10,10);return [...new Set([...Array.from({length:201},(_,i)=>i*aMax/200),x.a0,x.a1])].sort((u,v)=>u-v).map(a=>{let r=solve(a,x,mode,shape);return {source:'ASSUMED MODEL SCENARIO - NOT OBSERVED PRICES',model:mode,distribution:mode==='two'?'two_customers':shape,L:x.L,H:x.H,c:x.c,N:size(x,mode),s:mode==='two'?.5:shape==='uniform'?'':x.s,w:mode==='continuous'&&shape==='segmented'?x.w:'',a_before:x.a0,a_after:x.a1,a,p_star:r.p,D_star:r.D,Q_star:r.q,total_profit:r.profit,regime:r.regime};});}
const api={defaults,errors,clip,share,size,evaluate,solve,density,mean,rows,criticalAI};if(typeof module!=='undefined')module.exports=api;root.PriceModel=api;
})(typeof window!=='undefined'?window:globalThis);


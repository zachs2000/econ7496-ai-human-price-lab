'use strict';
const $=id=>document.getElementById(id),M=PriceModel;
let x={...M.defaults},mode='two',shape='segmented';
const fmt=(n,d=2)=>n===null?'—':Number(n).toLocaleString('en-US',{maximumFractionDigits:d});
const money=n=>n===null?'No trade':(n<0?'−$':'$')+fmt(Math.abs(n));
const pct=n=>fmt(100*n)+'%';
const html=(id,v)=>$(id).innerHTML=v;
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr'+(r.chosen?' class="chosen"':'')+'>'+r.cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const fields=[
 ['L','Lower human value','Gross value of the same human service to customer A. In the demand-curve model, this is the lowest valuation.',0,1000,.01],
 ['H','Higher human value','Gross value to customer B. In the demand-curve model, this is the highest valuation. It must exceed L.',.01,1000,.01],
 ['c','Human cost per job','The provider’s incremental cost for one completed job. This is a cost to the seller, not a value to the buyer.',0,1000,.01],
 ['a0','AI value before','The buyer’s net benefit from using free AI before the improvement, in dollar equivalents. This is not an AI subscription fee.',0,1000,.01],
 ['a1','AI value after','The buyer’s net benefit from the improved free AI. Held common across buyers and constrained to be at least a₀.',0,1000,.01],
 ['N','Number of potential customers','Market size. Each customer needs one job. It scales quantity and total profit, not the optimal fee.',1,10000,1],
 ['s','High-value group share','Fraction of buyers in the upper interval; the lower group has share 1 − s. Used only for separated groups.',0,1,.01],
 ['w','Width of each group','Values are spread uniformly over [L, L+w] and [H−w, H]. Larger w fills more of the gap. Must be positive and no more than half the full range.',.01,500,.01]
];
function activeFields(){return fields.filter(f=>mode==='continuous'?(shape==='uniform'?!['s','w'].includes(f[0]):true):!['N','s','w'].includes(f[0]));}
function bounds(id){let f=fields.find(f=>f[0]===id),lo=f[3],hi=f[4];if(id==='L'&&Number.isFinite(x.H))hi=Math.max(0,x.H-.01);if(id==='H'&&Number.isFinite(x.L))lo=x.L+.01;if(id==='a0'&&Number.isFinite(x.a1))hi=x.a1;if(id==='a1'&&Number.isFinite(x.a0))lo=x.a0;if(id==='w'&&x.H>x.L)hi=(x.H-x.L)/2;return [lo,hi];}
function controls(){
 $('shapeControl').hidden=mode==='two';
 html('inputs',activeFields().map(f=>{let [id,label,help,,,step]=f,[min,max]=bounds(id),symbol={a0:'a₀',a1:'a₁'}[id]||id;
 return '<div class="control"><div class="control-heading"><label for="n_'+id+'">'+label+' <span class="symbol">'+symbol+'</span></label><input type="number" id="n_'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+x[id]+'" aria-describedby="help_'+id+'"></div><input type="range" id="r_'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+x[id]+'" aria-label="'+label+' slider"><small id="help_'+id+'">'+help+'</small><small class="bound" id="bound_'+id+'">Allowed: '+fmt(min)+' to '+fmt(max)+'</small></div>';
 }).join(''));
 activeFields().forEach(([id])=>['n_','r_'].forEach(pre=>$(pre+id).oninput=e=>{x[id]=e.target.value===''?NaN:Number(e.target.value);$(pre==='n_'?'r_'+id:'n_'+id).value=e.target.value;update();}));
 syncBounds();
}
function syncBounds(){activeFields().forEach(([id])=>{let [min,max]=bounds(id);['n_','r_'].forEach(pre=>{if($(pre+id)){$(pre+id).min=min;$(pre+id).max=max;}});if($('bound_'+id))$('bound_'+id).textContent='Allowed: '+fmt(min)+' to '+fmt(max);});}
function chart({series,xmax,xmin=0,ymax,ymin=0,xlabel,ylabel,markers=[],cutoffs=[]}){
 const W=820,l=70,r=24,b=60,iw=W-l-r;
 if(xmax<=xmin)xmax=xmin+1;if(ymax<=ymin)ymax=ymin+1;
 const sx=v=>l+(v-xmin)/(xmax-xmin)*iw;
 let ends=[],labels=cutoffs.filter(k=>Number.isFinite(k.value)&&k.value>=xmin&&k.value<=xmax).sort((a,b)=>a.value-b.value).map(k=>{
  let width=Math.min(iw,k.label.length*7.5+8),left=Math.max(l,Math.min(W-r-width,sx(k.value)-width/2)),row=ends.findIndex(end=>end+12<left);
  if(row<0)row=ends.length;ends[row]=left+width;return {...k,left,row};
 });
 const extra=ends.length*21,H=325+extra,t=28+extra,ih=H-t-b,sy=v=>t+(ymax-v)/(ymax-ymin)*ih;
 let out='<svg class="chart" role="img" aria-label="'+xlabel+'; '+ylabel+'" viewBox="0 0 '+W+' '+H+'">';
 for(let i=0;i<=4;i++){let v=ymin+(ymax-ymin)*i/4,y=sy(v);out+='<line class="grid" x1="'+l+'" x2="'+(W-r)+'" y1="'+y+'" y2="'+y+'"/><text class="tick" x="'+(l-10)+'" y="'+(y+5)+'" text-anchor="end">'+fmt(v,ymax<1?3:2)+'</text>';}
 for(let i=0;i<=5;i++){let v=xmin+(xmax-xmin)*i/5;out+='<text class="tick" x="'+sx(v)+'" y="'+(H-b+25)+'" text-anchor="middle">'+fmt(v)+'</text>';}
 labels.forEach(k=>{out+='<line x1="'+sx(k.value)+'" x2="'+sx(k.value)+'" y1="'+t+'" y2="'+(H-b)+'" stroke="'+k.color+'" stroke-dasharray="5 5" stroke-width="1.2" opacity="0.7"/><text x="'+k.left+'" y="'+(18+k.row*21)+'" style="fill:'+k.color+';font-size:14px">'+k.label+'</text>';});
 series.forEach(s=>{let d='',fresh=true;s.points.forEach(([u,v])=>{if(v===null||!Number.isFinite(v)){fresh=true;return;}d+=(fresh?'M':'L')+sx(u).toFixed(2)+','+sy(v).toFixed(2)+' ';fresh=false;});out+='<path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="2.8"/>';});
 markers.filter(m=>m.x!==null&&m.y!==null).forEach((m,i)=>{let xx=sx(m.x),yy=sy(m.y);out+='<circle cx="'+xx+'" cy="'+yy+'" r="5.5" fill="'+(m.open?'white':m.color)+'" stroke="'+(m.open?m.color:'white')+'" stroke-width="2"><title>'+(m.title||m.label)+': ('+fmt(m.x)+', '+fmt(m.y)+')</title></circle><text x="'+Math.min(W-r-65,xx+8)+'" y="'+Math.max(t+15,Math.min(H-b-4,yy+(i%2?20:-10)))+'" style="fill:'+m.color+';font-size:14px">'+m.label+'</text>';});
 return out+'<text class="axis-label" x="'+(W/2)+'" y="'+(H-8)+'" text-anchor="middle">'+xlabel+'</text><text class="axis-label" transform="translate(18 '+(t+ih/2)+') rotate(-90)" text-anchor="middle">'+ylabel+'</text></svg>';
}
function update(){
 syncBounds();let e=M.errors(x,mode,shape);
 activeFields().forEach(([id])=>{if(Number.isFinite(x[id])&&(x[id]<fields.find(f=>f[0]===id)[3]||x[id]>fields.find(f=>f[0]===id)[4]))e.push(id+' is outside the displayed exploration range.');});
 $('validation').textContent=e.join(' ');$('export').disabled=!!e.length;document.querySelector('.workspace').classList.toggle('invalid',!!e.length);
 $('twoModel').classList.toggle('selected',mode==='two');$('curveModel').classList.toggle('selected',mode==='continuous');
 $('modelSummary').textContent=mode==='two'?'Exactly two customers, one job each: A has a routine use; B has a high-value use. One human provider posts one fee for both.':'Many customers, one job each. Their valuations vary within a known distribution; demand is a curve rather than two isolated decisions.';
 if(e.length){html('result','<h2>Correct the assumptions to calculate results</h2><p>'+e.join(' ')+'</p>');html('metrics','');html('workedExample','<p>Correct the model inputs to see the worked calculation.</p>');return;}
 const before=M.solve(x.a0,x,mode,shape),after=M.solve(x.a1,x,mode,shape),delta=before.p!==null&&after.p!==null?after.p-before.p:null,N=M.size(x,mode);
 showComparison(before,after,N);
 let title=after.p===null?'The provider exits after the improvement':delta===null?'No comparable traded fee':delta>1e-7?'The optimal human fee rises':delta< -1e-7?'The optimal human fee falls':'The optimal human fee is unchanged';
 let reason=after.p===null?'No feasible fee earns strictly positive profit. The displayed fee is undefined, not zero.':delta>1e-7?'The provider sacrifices some sales and charges more to the remaining buyers. Every buyer’s maximum acceptable human fee still falls when AI improves.':'The effect is conditional: demand shape, cost, and the size of the AI improvement determine the profit-maximizing fee.';
 if(before.tie||after.tie)reason+=' There are tied optima in at least one period; the lower positive-profit fee is displayed. Zero-profit ties are displayed as exit.';
 html('result','<h2>'+title+'</h2><p>'+reason+'</p>');
 html('metrics',[
 ['Optimal fee p*',money(before.p)+' → '+money(after.p),delta===null?'No fee comparison without trade':'Change: '+(delta>0?'+':'')+money(delta)],
 ['Human jobs sold D*',fmt(before.D)+' → '+fmt(after.D),pct(before.q)+' → '+pct(after.q)+' of '+fmt(N)+' potential customers'],
 ['Total profit Π*',money(before.profit)+' → '+money(after.profit),'For the whole market; not per customer']
 ].map(v=>'<div class="metric"><span class="label">'+v[0]+'</span><strong>'+v[1]+'</strong><small>'+v[2]+'</small></div>').join(''));
 const periods=[['Before',x.a0,before],['After',x.a1,after]];
 if(mode==='two'){
 html('buyers','<div class="customer-cards">'+[['A','Routine use',x.L],['B','High-value use',x.H]].map(([id,label,v])=>'<div class="customer-card"><h3>Customer '+id+' · '+label+'</h3><p>Human gross value v<sub>'+id+'</sub> = <b>'+money(v)+'</b> (assumed)</p>'+table(['Period','Human utility v − p*','Free-AI utility a','Choice'],periods.map(([period,a,r])=>{let human=r.p===null?null:v-r.p,choose=human!==null&&human>=a-1e-8;return {cells:[period,human===null?'Unavailable':money(human),money(a),choose?'<b>Human</b>'+(Math.abs(human-a)<1e-8?' · equal utility':''):'AI']};}))+'</div>').join('')+'</div><p class="footnote">At equal utility, a customer chooses human service. Setting the fee an arbitrarily small amount lower removes this tie without changing the mechanism.</p>');
 }else{
 html('buyers','<p>Any customer with <b>v ≥ p + a</b> buys human service. The cutoff at the optimal fee is <b>'+ (before.p===null?'no trade':money(before.p+x.a0))+'</b> before and <b>'+(after.p===null?'no trade':money(after.p+x.a1))+'</b> after.</p><p>Valuations average <b>'+money(M.mean(x,mode,shape))+'</b>. Fractional jobs are expected quantities in a population model, not fractions of an individual customer.</p>');
 }
 let dr=[];periods.forEach(([period,a,r])=>{r.candidates.filter(t=>mode==='two'||t.feasible).sort((u,v)=>u.p-v.p).forEach(t=>dr.push({chosen:r.p!==null&&Math.abs(t.p-r.p)<1e-7,cells:[period,t.label,money(t.p),fmt(t.D),t.feasible?money(t.profit):'Not viable',r.p!==null&&Math.abs(t.p-r.p)<1e-7?'Best':'']}));dr.push({chosen:r.p===null,cells:[period,'No human sales','—','0','$0',r.p===null?'Best':'']});});
 html('decisions',table(['Period','Candidate','Fee p','Jobs D','Total profit Π','Choice'],dr));
 html('solverNote',mode==='two'?'<p>Between customer exit thresholds, demand is constant and profit rises with the fee. The only relevant positive-sale candidates are p = L − a and p = H − a. Compare their profits with exit. A candidate below cost is not viable.</p>':'<p>Demand is linear between valuation boundaries. On each interval, write Q = α − βp. Profit per potential customer is (p − c)(α − βp). When β > 0, its stationary fee is (α + βc)/(2β). The solver checks every feasible stationary point, all boundaries, and exit. It does not rely on a coarse price grid.</p>');
 let pmax=Math.max(x.H,1),ps=Array.from({length:301},(_,i)=>i*pmax/300);
 [x.a0,x.a1].forEach(a=>[x.L-a,x.L+x.w-a,x.H-x.w-a,x.H-a].filter(p=>p>=0&&p<=pmax).forEach(p=>ps.push(p,Math.min(pmax,p+1e-5))));
 ps.sort((a,b)=>a-b);
 const colors=['#155cd0','#087d72'];
 let demand=periods.map(([,a],i)=>({color:colors[i],points:ps.map(p=>[p,N*M.share(p,a,x,mode,shape)])}));
 html('demandChart',chart({series:demand,xmax:pmax,ymax:N,xlabel:'Human fee p ($ per job)',ylabel:'Jobs demanded D',cutoffs:demandCutAnnotations(),markers:periods.map(([label,,r],i)=>({x:r.p,y:r.D,color:colors[i],label}))}));
 $('probe').max=pmax;x.probe=Math.min(x.probe,pmax);$('probe').value=x.probe;probe();
 let profit=periods.map(([,a],i)=>({color:colors[i],points:ps.map(p=>[p,M.evaluate(p,a,x,mode,shape).profit])})),pv=profit.flatMap(s=>s.points.map(t=>t[1]));
 html('profitChart',chart({series:profit,xmax:pmax,ymin:Math.min(0,...pv),ymax:Math.max(1,...pv)*1.05,xlabel:'Human fee p ($ per job)',ylabel:'Total profit Π ($)',cutoffs:demandCutAnnotations(),markers:periods.map(([label,,r],i)=>({x:r.p,y:r.profit,color:colors[i],label}))}));
 $('densityPanel').hidden=mode==='two';
 if(mode==='continuous'){
 let vs=[x.L,x.H,...Array.from({length:300},(_,i)=>x.L+(x.H-x.L)*i/299)];
 if(shape==='segmented')vs.push(x.L+x.w-1e-6,x.L+x.w,x.H-x.w-1e-6,x.H-x.w);
 vs.sort((a,b)=>a-b);let ys=vs.map(v=>[v,M.density(v,x,shape)]);
 html('densityChart',chart({series:[{points:ys,color:'#7362ad'}],xmin:x.L,xmax:x.H,ymax:Math.max(...ys.map(t=>t[1]))*1.1,xlabel:'Gross human-service value v ($)',ylabel:'Density f(v) (per $)',cutoffs:(shape==='uniform'?[{value:x.L,label:'L = '+fmt(x.L),color:'#7362ad'},{value:x.H,label:'H = '+fmt(x.H),color:'#7362ad'}]:[{value:x.L,label:'L = '+fmt(x.L),color:'#7362ad'},{value:x.L+x.w,label:'L+w = '+fmt(x.L+x.w),color:'#7362ad'},{value:x.H-x.w,label:'H−w = '+fmt(x.H-x.w),color:'#7362ad'},{value:x.H,label:'H = '+fmt(x.H),color:'#7362ad'}])}));
 $('densityNote').textContent=shape==='uniform'?'Every equal-width valuation interval contains the same share of customers. The area under the density is 1. Mean = (L + H)/2.':'The lower group spans '+money(x.L)+'–'+money(x.L+x.w)+' with share '+pct(1-x.s)+'. The upper group spans '+money(x.H-x.w)+'–'+money(x.H)+' with share '+pct(x.s)+'. The middle gap is '+money(x.H-x.L-2*x.w)+'. Density height is not a purchase probability; area is probability.';
 }
 let amax=Math.max(x.H-x.c+10,x.a1+10,10),agrid=Array.from({length:351},(_,i)=>i*amax/350);
 if(mode==='two'){let threshold=2*x.L-x.H-x.c;if(threshold>=0&&threshold<=amax)agrid.push(threshold,threshold+1e-5);}
 M.criticalAI(x,mode,shape).forEach(k=>agrid.push(Math.max(0,k.a-1e-5),k.a,k.a+1e-5));agrid.push(x.a0,x.a1);agrid.sort((a,b)=>a-b);
 const critical=M.criticalAI(x,mode,shape),pathPoints=[];
 agrid.forEach(a=>{pathPoints.push([a,M.solve(a,x,mode,shape).p]);if(critical.some(k=>k.kind==='jump'&&Math.abs(k.a-a)<1e-9))pathPoints.push([a,null]);});
 const criticalMarkers=critical.flatMap(k=>k.kind==='jump'?[{x:k.a,y:k.pLeft,color:'#814b98',label:money(k.pLeft),title:'Chosen fee at the tie (lower-fee rule)'},{x:k.a,y:k.pRight,color:'#814b98',open:true,label:money(k.pRight),title:'Right-hand limit just above the switch'}]:[{x:k.a,y:k.pLeft,color:k.kind==='exit'?'#b23f41':'#814b98',open:k.kind==='exit',label:money(k.pLeft),title:k.kind==='exit'?'Fee approaches cost from the left; no traded fee at exit':'Continuous pricing boundary'}]);
 html('pathChart',chart({series:[{color:'#087d72',points:pathPoints}],xmax:amax,ymax:x.H,xlabel:'AI net value a ($ equivalent per job)',ylabel:'Optimal human fee p* ($)',cutoffs:aiCutAnnotations(),markers:[...periods.map(([label,a,r],i)=>({x:a,y:r.p,color:colors[i],label})),...criticalMarkers]}));
 $('pathNote').textContent=mode==='two'?'The two pricing strategies tie at a† = 2L − H − c = '+money(2*x.L-x.H-x.c)+'. Within either strategy, a $1 AI improvement lowers the fee by $1; the upward jump can occur only when the provider switches customers.':shape==='uniform'?'With uniform valuations and fixed human cost, the optimal fee never increases as AI becomes more valuable. This is an important counterexample.':'The fee is recomputed over all price intervals. Concentrated customer groups can produce a switch in the targeted market even without two-point valuations. Connecting lines guide the eye; an optimal-price jump is possible.';
 $('pathNote').textContent+=' Filled purple dots show the selected fee at a boundary. An open purple dot shows the fee approached just above a jump; both fee candidates tie at the boundary, and the lower one is displayed. An open red dot is the fee limit before exit; there is no traded fee at exit. No vertical segment is an attainable intermediate fee.';
 effects();worked(before,after,N);
}
function probe(){let a=M.evaluate(x.probe,x.a0,x,mode,shape),b=M.evaluate(x.probe,x.a1,x,mode,shape);$('probeValue').textContent=money(x.probe);html('probeResult','<p>At this same fee: <b>'+fmt(a.D)+'</b> jobs before and <b>'+fmt(b.D)+'</b> after. Total profit: <b>'+money(a.profit)+'</b> before; <b>'+money(b.profit)+'</b> after. This is a trial fee, not a new optimization result.</p>');}
function effects(){html('effects',table(['Parameter increased','Holding everything else fixed'],[
 ['L','Raises A’s willingness to pay and the highest fee that retains both customers. In the continuous model it moves the lower valuation endpoint; check the w constraint.'],
 ['H','Raises B’s willingness to pay and makes the high-value market more attractive. In the continuous model it moves the upper endpoint.'],
 ['a','Reduces every buyer’s human premium v − a. At every fixed p, demand weakly falls. The optimal fee may rise only through a change in the best target market.'],
 ['c','Lowers profit at every fee with sales. Can change the optimal target market or make human service unprofitable.'],
 ['N','Continuous model only: multiplies jobs and total profit; the optimal fee and purchase share stay unchanged.'],
 ['s','Separated groups only: shifts buyers toward the high-value interval. It changes the shape and mean of valuations, not any individual endpoint.'],
 ['w','Separated groups only: spreads each group inward and reduces the empty middle. The fee response need not be monotone. When w = (H − L)/2 and s = 0.5, the distribution is exactly uniform.']
 ].map(cells=>({cells}))));}
function worked(b,a,N){
 html('workedExample','<h2>Your current scenario, with numbers substituted</h2><p>Selected model: <b>'+(mode==='two'?'two customers':shape+' continuous valuations')+'</b>. The inputs are L = '+fmt(x.L)+', H = '+fmt(x.H)+', c = '+fmt(x.c)+', a₀ = '+fmt(x.a0)+', a₁ = '+fmt(x.a1)+', N = '+fmt(N)+'.</p>'+
 (mode==='two'?'<div class="formula">Before: p<sub>both</sub> = '+fmt(x.L)+' − '+fmt(x.a0)+' = '+fmt(x.L-x.a0)+'<br>Π<sub>both</sub> = 2 × ('+fmt(x.L-x.a0)+' − '+fmt(x.c)+') = '+fmt(2*(x.L-x.a0-x.c))+'<br>p<sub>B</sub> = '+fmt(x.H)+' − '+fmt(x.a0)+' = '+fmt(x.H-x.a0)+'<br>Π<sub>B</sub> = '+fmt(x.H-x.a0)+' − '+fmt(x.c)+' = '+fmt(x.H-x.a0-x.c)+'</div><div class="formula">After: p<sub>both</sub> = '+fmt(x.L-x.a1)+', Π<sub>both</sub> = '+fmt(2*(x.L-x.a1-x.c))+'<br>p<sub>B</sub> = '+fmt(x.H-x.a1)+', Π<sub>B</sub> = '+fmt(x.H-x.a1-x.c)+'</div><p>These are candidate formulas. Reject negative/below-cost prices and compare the remaining profits with zero.</p>':'<div class="formula">Before: D* = N × Q(p*,a₀) = '+fmt(N)+' × '+fmt(b.q,4)+' = '+fmt(b.D)+'<br>After: D* = N × Q(p*,a₁) = '+fmt(N)+' × '+fmt(a.q,4)+' = '+fmt(a.D)+'</div>')+
 '<p>The computed best fee is <b>'+money(b.p)+'</b> before and <b>'+money(a.p)+'</b> after. Total profit is <b>'+money(b.profit)+'</b> before and <b>'+money(a.profit)+'</b> after. Values change when you edit the assumptions in the model tab.</p>');
}
function lessons(){
 const steps=[
 ['Define the economic question','One human provider sells one standardized finished service at one posted fee. A buyer is the person or business buying that service—not that business’s own clients. Each buyer needs at most one output. Translation and document preparation are examples, not separate modeled industries.'],
 ['Specify what is held fixed','Human output quality, the human valuation distribution, marginal cost c, and the number of potential buyers N stay fixed between periods. Only the free AI outside option improves from a₀ to a₁. The provider has market power and can choose its fee.'],
 ['Give each alternative a utility','Gross human value v is what the completed service is worth before payment. AI’s a is its benefit net of time and effort; its marginal monetary fee is set to zero. The units are dollars or dollar-equivalent utility. A benchmark score is not a.','U<sub>human</sub>(v,p) = v − p<br>U<sub>AI</sub> = a ≥ 0 &nbsp;&nbsp; U<sub>none</sub> = 0'],
 ['Turn a utility comparison into a purchase rule','A customer buys human service if its utility is at least as large as the free AI alternative. The maximum acceptable human fee r is calculated—not independently assumed.','v − p ≥ a &nbsp; ⇔ &nbsp; p ≤ v − a<br>r(v,a) = v − a'],
 ['Count the two customers','Customer A has v = L; customer B has v = H, with H > L. Both have the same AI value a and need one job. The indicator 1{condition} equals 1 when the condition holds and 0 otherwise.','D(p,a) = 1{p+a ≤ L} + 1{p+a ≤ H}<br>Q(p,a) = D(p,a)/2'],
 ['Let the human provider optimize','Revenue is pD. Variable cost is cD. The provider chooses the fee with the highest total profit. The star means “optimal.” It is not another input. With two customers, only two positive-sale candidate fees matter.','Π(p,a) = (p − c)D(p,a)<br>p*(a) ∈ argmax<sub>p≥c</sub> Π(p,a), also comparing exit<br>p<sub>both</sub> = L − a; Π<sub>both</sub> = 2(L − a − c)<br>p<sub>B</sub> = H − a; Π<sub>B</sub> = H − a − c'],
 ['Derive the possible price increase','Equating the two candidate profits gives the switching value a†. A strict increase between periods requires a switch from both customers to B and H − L > a₁ − a₀, with positive-profit sales. Within either strategy, price falls as a increases.','a† = 2L − H − c<br>p*(a₁) − p*(a₀) = H − L − (a₁ − a₀) &nbsp; [only for a both-to-B switch]'],
 ['Replace two points with a demand distribution','V is a randomly selected buyer’s gross human value. F(t) is the share with value at most t. For a continuous distribution, the equality point has zero mass. The survival function 1 − F is the share above the cutoff.','Q(p,a) = Pr(V ≥ p+a) = 1 − F(p+a)<br>D(p,a) = NQ(p,a)'],
 ['Start with a uniform distribution','Assume values are evenly spread from L to H. Clipping means limiting a number to the range 0 to 1. The demand curve slopes downward. At fixed cost, its optimal fee cannot increase with AI value.','Q(p,a) = clip((H − a − p)/(H − L), 0, 1)<br>p* = max{L − a, (H − a + c)/2}, if a+c < H<br>If a+c ≥ H, there is no strictly profitable sale.'],
 ['Allow separated groups without adding individual types','A share 1 − s is uniform on [L,L+w]; a share s is uniform on [H−w,H]. The constraint 0 < w ≤ (H−L)/2 prevents overlap. Demand is a weighted sum of two continuous survival functions. This checks whether the mechanism survives when valuations are not just two points.','Q(p,a) = (1−s) clip((L+w−a−p)/w,0,1)<br>+ s clip((H−a−p)/w,0,1)<br>Π(p,a) = N(p−c)Q(p,a)']
 ];
 html('steps',steps.map(([title,body,formula],i)=>'<article class="step"><span class="step-number">'+(i+1)+'</span><div><h3>'+title+'</h3><p>'+body+'</p>'+(formula?'<div class="formula">'+formula+'</div>':'')+'</div></article>').join(''));
 const definitions=[
 ['L, H','Lower and upper gross human values','$ per job','Assumed','Two customers: their exact values. Continuous: distribution endpoints. H > L.'],
 ['c','Human provider’s cost of one completed job','$ per job','Assumed','Held fixed across the AI change; non-negative.'],
 ['a₀, a₁','Net utility from the free AI option before / after','$ equivalent per job','Assumed','Common across customers; 0 ≤ a₀ ≤ a₁.'],
 ['v, V','Individual gross human value; random population value','$ per job','Assigned by setup','Two customers use L and H; continuous values follow F.'],
 ['N','Potential customers / jobs','Count','Fixed / assumed','Fixed at 2 in the simple model; entered in the continuous model.'],
 ['s','Upper-group population share','Fraction','Assumed','Only the segmented continuous distribution; 0 ≤ s ≤ 1.'],
 ['w','Within-group interval width','$','Assumed','Only the segmented distribution; 0 < w ≤ (H−L)/2.'],
 ['p','A possible posted human fee','$ per job','Trial / choice','The provider varies it during optimization; the trial slider is optional.'],
 ['r = v−a','Maximum human fee a buyer accepts','$ per job','Calculated','Can be negative: the buyer then rejects every non-negative human fee.'],
 ['U','Net utility from a choice','$ equivalent','Calculated','Human: v−p. AI: a. No service: 0.'],
 ['F(t), f(v)','Cumulative distribution and density','Fraction; per $','Defined by assumptions','F gives cumulative mass; area under f gives probability. Here t is a valuation cutoff, usually p+a.'],
 ['Q(p,a)','Share buying human service','0–1 fraction','Calculated','A population proportion, not a dollar amount.'],
 ['D(p,a)','Human jobs demanded','Jobs','Calculated','NQ; exactly 0, 1, or 2 for two customers.'],
 ['Π(p,a)','Total provider profit','$','Calculated','(p−c)D; includes no fixed operating cost.'],
 ['p*, D*, Π*','Optimal fee, corresponding sales and profit','Various','Calculated','Outputs from maximizing profit; * is not multiplication.'],
 ['a†','Two-customer switching value of AI','$ equivalent','Calculated','2L−H−c. May lie outside the feasible range.'],
 ['α, β','Intercept and slope of a local linear Q = α−βp','Fraction; per $','Calculated','Used only by the piecewise solver. These are coefficients, distinct from customer A and customer B.'],
 ['clip(z,0,1)','Restrict z to the [0,1] interval','Function','Calculated','max(0,min(1,z)); z is a temporary arithmetic expression.'],
 ['argmax','Value of p that gives the highest profit','Operator','Calculated','All interval candidates plus exit are compared.']
 ];
 html('dictionary',table(['Symbol','Meaning','Units','Input or output?','Interpretation'],definitions.map(v=>({cells:[v[0],v[1],v[2],'<span class="'+(/Assumed|Trial|Fixed|Assigned/.test(v[3])?'input-tag':'output-tag')+'">'+v[3]+'</span>',v[4]]}))));
 html('limits','<h2>Interpretation and limits</h2><ul><li>The mechanism is market selection, not a higher valuation caused by AI. At any fixed fee, improving AI weakly reduces human demand. Maximized profit cannot increase when only a rises.</li><li>Using AI and human service together is excluded: buyers need one finished outcome. Hybrid production and AI-driven human cost savings are possible extensions.</li><li>If AI value differs across buyers, the relevant object is the distribution of V − Aᵢ, where Aᵢ is a buyer-specific random AI value. Separate human and AI samples cannot identify this joint distribution without extra assumptions.</li><li>Zero profit is displayed as exit. For positive-profit ties, the lower fee is shown. In the two-customer model, indifferent buyers choose human service.</li><li>“Can increase” is conditional, not a prediction for every service. Competition, capacity, quality changes, bargaining, entry, and fixed costs are outside this baseline.</li><li>Changes to user inputs are scenarios. None is a causal estimate from the data.</li></ul>');
}
function chooseModel(value){mode=value;controls();update();}
function preset(value){x={...M.defaults};if(value==='fall'){if(mode==='two')x.a1=30;else shape='uniform';}if(value==='rise'&&mode==='continuous')shape='segmented';if(value==='exit')x.a1=140;$('shape').value=shape;controls();update();}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-page],.page').forEach(e=>e.classList.remove('active'));b.classList.add('active');$(b.dataset.page).classList.add('active');});
$('twoModel').onclick=()=>chooseModel('two');$('curveModel').onclick=()=>chooseModel('continuous');
$('shape').onchange=e=>{shape=e.target.value;controls();update();};$('reset').onclick=()=>preset('rise');
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>preset(b.dataset.preset));
$('probe').oninput=e=>{x.probe=Number(e.target.value);probe();};
function downloadCSV(rows,name){let keys=Object.keys(rows[0]),quote=v=>'"'+String(v??'').replaceAll('"','""')+'"',csv=keys.map(quote).join(',')+'\r\n'+rows.map(r=>keys.map(k=>quote(r[k])).join(',')).join('\r\n');let u=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('export').onclick=()=>{if(!M.errors(x,mode,shape).length)downloadCSV(M.rows(x,mode,shape),'MODEL_SCENARIO_'+mode+'.csv');};
lessons();showAssumptions();controls();update();


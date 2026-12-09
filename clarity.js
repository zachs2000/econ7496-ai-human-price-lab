'use strict';
function priceCuts(a,period,color){
 let points=mode==='two'?[[x.L-a,'L'],[x.H-a,'H']]:shape==='uniform'?[[x.L-a,'All'],[x.H-a,'Zero']]:[[x.L-a,'L'],[x.L+x.w-a,'L+w'],[x.H-x.w-a,'H−w'],[x.H-a,'H']];
 return points.map(([value,label])=>({value,label:label+' − a'+period+' = '+fmt(value),color}));
}
function demandCutAnnotations(){return [{value:x.c,label:'Cost c = '+fmt(x.c),color:'#93501e'},...priceCuts(x.a0,'₀','#155cd0'),...priceCuts(x.a1,'₁','#087d72')];}
function aiCutAnnotations(){return [{value:x.a0,label:'Before a₀ = '+fmt(x.a0),color:'#155cd0'},{value:x.a1,label:'After a₁ = '+fmt(x.a1),color:'#087d72'},...M.criticalAI(x,mode,shape).map(k=>({value:k.a,label:k.label+' = '+fmt(k.a),color:k.kind==='exit'?'#b23f41':'#814b98'}))];}
function showAssumptions(){
 const rows=[
 ['Human seller','One provider chooses one posted fee p for everyone. It has market power, no capacity limit, and knows the values or their distribution.','Keeps the pricing decision solvable. This is not a competitive industry equilibrium.'],
 ['AI option','One AI service is available at zero marginal monetary fee. Its provider does not choose a price or strategy inside the model.','AI is an exogenous outside option, not a second optimizing firm. A fixed subscription can be treated as already paid.'],
 ['Customer roles','The customer buys a finished service, for example a document or a translation. The customer can be a person or a business.','A business’s own clients are not separate buyers in this model. A high-stakes use can make the same human output more valuable.'],
 ['Two-customer version','Customer A has gross human value L. Customer B has gross human value H, with H > L. Each needs one job.','Exactly two people/businesses, not two large groups. Market size is fixed at N = 2.'],
 ['Continuous version','Many buyers have V drawn from a specified distribution. N scales the expected number of jobs.','Uniform valuations are the benchmark. Two separated continuous bands check whether the price jump survives beyond two points.'],
 ['Choice and utility','Choose one human output, one AI output, or neither. Human utility is v−p; AI utility is a; neither gives 0.','No AI-plus-human bundle or draft-review option. AI time/effort costs are already deducted in a.'],
 ['Before / after','Only a changes from the assumed a₀ to the assumed a₁. Human values, quality, marginal cost c, buyer count and distribution stay fixed.','Isolates an outside-option change. These are hypothetical comparisons, not dates or observed AI releases.'],
 ['Pricing and costs','One common fee; constant nonnegative human cost c per completed job; no fixed operating cost.','With customer-specific prices, both two-buyer fees v−a would fall. With perfect competition and p=c, this markup mechanism is absent.'],
 ['Timing and ties','For each AI value, the seller anticipates buyer choices and reoptimizes independently. Buyers choose human at equal utility. Positive-profit price ties use the lower fee; zero-profit ties use exit.','No adjustment costs, learning, repeated-game strategy or dynamic path is modeled.'],
 ['Human production','Human quality and c do not improve when AI improves.','Real providers may use AI themselves. Cost savings, quality changes, entry and hybrid production need additional mechanisms.']
 ];
 html('assumptions', '<h2>Who is in the model, and what is simplified?</h2><p><b>One human seller + one exogenous AI option + buyers.</b> The seller chooses the fee; buyers choose their service. The model solves the human seller’s pricing problem. It does not solve a game between an AI firm and a human firm.</p><div class="table-wrap">'+table(['Element','Baseline assumption','Why this matters'],rows.map(cells=>({cells})))+'</div>');
}
function showComparison(before,after,N){
 let rows=[
 ['Human value: lower endpoint / customer A','Assumed, fixed',money(x.L),money(x.L)],
 ['Human value: upper endpoint / customer B','Assumed, fixed',money(x.H),money(x.H)],
 ['Human cost c per completed job','Assumed, fixed',money(x.c),money(x.c)],
 ['Potential customers N','Fixed between scenarios',fmt(N),fmt(N)]
 ];
 if(mode==='continuous')rows.push(['Valuation distribution','Assumed, fixed',shape==='uniform'?'Uniform':'Separated groups; s = '+fmt(x.s)+', w = '+money(x.w), 'Same distribution']);
 rows.push(['AI net value a','ONLY changed input',money(x.a0),money(x.a1)],['Best human fee p*','Calculated by maximizing profit',money(before.p),money(after.p)],['Human jobs sold D*','Calculated from buyer choices',fmt(before.D),fmt(after.D)],['Total human profit Π*','Calculated: (p*−c)D*',money(before.profit),money(after.profit)]);
 html('comparison','<h2>1. What exactly does “before vs after” compare?</h2><p>Two hypothetical versions of the <b>same market</b>. We assume AI becomes more useful by <b>'+money(x.a1-x.a0)+'</b> per job. This change is an input; the model does not estimate it from a benchmark or a dataset.</p><div class="table-wrap">'+table(['Quantity','Input or result?','Before: AI value a₀ = '+money(x.a0),'After: AI value a₁ = '+money(x.a1)],rows.map((cells,i)=>({cells,chosen:cells[0]==='AI net value a'})))+'</div><p class="footnote">“AI value” is net benefit in dollar equivalents, not the AI company’s price. Free AI can still be valuable. The two best human fees are solved separately; they are not assumed.</p>');
 function proof(label,a,r){
 let pa=x.L-a,pb=x.H-a;
 let text='<h3>'+label+': AI utility = '+money(a)+'</h3>';
 if(mode==='two'){
 text+='<p>A accepts at most <b>L−a = '+money(pa)+'</b>.<br>B accepts at most <b>H−a = '+money(pb)+'</b>.</p>';
 text+='<div class="formula">Serve both:<br>p = '+fmt(x.L)+' − '+fmt(a)+' = '+money(pa)+'<br>Π = ('+fmt(pa)+' − '+fmt(x.c)+') × 2 = '+money(2*(pa-x.c))+'</div>';
 text+='<div class="formula">Serve B only:<br>p = '+fmt(x.H)+' − '+fmt(a)+' = '+money(pb)+'<br>Π = ('+fmt(pb)+' − '+fmt(x.c)+') × 1 = '+money(pb-x.c)+'</div>';
 text+='<p>Reject fees below cost; also compare exit profit of $0.</p>';
 }else{
 text+='<p>At a trial fee p, buyers need v ≥ p + '+fmt(a)+'. Calculate their share Q from the selected distribution, then D = '+fmt(N)+'Q.</p>';
 text+='<div class="formula">Choose p to maximize<br>Π(p) = (p−'+fmt(x.c)+') × '+fmt(N)+' × Q(p,'+fmt(a)+')</div><p>The solver checks all feasible boundary fees, interior profit maxima, and exit. The expanded candidate table below shows the comparison.</p>';
 }
 return text+'<p class="decision"><b>Best: '+(r.p===null?'exit':money(r.p)+' per job; '+fmt(r.D)+' human jobs')+'.</b><br>Total profit = '+money(r.profit)+'.</p>';
 }
 html('recompute','<h2>2. How is each best fee calculated?</h2><div class="comparison-cards"><section>'+proof('Before',x.a0,before)+'</section><section>'+proof('After',x.a1,after)+'</section></div>');
 let delta=before.p!==null&&after.p!==null?after.p-before.p:null;
 let insight=delta>1e-7?'The fee rises even though every buyer’s maximum acceptable human fee falls. The seller changes which customers it serves.':delta===null?'Without positive-profit sales in both scenarios, there is no traded-fee comparison.':'This scenario does not produce a price increase. Better AI need not make human service more expensive.';
 html('meaning','<h2>What is the research question—not just the calculation?</h2><p><b>When does a better outside option make a seller abandon lower-value demand instead of cutting its fee enough to retain it?</b> '+insight+'</p><p>The counterintuitive point is a difference between <b>individual willingness to pay</b> and the <b>seller’s chosen common fee</b>. In the default two-customer example, B’s maximum falls from $105 to $80, but B’s actual fee rises from $65 to $80 because A no longer constrains the seller’s preferred price.</p><p>This is a conditional market-selection mechanism. Uniform demand gives a useful counterexample. The model does not show that AI always raises human fees, that human sellers earn more, or that actual market prices have already risen.</p>');
 showCutoffs(before,after);
}
function showCutoffs(before,after){
 let buyerRows=mode==='two'?[
 ['L−a','Highest fee that keeps customer A (and therefore both)',money(x.L-x.a0),money(x.L-x.a1),'Above it, A switches to AI. At equality A stays.'],
 ['H−a','Highest fee accepted by customer B',money(x.H-x.a0),money(x.H-x.a1),'Above it, no customer buys human service. At equality B stays.']
 ]:shape==='uniform'?[
 ['L−a','Full-coverage fee boundary',money(x.L-x.a0),money(x.L-x.a1),'Above it, some lower-valuation buyers leave.'],
 ['H−a','Zero-demand fee boundary',money(x.H-x.a0),money(x.H-x.a1),'At or above it, continuous human demand is zero.']
 ]:[
 ['L−a','Lower band starts leaving',money(x.L-x.a0),money(x.L-x.a1),x.s===1?'Inactive: no lower-band buyers.':'Just above it, demand falls below full coverage.'],
 ['L+w−a','Lower band finishes leaving',money(x.L+x.w-x.a0),money(x.L+x.w-x.a1),x.s===1?'Inactive: no lower-band buyers.':'Demand reaches s; the lower band has left.'],
 ['H−w−a','Upper band starts leaving',money(x.H-x.w-x.a0),money(x.H-x.w-x.a1),x.s===0?'Inactive: no upper-band buyers.':'Just above it, demand falls below s.'],
 ['H−a','Upper band finishes leaving',money(x.H-x.a0),money(x.H-x.a1),x.s===0?'Inactive: no upper-band buyers.':'At or above it, demand is zero.']
 ];
 buyerRows.push(['c','Break-even fee per human job',money(x.c),money(x.c),'Below c, each completed human job loses money. At c, total profit is zero.']);
 let cuts=M.criticalAI(x,mode,shape),sellerRows=cuts.map(k=>({cells:[fmt(k.a),k.label,k.detail,k.kind==='jump'?'Left limit '+money(k.pLeft)+'; right limit '+money(k.pRight):k.kind==='exit'?'Trade ends; fee becomes undefined':'Both fee formulas give '+money(k.pLeft)]}));
 let acrit=2*x.L-x.H-x.c;
 let explanation=mode==='two'?'<div class="formula">AI strategy threshold a† = 2L−H−c = '+fmt(acrit)+'<br>AI exit threshold a_exit = H−c = '+fmt(x.H-x.c)+'</div><p>At a†, serving both and serving B earn the same profit. With the lower-fee tie rule, both are served at that exact point. Above it, B only is preferred until exit. '+(acrit<0?'The switch lies below the allowed a≥0 range: there is no feasible both-to-B switch.':'')+'</p><p>A strict fee rise across your two scenarios requires <b>a₀ ≤ a† &lt; a₁ &lt; H−c</b> and <b>a₁−a₀ &lt; H−L</b>. Crossing a† alone is insufficient if the AI improvement is too large. The possible fee change after a switch is H−L−(a₁−a₀).</p>':shape==='uniform'?'<div class="formula">Full-to-partial coverage boundary a = 2L−H−c = '+fmt(acrit)+'<br>AI exit threshold a_exit = H−c = '+fmt(x.H-x.c)+'</div><p>The first formula looks like the two-customer threshold, but has a different meaning here: the full-coverage price L−a meets the interior price (H−a+c)/2. They are equal at the boundary, so there is <b>no upward price jump</b>. '+(acrit<0?'This boundary is below zero, so positive-profit sales start in the partial-coverage regime.':'')+'</p>':'<p>There is no universal two-customer a† formula for this continuous mixture. The displayed AI thresholds are calculated from <b>feasibility boundaries and equality of candidate profits</b>, then retained only when the globally optimal pricing branch changes. A “target-market switch” has a fee jump; a “pricing boundary” is continuous. At s=0 or s=1 only one band remains, so the relevant endpoints are that band’s endpoints.</p><details><summary>Candidate formulas used to locate mixture thresholds</summary><div class="formula">Full coverage: p = L−a<br>Partial lower band: p = [L−a+c+w/(1−s)]/2 (s&lt;1)<br>Whole upper band: p = H−w−a<br>Partial upper band: p = (H−a+c)/2 (s&gt;0)</div><p>Each candidate is used only inside its demand interval and when p≥c. Their profits are compared with each other and zero. At s=0 or s=1, the remaining band is solved as a single uniform distribution. At a price tie the lower fee is chosen. The plotted jump endpoints are left and right limits, not two simultaneous fees.</p></details>';
 html('cutoffs','<h2>What each cutoff means</h2><p><b>Demand/profit charts vary the human fee p.</b> Their vertical lines are price boundaries, separately computed for the before and after AI values. A negative price boundary lies outside the nonnegative fee chart; those buyers already prefer AI at every feasible positive fee.</p><div class="table-wrap">'+table(['Price cutoff','Meaning','Before','After','What happens across it?'],buyerRows.map(cells=>({cells})))+'</div><h3 class="subhead">The AI path chart varies a instead</h3>'+explanation+'<div class="table-wrap">'+(sellerRows.length?table(['AI value a','Point on the AI path','Economic meaning','Fee behavior'],sellerRows):'<p>No positive-profit market exists for any a≥0 under the current costs. There is no feasible strategy switch to mark.</p>')+'</div><p class="footnote">Input markers a₀ and a₁ are the two assumed AI scenarios. They are not economic critical values. The circle markers p* are calculated optima. Cost c is a price floor for profitable sales. These three roles are distinct.</p>');
 html('relationships','<h2>How parameters move the thresholds</h2><p>Hold the other inputs fixed. These statements concern the two-customer model unless stated otherwise; changes must still satisfy H&gt;L and the distribution constraints.</p><div class="table-wrap">'+table(['Increase','Customer price thresholds','AI strategy threshold a†=2L−H−c','AI exit threshold H−c'],[
 ['L by $1','L−a rises $1; H−a unchanged','Rises $2: keeping both stays attractive longer','Unchanged'],
 ['H by $1','H−a rises $1; L−a unchanged','Falls $1: focusing on B becomes attractive sooner','Rises $1'],
 ['c by $1','Neither buyer’s maximum fee changes','Falls $1: the low-margin extra sale is less attractive','Falls $1'],
 ['a by $1','Both maximum human fees fall $1','a moves toward/across the fixed threshold; the threshold itself does not change','a moves toward the fixed exit point'],
 ['N (continuous only)','No change to price boundaries','No change to optimal-fee or AI regime thresholds','No change; only jobs and total profit scale'],
 ['s (mixture only)','Geometric band boundaries stay fixed; masses change','Recalculate candidate profits; do not use the two-customer formula','H−c while s>0; at s=0 use L+w−c'],
 ['w (mixture only)','L+w−a moves right; H−w−a moves left','Shrinks the empty middle; recompute global switches','H−c while s>0; at s=0 the upper support changes']
 ].map(cells=>({cells})))+'</div><p>For the uniform benchmark, the same 2L−H−c boundary separates full and partial coverage, without a jump. In full coverage dp*/da=−1; in partial coverage dp*/da=−1/2. For two customers dp*/da=−1 within either target strategy, with a possible upward jump at a†.</p>');
}

function showResultSummary(before,after,N,delta){
 const icons=[
  '<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="7.5" cy="7.5" r="1"/>',
  '<circle cx="8" cy="7" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 4v3"/>',
  '<path d="M3 3v18h18M7 17v-5M12 17V8M17 17V4"/>'
 ];
 const signed=v=>(v>0?'+':'')+money(v);
 const cards=[
  ['Optimal human fee',money(before.p),money(after.p),delta===null?'No traded-fee comparison':signed(delta)+' per job',before.p,after.p],
  ['Human jobs sold',fmt(before.D),fmt(after.D),(after.D-before.D>0?'+':'')+fmt(after.D-before.D)+' jobs · '+pct(after.q)+' of market after',before.D,after.D],
  ['Total human profit',money(before.profit),money(after.profit),signed(after.profit-before.profit)+' for the whole market',before.profit,after.profit]
 ];
 html('metrics',cards.map((v,i)=>{
  const max=Math.max(v[4]||0,v[5]||0,1);
  return '<div class="metric"><span class="metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[i]+'</svg></span><span class="label">'+v[0]+'</span><div class="metric-values"><div><small>Before</small><strong>'+v[1]+'</strong></div><span class="metric-arrow" aria-hidden="true">→</span><div><small>After</small><strong>'+v[2]+'</strong></div></div><div class="mini-bars" aria-hidden="true"><i class="before" style="width:'+100*(v[4]||0)/max+'%"></i><i class="after" style="width:'+100*(v[5]||0)/max+'%"></i></div><small class="metric-change">'+v[3]+'</small></div>';
 }).join(''));
 html('scenarioSnapshot','<span>ONLY CHANGED INPUT</span><b>AI net value: <em>Before '+money(x.a0)+'</em> → <em>After '+money(x.a1)+'</em></b><small>Human values, cost and market size stay fixed.</small>');
 const critical=M.criticalAI(x,mode,shape);
 html('criticalSummary',critical.length?critical.map(k=>{
  const crossing=x.a0<=k.a&&x.a1>k.a;
  let label=k.kind==='exit'?'Human-service exit':k.kind==='jump'?'Target-market switch':'Coverage / pricing boundary';
  let detail=k.kind==='exit'?'At or above this AI value: no profitable human sales.':k.kind==='jump'?'Fee jumps from '+money(k.pLeft)+' toward '+money(k.pRight)+' just above this point.':'The optimal fee changes slope; there is no price jump.';
  let state=k.kind==='exit'?(x.a1>=k.a?'After: no human sales':'After: below exit'):crossing?'Your scenarios cross this cutoff':x.a1<=k.a?'Both scenarios at or below it':'Both scenarios above it';
  return '<div class="cutoff-card '+(k.kind==='exit'?'exit':'')+'"><span>'+label+'</span><strong>a = '+money(k.a)+'</strong><p>'+detail+'</p><small>'+state+'</small></div>';
 }).join(''):'<p>No positive-profit human market exists for any nonnegative AI value under these assumptions.</p>');
}

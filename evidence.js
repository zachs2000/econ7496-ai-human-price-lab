'use strict';
const R=RESEARCH, base='data/research/';
const link=(file,label)=>'<a href="'+base+file+'" download>'+label+'</a>';
html('dataContent',`
<div class="reading wide">
<article class="panel"><h2>Start here: what is WTP, and what do these datasets measure?</h2>
<p><b>WTP = willingness to pay.</b> It means the maximum amount someone says they would pay for the specified output. “WPT” is a transposition of these letters. A WTP of $5 means “I would pay at most $5 in this survey scenario”; it does not mean a $5 purchase happened.</p>
<div class="table-wrap">${table(['Concept','Meaning','Observed here?'],[
['Gross human value v','Value before paying the human fee; relative to no service in the model.','Not directly established. The empirical exercise assumes stated human WTP is a proxy.'],
['AI value a','Net benefit from the free AI option, in dollar equivalents.','Not measured by these two datasets for the modeled choice. It remains an assumed scenario input.'],
['Human premium r = v−a','Maximum fee acceptable when free AI is the alternative.','Not directly elicited in the selected consumer experiment.'],
['Actual fee p','The seller’s price for a comparable completed job.','Neither dataset gives the price panel needed for our repricing test.'],
['Reported WTP','A hypothetical survey response about a described output.','Yes, in the consumer experiment. This is not p or automatically v−a.']
].map(cells=>({cells})))}</div>
<p><b>Avoid double subtraction:</b> if future data directly ask the maximum extra fee over using free AI, that response already measures the human premium r. We should not subtract a from it again. The current dashboard’s empirical exercise instead makes the explicit proxy assumption WTP ≈ v.</p></article>
<article class="panel"><h2>Two candidate datasets, two different research questions</h2>
<div class="table-wrap">${table(['','Consumer production experiment','AI-at-work survey'],[
['Source study','Langer & Maymin (2026), “When intelligence is cheap, mindfulness is priceless.”','Epoch AI / Ipsos, July 2026 polling on AI usage.'],
['Original question','How do descriptions of human versus AI production, including descriptions of human engagement, affect stated value?','How do employed U.S. adults use AI for work tasks, and what work does AI take over?'],
['Research design','Consumer experiments with different production-description groups; six output/product valuations per respondent.','A weighted cross-sectional survey; this is not a randomized AI-quality experiment.'],
['One raw row','One respondent record, containing WTP for six products plus condition, quality ratings and screening fields.','One employed adult respondent, containing answers to many AI-use questions and a survey weight.'],
['One cleaned row','One retained respondent × one product. Six rows belong to the same respondent.','One respondent with answer status, weight, and Q15 substitution indicators.'],
['Fields used here','study_id, condition, product, wtp_raw_usd, wtp_clean_usd, record_order.','final_weight, q15_answered, any_substitution and ten task indicators.'],
['What the data represent','Statements of hypothetical maximum payments, under different descriptions. Separate groups are not the same buyers before and after an upgrade.','Retrospective self-reports of AI doing tasks once delegated to contractors or coworkers. They are not counts of transactions.'],
['Role in this project','Inspect valuation heterogeneity; try the observed human-WTP distribution in an explicitly conditional pricing exercise.','Check whether the substitution premise has descriptive support in actual reported work use.'],
['What they cannot identify','A change in free-AI utility, human production cost, actual seller fees, or a before/after repricing effect.','Human WTP, monetary AI utility, fees, price elasticities, or an exogenous AI-quality improvement.']
].map(cells=>({cells})))}</div>
<p>The source links, original files and cleaning records are below. These candidates were retained for <b>partial model checks</b>, not labeled as datasets that fully validate the central price-rise prediction.</p></article>
<article class="panel"><h2>What these data can test</h2>
<div class="table-wrap">${table(['Question','Available evidence','Conclusion allowed'],[
['Do human-service valuations vary across customers?','Consumer experiment: individual stated WTP by product and production description.','Inspect the distribution and test sensitivity to its shape. WTP is a proxy, not automatically the model’s gross value.'],
['Can AI replace work previously delegated to people?','Epoch/Ipsos survey: Q15, weighted reported substitution.','A descriptive check of the outside-option premise. It combines contractors and coworkers.'],
['Does better free AI cause the same human provider to raise its fee?','Neither dataset observes this treatment and outcome together.','Not established. The dashboard demonstrates a mechanism, not an estimated causal price effect.']
].map(cells=>({cells})))}</div>
<p><a href="Data_and_Testing_Note.html">Open the concise submission note</a>. Original files, cleaned tables, dictionaries, and reproducible cleaning scripts are downloadable below. All model settings remain assumptions.</p></article>

<article class="panel"><h2>Dataset 1: willingness to pay for human and AI production</h2>
<p><a href="https://www.frontiersin.org/journals/artificial-intelligence/articles/10.3389/frai.2026.1914761/full" target="_blank" rel="noreferrer">Langer &amp; Maymin (2026), Frontiers in Artificial Intelligence</a>. The public supplement contains 1,794 deidentified consumer records. Each respondent values six products under one production description. Analyze each product separately; six product responses are not six independent people. The article and associated materials are distributed under CC BY, subject to any separately credited material.</p>
<p>The writing/essay item is the closest illustration here to a substitutable service output. Bread, a bowl, and other items are retained for transparency, not treated as the same service market. Price anchors were shown, so responses may cluster at those anchors.</p>
<div class="downloads">${link('consumer/Langer_consumer_deidentified.csv','Original consumer CSV')}${link('consumer/consumer_cleaned_long.csv','Cleaned long CSV')}${link('consumer/consumer_field_dictionary.csv','Field dictionary')}${link('consumer/consumer_cleaning_log.json','Cleaning log')}${link('consumer/consumer_exclusions.csv','Excluded rows and reasons')}${link('consumer/clean_consumer_data.py','Reproduce cleaning')}<a href="https://public-pages-files-2025.frontiersin.org/articles/1914761/file/Supplementary_file_1.zip/1914761_supplementary-file_1/1">Publisher’s complete ZIP</a></div>
<details><summary>Exactly what was cleaned</summary>
<div class="table-wrap">${table(['Stage (sequential)','Study 1','Study 2'],[
['Original respondent records',1198,596],['Removed: failed arithmetic check',11,1],['Removed next: less than 60 seconds',7,6],['Removed next: duplicate participant',0,'Not an exclusion in this registered rule'],['Removed next: incorrect condition recall',174,'Not an exclusion in this registered rule'],['Retained respondents',1006,589],['Rows after six-product reshape',6036,3534]
].map(cells=>({cells})))}</div>
<p>Study 1: cap each WTP at 10 times its product’s reference price, then winsorize at pooled within-product 2.5th and 97.5th percentiles. Study 2: cap at 5 times the reference price, with no winsorization. These reproduce the authors’ registered primary rules; they were not selected to obtain a price increase. Both sample sizes and all normalized condition means match the publisher’s reproduction results.</p>
<p>The clean file retains the original WTP, processed WTP, treatment flags and record identifier. The explorer’s “Raw” setting uses the same retained sample before monetary treatment, so the difference isolates capping/winsorization. Sample-selection sensitivity requires using the exclusion file and original data. Zero is a real response; no values were imputed. Reference prices: bread $6, diagnosis $150, painting $200, music $10, essay $5, bowl $35.</p>
<p>${link('consumer/consumer_treatment_log.csv','Counts changed and exact cutoffs')} · ${link('consumer/consumer_wtp_summary.csv','All descriptive summaries')} · ${link('consumer/Langer_reproduce_consumer.py','Publisher’s analysis code')}</p></details>
<h3 class="subhead">Explore the observed WTP distribution</h3>
<div class="data-controls"><label>Study<select id="dsStudy"><option value="study1">Study 1: generic human / artisan / AI</option><option value="study2">Study 2: mindful human / mindless human / AI</option></select></label><label>Product<select id="dsProduct"><option value="essay">Essay / written output</option><option value="diagnosis">Diagnosis</option><option value="music">Music</option><option value="painting">Painting</option><option value="bread">Bread</option><option value="bowl">Bowl</option></select></label><label>WTP version<select id="dsVariant"><option value="clean">Registered cleaning</option><option value="raw">Raw WTP, same retained sample</option></select></label></div>
<div id="wtpStats" class="table-wrap"></div><div id="wtpLegend" class="legend"></div><div id="wtpChart"></div><p id="wtpNote" class="footnote"></p>
<p><b>How to read this:</b> at each threshold on the horizontal axis, the curve shows the fraction stating at least that WTP. It is an empirical survival curve. It does not measure actual purchases at posted fees, and the AI group is not the human group after an AI upgrade.</p>
</article>

<article class="panel"><h2>Use the observed distribution in a conditional model exercise</h2>
<details open><summary>From data to a model calculation, one step at a time</summary><ol>
<li><b>Select a comparable subgroup:</b> Study 1, generic-human condition, writing item. There are n=292 retained responses. Here n is the data sample size; it is not the model’s adjustable market size N.</li>
<li><b>Take the reported WTP values:</b> keep both raw and cleaned amounts. Do not combine all products or subtract the mean of the separate AI group from each human respondent.</li>
<li><b>Add the proxy assumption:</b> use each WTP as a draw of gross human value V. This assumes the survey measure is informative about the model’s value relative to no service. It is not established by the experiment.</li>
<li><b>Choose—not estimate—the missing inputs:</b> specify human cost c and common AI values a₀ and a₁. These are sensitivity settings, not measured prices, costs, or treatment effects.</li>
<li><b>Construct demand:</b> at every hypothetical human fee p, count the WTP values at least p+a and divide by n. That gives Q̂(p,a). Ties are included, consistent with the model’s choice rule.</li>
<li><b>Reoptimize in each scenario:</b> evaluate (p−c)Q̂ at every observed reservation-fee threshold WTPᵢ−a and compare with exit. This gives profit per potential buyer. Multiplying by N changes quantities and total profit, not the chosen fee.</li>
<li><b>Compare and interpret:</b> a calculated price rise would show that this empirical proxy distribution can generate the mechanism under the chosen assumptions. It would not show that an observed AI upgrade caused sellers to reprice. A decline is a legitimate result and should not be discarded.</li></ol></details>
<p>Use <b>Study 1, generic human, writing item</b> (292 respondents). For this exercise only, treat stated WTP as gross human value V. Choose an assumed common AI value a and human cost c. This is a transparent sensitivity exercise using a real distribution; these AI values, costs, and resulting fees are not measured observations.</p>
<div class="formula">Q̂(p,a) = (1/n) Σ 1{WTPᵢ ≥ p+a}<br>p* ∈ argmax (p−c)Q̂(p,a), compared with exit</div>
<div class="data-controls"><label>AI value before ($ equivalent)<input id="empA0" type="number" min="0" max="100" step="0.1" value="1"></label><label>AI value after ($ equivalent)<input id="empA1" type="number" min="0" max="100" step="0.1" value="2"></label><label>Human cost ($/job)<input id="empCost" type="number" min="0" max="100" step="0.1" value="0.5"></label></div>
<div id="empResult" aria-live="polite"></div><div class="legend"><i class="line before"></i>Before <i class="line after"></i>After</div><div id="empChart"></div>
<p class="footnote">Both raw and cleaned WTP are evaluated. Atoms caused by rounded responses or caps can create artificial pricing jumps; a jump in this exercise is not evidence of separated real-world customer markets. Bootstrapping at the respondent level, alternate exclusion rules, and smoothing/interval sensitivity would be appropriate next robustness checks.</p>
</article>

<article class="panel"><h2>Dataset 2: reported substitution toward AI at work</h2>
<p><a href="https://epoch.ai/data/polling/2026-07" target="_blank" rel="noreferrer">Epoch AI / Ipsos, July 2026</a>. Public microdata contain 1,103 employed U.S. adult respondents and 333 columns. The focused cleaned file keeps only a generated row index, final survey weight, Q15 answer status, and substitution indicators. License: CC BY 4.0; credit Epoch AI and Ipsos.</p>
<div class="downloads">${link('epoch/polling_on_ai_usage_jul_2026_microdata.csv','Original survey CSV')}${link('epoch/epoch_q15_cleaned.csv','Cleaned Q15 CSV')}${link('epoch/epoch_q15_field_dictionary.csv','Field dictionary')}${link('epoch/ipsos_jul_2026_questionnaire.pdf','Questionnaire')}${link('epoch/epoch_cleaning_log.json','Cleaning log')}${link('epoch/clean_epoch.py','Reproduce cleaning')}</div>
<div class="result"><h3>${fmt(R.epoch.weighted_pct_valid_answers,1)}% reported at least one listed substitution</h3><p>212 yes / 1,087 valid answers; 16 missing. The displayed percentage uses survey weights. A reported task was previously delegated to a contractor or coworker and is now handled mostly or entirely by AI. This is neither a count of lost jobs nor a human-service price change.</p></div>
<div class="table-wrap">${table(['Task reported as substituted','Respondents selecting','Weighted % of valid answers'],R.epoch_tasks.map(r=>({cells:[r.task,r.n_selected,fmt(Number(r.weighted_pct_valid_answers),1)+'%']})))}</div>
<details><summary>Cleaning, denominator, and interpretation</summary><p>Verified 1,103 unique source respondent IDs and positive finite weights. Replaced IDs with a row index in the focused export. Checked Q15 codes and contradictions. The 16 all-−1 records remain blank in outcomes; they were not recoded as “no.” No other records were dropped, no weights were changed, and no outcomes were imputed.</p>
<div class="formula">Weighted share = Σ(weight × any substitution) / Σ(weight)<br>= 219.2814 / 1087.3108 = 20.17% (valid answers only)</div>
<p>Several tasks can be selected, so task percentages do not sum to 100%. The approximate 95% Kish/Wilson interval is 17.87%–22.67%; it does not capture reporting bias or all survey-design uncertainty. Dividing documented reports by all sample weights gives 19.88%, a separate denominator sensitivity, not an assumption that missing answers mean “no.”</p>
<p>This supports the possibility of a substitution channel. It does not isolate purchased services from coworkers, observe a, measure willingness to pay, or identify an exogenous AI improvement. It cannot be merged to the consumer data at person or market level.</p><p><b>Do not plug 20.17% into s or 1−Q.</b> It is a weighted share of respondents reporting any listed substitution, not a high-valuation customer share or the fraction abandoning one specific service at a known fee. The focused data do not isolate free AI from paid AI use.</p></details></article>

<article class="panel"><h2>A feasible testing plan, with clear endpoints</h2>
<ol><li><b>Completed: audit and clean.</b> Preserve raw files, verify source hashes, reproduce registered consumer exclusions, retain survey missingness and weights, and publish dictionaries.</li>
<li><b>Completed: descriptive premise checks.</b> Inspect product-specific human WTP and weighted reported substitution. Do not pool products or infer individual human-minus-AI values from separate experimental groups.</li>
<li><b>Completed: conditional demand exercise.</b> Substitute the empirical human WTP distribution into Q̂ under explicit proxy and common-a assumptions. Compare raw and cleaned results. A rise, fall, or exit is reported as calculated, not selected for confirmation.</li>
<li><b>Needed for a direct demand test:</b> observe the same service choice at randomized human fees and randomized access to lower/higher-quality free AI. Hold task requirements and human quality fixed; measure choices and AI time/effort costs. Estimate Q(p,a) from choice frequencies rather than a benchmark score. If respondents face multiple tasks, cluster inference by respondent.</li>
<li><b>Needed for the central pricing claim:</b> observe or experimentally elicit providers’ chosen fees, completed jobs and costs under the AI treatments. Check a within-provider fee rise alongside customer exit, holding task mix, human quality and costs fixed. An optimized fee calculated from estimated demand is a structural prediction; actual repricing is a separate outcome.</li></ol>
<p><b>Evidence that would count against this explanation:</b> no sufficiently profitable upper-valuation segment; no customer exit; measured human quality or costs changing enough to explain the price; or observed fees failing to follow the predicted targeting switch. These tests keep the hypothesis falsifiable.</p>
<p><b>Current scope for ECON 7496:</b> a solved baseline model, transparent demand-shape comparisons, two reproducible public-data premise checks, and a conditional empirical-distribution exercise. A causal test of market repricing requires additional data. No claim of theoretical priority is made.</p></article>
</div>`);

function quant(v,p){let a=[...v].sort((u,w)=>u-w),h=(a.length-1)*p,j=Math.floor(h);return a[j]+(h-j)*(a[Math.min(j+1,a.length-1)]-a[j]);}
const colors=['#155cd0','#087d72','#9a5ca6'];
function survival(v,t){return v.filter(z=>z>=t-1e-9).length/v.length;}
function stepPoints(values,limit,shift=0){let xs=[0,limit];values.forEach(v=>{let t=v-shift;if(t>=0&&t<=limit)xs.push(t,Math.min(limit,t+1e-6));});return xs.sort((a,b)=>a-b).map(p=>[p,survival(values,p+shift)]);}
function drawWTP(){let st=$('dsStudy').value,prod=$('dsProduct').value,variant=$('dsVariant').value,groups=R.consumer[st][prod],entries=Object.entries(groups),limit=Math.max(...entries.flatMap(([,g])=>g[variant]));
 html('wtpStats',table(['Production description','n','Mean WTP ($)','Median ($)','25th–75th percentile ($)','Max ($)'],entries.map(([cond,g])=>{let v=g[variant];return {cells:[cond,v.length,money(v.reduce((a,b)=>a+b,0)/v.length),money(quant(v,.5)),money(quant(v,.25))+'–'+money(quant(v,.75)),money(Math.max(...v))]};})));
 html('wtpLegend',entries.map(([cond],i)=>'<span style="color:'+colors[i]+'">'+cond+'</span>').join(' '));
 html('wtpChart',chart({series:entries.map(([,g],i)=>({color:colors[i],points:stepPoints(g[variant],limit)})),xmax:Math.max(1,limit),ymax:1,xlabel:'WTP threshold ($ for selected product)',ylabel:'Share stating at least this WTP'}));
 $('wtpNote').textContent='Full observed range shown; extreme raw responses can compress the useful range. This is '+variant+' WTP for the retained '+st.replace('study','Study ')+' sample. Production-condition comparisons do not measure an AI-quality improvement.';
}
function empiricalBest(v,a,c){let best={p:null,q:0,profit:0};[...new Set(v.map(w=>w-a))].filter(p=>p>=c).sort((a,b)=>a-b).forEach(p=>{let q=survival(v,p+a),profit=(p-c)*q;if(profit>best.profit+1e-10)best={p,q,profit};});return best;}
function drawEmpirical(){let ids=['empA0','empA1','empCost'],vals=ids.map(id=>$(id).value===''?NaN:Number($(id).value)),[a0,a1,c]=vals;
 if(vals.some(v=>!Number.isFinite(v)||v<0||v>100)||a1<a0){html('empResult','<p class="error">Enter numbers from 0 to 100 and set AI value after at least as high as before.</p>');html('empChart','');return;}
 let g=R.consumer.study1.essay.human,rows=[];
 ['raw','clean'].forEach(variant=>{let v=g[variant],b=empiricalBest(v,a0,c),a=empiricalBest(v,a1,c);rows.push({cells:[variant==='raw'?'Raw WTP':'Registered cleaning',money(b.p),money(a.p),pct(b.q)+' → '+pct(a.q),money(b.profit)+' → '+money(a.profit),a.p===null||b.p===null?'No comparable traded fee':a.p>b.p+1e-8?'Increase':a.p<b.p-1e-8?'Decrease':'Unchanged']});});
 html('empResult',table(['WTP version','Calculated fee before','Calculated fee after','Calculated purchase share','Profit / potential customer','Conditional result'],rows)+'<p>These results use real WTP observations and assumed c = '+money(c)+', a₀ = '+money(a0)+', a₁ = '+money(a1)+'. The solver checks every observed willingness-to-pay threshold and exit. Rounded survey values and cleaning rules can strongly influence the maximum.</p>');
 let limit=Math.max(...g.clean);html('empChart',chart({series:[{color:colors[0],points:stepPoints(g.clean,limit,a0)},{color:colors[1],points:stepPoints(g.clean,limit,a1)}],xmax:limit,ymax:1,xlabel:'Hypothetical human fee p ($)',ylabel:'Calculated share Q̂ (cleaned WTP)'}));
}
['dsStudy','dsProduct','dsVariant'].forEach(id=>$(id).onchange=drawWTP);['empA0','empA1','empCost'].forEach(id=>$(id).oninput=drawEmpirical);drawWTP();drawEmpirical();

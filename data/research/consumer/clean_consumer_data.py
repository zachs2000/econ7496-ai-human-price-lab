"""Independent reproduction of consumer sample/cleaning, Python standard library.
Run python clean_consumer_data.py. Original data are never changed.
Rules follow Langer & Maymin (2026) registered primary analyses in the supplied
reproduce_consumer.py. This script does not execute the publisher's code.
"""
from pathlib import Path
import csv, json, math, hashlib, statistics
HERE = Path(__file__).resolve().parent
RAW = HERE / 'Langer_consumer_deidentified.csv'
REF = dict(bread=6, diagnosis=150, painting=200, music=10, essay=5, bowl=35)

def write_csv(name, rows):
    with (HERE/name).open('w', newline='', encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n'); w.writeheader();w.writerows(rows)

def quantile(values,p):
    v=sorted(values); h=(len(v)-1)*p; j=int(h)
    return v[j]+(h-j)*(v[min(j+1,len(v)-1)]-v[j])

def main():
    rawhash=hashlib.sha256(RAW.read_bytes()).hexdigest()
    with RAW.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
    assert len(rows)==1794
    for r in rows:
        for k in ['duration_seconds']+['wtp_'+p for p in REF]:
            r[k]=float(r[k]); assert math.isfinite(r[k]) and r[k]>=0
    source=json.loads((HERE/'Langer_consumer_results.json').read_text())
    result={'raw_rows':len(rows),'raw_sha256':rawhash,'flow':{},'treatment':[], 'summary':[]}
    clean=[]; exclusions=[]; browser={}
    for study in ['study1','study2']:
        current=sorted([r for r in rows if r['study_id']==study],key=lambda r:int(r['record_order']))
        flow={'raw':len(current)}
        rules=[('failed_arithmetic',lambda r:r['attention_check_1']=='4'),
               ('under_60_seconds_after_arithmetic',lambda r:r['duration_seconds']>=60)]
        for name,keep in rules:
            removed=[r for r in current if not keep(r)];flow[name]=len(removed)
            exclusions.extend(dict(study_id=study,record_order=r['record_order'],reason=name) for r in removed)
            current=[r for r in current if keep(r)]
        if study=='study1':
            seen=set();unique=[];dups=[]
            for r in current:
                if r['participant_id'] in seen:dups.append(r)
                else:seen.add(r['participant_id']);unique.append(r)
            flow['duplicate_after_prior_exclusions']=len(dups)
            exclusions.extend(dict(study_id=study,record_order=r['record_order'],reason='duplicate') for r in dups)
            current=unique;flow['registered_sensitivity_without_recall_exclusion']=len(current)
            removed=[r for r in current if r['attention_check_2']!=r['condition']]
            flow['failed_condition_recall_after_prior_exclusions']=len(removed)
            exclusions.extend(dict(study_id=study,record_order=r['record_order'],reason='failed_condition_recall') for r in removed)
            current=[r for r in current if r['attention_check_2']==r['condition']]
        flow['registered_primary']=len(current)
        for k,v in flow.items():
            if k in source[study]['flow']:assert v==source[study]['flow'][k],(study,k,v)
        assert len(current)==(1006 if study=='study1' else 589)
        result['flow'][study]=flow;browser[study]={}
        for product,ref in REF.items():
            cap=(10 if study=='study1' else 5)*ref
            vals=[min(r['wtp_'+product],cap) for r in current]
            low,high=(quantile(vals,.025),quantile(vals,.975)) if study=='study1' else (0,cap)
            tr={'study_id':study,'product':product,'reference_usd':ref,'cap_usd':cap,'winsor_lower_usd':low if study=='study1' else '', 'winsor_upper_usd':high if study=='study1' else '', 'n_capped':0,'n_winsor_changed':0,'n_total_changed':0}
            browser[study][product]={}
            for r,capped in zip(current,vals):
                original=r['wtp_'+product];processed=max(low,min(high,capped))
                capflag=int(original>cap);winflag=int(processed!=capped)
                tr['n_capped']+=capflag;tr['n_winsor_changed']+=winflag;tr['n_total_changed']+=int(original!=processed)
                record=dict(study_id=study,record_order=int(r['record_order']),condition=r['condition'],product=product,reference_usd=ref,wtp_raw_usd=original,wtp_clean_usd=processed,was_capped=capflag,was_winsorized=winflag,quality_rating=float(r['quality_'+product]))
                clean.append(record)
                browser[study][product].setdefault(r['condition'],{'raw':[],'clean':[]})['raw'].append(original)
                browser[study][product][r['condition']]['clean'].append(processed)
            result['treatment'].append(tr)
            for cond,g in browser[study][product].items():
                for variant in ['raw','clean']:
                    v=g[variant]
                    result['summary'].append(dict(study_id=study,condition=cond,product=product,variant=variant,n=len(v),mean=statistics.mean(v),median=statistics.median(v),p25=quantile(v,.25),p75=quantile(v,.75),min=min(v),max=max(v),n_zero=sum(t==0 for t in v)))
        # Independent numeric comparison to publisher's normalized condition means.
        for cond in browser[study]['essay']:
            values=[r['wtp_clean_usd']/r['reference_usd'] for r in clean if r['study_id']==study and r['condition']==cond]
            reported=source[study]['primary']['condition_summary'][cond]['mean']
            assert abs(statistics.mean(values)-reported)<1e-10,(study,cond)
    assert len(clean)==9570
    result['clean_long_rows']=len(clean);result['excluded_respondent_rows']=len(exclusions)
    result['checks']='Both study sample sizes and all normalized condition means match publisher reproduction results to 1e-10.'
    result['interpretation']='Stated willingness to pay, not actual market prices. Conditions are separate samples, not paired human/AI valuations. Products repeat within respondent; do not treat six products as independent people.'
    write_csv('consumer_cleaned_long.csv',clean);write_csv('consumer_exclusions.csv',exclusions)
    write_csv('consumer_wtp_summary.csv',result['summary']);write_csv('consumer_treatment_log.csv',result['treatment'])
    (HERE/'consumer_cleaning_log.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    (HERE/'consumer_browser.json').write_text(json.dumps(browser,separators=(',',':')),encoding='utf-8')
    definitions=[('study_id','Study 1 or Study 2; never pool conditions across studies'),('record_order','Non-temporal source row identifier; links six product rows for one retained response'),('condition','Assigned human/AI production description; separate groups'),('product','One of six items; analyze separately'),('reference_usd','Price anchor supplied by original study, USD'),('wtp_raw_usd','Original stated willingness to pay, USD, retained sample'),('wtp_clean_usd','After registered cap and (Study 1 only) winsorization, USD'),('was_capped','1 if original exceeded registered cap; otherwise 0'),('was_winsorized','1 if capped value changed by pooled product quantile rule; otherwise 0'),('quality_rating','Original quality rating; not used to estimate the pricing model')]
    write_csv('consumer_field_dictionary.csv',[dict(field=k,definition=v) for k,v in definitions])
    print(json.dumps({k:result[k] for k in ['raw_rows','flow','clean_long_rows','checks']},indent=2))

if __name__=='__main__':main()

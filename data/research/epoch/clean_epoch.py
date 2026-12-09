"""Reproduce the focused Epoch Q15 cleaning with Python 3 standard library only.
Run: python clean_epoch.py
Input is the unchanged public CSV in this script's directory.
Outputs contain a generated row index, final survey weights, and Q15 fields only.
"""
from pathlib import Path
import csv
import hashlib
import json
import math
from decimal import Decimal

HERE = Path(__file__).resolve().parent
RAW = HERE / 'polling_on_ai_usage_jul_2026_microdata.csv'
EXPECTED_SHA256 = '37e79dab48df759c755c05d6c10c53d128b5ad0250953e9a08a86fe3b8e6ac14'
SOURCE = 'https://epoch.ai/data/polling/2026-07'
TASKS = [
    'Maintaining operational records',
    'Developing organizational policies, systems, or processes',
    'Reading documents or materials to inform work processes',
    'Determining values or prices of goods or services',
    'Analyzing data or evaluating its quality or accuracy',
    'Designing computer or information systems or applications',
    'Preparing documentation for contracts, applications, or permits',
    'Explaining or providing information to clients or customers',
    'Advising others on business or operational matters',
    'Assessing student capabilities, needs, or performance',
]


def write_csv(name, records, fieldnames=None):
    with (HERE / name).open('w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames or list(records[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(records)


def weight_sum(records):
    return sum((Decimal(r['final_weight']) for r in records), Decimal('0'))


def wilson(p, n_eff, z):
    denominator = 1 + z*z/n_eff
    center = (p + z*z/(2*n_eff)) / denominator
    half = z * math.sqrt(p*(1-p)/n_eff + z*z/(4*n_eff*n_eff)) / denominator
    return [100*(center-half), 100*(center+half)]


def main():
    raw_hash = hashlib.sha256(RAW.read_bytes()).hexdigest()
    if raw_hash != EXPECTED_SHA256:
        raise ValueError('Raw input hash differs from audited release. Re-audit before cleaning.')
    with RAW.open(newline='', encoding='utf-8-sig') as f:
        raw_rows = list(csv.DictReader(f))
    assert len(raw_rows) == 1103 and len(raw_rows[0]) == 333
    assert len({r['CaseID'] for r in raw_rows}) == len(raw_rows)
    assert all(r['DOV_EMPLOYED'] == '1' for r in raw_rows)
    cleaned = []
    for row_index, raw in enumerate(raw_rows, 1):
        weight = Decimal(raw['weight'])
        assert weight.is_finite() and weight > 0
        values = [raw[f'Q15_{i}'] for i in range(1, 12)]
        assert set(values) <= {'0', '1', '-1'}, (row_index, values)
        # Negative codes are outside questionnaire response categories; never recode to 0.
        missing = all(value == '-1' for value in values)
        assert missing or all(value in {'0', '1'} for value in values), 'Partial missing or invalid Q15 response'
        if not missing:
            chosen = any(value == '1' for value in values[:10])
            assert (values[10] == '1') == (not chosen), 'None/task selection inconsistency'
        record = {
            'row_index': row_index,
            'final_weight': raw['weight'],
            'q15_answered': 0 if missing else 1,
            'q15_status': 'missing_unlabelled_negative_code' if missing else 'answered',
            'any_substitution': '' if missing else int(chosen),
            'none_of_listed_tasks': '' if missing else int(values[10]),
        }
        for i, value in enumerate(values[:10], 1):
            record[f'substitution_task_{i:02d}'] = '' if missing else int(value)
        cleaned.append(record)
    write_csv('epoch_q15_cleaned.csv', cleaned)
    # Reopen exported bytes to ensure the missing/zero distinction survived serialization.
    with (HERE/'epoch_q15_cleaned.csv').open(newline='', encoding='utf-8') as f:
        saved = list(csv.DictReader(f))
    valid = [r for r in saved if r['q15_answered'] == '1']
    missing_rows = [r for r in saved if r['q15_answered'] == '0']
    assert len(saved) == 1103 and len(valid) == 1087 and len(missing_rows) == 16
    assert all(r['any_substitution'] == '' and all(r[f'substitution_task_{i:02d}'] == '' for i in range(1, 11)) for r in missing_rows)
    yes = [r for r in valid if r['any_substitution'] == '1']
    assert len(yes) == 212
    sw = weight_sum(valid)
    all_sw = weight_sum(saved)
    yes_sw = weight_sum(yes)
    p = float(yes_sw/sw)
    n_eff = float(sw*sw / sum((Decimal(r['final_weight'])**2 for r in valid), Decimal('0')))
    summary = {
        'dataset': 'Epoch AI / Ipsos July 2026 AI-at-work survey',
        'source_url': SOURCE,
        'license': 'CC BY 4.0. Credit Epoch AI and Ipsos.',
        'question': 'Any listed task previously delegated to a contractor or coworker that AI now performs mostly or entirely',
        'unit': 'respondent',
        'population': 'Employed US adults age 18+, English-language survey, July 10-19 2026',
        'clean_rows': len(saved),
        'valid_answer_n': len(valid),
        'missing_answer_n': len(missing_rows),
        'any_substitution_n': len(yes),
        'none_of_listed_tasks_n': len(valid)-len(yes),
        'weighted_valid_answer_sum': str(sw),
        'weighted_any_substitution_sum': str(yes_sw),
        'weighted_full_sample_sum': str(all_sw),
        'weighted_pct_valid_answers': 100*p,
        'unweighted_pct_valid_answers': 100*len(yes)/len(valid),
        'kish_effective_n_valid_answers': n_eff,
        'approx_95pct_wilson_interval_pct': wilson(p, n_eff, 1.959963984540054),
        'approx_90pct_wilson_interval_pct': wilson(p, n_eff, 1.6448536269514722),
        'interval_method': 'Approximate Wilson score interval with Kish effective sample size from respondent weights; does not address nonresponse or reporting bias.',
        'estimate_formula': '100 * sum(final_weight * any_substitution among q15_answered=1) / sum(final_weight among q15_answered=1)',
        'full_sample_documented_reports_pct': 100*float(yes_sw/all_sw),
        'full_sample_note': 'Denominator sensitivity only: weighted documented reports divided by all 1,103 weights matches the published per-task base convention. Missing responses remain missing in cleaned data. Do not label nonrespondents as no substitution.',
        'interpretation': '20.2% of valid-answer weighted respondents reported at least one listed task formerly delegated to a contractor or coworker now handled mostly or entirely by AI. This is a descriptive self-report, not a causal estimate or a price-response result.',
        'limitations': [
            'Contractors and coworkers are combined, so the outcome cannot isolate purchased outside services.',
            'A selected task is not the number of jobs displaced or the amount of human spending displaced.',
            'No human service prices, fees, spending, task quantities or one-time adoption cost amounts are observed.',
            'Valid-answer analysis assumes the weighted answering sample is appropriate; weighting does not automatically repair item nonresponse.',
            'No causal identification: AI adoption is endogenous and the measures are retrospective self-reports.'
        ],
    }
    (HERE/'epoch_q15_summary.json').write_text(json.dumps(summary, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
    task_summary = []
    for i, task in enumerate(TASKS, 1):
        selected = [r for r in valid if r[f'substitution_task_{i:02d}'] == '1']
        task_summary.append({
            'task_index': i, 'task': task, 'n_selected': len(selected),
            'n_answered': len(valid), 'n_missing': len(missing_rows),
            'weighted_pct_valid_answers': 100*float(weight_sum(selected)/sw),
            'weighted_pct_full_sample_published_base': 100*float(weight_sum(selected)/all_sw),
        })
    write_csv('epoch_q15_task_summary.csv', task_summary)
    fields = [
        {'field':'row_index','type':'integer','source':'generated 1-based input order','meaning':'Anonymous analysis row index, not a panel identifier','missing':'never'},
        {'field':'final_weight','type':'decimal','source':'weight','meaning':'Final Ipsos re-raked survey weight, unchanged','missing':'never'},
        {'field':'q15_answered','type':'integer 0/1','source':'Q15_1..Q15_11','meaning':'1 when all Q15 responses are valid 0/1; 0 for unlabelled negative-coded response','missing':'never'},
        {'field':'q15_status','type':'text category','source':'Q15_1..Q15_11','meaning':'answered or missing_unlabelled_negative_code','missing':'never'},
        {'field':'any_substitution','type':'nullable integer 0/1','source':'Q15_1..Q15_10','meaning':'1 if at least one listed task selected; 0 only for an answered response with none selected','missing':'blank when Q15 unanswered'},
        {'field':'none_of_listed_tasks','type':'nullable integer 0/1','source':'Q15_11','meaning':'1 when none of the above selected; 0 when at least one task selected','missing':'blank when Q15 unanswered'},
    ]
    for i, task in enumerate(TASKS, 1):
        fields.append({'field':f'substitution_task_{i:02d}','type':'nullable integer 0/1','source':f'Q15_{i}','meaning':'1 selected, 0 not selected: '+task,'missing':'blank when Q15 unanswered'})
    write_csv('epoch_q15_field_dictionary.csv', fields)
    log = {
        'script':'clean_epoch.py', 'input_file':RAW.name, 'input_sha256':raw_hash,
        'input_rows':len(raw_rows), 'output_rows':len(saved), 'rows_removed':0,
        'steps':[
            'Verified frozen raw SHA256, row/column count, unique raw CaseID and employment eligibility.',
            'Validated positive finite final weights and copied weight values without rounding or rescaling.',
            'Assigned generated row_index; omitted all source identifiers, demographic columns and free text.',
            'Validated Q15 answer domains, all-or-none negative-code pattern and exclusive none response.',
            'Converted all 11 negative Q15 codes for each of 16 rows to blank nullable fields; retained rows with explicit answered/status flags.',
            'Computed any_substitution only for valid answers; each respondent contributes at most one to any-task numerator.',
            'Exported cleaned respondent CSV and reread it to verify counts, nulls and preserved weights.',
            'Calculated weighted valid-answer descriptive rate, approximate effective-sample-size interval and separate full-sample denominator sensitivity.',
        ],
        'missing_policy':'Blank CSV fields mean missing. A genuine 0 remains 0. Negative code -1 is unlabelled in supplied SAV dictionary, so this log does not assert why it is missing.',
        'raw_files_modified':False,
        'checks':{'raw_rows':1103,'clean_rows':1103,'valid_answers':1087,'missing_answers':16,'any_yes':212,'none':875,'no_direct_identifiers_or_free_text_exported':True},
        'outputs':{}
    }
    for name in ['epoch_q15_cleaned.csv','epoch_q15_summary.json','epoch_q15_task_summary.csv','epoch_q15_field_dictionary.csv']:
        log['outputs'][name]={'sha256':hashlib.sha256((HERE/name).read_bytes()).hexdigest(),'bytes':(HERE/name).stat().st_size}
    (HERE/'epoch_cleaning_log.json').write_text(json.dumps(log,indent=2)+'\n',encoding='utf-8')
    explanation = f'''Epoch AI / Ipsos July 2026: cleaned substitution evidence\n\nThe respondent dataset retains all 1,103 records and the final Ipsos weight. It contains a generated row index and Q15 fields only. Direct source identifiers, demographics and free text are omitted. Each of the 16 negative-coded Q15 responses is missing, not zero. No records are dropped.\n\nAmong 1,087 valid answers, 212 respondents selected at least one task previously delegated to a contractor or coworker that AI now handles mostly or entirely. The weighted share is {100*p:.2f}% (about 20.2%). The approximate 95% Wilson interval using Kish effective sample size is {summary['approx_95pct_wilson_interval_pct'][0]:.2f}% to {summary['approx_95pct_wilson_interval_pct'][1]:.2f}%. Item nonresponse and reporting bias are not included in this interval.\n\nThe main denominator includes only valid answers. For comparison with the source publication's all-sample base convention, weighted documented reports divided by all 1,103 sample weights equal {summary['full_sample_documented_reports_pct']:.2f}%. This alternate denominator does not recode missing responses as no substitution.\n\nFor the ECON7496 pricing model, this survey supplies descriptive evidence that respondents report some substitution of AI for formerly delegated human tasks. Contractor and coworker substitution cannot be separated. It does not measure human service prices, spending, transaction quantities, or one-time AI adoption costs and cannot test a human-price response or identify causality.\n\nQ9-Q14 are documented in epoch_audit.json but intentionally excluded from this focused cleaned file. Their task follow-ups are conditional and limited to at most five tasks per user. Recalled before/current time is not a causal productivity comparison. Prompting and editing are recurring effort, not measured fixed adoption costs.\n\nFiles\n- epoch_q15_cleaned.csv: respondent-level analysis data (1,103 rows).\n- epoch_q15_field_dictionary.csv: every cleaned field and missing-value rule.\n- epoch_q15_task_summary.csv: ten task-level descriptive summaries with both denominators.\n- epoch_q15_summary.json: main calculation, numerator/denominator, uncertainty and limitations.\n- epoch_cleaning_log.json: transformations, checks and checksums.\n- clean_epoch.py: reproducible standard-library Python cleaning. Run python clean_epoch.py in this directory.\n\nSource: Epoch AI, Polling on AI usage (July 2026), with Ipsos. {SOURCE}. Accessed 9 December 2026. Data licensed CC BY 4.0: https://creativecommons.org/licenses/by/4.0/. The original CSV, SAV, questionnaire and methodology are retained unchanged.\n'''
    (HERE/'epoch_cleaning_explanation.txt').write_text(explanation, encoding='utf-8')
    assert hashlib.sha256(RAW.read_bytes()).hexdigest()==raw_hash
    print(json.dumps(summary, indent=2))

if __name__ == '__main__':
    main()

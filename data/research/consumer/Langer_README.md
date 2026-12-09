# Reproduction record

Run commands from the root of the extracted Supplementary Data archive. Python
3.12.3 and the exact package versions below were used for the release build.
The one-command release check is `./run_all.sh`. It verifies every scientific
input before running either analysis, then verifies every regenerated output.

## Consumer analyses

```bash
uv run --no-project \
  --with numpy==1.26.4 \
  --with pandas==3.0.5 \
  --with scipy==1.17.1 \
  --with matplotlib==3.11.1 \
  --with pingouin==0.6.1 \
  python analysis/reproduce_consumer.py
```

Input: `inputs/consumer_deidentified.csv`. The table contains 1,794 Study 1/2
records and only analysis-required columns. A non-temporal record-order field
preserves the registered first-record duplicate rule. Participant identifiers were
second-pseudonymized. Exact timestamps were converted to elapsed seconds;
session IDs, completion codes, and free text were removed.

Outputs: `reproduction/consumer_results.json`,
`reproduction/consumer_results.md`, `fig_consumer.pdf`, and
`fig_consumer.png`. The script implements the public registrations' exclusions
and WTP processing, preserves submitted-rule sensitivities, and generates the
three-panel consumer figure.

## AI corpus audit

```bash
python3 analysis/audit_ai.py
python3 analysis/audit_openai_rules.py
```

Outputs: `reproduction/ai_call_manifest.json`,
`reproduction/openai_june_adjudication.json`,
`reproduction/openai_clear_rule_audit.json`,
`reproduction/anthropic_surface_adjudication.json`, and
`reproduction/anthropic_blinded_regrade.json`. The manifest gives the included
count, family, provenance note, and SHA-256 hash for every source. It validates
all 800 hand-adjudicated Anthropic surface responses and three blinded regrade
samples totaling 160 responses. The exact included corpus is 4,240
invocations. The second audit script verifies a deterministic, task-stratified
90-response accuracy audit of the 734 clear OpenAI rule decisions. Agreement is
87/90 (96.7%; Wilson 95% CI 90.7%--98.9%); all three disagreements are
conservative rule false negatives. The audit labels were assigned by OpenAI
Codex based on GPT-5 and are not human inter-rater evidence. Both scripts make
no network or model calls.

One personal account email appearing incidentally in a free-text grading note was
redacted from the public archive; no response, grade, call count, or reported
result was changed.

## Environment and limits

The analysis archive contains no API credentials and makes no network model
calls. The March prompting archive lacks request scripts, timestamps, sampling
parameters, and provider-returned model identifiers; this provenance limitation
is preserved in the call manifest and article. The public consumer table is an
analysis release, not a verbatim export of the data-collection system.

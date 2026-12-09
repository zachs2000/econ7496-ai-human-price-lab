#!/usr/bin/env python3
"""Reproduce the registered-rule consumer analyses used in the revision.

Run from the revision directory with an isolated compatible environment:

  uv run --no-project --with 'numpy<2' --with pandas --with scipy \
    --with matplotlib --with pingouin python analysis/reproduce_consumer.py

The script reads only the de-identified combined survey file and writes a JSON
audit record, a compact Markdown report, and the revised consumer figure.
"""

from __future__ import annotations

import json
import itertools
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import pingouin as pg
from scipy import stats


HERE = Path(__file__).resolve().parent
REVISION = HERE.parent
PACKAGED_DATA = REVISION / "inputs" / "consumer_deidentified.csv"
LEGACY_DATA = REVISION.parent.parent / "survey" / "data_deidentified.csv"
DATA = PACKAGED_DATA if PACKAGED_DATA.exists() else LEGACY_DATA
OUT = REVISION / "reproduction"
OUT.mkdir(parents=True, exist_ok=True)

REF = {
    "bread": 6,
    "diagnosis": 150,
    "painting": 200,
    "music": 10,
    "essay": 5,
    "bowl": 35,
}
PRODUCTS = list(REF)
CREATIVE = ["painting", "music", "essay"]
FUNCTIONAL = ["bread", "diagnosis", "bowl"]


def py(value):
    """Convert NumPy/Pandas scalars recursively for stable JSON output."""
    if isinstance(value, dict):
        return {str(k): py(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, np.ndarray)):
        return [py(v) for v in value]
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        return float(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if pd.isna(value):
        return None
    return value


def holm(p_values):
    p_values = np.asarray(p_values, dtype=float)
    order = np.argsort(p_values)
    adjusted = np.empty(len(p_values))
    running = 0.0
    for rank, idx in enumerate(order):
        running = max(running, (len(p_values) - rank) * p_values[idx])
        adjusted[idx] = min(1.0, running)
    return adjusted


def cohen_d(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    pooled = np.sqrt(
        ((len(x) - 1) * x.var(ddof=1) + (len(y) - 1) * y.var(ddof=1))
        / (len(x) + len(y) - 2)
    )
    return (x.mean() - y.mean()) / pooled


def prepare_duration(frame):
    frame = frame.copy()
    if "duration_seconds" in frame:
        frame["duration_seconds"] = pd.to_numeric(
            frame["duration_seconds"], errors="coerce"
        )
    else:
        start = pd.to_datetime(frame["start_time"], utc=True, errors="coerce")
        end = pd.to_datetime(frame["end_time"], utc=True, errors="coerce")
        frame["duration_seconds"] = (end - start).dt.total_seconds()
    return frame


def registered_wtp(frame, cap_multiplier, winsorize):
    frame = frame.copy()
    for product, reference in REF.items():
        values = pd.to_numeric(frame[f"wtp_{product}"], errors="coerce")
        if cap_multiplier is not None:
            values = values.clip(upper=cap_multiplier * reference)
        if winsorize:
            low, high = values.quantile([0.025, 0.975])
            values = values.clip(lower=low, upper=high)
        frame[f"norm_{product}"] = values / reference
    frame["norm_overall"] = frame[[f"norm_{p}" for p in PRODUCTS]].mean(axis=1)
    return frame


def condition_summary(frame, conditions):
    result = {}
    for condition in conditions:
        x = frame.loc[frame["condition"].eq(condition), "norm_overall"]
        result[condition] = {
            "n": len(x),
            "mean": x.mean(),
            "sd": x.std(ddof=1),
            "se": x.sem(),
        }
    return result


def contrast(frame, first, second, alternative="two-sided"):
    x = frame.loc[frame["condition"].eq(first), "norm_overall"].dropna()
    y = frame.loc[frame["condition"].eq(second), "norm_overall"].dropna()
    test = stats.ttest_ind(x, y, equal_var=False, alternative=alternative)
    se = np.sqrt(x.var(ddof=1) / len(x) + y.var(ddof=1) / len(y))
    critical = stats.t.ppf(0.975, test.df)
    difference = x.mean() - y.mean()
    return {
        "first": first,
        "second": second,
        "difference": difference,
        "difference_ci95": [difference - critical * se, difference + critical * se],
        "ratio_premium": x.mean() / y.mean() - 1,
        "t": test.statistic,
        "df": test.df,
        "p": test.pvalue,
        "cohen_d": cohen_d(x, y),
    }


def product_tests(frame, first, second, alternative="greater"):
    rows = []
    p_values = []
    for product in PRODUCTS:
        col = f"norm_{product}"
        x = frame.loc[frame["condition"].eq(first), col].dropna()
        y = frame.loc[frame["condition"].eq(second), col].dropna()
        test = stats.ttest_ind(x, y, equal_var=False, alternative=alternative)
        p_values.append(test.pvalue)
        rows.append(
            {
                "product": product,
                "first_mean": x.mean(),
                "second_mean": y.mean(),
                "ratio_premium": x.mean() / y.mean() - 1,
                "t": test.statistic,
                "df": test.df,
                "p_raw": test.pvalue,
                "cohen_d": cohen_d(x, y),
            }
        )
    for row, p_adj in zip(rows, holm(p_values)):
        row["p_holm"] = p_adj
    return rows


def quality_means(frame, conditions):
    result = {}
    for product in PRODUCTS:
        result[product] = {
            condition: pd.to_numeric(
                frame.loc[frame["condition"].eq(condition), f"quality_{product}"],
                errors="coerce",
            ).mean()
            for condition in conditions
        }
    return result


def mann_product_tests(frame, first, second):
    rows = []
    for product in PRODUCTS:
        col = f"norm_{product}"
        x = frame.loc[frame["condition"].eq(first), col].dropna()
        y = frame.loc[frame["condition"].eq(second), col].dropna()
        test = stats.mannwhitneyu(x, y, alternative="greater")
        rows.append({"product": product, "u": test.statistic, "p": test.pvalue})
    return rows


def condition_variance_tests(frame):
    """Registered Study 1 median-Levene and pairwise Brown-Forsythe tests."""
    results = []
    conditions = ["artisan", "human", "ai"]
    pairs = [("ai", "human"), ("ai", "artisan"), ("human", "artisan")]
    for product in PRODUCTS:
        col = f"norm_{product}"
        groups = {
            condition: frame.loc[frame["condition"].eq(condition), col].dropna()
            for condition in conditions
        }
        omnibus = stats.levene(*groups.values(), center="median")
        pair_rows, p_values = [], []
        for first, second in pairs:
            test = stats.levene(groups[first], groups[second], center="median")
            p_values.append(test.pvalue)
            pair_rows.append(
                {
                    "first": first,
                    "second": second,
                    "statistic": test.statistic,
                    "p_raw": test.pvalue,
                    "first_variance": groups[first].var(ddof=1),
                    "second_variance": groups[second].var(ddof=1),
                }
            )
        for row, adjusted in zip(pair_rows, holm(p_values)):
            row["p_holm"] = adjusted
        results.append(
            {
                "product": product,
                "statistic": omnibus.statistic,
                "p": omnibus.pvalue,
                "ai_has_largest_variance": groups["ai"].var(ddof=1)
                > max(groups["human"].var(ddof=1), groups["artisan"].var(ddof=1)),
                "pairwise": pair_rows,
            }
        )
    for row, adjusted in zip(results, holm([row["p"] for row in results])):
        row["p_holm_across_products"] = adjusted
    return results


def quality_invariance_tests(frame):
    """Registered Study 1 quality tests, including JZS Bayes factors."""
    comparisons = [("human", "ai"), ("artisan", "human")]
    output = {}
    for first, second in comparisons:
        rows, p_values = [], []
        for product in PRODUCTS:
            col = f"quality_{product}"
            x = pd.to_numeric(
                frame.loc[frame["condition"].eq(first), col], errors="coerce"
            ).dropna()
            y = pd.to_numeric(
                frame.loc[frame["condition"].eq(second), col], errors="coerce"
            ).dropna()
            test = stats.ttest_ind(x, y, equal_var=False)
            bf10 = float(
                pg.bayesfactor_ttest(
                    test.statistic, nx=len(x), ny=len(y), paired=False, r=0.707
                )
            )
            p_values.append(test.pvalue)
            rows.append(
                {
                    "product": product,
                    "first_mean": x.mean(),
                    "second_mean": y.mean(),
                    "t": test.statistic,
                    "df": test.df,
                    "p_raw": test.pvalue,
                    "bf01": 1 / bf10,
                }
            )
        for row, adjusted in zip(rows, holm(p_values)):
            row["p_holm"] = adjusted
        output[f"{first}_vs_{second}"] = rows
    return output


def study1_domain_tests(frame, resamples=10_000, seed=20260226):
    """Registered generic-fraction bootstrap and directional permutation."""
    conditions = ["artisan", "human", "ai"]

    def fractions(condition_frames):
        values = []
        for product in PRODUCTS:
            col = f"norm_{product}"
            means = {
                condition: condition_frames[condition][col].mean()
                for condition in conditions
            }
            values.append(
                (means["human"] - means["ai"])
                / (means["artisan"] - means["ai"])
            )
        return np.asarray(values)

    split = {
        condition: frame.loc[frame["condition"].eq(condition)]
        for condition in conditions
    }
    observed = fractions(split)
    rng = np.random.default_rng(seed)
    boot_sd = np.empty(resamples)
    for index in range(resamples):
        sampled = {
            condition: rows.iloc[
                rng.integers(0, len(rows), size=len(rows))
            ]
            for condition, rows in split.items()
        }
        boot_sd[index] = fractions(sampled).std(ddof=1)

    functional_index = [PRODUCTS.index(product) for product in FUNCTIONAL]
    observed_direction = observed[functional_index].mean() - np.delete(
        observed, functional_index
    ).mean()
    permutation_values = []
    for functional_choice in itertools.combinations(range(len(PRODUCTS)), 3):
        functional_choice = list(functional_choice)
        creative_choice = [i for i in range(len(PRODUCTS)) if i not in functional_choice]
        permutation_values.append(
            observed[functional_choice].mean() - observed[creative_choice].mean()
        )
    permutation_p = np.mean(np.asarray(permutation_values) >= observed_direction)
    return {
        "generic_fraction_by_product": dict(zip(PRODUCTS, observed)),
        "across_product_sd": observed.std(ddof=1),
        "bootstrap_sd_95ci": np.quantile(boot_sd, [0.025, 0.975]),
        "functional_minus_creative_mean_generic_fraction": observed_direction,
        "directional_exact_permutation_p": permutation_p,
        "bootstrap_resamples": resamples,
        "seed": seed,
    }


def normality_audit(frame, conditions):
    rows = []
    for condition in conditions:
        for product in PRODUCTS:
            values = frame.loc[
                frame["condition"].eq(condition), f"norm_{product}"
            ].dropna()
            test = stats.shapiro(values)
            rows.append(
                {
                    "condition": condition,
                    "product": product,
                    "w": test.statistic,
                    "p": test.pvalue,
                    "reject_at_0_01": test.pvalue < 0.01,
                }
            )
    return {
        "cells_rejecting_at_0_01": sum(row["reject_at_0_01"] for row in rows),
        "cells_total": len(rows),
        "cells": rows,
    }


def study1(all_data):
    raw = prepare_duration(all_data.loc[all_data["study_id"].eq("study1")])
    order_column = "timestamp" if "timestamp" in raw else "record_order"
    raw = raw.sort_values(order_column)

    attention = raw[raw["attention_check_1"].astype(str).eq("4")]
    duration = attention[attention["duration_seconds"].ge(60)]
    deduplicated = duration.drop_duplicates("participant_id", keep="first")
    primary_rows = deduplicated[
        deduplicated["attention_check_2"].eq(deduplicated["condition"])
    ]

    primary = registered_wtp(primary_rows, cap_multiplier=10, winsorize=True)
    sensitivity = registered_wtp(deduplicated, cap_multiplier=10, winsorize=True)
    submitted = registered_wtp(attention, cap_multiplier=5, winsorize=False)
    raw_uncapped = registered_wtp(primary_rows, cap_multiplier=None, winsorize=False)
    extreme = np.zeros(len(primary_rows), dtype=bool)
    for product, reference in REF.items():
        extreme |= (
            pd.to_numeric(primary_rows[f"wtp_{product}"], errors="coerce")
            > 10 * reference
        ).to_numpy()
    no_extreme_participant = registered_wtp(
        primary_rows.loc[~extreme], cap_multiplier=None, winsorize=False
    )

    return {
        "registration": "OSF rts67, registered 2026-02-26",
        "flow": {
            "raw": len(raw),
            "failed_arithmetic": len(raw) - len(attention),
            "under_60_seconds_after_arithmetic": len(attention) - len(duration),
            "duplicate_after_prior_exclusions": len(duration) - len(deduplicated),
            "failed_condition_recall_after_prior_exclusions": len(deduplicated)
            - len(primary),
            "registered_primary": len(primary),
            "registered_sensitivity_without_recall_exclusion": len(sensitivity),
            "submitted_rule": len(submitted),
        },
        "primary": {
            "condition_summary": condition_summary(
                primary, ["human", "artisan", "ai"]
            ),
            "human_vs_ai": contrast(primary, "human", "ai", "greater"),
            "artisan_vs_human": contrast(primary, "artisan", "human", "greater"),
            "human_vs_ai_by_product": product_tests(primary, "human", "ai"),
            "artisan_vs_human_by_product": product_tests(
                primary, "artisan", "human"
            ),
            "quality_means": quality_means(primary, ["human", "artisan", "ai"]),
            "h3_domain_heterogeneity": study1_domain_tests(primary),
            "h4_quality_invariance": quality_invariance_tests(primary),
            "h5_variance_heterogeneity": condition_variance_tests(primary),
            "normality_audit": normality_audit(primary, ["human", "artisan", "ai"]),
            "mann_whitney_h1_by_product": mann_product_tests(
                primary, "human", "ai"
            ),
            "mann_whitney_h2_by_product": mann_product_tests(
                primary, "artisan", "human"
            ),
        },
        "registered_robustness": {
            "raw_uncapped_n": len(raw_uncapped),
            "raw_uncapped_human_vs_ai": contrast(
                raw_uncapped, "human", "ai", "greater"
            ),
            "raw_uncapped_artisan_vs_human": contrast(
                raw_uncapped, "artisan", "human", "greater"
            ),
            "exclude_any_over_10x_n": len(no_extreme_participant),
            "exclude_any_over_10x_human_vs_ai": contrast(
                no_extreme_participant, "human", "ai", "greater"
            ),
            "exclude_any_over_10x_artisan_vs_human": contrast(
                no_extreme_participant, "artisan", "human", "greater"
            ),
        },
        "sensitivity_without_recall_exclusion": {
            "condition_summary": condition_summary(
                sensitivity, ["human", "artisan", "ai"]
            ),
            "human_vs_ai": contrast(sensitivity, "human", "ai", "greater"),
        },
        "submitted_rule_sensitivity": {
            "condition_summary": condition_summary(
                submitted, ["human", "artisan", "ai"]
            ),
            "human_vs_ai": contrast(submitted, "human", "ai", "greater"),
        },
        "_frames": {"primary": primary, "sensitivity": sensitivity},
    }


def study2(all_data):
    raw = prepare_duration(all_data.loc[all_data["study_id"].eq("study2")])
    attention = raw[raw["attention_check_1"].astype(str).eq("4")]
    primary = attention[attention["duration_seconds"].ge(60)]
    primary = registered_wtp(primary, cap_multiplier=5, winsorize=False)
    submitted = registered_wtp(attention, cap_multiplier=5, winsorize=False)

    for name, items in [("creative", CREATIVE), ("functional", FUNCTIONAL)]:
        primary[f"norm_{name}"] = primary[[f"norm_{p}" for p in items]].mean(axis=1)
    primary["creative_minus_functional"] = (
        primary["norm_creative"] - primary["norm_functional"]
    )

    means = {
        condition: primary.loc[
            primary["condition"].eq(condition), "norm_overall"
        ].mean()
        for condition in ["mindful", "mindless", "ai"]
    }
    active_vs_standardized_by_product = []
    standardized_vs_ai_by_product = []
    for product in PRODUCTS:
        col = f"norm_{product}"
        mm = primary.loc[primary["condition"].eq("mindful"), col].mean()
        ml = primary.loc[primary["condition"].eq("mindless"), col].mean()
        ai = primary.loc[primary["condition"].eq("ai"), col].mean()
        active_vs_standardized_by_product.append(mm / ml - 1)
        standardized_vs_ai_by_product.append(ml / ai - 1)

    h3_directional = stats.ttest_rel(
        active_vs_standardized_by_product,
        standardized_vs_ai_by_product,
        alternative="greater",
    )
    h3_two_sided = stats.ttest_rel(
        active_vs_standardized_by_product, standardized_vs_ai_by_product
    )
    h4_registered = stats.ttest_ind(
        [active_vs_standardized_by_product[PRODUCTS.index(p)] for p in CREATIVE],
        [active_vs_standardized_by_product[PRODUCTS.index(p)] for p in FUNCTIONAL],
        equal_var=False,
        alternative="two-sided",
    )
    mindful_did = primary.loc[
        primary["condition"].eq("mindful"), "creative_minus_functional"
    ]
    mindless_did = primary.loc[
        primary["condition"].eq("mindless"), "creative_minus_functional"
    ]
    h4_alternative = stats.ttest_ind(
        mindful_did, mindless_did, equal_var=False, alternative="two-sided"
    )

    return {
        "registration": "AsPredicted #279021, registered 2026-03-14",
        "flow": {
            "raw": len(raw),
            "failed_arithmetic": len(raw) - len(attention),
            "under_60_seconds_after_arithmetic": len(attention) - len(primary),
            "registered_primary": len(primary),
            "submitted_rule": len(submitted),
        },
        "primary": {
            "condition_summary": condition_summary(
                primary, ["mindful", "mindless", "ai"]
            ),
            "mindful_vs_mindless": contrast(
                primary, "mindful", "mindless", "two-sided"
            ),
            "mindless_vs_ai": contrast(primary, "mindless", "ai", "two-sided"),
            "mindful_vs_ai": contrast(primary, "mindful", "ai", "two-sided"),
            "mindful_vs_mindless_by_product": product_tests(
                primary, "mindful", "mindless", alternative="two-sided"
            ),
            "mindless_vs_ai_by_product": product_tests(
                primary, "mindless", "ai", alternative="two-sided"
            ),
            "mindful_vs_ai_by_product": product_tests(
                primary, "mindful", "ai", alternative="two-sided"
            ),
            "active_vs_standardized_premium_by_product": dict(
                zip(PRODUCTS, active_vs_standardized_by_product)
            ),
            "standardized_vs_ai_premium_by_product": dict(
                zip(PRODUCTS, standardized_vs_ai_by_product)
            ),
            "h3_active_exceeds_standardized_vs_ai_registered": {
                "t": h3_directional.statistic,
                "df": h3_directional.df,
                "p_one_sided_predicted_direction": h3_directional.pvalue,
                "p_two_sided": h3_two_sided.pvalue,
            },
            "h4_category_level_registered": {
                "t": h4_registered.statistic,
                "df": h4_registered.df,
                "p_two_sided": h4_registered.pvalue,
            },
            "h4_participant_difference_alternative": {
                "t": h4_alternative.statistic,
                "df": h4_alternative.df,
                "p_two_sided": h4_alternative.pvalue,
            },
            "quality_means": quality_means(
                primary, ["mindful", "mindless", "ai"]
            ),
            "quality_process_tests_exploratory": [
                {
                    "product": product,
                    "t": (test := stats.ttest_ind(
                        pd.to_numeric(
                            primary.loc[
                                primary["condition"].eq("mindful"),
                                f"quality_{product}",
                            ],
                            errors="coerce",
                        ).dropna(),
                        pd.to_numeric(
                            primary.loc[
                                primary["condition"].eq("mindless"),
                                f"quality_{product}",
                            ],
                            errors="coerce",
                        ).dropna(),
                        equal_var=False,
                    )).statistic,
                    "df": test.df,
                    "p": test.pvalue,
                }
                for product in PRODUCTS
            ],
        },
        "submitted_rule_sensitivity": {
            "condition_summary": condition_summary(
                submitted, ["mindful", "mindless", "ai"]
            )
        },
        "_frames": {"primary": primary},
    }


def consumer_figure(s1, s2):
    plt.rcParams.update(
        {
            "font.family": "DejaVu Sans",
            "font.size": 10,
            "axes.titlesize": 11,
            "axes.labelsize": 10,
            "figure.dpi": 180,
        }
    )
    fig, axes = plt.subplots(1, 3, figsize=(12.2, 4.1))

    def mean_panel(ax, frame, conditions, labels, colors, title):
        means, errors = [], []
        for condition in conditions:
            x = frame.loc[frame["condition"].eq(condition), "norm_overall"]
            means.append(x.mean())
            errors.append(1.96 * x.sem())
        bars = ax.bar(range(len(conditions)), means, yerr=errors, capsize=4,
                      color=colors, edgecolor="#222222", linewidth=0.6)
        ax.set_xticks(range(len(conditions)), labels)
        ax.set_ylabel("Mean normalized willingness to pay")
        ax.set_title(title, loc="left", fontweight="bold")
        ax.axhline(1, color="#777777", lw=0.8, ls="--")
        for bar, mean in zip(bars, means):
            ax.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.035,
                    f"{mean:.2f}", ha="center", va="bottom", fontsize=9)
        ax.spines[["top", "right"]].set_visible(False)

    mean_panel(
        axes[0], s1, ["human", "artisan", "ai"],
        ["Human", "Artisan", "AI"], ["#355C7D", "#6C5B7B", "#C06C84"],
        "A  Study 1 (registered primary; N=1,006)",
    )
    mean_panel(
        axes[1], s2, ["mindful", "mindless", "ai"],
        ["Active\njudgment", "Standardized\nhuman", "AI"],
        ["#2A9D8F", "#E9C46A", "#E76F51"],
        "B  Study 2 (registered exclusions; N=589)",
    )

    process = []
    species = []
    for product in PRODUCTS:
        col = f"norm_{product}"
        mm = s2.loc[s2["condition"].eq("mindful"), col].mean()
        ml = s2.loc[s2["condition"].eq("mindless"), col].mean()
        ai = s2.loc[s2["condition"].eq("ai"), col].mean()
        process.append(100 * (mm / ml - 1))
        species.append(100 * (ml / ai - 1))
    x = np.arange(len(PRODUCTS))
    width = 0.36
    axes[2].bar(x - width / 2, process, width, color="#2A9D8F",
                label="Active judgment vs. standardized human")
    axes[2].bar(x + width / 2, species, width, color="#E76F51",
                label="Standardized human vs. AI")
    axes[2].set_xticks(x, ["Bread", "Diagnosis", "Painting", "Music", "Essay", "Bowl"],
                       rotation=35, ha="right")
    axes[2].set_ylabel("Premium over adjacent condition (%)")
    axes[2].set_title("C  Study 2 decomposition", loc="left", fontweight="bold")
    axes[2].legend(frameon=False, fontsize=8)
    axes[2].spines[["top", "right"]].set_visible(False)

    fig.tight_layout()
    pdf_metadata = {"Creator": "", "Producer": "", "CreationDate": None}
    fig.savefig(
        REVISION / "fig_consumer.pdf", bbox_inches="tight", metadata=pdf_metadata
    )
    fig.savefig(REVISION / "fig_consumer.png", bbox_inches="tight", dpi=300)
    plt.close(fig)


def markdown_report(results):
    s1 = results["study1"]
    s2 = results["study2"]
    lines = [
        "# Consumer reproduction summary",
        "",
        "All values use the public preregistrations' exclusion and outlier rules.",
        "",
        "## Study 1",
        "",
        f"- Registered-primary N: {s1['flow']['registered_primary']}",
        f"- Human-over-AI normalized premium: {100*s1['primary']['human_vs_ai']['ratio_premium']:.1f}%",
        f"- Artisan-over-human directional p: {s1['primary']['artisan_vs_human']['p']:.4f} (prediction failed)",
        f"- H3 generic-fraction heterogeneity bootstrap 95% CI for across-product SD: {s1['primary']['h3_domain_heterogeneity']['bootstrap_sd_95ci'][0]:.3f} to {s1['primary']['h3_domain_heterogeneity']['bootstrap_sd_95ci'][1]:.3f}; registered functional-over-creative direction p={s1['primary']['h3_domain_heterogeneity']['directional_exact_permutation_p']:.2f} (direction failed and reversed)",
        f"- Sensitivity premium without recall exclusion: {100*s1['sensitivity_without_recall_exclusion']['human_vs_ai']['ratio_premium']:.1f}%",
        "- Expected quality is lower in the AI condition for every product; the preregistered quality-invariance prediction fails for human versus AI, but is supported for artisan versus generic human.",
        "- The preregistered prediction of greater AI-condition WTP variance fails: AI variance is not largest for any product.",
        "",
        "## Study 2",
        "",
        f"- Registered-primary N: {s2['flow']['registered_primary']}",
        f"- Active-judgment versus standardized-human premium: {100*s2['primary']['mindful_vs_mindless']['ratio_premium']:.1f}%",
        f"- Standardized-human versus AI premium: {100*s2['primary']['mindless_vs_ai']['ratio_premium']:.1f}%",
        f"- Total active-judgment-human over AI premium: {100*s2['primary']['mindful_vs_ai']['ratio_premium']:.1f}%",
        f"- Registered H3 predicted-direction p: {s2['primary']['h3_active_exceeds_standardized_vs_ai_registered']['p_one_sided_predicted_direction']:.4f}; two-sided p: {s2['primary']['h3_active_exceeds_standardized_vs_ai_registered']['p_two_sided']:.4f} (prediction failed in the opposite direction)",
        f"- Registered H4 category-level two-sided p: {s2['primary']['h4_category_level_registered']['p_two_sided']:.4f}",
        f"- Alternative participant-level interaction p: {s2['primary']['h4_participant_difference_alternative']['p_two_sided']:.4f}",
        "",
    ]
    (OUT / "consumer_results.md").write_text("\n".join(lines), encoding="utf-8")


def main():
    all_data = pd.read_csv(DATA)
    s1 = study1(all_data)
    s2 = study2(all_data)
    s1_frames = s1.pop("_frames")
    s2_frames = s2.pop("_frames")
    results = py({"study1": s1, "study2": s2})
    (OUT / "consumer_results.json").write_text(
        json.dumps(results, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    markdown_report(results)
    consumer_figure(s1_frames["primary"], s2_frames["primary"])
    print(json.dumps({
        "study1_n": results["study1"]["flow"]["registered_primary"],
        "study1_human_premium": results["study1"]["primary"]["human_vs_ai"]["ratio_premium"],
        "study2_n": results["study2"]["flow"]["registered_primary"],
        "study2_active_vs_standardized_premium": results["study2"]["primary"]["mindful_vs_mindless"]["ratio_premium"],
        "study2_standardized_vs_ai_premium": results["study2"]["primary"]["mindless_vs_ai"]["ratio_premium"],
    }, indent=2))


if __name__ == "__main__":
    main()

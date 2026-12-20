# ML

How models are trained or fine-tuned. Owned by **ai-features**. Only needed if the project trains or fine-tunes a model; calling a hosted model as-is → `architecture.md` → **AI features**. Eval commands and baselines → `ops.md`; dataset storage and PII rules → `security.md`.

## Datasets

| Dataset | Source | License / consent | PII | Splits (train / val / test) | Version or hash |
|---------|--------|-------------------|-----|-----------------------------|-----------------|

## Base model
<!-- Model and version, license (commercial use allowed?), why it was chosen over prompting a hosted model. -->

## Training runs

| Run | Date | Base model | Dataset version | Key settings | Hardware / cost | Result (eval score) |
|-----|------|------------|-----------------|--------------|-----------------|---------------------|

## Evals vs baseline
<!-- Eval set location, metrics, threshold to release, the base model's score (the baseline to beat), held-out test set never used for tuning. -->

## Artifacts & serving
<!-- Where weights and adapters are stored, how a model version is named, how it is served, how to roll back to the previous version. -->

# Batch credit card fraud detection experiment

This project implements the batch path described in [MISSION_PROMPT.md](MISSION_PROMPT.md). It uses synthetic transactions only. The results are an experiment, not a production fraud detector or a streaming implementation.

## Run

Use Python 3.12 and Java 17 or newer, install `requirements.txt`, then run from this directory:

```powershell
python -m pip install -r requirements.txt
spark-submit --master local[*] main.py 50000 --seed 42
```

Spark session time is UTC. The generator makes exactly the requested number of rows with about 0.4% labeled fraud, including low-value probe followed by cash-out events and impossible-travel events.

## Evaluation design

1. Compute cardholder features over the complete chronological event stream. Historical spend and prior-hour counts exclude all events at the current timestamp. Same-timestamp spatial predecessors are treated as unknown.
2. Split by timestamp into training (about 70%), probability calibration (7.5%), threshold validation (7.5%), and final test (15%). No row from a later period enters model fitting for an earlier period.
3. Fit a weighted Spark GBT on training data. Fit a separate unweighted logistic calibrator on its later-period scores.
4. Select the loss-minimizing threshold from the validation score values, including a no-alert option. Then report PR-AUC and financial loss on the untouched test period. The loss assumes a missed fraudulent transaction loses its full amount and a false alert costs EUR 15.

The time split may fail for very small data or periods with no positives. At least 1,000 rows are accepted, but 50,000 or more are recommended for meaningful class coverage. Synthetic performance does not establish real-world accuracy, calibration, or financial value. Deployments would also need event-time state management, currency conversion, realistic transaction authorization outcomes, and a cost model validated with the business.

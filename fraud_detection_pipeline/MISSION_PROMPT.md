# MISSION CONTEXT: Distributed Credit Card Fraud Detection Pipeline

We are building an end-to-end, production-grade fraud detection system in Apache Spark (PySpark).
The goal is to move from raw transaction telemetry to stateful, behavioral feature engineering, and finally to distributed cost-sensitive classification.

## 1. Problem Definition & Domain Mechanics

* **Task:** Binary predictive classification on highly imbalanced streaming/batch transaction logs.

* **Positive Class Prior:** Fraud represents < 0.5% of total volume (severe class imbalance).

* **Core Attack Patterns Modeled:**

  1. **Account Takeover (ATO):** A low-value test probe (card validity check) at an unusual merchant/country, followed within minutes by an aggressive, high-ticket cash-out (e.g., electronics, crypto).

  2. **Impossible Travel:** Physical geolocation displacement between consecutive transactions that implies non-human travel velocity (> 800 km/h).

## 2. Ingestion Schema & Strongly Typed Event Contract

All transactions enter as a typed DataFrame with the following schema:

* `transaction_id`: StringType (UUID)

* `cardholder_id`: StringType (Partition Key)

* `pan_token`: StringType

* `timestamp_utc`: TimestampType (UTC)

* `amount`: DecimalType(12, 2) or DoubleType

* `currency`: StringType (ISO 4217, e.g., "EUR", "TRY")

* `card_brand`: StringType ("visa", "mastercard", "amex")

* `card_type`: StringType ("credit", "debit")

* `entry_mode`: StringType ("chip_contact", "contactless_nfc", "ecommerce_cnp")

* `cvv_match`: BooleanType (Nullable)

* `three_ds_status`: StringType ("frictionless", "challenge_pass", "challenge_fail", "unavailable")

* `mcc`: IntegerType / ShortType (ISO 18245 Merchant Category Code, e.g., 5411, 5732, 5999)

* `merchant_id`: StringType

* `merchant_country`: StringType (ISO 3166-1 alpha-2)

* `terminal_latitude`: FloatType

* `terminal_longitude`: FloatType

* `is_fraud`: IntegerType (Target label: 0 or 1)

## 3. Required Spark Transformations & Behavioral Feature Engineering

Standard transactional attributes alone are insufficient. The pipeline must compute historical, rolling state per `cardholder_id` without future data leakage:

### A. Windowed Spatial & Velocity Metrics (PySpark Window Functions)

Partitioned by `cardholder_id`, ordered by `timestamp_utc`:

1. `prev_timestamp`: `F.lag("timestamp_utc", 1)`

2. `prev_lat`, `prev_lon`: `F.lag("terminal_latitude", 1)`, `F.lag("terminal_longitude", 1)`

3. `time_delta_seconds`: Epoch difference between current and previous event.

4. `haversine_distance_km`: Great-circle distance between `(terminal_latitude, terminal_longitude)` and `(prev_lat, prev_lon)`.

5. `implied_speed_kmh`: `(haversine_distance_km / (time_delta_seconds / 3600.0))`. Cap or impute when `time_delta_seconds` is very large or zero.

### B. Stateful Spend Deviations (Leak-Free Expanding / Rolling Windows)

1. Cardholder spend baseline: Compute expanding or 30-day trailing mean and standard deviation of `amount`, strictly excluding the current row:
   `amount_zscore = (amount - historical_mean) / historical_std`

2. Trailing transaction frequency (burst count): Count of transactions in the preceding 1 hour:

   * In PySpark Batch: Window with `rangeBetween(-3600, -1)` on epoch seconds.

   * In PySpark Structured Streaming: Stateful processing via `applyInPandasWithState` or watermarking with rolling sliding windows.

### C. Risk Indicators

1. Binary flags for high-risk channels: `is_ecommerce_cnp`, `is_risky_mcc` (e.g., MCC in \[5732, 4829, 5999\]).

## 4. Modeling & Distributed Training Guidelines

1. **Validation Scheme:** Strict chronological split (time-based train/validation/test). Do NOT use random `df.randomSplit()`, as it leaks user state and cluster attack temporal signatures.

2. **Algorithm Choices:**

   * `pyspark.ml.classification.GBTClassifier` / `RandomForestClassifier`, OR

   * Distributed XGBoost on Spark (`xgboost.spark.SparkXGBClassifier`).

3. **Imbalance Handling:**

   * Weight instances dynamically using cost-sensitive weighting (`weightCol` or `scale_pos_weight = count(neg) / count(pos)`).

4. **Evaluation:**

   * Accuracy is completely forbidden as an optimization metric.

   * Optimize for **PR-AUC (Area Under Precision-Recall Curve)** via `BinaryClassificationEvaluator(metricName="areaUnderPR")`.

5. **Operational Decision Rule:**

   * Convert raw model scores into calibrated probabilities.

   * Apply a dynamic decision threshold determined by financial cost optimization:
     Loss = (False Negatives × Stolen Dollar Amount) + (False Positives × Cost of Customer Friction).
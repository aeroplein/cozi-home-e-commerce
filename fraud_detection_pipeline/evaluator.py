"""Calibrate scores and choose an operating point without touching test labels."""

import pyspark.sql.functions as F
from pyspark.sql import Window
from pyspark.ml.classification import LogisticRegression
from pyspark.ml.evaluation import BinaryClassificationEvaluator
from pyspark.ml.feature import VectorAssembler
from pyspark.ml.functions import vector_to_array

from schema import DEFAULT_FRICTION_COST_FP


def score_for_calibration(predictions):
    # A weighted GBT score is not a calibrated fraud probability. A separate,
    # unweighted, later period learns a one-dimensional Platt scaling model.
    scored = predictions.withColumn("gbt_score", vector_to_array("probability")[1])
    return VectorAssembler(inputCols=["gbt_score"], outputCol="calibration_features").transform(scored)


def fit_calibrator(calibration_predictions):
    rows = calibration_predictions.groupBy("is_fraud").count().collect()
    if {r["is_fraud"] for r in rows} != {0, 1}:
        raise ValueError("Calibration partition must contain both classes")
    return LogisticRegression(featuresCol="calibration_features", labelCol="is_fraud",
                              probabilityCol="calibrated_probability", rawPredictionCol="calibrated_raw",
                              predictionCol="calibrated_prediction", regParam=0.01,
                              maxIter=30).fit(calibration_predictions)


def evaluate_pr_auc(predictions):
    evaluator = BinaryClassificationEvaluator(rawPredictionCol="calibrated_probability",
                                               labelCol="is_fraud", metricName="areaUnderPR")
    return evaluator.evaluate(predictions)


def optimize_financial_decision_threshold(predictions, friction_cost_per_fp=DEFAULT_FRICTION_COST_FP):
    if friction_cost_per_fp < 0:
        raise ValueError("Friction cost must be nonnegative")
    scores = predictions.select(F.col("is_fraud").alias("actual"), "amount",
                                vector_to_array("calibrated_probability")[1].alias("fraud_prob"))
    totals = scores.agg(
        F.sum(F.when(F.col("actual") == 1, F.col("amount")).otherwise(0.0)).alias("fraud_amount"),
        F.sum(F.when(F.col("actual") == 1, 1).otherwise(0)).alias("positive_count"),
        F.sum(F.when(F.col("actual") == 0, 1).otherwise(0)).alias("negative_count"),
    ).first()
    if totals["positive_count"] + totals["negative_count"] == 0:
        raise ValueError("Threshold validation partition is empty")
    by_score = scores.groupBy("fraud_prob").agg(
        F.sum(F.when(F.col("actual") == 1, F.col("amount")).otherwise(0.0)).alias("captured_amount"),
        F.sum(F.when(F.col("actual") == 1, 1).otherwise(0)).alias("positive_at_score"),
        F.sum(F.when(F.col("actual") == 0, 1).otherwise(0)).alias("negative_at_score"),
    )
    past_scores = Window.orderBy(F.col("fraud_prob").desc()).rowsBetween(Window.unboundedPreceding, 0)
    metrics = (by_score
               .withColumn("tp", F.sum("positive_at_score").over(past_scores))
               .withColumn("fp", F.sum("negative_at_score").over(past_scores))
               .withColumn("captured", F.sum("captured_amount").over(past_scores))
               .withColumn("fn", F.lit(totals["positive_count"]) - F.col("tp"))
               .withColumn("tn", F.lit(totals["negative_count"]) - F.col("fp"))
               .withColumn("stolen_loss", F.lit(totals["fraud_amount"]) - F.col("captured"))
               .withColumn("friction_loss", F.col("fp") * F.lit(friction_cost_per_fp))
               .withColumn("total_loss", F.col("stolen_loss") + F.col("friction_loss"))
               .select(F.col("fraud_prob").alias("threshold"), "total_loss", "stolen_loss",
                       "friction_loss", "tp", "fp", "fn", "tn"))
    best = metrics.orderBy("total_loss", F.col("threshold").desc()).first().asDict()
    no_alert_loss = float(totals["fraud_amount"])
    if no_alert_loss <= best["total_loss"]:
        return {"threshold": 1.0 + 1e-12, "total_loss": no_alert_loss,
                "stolen_loss": no_alert_loss, "friction_loss": 0.0,
                "tp": 0, "fp": 0, "fn": totals["positive_count"], "tn": totals["negative_count"]}
    return best


def financial_metrics_at_threshold(predictions, threshold, friction_cost_per_fp=DEFAULT_FRICTION_COST_FP):
    scores = predictions.withColumn("fraud_prob", vector_to_array("calibrated_probability")[1])
    flagged = F.col("fraud_prob") >= F.lit(threshold)
    row = scores.agg(
        F.sum(F.when((F.col("is_fraud") == 1) & ~flagged, F.col("amount")).otherwise(0.0)).alias("stolen_loss"),
        F.sum(F.when((F.col("is_fraud") == 0) & flagged, friction_cost_per_fp).otherwise(0.0)).alias("friction_loss"),
        F.sum(F.when((F.col("is_fraud") == 1) & flagged, 1).otherwise(0)).alias("tp"),
        F.sum(F.when((F.col("is_fraud") == 0) & flagged, 1).otherwise(0)).alias("fp"),
        F.sum(F.when((F.col("is_fraud") == 1) & ~flagged, 1).otherwise(0)).alias("fn"),
        F.sum(F.when((F.col("is_fraud") == 0) & ~flagged, 1).otherwise(0)).alias("tn"),
    ).first().asDict()
    row["total_loss"] = row["stolen_loss"] + row["friction_loss"]
    return row

"""Run the batch fraud experiment with a sealed chronological test partition."""

import argparse

from pyspark.sql import SparkSession

from data_generator import generate_synthetic_transactions
from evaluator import (evaluate_pr_auc, financial_metrics_at_threshold,
                       fit_calibrator, optimize_financial_decision_threshold,
                       score_for_calibration)
from features import add_behavioral_features
from train_pipeline import build_ml_pipeline, prepare_chronological_data


def run_pipeline(num_records=50_000, seed=42):
    spark = (SparkSession.builder.appName("CreditCardFraudDetectionPipeline")
             .config("spark.sql.session.timeZone", "UTC")
             .config("spark.sql.shuffle.partitions", "16")
             .getOrCreate())
    spark.sparkContext.setLogLevel("ERROR")
    try:
        raw = generate_synthetic_transactions(spark, num_records, seed)
        featured = add_behavioral_features(raw)
        train, calibration, threshold_validation, test, weight = prepare_chronological_data(featured)
        model = build_ml_pipeline().fit(train)
        calibrator = fit_calibrator(score_for_calibration(model.transform(calibration)))

        def calibrated(frame):
            return calibrator.transform(score_for_calibration(model.transform(frame)))

        operating_point = optimize_financial_decision_threshold(calibrated(threshold_validation))
        test_predictions = calibrated(test).cache()
        try:
            test_pr_auc = evaluate_pr_auc(test_predictions)
            test_cost = financial_metrics_at_threshold(test_predictions, operating_point["threshold"])
        finally:
            test_predictions.unpersist()

        print(f"Records: {num_records:,}; training positive weight: {weight:.2f}")
        print(f"Validation threshold: {operating_point['threshold']:.3f}; validation loss EUR {operating_point['total_loss']:,.2f}")
        print(f"Untouched test PR-AUC: {test_pr_auc:.4f}")
        print(f"Untouched test loss: EUR {test_cost['total_loss']:,.2f} "
              f"(TP={test_cost['tp']}, FP={test_cost['fp']}, FN={test_cost['fn']}, TN={test_cost['tn']})")
        return {"threshold": operating_point["threshold"], "test_pr_auc": test_pr_auc,
                "test_cost": test_cost}
    finally:
        spark.stop()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("num_records", nargs="?", type=int, default=50_000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    run_pipeline(args.num_records, args.seed)

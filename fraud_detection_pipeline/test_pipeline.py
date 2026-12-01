"""Focused checks for the temporal and decision boundaries."""

import unittest
from datetime import datetime, timezone

from pyspark.ml.linalg import Vectors
from pyspark.sql import SparkSession

from evaluator import financial_metrics_at_threshold, optimize_financial_decision_threshold
from features import add_behavioral_features
from schema import TRANSACTION_SCHEMA
from train_pipeline import prepare_chronological_data


class PipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spark = (SparkSession.builder.master("local[2]").appName("FraudPipelineTests")
                     .config("spark.sql.session.timeZone", "UTC")
                     .config("spark.sql.shuffle.partitions", "2").getOrCreate())
        cls.spark.sparkContext.setLogLevel("ERROR")

    @classmethod
    def tearDownClass(cls):
        cls.spark.stop()

    def test_past_only_features_and_timestamp_ties(self):
        def row(tx_id, second, amount, longitude):
            return (tx_id, "u1", "token", datetime.fromtimestamp(second, timezone.utc),
                    amount, "EUR", "visa", "credit", "chip_contact", True,
                    "unavailable", 5411, "m1", "TR", 0.0, longitude, 0)

        raw = self.spark.createDataFrame([
            row("a", 1000, 10.0, 0.0),
            row("b", 1000, 20.0, 1.0),
            row("c", 1100, 30.0, 2.0),
            row("d", 5000, 100.0, 3.0),
        ], TRANSACTION_SCHEMA)
        values = {r.transaction_id: r for r in add_behavioral_features(raw).collect()}
        self.assertEqual(values["a"].historical_spend_count, 0)
        self.assertEqual(values["b"].historical_spend_count, 0)
        self.assertIsNone(values["b"].prev_timestamp)
        self.assertEqual(values["c"].historical_spend_count, 2)
        self.assertEqual(values["c"].tx_count_past_1h, 2)
        self.assertAlmostEqual(values["c"].historical_spend_mean, 15.0)
        self.assertEqual(values["d"].tx_count_past_1h, 0)

    def test_threshold_is_selected_from_cost_not_accuracy(self):
        data = [(1, 100.0, Vectors.dense(0.1, 0.9)),
                (0, 10.0, Vectors.dense(0.4, 0.6))]
        frame = self.spark.createDataFrame(data, ["is_fraud", "amount", "calibrated_probability"])
        best = optimize_financial_decision_threshold(frame, friction_cost_per_fp=15.0)
        self.assertAlmostEqual(best["total_loss"], 0.0)
        self.assertGreater(best["threshold"], 0.6)
        self.assertLessEqual(best["threshold"], 0.9)
        report = financial_metrics_at_threshold(frame, best["threshold"])
        self.assertEqual((report["tp"], report["fp"], report["fn"]), (1, 0, 0))

    def test_chronological_partitions_and_train_only_weight(self):
        source = self.spark.createDataFrame(
            [(i, 1 if i in (3, 12, 17) else 0) for i in range(20)],
            ["epoch_sec", "is_fraud"])
        train, calibration, threshold, test, weight = prepare_chronological_data(source)
        self.assertEqual(sum(part.count() for part in (train, calibration, threshold, test)), 20)
        self.assertLess(train.agg({"epoch_sec": "max"}).first()[0],
                        calibration.agg({"epoch_sec": "min"}).first()[0])
        self.assertLess(calibration.agg({"epoch_sec": "max"}).first()[0],
                        threshold.agg({"epoch_sec": "min"}).first()[0])
        self.assertLess(threshold.agg({"epoch_sec": "max"}).first()[0],
                        test.agg({"epoch_sec": "min"}).first()[0])
        self.assertGreater(weight, 1.0)


if __name__ == "__main__":
    unittest.main()

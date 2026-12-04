"""Train and score the storefront demo with the existing Spark pipeline."""
import argparse
import json
import math
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import pyspark.sql.functions as F
from pyspark.ml import PipelineModel
from pyspark.ml.classification import LogisticRegressionModel
from pyspark.ml.functions import vector_to_array
from pyspark.sql import SparkSession
from pyspark.sql.types import StructType

from data_generator import CITIES, generate_synthetic_transactions
from evaluator import evaluate_pr_auc, fit_calibrator, score_for_calibration
from features import add_behavioral_features
from schema import TRANSACTION_SCHEMA
from train_pipeline import build_ml_pipeline, prepare_chronological_data

SCHEMA_VERSION = 1
DEMO_AMOUNT_SCALE = 30  # Synthetic TRY distribution, not an exchange rate.
SCORING_SCHEMA = StructType([field for field in TRANSACTION_SCHEMA if field.name != "is_fraud"])


def train(spark, output, version):
    raw = generate_synthetic_transactions(spark, 50_000, 42).withColumn(
        "amount", F.col("amount") * DEMO_AMOUNT_SCALE
    ).withColumn("currency", F.lit("TRY"))
    training, calibration, _, test, _ = prepare_chronological_data(add_behavioral_features(raw))
    model = build_ml_pipeline().fit(training)
    calibrator = fit_calibrator(score_for_calibration(model.transform(calibration)))
    predictions = calibrator.transform(score_for_calibration(model.transform(test)))
    print(f"Synthetic TRY held-out PR-AUC: {evaluate_pr_auc(predictions):.4f}")
    output.mkdir(parents=True, exist_ok=False)
    model.save(str(output / "model"))
    calibrator.save(str(output / "calibrator"))
    (output / "manifest.json").write_text(json.dumps({
        "version": version, "schemaVersion": SCHEMA_VERSION, "currency": "TRY",
    }), encoding="utf-8")
    jobs = [
        {"id": f"smoke-{scenario}", "scenario": scenario, "created": 1_800_000_000_000, "amount": 125_000}
        for scenario in ("routine", "unusual")
    ]
    smoke_scores, loaded_version = score(spark, output, jobs)
    if loaded_version != version or set(smoke_scores) != {job["id"] for job in jobs} or any(
        not math.isfinite(value) or not 0 <= value <= 1 for value in smoke_scores.values()
    ):
        raise ValueError("Demo artifact did not score both scenarios.")
    print("Reloaded artifact scored both synthetic scenarios.")


def scenario_rows(job):
    target = job["id"]
    instant = datetime.fromtimestamp(job["created"] / 1000, tz=timezone.utc)
    unusual = job["scenario"] == "unusual"

    def row(identity, minutes_ago, amount, city, status):
        country, latitude, longitude = city
        return (
            identity, target, f"demo_{target}", instant - timedelta(minutes=minutes_ago),
            float(amount), "TRY", "visa", "credit", "ecommerce_cnp", True, status,
            5712, "cozi_demo", country, latitude, longitude,
        )

    history = [row(f"{target}-history-{i}", minutes, amount, CITIES[0], "frictionless")
               for i, (minutes, amount) in enumerate([(180, 620), (85, 780), (20, 720)])]
    if unusual:
        history += [row(f"{target}-recent-{i}", minutes, amount, CITIES[0], "frictionless")
                    for i, (minutes, amount) in enumerate([(5, 120), (2, 95), (1, 110)])]
    return history + [row(target, 0, job["amount"] / 100, CITIES[1 if unusual else 0],
                          "challenge_fail" if unusual else "frictionless")]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def worker_api():
    origin = os.environ["DEMO_FRAUD_ORIGIN"]
    key = os.environ["DEMO_FRAUD_WORKER_KEY"]
    parsed = urlsplit(origin)
    local = parsed.scheme == "http" and parsed.hostname == "127.0.0.1"
    if (parsed.scheme != "https" and not local) or not parsed.hostname or any(
        [parsed.username, parsed.password, parsed.path, parsed.query, parsed.fragment]
    ):
        raise ValueError("Worker requires an HTTPS origin or local loopback.")
    opener = build_opener(NoRedirect)

    def post(path, body):
        request = Request(f"{origin}/api/internal/demo-payments/{path}",
                          data=json.dumps(body).encode(), method="POST",
                          headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        with opener.open(request, timeout=90) as response:
            return json.load(response)
    return post


def score(spark, bundle, jobs):
    manifest = json.loads((bundle / "manifest.json").read_text(encoding="utf-8"))
    if manifest["schemaVersion"] != SCHEMA_VERSION or manifest["currency"] != "TRY":
        raise ValueError("Incompatible demo model.")
    model = PipelineModel.load(str(bundle / "model"))
    calibrator = LogisticRegressionModel.load(str(bundle / "calibrator"))
    features = add_behavioral_features(
        spark.createDataFrame([row for job in jobs for row in scenario_rows(job)], SCORING_SCHEMA)
    ).where(F.col("transaction_id").isin([job["id"] for job in jobs]))
    predictions = calibrator.transform(score_for_calibration(model.transform(features)))
    scores = {row.transaction_id: row.score for row in predictions.select(
        "transaction_id", vector_to_array("calibrated_probability")[1].alias("score")
    ).collect()}
    return scores, manifest["version"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["train", "score"])
    parser.add_argument("bundle", type=Path)
    parser.add_argument("--version", default="local")
    args = parser.parse_args()
    if args.command == "score":
        post = worker_api()
        jobs = post("claim", {})["jobs"]
        if not jobs:
            print("No demo payments pending.")
            return
    spark = (SparkSession.builder.appName("CoziDemoFraud")
             .config("spark.sql.session.timeZone", "UTC")
             .config("spark.sql.shuffle.partitions", "8").getOrCreate())
    spark.sparkContext.setLogLevel("ERROR")
    try:
        if args.command == "train":
            train(spark, args.bundle, args.version)
            return
        try:
            scores, version = score(spark, args.bundle, jobs)
        except Exception:
            for job in jobs:
                post(f"{job['id']}/result", {"lease": job["lease"], "score": None})
            raise
        expired = 0
        for job in jobs:
            try:
                post(f"{job['id']}/result", {
                    "lease": job["lease"], "score": scores[job["id"]], "modelVersion": version,
                })
            except HTTPError as error:
                if error.code != 409:
                    raise
                expired += 1
        print(f"Processed {len(jobs) - expired} demo payments. Expired claims: {expired}.")
    finally:
        spark.stop()


if __name__ == "__main__":
    main()

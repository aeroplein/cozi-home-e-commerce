import pyspark.sql.functions as F
from pyspark.ml import Pipeline
from pyspark.ml.feature import StringIndexer, OneHotEncoder, VectorAssembler
from pyspark.ml.classification import GBTClassifier


def prepare_chronological_data(df):
    """Return train, calibration, threshold-validation and untouched test sets."""
    boundaries = df.approxQuantile("epoch_sec", [0.70, 0.775, 0.85], 0.001)
    if len(set(boundaries)) != 3:
        raise ValueError("Not enough distinct timestamps for chronological splitting")
    t0, t1, t2 = boundaries
    train_df = df.filter(F.col("epoch_sec") <= t0)
    calibration_df = df.filter((F.col("epoch_sec") > t0) & (F.col("epoch_sec") <= t1))
    threshold_df = df.filter((F.col("epoch_sec") > t1) & (F.col("epoch_sec") <= t2))
    test_df = df.filter(F.col("epoch_sec") > t2)

    class_counts = train_df.groupBy("is_fraud").count().collect()
    counts_map = {row["is_fraud"]: row["count"] for row in class_counts}
    
    n_neg = counts_map.get(0, 0)
    n_pos = counts_map.get(1, 0)
    if n_neg == 0 or n_pos == 0:
        raise ValueError("Training partition must contain both classes")
    scale_pos_weight = float(n_neg) / float(n_pos)

    train_df = train_df.withColumn(
        "class_weight",
        F.when(F.col("is_fraud") == 1, F.lit(scale_pos_weight)).otherwise(F.lit(1.0))
    )
    return train_df, calibration_df, threshold_df, test_df, scale_pos_weight


def build_ml_pipeline():
    categorical_cols = ["card_brand", "card_type", "entry_mode", "three_ds_status"]
    indexers = [
        StringIndexer(inputCol=c, outputCol=f"{c}_idx", handleInvalid="keep")
        for c in categorical_cols
    ]
    encoder = OneHotEncoder(
        inputCols=[f"{c}_idx" for c in categorical_cols],
        outputCols=[f"{c}_vec" for c in categorical_cols],
        handleInvalid="keep"
    )

    numeric_features = [
        "amount",
        "time_delta_seconds",
        "haversine_distance_km",
        "implied_speed_kmh",
        "tx_count_past_1h",
        "amount_zscore",
        "historical_spend_count",
        "is_ecommerce_cnp",
        "is_risky_mcc",
        "is_cvv_failed",
        "is_3ds_challenge_failed"
    ]
    all_feature_cols = numeric_features + [f"{c}_vec" for c in categorical_cols]

    assembler = VectorAssembler(
        inputCols=all_feature_cols,
        outputCol="features",
        handleInvalid="error"
    )

    classifier = GBTClassifier(
        featuresCol="features",
        labelCol="is_fraud",
        weightCol="class_weight",
        maxIter=40,
        maxDepth=5,
        stepSize=0.1,
        seed=42
    )

    pipeline = Pipeline(stages=indexers + [encoder, assembler, classifier])
    return pipeline

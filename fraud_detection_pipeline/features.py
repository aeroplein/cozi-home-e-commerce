"""Past-only behavioral features for batch Spark DataFrames."""

from pyspark.sql import Window
import pyspark.sql.functions as F

from schema import HIGH_RISK_MCCS


def add_behavioral_features(df):
    df = df.withColumn("epoch_sec", F.col("timestamp_utc").cast("long"))
    sequence = Window.partitionBy("cardholder_id").orderBy("epoch_sec", "transaction_id")
    # Range frames exclude every event at the current timestamp, including ties.
    history = (Window.partitionBy("cardholder_id").orderBy("epoch_sec")
               .rangeBetween(Window.unboundedPreceding, -1))
    one_hour = (Window.partitionBy("cardholder_id").orderBy("epoch_sec")
                .rangeBetween(-3600, -1))

    previous_epoch = F.lag("epoch_sec").over(sequence)
    has_previous = previous_epoch < F.col("epoch_sec")
    previous_lat = F.when(has_previous, F.lag("terminal_latitude").over(sequence))
    previous_lon = F.when(has_previous, F.lag("terminal_longitude").over(sequence))
    delta = F.when(has_previous, F.col("epoch_sec") - previous_epoch)
    delta_phi = F.radians(F.col("terminal_latitude") - previous_lat)
    delta_lambda = F.radians(F.col("terminal_longitude") - previous_lon)
    a = (F.pow(F.sin(delta_phi / 2), 2)
         + F.cos(F.radians(previous_lat)) * F.cos(F.radians(F.col("terminal_latitude")))
         * F.pow(F.sin(delta_lambda / 2), 2))
    a = F.least(F.lit(1.0), F.greatest(F.lit(0.0), a))
    distance = F.lit(6371.0) * 2 * F.atan2(F.sqrt(a), F.sqrt(1 - a))
    mean = F.avg("amount").over(history)
    std = F.stddev_samp("amount").over(history)
    count = F.count("amount").over(history)

    return (df.withColumn("prev_timestamp", F.when(has_previous, F.lag("timestamp_utc").over(sequence)))
            .withColumn("prev_lat", previous_lat)
            .withColumn("prev_lon", previous_lon)
            .withColumn("time_delta_seconds", F.coalesce(delta, F.lit(0)))
            .withColumn("haversine_distance_km", F.coalesce(distance, F.lit(0.0)))
            .withColumn("implied_speed_kmh", F.when(delta > 0, F.least(distance * 3600 / delta, F.lit(9999.0))).otherwise(0.0))
            .withColumn("tx_count_past_1h", F.count("transaction_id").over(one_hour))
            .withColumn("historical_spend_mean", F.coalesce(mean, F.lit(0.0)))
            .withColumn("historical_spend_count", count)
            .withColumn("amount_zscore", F.when((count >= 2) & (std > 0),
                                                 (F.col("amount") - mean) / std).otherwise(0.0))
            .withColumn("is_ecommerce_cnp", (F.col("entry_mode") == "ecommerce_cnp").cast("double"))
            .withColumn("is_risky_mcc", F.col("mcc").isin(HIGH_RISK_MCCS).cast("double"))
            .withColumn("is_cvv_failed", F.coalesce((F.col("cvv_match") == F.lit(False)).cast("double"), F.lit(0.0)))
            .withColumn("is_3ds_challenge_failed", F.coalesce((F.col("three_ds_status") == "challenge_fail").cast("double"), F.lit(0.0))))

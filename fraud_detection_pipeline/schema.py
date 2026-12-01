from pyspark.sql.types import (
    StructType,
    StructField,
    StringType,
    TimestampType,
    DoubleType,
    BooleanType,
    IntegerType,
    FloatType,
)

TRANSACTION_SCHEMA = StructType([
    StructField("transaction_id", StringType(), False),
    StructField("cardholder_id", StringType(), False),
    StructField("pan_token", StringType(), False),
    StructField("timestamp_utc", TimestampType(), False),
    StructField("amount", DoubleType(), False),
    StructField("currency", StringType(), False),
    StructField("card_brand", StringType(), False),
    StructField("card_type", StringType(), False),
    StructField("entry_mode", StringType(), False),
    StructField("cvv_match", BooleanType(), True),
    StructField("three_ds_status", StringType(), True),
    StructField("mcc", IntegerType(), False),
    StructField("merchant_id", StringType(), False),
    StructField("merchant_country", StringType(), False),
    StructField("terminal_latitude", FloatType(), False),
    StructField("terminal_longitude", FloatType(), False),
    StructField("is_fraud", IntegerType(), False),
])

HIGH_RISK_MCCS = [5732, 4829, 5999, 6051]
IMPOSSIBLE_TRAVEL_SPEED_THRESHOLD_KMH = 800.0
DEFAULT_FRICTION_COST_FP = 15.0

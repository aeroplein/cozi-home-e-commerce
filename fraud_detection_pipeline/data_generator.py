"""Reproducible batch telemetry with genuine multi-event attack sequences."""

import random
import uuid
from datetime import datetime, timedelta, timezone

from schema import HIGH_RISK_MCCS, TRANSACTION_SCHEMA


CITIES = [
    ("TR", 41.0082, 28.9784),
    ("GB", 51.5074, -0.1278),
    ("US", 40.7128, -74.0060),
    ("SG", 1.3521, 103.8198),
]


def generate_synthetic_transactions(spark, num_records=50_000, seed=42):
    if num_records < 1000:
        raise ValueError("At least 1000 records are needed to model the rare fraud prior")
    rng = random.Random(seed)
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    fraud_count = max(2, round(num_records * 0.004))
    normal_count = num_records - fraud_count
    users = [f"usr_{i:04d}" for i in range(1, min(1000, normal_count // 4) + 1)]
    records = []

    def event(user, ts, city, amount, mcc, entry, status, label):
        country, lat, lon = city
        token = uuid.uuid5(uuid.NAMESPACE_DNS, user).hex[:16]
        return (
            str(uuid.uuid5(uuid.NAMESPACE_URL, f"{seed}:{len(records)}:{user}:{ts.isoformat()}")),
            user, f"tok_{token}", ts, float(amount), "EUR",
            rng.choice(["visa", "mastercard", "amex"]),
            rng.choice(["credit", "debit"]), entry, True, status,
            mcc, f"merch_{rng.randint(100, 999)}", country,
            float(lat + rng.uniform(-0.01, 0.01)),
            float(lon + rng.uniform(-0.01, 0.01)), label,
        )

    for _ in range(normal_count):
        user = rng.choice(users)
        ts = base + timedelta(seconds=rng.randrange(28 * 86400))
        entry = rng.choice(["chip_contact", "contactless_nfc", "ecommerce_cnp"])
        amount = max(2.5, min(round(rng.lognormvariate(3.2, 0.9), 2), 950.0))
        records.append(event(user, ts, CITIES[0], amount,
                             rng.choice([5411, 5812, 5732, 4829, 5999, 5311, 5541]),
                             entry, "frictionless" if entry == "ecommerce_cnp" else "unavailable", 0))

    # ATO contains an actual low-value probe followed by a high-value cash-out.
    # Impossible travel follows a real Istanbul transaction within 90 seconds.
    anchors = rng.sample(records, fraud_count)
    i = 0
    while i < fraud_count:
        anchor = anchors[i]
        user, anchor_ts = anchor[1], anchor[3]
        if i + 1 < fraud_count and i % 3 != 2:
            foreign = rng.choice(CITIES[1:])
            records.append(event(user, anchor_ts + timedelta(seconds=60), foreign,
                                 round(rng.uniform(1, 5), 2), 5999,
                                 "ecommerce_cnp", "unavailable", 1))
            records.append(event(user, anchor_ts + timedelta(seconds=180), foreign,
                                 round(rng.uniform(1500, 4800), 2),
                                 rng.choice(HIGH_RISK_MCCS), "ecommerce_cnp",
                                 "challenge_fail", 1))
            i += 2
        else:
            records.append(event(user, anchor_ts + timedelta(seconds=90),
                                 rng.choice(CITIES[1:]), round(rng.uniform(50, 800), 2),
                                 rng.choice([5411, 5812, 5732]),
                                 "chip_contact", "unavailable", 1))
            i += 1

    return spark.createDataFrame(records, schema=TRANSACTION_SCHEMA)

-- Step 3: build the star schema from clean_railway_journeys (output of 02)
-- 4 dimension tables + 1 fact table

DROP TABLE IF EXISTS fact_journeys;
DROP TABLE IF EXISTS dim_journey_status;
DROP TABLE IF EXISTS dim_ticket_payment;
DROP TABLE IF EXISTS dim_station;
DROP TABLE IF EXISTS dim_date;

-- 3.1 dim_date: one row per day from 2023-12-01 to 2024-05-31
CREATE TABLE dim_date (
    date_key INT NOT NULL,          -- format yyyymmdd, e.g. 20240101
    full_date DATE NOT NULL,
    year_num INT NOT NULL,
    quarter_num INT NOT NULL,
    quarter_name VARCHAR(10) NOT NULL,
    month_num INT NOT NULL,
    month_name VARCHAR(20) NOT NULL,
    month_year VARCHAR(20) NOT NULL,
    day_num INT NOT NULL,
    day_name VARCHAR(20) NOT NULL,
    day_of_week INT NOT NULL,
    is_weekend INT NOT NULL,
    CONSTRAINT pk_dim_date PRIMARY KEY (date_key),
    CONSTRAINT uq_dim_date_full UNIQUE (full_date),
    CONSTRAINT chk_dim_date_weekend CHECK (is_weekend IN (0, 1))
);

DECLARE @d DATE = '2023-12-01';

WHILE @d <= '2024-05-31'
BEGIN
    INSERT INTO dim_date (
        date_key, full_date, year_num, quarter_num, quarter_name, month_num,
        month_name, month_year, day_num, day_name, day_of_week, is_weekend
    )
    VALUES (
        YEAR(@d) * 10000 + MONTH(@d) * 100 + DAY(@d),
        @d,
        YEAR(@d),
        DATEPART(QUARTER, @d),
        CONCAT('Q', DATEPART(QUARTER, @d)),
        MONTH(@d),
        DATENAME(MONTH, @d),
        CONCAT(YEAR(@d), '-', RIGHT(CONCAT('0', MONTH(@d)), 2)),
        DAY(@d),
        DATENAME(WEEKDAY, @d),
        DATEPART(WEEKDAY, @d),
        CASE WHEN DATENAME(WEEKDAY, @d) IN ('Saturday', 'Sunday') THEN 1 ELSE 0 END
    );

    SET @d = DATEADD(DAY, 1, @d);
END;

-- 3.2 dim_station: every station that appears as departure or arrival
-- is_hub_station = 1 for the 9 busiest interchanges (about 4,000+ journeys each)
CREATE TABLE dim_station (
    station_key INT IDENTITY(1, 1) NOT NULL,
    station_name VARCHAR(100) NOT NULL,
    is_hub_station INT NOT NULL CONSTRAINT df_dim_station_hub DEFAULT (0),
    CONSTRAINT pk_dim_station PRIMARY KEY (station_key),
    CONSTRAINT uq_dim_station_name UNIQUE (station_name),
    CONSTRAINT chk_dim_station_hub CHECK (is_hub_station IN (0, 1))
);

INSERT INTO dim_station (station_name, is_hub_station)
SELECT
    s.station_name,
    CASE WHEN s.station_name IN (
        'Birmingham New Street', 'Liverpool Lime Street', 'London Euston',
        'London Kings Cross', 'London Paddington', 'London St Pancras',
        'Manchester Piccadilly', 'Reading', 'York'
    ) THEN 1 ELSE 0 END
FROM (
    SELECT departure_station AS station_name FROM clean_railway_journeys
    UNION
    SELECT arrival_destination FROM clean_railway_journeys
) s
ORDER BY s.station_name;

-- 3.3 dim_ticket_payment: each distinct combination of ticket and payment details
CREATE TABLE dim_ticket_payment (
    ticket_payment_key INT IDENTITY(1, 1) NOT NULL,
    purchase_type VARCHAR(20) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    railcard VARCHAR(20) NOT NULL,
    ticket_class VARCHAR(20) NOT NULL,
    ticket_type VARCHAR(20) NOT NULL,
    CONSTRAINT pk_dim_ticket_payment PRIMARY KEY (ticket_payment_key),
    CONSTRAINT uq_ticket_payment UNIQUE (purchase_type, payment_method, railcard, ticket_class, ticket_type)
);

INSERT INTO dim_ticket_payment (purchase_type, payment_method, railcard, ticket_class, ticket_type)
SELECT DISTINCT purchase_type, payment_method, railcard, ticket_class, ticket_type
FROM clean_railway_journeys
ORDER BY purchase_type, payment_method, railcard, ticket_class, ticket_type;

-- 3.4 dim_journey_status: each distinct combination of status, delay reason and refund
CREATE TABLE dim_journey_status (
    journey_status_key INT IDENTITY(1, 1) NOT NULL,
    journey_status VARCHAR(20) NOT NULL,
    reason_for_delay VARCHAR(100) NOT NULL,
    refund_request VARCHAR(10) NOT NULL,
    CONSTRAINT pk_dim_journey_status PRIMARY KEY (journey_status_key),
    CONSTRAINT uq_journey_status UNIQUE (journey_status, reason_for_delay, refund_request)
);

INSERT INTO dim_journey_status (journey_status, reason_for_delay, refund_request)
SELECT DISTINCT journey_status, reason_for_delay, refund_request
FROM clean_railway_journeys
ORDER BY journey_status, reason_for_delay, refund_request;

-- 3.5 fact_journeys: one row per ticket transaction
CREATE TABLE fact_journeys (
    journey_key INT IDENTITY(1, 1) NOT NULL,
    transaction_id VARCHAR(50) NOT NULL,
    purchase_date_key INT NOT NULL,
    journey_date_key INT NOT NULL,
    departure_station_key INT NOT NULL,
    arrival_station_key INT NOT NULL,
    ticket_payment_key INT NOT NULL,
    journey_status_key INT NOT NULL,
    departure_time TIME(0) NOT NULL,
    arrival_time TIME(0) NOT NULL,
    actual_arrival_time TIME(0) NULL,
    price DECIMAL(10, 2) NOT NULL,
    lead_time_days INT NOT NULL,
    scheduled_duration_minutes INT NOT NULL,
    delay_minutes INT NULL,
    is_delayed INT NOT NULL,
    is_cancelled INT NOT NULL,
    is_refunded INT NOT NULL,
    CONSTRAINT pk_fact_journeys PRIMARY KEY (journey_key),
    CONSTRAINT uq_fact_transaction_id UNIQUE (transaction_id),
    CONSTRAINT fk_fact_purchase_date FOREIGN KEY (purchase_date_key) REFERENCES dim_date(date_key),
    CONSTRAINT fk_fact_journey_date FOREIGN KEY (journey_date_key) REFERENCES dim_date(date_key),
    CONSTRAINT fk_fact_departure_station FOREIGN KEY (departure_station_key) REFERENCES dim_station(station_key),
    CONSTRAINT fk_fact_arrival_station FOREIGN KEY (arrival_station_key) REFERENCES dim_station(station_key),
    CONSTRAINT fk_fact_ticket_payment FOREIGN KEY (ticket_payment_key) REFERENCES dim_ticket_payment(ticket_payment_key),
    CONSTRAINT fk_fact_journey_status FOREIGN KEY (journey_status_key) REFERENCES dim_journey_status(journey_status_key),
    CONSTRAINT chk_fact_price CHECK (price > 0),
    CONSTRAINT chk_fact_is_delayed CHECK (is_delayed IN (0, 1)),
    CONSTRAINT chk_fact_is_cancelled CHECK (is_cancelled IN (0, 1)),
    CONSTRAINT chk_fact_is_refunded CHECK (is_refunded IN (0, 1))
);

-- each join below finds the key of the matching dimension row
INSERT INTO fact_journeys (
    transaction_id, purchase_date_key, journey_date_key, departure_station_key,
    arrival_station_key, ticket_payment_key, journey_status_key, departure_time,
    arrival_time, actual_arrival_time, price, lead_time_days,
    scheduled_duration_minutes, delay_minutes, is_delayed, is_cancelled, is_refunded
)
SELECT
    c.transaction_id,
    YEAR(c.date_of_purchase) * 10000 + MONTH(c.date_of_purchase) * 100 + DAY(c.date_of_purchase),
    YEAR(c.date_of_journey) * 10000 + MONTH(c.date_of_journey) * 100 + DAY(c.date_of_journey),
    dep.station_key,
    arr.station_key,
    tp.ticket_payment_key,
    js.journey_status_key,
    c.departure_time,
    c.arrival_time,
    c.actual_arrival_time,
    c.price,
    c.lead_time_days,
    c.scheduled_duration_minutes,
    c.delay_minutes,
    CASE WHEN c.journey_status = 'Delayed' THEN 1 ELSE 0 END,
    CASE WHEN c.journey_status = 'Cancelled' THEN 1 ELSE 0 END,
    CASE WHEN c.refund_request = 'Yes' THEN 1 ELSE 0 END
FROM clean_railway_journeys c
INNER JOIN dim_station dep ON c.departure_station = dep.station_name
INNER JOIN dim_station arr ON c.arrival_destination = arr.station_name
INNER JOIN dim_ticket_payment tp
    ON c.purchase_type = tp.purchase_type
   AND c.payment_method = tp.payment_method
   AND c.railcard = tp.railcard
   AND c.ticket_class = tp.ticket_class
   AND c.ticket_type = tp.ticket_type
INNER JOIN dim_journey_status js
    ON c.journey_status = js.journey_status
   AND c.reason_for_delay = js.reason_for_delay
   AND c.refund_request = js.refund_request;

-- 3.6 Checks
-- row count of each table
SELECT 'dim_date' AS table_name, COUNT(*) AS row_count FROM dim_date
UNION ALL
SELECT 'dim_station', COUNT(*) FROM dim_station
UNION ALL
SELECT 'dim_ticket_payment', COUNT(*) FROM dim_ticket_payment
UNION ALL
SELECT 'dim_journey_status', COUNT(*) FROM dim_journey_status
UNION ALL
SELECT 'fact_journeys', COUNT(*) FROM fact_journeys;

-- the fact table must have all 31653 rows (no row lost in the joins)
SELECT
    COUNT(*) AS total_fact_rows,
    SUM(price) AS total_fact_revenue,
    SUM(is_delayed) AS total_delayed_trips,
    SUM(is_cancelled) AS total_cancelled_trips,
    SUM(is_refunded) AS total_refunded_trips,
    CASE WHEN COUNT(*) = 31653 THEN 'PASSED' ELSE 'FAILED' END AS model_integrity_check
FROM fact_journeys;

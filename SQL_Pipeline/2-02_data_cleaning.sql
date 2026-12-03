-- Step 2: clean the staging data into clean_railway_journeys
-- Input: stg_railway_raw (from 01). Output: clean_railway_journeys (used by 03).

-- 2.1 Fix the staging text first: remove extra spaces, one name for Edinburgh
UPDATE stg_railway_raw
SET transaction_id      = LTRIM(RTRIM(transaction_id)),
    purchase_type       = LTRIM(RTRIM(purchase_type)),
    payment_method      = LTRIM(RTRIM(payment_method)),
    railcard            = LTRIM(RTRIM(railcard)),
    ticket_class        = LTRIM(RTRIM(ticket_class)),
    ticket_type         = LTRIM(RTRIM(ticket_type)),
    departure_station   = LTRIM(RTRIM(departure_station)),
    arrival_destination = LTRIM(RTRIM(arrival_destination)),
    actual_arrival_time = LTRIM(RTRIM(actual_arrival_time)),
    journey_status      = LTRIM(RTRIM(journey_status)),
    reason_for_delay    = LTRIM(RTRIM(reason_for_delay)),
    refund_request      = LTRIM(RTRIM(refund_request));

UPDATE stg_railway_raw
SET arrival_destination = 'Edinburgh Waverley'
WHERE arrival_destination = 'Edinburgh';

-- 2.2 Create the clean table
-- price must be > 0: the data has no free tickets (lowest price is 1.00)
DROP TABLE IF EXISTS clean_railway_journeys;

CREATE TABLE clean_railway_journeys (
    transaction_id VARCHAR(50) NOT NULL,
    date_of_purchase DATE NOT NULL,
    time_of_purchase TIME(0) NOT NULL,
    purchase_type VARCHAR(20) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    railcard VARCHAR(20) NOT NULL,
    ticket_class VARCHAR(20) NOT NULL,
    ticket_type VARCHAR(20) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    departure_station VARCHAR(100) NOT NULL,
    arrival_destination VARCHAR(100) NOT NULL,
    date_of_journey DATE NOT NULL,
    departure_time TIME(0) NOT NULL,
    arrival_time TIME(0) NOT NULL,
    actual_arrival_time TIME(0) NULL,
    journey_status VARCHAR(20) NOT NULL,
    reason_for_delay VARCHAR(100) NOT NULL,
    refund_request VARCHAR(10) NOT NULL,
    lead_time_days INT NOT NULL,
    scheduled_duration_minutes INT NOT NULL,
    delay_minutes INT NULL,
    journey_route VARCHAR(250) NOT NULL,
    CONSTRAINT pk_clean_railway PRIMARY KEY (transaction_id),
    CONSTRAINT chk_clean_price CHECK (price > 0),
    CONSTRAINT chk_clean_lead_time CHECK (lead_time_days >= 0),
    CONSTRAINT chk_clean_duration CHECK (scheduled_duration_minutes >= 0)
);

-- 2.3 Insert the rows with the cleaning rules
INSERT INTO clean_railway_journeys (
    transaction_id, date_of_purchase, time_of_purchase, purchase_type, payment_method,
    railcard, ticket_class, ticket_type, price, departure_station, arrival_destination,
    date_of_journey, departure_time, arrival_time, actual_arrival_time, journey_status,
    reason_for_delay, refund_request, lead_time_days, scheduled_duration_minutes,
    delay_minutes, journey_route
)
SELECT
    transaction_id,
    date_of_purchase,
    time_of_purchase,
    purchase_type,
    payment_method,
    -- empty railcard becomes 'None'
    CASE WHEN railcard IS NULL OR railcard = '' THEN 'None' ELSE railcard END,
    ticket_class,
    ticket_type,
    price,
    departure_station,
    arrival_destination,
    date_of_journey,
    departure_time,
    arrival_time,
    -- cancelled trips have no actual arrival time
    CASE WHEN journey_status = 'Cancelled' OR actual_arrival_time = '' THEN NULL
         ELSE CAST(actual_arrival_time AS TIME(0)) END,
    journey_status,
    -- one spelling for each delay reason
    CASE
        WHEN journey_status = 'On Time' THEN 'None / No Delay'
        WHEN reason_for_delay IS NULL OR reason_for_delay = '' THEN 'None / No Delay'
        WHEN UPPER(reason_for_delay) IN ('WEATHER', 'WEATHER CONDITIONS') THEN 'Weather'
        WHEN UPPER(reason_for_delay) IN ('STAFFING', 'STAFF SHORTAGE') THEN 'Staffing'
        WHEN UPPER(reason_for_delay) = 'SIGNAL FAILURE' THEN 'Signal Failure'
        ELSE reason_for_delay
    END,
    refund_request,
    DATEDIFF(DAY, date_of_purchase, date_of_journey),
    0,      -- scheduled_duration_minutes, calculated in 2.4
    NULL,   -- delay_minutes, calculated in 2.4
    CONCAT(departure_station, ' -> ', arrival_destination)
FROM stg_railway_raw;

-- 2.4 Calculate the minutes columns
-- if the result is negative, the train passed midnight, so add 1440 minutes (one day)
UPDATE clean_railway_journeys
SET scheduled_duration_minutes =
    CASE WHEN arrival_time >= departure_time
         THEN DATEDIFF(MINUTE, departure_time, arrival_time)
         ELSE DATEDIFF(MINUTE, departure_time, arrival_time) + 1440
    END;

-- delay = actual arrival - scheduled arrival (stays NULL for cancelled trips)
UPDATE clean_railway_journeys
SET delay_minutes =
    CASE WHEN actual_arrival_time >= arrival_time
         THEN DATEDIFF(MINUTE, arrival_time, actual_arrival_time)
         ELSE DATEDIFF(MINUTE, arrival_time, actual_arrival_time) + 1440
    END
WHERE actual_arrival_time IS NOT NULL;

-- 2.5 Checks
-- number of rows: 31653 expected
SELECT
    COUNT(*) AS total_cleaned_rows,
    CASE WHEN COUNT(*) = 31653 THEN 'PASSED' ELSE 'FAILED' END AS row_count_check
FROM clean_railway_journeys;

-- duplicate transaction ids: no rows expected (the primary key also blocks duplicates)
SELECT transaction_id, COUNT(*) AS times_found
FROM stg_railway_raw
GROUP BY transaction_id
HAVING COUNT(*) > 1;

-- bad values: all should be 0
SELECT
    SUM(CASE WHEN price <= 0 THEN 1 ELSE 0 END) AS invalid_prices,
    SUM(CASE WHEN lead_time_days < 0 THEN 1 ELSE 0 END) AS invalid_lead_times
FROM clean_railway_journeys;

-- delay reasons after cleaning
SELECT reason_for_delay, COUNT(*) AS record_count
FROM clean_railway_journeys
GROUP BY reason_for_delay
ORDER BY record_count DESC;

-- cancelled trips must have NULL actual arrival and NULL delay
SELECT
    journey_status,
    COUNT(*) AS total_records,
    SUM(CASE WHEN actual_arrival_time IS NULL THEN 1 ELSE 0 END) AS null_actual_arrivals,
    SUM(CASE WHEN delay_minutes IS NULL THEN 1 ELSE 0 END) AS null_delay_minutes
FROM clean_railway_journeys
GROUP BY journey_status
ORDER BY total_records DESC;

-- no plain 'Edinburgh' should be left: 0 expected
SELECT COUNT(*) AS edinburgh_left
FROM clean_railway_journeys
WHERE arrival_destination = 'Edinburgh';

DROP TABLE IF EXISTS stg_railway_raw;

-- actual_arrival_time stays VARCHAR so empty strings in the raw CSV import safely
CREATE TABLE stg_railway_raw (
    transaction_id VARCHAR(50) NOT NULL,
    date_of_purchase DATE NOT NULL,
    time_of_purchase TIME(0) NOT NULL,
    purchase_type VARCHAR(20) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    railcard VARCHAR(20) NULL,
    ticket_class VARCHAR(20) NOT NULL,
    ticket_type VARCHAR(20) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    departure_station VARCHAR(100) NOT NULL,
    arrival_destination VARCHAR(100) NOT NULL,
    date_of_journey DATE NOT NULL,
    departure_time TIME(0) NOT NULL,
    arrival_time TIME(0) NOT NULL,
    actual_arrival_time VARCHAR(20) NULL,
    journey_status VARCHAR(20) NOT NULL,
    reason_for_delay VARCHAR(100) NULL,
    refund_request VARCHAR(10) NOT NULL
);

BULK INSERT stg_railway_raw
FROM 'D:\كتب\DEPI_R5_EL_FAYOUM_JDA\Capston_Project\railway.csv'
WITH (
    FIRSTROW = 2,
    FIELDTERMINATOR = ',',
    ROWTERMINATOR = '\n',
    KEEPNULLS,
    TABLOCK
 );

-- expected row count: 31,653
SELECT COUNT(*) AS raw_row_count FROM stg_railway_raw;

SELECT TOP (5)
    transaction_id,
    date_of_purchase,
    purchase_type,
    payment_method,
    railcard,
    ticket_class,
    ticket_type,
    price,
    departure_station,
    arrival_destination,
    date_of_journey,
    journey_status,
    reason_for_delay,
    refund_request
FROM stg_railway_raw;

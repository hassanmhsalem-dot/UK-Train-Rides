-- Step 4: analytics queries on the star schema (run after 03)
-- Each query answers one business question.

-- 1A: Which ticket class / ticket type earns the most?
SELECT
    tp.ticket_class,
    tp.ticket_type,
    COUNT(*) AS ticket_volume,
    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM fact_journeys), 2) AS volume_share_pct,
    SUM(f.price) AS total_revenue,
    ROUND(100.0 * SUM(f.price) / (SELECT SUM(price) FROM fact_journeys), 2) AS revenue_share_pct,
    ROUND(AVG(f.price), 2) AS avg_ticket_price
FROM fact_journeys f
INNER JOIN dim_ticket_payment tp ON f.ticket_payment_key = tp.ticket_payment_key
GROUP BY tp.ticket_class, tp.ticket_type
ORDER BY total_revenue DESC;

-- 1B: Which purchase channel / payment method earns the most?
SELECT
    tp.purchase_type,
    tp.payment_method,
    COUNT(*) AS ticket_volume,
    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM fact_journeys), 2) AS volume_share_pct,
    SUM(f.price) AS total_revenue,
    ROUND(100.0 * SUM(f.price) / (SELECT SUM(price) FROM fact_journeys), 2) AS revenue_share_pct,
    ROUND(AVG(f.price), 2) AS avg_ticket_price
FROM fact_journeys f
INNER JOIN dim_ticket_payment tp ON f.ticket_payment_key = tp.ticket_payment_key
GROUP BY tp.purchase_type, tp.payment_method
ORDER BY total_revenue DESC;

-- 1C: How many tickets use a railcard, and how much revenue do they bring?
SELECT
    tp.railcard,
    COUNT(*) AS ticket_volume,
    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM fact_journeys), 2) AS volume_share_pct,
    SUM(f.price) AS total_revenue,
    ROUND(100.0 * SUM(f.price) / (SELECT SUM(price) FROM fact_journeys), 2) AS revenue_share_pct,
    ROUND(AVG(f.price), 2) AS avg_ticket_price
FROM fact_journeys f
INNER JOIN dim_ticket_payment tp ON f.ticket_payment_key = tp.ticket_payment_key
GROUP BY tp.railcard
ORDER BY ticket_volume DESC;

-- 2A: What are the network on-time, delay and cancellation rates?
SELECT
    COUNT(*) AS total_journeys,
    SUM(CASE WHEN js.journey_status = 'On Time' THEN 1 ELSE 0 END) AS on_time_journeys,
    ROUND(100.0 * SUM(CASE WHEN js.journey_status = 'On Time' THEN 1 ELSE 0 END) / COUNT(*), 2) AS on_time_rate_pct,
    SUM(f.is_delayed) AS delayed_journeys,
    ROUND(100.0 * SUM(f.is_delayed) / COUNT(*), 2) AS delay_rate_pct,
    SUM(f.is_cancelled) AS cancelled_journeys,
    ROUND(100.0 * SUM(f.is_cancelled) / COUNT(*), 2) AS cancellation_rate_pct,
    SUM(f.delay_minutes) AS total_delay_minutes,
    ROUND(1.0 * SUM(f.delay_minutes) / NULLIF(SUM(f.is_delayed), 0), 2) AS avg_delay_minutes_per_delayed_trip
FROM fact_journeys f
INNER JOIN dim_journey_status js ON f.journey_status_key = js.journey_status_key;

-- 2B: Which delay reasons cause the most disruption?
SELECT
    js.reason_for_delay,
    COUNT(*) AS total_disruptions,
    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*)
                              FROM fact_journeys f2
                              INNER JOIN dim_journey_status js2 ON f2.journey_status_key = js2.journey_status_key
                              WHERE js2.journey_status IN ('Delayed', 'Cancelled')), 2) AS disruption_share_pct,
    SUM(f.is_delayed) AS delayed_trips,
    SUM(f.is_cancelled) AS cancelled_trips,
    COALESCE(SUM(f.delay_minutes), 0) AS total_delay_minutes,
    ROUND(AVG(CASE WHEN f.is_delayed = 1 THEN CAST(f.delay_minutes AS FLOAT) END), 2) AS avg_delay_minutes
FROM fact_journeys f
INNER JOIN dim_journey_status js ON f.journey_status_key = js.journey_status_key
WHERE js.journey_status IN ('Delayed', 'Cancelled')
GROUP BY js.reason_for_delay
ORDER BY total_disruptions DESC;

-- 3A: What are the 10 busiest routes?
SELECT TOP (10)
    CONCAT(dep.station_name, ' -> ', arr.station_name) AS corridor_route,
    COUNT(*) AS total_journeys,
    SUM(f.price) AS total_revenue,
    ROUND(AVG(f.price), 2) AS avg_ticket_price,
    ROUND(100.0 * SUM(f.is_delayed) / COUNT(*), 2) AS delay_rate_pct,
    ROUND(100.0 * SUM(f.is_cancelled) / COUNT(*), 2) AS cancellation_rate_pct,
    ROUND(AVG(CASE WHEN f.is_delayed = 1 THEN CAST(f.delay_minutes AS FLOAT) END), 2) AS avg_delay_when_delayed
FROM fact_journeys f
INNER JOIN dim_station dep ON f.departure_station_key = dep.station_key
INNER JOIN dim_station arr ON f.arrival_station_key = arr.station_key
GROUP BY dep.station_name, arr.station_name
ORDER BY total_journeys DESC;

-- 3B: Which 10 routes earn the most, and what share of total revenue is that?
SELECT TOP (10)
    CONCAT(dep.station_name, ' -> ', arr.station_name) AS corridor_route,
    SUM(f.price) AS total_revenue,
    ROUND(100.0 * SUM(f.price) / (SELECT SUM(price) FROM fact_journeys), 2) AS network_revenue_share_pct,
    COUNT(*) AS total_journeys,
    ROUND(AVG(f.price), 2) AS avg_ticket_price,
    ROUND(100.0 * SUM(f.is_delayed) / COUNT(*), 2) AS delay_rate_pct,
    ROUND(100.0 * SUM(f.is_cancelled) / COUNT(*), 2) AS cancellation_rate_pct
FROM fact_journeys f
INNER JOIN dim_station dep ON f.departure_station_key = dep.station_key
INNER JOIN dim_station arr ON f.arrival_station_key = arr.station_key
GROUP BY dep.station_name, arr.station_name
ORDER BY total_revenue DESC;

-- 3C: How does each departure station perform (volume, revenue, punctuality)?
SELECT
    dep.station_name,
    CASE WHEN dep.is_hub_station = 1 THEN 'Yes' ELSE 'No' END AS is_hub_station,
    COUNT(*) AS total_departures,
    SUM(f.price) AS total_revenue,
    ROUND(100.0 * SUM(CASE WHEN f.is_delayed = 0 AND f.is_cancelled = 0 THEN 1 ELSE 0 END) / COUNT(*), 2) AS on_time_rate_pct,
    ROUND(100.0 * SUM(f.is_delayed) / COUNT(*), 2) AS delay_rate_pct,
    ROUND(100.0 * SUM(f.is_cancelled) / COUNT(*), 2) AS cancellation_rate_pct,
    COALESCE(SUM(f.delay_minutes), 0) AS total_delay_minutes
FROM fact_journeys f
INNER JOIN dim_station dep ON f.departure_station_key = dep.station_key
GROUP BY dep.station_name, dep.is_hub_station
ORDER BY total_departures DESC;

-- 4A: How many refunds are requested for each journey status, and what do they cost?
SELECT
    js.journey_status,
    COUNT(*) AS total_journeys,
    SUM(f.is_refunded) AS refund_requests,
    ROUND(100.0 * SUM(f.is_refunded) / COUNT(*), 2) AS refund_request_rate_pct,
    SUM(f.price) AS total_ticket_value,
    SUM(CASE WHEN f.is_refunded = 1 THEN f.price ELSE 0 END) AS refunded_revenue,
    SUM(CASE WHEN f.is_refunded = 0 THEN f.price ELSE 0 END) AS net_retained_revenue,
    ROUND(100.0 * SUM(CASE WHEN f.is_refunded = 1 THEN f.price ELSE 0 END) / NULLIF(SUM(f.price), 0), 2) AS revenue_lost_pct
FROM fact_journeys f
INNER JOIN dim_journey_status js ON f.journey_status_key = js.journey_status_key
GROUP BY js.journey_status
ORDER BY refund_requests DESC;

-- 4B: Which delay reasons cost the most in refunds?
SELECT
    js.reason_for_delay,
    COUNT(*) AS impacted_journeys,
    SUM(f.is_refunded) AS refund_requests,
    ROUND(100.0 * SUM(f.is_refunded) / COUNT(*), 2) AS refund_claim_rate_pct,
    SUM(CASE WHEN f.is_refunded = 1 THEN f.price ELSE 0 END) AS total_refunded_amount,
    ROUND(100.0 * SUM(CASE WHEN f.is_refunded = 1 THEN f.price ELSE 0 END)
          / (SELECT SUM(f2.price)
             FROM fact_journeys f2
             INNER JOIN dim_journey_status js2 ON f2.journey_status_key = js2.journey_status_key
             WHERE js2.journey_status IN ('Delayed', 'Cancelled') AND f2.is_refunded = 1), 2) AS refund_cost_share_pct
FROM fact_journeys f
INNER JOIN dim_journey_status js ON f.journey_status_key = js.journey_status_key
WHERE js.journey_status IN ('Delayed', 'Cancelled')
GROUP BY js.reason_for_delay
ORDER BY total_refunded_amount DESC;

-- 5A: How do journeys and revenue change from month to month?
-- the CTE builds one row per month; we join it to itself to get the previous month
WITH monthly AS (
    SELECT
        d.year_num * 12 + d.month_num AS month_seq,
        d.month_name,
        d.month_year,
        COUNT(*) AS journey_count,
        SUM(f.price) AS total_revenue,
        ROUND(AVG(f.price), 2) AS avg_ticket_price
    FROM fact_journeys f
    INNER JOIN dim_date d ON f.journey_date_key = d.date_key
    GROUP BY d.year_num * 12 + d.month_num, d.month_name, d.month_year
)
SELECT
    cur.month_year,
    cur.month_name,
    cur.journey_count,
    prev.journey_count AS prev_month_journeys,
    ROUND(100.0 * (cur.journey_count - prev.journey_count) / NULLIF(prev.journey_count, 0), 2) AS mom_volume_growth_pct,
    cur.total_revenue,
    prev.total_revenue AS prev_month_revenue,
    ROUND(100.0 * (cur.total_revenue - prev.total_revenue) / NULLIF(prev.total_revenue, 0), 2) AS mom_revenue_growth_pct,
    cur.avg_ticket_price
FROM monthly cur
LEFT JOIN monthly prev ON prev.month_seq = cur.month_seq - 1
ORDER BY cur.month_seq;

-- 5B: How does service quality change each month?
SELECT
    d.month_year,
    COUNT(*) AS journey_count,
    ROUND(100.0 * SUM(CASE WHEN f.is_delayed = 0 AND f.is_cancelled = 0 THEN 1 ELSE 0 END) / COUNT(*), 2) AS on_time_rate_pct,
    ROUND(100.0 * SUM(f.is_delayed) / COUNT(*), 2) AS delay_rate_pct,
    ROUND(100.0 * SUM(f.is_cancelled) / COUNT(*), 2) AS cancellation_rate_pct,
    ROUND(100.0 * SUM(f.is_refunded) / COUNT(*), 2) AS refund_rate_pct,
    COALESCE(SUM(f.delay_minutes), 0) AS total_delay_minutes,
    ROUND(1.0 * SUM(f.delay_minutes) / COUNT(*), 2) AS avg_delay_minutes_per_scheduled_trip
FROM fact_journeys f
INNER JOIN dim_date d ON f.journey_date_key = d.date_key
GROUP BY d.year_num, d.month_num, d.month_year
ORDER BY d.year_num, d.month_num;

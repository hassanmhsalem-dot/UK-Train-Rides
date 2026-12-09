# SQL

The four T-SQL scripts of the SQL Server pipeline, run in this order: `01_schema_staging.sql` (load the raw CSV into a staging table), `02_data_cleaning.sql` (cleaning rules, derived fields, validation checks), `03_star_schema_dwh.sql` (four dimensions and one fact table, with an integrity check), `04_analytics_queries.sql` (twelve analytical queries).

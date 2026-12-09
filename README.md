<div align="center">

# 🚆 UK National Rail Rides

**DEPI Round 5 · Junior Data Analyst · El Fayoum**

Four months of UK National Rail ticket sales, 1 January to 30 April 2024: one cleaned table, one star schema, three dashboards, and a live presentation site.

[![Open the live site](https://img.shields.io/badge/Open%20the%20live%20site-0B172F?style=for-the-badge)](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/)

</div>

---

## 🧭 Project Name

**UK National Rail Rides** — Digital Egypt Pioneers Initiative (DEPI), Round 5, Junior Data Analyst track, El Fayoum.

## 💡 Project Idea

Four months of UK National Rail ticket sales: one row is one ticket and one journey, 31,653 rows and 18 columns in the raw file. The team took that file through one pipeline and kept every row at every stage: Python profiles it and cleans it a second time as an independent check, SQL Server loads it, applies the cleaning rules and builds a star schema of one fact table and four dimensions, then twelve analytical queries. The same numbers are presented three ways: an **Excel** executive dashboard, a five-page **Power BI** report, and a four-point **Tableau** story. The presentation itself is the live site, not the deck.

## 📂 Project Files

| Where | What it holds |
| --- | --- |
| [`Raw_Data/`](Raw_Data) | `railway.csv`, the raw dataset (31,653 rows × 18 columns), and `railway_data_dictionary.csv`, its field-by-field dictionary |
| [`Cleaned_Data/`](Cleaned_Data) | `railway_clean.csv`, the cleaned and enriched table the three dashboards read, and `clean_data.ipynb`, the Python notebook that produces it: profiling, cleaning, feature engineering, validation and EDA |
| [`SQL/`](SQL) | The four T-SQL scripts of the SQL Server pipeline, run in order `01` → `04` |
| [`Excel/`](Excel) | `1-UK_Train_Rides_Excel_Dashboard.xlsx`, the Excel executive dashboard |
| [`Power_BI/`](Power_BI) | `2-UK_Train_Rides_PowerBI_Dashboard.pbix`, the five-page Power BI report |
| [`Tableau/`](Tableau) | `3-UK_Train_Rides_Tableau_Dashboard.twbx`, the four-point Tableau story |
| Root | [`UK_National_Rail_Project_Documentation.pdf`](UK_National_Rail_Project_Documentation.pdf), the written documentation; [`UK_National_Rail_Project_Presentation.pptx`](UK_National_Rail_Project_Presentation.pptx), the backup deck; [`UK_National_Rail_Star_Schema_ERD.drawio`](UK_National_Rail_Star_Schema_ERD.drawio), the star schema as an editable diagram; and this README |
| Elsewhere | [The live presentation site](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/) and [its source](https://github.com/yhmdy4115-ops/uk-rail-sql-playground) |

## 🔁 How the pipeline runs end to end

1. **Load.** [`SQL/01_schema_staging.sql`](SQL/01_schema_staging.sql) creates the staging table `stg_railway_raw` and bulk-loads the raw CSV into SQL Server. Change the path in the `BULK INSERT` to where `Raw_Data/railway.csv` sits on your machine.
2. **Clean.** [`SQL/02_data_cleaning.sql`](SQL/02_data_cleaning.sql) trims and standardises the text, fixes the missing railcards, merges the duplicate delay reasons, normalises the Edinburgh naming, nulls out arrivals on cancelled journeys, fixes the overnight durations, removes the duplicate transaction IDs and adds the derived fields. It ends with the row count, delay category, cancelled row and Edinburgh name checks. [`Cleaned_Data/clean_data.ipynb`](Cleaned_Data/clean_data.ipynb) does the same work independently in Python: it reads `../Raw_Data/railway.csv` and writes `railway_clean.csv` into its own folder.
3. **Model.** [`SQL/03_star_schema_dwh.sql`](SQL/03_star_schema_dwh.sql) builds the four dimensions and the one fact table, and ends with an integrity check on rows and revenue.
4. **Analyse and present.** [`SQL/04_analytics_queries.sql`](SQL/04_analytics_queries.sql) runs the twelve analytical queries; their results are what the Excel dashboard, the Power BI report, the Tableau story and the live site present.

## 📊 KPIs

| | KPI | Value |
| --- | --- | --- |
| 💰 | **Total revenue** | **£741,921** |
| 🎫 | **Journeys analysed** | **31,653** |
| ⏱️ | **On-time rate** | **86.8%** (27,481 journeys) |
| ❌ | **Cancellation rate** | **5.9%** (1,880 journeys) |
| ⏳ | **Average delay** | **3.2 minutes** per journey that ran (42.2 minutes on a delayed journey) |
| ↩️ | **Refund request rate** | **3.5%** (1,118 requests) |

**Where the delay minutes go.** 96,753 delay minutes across 4,172 incidents; 2,486 of those incidents, 59.6%, were inside the company's control. Weather 40,642 minutes · Signals 23,367 · Staffing 18,169 · Technical 11,761 · Traffic 2,814.

**Supporting numbers.** First Class is 9.7% of tickets but 20.1% of revenue · Kings Cross to York brings 24.7% of revenue · 44.5% of tickets are bought on the day of travel, at £30.70 against £16 to £19 from a day ahead.

## 👥 Team Members

| # | 👤 Member | 🧩 Focus |
| --- | --- | --- |
| 1 | **Youssef Hamdy Mekhael Fared** | SQL pipeline, Excel dashboard, forecasting, live presentation site |
| 2 | **Hassan Mahmoud Hassan Salem Hassan** | Tableau story |
| 3 | **Bilal Ahmed Abdallah Al Sayed** | Python cleaning |
| 4 | **Ahmed Mahmoud Mohamed Fatouh** | Power BI dashboard |
| 5 | **Ahmed Mohamed Abdul Hakim Al Omari** | Tableau story |
| 6 | **Habiba Eazzat Abdulrahman Mohammed** | Power BI dashboard |

## 🎯 Roles & Responsibilities

| 👤 Member | 🛠️ Responsibility |
| --- | --- |
| **Youssef Hamdy Mekhael Fared** | 🧭 Team management and coordination, the SQL pipeline (the four scripts in `SQL/`), the Excel dashboard, the demand and revenue forecasting model, the closing insights of the presentation, and the live presentation site. |
| **Hassan Mahmoud Hassan Salem Hassan** | 📈 The Tableau story: the four story points and the operational view of delays, routes and refunds. |
| **Bilal Ahmed Abdallah Al Sayed** | 🧹 Data cleaning and preprocessing in Python (`Cleaned_Data/clean_data.ipynb`), and the documentation of the problems the cleaning had to solve. |
| **Ahmed Mahmoud Mohamed Fatouh** | 📊 The Power BI dashboard: star schema design, tables and DAX measures, and the five report pages. |
| **Ahmed Mohamed Abdul Hakim Al Omari** | 📈 The Tableau story: the four story points and the operational view of delays, routes and refunds. |
| **Habiba Eazzat Abdulrahman Mohammed** | 📊 The Power BI dashboard: star schema design, tables and DAX measures, and the five report pages. |

## 🗺️ Work Plan

The sequence the work actually followed, reconstructed from the repository and the deliverables. It is not a pre-agreed schedule.

| # | Phase | Where it lives |
| --- | --- | --- |
| 1 | 📥 Data acquisition: the raw UK rail ticket dataset with its field dictionary | `Raw_Data/` |
| 2 | 🏗️ Staging: the raw CSV bulk-loaded into a staging table in SQL Server | `SQL/01_schema_staging.sql` |
| 3 | 🧹 Cleaning and validation: every cleaning rule, the derived fields, then the checks | `SQL/02_data_cleaning.sql`, `Cleaned_Data/clean_data.ipynb` |
| 4 | 🧱 Modelling: four dimensions and one fact table, with an integrity check on rows and revenue | `SQL/03_star_schema_dwh.sql` |
| 5 | 🔎 Analysis: twelve queries on revenue, channels, railcards, reliability, disruption causes, corridors, stations, refunds and growth | `SQL/04_analytics_queries.sql` |
| 6 | 📈 Dashboards: the Excel executive dashboard, the five-page Power BI report, the four-point Tableau story | `Excel/`, `Power_BI/`, `Tableau/` |
| 7 | 🎤 Presentation site and documentation | the live site, `UK_National_Rail_Project_Documentation.pdf`, this README |

## 👩‍🏫 Instructor

| | |
| --- | --- |
| 👩‍🏫 **Instructor** | **ENG / Fatimah Ehab Farouk** |
| 🎓 **Programme** | Digital Egypt Pioneers Initiative (DEPI) · Round 5 · Junior Data Analyst · El Fayoum |

<div align="center">

[![Google Drive](https://img.shields.io/badge/Open%20the%20project%20folder-Google%20Drive-EA4335?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/drive/folders/1qoNuD3rr_7EDMKvdnFQXDez4rmFSRo3l)

</div>

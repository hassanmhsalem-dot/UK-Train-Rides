<div align="center">

# 🚆 UK National Rail Rides

**DEPI Round 5 · Junior Data Analyst · El Fayoum**

![Python](https://img.shields.io/badge/Python-pandas%20%7C%20NumPy-3776AB?logo=python&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL%20Server-T--SQL-CC2927?logo=microsoftsqlserver&logoColor=white)
![Power BI](https://img.shields.io/badge/Power%20BI-Interactive%20report-F2C811?logo=powerbi&logoColor=black)
![Excel](https://img.shields.io/badge/Excel-Executive%20dashboard-217346?logo=microsoftexcel&logoColor=white)
![Tableau](https://img.shields.io/badge/Tableau-Story-E97627?logo=tableau&logoColor=white)

![Journeys](https://img.shields.io/badge/Journeys-31%2C653-0B172F)
![Revenue](https://img.shields.io/badge/Revenue-%C2%A3741%2C921-E88B1A)
![On time](https://img.shields.io/badge/On%20time-86.8%25-1F9D55)
![Cancelled](https://img.shields.io/badge/Cancelled-5.9%25-B23B3B)

</div>

---

## 🧭 Project Name

**UK National Rail Rides** — Digital Egypt Pioneers Initiative (DEPI), Round 5, Junior Data Analyst track, El Fayoum.

---

## 💡 Project Idea

Power BI data analysis project analysing UK train rides, forecasting next month's demand and revenue, and building interactive dashboards for decision-makers.

The project takes four months of UK National Rail ticket transactions (1 January to 30 April 2024), turns them into one clean and validated table, models that table as a star schema in SQL Server, and presents the same numbers three ways: an **Excel** dashboard for the executive summary, a **Power BI** report for interactive analysis, and a **Tableau** story for the operational narrative. It answers three questions from the data: where the revenue comes from, where the service breaks down, and how passengers actually buy.

| 🎯 The question | 🔍 What the data says |
| --- | --- |
| Where does the money come from? | First Class is 9.7% of tickets but 20.1% of revenue; Kings Cross to York alone brings 24.7% of it |
| Where does the service break down? | 86.8% of journeys run on time; two routes into London Euston carry 44.5% of all delay |
| How do passengers buy? | 44.5% of tickets are bought on the day of travel, at £30.70 against £16 to £19 from a day ahead |

---

## 👥 Team Members

| # | 👤 Member | 🧩 Focus |
| --- | --- | --- |
| 1 | **Youssef Hamdy Mekhael Fared** | SQL pipeline, Excel dashboard, presentation |
| 2 | **Hassan Mahmoud Hassan Salem Hassan** | Tableau story |
| 3 | **Bilal Ahmed Abdallah Al Sayed** | Python cleaning |
| 4 | **Ahmed Mahmoud Mohamed Fatouh** | Power BI dashboard |
| 5 | **Ahmed Mohamed Abdul Hakim Al Omari** | Tableau story |
| 6 | **Habiba Eazzat Abdulrahman Mohammed** | Power BI dashboard |

---

## 🗺️ Work Plan

The plan below is the sequence the work actually followed, reconstructed from the repository and the deliverables. It is not a pre-agreed schedule.

| # | Phase | What was done | Where it lives in the repo |
| --- | --- | --- | --- |
| 1 | 📥 **Data acquisition** | Raw UK rail ticket dataset, 31,653 rows and 18 columns, with its field dictionary | `UK Train Rides/railway.csv`, `UK Train Rides/railway_data_dictionary.csv` |
| 2 | 🏗️ **Staging** | Load the raw CSV into a staging table in SQL Server | `SQL_Pipeline/01_schema_staging.sql` |
| 3 | 🧹 **Cleaning** | Trim and standardise text, fix missing railcards, merge duplicate delay reasons, normalise the Edinburgh naming, null out arrivals on cancelled journeys, fix overnight durations, remove duplicate transaction IDs, then add the derived fields | `SQL_Pipeline/02_data_cleaning.sql`, `clean_data.ipynb` |
| 4 | ✅ **Validation** | Row count, null checks, price and duration constraints, delay categories, Edinburgh names, cancelled rows | End of `02_data_cleaning.sql`, assertions in `clean_data.ipynb` |
| 5 | 🧱 **Modelling** | Four dimensions and one fact table (star schema), with an integrity check on rows and revenue | `SQL_Pipeline/03_star_schema_dwh.sql` |
| 6 | 🔎 **Analysis** | Twelve queries: revenue by class and type, channel and payment, railcards, reliability, disruption causes, top corridors, station performance, refunds, month-on-month growth | `SQL_Pipeline/04_analytics_queries.sql` |
| 7 | 📈 **Dashboards** | Excel executive dashboard, five-page Power BI report, four-point Tableau story | `1-UK_Train_Rides_Excel_Dashboard.xlsx`, `2-UK_Train_Rides_PowerBI_Dashboard.pbix`, `3-UK_Train_Rides_Tableau_Dashboard.twbx` |
| 8 | 🎤 **Presentation** | 25-slide deck covering problem, data, method, dashboards and recommendations | `UK_National_Rail_Project_Presentation.pptx` |
| 9 | 📝 **Documentation** | This README plus the written project documentation, written from the cleaning problems the Python work exposed | `README.md` |

> The four SQL scripts run in order: staging, cleaning, star schema, then the analytics queries. The cleaning script ends with the row count, delay category, cancelled row and Edinburgh name checks; the star schema script ends with a fact table integrity check on rows and revenue.

---

## 🎯 Roles & Responsibilities

| 👤 Member | 🛠️ Responsibility |
| --- | --- |
| **Youssef Hamdy Mekhael Fared** | 🧭 Team management and coordination, the SQL pipeline (the four scripts in `SQL_Pipeline`), the Excel dashboard, the demand and revenue forecasting model, the closing insights section of the presentation, and the 25-slide deck. |
| **Hassan Mahmoud Hassan Salem Hassan** | 📈 The Tableau story: the four story points and the operational view of delays, routes and refunds. |
| **Bilal Ahmed Abdallah Al Sayed** | 🧹 Data cleaning and preprocessing in Python (`clean_data.ipynb`), and the documentation of the problems the cleaning had to solve. |
| **Ahmed Mahmoud Mohamed Fatouh** | 📊 The Power BI dashboard: star schema design, tables and DAX measures, and the five report pages. |
| **Ahmed Mohamed Abdul Hakim Al Omari** | 📈 The Tableau story: the four story points and the operational view of delays, routes and refunds. |
| **Habiba Eazzat Abdulrahman Mohammed** | 📊 The Power BI dashboard: star schema design, tables and DAX measures, and the five report pages. |

---

## 📊 KPIs

Six headline measures summarise the whole dataset. All six are reproduced on the Excel executive dashboard and on the Power BI Key Insights page, and every one is computed from the cleaned table.

| | KPI | Value |
| --- | --- | --- |
| 💰 | **Total revenue** | **£741,921** |
| 🎫 | **Journeys analysed** | **31,653** |
| ⏱️ | **On-time rate** | **86.8%** (27,481 journeys) |
| ❌ | **Cancellation rate** | **5.9%** (1,880 journeys) |
| ⏳ | **Average delay** | **3.2 minutes** |
| ↩️ | **Refund request rate** | **3.5%** (1,118 requests) |

**Supporting numbers:** First Class is 9.7% of tickets but 20.1% of revenue · 44.5% of tickets are bought on the day of travel · Kings Cross to York brings 24.7% of revenue · two routes into London Euston carry 44.5% of all delay.

---

## 👩‍🏫 Instructor

**ENG/Fatimah Ehab Farouk**

---

## 📂 Project Files

| | File | What it is |
| --- | --- | --- |
| 🚆 | `UK Train Rides/railway.csv` | The raw dataset, 31,653 rows and 18 columns |
| 📖 | `UK Train Rides/railway_data_dictionary.csv` | Field-by-field dictionary for the raw file |
| 🏗️ | `SQL_Pipeline/01_schema_staging.sql` | Staging table and the bulk load from the CSV |
| 🧹 | `SQL_Pipeline/02_data_cleaning.sql` | Every cleaning rule, the derived fields and the validation checks |
| 🧱 | `SQL_Pipeline/03_star_schema_dwh.sql` | The four dimensions, the fact table and the integrity check |
| 🔎 | `SQL_Pipeline/04_analytics_queries.sql` | The twelve analytical queries |
| 🐍 | `clean_data.ipynb` | Python notebook: profiling, cleaning, feature engineering, validation and EDA |
| ✨ | `railway_clean.csv` | The cleaned and enriched table the dashboards read |
| 📗 | `1-UK_Train_Rides_Excel_Dashboard.xlsx` | The Excel executive dashboard |
| 📊 | `2-UK_Train_Rides_PowerBI_Dashboard.pbix` | The Power BI report |
| 📈 | `3-UK_Train_Rides_Tableau_Dashboard.twbx` | The Tableau story |
| 🎤 | `UK_National_Rail_Project_Presentation.pptx` | The 25-slide presentation |
| 📝 | `README.md` | This file |

<div align="center">

[![Google Drive](https://img.shields.io/badge/Open%20the%20project%20folder-Google%20Drive-EA4335?logo=googledrive&logoColor=white)](https://drive.google.com/drive/folders/1qoNuD3rr_7EDMKvdnFQXDez4rmFSRo3l)

</div>

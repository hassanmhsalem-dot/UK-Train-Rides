<div align="center">

## [▶ الموقع الحي · Open the live site](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/)

[![UK National Rail Rides: the live presentation site](site-preview.png)](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/)

The presentation is a live site, not a slide deck: the team's stations from Start to Close, plus a guided SQL playground that runs real queries on the cleaned table.
Everything runs in the browser: the data, the charts and the SQL load with the page, with no install and no server.

</div>

---

<div align="center">

# 🚆 UK National Rail Rides

**DEPI Round 5 · Junior Data Analyst · El Fayoum**

Four months of UK National Rail tickets, one cleaned table, one star schema, three dashboards, and a live presentation site.

[![Open the live site](https://img.shields.io/badge/Open%20the%20live%20site-0B172F?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjEyIDE1IDQwIDM4Ij48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNCIgZmlsbD0iIzBCMTcyRiIvPjxyZWN0IHg9IjEzIiB5PSIxNiIgd2lkdGg9IjM4IiBoZWlnaHQ9IjI2IiByeD0iOCIgZmlsbD0iI0U4OEIxQSIvPjxyZWN0IHg9IjE4IiB5PSIyMiIgd2lkdGg9IjExIiBoZWlnaHQ9IjkiIHJ4PSIyLjUiIGZpbGw9IiMwQjE3MkYiLz48cmVjdCB4PSIzNSIgeT0iMjIiIHdpZHRoPSIxMSIgaGVpZ2h0PSI5IiByeD0iMi41IiBmaWxsPSIjMEIxNzJGIi8%2BPGNpcmNsZSBjeD0iMjMiIGN5PSI0OCIgcj0iNC41IiBmaWxsPSIjN0ZCM0U4Ii8%2BPGNpcmNsZSBjeD0iNDEiIGN5PSI0OCIgcj0iNC41IiBmaWxsPSIjN0ZCM0U4Ii8%2BPC9zdmc%2B)](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/)&nbsp;[![Site source](https://img.shields.io/badge/Site%20source-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/yhmdy4115-ops/uk-rail-sql-playground)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[![Documentation](https://img.shields.io/badge/Documentation%20%C2%B7%20PDF-57606A?style=for-the-badge&logo=adobeacrobatreader&logoColor=white)](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/UK_National_Rail_Project_Documentation.pdf)

![Python](https://img.shields.io/badge/Python-pandas%20%7C%20NumPy-3776AB?logo=python&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL%20Server-T--SQL-CC2927?logo=microsoftsqlserver&logoColor=white)
![Excel](https://img.shields.io/badge/Excel-Executive%20dashboard-217346?logo=microsoftexcel&logoColor=white)
![Power BI](https://img.shields.io/badge/Power%20BI-Interactive%20report-F2C811?logo=powerbi&logoColor=black)
![Tableau](https://img.shields.io/badge/Tableau-Story-E97627?logo=tableau&logoColor=white)

![Journeys](https://img.shields.io/badge/Journeys-31%2C653-0B172F)
![Revenue](https://img.shields.io/badge/Revenue-%C2%A3741%2C921-E88B1A)
![On time](https://img.shields.io/badge/On%20time-86.8%25-1F9D55)
![Cancelled](https://img.shields.io/badge/Cancelled-5.9%25-B23B3B)

**Contents** · [Project Name](#-project-name) · [Project Idea](#-project-idea) · [Team Members](#-team-members) · [Work Plan](#️-work-plan) · [Roles & Responsibilities](#-roles--responsibilities) · [KPIs](#-kpis) · [Instructor](#‍-instructor) · [Project Files](#-project-files)

</div>

---

## 🧭 Project Name

**UK National Rail Rides** — Digital Egypt Pioneers Initiative (DEPI), Round 5, Junior Data Analyst track, El Fayoum.

| | Where it lives |
| --- | --- |
| 🖥️ **Live presentation site** | [yhmdy4115-ops.github.io/uk-rail-sql-playground](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/) |
| 🧩 **Source of the site** | [github.com/yhmdy4115-ops/uk-rail-sql-playground](https://github.com/yhmdy4115-ops/uk-rail-sql-playground) |
| 📦 **This repository** | The data, the SQL pipeline, the notebook, the three dashboards, the documentation and the backup deck |
| 📄 **Written documentation** | [UK_National_Rail_Project_Documentation.pdf](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/UK_National_Rail_Project_Documentation.pdf) |

---

## 💡 Project Idea

### About the Project

UK National Rail Rides is a data analysis project on four months of UK National Rail ticket sales, from 1 January to 30 April 2024. One row is one ticket and one journey: 31,653 rows and 18 columns in the raw file.

The team took that file through one pipeline and kept every row at every stage. Python profiles it and cleans it a second time as an independent check. SQL Server loads it, applies the cleaning rules, builds a star schema of one fact table and four dimensions, and runs twelve analytical queries. The same numbers are then presented three ways: an **Excel** dashboard for the executive summary, a **Power BI** report for interactive analysis, and a **Tableau** story for the operational narrative.

The presentation is a **live site**, not a slide deck. It walks the project in seven stations (Start, Data, Tools, Problems, Handling, Results, Close) and, in the Tools station, opens a guided SQL playground that runs real queries on the cleaned table, with 13 preset questions and the reasoning behind each chart. Every page carries an English headline with an Arabic line under it.

| 🎯 The question | 🔍 What the data says |
| --- | --- |
| Where does the money come from? | First Class is 9.7% of tickets but 20.1% of revenue; Kings Cross to York alone brings 24.7% of it |
| Where does the service break down? | 86.8% of journeys run on time; 4,172 incidents cost 96,753 delay minutes, and 2,486 of those incidents were inside the company's control |
| How do passengers buy? | 44.5% of tickets are bought on the day of travel, at £30.70 against £16 to £19 from a day ahead |

> The site is the presentation the team shows. `UK_National_Rail_Project_Presentation.pptx` is kept in this repository as a backup deck only.

---

## 👥 Team Members

| # | 👤 Member | 🧩 Focus |
| --- | --- | --- |
| 1 | **Youssef Hamdy Mekhael Fared** | SQL pipeline, Excel dashboard, forecasting, live presentation site |
| 2 | **Hassan Mahmoud Hassan Salem Hassan** | Tableau story |
| 3 | **Bilal Ahmed Abdallah Al Sayed** | Python cleaning |
| 4 | **Ahmed Mahmoud Mohamed Fatouh** | Power BI dashboard |
| 5 | **Ahmed Mohamed Abdul Hakim Al Omari** | Tableau story |
| 6 | **Habiba Eazzat Abdulrahman Mohammed** | Power BI dashboard |

---

## 🗺️ Work Plan

The plan below is the sequence the work actually followed, reconstructed from the repository and the deliverables. It is not a pre-agreed schedule.

| # | Phase | What was done | Where it lives |
| --- | --- | --- | --- |
| 1 | 📥 **Data acquisition** | Raw UK rail ticket dataset, 31,653 rows and 18 columns, with its field dictionary | `UK Train Rides/railway.csv`, `UK Train Rides/railway_data_dictionary.csv` |
| 2 | 🏗️ **Staging** | Load the raw CSV into a staging table in SQL Server | `SQL_Pipeline/01_schema_staging.sql` |
| 3 | 🧹 **Cleaning** | Trim and standardise text, fix missing railcards, merge duplicate delay reasons, normalise the Edinburgh naming, null out arrivals on cancelled journeys, fix overnight durations, remove duplicate transaction IDs, then add the derived fields | `SQL_Pipeline/02_data_cleaning.sql`, `clean_data.ipynb` |
| 4 | ✅ **Validation** | Row count, null checks, price and duration constraints, delay categories, Edinburgh names, cancelled rows | End of `02_data_cleaning.sql`, assertions in `clean_data.ipynb` |
| 5 | 🧱 **Modelling** | Four dimensions and one fact table (star schema), with an integrity check on rows and revenue | `SQL_Pipeline/03_star_schema_dwh.sql` |
| 6 | 🔎 **Analysis** | Twelve queries: revenue by class and type, channel and payment, railcards, reliability, disruption causes, top corridors, station performance, refunds, month-on-month growth | `SQL_Pipeline/04_analytics_queries.sql` |
| 7 | 📈 **Dashboards** | Excel executive dashboard, five-page Power BI report, four-point Tableau story | `1-UK_Train_Rides_Excel_Dashboard.xlsx`, `2-UK_Train_Rides_PowerBI_Dashboard.pbix`, `3-UK_Train_Rides_Tableau_Dashboard.twbx` |
| 8 | 🎤 **Presentation site** | The live site: seven stations from Start to Close, plus the guided SQL playground with 13 preset questions | [live site](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/) · [site source](https://github.com/yhmdy4115-ops/uk-rail-sql-playground) |
| 9 | 📝 **Documentation** | The written documentation, this README, and the demo script for the ten-minute talk | `UK_National_Rail_Project_Documentation.pdf`, `README.md` |

> The four SQL scripts run in order: staging, cleaning, star schema, then the analytics queries. The cleaning script ends with the row count, delay category, cancelled row and Edinburgh name checks; the star schema script ends with a fact table integrity check on rows and revenue.

---

## 🎯 Roles & Responsibilities

| 👤 Member | 🛠️ Responsibility |
| --- | --- |
| **Youssef Hamdy Mekhael Fared** | 🧭 Team management and coordination, the SQL pipeline (the four scripts in `SQL_Pipeline`), the Excel dashboard, the demand and revenue forecasting model, the closing insights of the presentation, and the live presentation site. |
| **Hassan Mahmoud Hassan Salem Hassan** | 📈 The Tableau story: the four story points and the operational view of delays, routes and refunds. |
| **Bilal Ahmed Abdallah Al Sayed** | 🧹 Data cleaning and preprocessing in Python (`clean_data.ipynb`), and the documentation of the problems the cleaning had to solve. |
| **Ahmed Mahmoud Mohamed Fatouh** | 📊 The Power BI dashboard: star schema design, tables and DAX measures, and the five report pages. |
| **Ahmed Mohamed Abdul Hakim Al Omari** | 📈 The Tableau story: the four story points and the operational view of delays, routes and refunds. |
| **Habiba Eazzat Abdulrahman Mohammed** | 📊 The Power BI dashboard: star schema design, tables and DAX measures, and the five report pages. |

---

## 📊 KPIs

Six headline measures summarise the whole dataset. All six are reproduced on the Excel executive dashboard, on the Power BI Key Insights page and on the live site, and every one is computed from the cleaned table.

| | KPI | Value |
| --- | --- | --- |
| 💰 | **Total revenue** | **£741,921** |
| 🎫 | **Journeys analysed** | **31,653** |
| ⏱️ | **On-time rate** | **86.8%** (27,481 journeys) |
| ❌ | **Cancellation rate** | **5.9%** (1,880 journeys) |
| ⏳ | **Average delay** | **3.2 minutes** per journey that ran (42.2 minutes on a delayed journey) |
| ↩️ | **Refund request rate** | **3.5%** (1,118 requests) |

**Where the delay minutes go.** 96,753 delay minutes across 4,172 incidents. 2,486 of those incidents, 59.6%, were inside the company's control:

| Cause | Delay minutes |
| --- | ---: |
| 🌧️ Weather | 40,642 |
| 🚦 Signals | 23,367 |
| 👷 Staffing | 18,169 |
| 🔧 Technical | 11,761 |
| 🚗 Traffic | 2,814 |
| | **96,753** |

**Supporting numbers:** First Class is 9.7% of tickets but 20.1% of revenue · Kings Cross to York brings 24.7% of revenue · 44.5% of tickets are bought on the day of travel, at £30.70 against £16 to £19 from a day ahead.

---

## 👩‍🏫 Instructor

| | |
| --- | --- |
| 👩‍🏫 **Instructor** | **ENG / Fatimah Ehab Farouk** |
| 🎓 **Programme** | Digital Egypt Pioneers Initiative (DEPI) · Round 5 · Junior Data Analyst · El Fayoum |

---

## 📂 Project Files

| | File | What it is |
| --- | --- | --- |
| 🖥️ | [Live presentation site](https://yhmdy4115-ops.github.io/uk-rail-sql-playground/) | The presentation: seven stations and a guided SQL playground on the cleaned data |
| 🧩 | [Site source code](https://github.com/yhmdy4115-ops/uk-rail-sql-playground) | The site itself, with its SQLite copy of the cleaned table and the 13 presets |
| 📄 | [`UK_National_Rail_Project_Documentation.pdf`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/UK_National_Rail_Project_Documentation.pdf) | The written documentation, 32 pages |
| 🚆 | [`Raw_Data/railway.csv`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Raw_Data/railway.csv) | The raw dataset, 31,653 rows and 18 columns |
| 📖 | [`Raw_Data/railway_data_dictionary.csv`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Raw_Data/railway_data_dictionary.csv) | Field-by-field dictionary for the raw file |
| 🏗️ | [`SQL/01_schema_staging.sql`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/SQL/01_schema_staging.sql) | Staging table and the bulk load from the CSV |
| 🧹 | [`SQL/02_data_cleaning.sql`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/SQL/02_data_cleaning.sql) | Every cleaning rule, the derived fields and the validation checks |
| 🧱 | [`SQL/03_star_schema_dwh.sql`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/SQL/03_star_schema_dwh.sql) | The four dimensions, the fact table and the integrity check |
| 🔎 | [`SQL/04_analytics_queries.sql`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/SQL/04_analytics_queries.sql) | The twelve analytical queries |
| 🐍 | [`Cleaned_Data/clean_data.ipynb`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Cleaned_Data/clean_data.ipynb) | Python notebook: profiling, cleaning, feature engineering, validation and EDA |
| ✨ | [`Cleaned_Data/railway_clean.csv`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Cleaned_Data/railway_clean.csv) | The cleaned and enriched table the dashboards read |
| 📗 | [`Excel/1-UK_Train_Rides_Excel_Dashboard.xlsx`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Excel/1-UK_Train_Rides_Excel_Dashboard.xlsx) | The Excel executive dashboard |
| 📊 | [`Power_BI/2-UK_Train_Rides_PowerBI_Dashboard.pbix`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Power_BI/2-UK_Train_Rides_PowerBI_Dashboard.pbix) | The Power BI report |
| 📈 | [`Tableau/3-UK_Train_Rides_Tableau_Dashboard.twbx`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/Tableau/3-UK_Train_Rides_Tableau_Dashboard.twbx) | The Tableau story |
| 🧭 | [`UK_National_Rail_Star_Schema_ERD.drawio`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/UK_National_Rail_Star_Schema_ERD.drawio) | The star schema as an editable diagram |
| 🎤 | [`UK_National_Rail_Project_Presentation.pptx`](https://github.com/hassanmhsalem-dot/UK-Train-Rides/blob/main/UK_National_Rail_Project_Presentation.pptx) | The backup deck. The live site is the presentation |
| 📝 | `README.md` | This file |

<div align="center">

[![Google Drive](https://img.shields.io/badge/Open%20the%20project%20folder-Google%20Drive-EA4335?logo=googledrive&logoColor=white)](https://drive.google.com/drive/folders/1qoNuD3rr_7EDMKvdnFQXDez4rmFSRo3l)

</div>

# 12 — Power BI Remote MySQL ODBC Setup Guide

> **Who this guide is for:** The Power BI developer building **BI visuals** on Windows in the shared repository (`DialectGo-BI-Finals`) while a separate **MacBook host** runs the MySQL database (`dialectgo_bi`), Express API (`:5001`), and Web UI (`:5173`).
>
> **Important:** You do **NOT** need to install MySQL Server, MySQL Workbench, or Node.js on your Windows laptop to import data and build Power BI visuals. You only need **Power BI Desktop**, the **64-bit MySQL Connector/ODBC driver**, and Git.
>
> *(Note: If you ever want to run an independent local MySQL copy on Windows with Workbench instead, see `docs/DialectGo-BI-Windows-Setup.pdf` or [06 — Windows & Power BI Setup](./06-setup-windows-powerbi.md).)*

---

## How Collaboration Works in This Setup

| Role | Machine | What Runs Here | Git Ownership |
| :--- | :--- | :--- | :--- |
| **Web UI & Database Host** | MacBook | MySQL (`dialectgo_bi` on port `3306`), Express API (`api/`), React Web UI (`web/`) | `api/`, `web/`, `database/` |
| **Power BI Developer (You)** | Windows PC | Power BI Desktop + 64-bit MySQL ODBC System DSN (`DialectGo_BI`) | `powerbi/*.pbix`, theme JSON, BI screenshots/exports |

Because Power BI Desktop uses **Import mode**, once you import the tables/columns from the Mac's MySQL server and save your `.pbix` file, **all data is cached inside the `.pbix` file itself**.
- When you are **on the same Wi-Fi / mobile hotspot** as the MacBook (or connected via a TCP tunnel), clicking **Home ➔ Refresh** pulls fresh rows directly from the Mac's live MySQL database.
- When you are **at home offline**, you can still open the saved `.pbix` file and build Star Schema relationships, DAX measures, and visuals without any MySQL connection at all.

---

## Part 1 — Database Host Checklist (Done on macOS Before Connecting)

Before your Windows laptop can reach `dialectgo_bi`, confirm with the database host that these 5 items are ready:

1. **Both laptops are on the same network** (a **Phone Mobile Hotspot** is strongly recommended for school/campus presentations because school Wi-Fi often blocks device-to-device traffic via AP/client isolation).
2. **Mac MySQL listens on all interfaces (`bind-address = 0.0.0.0`)** in `my.cnf` and MySQL has been restarted.
3. **macOS Firewall allows `mysqld`** (or is configured per [05 — MacBook Setup](./05-setup-macos.md)) on port `3306`.
4. **Read-only MySQL user exists for Power BI:**
   ```sql
   SELECT user, host FROM mysql.user WHERE user = 'powerbi_reader';
   ```
   It should have `host = '%'` and `SELECT` privileges on `dialectgo_bi.*`. (Ask the Mac host for the `powerbi_reader` password.)
5. **Mac IP address is shared with you:**
   The Mac host runs `ipconfig getifaddr en0` in Terminal and sends you the IP (for example, `172.20.10.2` or `192.168.1.45`).

---

## Part 2 — Windows Setup (One-Time Only)

### Step 1: Clone or Pull the Shared Repository

If you haven't cloned yet:
```powershell
git clone https://github.com/garu10/DialectGo-BI-Finals.git
cd DialectGo-BI-Finals
```

If you already cloned earlier, pull the latest changes first:
```powershell
cd DialectGo-BI-Finals
git pull origin main
```

---

### Step 2: Install 64-Bit Power BI Desktop

1. Confirm your Windows OS and Power BI Desktop are **64-bit (x64)** (recommended: install from the **Microsoft Store** so it auto-updates cleanly, or via the 64-bit `.exe` installer `PBIDesktopSetup_x64.exe`).
2. Avoid mixing 32-bit Power BI with a 64-bit ODBC driver — both must be **64-bit**.

---

### Step 3: Install 64-Bit MySQL Connector/ODBC

1. Download **MySQL Connector/ODBC (Windows x86, 64-bit MSI Installer)** from the official MySQL site (`https://dev.mysql.com/downloads/connector/odbc/` — choose the 8.4 LTS or latest 8.x/9.x **64-bit** MSI).
   - If the installer asks for a C++ runtime prerequisite, install the **Microsoft Visual C++ Redistributable x64** (`vc_redist.x64.exe`) first, then re-run the ODBC MSI.
2. Run the MSI installer with default options (**Typical** / **Complete**).

---

### Step 4: Verify Network Reachability to the MacBook

Open **PowerShell** on Windows and test TCP port `3306` using the Mac's current IP address (`<MAC_IP>`):

```powershell
Test-NetConnection -ComputerName <MAC_IP> -Port 3306
```

Look for:
```text
TcpTestSucceeded : True
```

> If `TcpTestSucceeded : False`, **stop here** and troubleshoot the network before touching Power BI:
> - Switch both laptops onto a phone hotspot (school/public Wi-Fi often has client isolation).
> - Verify the Mac IP hasn't changed (`ipconfig getifaddr en0`).
> - Confirm MySQL on Mac is running, `bind-address = 0.0.0.0`, and macOS Firewall allows `mysqld`.

---

### Step 5: Create the `DialectGo_BI` System DSN (No Workbench Needed)

Using a **System DSN** named `DialectGo_BI` lets you swap the Mac's IP address in one place later without breaking your Power BI `.pbix` queries.

1. Press the **Windows key**, search for **ODBC Data Sources (64-bit)**, and open it. *(Make sure it says **64-bit**, not 32-bit.)*
2. Click the **System DSN** tab ➔ click **Add...**
3. Select **MySQL ODBC 8.4 Unicode Driver** (or **MySQL ODBC 9.x Unicode Driver**, whichever Unicode version you installed — **always pick Unicode**, not ANSI) ➔ click **Finish**.
4. Fill in the main connection fields:
   - **Data Source Name:** `DialectGo_BI`
   - **Description:** `DialectGo MySQL BI Feed`
   - **TCP/IP Server:** `<MAC_IP>` (e.g., `172.20.10.2`)
   - **Port:** `3306`
   - **User:** `powerbi_reader`
   - **Password:** `<powerbi_reader_password>`
5. **Important for MySQL 8.x / 9.x `caching_sha2_password`:**
   - Click **Details >>** at the bottom of the dialog.
   - Open the **SSL** tab (and/or **Connection** tab depending on driver version):
     - Set **SSL Mode** to `PREFERRED` (or `DISABLED` if not using SSL on local LAN) **AND**
     - Check **Get Server Public Key** (so `caching_sha2_password` authentication succeeds even over non-TLS LAN connections).
6. Click **Test** ➔ you should see **Connection Successful**.
7. Now select **Database:** `dialectgo_bi` from the dropdown ➔ click **Test** again ➔ click **OK**.

---

## Part 3 — Importing Data Automatically into Power BI Desktop

You have **three ways** to control exactly what tables and columns are imported, and every method updates **automatically** whenever you click **Refresh** later.

### Method A (Recommended for Beginners): Import via DSN + Pick Specific Columns in Power Query

This is the easiest visual workflow and automatically replays your column selection on every future refresh.

1. Open **Power BI Desktop** ➔ click **Get data** ➔ **More...**
2. Search for **ODBC** ➔ select **ODBC** ➔ click **Connect**.
3. Under **Data source name (DSN)**, select **`DialectGo_BI`**.
   - Leave *Advanced options* collapsed for Method A, or see **Method B** below if you want to pass a SQL query directly.
4. Click **OK**.
5. If prompted for credentials:
   - Choose **Database** on the left sidebar (or **Default or Custom** if DSN already stores them) ➔ enter `powerbi_reader` + password ➔ click **Connect**.
   - If asked about encryption support, click **OK** to continue with standard connection.
   - If prompted for **Privacy Levels**, set `DialectGo_BI` to **Organizational**.
6. In the **Navigator** window, expand `dialectgo_bi` and check **ONLY the 6 scoped tables** (ignore any other legacy tables if present):
   - `languages`
   - `profiles`
   - `dictionary_entries`
   - `dictionary_translations`
   - `dialect_corpus`
   - `dialect_submissions`
7. Click **Transform Data** *(do NOT click Load yet — clicking Load pulls sensitive or unnecessary columns like `password_hash` and `email`)*.

#### How to Import Only Specific Columns Automatically (Power Query)

Every step you click in **Power Query Editor** is saved as M code inside your `.pbix` file. Next time you click **Home ➔ Refresh**, Power BI automatically fetches and keeps only those exact columns:

1. In **Power Query Editor**, select a table on the left (e.g., `profiles`).
2. Go to **Home** ➔ **Choose Columns** ➔ **Choose Columns...**
3. **Uncheck** columns you do NOT want in Power BI:
   - Example on **`profiles`**: **uncheck** `email`, `password_hash`, `updated_at`, and keep only `id`, `username`, `first_name`, `last_name`, `province`, `city`, `role`, `is_disabled`, `streak_count`, `last_active_at`, `created_at` (or follow [08 — Power BI Tables & ETL](./08-powerbi-tables-and-etl.md)).
   - Example on **`dictionary_entries`**: uncheck any columns your visuals don't need, or keep `id`, `language_id`, `word_term`, `part_of_speech`, `definition`, `example_usage`, `origin`, `created_at`.
   - Same idea for any other table (`dialect_corpus`, `dialect_submissions`, `dictionary_translations`, `languages`).
4. Click **OK**. Notice a `Removed Other Columns` step appears in **Applied Steps** on the right — that guarantees only your chosen columns ever enter the Power BI model!
5. Rename and type-check columns as needed per [08 — Power BI Tables & ETL](./08-powerbi-tables-and-etl.md), then click **Home ➔ Close & Apply**.

---

### Method B (Fastest & Leanest Network Traffic): Import Specific Columns Using an ODBC SQL Query

If you want MySQL itself to send **only specific columns** (or pre-joined columns) across the network on every automatic refresh:

1. In Power BI Desktop, go to **Get data** ➔ **ODBC** ➔ select **Data source name (DSN): `DialectGo_BI`**.
2. Click **Advanced options** to expand it.
3. In **SQL statement (optional)**, write a `SELECT` query with only the exact columns you want. For example:
   ```sql
   SELECT
     de.id AS entry_id,
     de.word_term,
     de.part_of_speech,
     l.name AS language_name,
     de.created_at
   FROM dialectgo_bi.dictionary_entries de
   LEFT JOIN dialectgo_bi.languages l
     ON l.id = de.language_id;
   ```
   Or for a single table with selected columns only:
   ```sql
   SELECT
     id,
     username,
     first_name,
     last_name,
     province,
     city,
     role,
     is_disabled,
     streak_count,
     created_at
   FROM dialectgo_bi.profiles;
   ```
4. Click **OK** ➔ click **Load** (or **Transform Data** if you still want Power Query cleaning steps).
5. You can repeat this (`Get data ➔ ODBC`) once per custom query/table. Whenever you click **Refresh**, Power BI executes that exact `SELECT` automatically.

---

### Method C (Reusable M Script Without Clicking Around)

If you want to drop a clean query straight into **Power Query Editor ➔ New Source ➔ Blank Query ➔ Advanced Editor**, use:

```powerquery
let
    Source = Odbc.Query(
        "dsn=DialectGo_BI",
        "SELECT id, language_id, word_term, part_of_speech, definition, created_at FROM dialectgo_bi.dictionary_entries"
    )
in
    Source
```

Or to browse all tables from the DSN in one base query (see [06 — Windows & Power BI Setup](./06-setup-windows-powerbi.md)):

```powerquery
let
    Source = Odbc.DataSource("dsn=DialectGo_BI", [HierarchicalNavigation=true]),
    dialectgo_bi_Database = Source{[Name="dialectgo_bi",Kind="Database"]}[Data]
in
    dialectgo_bi_Database
```

---

## Part 4 — Recommended Power BI Desktop Settings (One-Time)

In Power BI Desktop, go to **File ➔ Options and settings ➔ Options**:

1. **Current File ➔ Data Load:**
   - Uncheck **Auto date/time** *(we build an explicit `DimDate` table in [09 — Data Model & DAX](./09-powerbi-data-model-and-dax.md))*.
   - Keep **Detect column types and headers** and **Import relationships** checked if helpful, or review all relationships manually after loading.
2. **Current File ➔ Regional Settings:**
   - Set **Locale for import** to **English (United States)** so ISO timestamps (`YYYY-MM-DD HH:MM:SS`) parse consistently.
3. **Global ➔ Security:**
   - Under **Native Database Queries**, uncheck *"Require user approval for new native database queries"* only if you get tired of clicking Run on Method B/C SQL queries (optional).

---

## Part 5 — How Auto-Refresh & Working Offline From Home Work

### 1. Working Offline at Home (No Connection to Mac Needed)
- Once you complete **Part 3** while connected to the MacBook and save **`powerbi/DialectGo_BI.pbix`**, all imported rows are stored inside that `.pbix` file.
- At home, you do **not** need the MacBook to be online. Just open `powerbi/DialectGo_BI.pbix` in Power BI Desktop and continue building DAX measures, relationships, tooltips, and charts.
- **Just do NOT click Refresh while offline**, or Power BI will say the MySQL server is unreachable.

### 2. Refreshing Automatically When Connected Again (Different IP / Hotspot / Demo Day)
When you meet up again (or switch Wi-Fi/hotspot) and the Mac's IP changes:
1. You do **NOT** need to edit anything inside Power BI Desktop!
2. Open **ODBC Data Sources (64-bit)** ➔ **System DSN** ➔ select **`DialectGo_BI`** ➔ click **Configure...**
3. Update **TCP/IP Server** to the Mac's new IP ➔ click **Test** ➔ **OK**.
4. In Power BI Desktop, click **Home ➔ Refresh**. Every table, chosen column, SQL query, DAX measure, and visual updates automatically in a few seconds!

### 3. Optional: Refreshing Live From Home Over the Internet (Tailscale / Tunnel)
If you ever need live rows from the Mac while working from separate houses without meeting up:
1. Both you and the Mac host install **Tailscale** (free private mesh VPN) and sign into a shared tailnet (or the Mac host shares a node).
2. In **ODBC Data Sources (64-bit) ➔ `DialectGo_BI`**, set **TCP/IP Server** to the Mac's Tailscale IP (`100.x.y.z`).
3. Now **Home ➔ Refresh** works directly from your house whenever the MacBook is awake and running MySQL.

---

## Part 6 — Git Workflow for `.pbix` Collaboration (Avoid Binary Merge Conflicts!)

`.pbix` files are binary ZIP archives, so Git **cannot** merge two simultaneous edits to the same `.pbix` file. Follow this simple team rule:

1. **Only the Power BI developer edits `powerbi/DialectGo_BI.pbix`.** The Mac host edits only `api/`, `web/`, and `database/`.
2. **Always pull before you start and before you push:**
   ```powershell
   git pull origin main
   ```
3. **Save your work in `powerbi/DialectGo_BI.pbix`**, then commit and push cleanly:
   ```powershell
   git add powerbi/
   git commit -m "feat(powerbi): add star schema and overview visuals"
   git push origin main
   ```
4. **Never commit secrets or local `.env` files** (`.gitignore` already blocks `.env`).

---

## Part 7 — Common Errors & Quick Fixes

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `Test-NetConnection` shows `TcpTestSucceeded : False` | Different network, Wi-Fi AP isolation, Mac firewall, or MySQL not listening on `0.0.0.0` | Connect both laptops to a phone hotspot; Mac host checks `ipconfig getifaddr en0`, `bind-address = 0.0.0.0`, and macOS Firewall for `mysqld`. |
| `Authentication plugin 'caching_sha2_password' requires secure connection` / RSA key error | ODBC driver doesn't have TLS or public key retrieval enabled | In **ODBC Data Sources (64-bit)** ➔ `DialectGo_BI` ➔ **Details >>** ➔ **SSL** tab, set **SSL Mode** = `PREFERRED` and check **Get Server Public Key**. |
| `DataSource.Error: ODBC: The specified DSN contains an architecture mismatch` | Installed 32-bit ODBC driver instead of 64-bit (or 32-bit Power BI) | Install **64-bit** MySQL Connector/ODBC and configure the DSN in **ODBC Data Sources (64-bit)**; verify Power BI Desktop is 64-bit. |
| Power BI Navigator only shows empty schema or permission error | Wrong DB user or missing `SELECT` grant | Verify ODBC uses `powerbi_reader` and Mac host ran `GRANT SELECT ON dialectgo_bi.* TO 'powerbi_reader'@'%'; FLUSH PRIVILEGES;`. |
| `VCRUNTIME140_1.dll was not found` during ODBC install | Missing Microsoft Visual C++ 2015–2022 Redistributable (x64) | Install `vc_redist.x64.exe` from Microsoft, then re-run the MySQL Connector/ODBC 64-bit installer. |
| A column you didn't want (`password_hash`, `email`) appeared in Power BI | Clicked **Load** instead of **Transform Data** | Go to **Home ➔ Transform data** ➔ select `profiles` ➔ **Home ➔ Choose Columns** ➔ uncheck `email` and `password_hash` ➔ **Close & Apply**. |

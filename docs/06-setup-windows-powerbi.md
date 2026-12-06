# 06 — Setup Guide: Windows Laptop (Power BI Desktop + MySQL ODBC)

The Windows laptop is the **analytics workstation**. It does not run the Web UI or MySQL. It reads the Mac's MySQL over the LAN.

```mermaid
flowchart LR
    subgraph WIN["Windows"]
        PBI["Power BI Desktop"] --> DSN["System DSN: DialectGo_BI<br/>MySQL ODBC 8.4 Unicode Driver (64-bit)"]
    end
    DSN -- "TCP 3306 · powerbi_reader (SELECT only)" --> MAC[("Mac: MySQL 8.4<br/>dialectgo_bi")]
```

---

## 1. Install

| Software | Notes |
| :--- | :--- |
| **Power BI Desktop (64-bit)** | Install from the Microsoft Store (auto-updates). Signing in is needed only to publish. |
| **Microsoft Visual C++ Redistributable 2015–2022 (x64)** | Required by the MySQL ODBC driver |
| **MySQL Connector/ODBC 8.4 (Windows x86, 64-bit MSI)** | https://dev.mysql.com/downloads/connector/odbc/. It must be **64-bit** to match Power BI. |
| *(Optional)* MySQL Workbench | Lets you browse the Mac database from Windows for debugging |
| *(Optional)* MySQL Connector/NET 8.0.x | Only for the alternative native "MySQL database" connector (§ 5) |

---

## 2. Network Check (Do This First)

Connect both laptops to the **same hotspot or router**. Get the Mac IP (`ipconfig getifaddr en0` on the Mac), then in **PowerShell**:

```powershell
Test-NetConnection 192.168.1.53 -Port 3306
# Expect: TcpTestSucceeded : True
```

If it returns `False`, the problem is on the Mac side (bind-address or firewall) or the network (client isolation). See [05-setup-macos.md § 3](./05-setup-macos.md#3-allow-lan-connections-required-for-the-windows-power-bi-laptop) and the troubleshooting table below. Fix this before touching Power BI.

---

## 3. Create the ODBC System DSN

1. Press Start, type **"ODBC Data Sources (64-bit)"**, and open it.
2. Go to the **System DSN** tab, click **Add…**, choose **MySQL ODBC 8.4 Unicode Driver**, and click **Finish**.
3. Fill in:

   | Field | Value |
   | :--- | :--- |
   | Data Source Name | `DialectGo_BI` |
   | Description | DialectGo BI MySQL on MacBook |
   | TCP/IP Server | `<Mac LAN IP>` (e.g. `192.168.1.53`) |
   | Port | `3306` |
   | User | `powerbi_reader` |
   | Password | *(from `database/02_users.sql`)* |
   | Database | `dialectgo_bi` (the dropdown fills after the credentials are correct) |

4. Click **Details >>**:
   - *Connection* tab: tick **Enable automatic reconnect**.
   - *SSL* tab: SSL Mode = `PREFERRED`.
   - If you get the error *"Authentication requires secure connection"*, tick **Get Server Public Key** (an authentication option for `caching_sha2_password`). Alternatively, keep SSL Mode `PREFERRED`/`REQUIRED`.
5. Click **Test**. You should see "Connection successful". Then click **OK**.

> [!TIP]
> **Why a DSN?** When the Mac's IP changes (new hotspot, presentation venue), you only edit the **TCP/IP Server** in the DSN. The `.pbix` file and all Power Query steps keep working unchanged.

---

## 4. Connect Power BI Desktop

1. Open Power BI Desktop and save a new file as `powerbi/DialectGo_BI.pbix`. The repository is cloned on Windows too, or sync the folder with OneDrive or Google Drive.
2. Go to **File ➔ Options and settings ➔ Options**:
   - *Current file ➔ Regional settings*: Locale = **English (Philippines)**.
   - *Current file ➔ Data load*: untick **Auto date/time** (we use our own `DimDate`).
   - *Current file ➔ Data load*: untick **Autodetect new relationships after data is loaded** (we define relationships by hand).
3. Go to **Home ➔ Get data ➔ More… ➔ Other ➔ ODBC ➔ Connect**.
4. Data source name: **`DialectGo_BI`**. Leave Advanced options empty and click **OK**.
5. Credentials: choose **Database** and enter `powerbi_reader` with its password. Choose **Default or Custom** if the password is already saved in the DSN.
6. In the Navigator, expand `ODBC ➔ dialectgo_bi` and tick the **6 tables**:
   `languages`, `profiles`, `dictionary_entries`, `dictionary_translations`, `dialect_corpus`, `dialect_submissions`.
7. Click **Transform Data** (not *Load*). Continue with [08-powerbi-tables-and-etl.md](./08-powerbi-tables-and-etl.md).
8. Go to **Home ➔ Data source settings ➔ Edit Permissions** and set Privacy Level = **Organizational**. All queries come from the same source, so merges will not be blocked by the privacy firewall.

The generated source step looks like this:

```m
Source = Odbc.DataSource("dsn=DialectGo_BI", [HierarchicalNavigation = true]),
dialectgo_bi_Database = Source{[Name = "dialectgo_bi", Kind = "Database"]}[Data],
translation_history_Table = dialectgo_bi_Database{[Name = "translation_history", Kind = "Table"]}[Data]
```

---

## 5. Alternative: Native MySQL Connector

Use this only if ODBC is not possible. The brief accepts "database connector **or** ODBC".

1. Install **MySQL Connector/NET 8.0.x** and restart Power BI.
2. Go to **Get data ➔ Database ➔ MySQL database**. Server: `192.168.1.53:3306`. Database: `dialectgo_bi`. Credentials: **Database** → `powerbi_reader`.
3. Create a text **parameter** `MacHost` (**Home ➔ Manage parameters**) and use it in each `Source` step, so an IP change is a single edit:

   ```m
   Source = MySQL.Database(MacHost & ":3306", "dialectgo_bi", [ReturnSingleDatabase = true])
   ```

> [!WARNING]
> Some newer Connector/NET builds are not detected by Power BI and cause the error "MySQL provider not installed". If you see this error, go back to the **ODBC** method. ODBC is this project's primary path.

---

## 6. Refresh Routine

- **Import mode**: Power BI keeps a snapshot. After entering data in the Web UI, click **Home ➔ Refresh**.
- A full refresh of the ~28k-row subset takes only a few seconds on a LAN.
- If refresh fails midway, open **Transform data** and look for the first query with a red error icon. It is usually a type change hitting an unexpected value (see [08 § 6](./08-powerbi-tables-and-etl.md#6-etl-quality-checklist)).

---

## 7. Publishing (Optional, for the Web UI Embed)

1. Sign in to Power BI Desktop (top right) with your **school Microsoft 365 account**.
2. Go to **Home ➔ Publish ➔ My workspace**.
3. In Power BI Service, open the report and go to **File ➔ Embed report ➔ Website or portal**. Copy the URL into the Mac's `web/.env` as `VITE_POWERBI_EMBED_URL`.
4. Re-publish (**Publish ➔ Replace**) after your final refresh on the day of the presentation.

> [!IMPORTANT]
> Power BI **Service** cannot reach the Mac's private MySQL by itself. The embedded report shows the **last published snapshot**. The **live** Web UI → MySQL → Refresh demonstration is always done in **Power BI Desktop**. Scheduled cloud refresh would need an *On-premises data gateway* on this Windows laptop. That is optional and not needed for the rubric.
>
> Viewers of a secure embed must sign in to Power BI. If your school tenant blocks embedding or licensing, show the report in Desktop and keep the Web UI's Power BI page with screenshots or the "not configured" state. *Publish to web* (public) is possible only if the tenant allows it, and only because PII columns are removed in ETL.

---

## 8. Troubleshooting (Windows)

| Symptom | Likely cause | Fix |
| :--- | :--- | :--- |
| `Test-NetConnection` False | Mac bind-address/firewall, different networks, or client isolation | Mac § 3. Use a phone hotspot. |
| DSN test: `Access denied for user 'powerbi_reader'@'192.168.x.x'` | User host mismatch or wrong password | On the Mac: `SELECT user,host FROM mysql.user;`. The user must be `'powerbi_reader'@'%'` (or your subnet). |
| `Authentication requires secure connection` | `caching_sha2_password` without SSL or RSA | Tick **Get Server Public Key**, or SSL Mode `PREFERRED` |
| Driver not listed in Power BI or DSN | 32-bit driver or DSN | Install the **64-bit** MSI. Use the **64-bit** ODBC administrator. |
| `Formula.Firewall: Query … references other queries` | Privacy levels | Set all sources to **Organizational**, or File ➔ Options ➔ Privacy ➔ *Combine data according to each file's privacy level settings* |
| Refresh worked yesterday, fails today | Mac IP changed | Update the DSN's TCP/IP Server |
| Dates shift by 8 hours | Timezone mismatch | Export stores Manila local time, and MySQL `default-time-zone='+08:00'` ([05 § 3](./05-setup-macos.md#3-allow-lan-connections-required-for-the-windows-power-bi-laptop)) |


# PharmaDali BI — Project Setup Guide

This guide walks through setting up and running **PharmaDali BI** locally from scratch.

---

## 1. Prerequisites

Make sure the following tools are installed and available in your `PATH`:

| Tool | Minimum Version | Notes |
| :--- | :--- | :--- |
| **PHP** | 8.2+ | Recommended via [Laravel Herd](https://herd.laravel.com/), XAMPP, or Laragon |
| **Composer** | 2.x | PHP dependency manager |
| **Node.js & npm** | Node 20+ / npm 10+ | For Vite, Vue 3, and TypeScript builds |
| **MySQL** | 8.0+ (or MariaDB 10.6+) | Primary application database |
| **Git** | Any recent version | For cloning the repository |

Verify your environment in a terminal:

```bash
php -v
composer -V
node -v
npm -v
```

---

## 2. Clone the Repository

```bash
git clone https://github.com/Jamexuu/PharmaDali-BI-Finals.git
cd PharmaDali-BI-Finals
```

---

## 3. Install Dependencies

Install PHP and JavaScript packages:

```bash
composer install
npm install
```

---

## 4. Configure Environment Variables

Copy the example environment file and generate an application key:

```bash
cp .env.example .env
php artisan key:generate
```

> **Windows PowerShell:** use `Copy-Item .env.example .env` instead of `cp` if needed.

Open `.env` and configure your MySQL connection settings:

```dotenv
APP_NAME="PharmaDali BI"
APP_URL=http://127.0.0.1:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=pharmadali_bi
DB_USERNAME=root
DB_PASSWORD=your_mysql_password
```

---

## 5. Create Database, Migrate, and Seed

1. Create an empty MySQL database named `pharmadali_bi`:

   ```sql
   CREATE DATABASE pharmadali_bi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Run all database migrations and seeders:

   ```bash
   php artisan migrate --seed
   ```

   This creates:
   - `users` (with unique `admin_id` column), `sessions`, `cache`, `jobs`, `password_reset_tokens`
   - `medicines` and `medicine_batches`
   - Default admin accounts and 18 sample pharmacy medicines with multi-batch expiry dates

### Default Seeded Admin Credentials

Login uses the **`ADM-****-*`** Admin ID format (case-insensitive on input, normalized to uppercase):

| Name | Admin ID | Password |
| :--- | :--- | :--- |
| PharmaDali Admin | `ADM-0001-A` | `admin123` |
| Maria Santos | `ADM-0002-B` | `pharma123` |

> To reset and re-seed the database cleanly at any time:
>
> ```bash
> php artisan migrate:fresh --seed
> ```

---

## 6. Run the Development Servers

Choose any of the following options:

### Option A — Windows One-Click Script
Double-click `run.bat` or run it from a terminal:

```bat
run.bat
```

This starts both the Laravel server (`http://127.0.0.1:8000`) and the Vite dev server concurrently.

### Option B — Composer Dev Script
```bash
composer run dev
```

### Option C — Manual (Two Terminals)
Terminal 1 (Laravel backend):
```bash
php artisan serve --host=127.0.0.1 --port=8000
```

Terminal 2 (Vite frontend):
```bash
npm run dev
```

Open **http://127.0.0.1:8000** in your browser and log in with one of the seeded Admin IDs above.

---

## 7. Production Build & Quality Checks

### Frontend Type-Check, Lint, and Build
```bash
npx vue-tsc --noEmit
npm run lint
npm run build
```

### Backend Automated Tests
PHPUnit runs against an in-memory SQLite database configured in `phpunit.xml` (it will not touch your MySQL data):

```bash
php artisan test
```

Run specific feature suites:
```bash
php artisan test tests/Feature/Auth/AuthenticationTest.php tests/Feature/InventoryTest.php tests/Feature/DashboardTest.php
```

---

## 8. Troubleshooting

- **`php` or `composer` not recognized:** Make sure your PHP binary directory (e.g., Herd `C:\Users\<user>\.config\herd\bin` or XAMPP `C:\xampp\php`) is added to your system `PATH`.
- **Database connection refused (`SQLSTATE[HY000] [2002]`):** Confirm your MySQL service is running on `127.0.0.1:3306` and that `DB_USERNAME`, `DB_PASSWORD`, and `DB_DATABASE` in `.env` are accurate.
- **Blank page or stale assets after `npm run build`:** If Vite is not running, remove any leftover `public/hot` file so Laravel serves the compiled assets from `public/build/`.
- **Cached config/routes out of date:** Run `php artisan optimize:clear`.

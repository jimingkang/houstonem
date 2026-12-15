# Deploying to GoDaddy cPanel hosting (MySQL)

cPanel hosting offers MySQL but not PostgreSQL. The server uses MySQL when the
`DB_HOST`/`DB_NAME`/`DB_USER`/`DB_PASSWORD` variables are set (or `DATABASE_URL`
starts with `mysql://`), and creates every table it needs on startup.

What you need: a cPanel plan whose cPanel home page has **Setup Node.js App**
(under Software), with Node.js **22 or newer** in its version list. Without that tool
the plan cannot run Node.js, and the site needs a VPS instead.

## 1. Export the data from PostgreSQL (on the Mac)

In the project folder, with your local PostgreSQL running:

```sh
npm install
npm run db:export-mysql -- \
  --from postgres://ithoustonem:ithoustonem@localhost:5432/ithoustonem \
  --schema houstonem_demo --out houstonem-mysql.sql
gzip -k houstonem-mysql.sql      # phpMyAdmin also accepts houstonem-mysql.sql.gz
```

The file creates the tables and inserts every row (accounts, orders, inquiries,
feedback, reports and their PDFs). Passwords stay hashed and keep working.
The `houstonem_demo` schema can hold the demo accounts `test`/`test` and `admin`/`admin`:
delete them or change their passwords before the site goes live.

## 2. Create the MySQL database (cPanel)

1. cPanel > **Databases > MySQL Databases**.
2. **Create New Database**, for example `houstonem`. cPanel adds your account prefix,
   so the real name looks like `cpuser_houstonem`.
3. **Add New User**, for example `hem`, with a strong password (real name `cpuser_hem`).
4. **Add User To Database**: pick the user and the database, tick **ALL PRIVILEGES**.

## 3. Import the data (phpMyAdmin)

1. cPanel > **Databases > phpMyAdmin**, and click the new database on the left.
2. **Import** > choose `houstonem-mysql.sql.gz` (or the `.sql`) > **Import**.
3. The database should now list 12 tables and a `users` view.

If the file is larger than phpMyAdmin's upload limit, copy straight into the database
instead: cPanel > **Remote MySQL**, add your Mac's IP address, then run on the Mac
`npm run db:export-mysql -- --from postgres://... --schema houstonem_demo --to "mysql://cpuser_hem:PASSWORD@YOUR-DOMAIN:3306/cpuser_houstonem?ssl=false"`
(GoDaddy's MySQL may not offer TLS; remove the IP from Remote MySQL afterwards).

## 4. Upload the code

On the Mac, build the upload package (run `npm run build` first if the site changed):

```sh
npm run package:godaddy -- --out ~/Downloads/houstonem-godaddy.zip
```

The zip holds the built site (`dist/`), the server, `app.cjs` (the startup file) and a
`package.json` with only the two database drivers. It has no `node_modules`, `.env`
files, tests or database files.

In cPanel **File Manager**, create a folder in your home directory **outside**
`public_html`, for example `/home/cpuser/houstonem`. Open it, **Upload** the zip, then
right-click it > **Extract** into that folder, and delete the zip. `app.cjs` and
`package.json` must sit directly in `houstonem/`, not in a subfolder.

## 5. Create the Node.js app (cPanel > Setup Node.js App)

**Create Application** with:

| Field | Value |
| --- | --- |
| Node.js version | the newest 22.x or later |
| Application mode | Production |
| Application root | `houstonem` |
| Application URL | your domain, for example `houstonem.com` |
| Application startup file | `app.cjs` |

Environment variables (**Add Variable**). The server reads the database settings
the hosting panel gives as separate variables:

| Name | Value |
| --- | --- |
| `DB_HOST` | `localhost` |
| `DB_PORT` | `3306` |
| `DB_NAME` | `cpuser_houstonem` |
| `DB_USER` | `cpuser_hem` |
| `DB_PASSWORD` | the user's password, exactly as typed (`DB_PASS` also works) |
| `APP_ORIGIN` | `https://houstonem.com` |
| `NODE_ENV` | `production` |

The password can contain any characters; nothing needs escaping. If `DATABASE_URL` is
also set, it wins over the `DB_*` variables (then special characters in its password
must be URL-encoded: `@` is `%40`, `#` is `%23`, `%` is `%25`).

Click **Create**, then **Run NPM Install** (it installs only `mysql2` and `pg`), then
**Restart**.

## Built-in administrator

The Client Portal accepts the built-in administrator with user name `admin` and the
administrator password (the project's default one, stored in the code only as a hash).
It is checked in the code, not in the database, so it works even with an empty database,
and it has full administrator rights.

- To choose a different password, add the environment variable
  `ADMIN_BOOTSTRAP_PASSWORD` with the new password and restart. Earlier admin sessions
  are signed out.
- To turn the built-in administrator off, add `ADMIN_BOOTSTRAP=0` and restart.

A database account named `admin` that still has the old password `admin` gets the
administrator password on the next start.

## 6. Check it

Open the site. In File Manager, `houstonem/stderr.log` (or the log path shown by
Setup Node.js App) should contain `Database: MySQL (tables created if missing)`.
`Database initialization failed: ER_ACCESS_DENIED_ERROR` means the user, password or
database name in the `DB_*` variables is wrong, or the user was not added to the database.

To create an administrator, open cPanel **Terminal**, enter the virtual environment
(the command from step 5), then:

```sh
cd ~/houstonem
read -s -p 'New administrator password: ' CUSTOMER_PASSWORD; echo; export CUSTOMER_PASSWORD
DB_NAME=cpuser_houstonem DB_USER=cpuser_hem DB_PASSWORD='PASSWORD' \
  npm run portal:manage -- admin-create you@houstonem.com "Your Name" "Houston EM"
unset CUSTOMER_PASSWORD
```

## Connecting from your own computer

To run the site on your Mac against the GoDaddy database: in cPanel > **Remote MySQL**,
add your public IP address, then put the same `DB_*` lines in `.env.local` with
`DB_HOST` set to the host shown there (often your domain or the server's IP) instead of
`localhost`. A remote connection uses TLS by default; if GoDaddy's MySQL has no TLS
certificate the connection fails with an SSL error, and `DB_SSL=false` allows it without
TLS (the password and data then cross the internet unencrypted).

## Which database is the live site using?

Sign in as an administrator and open `/admin`: the line under the section buttons shows
the database (type, name, host and user; never the password) and how many customers,
services, inquiries and feedback entries it holds. The server log shows the same at
startup (`Database: ...`). In production the server refuses to start when no database
is configured, instead of quietly using a local SQLite file that the next upload would
replace; set `ALLOW_SQLITE=1` only if you really want SQLite (it is then stored in
`~/houstonem-data`, outside the app folder).

GoDaddy Airo app hosting has separate **Preview** and **Publish** environments. Each
can have its own environment variables and its own database, and a preview may be
rebuilt from scratch on every deploy. Keep real data in the published environment's
database, and check the `/admin` database line after each deploy.

## Updating the site

Build a new zip, upload and extract it over the old files (your settings live in
the Node.js app's environment variables, not in the files), run **Run NPM Install** if
`package.json` changed, then **Restart** the app. Tables are never dropped; new
tables are created on startup.

## Notes

- Report PDFs are stored in MySQL. Uploads near the 25 MB limit need the server's
  `max_allowed_packet` to be at least that size; shared hosting is often 16 MB or more.
- The AI assistant needs a local Ollama server, which shared hosting does not have; it
  answers with a "not available" message there.
- Back up with phpMyAdmin > Export, or cPanel > Backup.

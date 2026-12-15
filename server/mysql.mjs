// MySQL / MariaDB driver for hosts that only offer MySQL (for example GoDaddy cPanel).
// Selected when DATABASE_URL starts with mysql://. Tables are created on startup
// (CREATE TABLE IF NOT EXISTS), like the PostgreSQL and SQLite drivers.
//
// The rest of the server writes one SQL dialect (SQLite/PostgreSQL style). This
// module bridges the few differences:
//   - every connection runs with ANSI_QUOTES and PIPES_AS_CONCAT, so "name" quotes
//     an identifier and || joins strings, as in PostgreSQL;
//   - CAST(x AS INTEGER/TEXT) becomes CAST(x AS SIGNED/CHAR), current_schema() becomes DATABASE();
//   - INSERT ... RETURNING id is answered from the inserted id (MySQL has no RETURNING);
//   - INSERT ... ON CONFLICT(...) DO NOTHING skips the duplicate row instead of failing;
//   - transactions use READ COMMITTED, PostgreSQL's default, so a request that loses
//     a race on a unique key sees the winner's row.

// Indexed or defaulted text columns are VARCHAR(191): the longest utf8mb4 key that
// also fits older MySQL 5.7 index limits. Free text is TEXT; files are LONGBLOB.
// utf8mb4_bin keeps comparisons case-sensitive, matching SQLite and PostgreSQL.
const KEY = 'VARCHAR(191)';
const TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
export const MYSQL_TABLES = [
  ['customers', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, email ${KEY} NOT NULL UNIQUE, name TEXT NOT NULL, company TEXT NOT NULL,
    salt VARCHAR(64) NOT NULL, password_hash VARCHAR(255) NOT NULL`],
  ['administrators', `customer_id INT NOT NULL PRIMARY KEY, FOREIGN KEY(customer_id) REFERENCES customers(id) ON DELETE CASCADE`],
  ['sessions', `token_hash VARCHAR(128) NOT NULL PRIMARY KEY, customer_id INT NOT NULL, expires BIGINT NOT NULL,
    FOREIGN KEY(customer_id) REFERENCES customers(id)`],
  ['subscriptions', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, customer_id INT NOT NULL, service TEXT NOT NULL, plan TEXT NOT NULL,
    status TEXT NOT NULL, renewal_date VARCHAR(40), INDEX subscriptions_customer(customer_id), FOREIGN KEY(customer_id) REFERENCES customers(id)`],
  ['reports', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, customer_id INT NOT NULL, title TEXT NOT NULL, sample_id TEXT NOT NULL,
    analysis TEXT NOT NULL, status TEXT NOT NULL, issued_at VARCHAR(40), filename TEXT, mime TEXT, content LONGBLOB,
    folder_id INT, size BIGINT, INDEX reports_customer(customer_id), FOREIGN KEY(customer_id) REFERENCES customers(id)`],
  ['report_chunks', `report_id INT NOT NULL, seq INT NOT NULL, data LONGBLOB NOT NULL, PRIMARY KEY(report_id,seq)`],
  ['report_folders', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, customer_id INT NOT NULL, parent_id INT, name TEXT NOT NULL, created_at VARCHAR(40) NOT NULL,
    INDEX report_folders_customer(customer_id), FOREIGN KEY(customer_id) REFERENCES customers(id)`],
  ['products', `id ${KEY} NOT NULL PRIMARY KEY, sku ${KEY} NOT NULL UNIQUE, name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
    unit TEXT NOT NULL, price_cents INT NOT NULL CHECK(price_cents>=0), stock INT NOT NULL CHECK(stock>=0),
    illustration TEXT NOT NULL, demo INT NOT NULL DEFAULT 1, active INT NOT NULL DEFAULT 1`],
  ['orders', `id ${KEY} NOT NULL PRIMARY KEY, customer_id INT NOT NULL, request_id ${KEY} NOT NULL, request_hash VARCHAR(255) NOT NULL,
    status ${KEY} NOT NULL DEFAULT 'Awaiting lab confirmation', subtotal_cents INT NOT NULL, currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    shipping_name TEXT NOT NULL, shipping_email TEXT NOT NULL, shipping_address TEXT NOT NULL, notes TEXT NOT NULL, created_at VARCHAR(40) NOT NULL,
    UNIQUE(customer_id,request_id), INDEX orders_customer(customer_id,created_at), FOREIGN KEY(customer_id) REFERENCES customers(id)`],
  ['order_items', `order_id ${KEY} NOT NULL, product_id ${KEY} NOT NULL, name TEXT NOT NULL, sku TEXT NOT NULL,
    quantity INT NOT NULL CHECK(quantity>0), price_cents INT NOT NULL, demo INT NOT NULL, PRIMARY KEY(order_id,product_id),
    FOREIGN KEY(order_id) REFERENCES orders(id), FOREIGN KEY(product_id) REFERENCES products(id)`],
  ['service_order_items', `order_id ${KEY} NOT NULL PRIMARY KEY, service_slug TEXT NOT NULL, name TEXT NOT NULL,
    quantity INT NOT NULL CHECK(quantity>0), unit VARCHAR(16) NOT NULL CHECK(unit IN ('sample','project')), price_cents INT NOT NULL CHECK(price_cents>=0),
    FOREIGN KEY(order_id) REFERENCES orders(id)`],
  ['order_files', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, order_id ${KEY} NOT NULL, uploaded_by VARCHAR(16) NOT NULL CHECK(uploaded_by IN ('customer','lab')),
    filename TEXT NOT NULL, mime TEXT NOT NULL, size INT NOT NULL, content LONGBLOB NOT NULL, created_at VARCHAR(40) NOT NULL,
    INDEX order_files_order(order_id), FOREIGN KEY(order_id) REFERENCES orders(id)`],
  ['inquiries', `id ${KEY} NOT NULL PRIMARY KEY, customer_id INT NOT NULL, request_id ${KEY} NOT NULL, request_hash VARCHAR(255) NOT NULL,
    contact_name TEXT NOT NULL, contact_email TEXT NOT NULL, company TEXT NOT NULL, phone TEXT NOT NULL, contact_method TEXT NOT NULL,
    project TEXT NOT NULL, status ${KEY} NOT NULL DEFAULT 'Open', order_id ${KEY}, created_at VARCHAR(40) NOT NULL,
    UNIQUE(customer_id,request_id), INDEX inquiries_customer(customer_id,created_at),
    FOREIGN KEY(customer_id) REFERENCES customers(id), FOREIGN KEY(order_id) REFERENCES orders(id)`],
  ['inquiry_files', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, inquiry_id ${KEY} NOT NULL, filename TEXT NOT NULL, mime TEXT NOT NULL,
    size INT NOT NULL, content LONGBLOB NOT NULL, created_at VARCHAR(40) NOT NULL,
    INDEX inquiry_files_inquiry(inquiry_id), FOREIGN KEY(inquiry_id) REFERENCES inquiries(id)`],
  ['file_chunks', `kind VARCHAR(16) NOT NULL, file_id INT NOT NULL, seq INT NOT NULL, data LONGBLOB NOT NULL, PRIMARY KEY(kind,file_id,seq)`],
  ['feedback', `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, name TEXT NOT NULL, company VARCHAR(255) NOT NULL DEFAULT '', email TEXT NOT NULL,
    rating INT NOT NULL CHECK(rating BETWEEN 1 AND 5), comments TEXT NOT NULL, created_at VARCHAR(40) NOT NULL,
    allow_public INT NOT NULL DEFAULT 0, published INT NOT NULL DEFAULT 0, INDEX feedback_created(created_at)`],
];
export const MYSQL_DDL = MYSQL_TABLES.map(([name, columns]) =>
  `CREATE TABLE IF NOT EXISTS ${name}(\n  ${columns.replace(/\n\s*/g, '\n  ')}\n) ${TABLE_OPTIONS}`);
// For reading accounts in phpMyAdmin. Quote requests sent without an account are filed
// under a contact row whose login email is a placeholder (inquiry-...@inquiry.invalid,
// which can never sign in); the view shows the email the person typed instead.
export const USERS_VIEW_SQL = `SELECT c.id,
  CASE WHEN c.email LIKE 'inquiry-%@inquiry.invalid' THEN COALESCE(
    (SELECT i.contact_email FROM inquiries i WHERE i.customer_id=c.id ORDER BY i.created_at DESC LIMIT 1),
    (SELECT o.shipping_email FROM orders o WHERE o.customer_id=c.id ORDER BY o.created_at DESC LIMIT 1), '') ELSE c.email END AS email,
  c.name,c.company,EXISTS(SELECT 1 FROM administrators a WHERE a.customer_id=c.id) AS is_admin,
  c.email NOT LIKE 'inquiry-%@inquiry.invalid' AS portal_account FROM customers c`;
export const MYSQL_USERS_VIEW = `CREATE OR REPLACE VIEW users AS ${USERS_VIEW_SQL}`;
const SESSION_SETUP = "SET SESSION sql_mode='STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION,ANSI_QUOTES,PIPES_AS_CONCAT'";

/** Rewrites one statement into MySQL and notes how its result must be read. */
export function translateSql(sql) {
  let text = sql.trim();
  const returning = /\s+RETURNING\s+id\s*;?$/i.test(text);
  if (returning) text = text.replace(/\s+RETURNING\s+id\s*;?$/i, '');
  const ignoreDuplicate = /\s+ON\s+CONFLICT\s*(\([^)]*\))?\s+DO\s+NOTHING\s*$/i.test(text);
  if (ignoreDuplicate) text = text.replace(/\s+ON\s+CONFLICT\s*(\([^)]*\))?\s+DO\s+NOTHING\s*$/i, '');
  if (/\bON\s+CONFLICT\b/i.test(text)) throw new Error('MySQL driver: only ON CONFLICT ... DO NOTHING is supported.');
  text = text.replace(/\bAS\s+INTEGER\s*\)/gi, 'AS SIGNED)').replace(/\bAS\s+TEXT\s*\)/gi, 'AS CHAR)').replace(/\bcurrent_schema\(\)/gi, 'DATABASE()');
  const columns = returning ? /^INSERT\s+INTO\s+\S+?\s*\(([^)]*)\)/i.exec(text)?.[1].split(',').map(c => c.trim().replace(/"/g, '')) : null;
  return { text, returning, ignoreDuplicate, idIndex: columns ? columns.indexOf('id') : -1 };
}

const isDuplicate = error => error?.errno === 1062 || error?.code === 'ER_DUP_ENTRY';

function statements(query) {
  return {
    dialect: 'mysql',
    prepare(sql) {
      const { text, returning, ignoreDuplicate, idIndex } = translateSql(sql);
      const execute = async values => {
        const bound = values.map(v => v === undefined ? null : v);
        try { return await query(text, bound); }
        catch (error) { if (ignoreDuplicate && isDuplicate(error)) return null; throw error; }
      };
      return {
        async get(...values) {
          const result = await execute(values);
          if (Array.isArray(result)) return result[0];
          if (!returning || !result?.affectedRows) return undefined;
          return { id: idIndex >= 0 ? values[idIndex] : result.insertId };
        },
        async all(...values) {
          const result = await execute(values);
          return Array.isArray(result) ? result : [];
        },
        async run(...values) {
          const result = await execute(values);
          return { changes: Array.isArray(result) ? result.length : result?.affectedRows ?? 0, lastInsertRowid: result?.insertId };
        },
      };
    },
  };
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

// Connection options for mysql2. A database on the same host (cPanel's usual
// "localhost") connects without TLS; remote hosts use verified TLS.
// ?ssl=false or ?ssl=true overrides the default.
export function mysqlOptions(connectionString) {
  const uri = new URL(connectionString);
  if (!['mysql:', 'mariadb:'].includes(uri.protocol)) throw new Error('DATABASE_URL must use MySQL (mysql://).');
  const database = decodeURIComponent(uri.pathname.replace(/^\//, ''));
  if (!database) throw new Error('DATABASE_URL must name the database, as mysql://user:password@localhost:3306/database.');
  const ssl = (uri.searchParams.get('ssl') || uri.searchParams.get('sslmode') || '').toLowerCase();
  if (ssl && !['true', 'false', 'disable', 'require', 'verify-full'].includes(ssl)) throw new Error('Unsupported ssl option: ' + ssl);
  const socketPath = uri.searchParams.get('socket') || undefined;
  const local = Boolean(socketPath) || !uri.hostname || LOCAL_HOSTS.has(uri.hostname);
  const tls = ssl ? !['false', 'disable'].includes(ssl) : !local;
  return {
    host: socketPath ? undefined : uri.hostname.replace(/^\[|\]$/g, '') || 'localhost',
    port: uri.port ? Number(uri.port) : 3306,
    socketPath,
    user: decodeURIComponent(uri.username),
    password: decodeURIComponent(uri.password),
    database,
    ssl: tls ? { rejectUnauthorized: true } : undefined,
    // MySQL 8's caching_sha2_password sends the password encrypted with the server's
    // RSA key. On the same host the key is fetched over loopback, which never leaves
    // the machine; a remote server must use TLS instead.
    allowPublicKeyRetrieval: local && !tls,
  };
}

export async function openMysql(connectionString) {
  const options = mysqlOptions(connectionString);
  const mysql = await import('mysql2/promise');
  const pool = mysql.createPool({
    ...options, connectionLimit: 5, connectTimeout: 12000, idleTimeout: 15000, charset: 'utf8mb4', enableKeepAlive: true, keepAliveInitialDelay: 10000,
    supportBigNumbers: true, dateStrings: true, multipleStatements: false,
  });
  // Runs first on every new connection, before any query that uses it.
  const setupFailed = error => error && console.error('MySQL session setup failed:', error.code || error.name);
  pool.pool.on('connection', connection => {
    connection.query(SESSION_SETUP, setupFailed);
    connection.query('SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED', setupFailed);
  });
  const query = async (connection, sql, values) => (await connection.query({ sql, timeout: 20000 }, values))[0];

  let maxPacket = null;
  try {
    const connection = await pool.getConnection();
    try {
      await connection.query("SELECT GET_LOCK('houstonem-schema', 30)");
      for (const statement of MYSQL_DDL) await connection.query(statement);
      // The largest statement the server accepts: report uploads are limited to fit in it.
      maxPacket = Number((await query(connection, 'SELECT @@max_allowed_packet AS packet', []))[0]?.packet) || null;
      // Tables created before the feedback publish option existed get the two columns added.
      const columns = new Set((await query(connection, "SELECT column_name AS name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='feedback'", []))
        .map(c => c.name));
      for (const column of ['allow_public', 'published']) {
        if (!columns.has(column)) await connection.query(`ALTER TABLE feedback ADD COLUMN ${column} INT NOT NULL DEFAULT 0`);
      }
      // Reports uploaded before report folders existed stay at the top level (folder_id NULL).
      const reportColumns = new Set((await query(connection, "SELECT column_name AS name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='reports'", [])).map(c => c.name));
      if (!reportColumns.has('folder_id')) await connection.query('ALTER TABLE reports ADD COLUMN folder_id INT');
      // Large report files are stored in pieces (report_chunks); size is the whole file's size.
      if (!reportColumns.has('size')) await connection.query('ALTER TABLE reports ADD COLUMN size BIGINT');
      // A convenience view for reading accounts in phpMyAdmin; the site does not need it,
      // so a database user without the CREATE VIEW privilege can still run the site.
      try { await connection.query(MYSQL_USERS_VIEW); }
      catch (error) { console.warn('MySQL: skipped the users view:', error.code || error.name); }
    } finally {
      await connection.query("SELECT RELEASE_LOCK('houstonem-schema')").catch(() => {});
      connection.release();
    }
  } catch (error) { await pool.end(); throw error; }

  return {
    ...statements((sql, values) => query(pool, sql, values)),
    async transaction(work) {
      const connection = await pool.getConnection();
      try {
        await connection.query('START TRANSACTION');
        const result = await work(statements((sql, values) => query(connection, sql, values)));
        await connection.query('COMMIT');
        return result;
      } catch (error) {
        try { await connection.query('ROLLBACK'); } catch {}
        throw error;
      } finally { connection.release(); }
    },
    maxPacket,
    close: () => pool.end(),
  };
}

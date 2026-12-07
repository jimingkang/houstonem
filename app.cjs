// Startup file for cPanel "Setup Node.js App" (GoDaddy and other Phusion Passenger
// hosts), which loads the startup file with require(). It starts the same server as
// `npm start`: the built site plus /api, on the port Passenger provides.
// Database: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, or DATABASE_URL (see DEPLOY-GODADDY.md).
process.env.NODE_ENV ||= 'production';
import('./server/index.mjs')
  .then(({ startServer }) => startServer())
  .catch(error => { console.error('Startup failed:', error); process.exit(1); });

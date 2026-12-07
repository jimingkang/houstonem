// Startup file for cPanel "Setup Node.js App" (GoDaddy and other Phusion Passenger
// hosts), which loads the startup file with require(). It starts the same server as
// `npm start`: the built site plus /api, on the port Passenger provides.
// Database: DATABASE_URL=mysql://user:password@localhost:3306/database (see DEPLOY-GODADDY.md).
process.env.NODE_ENV ||= 'production';
import('./server/index.mjs')
  .then(({ startServer }) => startServer())
  .catch(error => { console.error('Startup failed:', error); process.exit(1); });

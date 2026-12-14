require('dotenv').config();
const app = require('./src/app');
const { testConnection } = require('./src/config/db');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  app.listen(PORT, async () => {
    console.log(`Express backend server running at http://localhost:${PORT}`);
    try {
      const info = await testConnection();
      console.log(
        `Connected to PostgreSQL database "${info.database}" as user "${info.user}".`
      );
    } catch (err) {
      console.error(
        `PostgreSQL connection check failed [${err.code || 'ERR'}]: ${err.message}`
      );
    }
  });
}

startServer();

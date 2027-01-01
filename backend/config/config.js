const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const sslDialectOptions = {
  ssl: {
    require: true,
    rejectUnauthorized: false,
  },
  connectTimeout: 60000,
};

const shared = {
  use_env_variable: 'SUPABASE_DATABASE_URL',
  dialect: 'postgres',
  dialectOptions: sslDialectOptions,
  pool: {
    max: 5,
    min: 0,
    acquire: 60000,
    idle: 10000,
  },
};

module.exports = {
  development: { ...shared },
  test: { ...shared },
  production: { ...shared },
};

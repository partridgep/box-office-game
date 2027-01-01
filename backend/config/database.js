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
  dialect: 'postgres',
  use_env_variable: 'SUPABASE_DATABASE_URL',
  dialectOptions: sslDialectOptions,
};

module.exports = {
  development: { ...shared },
  test: { ...shared },
  production: { ...shared },
};

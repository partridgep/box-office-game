require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const routes = require('./routes');
const scheduleMovieRefresh = require("./jobs/movieRefresher");
const { markInterruptedJobRuns } = require("./services/jobRunService");
const { promoteConfiguredAdmins } = require("./utils/adminBootstrap");
const { sequelize } = require('./models');
const { createOpenGraphMiddleware } = require('./middleware/openGraphHtml');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const distDir = path.resolve(__dirname, '../frontend/dist');
const distIndex = path.join(distDir, 'index.html');
const serveSpa = fs.existsSync(distIndex);

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: serveSpa ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "https://fonts.googleapis.com", "'unsafe-inline'"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https://image.tmdb.org"],
      connectSrc: ["'self'"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
}));

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((value) => value.trim()).filter(Boolean)
  : isProduction
    ? false
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(503).json({ ok: false });
  }
});

app.use('/api', routes);

if (serveSpa) {
  app.use(createOpenGraphMiddleware(distIndex));
  app.use(express.static(distDir, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(distIndex);
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = Number(process.env.PORT) || 5005;
app.listen(PORT, async () => {
  console.log(`Backend running on http://localhost:${PORT}`);

  try {
    const interrupted = await markInterruptedJobRuns();
    if (interrupted) console.log(`Marked ${interrupted} interrupted job run(s) as failed.`);
  } catch (err) {
    console.error('Failed to close out interrupted job runs:', err);
  }

  try {
    const promoted = await promoteConfiguredAdmins();
    if (promoted) console.log(`Promoted ${promoted} configured admin account(s).`);
  } catch (err) {
    console.error('Failed to promote configured admin accounts:', err);
  }

  scheduleMovieRefresh();
});

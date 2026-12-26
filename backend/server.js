require('dotenv').config({ path: './env' });
const express = require('express');
const routes = require('./routes');
const cors = require('cors');
const bodyParser = require('body-parser');
const scheduleMovieRefresh = require("./jobs/movieRefresher");
const runMovieRefresh = require("./jobs/runMovieRefresh");
const { markInterruptedJobRuns } = require("./services/jobRunService");

const app = express();

app.use(express.json());
app.use(cors());
app.use(bodyParser.json());
app.use('/api', routes);
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const PORT = 5005;
app.listen(PORT, async () => {
  console.log(`Backend running on http://localhost:${PORT}`);

  try {
    const interrupted = await markInterruptedJobRuns();
    if (interrupted) console.log(`Marked ${interrupted} interrupted job run(s) as failed.`);
  } catch (err) {
    console.error('Failed to close out interrupted job runs:', err);
  }

  // Run once on startup
  // console.log("Starting initial movie refresh...");
  // await runMovieRefresh();

  // Start CRON job
  scheduleMovieRefresh();
});


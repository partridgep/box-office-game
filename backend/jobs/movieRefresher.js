const cron = require("node-cron");
const runMovieRefresh = require("./runMovieRefresh");

console.log("Movie refresher service initialized...");

const scheduleMovieRefresh = () => {
  cron.schedule("0 0 * * *", async () => {
    const scope = new Date().getDay() === 0 ? "full" : "current";
    console.log(`CRON: Starting daily movie update (midnight, ${scope})...`);
    await runMovieRefresh({ trigger: 'cron', scope });
  });
};

module.exports = scheduleMovieRefresh;

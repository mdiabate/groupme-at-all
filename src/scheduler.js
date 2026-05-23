const cron = require("node-cron");
const moment = require("moment-timezone");
const schedule = require("../schedule.json");

const { timezone, morning_message_hour } = schedule.trip;

// Returns today's schedule entry, or null if not a trip day
function getTodayEntry() {
  const today = moment().tz(timezone).format("YYYY-MM-DD");
  return schedule.days.find(d => d.date === today) || null;
}

// Builds the morning group message for a given day
function buildMorningMessage(day) {
  const lines = [`☀️ Good morning! Here's today's program for ${day.label}:\n`];
  day.events.forEach(event => {
    const displayTime = moment
      .tz(`${day.date} ${event.time}`, "YYYY-MM-DD HH:mm", timezone)
      .format("h:mm A");
    lines.push(`• ${displayTime} — ${event.name}`);
    lines.push(`  📍 ${event.location}`);
  });
  lines.push("\nType @commands to see all bot commands. Have a great day! 🖤");
  return lines.join("\n");
}

// Builds the 30-min reminder message for an event
function buildReminderMessage(event) {
  return `⏰ Heads up! *${event.name}* in 30 minutes\n📍 Meet at: ${event.location}`;
}

// Registers all cron jobs. sendMessage(text) should post a string to GroupMe.
function initScheduler(sendMessage) {
  // --- Daily morning message ---
  cron.schedule(
    `0 ${morning_message_hour} * * *`,
    () => {
      const day = getTodayEntry();
      if (!day) {
        console.log("[Scheduler] No trip day today, skipping morning message.");
        return;
      }
      console.log(`[Scheduler] Sending morning message for ${day.label}`);
      sendMessage(buildMorningMessage(day));
    },
    { timezone }
  );

  // --- 30-min reminders for each event with reminder: true ---
  let reminderCount = 0;
  schedule.days.forEach(day => {
    day.events.forEach(event => {
      if (!event.reminder) return;

      const eventMoment = moment.tz(
        `${day.date} ${event.time}`,
        "YYYY-MM-DD HH:mm",
        timezone
      );
      const reminderMoment = eventMoment.clone().subtract(30, "minutes");

      // Cron: "min hour dayOfMonth month *"  — fires exactly once on that date
      const cronExpr = `${reminderMoment.minutes()} ${reminderMoment.hours()} ${reminderMoment.date()} ${reminderMoment.month() + 1} *`;

      console.log(
        `[Scheduler] Reminder registered: "${event.name}" → ${reminderMoment.format("YYYY-MM-DD HH:mm z")} (${cronExpr})`
      );

      cron.schedule(
        cronExpr,
        () => {
          console.log(`[Scheduler] Firing reminder: ${event.name}`);
          sendMessage(buildReminderMessage(event));
        },
        { timezone }
      );

      reminderCount++;
    });
  });

  console.log(
    `[Scheduler] ✅ Ready — ${schedule.days.length} days, ${reminderCount} reminders, timezone: ${timezone}`
  );
}

module.exports = { initScheduler, getTodayEntry, schedule };

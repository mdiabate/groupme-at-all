const https = require("https");
const { initScheduler, getTodayEntry, schedule } = require("./scheduler");

// Bot configs read in from environment
const room_id = process.env.HUBOT_GROUPME_ROOM_ID;
const bot_id = process.env.HUBOT_GROUPME_BOT_ID;
const token = process.env.HUBOT_GROUPME_TOKEN;

if (!room_id || !bot_id || !token) {
  console.error(
    `@all ERROR: Unable to read full environment.
    Did you configure environment variables correctly?
    - HUBOT_GROUPME_ROOM_ID
    - HUBOT_GROUPME_BOT_ID
    - HUBOT_GROUPME_TOKEN`
  );
  process.exit(1);
}

class AllBot {
  constructor(robot) {
    this.robot = robot;
    this.blacklist = [];

    // Load the blacklist as soon as we can
    this.robot.brain.once("loaded", this.loadBlacklist.bind(this));
  }

  // ── Persistence ────────────────────────────────────────────────────────────

  saveBlacklist() {
    console.log("Saving blacklist");
    this.robot.brain.set("blacklist", this.blacklist);
    this.robot.brain.save();
  }

  loadBlacklist() {
    this.blacklist = this.robot.brain.get("blacklist");
    if (this.blacklist) console.log("Blacklist loaded successfully.");
    else {
      console.warn("No blacklist found in brain — starting fresh.");
      this.blacklist = [];
    }
  }

  addToBlacklist(item) {
    this.blacklist.push(item);
    this.saveBlacklist();
  }

  removeFromBlacklist(item) {
    const index = this.blacklist.indexOf(item);
    if (index !== -1) {
      this.blacklist.splice(index, 1);
      this.saveBlacklist();
      console.log(`Successfully removed ${item} from blacklist.`);
    } else {
      console.warn(`Unable to find ${item} in blacklist!`);
    }
  }

  // ── User Lookup ────────────────────────────────────────────────────────────

  getUserByName(_name) {
    let name = _name.trim();
    if (name.startsWith("@")) name = name.slice(1);
    const user = this.robot.brain.userForName(name);
    if (!user.user_id) return null;
    return user;
  }

  getUserById(id) {
    const user = this.robot.brain.userForId(id);
    if (!user.user_id) return null;
    return user;
  }

  // ── GroupMe API ────────────────────────────────────────────────────────────

  // Sends a plain text message to the group as the bot
  sendMessage(message) {
    const json = JSON.stringify(message);
    const options = {
      agent: false,
      host: "api.groupme.com",
      path: "/v3/bots/post",
      port: 443,
      method: "POST",
      headers: {
        "Content-Length": json.length,
        "Content-Type": "application/json",
        "X-Access-Token": token
      }
    };
    const req = https.request(options, response => {
      let data = "";
      response.on("data", chunk => (data += chunk));
      response.on("end", () =>
        console.log(`[GROUPME RESPONSE] ${response.statusCode} ${data}`)
      );
    });
    req.on("error", err => console.error("[GROUPME ERROR]", err));
    req.end(json);
  }

  // ── Command Handlers ───────────────────────────────────────────────────────

  respondToID(res, target) {
    console.log(`Looking for user ID by name: ${target}`);
    const found = this.getUserByName(target);
    if (found) {
      console.log(`Found ID ${found.user_id} by name ${target}`);
      res.send(`${target}: ${found.user_id}`);
    } else {
      res.send(`Could not find a user with the name ${target}`);
    }
  }

  respondToName(res, target) {
    console.log(`Looking for user name by ID: ${target}`);
    const found = this.getUserById(target);
    if (found) {
      console.log(`Found name ${found.name} by ID ${target}`);
      res.send(`${target}: ${found.name}`);
    } else {
      res.send(`Could not find a user with the ID ${target}`);
    }
  }

  respondToViewBlacklist(res) {
    if (res.match[1]) return res.send(JSON.stringify(this.blacklist));
    const names = this.blacklist.map(id => {
      const user = this.getUserById(id);
      return user ? user.name : id;
    });
    if (names.length > 0) return res.send(names.join(", "));
    return res.send("There are currently no users blacklisted.");
  }

  respondToBlacklist(res, target) {
    const user = this.getUserByName(target);
    if (!user) return res.send(`Could not find a user with the name ${target}`);
    console.log(`Blacklisting ${target}, ${user.user_id}`);
    this.addToBlacklist(user.user_id);
    res.send(`Blacklisted ${target} successfully.`);
  }

  respondToWhitelist(res, target) {
    const user = this.getUserByName(target);
    if (!user) return res.send(`Could not find a user with the name ${target}`);
    console.log(`Whitelisting ${target}, ${user.user_id}`);
    this.removeFromBlacklist(user.user_id);
    res.send(`Whitelisted ${target} successfully.`);
  }

  respondToAtAll(res) {
    const text =
      res.match[0].length > res.match[1].length ? res.match[0] : res.match[1];

    const message = {
      text,
      bot_id,
      attachments: [{ loci: [], type: "mentions", user_ids: [] }]
    };

    const users = this.robot.brain.users();
    Object.keys(users).map((userID, index) => {
      if (this.blacklist.indexOf(userID) !== -1) return;
      message.attachments[0].loci.push([index, index + 1]);
      message.attachments[0].user_ids.push(userID);
    });

    this.sendMessage(message);
  }

  // ── Trip Command Handlers (data-driven from schedule.json) ─────────────────

  respondToSchedule() {
    const lines = [`📅 ${schedule.trip.name} — Full Itinerary:\n`];
    schedule.days.forEach(day => {
      lines.push(`\n${day.label}`);
      day.events.forEach(e => {
        lines.push(`  • ${e.time} — ${e.name}`);
        lines.push(`    📍 ${e.location}`);
      });
    });
    this.sendMessage({ text: lines.join("\n"), bot_id });
  }

  respondToTodaySchedule() {
    const day = getTodayEntry();
    if (!day) {
      this.sendMessage({
        text: "No scheduled program for today. Enjoy your free time! 🎉",
        bot_id
      });
      return;
    }
    const lines = [`📅 Today's Program — ${day.label}:\n`];
    day.events.forEach(e => {
      lines.push(`• ${e.time} — ${e.name}`);
      lines.push(`  📍 ${e.location}`);
    });
    this.sendMessage({ text: lines.join("\n"), bot_id });
  }

  respondToHotel() {
    const { name, address, maps_url } = schedule.links.hotel;
    const lines = [`🏨 ${name}`, `📍 ${address}`];
    if (maps_url) lines.push(`🗺️ ${maps_url}`);
    this.sendMessage({ text: lines.join("\n"), bot_id });
  }

  respondToForm() {
    const { label, url } = schedule.links.form;
    this.sendMessage({ text: `📋 ${label}:\n${url}`, bot_id });
  }

  respondToLookbook() {
    const { label, url } = schedule.links.lookbook;
    this.sendMessage({ text: `👗 ${label}:\n${url}`, bot_id });
  }

  respondToHelp() {
    const lines = [
      `🤖 ${schedule.trip.name} Bot Commands:\n`,
      "@all — Mentions everyone in the group",
      "@itinerary — Full trip schedule",
      "@today — Today's events & times",
      "@hotel — Hotel name & address",
      "@form — Travel info form link",
      "@lookbook — Lookbook link",
      "@commands — This message"
    ];
    this.sendMessage({ text: lines.join("\n"), bot_id });
  }

  // ── Main ───────────────────────────────────────────────────────────────────

  run() {
    // Admin / utility commands
    this.robot.hear(/get id (.+)/i, res => this.respondToID(res, res.match[1]));
    this.robot.hear(/get name (.+)/i, res => this.respondToName(res, res.match[1]));
    this.robot.hear(/view( raw)* blacklist/i, res => this.respondToViewBlacklist(res));
    this.robot.hear(/blacklist (.+)/i, res => this.respondToBlacklist(res, res.match[1]));
    this.robot.hear(/whitelist (.+)/i, res => this.respondToWhitelist(res, res.match[1]));

    // Trip commands
    const commands = [
      { regex: /(.*)@all(.*)/i,    handler: this.respondToAtAll },
      { regex: /@itinerary/i,      handler: this.respondToSchedule },
      { regex: /@today/i,          handler: this.respondToTodaySchedule },
      { regex: /@hotel/i,          handler: this.respondToHotel },
      { regex: /@form/i,           handler: this.respondToForm },
      { regex: /@lookbook/i,       handler: this.respondToLookbook },
      { regex: /@commands/i,       handler: this.respondToHelp }
    ];

    commands.forEach(({ regex, handler }) => {
      this.robot.hear(regex, res => handler.call(this, res));
    });

    // Start automatic scheduled messages
    initScheduler(text => this.sendMessage({ text, bot_id }));
  }
}

module.exports = robot => {
  const bot = new AllBot(robot);
  bot.run();
};

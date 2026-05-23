# GroupMe @all — Repository Summary

> Third-party GroupMe chat bot built on [Hubot](http://hubot.github.com) and deployable to Heroku.  
> **Version:** 2.0.0 | **Author:** Josh Hawkins | **License:** Open Source

---

## Overview

**GroupMe @all** lets a bot mention (tag) every member of a GroupMe group chat at once by listening for `@all` in any message. It is implemented as a Hubot script that communicates with the GroupMe Bot API over HTTPS.

---

## Core Features (all branches)

### 1. `@all` — Mention Everyone
Triggered when any message contains `@all` (case-insensitive).  
The bot re-posts the original message text and attaches a `mentions` payload containing every user ID in the group, causing GroupMe to send a notification to each member.  
Blacklisted users are automatically excluded.

### 2. Blacklist / Whitelist Management
Persisted in Hubot's Redis brain across restarts.

| Chat Command | Effect |
|---|---|
| `blacklist <name>` | Adds the named user to the blacklist (they won't be @-mentioned) |
| `whitelist <name>` | Removes the named user from the blacklist |
| `view blacklist` | Lists all blacklisted user names |
| `view raw blacklist` | Dumps raw blacklist JSON |

### 3. User Lookup Utilities

| Chat Command | Effect |
|---|---|
| `get id <name>` | Returns the GroupMe user ID for the given display name |
| `get name <id>` | Returns the display name for the given user ID |

---

## Branch Variants

### `master` (main / production)
- Core `@all` + blacklist/whitelist functionality (as above).
- `src/setInterval.js` — a keep-alive pinger that sends HTTP GET requests to a Heroku app URL every 6 minutes (360 000 ms) to prevent Heroku free-tier dynos from sleeping. Only one URL is active at a time; earlier deployments are commented out (CDMX, DG SA, Accra, Brazil, DR, South Africa, Portugal, Cartagena, etc.).

### `origin/webapp`
Adds a **Vue.js PWA status dashboard** in the `at-all-status/` sub-project:
- Built with Vue CLI webpack template, Vue Router, service workers (offline support), and PWA manifest.
- `src/all.js` integrates **Socket.IO** (`io.listen(9000)`) so the bot can push live GroupMe messages to the dashboard in real time.
- The `Hello.vue` component connects to `localhost:9000` via Socket.IO and logs incoming messages to the console.
- The dashboard UI shows the GroupMe @all logo and navigation via Vue Router.
- `src/setInterval.js` is removed in this branch (keep-alive handled differently).

### `origin/mdiabate-atallpatch-1`
- Minor patch on top of master.
- Adds `src/setInterval.js` with a small change to the active keep-alive URLs/intervals.
- `src/all.js` is functionally identical to master with minor tweaks.

### `origin/mdiabate-patch-22`
Extends the bot with **event/trip-specific commands** (used for a travel group, e.g., Diner en Blanc Lisbon 2023):

| Chat Command | Response |
|---|---|
| `@all` | Mentions all users (same as master) |
| `@itinerary` | Posts the full trip schedule (Welcome Mixer, Wine Tour, Opulence Dinner, Sunset Boatride) |
| `@today` | Posts the schedule for today's date (date-keyed lookup; falls back to "no schedule") |
| `@form` | Posts a link to the Google Forms flight/travel form |
| `@hotel` | Posts hotel info (Lisbon Marriott Hotel, address) |
| `@lookbook` | Posts a Google Drive link to the trip lookbook |
| `@commands` | Lists all available bot commands |

Additional code changes:
- Commands are defined declaratively as a `commands` array of `{ regex, handler }` pairs, making it easier to add new ones.
- A shared `sendMessage()` helper is extracted for all GroupMe API calls.
- `room_id` env var check is relaxed (only `bot_id` and `token` are strictly required at startup).
- Blacklist/whitelist system is removed in this branch.

### `upstream/dependabot/npm_and_yarn/express-4.17.3`
- Bumps `express` dependency from `^4.16.1` to `4.17.3` (security patch).
- Removes `src/setInterval.js`.

### `upstream/dependabot/npm_and_yarn/lodash-4.17.21`
- Bumps `lodash` (transitive dependency) to `4.17.21` (security patch).
- Removes `src/setInterval.js`.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Bot framework | [Hubot](https://hubot.github.com/) ~2.19.0 |
| GroupMe integration | [hubot-groupme](https://www.npmjs.com/package/hubot-groupme) ~2.2.0 |
| Persistence | [hubot-redis-brain](https://www.npmjs.com/package/hubot-redis-brain) (Redis, optional) |
| Transpilation | Babel (ES2015 preset) |
| Keep-alive (Heroku) | `setInterval` + Node `http.get` |
| Real-time dashboard (webapp branch) | Vue.js 2 PWA + Socket.IO |
| Deployment | Heroku (GitHub auto-deploy) |

### External Hubot Scripts loaded
`hubot-diagnostics`, `hubot-help`, `hubot-google-images`, `hubot-google-translate`, `hubot-pugme`, `hubot-maps`, `hubot-redis-brain`, `hubot-rules`, `hubot-shipit`

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `HUBOT_GROUPME_TOKEN` | ✅ | GroupMe user API token |
| `HUBOT_GROUPME_ROOM_ID` | ✅ (master) | GroupMe group/room ID |
| `HUBOT_GROUPME_BOT_ID` | ✅ | GroupMe bot ID |
| Redis URL | Optional | For blacklist persistence across restarts |

---

## Setup & Deployment

```bash
# Install dependencies
yarn install   # or npm install (postinstall runs babel build automatically)

# Build (transpile src/ → scripts/)
npm run build

# Run locally
npm run start
```

**Heroku (recommended):**
1. Fork the repo → Star it → Log in to Heroku
2. Create a new app → Deploy from GitHub → Select this repo
3. Set the three environment variables above
4. Optionally add a Redis add-on for blacklist persistence

---

## File Structure

```
groupme-at-all/
├── src/
│   ├── all.js            # Main bot logic (AllBot class)
│   └── setInterval.js    # Heroku keep-alive pinger
├── bin/
│   ├── hubot             # Hubot startup script (bash)
│   └── hubot.cmd         # Hubot startup script (Windows)
├── external-scripts.json # Hubot external plugins to load
├── package.json          # Project metadata & dependencies
├── .babelrc              # Babel ES2015 config
├── .editorconfig         # Editor formatting rules
├── .gitignore
├── logo.png
├── README.md
├── SUPPORT.md
└── yarn.lock

# webapp branch also contains:
at-all-status/            # Vue.js PWA status dashboard
├── src/
│   ├── App.vue
│   ├── main.js
│   ├── router/index.js
│   └── components/Hello.vue
├── build/                # Webpack build scripts
├── config/               # Dev/prod environment config
├── static/               # PWA icons & manifest
└── index.html
```

---

## Key Notes

- The bot is **not affiliated with GroupMe** — it is a 100% third-party open-source project.
- The `setInterval.js` file has been used across many deployments for different events/groups (CDMX, Panama, South Africa, Accra, Brazil, DR, Cancún, etc.); only the currently active URL is uncommented.
- The `mdiabate-patch-22` branch represents a trip-specific customization pattern showing how the base bot can be extended with event info commands.
- The `webapp` branch represents an experimental real-time dashboard direction using Vue PWA + Socket.IO that was never merged to master.

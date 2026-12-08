# Older Changelog

### 0.1.12 (2026-10-13)
- (sadam6752-tech) The bot token is stored encrypted (`encryptedNative`, checker W1074). A token stored as plain text by
  an earlier version is moved into encrypted storage automatically on the first start (one restart); the stored plain
  text value is used for that, so the token does not have to be entered again
- (sadam6752-tech) Integration test with a real js-controller for the migration of the token

Older changelog entries can be found in [CHANGELOG_OLD.md](CHANGELOG_OLD.md).

### 0.1.11 (2026-10-13)
- (sadam6752-tech) Remove "ioBroker" from `common.keywords` of `io-package.json` (checker W1068); it stays in
  `package.json`
- (sadam6752-tech) Update `@iobroker/testing` to 6.3.0 (checker W0037)

### 0.1.10 (2026-10-13)
- (sadam6752-tech) Messages without notification: `notify: false` in `sendTo()` and JSON state values;
  `disable_notification: true` of the Telegram adapter is accepted as well
- (sadam6752-tech) README: section Troubleshooting with all answers of `sendTo()`, errors of the MAX API, connection
  problems and an example call that shows the cause

### 0.1.9 (2026-10-12)
- (sadam6752-tech) Requests like the Telegram adapter: `communicate.request` (`[Name]text`, also button presses),
  `communicate.requestUserId`, `communicate.requestChatId`, `communicate.requestMessageId`; `communicate.response`
  answers the sender (or the group chat) of the last request
- (sadam6752-tech) Buttons below a message: `keyboard` in `sendTo()` and in JSON state values (message, callback and
  link buttons); `sendTo('max.0', 'answerCallback', { userId, text })` confirms a button press
- (sadam6752-tech) Group chats: `chatId` in `sendTo()` and JSON, `-chatId|text` in `message.send`, states
  `chats.<chatId>.*` with `send`; group messages set `message.chatId`. Before, `-chatId|text` was sent as a broadcast
  to all users
- (sadam6752-tech) Fix: `message.userId` is written before `message.received`, so a script triggered by the text reads
  the right sender

### 0.1.8 (2026-10-12)
- (sadam6752-tech) Send images, videos, audio and files: `sendTo()` with `image`, `video`, `audio`, `file` (local path
  or http(s) URL, also several per message), and JSON in `message.send` and `users.<id>.send`. The adapter downloads
  URLs itself (basic auth from the URL) and uploads the file to MAX with its own HTTP client, so the root certificate of
  the MAX API applies to uploads as well; a broadcast uploads each attachment once

### 0.1.7 (2026-10-12)
- (sadam6752-tech) Fix: the adapter could not connect to the MAX API (`fetch failed`) because Node.js does not trust
  the Russian Trusted Root CA used by `platform-api2.max.ru`. The adapter now ships this root certificate and trusts it
  for its own MAX API requests only (new dependency `undici`)
- (sadam6752-tech) Connection errors are logged with their cause (e.g. certificate, DNS) instead of only `fetch failed`

### 0.1.6 (2026-10-12)
- (sadam6752-tech) Fix: `info.connection` is now set once the token has been verified; before, the adapter waited for
  the long polling loop to end and the connection stayed red/yellow. Lost connections are logged and polling is restarted
  with back-off; a start that failed because of the network is retried every 60 s
- (sadam6752-tech) Fix: `sendTo()` reaches the adapter (`common.messagebox` was missing); the callback reports errors
  instead of always answering `sent`, and calls without text are answered instead of timing out
- (sadam6752-tech) Fix: sending to a user who never wrote to the bot no longer prevents the creation of their objects
- (sadam6752-tech) Broadcasts skip known users that are no longer in the allowed list
- (sadam6752-tech) The bot token is shown as a password field in the admin; unused and untranslated admin texts fixed
- (sadam6752-tech) `message.send`: only a numeric prefix before `|` is taken as user ID; unit tests for `main.js`
- (sadam6752-tech) Update `@maxhub/max-bot-api` to 1.0.2 (drops `getAllChats`, which the adapter does not use; tolerates
  `message_created` updates without a message)

### 0.1.5 (2026-09-21)
- (sadam6752-tech) Update `@maxhub/max-bot-api` to 0.3.x - the library now talks to the MAX API host
  `platform-api2.max.ru` (make sure the root certificate of the Russian Ministry of Digital Development
  is in the trust store), plus comments API, sessions/conversation middleware and retry fixes
- (sadam6752-tech) Move the changelog entries for 0.1.0 and 0.1.1 to CHANGELOG_OLD.md (checker W6020)
- (sadam6752-tech) Update `@alcalzone/release-script-plugin-license` to 5.2.2 (checker S0064)

### 0.1.4 (2026-09-21)
- (sadam6752-tech) **HOTFIX for 0.1.3**: declaring the bot token as `protectedNative` / `encryptedNative`
  made the js-controller transform previously stored plain text tokens into unusable data before the
  adapter started, so the adapter could no longer authenticate against the MAX API. `encryptedNative`
  has been removed again — the token is only declared as `protectedNative`, stored tokens keep working
- (sadam6752-tech) Unusable tokens are detected on startup and reported, so the token can simply be
  entered again; new `lib/secrets.js` plus unit tests for the repair logic

### 0.1.3 (2026-09-20)
- (sadam6752-tech) Store the bot token as protected and encrypted native field (`protectedNative` / `encryptedNative`) so other adapters cannot read it
- (sadam6752-tech) `.releaseconfig.json` migrated to the plugin array format
- (sadam6752-tech) Added `prettier.config.mjs` and complete VSCode JSON schema mappings (io-package, package, jsonConfig/jsonCustom/jsonTab)
- (sadam6752-tech) Removed obsolete devDependencies (mocha, eslint plugins, prettier, typescript-eslint), updated `@alcalzone/release-script` to 5.2.x and `@iobroker/testing` to 6.x
- (sadam6752-tech) CI: added Node.js 26 to the test matrix and resynced `package-lock.json` so `npm ci` succeeds again
- (sadam6752-tech) Added unit tests for the bot manager (`npm run test:js`), `npm test` now runs package and unit tests
- (sadam6752-tech) README: removed direct npm installation instructions, added license and copyright section
- (sadam6752-tech) 0.1.2 was never published to npm — its changes are included in 0.1.3

### 0.1.2 (2026-09-20)
- (sadam6752-tech) Honor the `sendToAllUsers` setting: broadcasts are only sent when it is enabled
- (sadam6752-tech) Apply the allowed-users filter to all incoming events (`bot_started`, `message_created`, `message_callback`)
- (sadam6752-tech) Reload known users on adapter restart so broadcasts keep working
- (sadam6752-tech) Use `setStateAsync`/`extendObjectAsync`/`subscribeStatesAsync` consistently
- (sadam6752-tech) Add CI workflow, dependabot config, `tsconfig.json` and VSCode JSON schemas

### 0.1.1 (2026-03-30)
- (sadam6752-tech) Add CI/CD workflow, dependabot, release-script
- (sadam6752-tech) Fix async onUnload, null references after cleanup
- (sadam6752-tech) Fix object hierarchy: add parent 'users' channel
- (sadam6752-tech) Fix JSDoc descriptions

### 0.1.0 (2026-03-18)
- Initial release: MAX messenger bot integration for ioBroker

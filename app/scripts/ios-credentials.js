// Creates the iOS signing credentials (distribution certificate + App Store profile) inside an
// EAS workflow, using the App Store Connect team key saved on Expo: on the credentials page, or else in the
// secret variables EXPO_ASC_API_KEY_PATH (file) and EXPO_ASC_ISSUER_ID, which it then saves as credentials.
// EAS CLI only offers this through interactive prompts, and this project has no developer computer.
// The key is read in memory only: nothing secret is printed or written to disk.
// With EXPO_APNS_KEY_PATH (file) and EXPO_APNS_KEY_ID set, the default run also saves the push key and assigns it to the app.
// Usage: node scripts/ios-credentials.js <path to an installed eas-cli> [ids | testflight | store [push | submit]]
const fs = require("fs");
const path = require("path");

const cli = path.resolve(process.argv[2] || "node_modules/eas-cli");
const load = (p) => require(path.join(cli, "build", p));
const { CredentialsContext } = load("credentials/context.js");
const { resolveAscApiKeyForAppCredentialsAsync, AppStoreApiKeyPurpose } = load("credentials/ios/actions/AscApiKeyUtils.js");
const { AssignAscApiKey } = load("credentials/ios/actions/AssignAscApiKey.js");
const { AssignPushKey } = load("credentials/ios/actions/AssignPushKey.js");
const { AuthenticationMode, AppleTeamType } = load("credentials/ios/appstore/authenticateTypes.js");
const { getOwnerAccountForProjectIdAsync } = load("project/projectUtils.js");
const { Token, BundleId } = require(require.resolve("@expo/apple-utils", { paths: [cli] }));

// Expo's credentials page can't pick a .p8 file on an iPhone, so the key can also come from variables
async function saveKeyFromEnvAsync(ctx, account) {
  const file = process.env.EXPO_ASC_API_KEY_PATH;
  const keyId = process.env.EXPO_ASC_KEY_ID;
  const issuer = process.env.EXPO_ASC_ISSUER_ID;
  if (!file) throw new Error("NO_KEY: no App Store Connect team key is saved on Expo");
  if (!keyId || !issuer) throw new Error("NO_KEY_DETAILS: EXPO_ASC_KEY_ID or EXPO_ASC_ISSUER_ID is missing");
  const isUuid = (v) => /^[0-9a-f-]{36}$/i.test(v.trim());
  if (isUuid(file)) throw new Error("KEY_IS_TEXT: EXPO_ASC_API_KEY_PATH holds an Issuer ID, not the .p8 file");
  if (!isUuid(issuer)) throw new Error("BAD_ISSUER: EXPO_ASC_ISSUER_ID does not look like an Issuer ID");
  const keyP8 = (file.includes("BEGIN PRIVATE KEY") ? file : fs.readFileSync(file, "utf8")).trim();
  if (!/^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----$/.test(keyP8)) {
    throw new Error("BAD_KEY: EXPO_ASC_API_KEY_PATH is not a .p8 key file");
  }
  return ctx.ios.createAscApiKeyAsync(ctx.graphqlClient, account, { keyP8, keyId: keyId.trim(), issuerId: issuer.trim() });
}

// Goal notifications: Apple's API can't create a push key, so the owner makes it on developer.apple.com
async function savePushKeyFromEnvAsync(ctx, app, team) {
  const file = process.env.EXPO_APNS_KEY_PATH;
  const apnsKeyId = (process.env.EXPO_APNS_KEY_ID || "").trim();
  if (!file) return console.log("NO_PUSH_KEY: EXPO_APNS_KEY_PATH is not set, skipped");
  if (await ctx.ios.getPushKeyForAppAsync(ctx.graphqlClient, app)) return console.log("PUSH_KEY_ALREADY_SET");
  if (!/^[A-Z0-9]{10}$/.test(apnsKeyId)) throw new Error("BAD_PUSH_KEY_ID: EXPO_APNS_KEY_ID is not a 10 character Key ID");
  const apnsKeyP8 = (file.includes("BEGIN PRIVATE KEY") ? file : fs.readFileSync(file, "utf8")).trim();
  if (!/^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----$/.test(apnsKeyP8)) {
    throw new Error("BAD_PUSH_KEY: EXPO_APNS_KEY_PATH is not a .p8 key file");
  }
  const key = await ctx.ios.createPushKeyAsync(ctx.graphqlClient, app.account, { apnsKeyP8, apnsKeyId, ...team });
  await new AssignPushKey(app).runAsync(ctx, key);
  console.log("PUSH_KEY_READY");
}

CredentialsContext.prototype.bestEffortAppStoreAuthenticateAsync = async function () {
  if (this.appStore.authCtx) return;
  this.autoAcceptCredentialReuse = true; // generate or reuse without asking
  this.shouldAskAuthenticateAppStore = false;
  const exp = await this.getExpoConfigAsync();
  const account = await getOwnerAccountForProjectIdAsync(this.graphqlClient, await this.getProjectIdAsync());
  const identifier = exp.ios.bundleIdentifier;
  const app = { account, projectName: exp.slug, bundleIdentifier: identifier };
  const lookup = () => resolveAscApiKeyForAppCredentialsAsync({ graphqlClient: this.graphqlClient, app });
  let found = await lookup();
  if (!found) {
    // Not assigned to the app: use the newest team key saved on the account, and assign it for submissions
    const keys = (await this.ios.getAscApiKeysForAccountAsync(this.graphqlClient, account))
      .filter((k) => k.issuerIdentifier)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    if (!keys.length) keys.push(await saveKeyFromEnvAsync(this, account));
    await new AssignAscApiKey(app).runAsync(this, keys[0], AppStoreApiKeyPurpose.SUBMISSION_SERVICE);
    found = await lookup();
  }
  const { keyP8: key, keyId, issuerId } = found.ascApiKey;
  if (!issuerId) throw new Error("INDIVIDUAL_KEY: the saved key has no Issuer ID, a team key is needed");

  let teamId = found.teamId;
  if (!teamId) {
    // The key does not say which team it belongs to, but the app's registered identifier does
    const context = { token: new Token({ key, keyId, issuerId, duration: 1200 }) };
    const bundle =
      (await BundleId.findAsync(context, { identifier })) ||
      (await BundleId.createAsync(context, { name: "Jadwal", identifier }));
    teamId = bundle.attributes.seedId;
    if (!teamId) throw new Error("NO_TEAM: Apple did not return the team id");
  }
  await this.appStore.ensureAuthenticatedAsync({
    mode: AuthenticationMode.API_KEY, ascApiKey: found.ascApiKey, teamId, teamName: found.teamName, teamType: AppleTeamType.INDIVIDUAL,
  });
  if (process.argv[3] === "store") {
    // The App Store page: read it, or fill the draft from app/store. Submits for review only with submit, which needs the owner's explicit yes.
    const token = await new Token({ key, keyId, issuerId, duration: 1100 }).getToken();
    await require("./store.js")({ token, identifier, mode: process.argv[4] });
    process.exit(0);
  }
  if (process.argv[3] === "testflight") {
    // An internal TestFlight group that gets every build, with the account's holder and admins as testers. No emails are printed.
    const token = await new Token({ key, keyId, issuerId, duration: 1000 }).getToken();
    const api = async (url, data) => {
      const res = await fetch("https://api.appstoreconnect.apple.com/v1/" + url, {
        method: data ? "POST" : "GET",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: data && JSON.stringify({ data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(`Apple answered ${res.status}: ${json.errors.map((e) => `${e.code} ${e.title}`).join(", ")}`);
      return json.data;
    };
    const store = (await api(`apps?filter[bundleId]=${identifier}`)).find((a) => a.attributes.bundleId === identifier);
    if (!store) throw new Error("NO_APP: no App Store Connect record for " + identifier);
    for (const b of await api(`builds?filter[app]=${store.id}&sort=-uploadedDate&limit=3`)) console.log(`BUILD ${b.attributes.version}: ${b.attributes.processingState}`);
    const group = (await api(`betaGroups?filter[app]=${store.id}`)).find((g) => g.attributes.isInternalGroup) || (await api("betaGroups", {
      type: "betaGroups", attributes: { name: "Jadwal", isInternalGroup: true, hasAccessToAllBuilds: true },
      relationships: { app: { data: { type: "apps", id: store.id } } },
    }));
    const testers = (await api(`betaGroups/${group.id}/betaTesters?limit=200`)).map((t) => t.attributes.email);
    const users = (await api("users?limit=200")).map((u) => u.attributes)
      .filter((u) => (u.roles || []).some((r) => r === "ACCOUNT_HOLDER" || r === "ADMIN") && !testers.includes(u.username));
    for (const u of users) {
      await api("betaTesters", {
        type: "betaTesters", attributes: { email: u.username, firstName: u.firstName, lastName: u.lastName },
        relationships: { betaGroups: { data: [{ type: "betaGroups", id: group.id }] } },
      });
    }
    console.log(`GROUP_READY ${group.attributes.name}: ${testers.length} before, ${users.length} added`);
    process.exit(0);
  }
  if (process.argv[3] === "ids") {
    // Only register the app and its extensions (the widget and the notification picture) with their App Groups capability. Apple's API can't create or link
    // the group itself: that is done once by hand on developer.apple.com, before the profiles are made.
    const { ensureBundleIdExistsWithNameAsync } = load("credentials/ios/appstore/ensureAppExists.js");
    const extensions = exp.extra.eas.build.experimental.ios.appExtensions, widget = extensions[0];
    const ids = [["Jadwal", identifier, { ...widget.entitlements, "aps-environment": "production" }], ...extensions.map((e) => [e === widget ? "Jadwal Widget" : "Jadwal Notify", e.bundleIdentifier, e.entitlements])];
    for (const [name, bundleIdentifier, entitlements] of ids) {
      await ensureBundleIdExistsWithNameAsync(this.appStore.authCtx, { name, bundleIdentifier }, { entitlements });
    }
    console.log("IDS_READY");
    process.exit(0);
  }
  await savePushKeyFromEnvAsync(this, app, { teamId, teamName: found.teamName });
};

require(require.resolve("@oclif/core", { paths: [cli] }))
  .execute({ dir: path.join(cli, "bin"), args: ["credentials:configure-build", "-p", "ios", "-e", "production"] })
  .catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });

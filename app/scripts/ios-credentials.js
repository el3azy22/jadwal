// Creates the iOS signing credentials (distribution certificate + App Store profile) inside an
// EAS workflow, using the App Store Connect team key saved on Expo: on the credentials page, or else in the
// secret variables EXPO_ASC_API_KEY_PATH (file) and EXPO_ASC_ISSUER_ID, which it then saves as credentials.
// EAS CLI only offers this through interactive prompts, and this project has no developer computer.
// The key is read in memory only: nothing secret is printed or written to disk.
// Usage: node scripts/ios-credentials.js <path to an installed eas-cli> [ids]
const fs = require("fs");
const path = require("path");

const cli = path.resolve(process.argv[2] || "node_modules/eas-cli");
const load = (p) => require(path.join(cli, "build", p));
const { CredentialsContext } = load("credentials/context.js");
const { resolveAscApiKeyForAppCredentialsAsync, AppStoreApiKeyPurpose } = load("credentials/ios/actions/AscApiKeyUtils.js");
const { AssignAscApiKey } = load("credentials/ios/actions/AssignAscApiKey.js");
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
  if (process.argv[3] === "ids") {
    // Only register the app and the widget with their App Groups capability. Apple's API can't create or link
    // the group itself: that is done once by hand on developer.apple.com, before the profiles are made.
    const { ensureBundleIdExistsWithNameAsync } = load("credentials/ios/appstore/ensureAppExists.js");
    const widget = exp.extra.eas.build.experimental.ios.appExtensions[0];
    const ids = [["Jadwal", identifier, exp.ios.entitlements], ["Jadwal Widget", widget.bundleIdentifier, widget.entitlements]];
    for (const [name, bundleIdentifier, entitlements] of ids) {
      await ensureBundleIdExistsWithNameAsync(this.appStore.authCtx, { name, bundleIdentifier }, { entitlements });
    }
    console.log("IDS_READY");
    process.exit(0);
  }
};

require(require.resolve("@oclif/core", { paths: [cli] }))
  .execute({ dir: path.join(cli, "bin"), args: ["credentials:configure-build", "-p", "ios", "-e", "production"] })
  .catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1; });

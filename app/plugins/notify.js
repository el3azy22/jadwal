// يضيف هدف «JadwalNotify»: الصورة الكبيرة للإشعار (Notification Content Extension). الكود في targets/notify
const fs = require('fs'), path = require('path'), { withDangerousMod, withXcodeProject } = require('expo/config-plugins');
const NAME = 'JadwalNotify';
const FONTS = ['alexandria/600SemiBold/Alexandria_600SemiBold.ttf', 'alexandria/700Bold/Alexandria_700Bold.ttf', 'playfair-display/600SemiBold/PlayfairDisplay_600SemiBold.ttf'];

/** ينسخ الكود والخطوط وشعارات القنوات في مجلد واحد، ويرجع أسماء الملفات */
function copy(root, dir) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const from = [...['targets/notify', 'assets/ch'].flatMap(d => fs.readdirSync(path.join(root, d)).map(f => path.join(root, d, f))).filter(f => path.basename(f) !== 'crests'),
    ...FONTS.map(f => path.join(path.dirname(require.resolve('@expo-google-fonts/alexandria/package.json', { paths: [root] })), '..', f))];
  from.forEach(f => fs.copyFileSync(f, path.join(dir, path.basename(f))));
  fs.cpSync(path.join(root, 'targets/notify/crests'), path.join(dir, 'crests'), { recursive: true });
  return from.map(f => path.basename(f));
}

module.exports = config => {
  const bundleIdentifier = `${config.ios.bundleIdentifier}.notify`, eas = config.extra?.eas ?? {}, ios = eas.build?.experimental?.ios ?? {};
  // EAS يحتاج يعرف الهدف عشان يجهز توقيعه
  if (!ios.appExtensions?.some(e => e.targetName === NAME)) config.extra = { ...config.extra, eas: { ...eas, build: { ...eas.build, experimental: { ...eas.build?.experimental, ios: { ...ios,
    appExtensions: [...(ios.appExtensions ?? []), { targetName: NAME, bundleIdentifier, entitlements: {} }] } } } } };
  config = withDangerousMod(config, ['ios', c => { copy(c.modRequest.projectRoot, path.join(c.modRequest.platformProjectRoot, NAME)); return c; }]);
  return withXcodeProject(config, c => {
    const p = c.modResults, o = p.hash.project.objects;
    if (p.pbxTargetByName(NAME)) return c;
    const files = copy(c.modRequest.projectRoot, path.join(c.modRequest.platformProjectRoot, NAME)), swift = files.filter(f => f.endsWith('.swift')), res = files.filter(f => /\.(png|jpg|ttf)$/.test(f));
    o.PBXTargetDependency ??= {}; o.PBXContainerItemProxy ??= {};
    const t = p.addTarget(NAME, 'app_extension', NAME, bundleIdentifier), g = p.addPbxGroup([], NAME, NAME);
    p.addToPbxGroup(g.uuid, p.getFirstProject().firstProject.mainGroup);
    p.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', t.uuid); p.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', t.uuid); p.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', t.uuid);
    // نضيف الملفات بأيدينا: addResourceFile يحتاج مجموعة اسمها Resources
    const add = (f, type, phase) => {
      const ref = p.generateUuid(), uuid = p.generateUuid(), q = `"${f}"`;
      o.PBXFileReference[ref] = { isa: 'PBXFileReference', lastKnownFileType: type, path: q, sourceTree: '"<group>"' }; o.PBXFileReference[`${ref}_comment`] = f;
      o.PBXGroup[g.uuid].children.push({ value: ref, comment: f });
      if (!phase) return;
      o.PBXBuildFile[uuid] = { isa: 'PBXBuildFile', fileRef: ref, fileRef_comment: f }; o.PBXBuildFile[`${uuid}_comment`] = `${f} in ${phase}`;
      p.buildPhaseObject(`PBX${phase}BuildPhase`, phase, t.uuid).files.push({ value: uuid, comment: `${f} in ${phase}` });
    };
    swift.forEach(f => add(f, 'sourcecode.swift', 'Sources'));
    res.forEach(f => add(f, f.endsWith('.ttf') ? 'file' : f.endsWith('.jpg') ? 'image.jpeg' : 'image.png', 'Resources'));
    add('Info.plist', 'text.plist.xml'); add('crests', 'folder', 'Resources');
    const list = o.XCConfigurationList[t.pbxNativeTarget.buildConfigurationList];
    for (const { value } of list.buildConfigurations) {
      const b = o.XCBuildConfiguration[value], release = b.name === 'Release';
      Object.assign(b.buildSettings, {
        PRODUCT_NAME: '"$(TARGET_NAME)"', PRODUCT_BUNDLE_IDENTIFIER: `"${bundleIdentifier}"`, INFOPLIST_FILE: `${NAME}/Info.plist`, GENERATE_INFOPLIST_FILE: 'NO',
        CODE_SIGN_STYLE: 'Automatic', SWIFT_VERSION: '5.0', TARGETED_DEVICE_FAMILY: '1', IPHONEOS_DEPLOYMENT_TARGET: c.ios?.deploymentTarget ?? '16.4',
        MARKETING_VERSION: `"${c.version}"`, CURRENT_PROJECT_VERSION: `"${c.ios?.buildNumber ?? '1'}"`, APPLICATION_EXTENSION_API_ONLY: 'YES', SKIP_INSTALL: 'YES',
        // بدونها النظام ما يحمّل المكتبة (الكود يستعمل البروتوكول بس)، والإضافة توقف أول ما تفتح
        OTHER_LDFLAGS: '"-Wl,-needed_framework,UserNotificationsUI"',
        SWIFT_OPTIMIZATION_LEVEL: release ? '"-O"' : '"-Onone"', ...(c.ios?.appleTeamId ? { DEVELOPMENT_TEAM: c.ios.appleTeamId } : {}),
      });
    }
    return c;
  });
};

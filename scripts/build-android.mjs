#!/usr/bin/env node
/**
 * Builds a standalone release APK of Personal Utility. It runs without Metro or a network.
 *
 *   pnpm build              Build dist/android/personal-utility-<version>.apk
 *   pnpm build:install      Build, then install and open it on the connected device/emulator
 *
 *   ANDROID_ABIS=all pnpm build   Build for every CPU architecture (default: arm64-v8a)
 *
 * The APK is signed with the Android debug key: fine for your own devices, not for the Play Store.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID_DIR = path.join(ROOT, 'android');
const APK_SOURCE = path.join(ANDROID_DIR, 'app/build/outputs/apk/release/app-release.apk');
const OUTPUT_DIR = path.join(ROOT, 'dist/android');
const ALL_ABIS = 'armeabi-v7a,arm64-v8a,x86,x86_64';

const install = process.argv.includes('--install');
const appConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')).expo;
const androidHome = process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk');

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

function step(message) {
  console.log(`\n▶ ${message}`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: { ...process.env, ANDROID_HOME: androidHome },
    ...options,
  });
  if (result.error) {
    fail(`Could not run ${command}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`${command} ${args.join(' ')} failed (exit code ${result.status}).`);
  }
}

if (!fs.existsSync(androidHome)) {
  fail(`Android SDK not found at ${androidHome}. Install Android Studio or set ANDROID_HOME.`);
}

const started = Date.now();

// Keeps android/ in sync with app.json and config plugins. Does not delete build caches.
step('Syncing native project with app.json (expo prebuild)');
run('pnpm', ['exec', 'expo', 'prebuild', '--platform', 'android', '--no-install'], { cwd: ROOT });

const gradleArgs = ['assembleRelease', '--build-cache'];
const abis = process.env.ANDROID_ABIS === 'all' ? ALL_ABIS : process.env.ANDROID_ABIS;
if (abis) {
  gradleArgs.push(`-PreactNativeArchitectures=${abis}`);
}

step(`Building release APK${abis ? ` for ${abis}` : ''} (Gradle)`);
run('./gradlew', gradleArgs, { cwd: ANDROID_DIR });

if (!fs.existsSync(APK_SOURCE)) {
  fail(`Gradle finished but no APK was found at ${APK_SOURCE}.`);
}
fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const apkPath = path.join(OUTPUT_DIR, `personal-utility-${appConfig.version}.apk`);
fs.copyFileSync(APK_SOURCE, apkPath);

const sizeMb = (fs.statSync(apkPath).size / 1024 / 1024).toFixed(1);
const minutes = ((Date.now() - started) / 60000).toFixed(1);
console.log(`\n✔ Built ${path.relative(ROOT, apkPath)} (${sizeMb} MB) in ${minutes} min`);

if (install) {
  const adb = path.join(androidHome, 'platform-tools/adb');
  step('Installing on the connected device');
  run(adb, ['install', '-r', apkPath]);
  run(
    adb,
    [
      'shell',
      'monkey',
      '-p',
      appConfig.android.package,
      '-c',
      'android.intent.category.LAUNCHER',
      '1',
    ],
    {
      stdio: 'ignore',
    },
  );
  console.log('✔ Installed and opened Personal Utility');
}

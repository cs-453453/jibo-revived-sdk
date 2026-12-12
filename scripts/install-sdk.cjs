#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const source = path.resolve(__dirname, '..');
const profile = process.env.JIBO_SDK_PROFILE || path.join(os.homedir(), '.jibo-sdk-pulsar');
const [archiveArg, firmwareArg] = process.argv.slice(2);
if (!archiveArg || !firmwareArg || process.argv.length !== 4) {
  console.error('Usage: node scripts/install-sdk.cjs <Atom SDK 3.9.10 archive> <Jibo 6.4.0 package directory>');
  process.exit(2);
}
const archive = path.resolve(archiveArg);
const firmware = path.resolve(firmwareArg);
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if (digest(archive) !== '74e899433090fa58d314510fff3e8ec72f341707ea3d30db479dc5a32daa463b') {
  throw new Error('Unsupported Atom SDK 3.9.10 archive checksum');
}
const manifest = JSON.parse(fs.readFileSync(path.join(firmware, 'package.json'), 'utf8'));
if (manifest.name !== 'jibo' || manifest.version !== '6.4.0' ||
    !fs.existsSync(path.join(firmware, 'node_modules/jibo-loader/package.json'))) {
  throw new Error('Select the Jibo 6.4.0 package directory including its runtime dependencies');
}

function run(command, args, cwd, env = process.env) {
  const child = spawnSync(command, args, { cwd, env, stdio: 'inherit', windowsHide: true });
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error(command + ' failed with status ' + child.status);
}

// Invoking npm through its JavaScript entry point avoids Windows shell quoting.
const npmCommand = process.platform === 'win32' ? process.execPath : 'npm';
const npmEntry = process.platform === 'win32'
  ? [path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')] : [];
function npm(args, cwd, env) {
  run(npmCommand, [...npmEntry, ...args], cwd, env);
}
function copy(from, to) {
  fs.cpSync(from, to, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true });
}
function extract(archive, directory) {
  fs.mkdirSync(directory, { recursive: true });
  run('tar', ['-xf', archive, '--strip-components=1', '-C', directory], directory);
}

fs.mkdirSync(path.join(profile, 'packages'), { recursive: true });
const stage = fs.mkdtempSync(path.join(profile, '.sdk-install-'));
try {
  const sdk = path.join(stage, 'jibo-sdk');
  const legacy = path.join(stage, 'legacy');
  extract(archive, sdk);
  fs.rmSync(path.join(sdk, 'npm-shrinkwrap.json'), { force: true });
  fs.mkdirSync(legacy);
  for (const [directory, prefix] of [[sdk, 'sdk'], [legacy, 'simulator']]) {
    for (const name of ['package.json', 'package-lock.json']) {
      copy(path.join(source, 'locks', prefix + '-' + name), path.join(directory, name));
    }
    npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], directory);
  }
  npm(['rebuild', 'electron-prebuilt', '--foreground-scripts'], sdk, {
    ...process.env, npm_config_arch: 'x64'
  });

  const runtime = path.join(sdk, 'node_modules/jibo');
  copy(path.join(firmware, 'node_modules'), path.join(runtime, 'node_modules'));
  const runtimeBundle = path.join(runtime, 'lib/jibo.js');
  const javascript = fs.readFileSync(runtimeBundle, 'utf8');
  if (!javascript.includes('GLOBAL.JIBO = {}')) throw new Error('Unexpected Jibo runtime bundle');
  fs.writeFileSync(runtimeBundle, javascript.replace('GLOBAL.JIBO = {}', 'global.JIBO = {}'));

  const assets = require(path.join(source, 'locks/release-assets.json'));
  for (const name of ['jibo-anim-db-3.4.0.tgz', 'jibo-flow-core-1.4.0.tgz', 'jibo-keyframes-2.8.0.tgz']) {
    const asset = assets.find(item => item.name === name);
    const file = path.join(stage, name);
    run('curl', ['-fLsS', '--retry', '2', asset.url, '-o', file], stage);
    if ('sha256:' + digest(file) !== asset.digest) throw new Error('Invalid release checksum: ' + name);
    const target = path.join(runtime, 'node_modules', name.replace(/-[0-9].*$/, ''));
    fs.rmSync(target, { recursive: true, force: true });
    extract(file, target);
  }

  const patch = path.join(source, 'patches/pulsar-sdk.patch');
  run('git', ['apply', '--check', patch], sdk);
  run('git', ['apply', patch], sdk);
  copy(path.join(source, 'lib'), path.join(sdk, 'lib'));

  const simulatorModules = path.join(sdk, 'node_modules/jibo-cli/simulator/node_modules');
  fs.mkdirSync(simulatorModules, { recursive: true });
  for (const name of fs.readdirSync(path.join(legacy, 'node_modules'))) {
    if (['.bin', '.package-lock.json', 'electron-prebuilt', 'jibo-cli'].includes(name)) continue;
    copy(path.join(legacy, 'node_modules', name), path.join(simulatorModules, name));
  }
  copy(runtime, path.join(simulatorModules, 'jibo'));
  npm(['pack', 'load-bmfont@1.3.1', '--silent'], stage);
  const font = path.join(simulatorModules, 'load-bmfont');
  fs.rmSync(font, { recursive: true, force: true });
  extract(path.join(stage, 'load-bmfont-1.3.1.tgz'), font);

  const destination = path.join(profile, 'packages/jibo-sdk');
  let backup;
  if (fs.existsSync(destination)) {
    const backupDir = fs.mkdtempSync(path.join(profile, 'jibo-sdk-backup-'));
    backup = path.join(backupDir, 'jibo-sdk');
    fs.renameSync(destination, backup);
  }
  try {
    fs.renameSync(sdk, destination);
  } catch (error) {
    if (backup) fs.renameSync(backup, destination);
    throw error;
  }
  console.log('Installed Jibo SDK at ' + destination);
  if (backup) console.log('Previous SDK saved at ' + backup);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}

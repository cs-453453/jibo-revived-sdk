'use strict';

const fs = require('node:fs');
const path = require('node:path');

const [output, tag, repository] = process.argv.slice(2);
if (!output || !/^pulsar-v\d+\.\d+\.\d+$/.test(tag || '') ||
    !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository || '')) {
  throw new Error('Usage: node scripts/build-pages.cjs <output> <pulsar-vX.Y.Z> <owner/repository>');
}

const root = path.resolve(__dirname, '..');
fs.mkdirSync(output, { recursive: true });
for (const [source, destination] of [
  ['web/index.html', 'index.html'],
  ['web/studio.css', 'studio.css'],
  ['web/studio.js', 'studio.js'],
  ['web/simulator.js', 'simulator.js'],
  ['web/robot.js', 'robot.js'],
  ['assets/jibo.png', 'jibo.png'],
  ['example/index.html', 'example.html']
]) {
  fs.copyFileSync(path.join(root, source), path.join(output, destination));
}
fs.writeFileSync(path.join(output, '.nojekyll'), '');
fs.writeFileSync(path.join(output, 'release.json'), JSON.stringify({
  pulsar: tag.slice('pulsar-v'.length),
  url: 'https://github.com/' + repository + '/releases/tag/' + tag
}, null, 2) + '\n');

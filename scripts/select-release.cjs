'use strict';

const fs = require('node:fs');
const upstream = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).flat();
const downstream = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).flat();
const tagPattern = /^v[0-9]+\.[0-9]+\.[0-9]+$/;
const versionParts = tag => tag.slice(1).split('.').map(Number);
function compare(a, b) {
  const x = versionParts(a);
  const y = versionParts(b);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

const stable = upstream.filter(release => !release.draft && !release.prerelease && tagPattern.test(release.tag_name));
stable.sort((a, b) => compare(a.tag_name, b.tag_name));
const published = downstream.filter(release => !release.draft &&
  release.tag_name.startsWith('pulsar-') && tagPattern.test(release.tag_name.slice(7)));
const tags = published.map(release => release.tag_name.slice(7)).sort(compare);
const highest = tags.at(-1);
const next = highest ? stable.find(release => compare(release.tag_name, highest) > 0) : stable.at(-1);
if (next) process.stdout.write(JSON.stringify(next) + '\n');

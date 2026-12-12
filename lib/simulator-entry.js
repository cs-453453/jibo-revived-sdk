'use strict';

const fs = require('fs');
const path = require('path');

module.exports = function findSimulatorEntry(configuredDirectory, projectDirectory) {
  const directory = (configuredDirectory || '').trim() || '${project}';
  const usesProject = directory.includes('${project}') || !path.isAbsolute(directory);
  if (usesProject && !projectDirectory) {
    atom.notifications.addError('Open a project folder before running the Jibo Simulator.');
    return;
  }

  const expanded = directory.replace(/\$\{project\}/g, () => projectDirectory);
  const entry = path.resolve(projectDirectory || '', expanded, 'index.html');
  try {
    if (fs.statSync(entry).isFile()) return entry;
  } catch {
    // Report the same path for missing or inaccessible entries.
  }

  atom.notifications.addError('Jibo Simulator could not open index.html', {
    detail: entry
  });
};

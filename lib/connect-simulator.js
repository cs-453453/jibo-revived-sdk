'use strict';

const http = require('http');
const { setTimeout, clearTimeout } = require('timers');

module.exports = function checkRegistry(url, onReady) {
  let finished = false;
  let request;
  const timeout = setTimeout(() => {
    finish('Connection timed out.');
    request.destroy();
  }, 4000);

  function finish(message) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    if (message) {
      atom.notifications.addError('Jibo registry is unavailable', {
        detail: url + '\n' + message,
        dismissable: true
      });
    }
    onReady(!message);
  }

  request = http.get(url, response => {
    response.resume();
    const status = response.statusCode;
    finish(status >= 200 && status < 300 ? '' : 'HTTP ' + status);
  });
  request.on('error', error => finish(error.message));
  return request;
};

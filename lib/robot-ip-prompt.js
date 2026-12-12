'use strict';

const { isIPv4 } = require('net');
const { Disposable } = require('atom');

const hostSetting = 'jibo-sdk.RunConfiguration.host';
const modeSetting = 'jibo-sdk.RunConfiguration.type';

module.exports = function registerRobotIpPrompt() {
  let panel;
  let previousFocus;
  const form = document.createElement('form');
  form.className = 'jibo-robot-ip-prompt';
  form.innerHTML = `
    <label class="block">
      Jibo IP address
      <input class="input-text native-key-bindings" type="text"
             placeholder="192.168.1.25" autocomplete="off" spellcheck="false">
    </label>
    <div class="text-error" role="alert"></div>
    <div class="block">
      <button class="btn btn-primary" type="submit">Use Robot</button>
      <button class="btn" type="button">Cancel</button>
    </div>
  `;
  const input = form.querySelector('input');
  const error = form.querySelector('[role="alert"]');

  function close() {
    if (!panel) return;
    panel.destroy();
    panel = null;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  }

  function show() {
    if (!panel) {
      previousFocus = document.activeElement;
      input.value = atom.config.get(hostSetting) || '';
      error.textContent = '';
      panel = atom.workspace.addModalPanel({ item: form });
    } else if (!panel.isVisible()) {
      previousFocus = document.activeElement;
      panel.show();
    }
    input.focus();
    input.select();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const host = input.value.trim();
    if (!isIPv4(host)) {
      error.textContent = 'Enter a valid IPv4 address.';
      input.focus();
      return;
    }
    atom.config.set(hostSetting, host);
    atom.config.set(modeSetting, 'remote');
    close();
  });

  form.querySelector('[type="button"]').addEventListener('click', close);
  form.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });

  const command = atom.commands.add('body', 'jibo-sdk:set-robot-ip', show);
  if (!atom.config.get(hostSetting)) show();

  return new Disposable(() => {
    command.dispose();
    close();
  });
};

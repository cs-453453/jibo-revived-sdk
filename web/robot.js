'use strict';

(() => {
  const form = document.getElementById('robot-connect');
  const hostField = document.getElementById('robot-host');
  const status = document.getElementById('robot-status');
  const disconnect = document.getElementById('disconnect');
  const speechForm = document.getElementById('robot-speech');
  let controller;
  let speechUrl;

  function privateIpv4(ip) {
    const parts = ip.split('.');
    if (parts.length !== 4 || !parts.every(part => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255)) return false;
    const [first, second] = parts.map(Number);
    return first === 10 || (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168);
  }

  function clearConnection() {
    controller?.abort();
    controller = undefined;
    speechUrl = undefined;
    speechForm.hidden = true;
    disconnect.hidden = true;
  }

  async function localRequest(url, signal, options = {}) {
    const deadline = AbortSignal.timeout(8000);
    return fetch(url, {
      ...options, cache: 'no-store', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', targetAddressSpace: 'local',
      signal: AbortSignal.any([signal, deadline])
    });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    clearConnection();
    const host = hostField.value.trim();
    if (!privateIpv4(host)) {
      status.textContent = 'Enter a private IPv4 address for your development Jibo.';
      return;
    }
    const current = new AbortController();
    controller = current;
    disconnect.hidden = false;
    status.textContent = 'Connecting to the robot registry…';
    try {
      const response = await localRequest('http://' + host + ':8181/registry', current.signal);
      if (!response.ok) throw new Error('Registry returned HTTP ' + response.status);
      const registry = await response.json();
      if (!Array.isArray(registry.records)) throw new Error('The reply is not a Jibo registry.');
      if (controller !== current) return;
      const tts = registry.records.find(record => record?.name === 'tts' &&
        Number.isInteger(record.port) && record.port >= 1 && record.port <= 65535);
      // Keep all requests on the explicitly selected device, even if a record advertises another host.
      speechUrl = tts ? 'http://' + host + ':' + tts.port + '/tts_speak' : undefined;
      speechForm.hidden = !speechUrl;
      status.textContent = 'Connected · ' + registry.records.length + ' services';
    } catch (error) {
      if (controller !== current) return;
      clearConnection();
      status.textContent = error.name === 'TimeoutError' ? 'The robot registry timed out.' :
        error instanceof TypeError ? 'Connection failed. Check the robot IP and Chrome’s local network permission.' : error.message;
    }
  });

  disconnect.addEventListener('click', () => {
    clearConnection();
    status.textContent = 'Disconnected';
  });

  speechForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!speechUrl || !controller) return;
    const phrase = document.getElementById('robot-phrase').value.trim().slice(0, 240);
    if (!phrase) return;
    const current = controller;
    const button = speechForm.querySelector('button');
    button.disabled = true;
    status.textContent = 'Sending speech to Jibo…';
    try {
      const response = await localRequest(speechUrl, current.signal, {
        method: 'POST',
        body: JSON.stringify({ prompt: phrase, locale: 'en-us', voice: 'griffin', mode: 'text' })
      });
      if (!response.ok) throw new Error('Speech service returned HTTP ' + response.status);
      if (current === controller) status.textContent = 'Robot accepted the speech request.';
    } catch (error) {
      if (current === controller) status.textContent = error instanceof TypeError
        ? 'The browser could not reach the robot speech service.'
        : error.message;
    } finally {
      button.disabled = false;
    }
  });
})();

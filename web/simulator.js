'use strict';

(() => {
  const frame = document.getElementById('preview');
  const eye = document.querySelector('.robot-eye');
  const caption = document.getElementById('sim-caption');

  function speak(value) {
    if (typeof value !== 'string' || !value.trim()) return;
    const phrase = value.trim().slice(0, 240);
    caption.textContent = phrase;
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(phrase));
    }
  }

  document.getElementById('sim-speech').addEventListener('submit', event => {
    event.preventDefault();
    speak(document.getElementById('sim-phrase').value);
  });

  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || !event.data || typeof event.data !== 'object') return;
    const { type, text, x, y } = event.data;
    if (type === 'jibo-sim-speak') speak(text);
    if (type === 'jibo-sim-look' && Number.isFinite(x) && Number.isFinite(y)) {
      const clamp = value => Math.max(-1, Math.min(1, value));
      eye.style.transform = 'translate(' + clamp(x) * 16 + 'px,' + clamp(y) * 13 + 'px)';
    }
  });
})();

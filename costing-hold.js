window.KeySuiteCostingHold = function (button, canStart, unlock) {
  button.dataset.costingHold = '';
  let timer, interval;
  function cancel() {
    clearTimeout(timer);
    clearInterval(interval);
    if (timer !== undefined) button.textContent = 'Hold 3s to Edit';
    timer = undefined;
    button.classList.remove('holding');
  }
  function start(event) {
    if (timer !== undefined || !canStart() || event.repeat) return;
    if (event.type === 'pointerdown' && event.button !== 0) return;
    if (event.type === 'keydown' && ![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    const startTime = performance.now();
    const tick = () => {
      const remaining = Math.max(0, 3000 - performance.now() + startTime);
      button.textContent = `Edit in ${(remaining / 1000).toFixed(1)}s`;
    };
    button.classList.add('holding');
    tick();
    interval = setInterval(tick, 100);
    timer = setTimeout(() => {
      cancel();
      if (canStart()) unlock();
    }, 3000);
  }
  for (const event of ['pointerdown', 'keydown']) button.addEventListener(event, start);
  for (const event of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'])
    button.addEventListener(event, cancel);
  button.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('KEYSUITE_PAGE_CHANGED', cancel);
  return cancel;
};

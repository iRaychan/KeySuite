(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KeySuiteVelocityEnvelope = api;
})(globalThis, function () {
  'use strict';
  const velocity = 10.33;
  const preferenceKey = 'keysuite:velocity-limit';
  const enabled = () => {
    try { return globalThis.localStorage?.getItem(preferenceKey) !== 'off'; }
    catch (_) { return true; }
  };
  const save = value => {
    try { globalThis.localStorage?.setItem(preferenceKey, value ? 'on' : 'off'); }
    catch (_) { /* The current view retains the preference in memory. */ }
  };
  function flowLimitM3h(dischargeMm) {
    return velocity * Math.PI * (dischargeMm / 1000) ** 2 / 4 * 3600;
  }
  function maximum(diameter, referenceDiameters, originalMaximum, limit) {
    const raw = originalMaximum(diameter);
    if (!Number.isFinite(limit)) return raw;
    const references = [...new Set(referenceDiameters)].sort((a, b) => b - a);
    const largest = references[0];
    if (originalMaximum(largest) <= limit) return Math.min(raw, limit);
    const firstWithin = references.find(d => originalMaximum(d) <= limit);
    // If every reference exceeds the limit, there is no lower interpolation anchor.
    if (firstWithin === undefined) return Math.min(raw, limit);
    if (diameter <= firstWithin) return Math.min(raw, limit);
    const anchorFlow = originalMaximum(firstWithin);
    const interpolated = anchorFlow + (diameter - firstWithin) /
      (largest - firstWithin) * (limit - anchorFlow);
    return Math.min(raw, limit, interpolated);
  }
  let override;
  const isEnabled = () => override ?? enabled();
  function setEnabled(value) {
    override = value;
    save(value);
  }
  function maximumForPump(pump, diameter, originalMaximum) {
    if (!/^(es|iso|hsc)-/i.test(pump.id || '') || !isEnabled()) return originalMaximum(diameter);
    const discharge = Number(String(pump.dimensions?.discharge || '').match(/DN\s*(\d+)/i)?.[1]);
    const modelDischarge = Number(String(pump.model || '').replace(/^(ES|ISO|HSC)\s+/i, '')
      .split('-')[/^es-/i.test(pump.id) ? 0 : 1]);
    const dn = discharge || modelDischarge;
    return maximum(diameter, pump.impellers, originalMaximum, dn > 0 ? flowLimitM3h(dn) / 3.6 : Infinity);
  }
  function split(series) {
    if (!Number.isFinite(series.allowedMax) || series.allowedMax >= series.max - 1e-8) return [series];
    const at = Math.max(series.min, series.allowedMax);
    const unavailable = {...series, min:at, color:'#8b949e', opacity:1, dash:'2 4', label:'', selected:false};
    return at > series.min ? [{...series, max:at}, unavailable] : [unavailable];
  }
  function mount(panel, onChange) {
    if (!panel) return;
    panel.classList.add('velocity-options');
    const row = document.createElement('div');
    row.id = 'velocityMoreOptions';
    row.className = 'velocity-options-row';
    row.hidden = true;
    panel.append(row);
    for (const label of panel.querySelectorAll('#engineDriven, [data-engine-battery]')) {
      row.append(label.closest('label'));
    }
    const label = document.createElement('label');
    label.className = 'bare-shaft-option';
    label.innerHTML = '<span>Velocity Limit</span><span class="bare-check"><input id="velocityLimit" type="checkbox"> Velocity Limit</span>';
    row.insertBefore(label, row.querySelector('[data-engine-battery]'));
    const input = label.querySelector('input');
    input.checked = isEnabled();
    input.onchange = () => { setEnabled(input.checked); onChange(); };
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'velocity-options-toggle';
    arrow.setAttribute('aria-controls', row.id);
    const draw = () => {
      arrow.textContent = row.hidden ? '▾' : '▴';
      arrow.setAttribute('aria-expanded', String(!row.hidden));
      arrow.setAttribute('aria-label', row.hidden ? 'Expand options' : 'Collapse options');
    };
    arrow.onclick = () => { row.hidden = !row.hidden; draw(); };
    panel.append(arrow);
    draw();
    window.addEventListener('storage', event => {
      if (event.key !== preferenceKey) return;
      override = undefined;
      input.checked = isEnabled();
      onChange();
    });
  }
  return {flowLimitM3h, maximum, maximumForPump, split, mount, isEnabled, setEnabled};
});

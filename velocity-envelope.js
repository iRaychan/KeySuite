(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KeySuiteVelocityEnvelope = api;
})(globalThis, function () {
  'use strict';
  const velocity = 10.33;
  const preferenceKey = 'keysuite:velocity-limit';
  const account = () => {
    try { return globalThis.parent?.KeySuiteAuth || globalThis.KeySuiteAuth; }
    catch (_) { return null; }
  };
  const key = () => preferenceKey + ':' + (account()?.getSession?.()?.user?.id || 'local');
  const memory = new Map();
  const enabled = () => {
    try { return (globalThis.localStorage?.getItem(key()) ?? memory.get(key())) !== 'off'; }
    catch (_) { return memory.get(key()) !== 'off'; }
  };
  const save = value => {
    memory.set(key(), value ? 'on' : 'off');
    try { globalThis.localStorage?.setItem(key(), value ? 'on' : 'off'); }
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
  const isEnabled = enabled;
  async function setEnabled(value) {
    save(value);
    const auth = account(), uid = auth?.getSession?.()?.user?.id, client = auth?.getClient?.();
    if (!uid || !client) return;
    const result = await client.from('ks_selector_display_settings').upsert({
      user_id:uid, selector_family:'VELOCITY', settings:{enabled:value}, updated_at:new Date().toISOString()
    }, {onConflict:'user_id,selector_family'});
    if (result.error) throw result.error;
  }
  async function loadPreference() {
    const auth = account(), uid = auth?.getSession?.()?.user?.id, client = auth?.getClient?.();
    if (!uid || !client) return;
    const storageKey = key();
    const previous = globalThis.localStorage?.getItem(storageKey);
    const result = await client.from('ks_selector_display_settings').select('settings')
      .eq('user_id',uid).eq('selector_family','VELOCITY').maybeSingle();
    if (!result.error && key() === storageKey && previous === globalThis.localStorage?.getItem(storageKey)) {
      save(result.data?.settings?.enabled !== false);
      globalThis.dispatchEvent(new Event('keysuite-velocity-preference'));
    }
  }
  function applies(pump) {
    return /^(es|iso|hsc)-/i.test(pump.id || '');
  }
  function maximumForPump(pump, diameter, originalMaximum, apply = isEnabled()) {
    if (!applies(pump) || !apply) return originalMaximum(diameter);
    const discharge = Number(String(pump.dimensions?.discharge || '').match(/DN\s*(\d+)/i)?.[1]);
    const modelDischarge = Number(String(pump.model || '').replace(/^(ES|ISO|HSC)\s+/i, '')
      .split('-')[/^es-/i.test(pump.id) ? 0 : 1]);
    const dn = discharge || modelDischarge;
    return maximum(diameter, pump.impellers, originalMaximum, dn > 0 ? flowLimitM3h(dn) / 3.6 : Infinity);
  }
  function showComplianceLabel(pump, originalMaximum) {
    if (!applies(pump) || isEnabled()) return true;
    return pump.impellers.every(d => originalMaximum(d) - maximumForPump(pump, d, originalMaximum, true) < 1e-7);
  }
  function split(series) {
    if (!Number.isFinite(series.allowedMax) || series.allowedMax >= series.max - 1e-8) return [series];
    const at = Math.max(series.min, series.allowedMax);
    const unavailable = {...series, min:at, color:'#8b949e', opacity:1, dash:'2 4'};
    return at > series.min ? [{...series, max:at, label:''}, unavailable] : [unavailable];
  }
  function bind(input, onChange) {
    const sync = () => {
      if (input.checked === isEnabled()) return;
      input.checked = isEnabled();
      onChange();
    };
    input.checked = isEnabled();
    input.onchange = () => {
      setEnabled(input.checked).catch(error => console.warn('Velocity preference:', error));
      onChange();
    };
    globalThis.addEventListener('storage', event => { if (event.key === key()) sync(); });
    globalThis.addEventListener('keysuite-velocity-preference', sync);
    const refresh=()=>loadPreference().catch(error => console.warn('Velocity preference:', error));
    try { globalThis.parent?.addEventListener('KEYSUITE_AUTH_CONTEXT_READY',refresh); } catch (_) { /* Standalone selector. */ }
    refresh();
  }
  function mount(panel, onChange) {
    if (!panel || panel.querySelector('.velocity-options-row')) return;
    panel.classList.add('velocity-options');
    const row = document.createElement('div');
    row.id = 'velocityMoreOptions';
    row.className = 'velocity-options-row';
    row.hidden = true;
    panel.append(row);
    for (const label of panel.querySelectorAll('#engineDriven, [data-engine-battery]')) {
      const field = label.closest('label');
      if (field) row.append(field);
    }
    const label = document.createElement('label');
    label.className = 'velocity-check';
    label.innerHTML = '<span>Use Velocity Limit</span><span class="bare-check"><input id="velocityLimit" type="checkbox"> Use Velocity Limit</span>';
    row.append(label);
    const input = label.querySelector('input');
    bind(input, onChange);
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
  }
  function rankCandidates(core, database, options) {
    const normal = core.selectPumpsMulti(database, options);
    if (!isEnabled()) return normal;
    const eligible = new Set(normal.flatMap(row => [row, ...(row.eligibleVariants || [])]).map(row => row.pump.id));
    const exceeded = core.selectPumpsMulti(database, {...options, ignoreVelocity:true, groupVariants:false})
      .filter(row => applies(row.pump) && !eligible.has(row.pump.id) &&
        row.dutyPoints.some(duty => !core.withinEnvelope(row.pump, duty.impellerMm ?? row.impellerMm,
          duty.speedRatio ?? row.speedRatio, duty.perPumpFlowLps)))
      .map(row => ({...row, velocityExceeded:true}));
    return normal.concat(exceeded);
  }

  function renderLeastFavourable(container, rows, formatModel, open) {
    if (!container || !rows.length) return;
    const section = document.createElement('section');
    section.className = 'velocity-least-favourable';
    const title = document.createElement('h3');
    title.textContent = 'Least Favourable — Velocity Exceeded';
    section.append(title);
    for (const row of rows) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'alt velocity-result-warning';
      button.textContent = formatModel(row) + ' · Velocity exceeded';
      button.onclick = () => open(row);
      section.append(button);
    }
    container.append(section);
  }

  return {rankCandidates, renderLeastFavourable, flowLimitM3h, maximum, maximumForPump, showComplianceLabel, split, mount, bind, isEnabled, setEnabled};
});

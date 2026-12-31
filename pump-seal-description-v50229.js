(() => {
  'use strict';
  function mechanicalSeal(face, elastomer) {
    const raw = String(face ?? '').trim();
    const key = raw.toLowerCase().replace(/[^a-z]/g, '');
    const faces = {
      carbonceramic:'Ca v Ce', carbonceramiccace:'Ca v Ce', cace:'Ca v Ce', carcer:'Ca v Ce',
      siliconcarbide:'SiC v SiC', siliconcarbidesicsic:'SiC v SiC', sicsic:'SiC v SiC', sicvsic:'SiC v SiC',
      tungsten:'TC v TC', tungstentuctuc:'TC v TC', tctc:'TC v TC', tcvtc:'TC v TC',
      tungstencarbide:'TC v TC', tungstencarbidetctc:'TC v TC'
    }[key];
    const rubber = String(elastomer ?? '').trim();
    const isDefault = (!raw || faces === 'Ca v Ce') && (!rubber || /^viton$/i.test(rubber));
    if (isDefault) return 'Mechanical Seal';
    const details = [faces, rubber].filter(Boolean);
    return details.length ? 'Mechanical Seal (' + details.join(' / ') + ')' : 'Mechanical Seal';
  }
  window.KeySuitePumpSealDescription = Object.freeze({mechanicalSeal});
})();

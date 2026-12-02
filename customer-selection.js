(() => {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const key = row => row.customerEntityKey || row.customer_entity_key || 'account:' + row.id;
  const name = row => row.company || row.company_name || 'Unnamed customer';
  const owner = row => {
    const email = row.assignedUserEmail || row.assigned_user_email || '';
    return window.KEYSUITE_SECURE_DATA?.users?.find(user => user.email?.toLowerCase() === email.toLowerCase())?.name || email;
  };
  const contactName = contact => [contact.prefix, contact.name].filter(Boolean).join(' ');
  function groups(rows) {
    const byIdentity = new Map();
    for (const row of rows) {
      const identity = key(row);
      if (!byIdentity.has(identity)) byIdentity.set(identity, {key:identity, name:name(row), rows:[]});
      byIdentity.get(identity).rows.push(row);
    }
    const result = [...byIdentity.values()];
    const sameName = new Map();
    for (const group of result) {
      const label = group.name.trim().toLowerCase();
      sameName.set(label, (sameName.get(label) || 0) + 1);
      group.rows.sort((a,b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id)));
    }
    for (const group of result) {
      const first = group.rows[0];
      const hint = first.brnNumber || first.business_registration_no || first.address || owner(first) || first.id;
      group.label = sameName.get(group.name.trim().toLowerCase()) > 1 ? group.name + ' · ' + hint : group.name;
    }
    const labels = new Map();
    for (const group of result) labels.set(group.label,(labels.get(group.label) || 0) + 1);
    for (const group of result) if (labels.get(group.label) > 1) group.label += ' · ' + String(group.rows[0].id).slice(-8);
    return result.sort((a,b) => a.label.localeCompare(b.label));
  }
  function choices(group) {
    const multiple = group.rows.length > 1;
    return group.rows.flatMap(row => {
      const contacts = (row.contacts || []).map((contact,index) => ({row,index,label:contactName(contact)}))
        .filter(choice => choice.label);
      if (contacts.length) return contacts.map(choice => ({...choice,label:choice.label +
        (multiple && owner(row) && owner(row) !== row.contacts[choice.index].name ? ' · ' + owner(row) : '')}));
      return [{row,index:null,label:[owner(row), 'No saved contact'].filter(Boolean).join(' · ')}];
    });
  }
  function accountOptions(rows, current, label = row => owner(row) || row.id) {
    return groups(rows).map(group => '<optgroup label="' + escape(group.label) + '">' +
      group.rows.map(row => '<option value="' + escape(row.id) + '"' + (String(row.id) === String(current) ? ' selected' : '') +
      '>' + escape(label(row)) + '</option>').join('') + '</optgroup>').join('');
  }
  // Preserve the existing native customer-ID control and its change listeners.
  // The two visible controls choose the company, then the commercial account.
  function mountAccountPicker(target, rows, current, label = row => owner(row) || name(row)) {
    let picker = target.previousElementSibling;
    if (!picker?.classList.contains('customer-account-picker')) {
      picker = document.createElement('div');
      picker.className = 'customer-account-picker';
      picker.innerHTML = '<select aria-label="Customer company"></select><select aria-label="Customer pricing account"></select>';
      target.before(picker);
      target.hidden = true;
    }
    const [company, account] = picker.querySelectorAll('select');
    const grouped = groups(rows);
    const currentGroup = grouped.find(group => group.rows.some(row => String(row.id) === String(current))) ||
      grouped.find(group => group.key === picker.dataset.pendingCompany);
    const updateAccounts = (group, selected) => {
      account.replaceChildren(new Option('Select pricing account',''));
      for (const row of group?.rows || []) account.add(new Option(label(row),row.id));
      account.value = selected || '';
      account.disabled = target.disabled || !group;
      account.hidden = !group || (group.rows.length === 1 && !!selected);
    };
    const selectRow = id => {
      if (id) delete picker.dataset.pendingCompany;
      target.value = id;
      target.dispatchEvent(new Event('change', {bubbles:true}));
    };
    target.replaceChildren(new Option('Select customer',''), ...rows.map(row => new Option(name(row),row.id)));
    target.value = current || '';
    company.replaceChildren(new Option('Select customer',''), ...grouped.map(group => new Option(group.label,group.key)));
    company.value = currentGroup?.key || '';
    company.disabled = target.disabled || !rows.length;
    updateAccounts(currentGroup, current);
    company.onchange = () => {
      const group = grouped.find(entry => entry.key === company.value);
      if (!group || group.rows.length === 1) {
        delete picker.dataset.pendingCompany;
        selectRow(group?.rows[0].id || '');
      } else {
        picker.dataset.pendingCompany = group.key;
        updateAccounts(group,'');
        selectRow('');
      }
    };
    account.onchange = () => { if (account.value) selectRow(account.value); };
  }
  window.KeySuiteCustomerSelection = {key,groups,choices,owner,accountOptions,mountAccountPicker};
})();

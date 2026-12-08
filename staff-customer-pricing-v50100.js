(() => {
  'use strict';

  async function refresh(customerId) {
    const client = window.KeySuiteAuth?.getClient?.();
    const secure = window.KEYSUITE_SECURE_DATA;
    if (!client || !secure) return;
    const { data, error } = await client.rpc('keysuite_get_customer_pricing_v222');
    if (error) throw error;
    const customerPricingRows = window.KeySuiteCustomerSettings.normalizeRows(data);
    secure.customerPricingRows = customerPricingRows;
    await window.KeySuiteCustomerStore.load();
    const preferences = window.KeySuiteV40001CustomerBrandSettings;
    const ids = new Set([customerId, window.KeySuiteApp.getPricingCustomerId(), preferences?.currentDashboardCustomerId()].filter(Boolean));
    await Promise.all([
      window.KeySuiteV391?.loadData?.({ force: true }),
      ...[...ids].map(id => preferences?.loadPreference(id,{ force:true }))
    ]);
    window.KeySuitePricing.syncPriceListSettings({ customerPricingRows, customerPricing: null });
    window.KeySuiteCustomerSettings.render();
    window.KeySuiteAssembly?.refreshPricing?.();
  }

  async function change(customer, action, edit) {
    if (!customer?.staffProfileId) throw new Error('Select a customer with a responsible Staff profile.');
    const message = action === 'restore'
      ? 'Restore Live inheritance using the linked user’s current Brand / Series assignments and Staff pricing profile?'
      : 'Switch this customer to Fixed pricing, preserve the current effective settings, and apply your changes?';
    if ((action === 'restore' || customer.staffPricingMode === 'live') && !window.confirm(message)) {
      throw new Error('Customer pricing was left unchanged.');
    }
    const { data, error } = await window.KeySuiteAuth.getClient().rpc('keysuite_manage_staff_customer_pricing_v50100', {
      p_customer: customer.id, p_action: action, p_edit: edit
    });
    if (error) throw error;
    await refresh(customer.id);
    return data;
  }

  window.KeySuiteStaffCustomerPricing = {
    refresh,
    edit: (customer, edit) => change(customer, 'edit', edit),
    restore: customer => change(customer, 'restore', {})
  };

  let pending;
  async function refreshLiveCustomer(id) {
    const customer=window.KeySuiteApp?.getCustomerById?.(id);
    if(customer?.staffPricingMode!=='live')return;
    const client=window.KeySuiteAuth?.getClient?.(),secure=window.KEYSUITE_SECURE_DATA;
    if(!client||!secure)throw new Error('Secure customer pricing is unavailable.');
    if(pending?.client===client&&pending?.secure===secure)return pending.task;
    const task=(async()=>{
      const [{data,error}]=await Promise.all([client.rpc('keysuite_get_customer_pricing_v222'),window.KeySuiteCustomerStore.load()]);
      if(error)throw error;
      if(window.KEYSUITE_SECURE_DATA!==secure||window.KeySuiteAuth?.getClient?.()!==client)throw new Error('The signed-in account changed.');
      const customerPricingRows=window.KeySuiteCustomerSettings.normalizeRows(data);
      secure.customerPricingRows=customerPricingRows;
      window.KeySuitePricing.syncPriceListSettings({customerPricingRows,customerPricing:null});
    })();
    pending={client,secure,task};
    try{await task}finally{if(pending?.task===task)pending=null}
  }
  window.KeySuiteStaffCustomerPricing.refreshLiveCustomer=refreshLiveCustomer;
  const report=error=>console.warn('Staff customer pricing refresh failed',error);
  window.addEventListener('focus',()=>refreshLiveCustomer(window.KeySuiteApp?.getPricingCustomerId?.()).catch(report));
  window.addEventListener('KEYSUITE_ROLE_PRICE_SCOPE_CHANGED',()=>{
    refreshLiveCustomer(document.getElementById('companySettingsCompanySelect')?.value||window.KeySuiteApp?.getPricingCustomerId?.()).catch(report);
  });
})();

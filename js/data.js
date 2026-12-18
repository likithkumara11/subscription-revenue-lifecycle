window.RevLab = window.RevLab || {};

(function (lab) {
  lab.settings = {
    companyName: 'Demo Company',
    firstYear: 2026,
    firstMonth: 3,
    periodCount: 48,
    defaultAsOfPeriod: 8,
    invoiceDueDays: 30
  };

  lab.accounts = [
    { number: '1000', name: 'Cash', type: 'Asset', normal: 'debit' },
    { number: '1200', name: 'Accounts Receivable', type: 'Asset', normal: 'debit' },
    { number: '1250', name: 'Unbilled Receivable (Contract Asset)', type: 'Asset', normal: 'debit' },
    { number: '2400', name: 'Deferred Revenue (Contract Liability)', type: 'Liability', normal: 'credit' },
    { number: '4000', name: 'License Revenue', type: 'Revenue', normal: 'credit' },
    { number: '4100', name: 'SaaS Revenue', type: 'Revenue', normal: 'credit' },
    { number: '4200', name: 'Support and Maintenance Revenue', type: 'Revenue', normal: 'credit' },
    { number: '4300', name: 'Professional Services Revenue', type: 'Revenue', normal: 'credit' },
    { number: '4400', name: 'Usage Revenue', type: 'Revenue', normal: 'credit' }
  ];

  lab.revenueRules = {
    pointInTime: { name: 'Point in time', detail: 'All allocated revenue in the month the software is delivered' },
    ratable: { name: 'Ratable over term', detail: 'Allocated revenue spread evenly over each month of the term' },
    asPerformed: { name: 'As performed', detail: 'Revenue follows the share of hours delivered each month' },
    usage: { name: 'As consumed', detail: 'Revenue equals the usage billed for the month' }
  };

  lab.billingRules = {
    annualInAdvance: { name: 'Annual in advance', detail: 'One invoice at the start of each contract year' },
    upfront: { name: 'Upfront', detail: 'Full amount invoiced on the start date' },
    milestone: { name: 'Milestones 50/50', detail: 'Half at kickoff, half when the work is complete' },
    monthlyInArrears: { name: 'Monthly in arrears', detail: 'Invoiced at month end for actual usage' }
  };

  lab.products = [
    { sku: 'TL-PLAT', name: 'Data Platform Term License', category: 'Term license', unit: 'TB per year', listPrice: 150, ssp: 120, pricing: 'annual', revenueRule: 'pointInTime', billingRule: 'annualInAdvance', recurring: 'subscription', account: '4000' },
    { sku: 'SUP-TERM', name: 'Premium Support for Term License', category: 'Support', unit: 'TB per year', listPrice: 40, ssp: 30, pricing: 'annual', revenueRule: 'ratable', billingRule: 'annualInAdvance', recurring: 'subscription', account: '4200' },
    { sku: 'SAAS-BKP', name: 'Cloud Backup SaaS', category: 'SaaS', unit: 'TB per year', listPrice: 200, ssp: 170, pricing: 'annual', revenueRule: 'ratable', billingRule: 'annualInAdvance', recurring: 'subscription', account: '4100' },
    { sku: 'SAAS-OVG', name: 'Cloud Backup Overage', category: 'Usage', unit: 'TB over commit per month', listPrice: 20, ssp: 20, pricing: 'usage', revenueRule: 'usage', billingRule: 'monthlyInArrears', recurring: 'none', account: '4400' },
    { sku: 'PL-PLAT', name: 'Data Platform Perpetual License', category: 'Perpetual license', unit: 'TB, one time', listPrice: 500, ssp: 380, pricing: 'oneTime', revenueRule: 'pointInTime', billingRule: 'upfront', recurring: 'none', account: '4000' },
    { sku: 'MNT-STD', name: 'Standard Maintenance', category: 'Maintenance', unit: 'TB per year', listPrice: 100, ssp: 76, pricing: 'annual', revenueRule: 'ratable', billingRule: 'annualInAdvance', recurring: 'maintenance', account: '4200' },
    { sku: 'PS-DEPLOY', name: 'Deployment Services', category: 'Professional services', unit: 'hours', listPrice: 250, ssp: 225, pricing: 'oneTime', revenueRule: 'asPerformed', billingRule: 'milestone', recurring: 'none', account: '4300' }
  ];

  lab.usagePattern = [3, 0, 5, 8, 2, 6, 10, 4, 0, 7, 9, 5];

  lab.sampleContracts = [
    {
      id: 'SO-1001', customer: 'Northwind Health', startPeriod: 0, paymentDays: 30,
      note: '3-year term license with premium support and deployment services',
      lines: [
        { sku: 'TL-PLAT', quantity: 500, termMonths: 36, discountPercent: 25 },
        { sku: 'SUP-TERM', quantity: 500, termMonths: 36, discountPercent: 25 },
        { sku: 'PS-DEPLOY', quantity: 120, discountPercent: 0, deliveryPlan: [0.4, 0.4, 0.2] }
      ]
    },
    {
      id: 'SO-1002', customer: 'Granite Bank', startPeriod: 1, paymentDays: 90,
      note: 'Perpetual license with first-year maintenance and deployment services',
      lines: [
        { sku: 'PL-PLAT', quantity: 200, discountPercent: 25 },
        { sku: 'MNT-STD', quantity: 200, termMonths: 12, discountPercent: 25 },
        { sku: 'PS-DEPLOY', quantity: 60, discountPercent: 10, deliveryPlan: [0.5, 0.5] }
      ]
    },
    {
      id: 'SO-1003', customer: 'Bluefin Logistics', startPeriod: 2, paymentDays: 30,
      note: '3-year SaaS subscription with monthly overage billed in arrears',
      lines: [
        { sku: 'SAAS-BKP', quantity: 100, termMonths: 36, discountPercent: 15 },
        { sku: 'SAAS-OVG', quantity: 1, termMonths: 36, discountPercent: 0, usageOffset: 0 }
      ]
    },
    {
      id: 'SO-1004', customer: 'Bluefin Logistics', startPeriod: 6, paymentDays: 30,
      changeType: 'Upsell', parentId: 'SO-1003',
      note: 'Mid-term upsell of 20 TB, co-termed to the original end date',
      lines: [
        { sku: 'SAAS-BKP', quantity: 20, termMonths: 32, discountPercent: 15 }
      ]
    },
    {
      id: 'SO-1006', customer: 'Summit Retail', startPeriod: 6, paymentDays: 120,
      note: '1-year term license with support; customer pays late',
      lines: [
        { sku: 'TL-PLAT', quantity: 100, termMonths: 12, discountPercent: 10 },
        { sku: 'SUP-TERM', quantity: 100, termMonths: 12, discountPercent: 10 }
      ]
    },
    {
      id: 'SO-1005', customer: 'Granite Bank', startPeriod: 13, paymentDays: 90,
      changeType: 'Renewal', parentId: 'SO-1002',
      note: 'Year-two maintenance renewal',
      lines: [
        { sku: 'MNT-STD', quantity: 200, termMonths: 12, discountPercent: 25 }
      ]
    }
  ];
})(window.RevLab);

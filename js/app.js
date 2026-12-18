(function (lab) {
  const STORAGE_KEY = 'subscription-revenue-lab-contracts';
  const PAGES = [
    { id: 'overview', title: 'End-to-end flow', group: 'Overview', num: '0' },
    { id: 'pricebook', title: 'Price book and SSP', group: 'Order to cash', num: '1' },
    { id: 'quote', title: 'Quote builder', num: '2' },
    { id: 'contracts', title: 'Contract and allocation', num: '3' },
    { id: 'plans', title: 'Revenue plans', num: '4' },
    { id: 'billing', title: 'Billing and invoices', num: '5' },
    { id: 'cash', title: 'Cash and AR aging', num: '6' },
    { id: 'ledger', title: 'General ledger', group: 'Record to report', num: '7' },
    { id: 'changes', title: 'Renewals and changes', num: '8' },
    { id: 'close', title: 'Month-end close', num: '9' },
    { id: 'multibook', title: 'Multi-book', num: '10' },
    { id: 'netsuite', title: 'NetSuite ARM mapping', group: 'NetSuite', num: '11' }
  ];

  const state = {
    page: 'overview',
    asOf: lab.settings.defaultAsOfPeriod,
    contractId: 'SO-1001',
    journalFilter: 'All',
    userContracts: loadUserContracts(),
    draft: newDraft()
  };
  let model = null;

  function loadUserContracts() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      return [];
    }
  }

  function saveUserContracts() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.userContracts));
    } catch (error) {
      return;
    }
  }

  function newDraft() {
    return {
      customer: 'Your Customer Inc.',
      startPeriod: lab.settings.defaultAsOfPeriod,
      paymentDays: 30,
      lines: [
        { sku: 'SAAS-BKP', quantity: 50, termMonths: 12, discountPercent: 20, deliveryMonths: 2 },
        { sku: 'PS-DEPLOY', quantity: 40, termMonths: 12, discountPercent: 15, deliveryMonths: 2 }
      ]
    };
  }

  function rebuild() {
    model = lab.buildModel(lab.sampleContracts.concat(state.userContracts));
    if (!model.contracts.find((contract) => contract.id === state.contractId)) state.contractId = model.contracts[0].id;
  }

  const money = (value) => lab.formatMoney(value);
  const whole = (value) => lab.formatMoney(value, 0);
  const label = (period) => lab.periodLabel(period);
  const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signed = (value) => '<span class="' + (value < 0 ? 'neg' : value > 0 ? 'pos' : '') + '">' + money(value) + '</span>';

  function table(headers, rows, options) {
    const opts = options || {};
    const head = headers.map((h) => {
      const isNum = typeof h === 'object' && h.num;
      return '<th' + (isNum ? ' class="n"' : '') + '>' + (typeof h === 'object' ? h.label : h) + '</th>';
    }).join('');
    const body = rows.map((row) => {
      const cells = row.cells || row;
      const cls = row.cls ? ' class="' + row.cls + '"' : '';
      return '<tr' + cls + '>' + cells.map((cell, i) => {
        const header = headers[i];
        const isNum = typeof header === 'object' && header.num;
        if (cell && typeof cell === 'object' && 'html' in cell) {
          return '<td class="' + (isNum ? 'n ' : '') + (cell.cls || '') + '">' + cell.html + '</td>';
        }
        return '<td' + (isNum ? ' class="n"' : '') + '>' + (cell === undefined || cell === null ? '' : cell) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="tablewrap"><table' + (opts.id ? ' id="' + opts.id + '"' : '') + '><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  const section = (title, content, aside) => '<div class="section"><div class="shead"><span>' + title + '</span>' + (aside ? '<small>' + aside + '</small>' : '') + '</div>' + content + '</div>';
  const padded = (content) => '<div class="body">' + content + '</div>';
  const tiles = (items) => '<div class="tiles">' + items.map((t) => '<div class="tile ' + (t.cls || '') + '"><div class="k">' + t.k + '</div><div class="v">' + t.v + '</div><div class="s">' + (t.s || '') + '</div></div>').join('') + '</div>';
  const header = (title, subtitle) => '<h1>' + title + '</h1><p class="subtitle">' + subtitle + '</p>';
  const chip = (text, cls) => '<span class="chip ' + cls + '">' + text + '</span>';

  function contractSelect() {
    return '<div class="toolbar"><div class="field"><label for="contract-select">Contract (sales order)</label><select id="contract-select" data-action="select-contract">' +
      model.contracts.map((contract) => '<option value="' + contract.id + '"' + (contract.id === state.contractId ? ' selected' : '') + '>' + contract.id + ' · ' + esc(contract.customer) + (contract.changeType ? ' · ' + contract.changeType : '') + '</option>').join('') +
      '</select></div></div>';
  }

  const currentContract = () => model.contracts.find((contract) => contract.id === state.contractId);
  const fyPeriods = () => {
    const start = lab.fiscalYearStart(state.asOf);
    return Array.from({ length: 12 }, (_, i) => start + i).filter((p) => p < lab.settings.periodCount);
  };
  const contractType = (contract) => contract.changeType || 'New';

  function renderOverview() {
    const p = state.asOf;
    const fyStart = lab.fiscalYearStart(p);
    const position = lab.balanceSheetPosition(model, p);
    const arr = lab.annualRecurringRevenue(model, p);
    const rpo = lab.remainingPerformanceObligations(model, p);
    let fyRevenue = 0;
    let fyBillings = 0;
    for (let i = fyStart; i <= p; i++) {
      fyRevenue = lab.round2(fyRevenue + lab.revenueForPeriod(model, i));
      fyBillings = lab.round2(fyBillings + lab.billingsForPeriod(model, i));
    }
    const stages = [
      ['pricebook', 'Setup', 'Price book and SSP', 'Items, list prices, standalone selling prices, revenue and billing rules'],
      ['quote', 'Quote', 'Quote builder', 'Build a deal and preview how revenue will be allocated'],
      ['contracts', 'Contract', 'Allocation', 'Sales order becomes a revenue arrangement; price allocated by relative SSP'],
      ['plans', 'Revenue', 'Revenue plans', 'Point in time, ratable, as performed and usage plans by month'],
      ['billing', 'Billing', 'Invoices', 'Annual in advance, upfront, milestone and monthly usage billing'],
      ['cash', 'Cash', 'Collections', 'Payments, open receivables and aging'],
      ['ledger', 'GL', 'Journal entries', 'Invoice, revenue, payment and reclassification entries'],
      ['changes', 'Changes', 'Renewals and upsells', 'Co-termed upsell and renewal handled as new contracts'],
      ['close', 'Close', 'Month-end close', 'Rollforward, ARR, RPO, revenue waterfall and close checklist'],
      ['multibook', 'Books', 'Multi-book', 'Same contracts, second accounting book with a different rule']
    ];
    const flow = '<div class="flow">' + stages.map((s) => '<div class="stage" data-action="go" data-page="' + s[0] + '"><div class="tag">' + s[1] + '</div><div class="t">' + s[2] + '</div><div class="d">' + s[3] + '</div></div>').join('') + '</div>';

    const fy = fyPeriods();
    const monthRows = [
      ['Billings'].concat(fy.map((i) => ({ html: whole(lab.billingsForPeriod(model, i)), cls: i > p ? 'future' : '' }))),
      ['Revenue recognized'].concat(fy.map((i) => ({ html: whole(lab.revenueForPeriod(model, i)), cls: i > p ? 'future' : '' }))),
      ['Deferred revenue (end of month)'].concat(fy.map((i) => ({ html: whole(lab.balanceSheetPosition(model, i).liability), cls: i > p ? 'future' : '' }))),
      ['Unbilled receivable (end of month)'].concat(fy.map((i) => ({ html: whole(lab.balanceSheetPosition(model, i).asset), cls: i > p ? 'future' : '' })))
    ];
    const contractRows = model.contracts.map((contract) => {
      const status = contract.startPeriod > p ? chip('Future', 'wait') : contract.endPeriod < p ? chip('Complete', 'info') : chip('Active', 'ok');
      return [contract.id, esc(contract.customer), contractType(contract), label(contract.startPeriod), label(contract.endPeriod), money(contract.transactionPrice), status, { html: esc(contract.note), cls: 'wrap' }];
    });
    const byCategory = lab.revenueByCategory(model, fyStart, p);

    return header('Subscription revenue lifecycle: quote to cash to close',
      'A working model of the finance side of an enterprise software company that sells term licenses, SaaS, perpetual licenses with maintenance, usage-based overage and professional services. Every screen is driven by the same contracts, so a number on one screen ties to the others. Pick an accounting period at the top and step through the months.') +
      '<div class="note"><b>Accounting basis.</b> Revenue follows the ASC 606 five-step model: identify the contract, identify the performance obligations, set the transaction price, allocate it by relative standalone selling price (SSP), and recognize revenue as each obligation is satisfied. The structure mirrors NetSuite Advanced Revenue Management: sales orders create revenue arrangements, elements, revenue plans, revenue journal entries and month-end reclassification. All companies and amounts are fictional.</div>' +
      section('The end-to-end flow', flow, 'Click a step to open it') +
      section('Key numbers as of ' + label(p) + ' (' + lab.fiscalQuarterLabel(p) + ')', tiles([
        { k: 'Revenue this month', v: whole(lab.revenueForPeriod(model, p)), s: label(p) },
        { k: 'Revenue ' + lab.fiscalYearLabel(p) + ' to date', v: whole(fyRevenue), s: 'Fiscal year starts in April', cls: 'green' },
        { k: 'Billings ' + lab.fiscalYearLabel(p) + ' to date', v: whole(fyBillings), s: 'Invoiced to customers', cls: 'grey' },
        { k: 'Deferred revenue', v: whole(position.liability), s: 'Contract liability', cls: 'amber' },
        { k: 'Unbilled receivable', v: whole(position.asset), s: 'Contract asset', cls: 'purple' },
        { k: 'Accounts receivable', v: whole(position.receivables), s: 'Billed, not yet paid', cls: 'red' },
        { k: 'Subscription ARR', v: whole(arr.subscription), s: 'Term license, support and SaaS', cls: 'green' },
        { k: 'Remaining performance obligations', v: whole(rpo.total), s: whole(rpo.current) + ' in next 12 months' }
      ])) +
      section(lab.fiscalYearLabel(p) + ' month by month', table([''].concat(fy.map((i) => ({ label: label(i), num: true }))), monthRows), 'Grey = future months') +
      '<div class="grid2">' +
      section('Revenue by type, ' + lab.fiscalYearLabel(p) + ' to date', table(['Revenue type', { label: 'Amount', num: true }, { label: 'Share', num: true }],
        Object.keys(byCategory).map((k) => [k, money(byCategory[k]), (fyRevenue ? (byCategory[k] / fyRevenue * 100).toFixed(1) : '0.0') + '%']).concat([{ cls: 'total', cells: ['Total', money(fyRevenue), '100.0%'] }]))) +
      section('Why billing and revenue differ', padded('<p class="muted" style="margin-top:0;line-height:1.6">Term licenses are recognized when the software is delivered, but customers pay one year at a time. Revenue runs ahead of billing, so the difference sits in <b>unbilled receivable</b>, a contract asset. SaaS, support and maintenance are billed a year in advance but earned monthly, so the difference sits in <b>deferred revenue</b>, a contract liability. Each month-end the reclassification entry nets each contract and presents it on the right side of the balance sheet.</p>')) +
      '</div>' +
      section('Contracts in the model', table(['Sales order', 'Customer', 'Type', 'Start', 'End', { label: 'Transaction price', num: true }, 'Status', 'Description'], contractRows));
  }

  function renderPriceBook() {
    const rows = lab.products.map((p) => [
      '<b>' + p.sku + '</b>', p.name, p.category, p.unit,
      p.pricing === 'usage' ? money(p.listPrice) + ' / TB-month' : money(p.listPrice),
      p.pricing === 'usage' ? 'Variable' : money(p.ssp),
      p.pricing === 'usage' ? '' : (p.ssp / p.listPrice * 100).toFixed(0) + '%',
      lab.revenueRules[p.revenueRule].name, lab.billingRules[p.billingRule].name,
      p.recurring === 'subscription' ? 'Subscription ARR' : p.recurring === 'maintenance' ? 'Maintenance ARR' : 'Not recurring',
      p.account + ' ' + lab.accounts.find((a) => a.number === p.account).name
    ]);
    const rules = Object.keys(lab.revenueRules).map((k) => [lab.revenueRules[k].name, { html: lab.revenueRules[k].detail, cls: 'wrap' }]);
    const billing = Object.keys(lab.billingRules).map((k) => [lab.billingRules[k].name, { html: lab.billingRules[k].detail, cls: 'wrap' }]);
    return header('1. Price book and standalone selling prices',
      'Each item carries a list price, a standalone selling price (SSP) used only for revenue allocation, a revenue rule, a billing rule and a revenue account. Annual items are priced per TB per year.') +
      '<div class="note"><b>Why SSP matters.</b> Customers buy bundles at a discount, so the invoice price of each line is not the revenue for that line. SSP is what the company would charge for the item on its own. The transaction price is shared across the bundle in proportion to SSP. Here maintenance SSP is 20% of the perpetual license SSP, and usage overage is variable consideration, so it is kept out of the allocation and recognized as it is billed.</div>' +
      section('Price book', table(['SKU', 'Item', 'Revenue type', 'Unit', { label: 'List price', num: true }, { label: 'SSP', num: true }, { label: 'SSP % of list', num: true }, 'Revenue rule', 'Billing rule', 'ARR bucket', 'Revenue account'], rows)) +
      '<div class="grid2">' + section('Revenue recognition rules', table(['Rule', 'How revenue is recognized'], rules)) + section('Billing rules', table(['Rule', 'When the customer is invoiced'], billing)) + '</div>' +
      section('Chart of accounts used', table(['Account', 'Name', 'Type'], lab.accounts.map((a) => [a.number, a.name, a.type])));
  }

  function draftToContract(draft, id) {
    return {
      id: id || 'PREVIEW',
      customer: draft.customer || 'New Customer',
      startPeriod: Number(draft.startPeriod),
      paymentDays: Number(draft.paymentDays),
      note: 'Created in the quote builder',
      lines: draft.lines.map((line) => {
        const product = lab.productBySku(line.sku);
        const result = { sku: line.sku, quantity: Number(line.quantity), discountPercent: Number(line.discountPercent) };
        if (product.pricing !== 'oneTime') result.termMonths = Number(line.termMonths);
        if (product.revenueRule === 'asPerformed') {
          const months = Math.max(1, Number(line.deliveryMonths) || 1);
          result.deliveryPlan = Array.from({ length: months }, () => 1 / months);
        }
        if (product.pricing === 'usage') result.quantity = 1;
        return result;
      })
    };
  }

  function renderQuote() {
    const d = state.draft;
    const periodOptions = (selected) => Array.from({ length: 36 }, (_, i) => '<option value="' + i + '"' + (i === Number(selected) ? ' selected' : '') + '>' + label(i) + '</option>').join('');
    const lineRows = d.lines.map((line, i) => {
      const product = lab.productBySku(line.sku);
      const productOptions = lab.products.map((p) => '<option value="' + p.sku + '"' + (p.sku === line.sku ? ' selected' : '') + '>' + p.sku + ' · ' + p.name + '</option>').join('');
      const termInput = product.pricing === 'oneTime' ? (product.revenueRule === 'asPerformed'
        ? '<input class="num" type="number" min="1" max="12" value="' + line.deliveryMonths + '" data-action="draft-line" data-index="' + i + '" data-field="deliveryMonths" title="Delivery months"> mo delivery'
        : '<span class="muted">One time</span>')
        : '<input class="num" type="number" min="1" max="60" value="' + line.termMonths + '" data-action="draft-line" data-index="' + i + '" data-field="termMonths"> months';
      const qty = product.pricing === 'usage' ? '<span class="muted">Billed on actual use</span>' : '<input class="num" type="number" min="1" value="' + line.quantity + '" data-action="draft-line" data-index="' + i + '" data-field="quantity"> ' + product.unit.split(' ')[0];
      return ['<select data-action="draft-line" data-index="' + i + '" data-field="sku">' + productOptions + '</select>', qty, termInput,
        '<input class="num" type="number" min="0" max="90" value="' + line.discountPercent + '" data-action="draft-line" data-index="' + i + '" data-field="discountPercent"> %',
        '<button class="btn link" data-action="remove-line" data-index="' + i + '">Remove</button>'];
    });

    let preview = '<p class="muted">Add at least one line.</p>';
    if (d.lines.length) {
      const built = lab.buildModel([draftToContract(d)]).contracts[0];
      const rows = built.elements.map((e) => [e.product.sku, e.product.category, money(e.salesAmount), e.isVariable ? 'Variable' : money(e.sspAmount), e.isVariable ? '' : (e.sspShare * 100).toFixed(1) + '%', e.isVariable ? 'As billed' : money(e.allocatedAmount), e.isVariable ? '' : signed(e.carveAmount), lab.revenueRules[e.product.revenueRule].name]);
      rows.push({ cls: 'total', cells: ['Total', '', money(built.transactionPrice), money(built.totalSsp), '100%', money(built.transactionPrice), '', ''] });
      const discount = built.totalSsp ? (1 - built.transactionPrice / built.totalSsp) * 100 : 0;
      preview = tiles([
        { k: 'Quote total (transaction price)', v: money(built.transactionPrice), s: 'Usage billed separately' },
        { k: 'Total SSP', v: money(built.totalSsp), s: 'Standalone value of the bundle', cls: 'grey' },
        { k: 'Price vs SSP', v: (discount >= 0 ? '-' : '+') + Math.abs(discount).toFixed(1) + '%', s: discount >= 0 ? 'Bundle discount shared out by SSP' : 'Price premium shared out by SSP', cls: 'amber' }
      ]) + table(['SKU', 'Type', { label: 'Sales amount', num: true }, { label: 'SSP amount', num: true }, { label: 'SSP share', num: true }, { label: 'Allocated revenue', num: true }, { label: 'Carve in / (out)', num: true }, 'Revenue rule'], rows);
    }

    const userRows = state.userContracts.map((c) => [c.id, esc(c.customer), label(c.startPeriod), lab.plural(c.lines.length, 'line'), '<button class="btn link" data-action="remove-contract" data-id="' + c.id + '">Delete</button>']);

    return header('2. Quote builder',
      'Build a deal the way sales would quote it. The preview shows how the price will be allocated before the sales order is created. Creating the order adds it to every other screen: allocation, revenue plans, invoices, journal entries and close.') +
      section('Quote header', padded(
        '<div class="field"><label>Customer</label><input type="text" value="' + esc(d.customer) + '" data-action="draft-field" data-field="customer"></div>' +
        '<div class="field"><label>Start month</label><select data-action="draft-field" data-field="startPeriod">' + periodOptions(d.startPeriod) + '</select></div>' +
        '<div class="field"><label>Pays after (days)</label><select data-action="draft-field" data-field="paymentDays">' + [30, 45, 60, 90].map((n) => '<option' + (n === Number(d.paymentDays) ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></div>')) +
      section('Quote lines', table(['Item', 'Quantity', 'Term', 'Discount off list', ''], lineRows) + padded('<button class="btn" data-action="add-line">Add line</button>')) +
      section('Revenue arrangement preview', preview, 'Updates when you change a field') +
      '<div class="toolbar"><button class="btn primary" data-action="create-order">Create sales order</button><span class="muted">The order is saved in this browser only.</span></div>' +
      (state.userContracts.length ? section('Sales orders you created', table(['Sales order', 'Customer', 'Start', 'Lines', ''], userRows) + padded('<button class="btn" data-action="reset-contracts">Delete all my orders</button>')) : '');
  }

  function renderContracts() {
    const contract = currentContract();
    const rows = contract.elements.map((e) => [
      e.id, { html: '<b>' + e.product.sku + '</b><br><span class="muted">' + e.product.category + '</span>', cls: 'wrap' },
      e.isVariable ? '' : e.line.quantity.toLocaleString(),
      e.product.pricing === 'oneTime' && e.product.revenueRule !== 'asPerformed' ? label(e.startPeriod) + ' (perpetual)' : label(e.startPeriod) + ' to ' + label(e.endPeriod),
      e.isVariable ? 'Variable' : money(e.salesAmount), e.isVariable ? 'Excluded' : money(e.sspAmount),
      e.isVariable ? '' : (e.sspShare * 100).toFixed(2) + '%',
      e.isVariable ? 'As billed' : money(e.allocatedAmount), e.isVariable ? '' : signed(e.carveAmount),
      lab.revenueRules[e.product.revenueRule].name
    ]);
    rows.push({ cls: 'total', cells: ['', 'Total', '', '', money(contract.transactionPrice), money(contract.totalSsp), '100%', money(contract.transactionPrice), money(0), ''] });
    const discount = contract.totalSsp ? (1 - contract.transactionPrice / contract.totalSsp) * 100 : 0;
    const steps = [
      ['1. Identify the contract', contract.id + ' signed by ' + esc(contract.customer) + ', starting ' + label(contract.startPeriod) + (contract.parentId ? '. ' + contract.changeType + ' of ' + contract.parentId + ', treated as a separate contract.' : '.')],
      ['2. Identify performance obligations', contract.elements.length + ' distinct obligations: ' + contract.elements.map((e) => e.product.category.toLowerCase()).join(', ') + '.'],
      ['3. Determine the transaction price', money(contract.transactionPrice) + ' fixed' + (contract.elements.some((e) => e.isVariable) ? ', plus variable usage that is recognized as it is billed' : '') + '.'],
      ['4. Allocate by relative SSP', 'Total SSP is ' + money(contract.totalSsp) + '. The deal is priced ' + Math.abs(discount).toFixed(1) + '% ' + (discount >= 0 ? 'below' : 'above') + ' SSP, so each obligation gets its SSP share of the price.'],
      ['5. Recognize revenue', 'Licenses at delivery, support and SaaS evenly over the term, services as hours are delivered, usage as consumed.']
    ];
    return header('3. Contract and revenue allocation',
      'When a sales order is approved, NetSuite ARM creates a revenue arrangement with one revenue element per line. The transaction price is then allocated across the elements by relative SSP. The difference between what a line is billed at and the revenue it gets is the carve in or carve out.') +
      contractSelect() +
      section(contract.id + ' · ' + esc(contract.customer), tiles([
        { k: 'Contract type', v: contractType(contract), s: esc(contract.note) },
        { k: 'Term', v: label(contract.startPeriod), s: 'to ' + label(contract.endPeriod), cls: 'grey' },
        { k: 'Transaction price', v: money(contract.transactionPrice), s: 'Fixed consideration', cls: 'green' },
        { k: 'Total SSP', v: money(contract.totalSsp), s: 'Price is ' + Math.abs(discount).toFixed(1) + '% ' + (discount >= 0 ? 'below' : 'above') + ' SSP', cls: 'amber' },
        { k: 'Payment terms', v: 'Net 30', s: 'Customer usually pays in ' + contract.paymentDays + ' days', cls: 'purple' }
      ])) +
      section('Revenue elements and allocation', table(['Element', 'Item', { label: 'Qty', num: true }, 'Service period', { label: 'Sales amount', num: true }, { label: 'SSP amount', num: true }, { label: 'SSP share', num: true }, { label: 'Allocated revenue', num: true }, { label: 'Carve in / (out)', num: true }, 'Revenue rule'], rows)) +
      section('ASC 606 five steps for this contract', table(['Step', 'Result'], steps.map((s) => ['<b>' + s[0] + '</b>', { html: s[1], cls: 'wrap' }])));
  }

  function renderPlans() {
    const contract = currentContract();
    const p = state.asOf;
    const fy = fyPeriods();
    const summary = contract.elements.map((e) => {
      const total = lab.sum(e.revenuePlan);
      const done = lab.cumulative(e.revenuePlan, p);
      const pct = total ? Math.min(100, done / total * 100) : 0;
      return [e.product.sku + ' · ' + e.product.category, lab.revenueRules[e.product.revenueRule].name, label(e.startPeriod) + ' to ' + label(e.endPeriod),
        money(total), money(done), money(lab.round2(total - done)),
        '<span class="bar" style="width:' + Math.round(pct) + 'px;background:#2e8540"></span><span class="bar" style="width:' + (100 - Math.round(pct)) + 'px;background:#e1e6ea"></span> ' + pct.toFixed(0) + '%'];
    });
    const cell = (amount, period) => ({ html: amount ? whole(amount) : '', cls: period > p ? 'future' : '' });
    const grid = contract.elements.map((e) => [e.product.sku].concat(fy.map((i) => cell(e.revenuePlan[i], i))));
    grid.push({ cls: 'total', cells: ['Revenue'].concat(fy.map((i) => cell(lab.sum(contract.elements.map((e) => e.revenuePlan[i])), i))) });
    grid.push({ cls: 'sub', cells: ['Billed'].concat(fy.map((i) => cell(lab.sum(contract.elements.map((e) => e.billingPlan[i])), i))) });
    grid.push({ cls: 'sub', cells: ['Net contract balance'].concat(fy.map((i) => {
      const balance = lab.contractBalance(contract, i);
      return { html: (balance > 0 ? 'Liab ' : balance < 0 ? 'Asset ' : '') + whole(Math.abs(balance)), cls: i > p ? 'future' : '' };
    })) });
    return header('4. Revenue recognition plans',
      'Each revenue element gets a revenue plan that spreads its allocated amount over the months it is earned. Amounts up to the selected period are recognized; later months are the forecast. The bottom rows show how billing and revenue drift apart and create a contract asset or liability.') +
      contractSelect() +
      section('Plans for ' + contract.id + ' as of ' + label(p), table(['Element', 'Rule', 'Service period', { label: 'Allocated', num: true }, { label: 'Recognized to date', num: true }, { label: 'Remaining', num: true }, 'Progress'], summary)) +
      section(lab.fiscalYearLabel(p) + ' plan by month', table(['Element'].concat(fy.map((i) => ({ label: label(i), num: true }))), grid), 'Grey = forecast');
  }

  function renderBilling() {
    const p = state.asOf;
    const fy = fyPeriods();
    const invoices = model.invoices.filter((inv) => fy.includes(inv.period));
    const rows = invoices.map((inv) => {
      const status = lab.invoiceStatus(inv, p);
      const chipCls = status === 'Paid' ? 'ok' : status === 'Open' ? 'warn' : 'wait';
      return [inv.number, label(inv.period), inv.contractId, esc(inv.customer), { html: inv.lines.map((l) => l.sku + ' ' + whole(l.amount)).join(' · '), cls: 'wrap' }, money(inv.total), label(Math.min(inv.period + 1, lab.settings.periodCount - 1)), chip(status, chipCls)];
    });
    const contract = currentContract();
    const schedule = [];
    contract.elements.forEach((e) => {
      e.billingPlan.forEach((amount, period) => {
        if (!amount) return;
        if (e.isVariable && schedule.filter((s) => s.sku === e.product.sku).length >= 6) return;
        schedule.push({ sku: e.product.sku, rule: lab.billingRules[e.product.billingRule].name, period, amount });
      });
    });
    const scheduleRows = schedule.sort((a, b) => a.period - b.period).map((s) => [s.sku, s.rule, label(s.period), money(s.amount), s.period <= p ? chip('Billed', 'ok') : chip('Scheduled', 'wait')]);
    const billedFy = lab.sum(invoices.filter((inv) => inv.period <= p).map((inv) => inv.total));
    const scheduledFy = lab.sum(invoices.filter((inv) => inv.period > p).map((inv) => inv.total));
    return header('5. Billing schedules and invoices',
      'Invoices follow the contract price, not the allocated revenue. Annual subscription lines bill a year in advance, perpetual licenses bill upfront, services bill at milestones and overage bills monthly in arrears for actual usage. Every invoice posts to accounts receivable and deferred revenue.') +
      section(lab.fiscalYearLabel(p) + ' invoice register', tiles([
        { k: 'Billed ' + lab.fiscalYearLabel(p) + ' to date', v: whole(billedFy), s: lab.plural(invoices.filter((i) => i.period <= p).length, 'invoice'), cls: 'green' },
        { k: 'Still to bill in ' + lab.fiscalYearLabel(p), v: whole(scheduledFy), s: 'From billing schedules', cls: 'grey' }
      ]) + table(['Invoice', 'Date', 'Sales order', 'Customer', 'Lines', { label: 'Amount', num: true }, 'Due', 'Status'], rows)) +
      contractSelect() +
      section('Billing schedule for ' + contract.id, table(['Item', 'Billing rule', 'Invoice month', { label: 'Amount', num: true }, 'Status'], scheduleRows), 'Usage shows the first six months');
  }

  function renderCash() {
    const p = state.asOf;
    const fyStart = lab.fiscalYearStart(p);
    const aging = lab.agingBuckets(model, p);
    const agingRows = Object.keys(aging.rows).map((customer) => [esc(customer)].concat(aging.rows[customer].map(money)).concat([money(lab.sum(aging.rows[customer]))]));
    const totals = [0, 1, 2, 3].map((i) => lab.sum(Object.values(aging.rows).map((r) => r[i])));
    agingRows.push({ cls: 'total', cells: ['Total'].concat(totals.map(money)).concat([money(lab.sum(totals))]) });
    const payments = model.invoices.filter((inv) => inv.paidPeriod !== null && inv.paidPeriod >= fyStart && inv.paidPeriod <= p).sort((a, b) => a.paidPeriod - b.paidPeriod || a.period - b.period);
    const paymentRows = payments.map((inv) => [label(inv.paidPeriod), inv.number, esc(inv.customer), label(inv.period), (inv.paidPeriod - inv.period) * 30 + ' days', money(inv.total)]);
    const collected = lab.sum(payments.map((inv) => inv.total));
    const position = lab.balanceSheetPosition(model, p);
    const overdue = lab.sum(totals.slice(1));
    return header('6. Cash application and AR aging',
      'Customer payments clear accounts receivable. Aging shows how long open invoices have been outstanding against Net 30 terms, which drives collection follow-up and the bad debt review at close.') +
      section('Collections as of ' + label(p), tiles([
        { k: 'Cash collected ' + lab.fiscalYearLabel(p) + ' to date', v: whole(collected), s: lab.plural(payments.length, 'payment'), cls: 'green' },
        { k: 'Open receivables', v: whole(position.receivables), s: 'Billed, not yet paid', cls: 'amber' },
        { k: 'Past due', v: whole(overdue), s: 'Older than Net 30', cls: overdue ? 'red' : 'grey' }
      ])) +
      section('AR aging as of ' + label(p), agingRows.length > 1 ? table(['Customer'].concat(aging.buckets.map((b) => ({ label: b, num: true }))).concat([{ label: 'Total', num: true }]), agingRows) : padded('<p class="muted">No open invoices at this month end.</p>')) +
      section('Payments received in ' + lab.fiscalYearLabel(p), payments.length ? table(['Received', 'Invoice', 'Customer', 'Invoiced', 'Days to pay', { label: 'Amount', num: true }], paymentRows) : padded('<p class="muted">No payments yet this fiscal year.</p>'));
  }

  function renderLedger() {
    const p = state.asOf;
    const accountName = (n) => n + ' ' + lab.accounts.find((a) => a.number === n).name;
    const types = ['All', 'Invoice', 'Revenue recognition', 'Payment', 'Reclassification'];
    const journals = model.journals.filter((j) => j.period === p && (state.journalFilter === 'All' || j.type === state.journalFilter));
    const cards = journals.map((j) => '<div class="je"><div class="jh">' + j.number + ' · ' + j.type + ' <span>' + esc(j.memo) + '</span></div>' +
      table(['Account', { label: 'Debit', num: true }, { label: 'Credit', num: true }], j.lines.map((l) => [accountName(l.account), l.debit ? money(l.debit) : '', l.credit ? money(l.credit) : '']).concat([{ cls: 'total', cells: ['Total', money(lab.sum(j.lines.map((l) => l.debit))), money(lab.sum(j.lines.map((l) => l.credit)))] }])) + '</div>').join('');
    const tb = lab.trialBalance(model, p);
    const tbRows = tb.rows.map((r) => [accountName(r.account.number), r.account.type, r.debit ? money(r.debit) : '', r.credit ? money(r.credit) : '']);
    tbRows.push({ cls: 'total', cells: ['Total', '', money(tb.totalDebit), money(tb.totalCredit)] });
    const filters = types.map((t) => '<button class="btn' + (t === state.journalFilter ? ' primary' : '') + '" data-action="journal-filter" data-type="' + t + '">' + t + '</button>').join('');
    const entryGuide = [
      ['Invoice', 'Dr Accounts Receivable', 'Cr Deferred Revenue', 'Billing creates a receivable and a liability until the revenue is earned'],
      ['Revenue recognition', 'Dr Deferred Revenue', 'Cr Revenue (by type)', 'Monthly entry from revenue plans; can push deferred revenue into a debit balance'],
      ['Payment', 'Dr Cash', 'Cr Accounts Receivable', 'Customer payment applied to the invoice'],
      ['Reclassification', 'Dr Unbilled Receivable', 'Cr Deferred Revenue', 'Month-end, per contract: a debit balance in deferred revenue means revenue is ahead of billing, so it is shown as a contract asset; reverses next month']
    ];
    return header('7. General ledger',
      'Four kinds of journal entries carry the whole flow into the GL. The trial balance is cumulative from the first period, with the current month reclassification included.') +
      section('Journal entry patterns', table(['Event', 'Debit', 'Credit', 'Why'], entryGuide.map((r) => ['<b>' + r[0] + '</b>', r[1], r[2], { html: r[3], cls: 'wrap' }]))) +
      '<div class="toolbar">' + filters + '</div>' +
      '<div class="grid2"><div>' + section('Journal entries for ' + label(p), padded(cards || '<p class="muted">No entries of this type this month.</p>'), lab.plural(journals.length, 'entry', 'entries')) + '</div><div>' +
      section('Trial balance as of ' + label(p), table(['Account', 'Type', { label: 'Debit', num: true }, { label: 'Credit', num: true }], tbRows) + padded(tb.balanced ? chip('Debits equal credits', 'ok') : chip('Out of balance', 'bad')), 'Inception to date') + '</div></div>';
  }

  function renderChanges() {
    const find = (id) => model.contracts.find((c) => c.id === id);
    const original = find('SO-1003');
    const upsell = find('SO-1004');
    const perpetual = find('SO-1002');
    const renewal = find('SO-1005');
    const upsellLine = upsell.elements[0];
    const product = upsellLine.product;
    const customerArr = (customer, period) => lab.annualRecurringRevenue({ elements: model.elements.filter((e) => e.customer === customer) }, period);
    const arrBefore = customerArr(original.customer, upsell.startPeriod - 1);
    const arrAfter = customerArr(original.customer, upsell.startPeriod);
    const mntBefore = customerArr(perpetual.customer, renewal.startPeriod - 1);
    const mntAfter = customerArr(perpetual.customer, renewal.startPeriod);
    const upsellRows = [
      ['Original contract', original.id + ' · ' + original.elements[0].line.quantity + ' TB for ' + original.elements[0].termMonths + ' months from ' + label(original.startPeriod) + ' to ' + label(original.elements[0].endPeriod)],
      ['Change', 'Customer adds ' + upsellLine.line.quantity + ' TB in ' + label(upsell.startPeriod)],
      ['Co-term months', 'From ' + label(upsell.startPeriod) + ' to ' + label(upsellLine.endPeriod) + ' = ' + upsellLine.termMonths + ' months, so both end together'],
      ['Prorated price', upsellLine.line.quantity + ' TB x ' + money(product.listPrice) + ' x ' + upsellLine.termMonths + '/12 x (1 - ' + upsellLine.line.discountPercent + '%) = <b>' + money(upsellLine.salesAmount) + '</b>'],
      ['Accounting conclusion', 'The extra capacity is distinct and priced at ' + money(product.listPrice * (1 - upsellLine.line.discountPercent / 100)) + ' per TB per year, equal to its standalone selling price of ' + money(product.ssp) + '. So it is a separate contract: its own revenue arrangement, recognized ratably from ' + label(upsell.startPeriod) + '. The original arrangement is not touched.'],
      ['Billing', 'Billed a year in advance starting ' + label(upsell.startPeriod) + '; the last invoice covers the final ' + (upsellLine.termMonths % 12 || 12) + ' months up to the co-term end date'],
      [esc(original.customer) + ' subscription ARR', whole(arrBefore.subscription) + ' before, ' + whole(arrAfter.subscription) + ' after (+' + whole(arrAfter.subscription - arrBefore.subscription) + ')']
    ];
    const renewalRows = [
      ['Original contract', perpetual.id + ' · perpetual license with 12 months of maintenance ending ' + label(perpetual.elements[1].endPeriod)],
      ['Renewal', renewal.id + ' · 12 more months of maintenance from ' + label(renewal.startPeriod) + ' for ' + money(renewal.transactionPrice)],
      ['Accounting conclusion', 'A renewal is a new contract for a new service period. New arrangement, new revenue plan, invoiced in advance and recognized monthly.'],
      [esc(perpetual.customer) + ' maintenance ARR', whole(mntBefore.maintenance) + ' in the month before, ' + whole(mntAfter.maintenance) + ' after renewal (no gap means no churn)']
    ];
    const options = [
      ['Separate contract', 'Added goods are distinct and priced at standalone selling price', 'New revenue arrangement; nothing changes on the original', 'Upsell and renewal in this model'],
      ['Prospective treatment', 'Remaining goods are distinct but the change is not priced at SSP', 'Remaining unrecognized amount plus new consideration is reallocated going forward', 'Prospective merge of revenue arrangements'],
      ['Cumulative catch-up', 'Remaining goods are not distinct from what was already delivered', 'Single obligation updated, with a catch-up adjustment in the current period', 'Combined (retrospective) arrangement'],
      ['Cancellation or downgrade', 'Customer reduces or ends future service', 'Future revenue and billing removed from the change date; ARR drops (churn or contraction)', 'Update or close the arrangement and plans going forward']
    ];
    return header('8. Renewals, upsells and contract changes',
      'Most subscription revenue after year one comes from renewals and expansion. The accounting depends on whether the change adds distinct goods and whether it is priced at standalone selling price.') +
      '<div class="grid2">' + section('Upsell, co-termed: ' + upsell.id + ' added to ' + original.id, table(['', ''], upsellRows.map((r) => ['<b>' + r[0] + '</b>', { html: r[1], cls: 'wrap' }]))) +
      section('Renewal: ' + renewal.id + ' renews ' + perpetual.id, table(['', ''], renewalRows.map((r) => ['<b>' + r[0] + '</b>', { html: r[1], cls: 'wrap' }]))) + '</div>' +
      section('How a contract change is accounted for', table(['Treatment', 'When it applies', 'What happens', 'In NetSuite ARM'], options.map((r) => ['<b>' + r[0] + '</b>', { html: r[1], cls: 'wrap' }, { html: r[2], cls: 'wrap' }, { html: r[3], cls: 'wrap' }])));
  }

  function renderClose() {
    const p = state.asOf;
    const fyStart = lab.fiscalYearStart(p);
    const checks = lab.closeChecks(model, p);
    const month = lab.rollforward(model, p, p);
    const ytd = lab.rollforward(model, fyStart, p);
    const rollRow = (name, m, y) => [name, money(m), money(y)];
    const rollRows = [
      rollRow('Opening net contract balance (liability less asset)', month.opening.net, ytd.opening.net),
      rollRow('Add: billings', month.billings, ytd.billings),
      rollRow('Less: revenue recognized', -month.revenue, -ytd.revenue),
      { cls: 'total', cells: ['Closing net contract balance', money(month.calculated), money(ytd.calculated)] },
      rollRow('Presented as deferred revenue (liability)', month.closing.liability, ytd.closing.liability),
      rollRow('Presented as unbilled receivable (asset)', month.closing.asset, ytd.closing.asset),
      ['Ties to the general ledger', month.ties ? chip('Yes', 'ok') : chip('No', 'bad'), ytd.ties ? chip('Yes', 'ok') : chip('No', 'bad')]
    ];
    const position = lab.balanceSheetPosition(model, p);
    const balanceRows = position.byContract.filter((r) => r.contract.startPeriod <= p).map((r) => {
      const billed = lab.sum(r.contract.elements.map((e) => lab.cumulative(e.billingPlan, p)));
      const recognized = lab.sum(r.contract.elements.map((e) => lab.cumulative(e.revenuePlan, p)));
      return [r.contract.id, esc(r.contract.customer), money(billed), money(recognized), r.balance > 0 ? money(r.balance) : '', r.balance < 0 ? money(-r.balance) : ''];
    });
    balanceRows.push({ cls: 'total', cells: ['Total', '', '', '', money(position.liability), money(position.asset)] });
    const rpo = lab.remainingPerformanceObligations(model, p);
    const arr = lab.annualRecurringRevenue(model, p);
    const next = Array.from({ length: 12 }, (_, i) => p + 1 + i).filter((i) => i < lab.settings.periodCount);
    const categories = ['Term license', 'Support', 'SaaS', 'Perpetual license', 'Maintenance', 'Professional services'];
    const waterfall = categories.map((cat) => {
      const values = next.map((i) => lab.revenueForPeriod(model, i, (e) => e.product.category === cat && e.startPeriod <= p));
      return lab.sum(values) ? [cat].concat(values.map((v) => (v ? whole(v) : ''))).concat([whole(lab.sum(values))]) : null;
    }).filter(Boolean);
    const totalsByMonth = next.map((i) => lab.revenueForPeriod(model, i, (e) => !e.isVariable && e.startPeriod <= p));
    waterfall.push({ cls: 'total', cells: ['Contracted revenue'].concat(totalsByMonth.map(whole)).concat([whole(lab.sum(totalsByMonth))]) });

    return header('9. Month-end close',
      'The revenue close runs in a fixed order: update arrangements and plans, bill, post revenue recognition, then post reclassification. Finance then proves the balances with the deferred revenue rollforward and reports ARR and remaining performance obligations.') +
      section('Close checklist for ' + label(p), table(['Step', 'Result', 'Status'], checks.map((c) => ['<b>' + c.step + '</b>', c.detail, c.ok ? chip('Done', 'ok') : chip('Check', 'bad')]))) +
      '<div class="grid2">' + section('Deferred revenue rollforward', table(['', { label: label(p), num: true }, { label: lab.fiscalYearLabel(p) + ' to date', num: true }], rollRows)) +
      section('Contract balances by arrangement', table(['Arrangement', 'Customer', { label: 'Billed to date', num: true }, { label: 'Recognized to date', num: true }, { label: 'Deferred revenue', num: true }, { label: 'Unbilled receivable', num: true }], balanceRows)) + '</div>' +
      section('Subscription metrics as of ' + label(p), tiles([
        { k: 'Subscription ARR', v: whole(arr.subscription), s: Object.keys(arr.byCategory).filter((k) => k !== 'Maintenance').map((k) => k + ' ' + whole(arr.byCategory[k])).join(' · '), cls: 'green' },
        { k: 'Maintenance ARR', v: whole(arr.maintenance), s: 'Perpetual customers on maintenance', cls: 'grey' },
        { k: 'Total ARR', v: whole(arr.total), s: 'Annualized value of active recurring contracts' },
        { k: 'RPO, next 12 months', v: whole(rpo.current), s: 'Current portion', cls: 'amber' },
        { k: 'RPO, after 12 months', v: whole(rpo.noncurrent), s: 'Non-current portion', cls: 'purple' }
      ]) + padded('<p class="muted" style="margin:0">ARR annualizes each active recurring line: contract value divided by term months, times 12. A 3-year term license counts in ARR every year even though its revenue was recognized upfront. RPO is contracted revenue not yet recognized; usage is variable and excluded.</p>')) +
      section('Revenue waterfall, next 12 months (contracts signed to date)', table(['Revenue type'].concat(next.map((i) => ({ label: label(i), num: true }))).concat([{ label: 'Total', num: true }]), waterfall));
  }

  function renderMultiBook() {
    const p = state.asOf;
    const fy = fyPeriods();
    const quarters = [0, 1, 2, 3].map((q) => fy.slice(q * 3, q * 3 + 3)).filter((q) => q.length);
    let cumulative = 0;
    const rows = quarters.map((q) => {
      const primary = lab.sum(q.map((i) => lab.revenueForPeriod(model, i)));
      const secondary = lab.sum(q.map((i) => lab.secondaryBookRevenue(model, i)));
      cumulative = lab.round2(cumulative + primary - secondary);
      return { cls: q[0] > p ? '' : '', cells: [lab.fiscalQuarterLabel(q[0]), money(primary), money(secondary), signed(lab.round2(primary - secondary)), signed(cumulative)] };
    });
    const primaryFy = lab.sum(fy.map((i) => lab.revenueForPeriod(model, i)));
    const secondaryFy = lab.sum(fy.map((i) => lab.secondaryBookRevenue(model, i)));
    rows.push({ cls: 'total', cells: [lab.fiscalYearLabel(p) + ' total', money(primaryFy), money(secondaryFy), signed(lab.round2(primaryFy - secondaryFy)), ''] });
    const termLicenses = model.elements.filter((e) => e.product.category === 'Term license');
    const licenseRows = termLicenses.map((e) => [e.contractId, esc(e.customer), money(e.allocatedAmount), label(e.startPeriod) + ' (all at once)', whole(e.allocatedAmount / e.termMonths) + ' per month for ' + e.termMonths + ' months']);
    return header('10. Multi-book accounting',
      'The same contracts can be accounted for in more than one book. The primary book follows ASC 606. The secondary book here is an illustrative management or local book that spreads term license revenue over the term instead of recognizing it at delivery. Every other rule is the same.') +
      '<div class="note"><b>In NetSuite.</b> With Multi-Book Accounting and ARM together, each accounting book can carry its own revenue recognition rules and revenue plans for the same revenue arrangement, and month-end revenue and reclassification entries are created per book. Reports can then show the books side by side.</div>' +
      section('Revenue by book, ' + lab.fiscalYearLabel(p), table(['Quarter', { label: 'Primary book (ASC 606)', num: true }, { label: 'Secondary book', num: true }, { label: 'Difference', num: true }, { label: 'Cumulative in year', num: true }], rows)) +
      section('Term licenses: where the difference comes from', table(['Sales order', 'Customer', { label: 'Allocated license revenue', num: true }, 'Primary book', 'Secondary book'], licenseRows));
  }

  function renderNetSuite() {
    const rows = [
      ['1. Price book and SSP', 'Items with a revenue recognition rule, revenue plan triggers and revenue accounts; SSP kept on a fair value price list', 'Item record (Revenue Recognition / Amortization subtab), Revenue Recognition Rules, Fair Value Price List'],
      ['2. Quote', 'Estimate or CPQ quote converted to an approved sales order', 'Estimate, Sales Order'],
      ['3. Contract and allocation', 'Sales order lines become revenue elements in a revenue arrangement; revenue allocated by fair value with carve in / carve out', 'Revenue Arrangement, Revenue Element, Update Revenue Arrangements and Revenue Plans'],
      ['4. Revenue plans', 'Actual and forecast plans built from each element\'s rule: point in time, straight-line over term, percent complete or event based', 'Revenue Recognition Plans'],
      ['5. Billing', 'Billing schedules or subscriptions drive invoices; invoices post to AR and deferred revenue', 'Billing Schedules or SuiteBilling Subscriptions, Invoice'],
      ['6. Cash', 'Payments applied to invoices; aging used for collections', 'Customer Payment, A/R Aging report'],
      ['7. General ledger', 'Monthly revenue recognition journal entries, in summary or detail', 'Create Revenue Recognition Journal Entries (can be scheduled)'],
      ['8. Contract changes', 'Separate arrangement, combined arrangement (retrospective merge) or prospective merge', 'Revenue Arrangement merge options'],
      ['9. Month-end close', 'After revenue entries, reclassification nets each arrangement into deferred revenue or unbilled receivable; must run every month', 'Create Reclassification Journal Entries (can be scheduled)'],
      ['10. Multi-book', 'Separate revenue rules and plans per accounting book', 'Multi-Book Accounting with ARM']
    ];
    const build = [
      ['Usage import', 'Map/Reduce script that loads monthly usage from the product platform, rates it and creates usage billing lines', 'Map/Reduce, SuiteQL, N/record'],
      ['Close checks', 'Saved searches and a Suitelet dashboard that compare billing, revenue plans and GL balances by arrangement before close', 'Saved Search, Suitelet, SuiteQL'],
      ['ARR and RPO reporting', 'SuiteQL over revenue elements and plans for annualized contract value and remaining performance obligations', 'SuiteQL, SuiteAnalytics Workbook'],
      ['Contract change controls', 'Workflow that holds changed orders for revenue team review before the arrangement update runs', 'SuiteFlow, approval routing'],
      ['Renewal pipeline', 'Scheduled script that creates renewal quotes 90 days before term end', 'Scheduled Script, Estimate']
    ];
    return header('11. How this maps to NetSuite Advanced Revenue Management',
      'Each step in this app has a direct counterpart in NetSuite ARM. The app is a standalone model; the table below is how the same flow would be configured and automated in NetSuite.') +
      section('App step to NetSuite ARM', table(['Step', 'What happens', 'NetSuite record or process'], rows.map((r) => ['<b>' + r[0] + '</b>', { html: r[1], cls: 'wrap' }, { html: r[2], cls: 'wrap' }]))) +
      section('Month-end revenue processing order', padded('<ol style="margin:0;padding-left:18px;line-height:1.8"><li>Update Revenue Arrangements, then Update Revenue Plans</li><li>Bill: invoices from billing schedules or subscriptions, plus usage</li><li>Create Revenue Recognition Journal Entries for the period</li><li>Create Reclassification Journal Entries (always after revenue recognition, every month)</li><li>Review deferred revenue rollforward, unbilled receivable, RPO and ARR; close the period</li></ol>')) +
      section('Automation I would build around ARM', table(['Need', 'Approach', 'Tools'], build.map((r) => ['<b>' + r[0] + '</b>', { html: r[1], cls: 'wrap' }, r[2]])));
  }

  const RENDERERS = {
    overview: renderOverview, pricebook: renderPriceBook, quote: renderQuote, contracts: renderContracts, plans: renderPlans,
    billing: renderBilling, cash: renderCash, ledger: renderLedger, changes: renderChanges, close: renderClose,
    multibook: renderMultiBook, netsuite: renderNetSuite
  };

  function renderNav() {
    document.getElementById('sidenav').innerHTML = PAGES.map((page) => (page.group ? '<div class="group">' + page.group + '</div>' : '') +
      '<a data-action="go" data-page="' + page.id + '" class="' + (page.id === state.page ? 'active' : '') + '"><span class="num">' + page.num + '</span>' + page.title + '</a>').join('');
    const select = document.getElementById('asof-select');
    select.innerHTML = Array.from({ length: lab.settings.periodCount }, (_, i) => '<option value="' + i + '"' + (i === state.asOf ? ' selected' : '') + '>' + label(i) + ' · ' + lab.fiscalQuarterLabel(i) + '</option>').join('');
  }

  function render() {
    renderNav();
    document.getElementById('page').innerHTML = RENDERERS[state.page]() + '<div class="foot">Fictional sample data for a portfolio project. Built by Likith Kumar Pallerla.</div>';
    if (window.location.hash.slice(1) !== state.page) history.replaceState(null, '', '#' + state.page);
  }

  function setPeriod(period) {
    state.asOf = Math.max(0, Math.min(lab.settings.periodCount - 1, period));
    render();
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'go') { state.page = target.dataset.page; render(); window.scrollTo(0, 0); }
    if (action === 'prev-period') setPeriod(state.asOf - 1);
    if (action === 'next-period') setPeriod(state.asOf + 1);
    if (action === 'journal-filter') { state.journalFilter = target.dataset.type; render(); }
    if (action === 'add-line') { state.draft.lines.push({ sku: 'TL-PLAT', quantity: 100, termMonths: 12, discountPercent: 10, deliveryMonths: 2 }); render(); }
    if (action === 'remove-line') { state.draft.lines.splice(Number(target.dataset.index), 1); render(); }
    if (action === 'create-order' && state.draft.lines.length) {
      const id = 'SO-' + (2001 + state.userContracts.length);
      state.userContracts.push(draftToContract(state.draft, id));
      saveUserContracts();
      rebuild();
      state.contractId = id;
      state.page = 'contracts';
      render();
    }
    if (action === 'remove-contract') {
      state.userContracts = state.userContracts.filter((c) => c.id !== target.dataset.id);
      saveUserContracts(); rebuild(); render();
    }
    if (action === 'reset-contracts') { state.userContracts = []; saveUserContracts(); rebuild(); render(); }
  });

  document.addEventListener('change', (event) => {
    const target = event.target;
    const action = target.dataset.action;
    if (action === 'set-period') setPeriod(Number(target.value));
    if (action === 'select-contract') { state.contractId = target.value; render(); }
    if (action === 'draft-field') { state.draft[target.dataset.field] = target.value; render(); }
    if (action === 'draft-line') {
      const line = state.draft.lines[Number(target.dataset.index)];
      line[target.dataset.field] = target.dataset.field === 'sku' ? target.value : Number(target.value);
      render();
    }
  });

  window.addEventListener('hashchange', () => {
    const page = window.location.hash.slice(1);
    if (RENDERERS[page] && page !== state.page) { state.page = page; render(); }
  });

  const hot = window.claude && window.claude.hot;
  const start = (saved) => {
    const keep = saved || {};
    ['page', 'asOf', 'contractId', 'journalFilter', 'draft'].forEach((key) => { if (keep[key] !== undefined) state[key] = keep[key]; });
    rebuild();
    const initial = window.location.hash.slice(1);
    if (RENDERERS[initial]) state.page = initial;
    render();
  };
  if (hot) hot.snapshot(() => ({ page: state.page, asOf: state.asOf, contractId: state.contractId, journalFilter: state.journalFilter, draft: state.draft }));
  if (hot && hot.ready) hot.ready(start);
  else start((hot && hot.data) || {});
})(window.RevLab);

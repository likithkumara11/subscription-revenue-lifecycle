window.RevLab = window.RevLab || {};

(function (lab) {
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
  const sum = (values) => round2(values.reduce((total, value) => total + value, 0));
  const zeros = () => new Array(lab.settings.periodCount).fill(0);

  lab.round2 = round2;
  lab.sum = sum;

  lab.periodLabel = (period) => {
    const monthNumber = lab.settings.firstMonth + period;
    return MONTH_NAMES[monthNumber % 12] + ' ' + (lab.settings.firstYear + Math.floor(monthNumber / 12));
  };

  lab.fiscalYearOf = (period) => Math.floor(period / 12);
  lab.fiscalYearLabel = (period) => 'FY' + String(lab.settings.firstYear + 1 + lab.fiscalYearOf(period)).slice(2);
  lab.fiscalQuarterLabel = (period) => 'Q' + (Math.floor((period % 12) / 3) + 1) + ' ' + lab.fiscalYearLabel(period);
  lab.fiscalYearStart = (period) => lab.fiscalYearOf(period) * 12;

  lab.productBySku = (sku) => lab.products.find((product) => product.sku === sku);

  const salesAmountFor = (line, product) => {
    const discount = 1 - (line.discountPercent || 0) / 100;
    if (product.pricing === 'annual') return round2(line.quantity * product.listPrice * (line.termMonths / 12) * discount);
    if (product.pricing === 'oneTime') return round2(line.quantity * product.listPrice * discount);
    return 0;
  };

  const sspAmountFor = (line, product) => {
    if (product.pricing === 'annual') return round2(line.quantity * product.ssp * (line.termMonths / 12));
    if (product.pricing === 'oneTime') return round2(line.quantity * product.ssp);
    return 0;
  };

  const usageQuantity = (line, monthInTerm) => lab.usagePattern[(monthInTerm + (line.usageOffset || 0)) % lab.usagePattern.length];

  const spreadEvenly = (total, startPeriod, months) => {
    const plan = zeros();
    const monthly = round2(total / months);
    for (let i = 0; i < months; i++) {
      const period = startPeriod + i;
      if (period >= plan.length) break;
      plan[period] = i === months - 1 ? round2(total - monthly * (months - 1)) : monthly;
    }
    return plan;
  };

  const spreadByShares = (total, startPeriod, shares) => {
    const plan = zeros();
    let used = 0;
    shares.forEach((share, i) => {
      const period = startPeriod + i;
      if (period >= plan.length) return;
      const amount = i === shares.length - 1 ? round2(total - used) : round2(total * share);
      plan[period] = amount;
      used = round2(used + amount);
    });
    return plan;
  };

  const usagePlan = (line, product, startPeriod) => {
    const plan = zeros();
    const price = product.listPrice * (1 - (line.discountPercent || 0) / 100);
    for (let i = 0; i < line.termMonths; i++) {
      const period = startPeriod + i;
      if (period >= plan.length) break;
      plan[period] = round2(usageQuantity(line, i) * price);
    }
    return plan;
  };

  const revenuePlanFor = (element, ruleOverride) => {
    const rule = ruleOverride || element.product.revenueRule;
    if (rule === 'pointInTime') {
      const plan = zeros();
      plan[element.startPeriod] = element.allocatedAmount;
      return plan;
    }
    if (rule === 'ratable') return spreadEvenly(element.allocatedAmount, element.startPeriod, element.termMonths);
    if (rule === 'asPerformed') return spreadByShares(element.allocatedAmount, element.startPeriod, element.deliveryPlan);
    return usagePlan(element.line, element.product, element.startPeriod);
  };

  const billingPlanFor = (element) => {
    const plan = zeros();
    const rule = element.product.billingRule;
    if (rule === 'annualInAdvance') {
      const years = Math.ceil(element.termMonths / 12);
      let billed = 0;
      for (let year = 0; year < years; year++) {
        const period = element.startPeriod + year * 12;
        const months = Math.min(12, element.termMonths - year * 12);
        const amount = year === years - 1 ? round2(element.salesAmount - billed) : round2(element.salesAmount * months / element.termMonths);
        billed = round2(billed + amount);
        if (period < plan.length) plan[period] = amount;
      }
      return plan;
    }
    if (rule === 'upfront') {
      plan[element.startPeriod] = element.salesAmount;
      return plan;
    }
    if (rule === 'milestone') {
      const half = round2(element.salesAmount / 2);
      plan[element.startPeriod] = round2(plan[element.startPeriod] + half);
      const lastPeriod = element.startPeriod + element.deliveryPlan.length - 1;
      if (lastPeriod < plan.length) plan[lastPeriod] = round2(plan[lastPeriod] + element.salesAmount - half);
      return plan;
    }
    return usagePlan(element.line, element.product, element.startPeriod);
  };

  const buildElements = (contract) => {
    const elements = contract.lines.map((line, index) => {
      const product = lab.productBySku(line.sku);
      const termMonths = product.pricing === 'oneTime'
        ? (product.revenueRule === 'asPerformed' ? line.deliveryPlan.length : 1)
        : line.termMonths;
      return {
        id: contract.id + '-' + (index + 1),
        contractId: contract.id,
        customer: contract.customer,
        line,
        product,
        startPeriod: contract.startPeriod,
        endPeriod: contract.startPeriod + termMonths - 1,
        termMonths,
        deliveryPlan: line.deliveryPlan || [],
        isVariable: product.pricing === 'usage',
        salesAmount: salesAmountFor(line, product),
        sspAmount: sspAmountFor(line, product),
        allocatedAmount: 0
      };
    });

    const fixed = elements.filter((element) => !element.isVariable);
    const transactionPrice = sum(fixed.map((element) => element.salesAmount));
    const totalSsp = sum(fixed.map((element) => element.sspAmount));
    fixed.forEach((element) => {
      element.sspShare = totalSsp ? element.sspAmount / totalSsp : 0;
      element.allocatedAmount = round2(transactionPrice * element.sspShare);
    });
    const difference = round2(transactionPrice - sum(fixed.map((element) => element.allocatedAmount)));
    if (difference !== 0 && fixed.length) {
      const largest = fixed.reduce((a, b) => (b.allocatedAmount > a.allocatedAmount ? b : a));
      largest.allocatedAmount = round2(largest.allocatedAmount + difference);
    }
    elements.filter((element) => element.isVariable).forEach((element) => { element.sspShare = 0; });

    elements.forEach((element) => {
      element.carveAmount = element.isVariable ? 0 : round2(element.allocatedAmount - element.salesAmount);
      element.revenuePlan = revenuePlanFor(element);
      element.billingPlan = billingPlanFor(element);
      if (element.isVariable) {
        element.salesAmount = 0;
        element.allocatedAmount = 0;
      }
    });

    return { elements, transactionPrice, totalSsp };
  };

  const buildInvoices = (contracts) => {
    const invoices = [];
    const periodCount = lab.settings.periodCount;
    for (let period = 0; period < periodCount; period++) {
      contracts.forEach((contract) => {
        const lines = contract.elements
          .filter((element) => element.billingPlan[period] !== 0)
          .map((element) => ({ elementId: element.id, sku: element.product.sku, description: element.product.name, amount: element.billingPlan[period], isUsage: element.isVariable }));
        if (!lines.length) return;
        const total = sum(lines.map((line) => line.amount));
        const paidPeriod = period + Math.ceil(contract.paymentDays / 30);
        invoices.push({
          number: 'INV-' + (2001 + invoices.length),
          contractId: contract.id,
          customer: contract.customer,
          period,
          lines,
          total,
          paymentDays: contract.paymentDays,
          paidPeriod: paidPeriod < periodCount ? paidPeriod : null
        });
      });
    }
    return invoices;
  };

  const journalLine = (account, debit, credit, memo) => ({ account, debit: round2(debit || 0), credit: round2(credit || 0), memo: memo || '' });

  const buildJournals = (contracts, invoices) => {
    const journals = [];
    const periodCount = lab.settings.periodCount;
    let journalNumber = 5001;
    const add = (period, type, memo, lines, extra) => {
      journals.push(Object.assign({ number: 'JE-' + journalNumber++, period, type, memo, lines }, extra || {}));
    };

    for (let period = 0; period < periodCount; period++) {
      invoices.filter((invoice) => invoice.period === period).forEach((invoice) => {
        add(period, 'Invoice', invoice.number + ' ' + invoice.customer, [
          journalLine('1200', invoice.total, 0, 'Bill customer'),
          journalLine('2400', 0, invoice.total, 'Defer billed amount')
        ], { source: invoice.number, contractId: invoice.contractId });
      });

      contracts.forEach((contract) => {
        const byAccount = {};
        contract.elements.forEach((element) => {
          const amount = element.revenuePlan[period];
          if (!amount) return;
          byAccount[element.product.account] = round2((byAccount[element.product.account] || 0) + amount);
        });
        const total = sum(Object.values(byAccount));
        if (!total) return;
        const lines = [journalLine('2400', total, 0, 'Release deferred revenue')];
        Object.keys(byAccount).sort().forEach((account) => lines.push(journalLine(account, 0, byAccount[account], 'Recognize revenue')));
        add(period, 'Revenue recognition', contract.id + ' ' + contract.customer, lines, { contractId: contract.id });
      });

      invoices.filter((invoice) => invoice.paidPeriod === period).forEach((invoice) => {
        add(period, 'Payment', invoice.number + ' ' + invoice.customer, [
          journalLine('1000', invoice.total, 0, 'Cash received'),
          journalLine('1200', 0, invoice.total, 'Clear receivable')
        ], { source: invoice.number, contractId: invoice.contractId });
      });

      contracts.forEach((contract) => {
        const balance = lab.contractBalance(contract, period);
        if (balance < 0) {
          add(period, 'Reclassification', contract.id + ' ' + contract.customer + ' (reverses next period)', [
            journalLine('1250', -balance, 0, 'Revenue ahead of billing'),
            journalLine('2400', 0, -balance, 'Clear debit balance in deferred revenue')
          ], { contractId: contract.id, reverses: true });
        }
      });
    }
    return journals;
  };

  lab.cumulative = (plan, throughPeriod) => sum(plan.slice(0, throughPeriod + 1));

  lab.contractBalance = (contract, throughPeriod) => {
    if (throughPeriod < 0) return 0;
    const billed = sum(contract.elements.map((element) => lab.cumulative(element.billingPlan, throughPeriod)));
    const recognized = sum(contract.elements.map((element) => lab.cumulative(element.revenuePlan, throughPeriod)));
    return round2(billed - recognized);
  };

  lab.buildModel = (contractInputs) => {
    const contracts = contractInputs.map((input) => {
      const built = buildElements(input);
      const lastPeriod = Math.max.apply(null, built.elements.map((element) => element.endPeriod));
      return Object.assign({}, input, built, { endPeriod: lastPeriod });
    });
    const invoices = buildInvoices(contracts);
    const journals = buildJournals(contracts, invoices);
    const elements = contracts.reduce((all, contract) => all.concat(contract.elements), []);
    return { contracts, invoices, journals, elements };
  };

  lab.revenueForPeriod = (model, period, filter) => sum(model.elements.filter(filter || (() => true)).map((element) => element.revenuePlan[period]));
  lab.billingsForPeriod = (model, period) => sum(model.elements.map((element) => element.billingPlan[period]));

  lab.revenueByCategory = (model, fromPeriod, toPeriod) => {
    const totals = {};
    model.elements.forEach((element) => {
      const amount = sum(element.revenuePlan.slice(fromPeriod, toPeriod + 1));
      if (!amount) return;
      totals[element.product.category] = round2((totals[element.product.category] || 0) + amount);
    });
    return totals;
  };

  lab.balanceSheetPosition = (model, period) => {
    let liability = 0;
    let asset = 0;
    const byContract = model.contracts.map((contract) => {
      const balance = lab.contractBalance(contract, period);
      if (balance > 0) liability = round2(liability + balance);
      if (balance < 0) asset = round2(asset - balance);
      return { contract, balance };
    });
    const receivables = sum(model.invoices.filter((invoice) => invoice.period <= period && (invoice.paidPeriod === null || invoice.paidPeriod > period)).map((invoice) => invoice.total));
    const cash = sum(model.invoices.filter((invoice) => invoice.paidPeriod !== null && invoice.paidPeriod <= period).map((invoice) => invoice.total));
    return { liability, asset, net: round2(liability - asset), receivables, cash, byContract };
  };

  lab.rollforward = (model, fromPeriod, toPeriod) => {
    const opening = lab.balanceSheetPosition(model, fromPeriod - 1);
    const closing = lab.balanceSheetPosition(model, toPeriod);
    let billings = 0;
    let revenue = 0;
    for (let period = fromPeriod; period <= toPeriod; period++) {
      billings = round2(billings + lab.billingsForPeriod(model, period));
      revenue = round2(revenue + lab.revenueForPeriod(model, period));
    }
    const calculated = round2(opening.net + billings - revenue);
    return { opening, closing, billings, revenue, calculated, ties: Math.abs(calculated - closing.net) < 0.01 };
  };

  lab.remainingPerformanceObligations = (model, period) => {
    let current = 0;
    let noncurrent = 0;
    model.elements.filter((element) => !element.isVariable && element.startPeriod <= period).forEach((element) => {
      element.revenuePlan.forEach((amount, planPeriod) => {
        if (planPeriod <= period || !amount) return;
        if (planPeriod <= period + 12) current = round2(current + amount);
        else noncurrent = round2(noncurrent + amount);
      });
    });
    return { current, noncurrent, total: round2(current + noncurrent) };
  };

  lab.annualRecurringRevenue = (model, period) => {
    const result = { subscription: 0, maintenance: 0, byCategory: {} };
    model.elements.forEach((element) => {
      if (element.product.recurring === 'none') return;
      if (period < element.startPeriod || period > element.endPeriod) return;
      const annualized = round2(element.salesAmount / element.termMonths * 12);
      result[element.product.recurring] = round2(result[element.product.recurring] + annualized);
      result.byCategory[element.product.category] = round2((result.byCategory[element.product.category] || 0) + annualized);
    });
    result.total = round2(result.subscription + result.maintenance);
    return result;
  };

  lab.trialBalance = (model, period) => {
    const balances = {};
    lab.accounts.forEach((account) => { balances[account.number] = { debit: 0, credit: 0 }; });
    model.journals.forEach((journal) => {
      if (journal.period > period) return;
      if (journal.reverses && journal.period !== period) return;
      journal.lines.forEach((line) => {
        balances[line.account].debit = round2(balances[line.account].debit + line.debit);
        balances[line.account].credit = round2(balances[line.account].credit + line.credit);
      });
    });
    const rows = lab.accounts.map((account) => {
      const net = round2(balances[account.number].debit - balances[account.number].credit);
      return { account, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0 };
    });
    const totalDebit = sum(rows.map((row) => row.debit));
    const totalCredit = sum(rows.map((row) => row.credit));
    return { rows, totalDebit, totalCredit, balanced: Math.abs(totalDebit - totalCredit) < 0.01 };
  };

  lab.secondaryBookRevenue = (model, period) => {
    return sum(model.elements.map((element) => {
      if (element.product.category !== 'Term license') return element.revenuePlan[period];
      return revenuePlanFor(Object.assign({}, element, { termMonths: element.line.termMonths }), 'ratable')[period];
    }));
  };

  lab.agingBuckets = (model, period) => {
    const buckets = ['Current', '1-30 days past due', '31-60 days past due', 'Over 60 days past due'];
    const rows = {};
    model.invoices.forEach((invoice) => {
      if (invoice.period > period) return;
      if (invoice.paidPeriod !== null && invoice.paidPeriod <= period) return;
      const daysPastDue = (period - invoice.period) * 30 - lab.settings.invoiceDueDays;
      const bucket = daysPastDue <= 0 ? 0 : daysPastDue <= 30 ? 1 : daysPastDue <= 60 ? 2 : 3;
      rows[invoice.customer] = rows[invoice.customer] || [0, 0, 0, 0];
      rows[invoice.customer][bucket] = round2(rows[invoice.customer][bucket] + invoice.total);
    });
    return { buckets, rows };
  };

  lab.invoiceStatus = (invoice, period) => {
    if (invoice.period > period) return 'Scheduled';
    if (invoice.paidPeriod !== null && invoice.paidPeriod <= period) return 'Paid';
    return 'Open';
  };

  lab.closeChecks = (model, period) => {
    const tb = lab.trialBalance(model, period);
    const roll = lab.rollforward(model, period, period);
    const recJournals = model.journals.filter((journal) => journal.period === period && journal.type === 'Revenue recognition');
    const reclassJournals = model.journals.filter((journal) => journal.period === period && journal.type === 'Reclassification');
    const position = lab.balanceSheetPosition(model, period);
    const contractAssetPerTb = tb.rows.find((row) => row.account.number === '1250').debit;
    return [
      { step: '1. Update revenue arrangements and revenue plans', detail: lab.plural(model.contracts.filter((c) => c.startPeriod <= period).length, 'arrangement') + ' and their plans are current', ok: true },
      { step: '2. Create invoices from billing schedules', detail: lab.plural(model.invoices.filter((i) => i.period === period).length, 'invoice') + ' for ' + lab.periodLabel(period), ok: true },
      { step: '3. Create revenue recognition journal entries', detail: lab.plural(recJournals.length, 'journal entry', 'journal entries') + ', ' + lab.formatMoney(lab.revenueForPeriod(model, period)) + ' revenue', ok: true },
      { step: '4. Create reclassification journal entries', detail: lab.plural(reclassJournals.length, 'entry', 'entries') + ' move ' + lab.formatMoney(position.asset) + ' to unbilled receivable', ok: Math.abs(contractAssetPerTb - position.asset) < 0.01 },
      { step: '5. Trial balance debits equal credits', detail: lab.formatMoney(tb.totalDebit) + ' = ' + lab.formatMoney(tb.totalCredit), ok: tb.balanced },
      { step: '6. Deferred revenue rollforward ties to the GL', detail: 'Opening + billings - revenue = ' + lab.formatMoney(roll.calculated), ok: roll.ties }
    ];
  };

  lab.plural = (count, one, many) => count + ' ' + (count === 1 ? one : (many || one + 's'));

  lab.formatMoney = (value, decimals) => {
    const places = decimals === undefined ? 2 : decimals;
    const absolute = Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places });
    return value < 0 ? '(' + '$' + absolute + ')' : '$' + absolute;
  };
})(window.RevLab);

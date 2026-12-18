const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console };
vm.createContext(context);
['data.js', 'engine.js'].forEach((file) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context));
const lab = context.window.RevLab;
const model = lab.buildModel(lab.sampleContracts);
const failures = [];
const check = (name, condition, detail) => { if (!condition) failures.push(name + (detail ? ': ' + detail : '')); };

for (let period = 0; period < lab.settings.periodCount; period++) {
  const tb = lab.trialBalance(model, period);
  check('Trial balance ' + lab.periodLabel(period), tb.balanced, tb.totalDebit + ' vs ' + tb.totalCredit);
  const roll = lab.rollforward(model, period, period);
  check('Rollforward ' + lab.periodLabel(period), roll.ties);
  const position = lab.balanceSheetPosition(model, period);
  const tbRow = (n) => tb.rows.find((row) => row.account.number === n);
  check('Contract asset ties ' + lab.periodLabel(period), Math.abs(tbRow('1250').debit - position.asset) < 0.01);
  check('Deferred revenue ties ' + lab.periodLabel(period), Math.abs(tbRow('2400').credit - position.liability) < 0.01, tbRow('2400').credit + ' vs ' + position.liability);
  check('AR ties ' + lab.periodLabel(period), Math.abs(tbRow('1200').debit - position.receivables) < 0.01);
  check('Cash ties ' + lab.periodLabel(period), Math.abs(tbRow('1000').debit - position.cash) < 0.01);
}
model.journals.forEach((j) => {
  const d = lab.sum(j.lines.map((l) => l.debit)); const c = lab.sum(j.lines.map((l) => l.credit));
  check('Journal balanced ' + j.number, Math.abs(d - c) < 0.01);
});
model.contracts.forEach((contract) => {
  const billed = lab.sum(contract.elements.map((e) => lab.sum(e.billingPlan)));
  const recognized = lab.sum(contract.elements.map((e) => lab.sum(e.revenuePlan)));
  check('Billed equals recognized over life ' + contract.id, Math.abs(billed - recognized) < 0.01, billed + ' vs ' + recognized);
  const allocated = lab.sum(contract.elements.filter((e) => !e.isVariable).map((e) => e.allocatedAmount));
  check('Allocation equals transaction price ' + contract.id, Math.abs(allocated - contract.transactionPrice) < 0.01);
  contract.elements.filter((e) => !e.isVariable).forEach((e) => {
    check('Plan equals allocation ' + e.id, Math.abs(lab.sum(e.revenuePlan) - e.allocatedAmount) < 0.01);
    check('Billing equals sales amount ' + e.id, Math.abs(lab.sum(e.billingPlan) - e.salesAmount) < 0.01);
  });
});
for (let period = 0; period < lab.settings.periodCount; period++) {
  const rpo = lab.remainingPerformanceObligations(model, period);
  const fixedTotal = lab.sum(model.contracts.filter((c) => c.startPeriod <= period).map((c) => c.transactionPrice));
  const recognizedFixed = lab.sum(model.elements.filter((e) => !e.isVariable).map((e) => lab.cumulative(e.revenuePlan, period)));
  check('RPO ties ' + lab.periodLabel(period), Math.abs(rpo.total - (fixedTotal - recognizedFixed)) < 0.01);
  const next12 = lab.sum(Array.from({ length: 12 }, (_, i) => period + 1 + i).filter((i) => i < lab.settings.periodCount).map((i) => lab.revenueForPeriod(model, i, (e) => !e.isVariable && e.startPeriod <= period)));
  check('RPO current ties to waterfall ' + lab.periodLabel(period), Math.abs(next12 - rpo.current) < 0.01, next12 + ' vs ' + rpo.current);
}

const sample = model.contracts[0];
console.log('Northwind TP', sample.transactionPrice, 'SSP', sample.totalSsp);
sample.elements.forEach((e) => console.log(' ', e.product.sku, 'sales', e.salesAmount, 'ssp', e.sspAmount, 'alloc', e.allocatedAmount, 'carve', e.carveAmount, 'Apr rev', e.revenuePlan[0], 'Apr bill', e.billingPlan[0]));
const p = lab.settings.defaultAsOfPeriod;
console.log('As of', lab.periodLabel(p), JSON.stringify(lab.balanceSheetPosition(model, p), (k, v) => k === 'byContract' ? undefined : v));
console.log('ARR', JSON.stringify(lab.annualRecurringRevenue(model, p)), 'RPO', JSON.stringify(lab.remainingPerformanceObligations(model, p)));
console.log('Journals', model.journals.length, 'Invoices', model.invoices.length);
console.log(failures.length ? 'FAILURES:\n' + failures.slice(0, 20).join('\n') : 'ALL CHECKS PASSED (' + lab.settings.periodCount + ' periods)');
process.exit(failures.length ? 1 : 0);

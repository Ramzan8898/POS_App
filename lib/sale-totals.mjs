export const roundMoney = n => Math.round((n + Number.EPSILON) * 100) / 100;

export function validateSaleTotals(products, paid, customerId, walkInId, creditLimit, owed) {
  const total = roundMoney(products.reduce((sum, x) => sum + roundMoney(x.qty * x.p.retail_price), 0));
  if (!Number.isFinite(total) || total <= 0) throw new Error('Sale total must be positive.');
  if (!Number.isFinite(paid) || paid < 0 || paid > total) throw new Error('Invalid paid amount.');
  const due = roundMoney(total - paid);
  if (due > 0 && walkInId === customerId) throw new Error('Walk-in customers must pay in full.');
  if (due > 0 && creditLimit > 0 && owed + due > creditLimit + 0.004) throw new Error('Customer credit limit exceeded.');
  return { total, due };
}

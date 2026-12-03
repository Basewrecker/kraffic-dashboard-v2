import { test } from 'node:test'
import assert from 'node:assert/strict'
import { methodOf, partyLines, receiptNumber, receiptOf, timeOf } from './receipt.js'
import { longDate, longPeriod } from './format.js'

// The receipt drawer and its PDF (owner, 2026-12-03)
const workspace = { legalName: 'Auden Labs, Inc.', address: '1 Road\nCity', taxId: 'EIN 1', support: 'support@auden.ai', owner: 'pay@client.example' }
const planName = (id) => ({ starter: 'Starter', plus: 'Plus', growth: 'Growth', authority: 'Authority' })[id] ?? '—'
const VISA = { brand: 'Visa', last4: '4242' }
const details = { company: 'Northfield Ltd.', address: '48 Harbour Street', taxId: 'EIN 2', email: 'billing@northfield.example' }
const b = { card: VISA, details, activity: [] }
const inv = (over = {}) => ({ number: 'INV-0007', date: '2026-11-29', from: '2026-11-29', to: '2026-12-27', amount: 2333.33, status: 'Paid', kind: 'proration', plan: 'authority',
  lines: [{ kind: 'plan', plan: 'authority', amount: 5600 }, { kind: 'credit', plan: 'growth', amount: -3266.67 }], ...over })
const of = (bb, i) => receiptOf(bb, i, { workspace, planName })
const row = (r, key) => r.totals.find((t) => t.key === key)

test('dates on a receipt always carry the year', () => {
  assert.equal(longDate('2026-11-29'), 'Nov 29, 2026')
  assert.equal(longPeriod('2026-11-29', '2026-12-27'), 'Nov 29 – Dec 27, 2026')
  assert.equal(longPeriod('2026-12-27', '2027-01-27'), 'Dec 27, 2026 – Jan 27, 2027')
})
test('a paid upgrade: the plan, then the proration credit as its own line with a minus', () => {
  const r = of(b, inv())
  assert.equal(r.title, 'Receipt')
  assert.deepEqual(r.hero, { amount: '$2,333.33', struck: false, note: null, pay: false, label: 'Amount paid', tone: 'ink', sub: 'Paid Nov 29, 2026 · Visa ending 4242' })
  assert.deepEqual(r.items.map((i) => [i.kind, i.name, i.period, i.qty, i.amount]), [
    ['plan', 'Authority plan', 'Nov 29 – Dec 27, 2026', 1, 5600], ['credit', 'Unused time on Growth', 'Nov 29 – Dec 27, 2026', 1, -3266.67]])
  assert.deepEqual(r.totals.map((t) => [t.label, t.value]), [['Subtotal', '$2,333.33'], ['Tax', 'No tax'], ['Total', '$2,333.33'], ['Amount paid', '$2,333.33'], ['Amount due', '$0']])
  assert.deepEqual(r.payment.map((p) => p.label), ['Payment method', 'Paid', 'Receipt number'])
  assert.deepEqual(r.events.map((e) => e.type), ['created', 'attempted', 'paid', 'emailed'])
  assert.equal(r.events.at(-1).bold, 'billing@northfield.example')
  assert.equal(r.email, 'Email receipt')
  assert.equal(r.pdf, true)
})
test('tax, when there is some, is its own row and part of the total', () => {
  const r = of(b, inv({ lines: [{ kind: 'plan', plan: 'starter', amount: 99 }], tax: 8.17 }))
  assert.deepEqual([row(r, 'tax').value, row(r, 'total').value, row(r, 'paid').value], ['$8.17', '$107.17', '$107.17'])
})
test('the next invoice: due, no number, no history, no PDF yet', () => {
  const r = of(b, inv({ status: 'Upcoming', number: undefined, date: '2026-12-27', lines: [{ kind: 'plan', plan: 'authority', amount: 6000 }] }))
  assert.equal(r.title, 'Next invoice')
  assert.equal(r.number, null)
  assert.equal(r.hero.label, 'Amount due')
  assert.equal(r.hero.sub, 'Due Dec 27, 2026 · Visa ending 4242')
  assert.deepEqual([row(r, 'paid').value, row(r, 'due').value], ['$0', '$6,000'])
  assert.deepEqual(r.events, [])
  assert.equal(r.pdf, false)
  assert.equal(r.email, null)
})
test('a failed payment: the amount in red, the retry date and Pay now; it is an invoice, not a receipt', () => {
  const r = of({ ...b, retryOn: '2026-12-01' }, inv({ status: 'Failed', number: 'INV-0006', date: '2026-11-27', lines: [{ kind: 'plan', plan: 'growth', amount: 3500 }] }))
  assert.equal(r.title, 'Invoice')
  assert.equal(r.hero.tone, 'red')
  assert.equal(r.hero.pay, true)
  assert.equal(r.hero.sub, 'Visa ending 4242 was declined on Nov 27, 2026.')
  assert.equal(r.hero.note, 'We’ll try again on Dec 1, 2026.')
  assert.equal(row(r, 'due').value, '$3,500')
  assert.deepEqual(r.payment.map((p) => p.label), ['Declined', 'Last attempt', 'Next attempt'])
  assert.deepEqual(r.events.map((e) => e.type), ['created', 'attempted', 'failed'])
  assert.equal(r.email, 'Email invoice')
})
test('a refund: paid, then returned; nothing is due', () => {
  const r = of({ ...b, endedOn: '2027-01-10' }, inv({ status: 'Refunded', number: 'INV-0008', date: '2026-12-27', lines: [{ kind: 'plan', plan: 'authority', amount: 6000 }] }))
  assert.equal(r.title, 'Receipt')
  assert.equal(r.hero.label, 'Amount refunded')
  assert.equal(r.hero.sub, 'Refunded Jan 10, 2027 · Returned to Visa ending 4242')
  assert.deepEqual(r.totals.map((t) => t.key), ['subtotal', 'tax', 'total', 'paid', 'refunded', 'due'])
  assert.deepEqual([row(r, 'refunded').value, row(r, 'due').value], ['−$6,000', '$0'])
  assert.deepEqual(r.events.map((e) => e.type), ['created', 'attempted', 'paid', 'emailed', 'refunded'])
})
test('a bank payment still clearing: its own method and the day it is expected', () => {
  const bank = { kind: 'bank', brand: 'Bank debit', last4: '6789' }
  const r = of(b, inv({ status: 'Processing', method: bank, clears: '2026-12-02' }))
  assert.equal(r.hero.label, 'Payment processing')
  assert.equal(r.hero.sub, 'Bank debit ending 6789 · Expected to clear Dec 2, 2026')
  assert.deepEqual(r.payment.map((p) => p.label), ['Payment method', 'Started', 'Expected to clear'])
  assert.deepEqual(r.events.map((e) => e.type), ['created', 'processing'])
  assert.equal(row(r, 'due').value, '$2,333.33')
})
test('From and Billed to show only the lines there are, never a placeholder', () => {
  assert.deepEqual(partyLines({ name: 'A', address: '', taxId: null, email: 'a@b.c' }), [{ text: 'A', strong: true }, { text: 'a@b.c', email: true }])
  const r = of({ ...b, details: { email: 'billing@northfield.example' } }, inv())
  assert.deepEqual(r.to, [{ text: 'billing@northfield.example', email: true }])
  assert.equal(r.from.length, 4)
  const bare = receiptOf({ ...b, details: {} }, inv(), { workspace: { legalName: 'Auden Labs, Inc.' }, planName })
  assert.deepEqual(bare.from, [{ text: 'Auden Labs, Inc.', strong: true }])
  assert.deepEqual(bare.to, [])
  assert.ok(!bare.events.some((e) => e.type === 'emailed'))
  for (const l of [...r.from, ...r.to, ...bare.from]) assert.ok(!/undefined|null|—/.test(l.text))
})
test('the method is the invoice’s own payment, else the card on file', () => {
  const mc = { brand: 'Mastercard', last4: '8210' }
  assert.equal(methodOf({ card: VISA, activity: [{ number: 'INV-0007', card: mc }] }, inv()), mc)
  assert.equal(methodOf({ card: VISA, activity: [] }, inv()), VISA)
  assert.equal(of({ details }, inv()).payment[0].value, 'Card on file')
})
test('the sample time and receipt number are the same every time', () => {
  assert.equal(timeOf(inv()), timeOf(inv()))
  assert.match(timeOf(inv()), /^\d{1,2}:\d{2} (AM|PM)$/)
  assert.match(receiptNumber(inv()), /^\d{4}-\d{4}$/)
})

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ContractTable, { PaymentCell } from './ContractTable';

const money = (n) => `${n} ₽`;
const now = new Date(2026, 11, 1);
const row = (n, amountDue, dueDate, extra = {}) => ({ n, index: n - 1, amountDue, dueDate, remainingDue: amountDue, paidAmount: 0, paid: false, status: 'upcoming', ...extra });

describe('ежемесячный платёж в таблице договоров', () => {
  it('показывает сумму в месяц и дату ближайшего платежа', () => {
    const rows = [row(1, 6000, new Date(2026, 10, 5), { paid: true, status: 'paid', paidAmount: 6000, remainingDue: 0 }), row(2, 6000, new Date(2026, 11, 5))];
    const html = renderToStaticMarkup(<PaymentCell stats={{ rows, next: rows[1] }} money={money} now={now} />);
    expect(html).toContain('6000 ₽');
    expect(html).toContain('до 05.12.2026');
    expect(html).toContain('future');
    expect(html).not.toContain('к оплате');
  });

  it('просроченный платёж — красная дата, «сегодня» — для платежа в текущий день', () => {
    const late = [row(1, 12000, new Date(2026, 10, 20), { status: 'overdue' })];
    expect(renderToStaticMarkup(<PaymentCell stats={{ rows: late, next: late[0] }} money={money} now={now} />)).toMatch(/pay-date late">был 20\.11\.2026/);
    const today = [row(1, 12000, new Date(2026, 11, 1), { status: 'due' })];
    expect(renderToStaticMarkup(<PaymentCell stats={{ rows: today, next: today[0] }} money={money} now={now} />)).toMatch(/pay-date today">сегодня</);
  });

  it('частичная оплата показывает, сколько осталось к оплате', () => {
    const rows = [row(1, 6000, new Date(2026, 11, 5), { partial: true, paidAmount: 2000, remainingDue: 4000, status: 'partial' })];
    expect(renderToStaticMarkup(<PaymentCell stats={{ rows, next: rows[0] }} money={money} now={now} />)).toMatch(/к оплате <span class="num">4000 ₽/);
  });

  it('закрытый договор', () => {
    const rows = [row(1, 6000, new Date(2026, 10, 5), { paid: true, status: 'paid' })];
    expect(renderToStaticMarkup(<PaymentCell stats={{ rows, next: null, done: true }} money={money} now={now} />)).toContain('закрыт');
  });

  it('колонка есть в таблице', () => {
    const rows = [row(1, 6000, new Date(2026, 11, 5))];
    const html = renderToStaticMarkup(<ContractTable contracts={[{ id: 'a', clientName: 'Иван' }]} getStats={() => ({ rows, next: rows[0], overdueSum: 0, remaining: 6000, done: false })} selected={new Set()} onSelect={() => {}} onPay={() => {}} onOpen={() => {}} money={money} />);
    expect(html).toContain('Ежемес. платёж');
    expect(html).toContain('6000 ₽');
  });
});

describe('напоминание в WhatsApp из таблицы', () => {
  const rows = [row(1, 6000, new Date(2026, 11, 5))];
  const stats = () => ({ rows, next: rows[0], overdueSum: 0, remaining: 6000, done: false });
  const render = (props) => renderToStaticMarkup(<ContractTable contracts={[{ id: 'a', clientName: 'Иван', phone: '89991234567' }]} getStats={stats} selected={new Set()} onSelect={() => {}} onPay={() => {}} onOpen={() => {}} money={money} {...props} />);
  it('показывает кнопку WhatsApp рядом с «Принять платёж»', () => {
    const html = render({ getReminder: () => 'https://wa.me/79991234567', onRemind: () => {} });
    expect(html).toContain('Напомнить Иван в WhatsApp');
    expect(html).not.toMatch(/table-wa[^>]*disabled/);
  });
  it('без телефона кнопка неактивна', () => {
    expect(render({ getReminder: () => null, onRemind: () => {} })).toMatch(/table-wa[^"]*"[^>]*disabled/);
  });
});

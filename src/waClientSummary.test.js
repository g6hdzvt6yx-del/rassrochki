import { describe, expect, it } from 'vitest';
import { waClientSummaryLink } from './whatsapp';
import { summaryLines } from './ClientCard';

const text = (url) => new URL(url).searchParams.get('text');
const d = (m, day) => new Date(2026, m, day);

describe('сводка клиента в WhatsApp', () => {
  const items = [
    { item: 'Айфон 15 про 256', monthly: 12000, remaining: 72000, overdue: 12000, overdueSince: d(10, 20), nextDate: d(11, 20), nextAmount: 12000 },
    { item: 'Айфон 15 про макс 256', monthly: 9900, remaining: 49500, overdue: 0, nextDate: d(11, 5), nextAmount: 9900 },
    { item: 'Закрытый', monthly: 5000, remaining: 0, overdue: 0 },
  ];

  it('показывает каждый товар, ежемесячный платёж, общий остаток и просрочку', () => {
    const url = waClientSummaryLink('8-989-921-09-77', 'Расамбек Хамаев', items);
    expect(new URL(url).pathname).toBe('/79899210977');
    const t = text(url);
    expect(t).toContain('Уважаемый(ая) Расамбек Хамаев!');
    expect(t).toContain('Ваши договоры (2):');
    expect(t).toContain('1. Айфон 15 про 256');
    expect(t).toMatch(/Ежемесячный платёж: 12\s000 ₽/);
    expect(t).toMatch(/Просрочено: 12\s000 ₽ \(с 20\.11\.2026\)/);
    expect(t).toMatch(/2\. Айфон 15 про макс 256\nЕжемесячный платёж: 9\s900 ₽\nСледующий платёж: 05\.12\.2026 — 9\s900 ₽\n\nИтого/);
    expect(t).not.toMatch(/^Остаток:/m);
    expect(t).toMatch(/Итого ежемесячно: 21\s900 ₽/);
    expect(t).toMatch(/Общий остаток долга: 121\s500 ₽/);
    expect(t).toMatch(/Из него просрочено: 12\s000 ₽/);
    expect(t).toContain('просроченные платежи');
    expect(t).not.toContain('Закрытый');
  });

  it('без просрочки — напоминание о платежах', () => {
    const t = text(waClientSummaryLink('89899210977', 'Иван', [items[1]]));
    expect(t).toContain('Ваш договор:');
    expect(t).not.toContain('Итого ежемесячно');
    expect(t).not.toContain('просрочено');
    expect(t).toContain('Напоминаем о предстоящих платежах');
  });

  it('нет ссылки без телефона или без действующих договоров', () => {
    expect(waClientSummaryLink('123', 'Иван', items)).toBeNull();
    expect(waClientSummaryLink('89899210977', 'Иван', [items[2]])).toBeNull();
  });

  it('собирает строки из графика договора', () => {
    const rows = [
      { n: 1, amountDue: 6000, remainingDue: 0, paid: true, status: 'paid', dueDate: d(9, 5) },
      { n: 2, amountDue: 6000, remainingDue: 6000, paid: false, status: 'overdue', dueDate: d(10, 5) },
      { n: 3, amountDue: 6000, remainingDue: 6000, paid: false, status: 'upcoming', dueDate: d(11, 5) },
    ];
    const [line] = summaryLines([{ contract: { item: 'Часы' }, stats: { rows, remaining: 12000, overdueSum: 6000 } }]);
    expect(line).toMatchObject({ item: 'Часы', monthly: 6000, remaining: 12000, overdue: 6000, nextAmount: 6000 });
    expect(line.overdueSince).toEqual(d(10, 5));
    expect(line.nextDate).toEqual(d(11, 5));
  });
});

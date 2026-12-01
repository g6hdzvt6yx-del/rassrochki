const money = (n) => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n || 0)) + " ₽";
const fmtDate = (d) => new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d));

// ссылка wa.me с предзаполненным напоминанием; null, если номер не похож на российский
export const waReminderLink = (phone, name, item, amount, dueDate, status, overdueRows = []) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 11 && d[0] === "8") d = "7" + d.slice(1);
  else if (d.length === 10) d = "7" + d;
  if (d.length !== 11 || d[0] !== "7") return null;
  const overdue = status === "overdue";
  const debts = overdueRows.filter((row) => row.status === "overdue" && row.remainingDue > 0);
  const debtBreakdown = debts.length > 1
    ? [
      "Просроченные платежи:",
      ...debts.map((row, index) => `${index + 1}. ${fmtDate(row.dueDate)} — ${money(row.remainingDue)}`),
      `Общая сумма просрочки: ${money(debts.reduce((sum, row) => sum + row.remainingDue, 0))}`,
    ]
    : [`Дата платежа: ${fmtDate(dueDate)}`, `Сумма платежа: ${money(amount)}`];
  const text = [
    "Ассаламу 1алайкум! Компания «Apple Finans» Уведомляет вас",
    name ? `Уважаемый(ая) ${name}!` : "",
    "",
    item ? `Товар: ${item}` : "",
    ...debtBreakdown,
    "",
    overdue
      ? "По вашему договору образовалась просрочка платежа. Просим вас внести просроченный платёж в ближайшее время."
      : "Напоминаем о предстоящем платеже по вашему договору. Просим внести платёж до указанной даты.",
  ].filter((line, index, lines) => line !== "" || (index > 0 && lines[index - 1] !== "")).join("\n");
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
};

export function operatorReminderLink(client) {
  const pending = client.schedule.filter(p => p.remaining > 0).sort((a, b) => a.due - b.due);
  const next = pending.find(p => p.overdue) || pending[0];
  if (!next) return null;
  const debts = pending.filter(p => p.overdue).map(p => ({status: 'overdue', remainingDue: p.remaining, dueDate: p.due}));
  return waReminderLink(client.phone, client.clientName, client.item, next.remaining, next.due, next.overdue ? 'overdue' : 'upcoming', debts);
}

// Сводка по всем действующим договорам клиента для WhatsApp:
// общий остаток, просрочка и по каждому товару — ежемесячный платёж,
// ближайший платёж или просрочка и остаток.
// items: [{ item, monthly, remaining, overdue, overdueSince, nextDate, nextAmount }]
export const waClientSummaryLink = (phone, name, items = []) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 11 && d[0] === "8") d = "7" + d.slice(1);
  else if (d.length === 10) d = "7" + d;
  if (d.length !== 11 || d[0] !== "7") return null;
  const active = items.filter((i) => i.remaining > 0);
  if (!active.length) return null;
  const total = active.reduce((s, i) => s + i.remaining, 0);
  const overdue = active.reduce((s, i) => s + (i.overdue || 0), 0);
  const monthly = active.reduce((s, i) => s + (i.monthly || 0), 0);
  const lines = [
    "Ассаламу 1алайкум! Компания «Apple Finans» Уведомляет вас",
    name ? `Уважаемый(ая) ${name}!` : "",
    "",
    active.length > 1 ? `Ваши договоры (${active.length}):` : "Ваш договор:",
  ];
  active.forEach((i, index) => {
    lines.push("");
    lines.push(`${index + 1}. ${i.item || "Товар"}`);
    if (i.monthly > 0) lines.push(`Ежемесячный платёж: ${money(i.monthly)}`);
    if (i.overdue > 0) lines.push(`Просрочено: ${money(i.overdue)}${i.overdueSince ? ` (с ${fmtDate(i.overdueSince)})` : ""}`);
    if (i.nextDate) lines.push(`Следующий платёж: ${fmtDate(i.nextDate)} — ${money(i.nextAmount)}`);
    lines.push(`Остаток: ${money(i.remaining)}`);
  });
  lines.push("");
  if (active.length > 1 && monthly > 0) lines.push(`Итого ежемесячно: ${money(monthly)}`);
  lines.push(`Общий остаток долга: ${money(total)}`);
  if (overdue > 0) lines.push(`Из него просрочено: ${money(overdue)}`);
  lines.push("");
  lines.push(overdue > 0
    ? "Просим вас внести просроченные платежи в ближайшее время."
    : "Напоминаем о предстоящих платежах. Просим вносить платежи до указанных дат.");
  const text = lines.filter((line, index, all) => line !== "" || (index > 0 && all[index - 1] !== "")).join("\n");
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
};

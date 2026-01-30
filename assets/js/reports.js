const byMonth = (transactions, month = new Date().getMonth(), year = new Date().getFullYear()) =>
  transactions.filter((tx) => {
    const date = new Date(tx.date);
    return date.getMonth() === month && date.getFullYear() === year;
  });

const sumByType = (transactions, type) =>
  transactions.filter((tx) => tx.type === type).reduce((acc, tx) => acc + Number(tx.value), 0);

const groupBy = (items, key) =>
  items.reduce((acc, item) => {
    const group = item[key] || "Outros";
    acc[group] = acc[group] || [];
    acc[group].push(item);
    return acc;
  }, {});

const getInsights = (transactions, budgets, categories) => {
  const insights = [];
  const monthTx = byMonth(transactions);
  budgets.forEach((budget) => {
    const spent = monthTx
      .filter((tx) => tx.categoryId === budget.categoryId && tx.type === "expense")
      .reduce((acc, tx) => acc + Number(tx.value), 0);
    const ratio = budget.limit ? spent / budget.limit : 0;
    const category = categories.find((cat) => cat.id === budget.categoryId);
    if (ratio >= 1) {
      insights.push(`Você excedeu o orçamento de ${category?.name || "categoria"}.`);
    } else if (ratio >= 0.8) {
      insights.push(`Você atingiu 80% do orçamento em ${category?.name || "categoria"}.`);
    }
  });

  const pending = monthTx.filter((tx) => tx.status === "pending");
  if (pending.length) {
    insights.push(`Você possui ${pending.length} transações pendentes.`);
  }

  const biggest = monthTx
    .filter((tx) => tx.type === "expense")
    .sort((a, b) => b.value - a.value)[0];
  if (biggest) {
    insights.push(`Maior gasto do mês: ${biggest.description}.`);
  }

  return insights;
};

const getCashflow = (transactions) => {
  const map = groupBy(transactions, (tx) => new Date(tx.date).toISOString().split("T")[0]);
  return Object.entries(map).map(([date, items]) => ({
    date,
    income: sumByType(items, "income"),
    expense: sumByType(items, "expense"),
  }));
};

const getProjection = (transactions) => {
  const months = [...Array(3).keys()].map((i) => {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    return byMonth(transactions, date.getMonth(), date.getFullYear());
  });
  const avgIncome = months.reduce((acc, list) => acc + sumByType(list, "income"), 0) / months.length;
  const avgExpense = months.reduce((acc, list) => acc + sumByType(list, "expense"), 0) / months.length;
  return { avgIncome, avgExpense, balance: avgIncome - avgExpense };
};

export { byMonth, sumByType, groupBy, getInsights, getCashflow, getProjection };

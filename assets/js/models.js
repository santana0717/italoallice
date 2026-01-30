const defaultCategories = [
  { id: "cat-food", name: "Alimentação", type: "expense", color: "#f97316", subcategories: ["Mercado", "Restaurante"] },
  { id: "cat-home", name: "Moradia", type: "expense", color: "#0ea5e9", subcategories: ["Aluguel", "Contas"] },
  { id: "cat-salary", name: "Salário", type: "income", color: "#10b981", subcategories: ["Mensal", "Bônus"] },
  { id: "cat-invest", name: "Investimentos", type: "income", color: "#6366f1", subcategories: ["Rendimentos"] },
];

const defaultAccounts = [
  { id: "acc-main", name: "Banco Principal", type: "banco", balance: 12500, createdAt: new Date().toISOString() },
  { id: "acc-wallet", name: "Carteira", type: "carteira", balance: 380, createdAt: new Date().toISOString() },
  { id: "acc-invest", name: "Investimentos", type: "investimento", balance: 21000, createdAt: new Date().toISOString() },
];

const defaultBudgets = [
  { id: "bud-food", categoryId: "cat-food", limit: 1200 },
  { id: "bud-home", categoryId: "cat-home", limit: 2200 },
];

const defaultGoals = [
  {
    id: "goal-trip",
    title: "Viagem internacional",
    target: 15000,
    dueDate: new Date(new Date().getFullYear(), 11, 15).toISOString(),
    saved: 4800,
    accountId: "acc-invest",
  },
];

const defaultTransactions = [
  {
    id: "tx-1",
    type: "income",
    value: 8500,
    date: new Date().toISOString(),
    description: "Salário mensal",
    accountId: "acc-main",
    categoryId: "cat-salary",
    subcategory: "Mensal",
    tags: ["recorrente"],
    method: "transferência",
    status: "paid",
  },
  {
    id: "tx-2",
    type: "expense",
    value: 680,
    date: new Date().toISOString(),
    description: "Mercado da semana",
    accountId: "acc-wallet",
    categoryId: "cat-food",
    subcategory: "Mercado",
    tags: ["casa"],
    method: "cartão",
    status: "paid",
  },
  {
    id: "tx-3",
    type: "expense",
    value: 320,
    date: new Date().toISOString(),
    description: "Assinatura streaming",
    accountId: "acc-main",
    categoryId: "cat-home",
    subcategory: "Contas",
    tags: ["assinatura"],
    method: "débito",
    status: "pending",
  },
];

const defaultSettings = {
  id: "settings",
  appName: "FinanceFlow",
  theme: "light",
  privacyMode: false,
  currency: "BRL",
  lockEnabled: false,
  lockHash: "",
};

const validators = {
  account(account) {
    if (!account.name) return "Nome da conta é obrigatório.";
    if (!account.type) return "Tipo da conta é obrigatório.";
    if (Number.isNaN(Number(account.balance))) return "Saldo inicial inválido.";
    return null;
  },
  transaction(tx) {
    if (!tx.type) return "Tipo da transação é obrigatório.";
    if (!tx.value || Number(tx.value) <= 0) return "Valor deve ser maior que zero.";
    if (!tx.date) return "Data obrigatória.";
    if (!tx.accountId) return "Conta obrigatória.";
    if (!tx.categoryId && tx.type !== "transfer") return "Categoria obrigatória.";
    return null;
  },
  category(cat) {
    if (!cat.name) return "Nome da categoria obrigatório.";
    if (!cat.type) return "Tipo obrigatório.";
    return null;
  },
  goal(goal) {
    if (!goal.title) return "Título obrigatório.";
    if (!goal.target || Number(goal.target) <= 0) return "Meta deve ser maior que zero.";
    return null;
  },
};

export {
  defaultAccounts,
  defaultCategories,
  defaultTransactions,
  defaultBudgets,
  defaultGoals,
  defaultSettings,
  validators,
};

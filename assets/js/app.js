import { Router } from "./router.js";
import { Store } from "./store.js";
import {
  defaultAccounts,
  defaultBudgets,
  defaultCategories,
  defaultGoals,
  defaultSettings,
  defaultTransactions,
  validators,
} from "./models.js";
import { lineChart, barChart, donutChart } from "./charts.js";
import {
  formatCurrency,
  createModal,
  showToast,
  setupDropdowns,
  setupTooltip,
  setupDrawer,
  applyCurrencyMask,
  renderPagination,
} from "./ui.js";
import { exportJSON, exportCSV, parseCsv, openFile } from "./import_export.js";
import { byMonth, sumByType, getInsights, getCashflow, getProjection } from "./reports.js";

const store = new Store();
const state = {
  accounts: [],
  transactions: [],
  categories: [],
  budgets: [],
  goals: [],
  settings: { ...defaultSettings },
  currentPage: 1,
  pageSize: 6,
  filters: {
    min: 0,
    max: Infinity,
    status: "",
    tag: "",
  },
};

// Elementos globais.
const routeView = document.getElementById("routeView");
const appNameBtn = document.getElementById("appNameBtn");
const themeToggle = document.getElementById("themeToggle");
const privacyToggle = document.getElementById("privacyToggle");
const globalSearch = document.getElementById("globalSearch");
const quickAdd = document.getElementById("quickAdd");
const lockScreen = document.getElementById("lockScreen");
const unlockForm = document.getElementById("unlockForm");
const modalRoot = document.getElementById("modalRoot");

const hashValue = async (value) => {
  const encoded = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

const loadState = async () => {
  await store.init();
  state.accounts = await store.getAll("accounts");
  state.transactions = await store.getAll("transactions");
  state.categories = await store.getAll("categories");
  state.budgets = await store.getAll("budgets");
  state.goals = await store.getAll("goals");
  const settings = await store.getSettings();
  state.settings = settings || { ...defaultSettings };

  if (!state.accounts.length) {
    await seedData();
  }
};

const seedData = async () => {
  await Promise.all(defaultAccounts.map((acc) => store.put("accounts", acc)));
  await Promise.all(defaultCategories.map((cat) => store.put("categories", cat)));
  await Promise.all(defaultBudgets.map((bud) => store.put("budgets", bud)));
  await Promise.all(defaultGoals.map((goal) => store.put("goals", goal)));
  await Promise.all(defaultTransactions.map((tx) => store.put("transactions", tx)));
  await store.saveSettings(defaultSettings);
  state.accounts = [...defaultAccounts];
  state.categories = [...defaultCategories];
  state.budgets = [...defaultBudgets];
  state.goals = [...defaultGoals];
  state.transactions = [...defaultTransactions];
  state.settings = { ...defaultSettings };
};

const updateSettings = async (updates) => {
  state.settings = { ...state.settings, ...updates };
  await store.saveSettings(state.settings);
  applyTheme();
  updatePrivacyToggle();
  appNameBtn.textContent = state.settings.appName;
};

const applyTheme = () => {
  document.documentElement.dataset.theme = state.settings.theme;
  themeToggle.textContent = state.settings.theme === "dark" ? "☀️ Modo claro" : "🌙 Modo escuro";
};

const updatePrivacyToggle = () => {
  privacyToggle.textContent = state.settings.privacyMode ? "👁️ Mostrar valores" : "👁️ Ocultar valores";
};

const renderDashboard = (outlet) => {
  const monthTx = byMonth(state.transactions);
  const income = sumByType(monthTx, "income");
  const expense = sumByType(monthTx, "expense");
  const balance = income - expense;
  const prevMonth = new Date();
  prevMonth.setMonth(prevMonth.getMonth() - 1);
  const prevTx = byMonth(state.transactions, prevMonth.getMonth(), prevMonth.getFullYear());
  const prevBalance = sumByType(prevTx, "income") - sumByType(prevTx, "expense");
  const variance = prevBalance ? ((balance - prevBalance) / Math.abs(prevBalance)) * 100 : 0;

  const insights = getInsights(state.transactions, state.budgets, state.categories);
  const topCategories = state.categories.slice(0, 5);
  const expensesByCategory = topCategories.map((cat) =>
    monthTx.filter((tx) => tx.categoryId === cat.id && tx.type === "expense").reduce((acc, tx) => acc + Number(tx.value), 0)
  );

  outlet.innerHTML = `
    <div class="grid grid--cards">
      ${[
        { label: "Saldo total", value: balance },
        { label: "Receitas do mês", value: income },
        { label: "Despesas do mês", value: expense },
        { label: "Resultado do mês", value: balance },
        { label: "Economia", value: Math.max(balance * 0.2, 0) },
        { label: "Variação vs mês anterior", value: variance, isPercent: true },
      ]
        .map(
          (card) => `
        <div class="card">
          <h3>${card.label}</h3>
          <div class="value">
            ${card.isPercent ? `${variance.toFixed(1)}%` : formatCurrency(card.value, state.settings.currency, state.settings.privacyMode)}
          </div>
          <p class="trend">Atualizado hoje</p>
        </div>
      `
        )
        .join("")}
    </div>

    <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));">
      <div class="card">
        <h3>Saldo ao longo do tempo</h3>
        <canvas id="lineChart" width="300" height="160"></canvas>
      </div>
      <div class="card">
        <h3>Gastos por categoria</h3>
        <canvas id="barChart" width="300" height="160"></canvas>
      </div>
      <div class="card">
        <h3>Distribuição de despesas</h3>
        <canvas id="donutChart" width="300" height="160"></canvas>
      </div>
    </div>

    <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));">
      <div class="card">
        <h3>Últimas transações</h3>
        <table class="table">
          <thead>
            <tr>
              <th>Descrição</th>
              <th>Conta</th>
              <th>Valor</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${state.transactions
              .slice(0, 5)
              .map((tx) => {
                const account = state.accounts.find((acc) => acc.id === tx.accountId);
                return `
                <tr>
                  <td>${tx.description}</td>
                  <td>${account?.name || "-"}</td>
                  <td>${formatCurrency(tx.value, state.settings.currency, state.settings.privacyMode)}</td>
                  <td><span class="badge ${tx.status === "paid" ? "badge--success" : "badge--warning"}">${tx.status}</span></td>
                </tr>
              `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3>Alertas & insights</h3>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
          ${insights.map((text) => `<div class="insight">✨ ${text}</div>`).join("") || "Sem alertas no momento."}
        </div>
      </div>
    </div>
  `;

  const balances = state.transactions
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((tx, index, list) => {
      const prev = list.slice(0, index + 1);
      return prev.reduce((acc, item) => acc + (item.type === "expense" ? -item.value : item.value), 0);
    });

  lineChart(document.getElementById("lineChart"), balances);
  barChart(document.getElementById("barChart"), expensesByCategory, topCategories.map((cat) => cat.name), {
    colors: topCategories.map((cat) => cat.color),
  });
  donutChart(document.getElementById("donutChart"), expensesByCategory, topCategories.map((cat) => cat.color));
};

const renderAccounts = (outlet) => {
  outlet.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 class="section-title">Contas & carteiras</h2>
        <button id="addAccount" class="btn btn--primary">Nova conta</button>
      </div>
      <table class="table" style="margin-top:16px;">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Tipo</th>
            <th>Saldo</th>
          </tr>
        </thead>
        <tbody>
          ${state.accounts
            .map(
              (acc) => `
            <tr>
              <td>${acc.name}</td>
              <td>${acc.type}</td>
              <td>${formatCurrency(acc.balance, state.settings.currency, state.settings.privacyMode)}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById("addAccount").addEventListener("click", () => {
    createModal({
      title: "Nova conta",
      content: `
        <div class="form-grid">
          <input name="name" placeholder="Nome da conta" required />
          <select name="type">
            <option value="carteira">Carteira</option>
            <option value="banco">Banco</option>
            <option value="cartao">Cartão</option>
            <option value="poupanca">Poupança</option>
            <option value="investimento">Investimento</option>
          </select>
          <input name="balance" placeholder="Saldo inicial" data-currency />
        </div>
      `,
      onConfirm: async (close, modal) => {
        const name = modal.querySelector("[name=name]").value.trim();
        const type = modal.querySelector("[name=type]").value;
        const balance = Number(modal.querySelector("[name=balance]").dataset.value || 0);
        const error = validators.account({ name, type, balance });
        if (error) {
          showToast(error, "error");
          return;
        }
        const account = await store.put("accounts", {
          name,
          type,
          balance,
          createdAt: new Date().toISOString(),
        });
        state.accounts.push(account);
        showToast("Conta criada!", "success");
        close();
        renderAccounts(outlet);
      },
    });
    modalRoot.querySelectorAll("[data-currency]").forEach(applyCurrencyMask);
  });
};

const renderTransactions = (outlet) => {
  const search = globalSearch.value.toLowerCase();
  const filtered = state.transactions.filter((tx) => {
    const matchesSearch = [tx.description, tx.tags?.join(" ")].join(" ").toLowerCase().includes(search);
    const matchesValue = tx.value >= state.filters.min && tx.value <= state.filters.max;
    const matchesStatus = state.filters.status ? tx.status === state.filters.status : true;
    const matchesTag = state.filters.tag
      ? (tx.tags || []).join(" ").toLowerCase().includes(state.filters.tag)
      : true;
    return matchesSearch && matchesValue && matchesStatus && matchesTag;
  });
  const totalPages = Math.max(Math.ceil(filtered.length / state.pageSize), 1);
  state.currentPage = Math.min(state.currentPage, totalPages);
  const pageItems = filtered.slice((state.currentPage - 1) * state.pageSize, state.currentPage * state.pageSize);

  outlet.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <h2 class="section-title">Transações</h2>
        <div style="display:flex;gap:8px;">
          <button id="addTransaction" class="btn btn--primary">Nova transação</button>
          <button id="filterTransaction" class="btn btn--ghost">Filtros avançados</button>
        </div>
      </div>
      <table class="table" style="margin-top:16px;">
        <thead>
          <tr>
            <th>Data</th>
            <th>Descrição</th>
            <th>Conta</th>
            <th>Categoria</th>
            <th>Valor</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${pageItems
            .map((tx) => {
              const account = state.accounts.find((acc) => acc.id === tx.accountId);
              const category = state.categories.find((cat) => cat.id === tx.categoryId);
              return `
              <tr>
                <td>${new Date(tx.date).toLocaleDateString("pt-BR")}</td>
                <td>${tx.description}</td>
                <td>${account?.name || "-"}</td>
                <td>${category?.name || "-"}</td>
                <td>${formatCurrency(tx.value, state.settings.currency, state.settings.privacyMode)}</td>
                <td><span class="badge ${tx.status === "paid" ? "badge--success" : "badge--warning"}">${tx.status}</span></td>
              </tr>
            `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  const pagination = renderPagination(state.currentPage, totalPages);
  pagination.addEventListener("click", (event) => {
    const page = event.target.dataset.page;
    if (!page) return;
    state.currentPage = Number(page);
    renderTransactions(outlet);
  });
  outlet.appendChild(pagination);

  document.getElementById("addTransaction").addEventListener("click", () => openTransactionModal(outlet));
  document.getElementById("filterTransaction").addEventListener("click", () => openFilterModal(outlet));
};

const openFilterModal = (outlet) => {
  createModal({
    title: "Filtros avançados",
    content: `
      <div class="form-grid">
        <input name="min" placeholder="Valor mínimo" data-currency />
        <input name="max" placeholder="Valor máximo" data-currency />
        <select name="status">
          <option value="">Status</option>
          <option value="paid">Pago</option>
          <option value="pending">Pendente</option>
        </select>
        <input name="tag" placeholder="Tag" />
      </div>
    `,
    onConfirm: (close, modal) => {
      const min = Number(modal.querySelector("[name=min]").dataset.value || 0);
      const max = Number(modal.querySelector("[name=max]").dataset.value || Infinity);
      const status = modal.querySelector("[name=status]").value;
      const tag = modal.querySelector("[name=tag]").value.toLowerCase();
      state.filters = { min, max, status, tag };
      showToast("Filtro aplicado!", "success");
      close();
      renderTransactions(outlet);
    },
  });
  modalRoot.querySelectorAll("[data-currency]").forEach(applyCurrencyMask);
};

const openTransactionModal = (outlet) => {
  createModal({
    title: "Nova transação",
    content: `
      <div class="form-grid">
        <select name="type">
          <option value="income">Receita</option>
          <option value="expense">Despesa</option>
          <option value="transfer">Transferência</option>
        </select>
        <input name="value" placeholder="Valor" data-currency />
        <input type="date" name="date" />
        <input name="description" placeholder="Descrição" />
        <select name="account">
          ${state.accounts.map((acc) => `<option value="${acc.id}">${acc.name}</option>`).join("")}
        </select>
        <select name="toAccount">
          <option value="">Conta destino (transferência)</option>
          ${state.accounts.map((acc) => `<option value="${acc.id}">${acc.name}</option>`).join("")}
        </select>
        <select name="category">
          <option value="">Categoria</option>
          ${state.categories.map((cat) => `<option value="${cat.id}">${cat.name}</option>`).join("")}
        </select>
        <input name="subcategory" placeholder="Subcategoria" />
        <input name="tags" placeholder="Tags (separadas por vírgula)" />
        <select name="method">
          <option value="cartão">Cartão</option>
          <option value="dinheiro">Dinheiro</option>
          <option value="transferência">Transferência</option>
        </select>
        <select name="status">
          <option value="paid">Pago</option>
          <option value="pending">Pendente</option>
        </select>
        <input name="recurrence" placeholder="Recorrência (mensal/semanal/anual)" />
        <input name="installments" placeholder="Parcelas (número)" />
        <input type="file" name="attachment" />
      </div>
    `,
    onConfirm: async (close, modal) => {
      const type = modal.querySelector("[name=type]").value;
      const value = Number(modal.querySelector("[name=value]").dataset.value || 0);
      const date = modal.querySelector("[name=date]").value || new Date().toISOString();
      const description = modal.querySelector("[name=description]").value;
      const accountId = modal.querySelector("[name=account]").value;
      const toAccountId = modal.querySelector("[name=toAccount]").value;
      const categoryId = modal.querySelector("[name=category]").value;
      const subcategory = modal.querySelector("[name=subcategory]").value;
      const tags = modal
        .querySelector("[name=tags]")
        .value.split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
      const method = modal.querySelector("[name=method]").value;
      const status = modal.querySelector("[name=status]").value;
      const recurrence = modal.querySelector("[name=recurrence]").value;
      const installments = Number(modal.querySelector("[name=installments]").value || 0);
      const attachmentFile = modal.querySelector("[name=attachment]").files[0];
      const attachment = attachmentFile ? await store.saveAttachment(attachmentFile) : null;

      const error = validators.transaction({ type, value, date, accountId, categoryId });
      if (error) {
        showToast(error, "error");
        return;
      }

      const baseTransaction = {
        type,
        value,
        date,
        description,
        accountId,
        categoryId,
        subcategory,
        tags,
        method,
        status,
        recurrence,
        installments,
        attachments: attachment ? [attachment] : [],
      };

      if (type === "transfer") {
        const targetId = toAccountId || state.accounts.find((acc) => acc.id !== accountId)?.id;
        const linkId = `transfer-${Date.now()}`;
        const fromTx = {
          ...baseTransaction,
          type: "expense",
          value,
          description: `Transferência para ${state.accounts.find((acc) => acc.id === targetId)?.name || "destino"}`,
          linkId,
        };
        const toTx = {
          ...baseTransaction,
          type: "income",
          accountId: targetId,
          value,
          description: `Transferência de ${state.accounts.find((acc) => acc.id === accountId)?.name || "origem"}`,
          linkId,
        };
        await Promise.all([store.put("transactions", fromTx), store.put("transactions", toTx)]);
      } else if (installments > 1) {
        const promises = Array.from({ length: installments }).map((_, index) => {
          const installmentDate = new Date(date);
          installmentDate.setMonth(installmentDate.getMonth() + index);
          return store.put("transactions", {
            ...baseTransaction,
            description: `${description} (Parcela ${index + 1}/${installments})`,
            date: installmentDate.toISOString(),
          });
        });
        await Promise.all(promises);
      } else if (recurrence) {
        const count = recurrence === "semanal" ? 4 : recurrence === "anual" ? 1 : 3;
        const promises = Array.from({ length: count }).map((_, index) => {
          const nextDate = new Date(date);
          if (recurrence === "semanal") nextDate.setDate(nextDate.getDate() + index * 7);
          if (recurrence === "mensal") nextDate.setMonth(nextDate.getMonth() + index);
          if (recurrence === "anual") nextDate.setFullYear(nextDate.getFullYear() + index);
          return store.put("transactions", { ...baseTransaction, date: nextDate.toISOString() });
        });
        await Promise.all(promises);
      } else {
        await store.put("transactions", baseTransaction);
      }

      state.transactions = await store.getAll("transactions");
      showToast("Transação salva!", "success");
      close();
      renderTransactions(outlet);
    },
  });

  modalRoot.querySelectorAll("[data-currency]").forEach(applyCurrencyMask);
};

const renderBudgets = (outlet) => {
  outlet.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 class="section-title">Categorias & Orçamento</h2>
        <button id="addCategory" class="btn btn--primary">Nova categoria</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px;margin-top:20px;">
        ${state.categories
          .map((cat) => {
            const budget = state.budgets.find((bud) => bud.categoryId === cat.id);
            const spent = byMonth(state.transactions)
              .filter((tx) => tx.categoryId === cat.id && tx.type === "expense")
              .reduce((acc, tx) => acc + Number(tx.value), 0);
            const limit = budget?.limit || 0;
            const ratio = limit ? Math.min(spent / limit, 1) : 0;
            return `
            <div class="card" style="margin:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                  <strong>${cat.name}</strong>
                  <p class="trend">${cat.type === "income" ? "Receita" : "Despesa"}</p>
                </div>
                <div>${formatCurrency(spent, state.settings.currency, state.settings.privacyMode)} / ${formatCurrency(limit, state.settings.currency, state.settings.privacyMode)}</div>
              </div>
              <div class="progress" style="margin-top:10px;"><span style="width:${ratio * 100}%"></span></div>
            </div>
          `;
          })
          .join("")}
      </div>
    </div>
  `;

  document.getElementById("addCategory").addEventListener("click", () => {
    createModal({
      title: "Nova categoria",
      content: `
        <div class="form-grid">
          <input name="name" placeholder="Nome" />
          <select name="type">
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </select>
          <input name="budget" placeholder="Orçamento mensal" data-currency />
          <input name="subcategories" placeholder="Subcategorias (separadas por vírgula)" />
        </div>
      `,
      onConfirm: async (close, modal) => {
        const name = modal.querySelector("[name=name]").value;
        const type = modal.querySelector("[name=type]").value;
        const budget = Number(modal.querySelector("[name=budget]").dataset.value || 0);
        const subcategories = modal
          .querySelector("[name=subcategories]")
          .value.split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        const error = validators.category({ name, type });
        if (error) {
          showToast(error, "error");
          return;
        }
        const category = await store.put("categories", { name, type, subcategories, color: "#5b6bff" });
        if (budget) {
          await store.put("budgets", { categoryId: category.id, limit: budget });
        }
        state.categories = await store.getAll("categories");
        state.budgets = await store.getAll("budgets");
        showToast("Categoria criada!", "success");
        close();
        renderBudgets(outlet);
      },
    });
    modalRoot.querySelectorAll("[data-currency]").forEach(applyCurrencyMask);
  });
};

const renderGoals = (outlet) => {
  outlet.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 class="section-title">Metas & Planejamento</h2>
        <button id="addGoal" class="btn btn--primary">Nova meta</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px;margin-top:20px;">
        ${state.goals
          .map((goal) => {
            const ratio = Math.min(goal.saved / goal.target, 1);
            return `
            <div class="card" style="margin:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                  <strong>${goal.title}</strong>
                  <p class="trend">Meta até ${new Date(goal.dueDate).toLocaleDateString("pt-BR")}</p>
                </div>
                <div>${formatCurrency(goal.saved, state.settings.currency, state.settings.privacyMode)} / ${formatCurrency(goal.target, state.settings.currency, state.settings.privacyMode)}</div>
              </div>
              <div class="progress" style="margin-top:10px;"><span style="width:${ratio * 100}%"></span></div>
            </div>
          `;
          })
          .join("")}
      </div>
    </div>
  `;

  document.getElementById("addGoal").addEventListener("click", () => {
    createModal({
      title: "Nova meta",
      content: `
        <div class="form-grid">
          <input name="title" placeholder="Título" />
          <input name="target" placeholder="Valor alvo" data-currency />
          <input type="date" name="dueDate" />
          <select name="account">
            ${state.accounts.map((acc) => `<option value="${acc.id}">${acc.name}</option>`).join("")}
          </select>
        </div>
      `,
      onConfirm: async (close, modal) => {
        const title = modal.querySelector("[name=title]").value;
        const target = Number(modal.querySelector("[name=target]").dataset.value || 0);
        const dueDate = modal.querySelector("[name=dueDate]").value || new Date().toISOString();
        const accountId = modal.querySelector("[name=account]").value;
        const error = validators.goal({ title, target });
        if (error) {
          showToast(error, "error");
          return;
        }
        const goal = await store.put("goals", { title, target, dueDate, saved: 0, accountId });
        state.goals.push(goal);
        showToast("Meta criada!", "success");
        close();
        renderGoals(outlet);
      },
    });
    modalRoot.querySelectorAll("[data-currency]").forEach(applyCurrencyMask);
  });
};

const renderReports = (outlet) => {
  const cashflow = getCashflow(state.transactions);
  const projection = getProjection(state.transactions);

  outlet.innerHTML = `
    <div class="card">
      <h2 class="section-title">Relatórios avançados</h2>
      <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));margin-top:16px;">
        <div class="card">
          <h3>Fluxo de caixa diário</h3>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
            ${cashflow
              .slice(0, 5)
              .map(
                (entry) => `
              <div style="display:flex;justify-content:space-between;">
                <span>${new Date(entry.date).toLocaleDateString("pt-BR")}</span>
                <strong>${formatCurrency(entry.income - entry.expense, state.settings.currency, state.settings.privacyMode)}</strong>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
        <div class="card">
          <h3>Projeção (média 3 meses)</h3>
          <p class="value">${formatCurrency(projection.balance, state.settings.currency, state.settings.privacyMode)}</p>
          <p class="trend">Receitas médias: ${formatCurrency(projection.avgIncome, state.settings.currency, state.settings.privacyMode)}</p>
          <p class="trend">Despesas médias: ${formatCurrency(projection.avgExpense, state.settings.currency, state.settings.privacyMode)}</p>
        </div>
      </div>
      <div style="display:flex;gap:12px;margin-top:20px;">
        <button id="exportTransactions" class="btn btn--ghost">Exportar CSV Transações</button>
        <button id="exportCategories" class="btn btn--ghost">Exportar CSV Categorias</button>
        <button id="exportMonthly" class="btn btn--ghost">Exportar CSV Relatório mensal</button>
      </div>
    </div>
  `;

  document.getElementById("exportTransactions").addEventListener("click", () => exportCSV("transactions", state.transactions));
  document.getElementById("exportCategories").addEventListener("click", () => exportCSV("categories", state.categories));
  document.getElementById("exportMonthly").addEventListener("click", () => {
    const monthTx = byMonth(state.transactions);
    const summary = [
      {
        mes: new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" }),
        receitas: sumByType(monthTx, "income"),
        despesas: sumByType(monthTx, "expense"),
        saldo: sumByType(monthTx, "income") - sumByType(monthTx, "expense"),
      },
    ];
    exportCSV("relatorio-mensal", summary);
  });
};

const renderSettings = (outlet) => {
  outlet.innerHTML = `
    <div class="card">
      <h2 class="section-title">Configurações</h2>
      <div class="form-grid" style="margin-top:16px;">
        <input id="appNameInput" value="${state.settings.appName}" placeholder="Nome do app" />
        <select id="currencySelect">
          <option value="BRL" ${state.settings.currency === "BRL" ? "selected" : ""}>Real (BRL)</option>
          <option value="USD" ${state.settings.currency === "USD" ? "selected" : ""}>Dólar (USD)</option>
          <option value="EUR" ${state.settings.currency === "EUR" ? "selected" : ""}>Euro (EUR)</option>
        </select>
      </div>
      <div style="margin-top:20px;display:flex;flex-direction:column;gap:12px;">
        <button id="toggleLock" class="btn btn--ghost">${state.settings.lockEnabled ? "Desativar senha" : "Ativar senha"}</button>
        <button id="backupBtn" class="btn btn--ghost">Exportar backup JSON</button>
        <button id="restoreBtn" class="btn btn--ghost">Importar backup JSON</button>
        <button id="importCsvBtn" class="btn btn--ghost">Importar CSV (mapeamento)</button>
      </div>
    </div>
  `;

  document.getElementById("appNameInput").addEventListener("change", (event) => {
    updateSettings({ appName: event.target.value || "FinanceFlow" });
  });

  document.getElementById("currencySelect").addEventListener("change", (event) => {
    updateSettings({ currency: event.target.value });
  });

  document.getElementById("toggleLock").addEventListener("click", async () => {
    if (state.settings.lockEnabled) {
      updateSettings({ lockEnabled: false, lockHash: "" });
      showToast("Senha desativada.", "success");
      renderSettings(outlet);
      return;
    }
    createModal({
      title: "Definir senha",
      content: `<input type="password" name="password" placeholder="Nova senha" />`,
      onConfirm: async (close, modal) => {
        const password = modal.querySelector("[name=password]").value;
        if (!password) {
          showToast("Senha obrigatória", "error");
          return;
        }
        const hash = await hashValue(password);
        updateSettings({ lockEnabled: true, lockHash: hash });
        showToast("Senha ativada", "success");
        close();
        renderSettings(outlet);
      },
    });
  });

  document.getElementById("backupBtn").addEventListener("click", async () => {
    const data = await store.exportAll();
    exportJSON(data);
  });

  document.getElementById("restoreBtn").addEventListener("click", async () => {
    const file = await openFile(".json");
    if (!file) return;
    const content = await file.text();
    const data = JSON.parse(content);
    await store.importAll(data);
    await loadState();
    showToast("Backup importado!", "success");
    router.handle();
  });

  document.getElementById("importCsvBtn").addEventListener("click", async () => {
    const file = await openFile(".csv");
    if (!file) return;
    const content = await file.text();
    const rows = parseCsv(content);
    createModal({
      title: "Mapeamento CSV",
      content: `
        <p class="trend">Mapeie as colunas principais para importar transações.</p>
        <div class="form-grid">
          <input name="value" placeholder="Coluna valor" />
          <input name="date" placeholder="Coluna data" />
          <input name="description" placeholder="Coluna descrição" />
        </div>
      `,
      onConfirm: async (close, modal) => {
        const valueKey = modal.querySelector("[name=value]").value;
        const dateKey = modal.querySelector("[name=date]").value;
        const descKey = modal.querySelector("[name=description]").value;
        const imported = rows.map((row) => ({
          type: "expense",
          value: Number(row[valueKey] || 0),
          date: row[dateKey] || new Date().toISOString(),
          description: row[descKey] || "Importado",
          accountId: state.accounts[0]?.id,
          categoryId: state.categories[0]?.id,
          status: "paid",
        }));
        await Promise.all(imported.map((tx) => store.put("transactions", tx)));
        state.transactions = await store.getAll("transactions");
        showToast("CSV importado!", "success");
        close();
        renderTransactions(routeView);
      },
    });
  });
};

const router = new Router(
  {
    dashboard: renderDashboard,
    accounts: renderAccounts,
    transactions: renderTransactions,
    budgets: renderBudgets,
    goals: renderGoals,
    reports: renderReports,
    settings: renderSettings,
  },
  routeView
);

const initApp = async () => {
  await loadState();
  applyTheme();
  updatePrivacyToggle();
  appNameBtn.textContent = state.settings.appName;
  router.init();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js");
  }
};

appNameBtn.addEventListener("click", () => {
  createModal({
    title: "Editar nome do app",
    content: `<input name="appName" value="${state.settings.appName}" />`,
    onConfirm: async (close, modal) => {
      const name = modal.querySelector("[name=appName]").value;
      await updateSettings({ appName: name || "FinanceFlow" });
      showToast("Nome atualizado!", "success");
      close();
    },
  });
});

themeToggle.addEventListener("click", () => {
  updateSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" });
});

privacyToggle.addEventListener("click", () => {
  updateSettings({ privacyMode: !state.settings.privacyMode });
  router.handle();
});

quickAdd.addEventListener("click", () => openTransactionModal(routeView));

globalSearch.addEventListener("input", () => {
  if (location.hash.includes("transactions")) {
    renderTransactions(routeView);
  }
});

setupDropdowns();
setupTooltip();
setupDrawer();

document.querySelectorAll("[data-action]").forEach((item) => {
  item.addEventListener("click", async () => {
    const action = item.dataset.action;
    if (action === "export") {
      const data = await store.exportAll();
      exportJSON(data);
    }
    if (action === "import") {
      const file = await openFile(".json");
      if (!file) return;
      const content = await file.text();
      await store.importAll(JSON.parse(content));
      await loadState();
      router.handle();
      showToast("Backup importado!", "success");
    }
    if (action === "lock") {
      if (!state.settings.lockEnabled) {
        showToast("Ative a senha em Configurações.", "error");
        return;
      }
      lockScreen.classList.remove("hidden");
      lockScreen.setAttribute("aria-hidden", "false");
    }
  });
});

unlockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = document.getElementById("unlockPassword").value;
  const hash = await hashValue(password);
  if (hash === state.settings.lockHash) {
    lockScreen.classList.add("hidden");
    lockScreen.setAttribute("aria-hidden", "true");
  } else {
    showToast("Senha inválida", "error");
  }
});

const checkLock = () => {
  if (state.settings.lockEnabled) {
    lockScreen.classList.remove("hidden");
    lockScreen.setAttribute("aria-hidden", "false");
  }
};

window.addEventListener("load", () => {
  initApp().then(checkLock);
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    document.querySelectorAll(".modal").forEach((modal) => modal.remove());
  }
});

window.addEventListener("focus", checkLock);

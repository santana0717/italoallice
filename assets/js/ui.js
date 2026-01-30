const modalRoot = document.getElementById("modalRoot");
const toastRoot = document.getElementById("toastRoot");
const tooltip = document.getElementById("tooltip");

const formatCurrency = (value, currency = "BRL", privacy = false) => {
  if (privacy) return "••••";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
  }).format(value || 0);
};

const createModal = ({ title, content, onConfirm, confirmText = "Salvar" }) => {
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.innerHTML = `
    <div class="modal__content" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="modal__header">
        <h3>${title}</h3>
        <button class="icon-btn" data-close>✕</button>
      </div>
      <div class="modal__body">${content}</div>
      <div class="modal__footer">
        <button class="btn btn--ghost" data-close>Cancelar</button>
        <button class="btn btn--primary" data-confirm>${confirmText}</button>
      </div>
    </div>
  `;
  const close = () => modal.remove();
  modal.addEventListener("click", (event) => {
    if (event.target === modal || event.target.dataset.close !== undefined) {
      close();
    }
  });
  modal.querySelector("[data-confirm]").addEventListener("click", () => {
    if (onConfirm) onConfirm(close, modal);
  });
  modalRoot.appendChild(modal);
  return modal;
};

const showToast = (message, type = "info") => {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.style.borderLeftColor =
    type === "success" ? "var(--success)" : type === "error" ? "var(--danger)" : "var(--primary)";
  toast.textContent = message;
  toastRoot.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
};

const setupDropdowns = () => {
  document.querySelectorAll("[data-dropdown]").forEach((button) => {
    const menuId = button.dataset.dropdown;
    const menu = document.getElementById(menuId);
    button.addEventListener("click", () => {
      const isOpen = menu.classList.toggle("open");
      button.setAttribute("aria-expanded", String(isOpen));
    });
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".dropdown")) {
      document.querySelectorAll(".dropdown__menu").forEach((menu) => menu.classList.remove("open"));
    }
  });
};

const setupTooltip = () => {
  document.addEventListener("mouseover", (event) => {
    const target = event.target.closest("[data-tooltip]");
    if (!target) return;
    tooltip.textContent = target.dataset.tooltip;
    const rect = target.getBoundingClientRect();
    tooltip.style.left = `${rect.left}px`;
    tooltip.style.top = `${rect.top - 32}px`;
    tooltip.classList.add("show");
  });
  document.addEventListener("mouseout", (event) => {
    if (event.target.closest("[data-tooltip]")) {
      tooltip.classList.remove("show");
    }
  });
};

const setupDrawer = () => {
  const drawer = document.createElement("div");
  drawer.className = "drawer";
  drawer.innerHTML = document.querySelector(".sidebar").innerHTML;
  document.body.appendChild(drawer);

  const toggle = document.getElementById("drawerToggle");
  toggle.addEventListener("click", () => {
    drawer.classList.toggle("open");
  });

  drawer.addEventListener("click", (event) => {
    if (event.target.classList.contains("nav-link")) {
      drawer.classList.remove("open");
    }
  });

  return drawer;
};

const applyCurrencyMask = (input) => {
  input.addEventListener("input", () => {
    const raw = input.value.replace(/\D/g, "");
    const value = Number(raw) / 100;
    input.value = value.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    input.dataset.value = value;
  });
};

const renderPagination = (currentPage, totalPages) => {
  const wrapper = document.createElement("div");
  wrapper.style.display = "flex";
  wrapper.style.gap = "8px";
  wrapper.style.justifyContent = "flex-end";
  wrapper.innerHTML = `
    <button class="btn btn--ghost" data-page="${Math.max(currentPage - 1, 1)}">Anterior</button>
    <span>Página ${currentPage} de ${totalPages}</span>
    <button class="btn btn--ghost" data-page="${Math.min(currentPage + 1, totalPages)}">Próxima</button>
  `;
  return wrapper;
};

export {
  formatCurrency,
  createModal,
  showToast,
  setupDropdowns,
  setupTooltip,
  setupDrawer,
  applyCurrencyMask,
  renderPagination,
};

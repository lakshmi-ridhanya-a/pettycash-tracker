// ==========================================================================
// STATE VARIABLES & INITIAL CONFIGURATIONS
// ==========================================================================
let transactions = [];
let budgets = {};
let customCategories = [];
let openingBalances = {};
let currency = "₹";
let activeTheme = "light-theme";

// Run-time connection state
let API_URL = localStorage.getItem("pc_api_url") || "/api";
let isOffline = false;

// Time Filter States
let selectedView = "monthly"; // "monthly" or "overall"
let selectedMonth = "";      // Format: "YYYY-MM"

// Default categories
const categoriesConfig = {
  income: ["Salary", "Freelance", "Investments", "Gifts", "Others"],
  expense: ["Food", "Rent", "Utilities", "Transport", "Shopping", "Entertainment", "Others"]
};

// Color coding for dynamic Chart representations
const categoryColors = {
  "Food": "#f87171",          // Rose/Red
  "Rent": "#60a5fa",          // Blue
  "Utilities": "#fbbf24",     // Amber
  "Transport": "#34d399",     // Emerald
  "Shopping": "#c084fc",      // Purple
  "Entertainment": "#f472b6", // Pink
  "Others": "#94a3b8"         // Slate Gray
};

// DOM References
const appBody = document.body;
const sidebarLinks = document.querySelectorAll(".menu-item");
const tabPanels = document.querySelectorAll(".tab-panel");
const pageTitle = document.getElementById("pageTitle");
const currentDateDisplay = document.getElementById("currentDateDisplay");
const quickAddBtn = document.getElementById("quickAddBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");

// Stats Elements
const totalBalanceEl = document.getElementById("totalBalance");
const totalIncomeEl = document.getElementById("totalIncome");
const totalExpensesEl = document.getElementById("totalExpenses");
const savingsRateEl = document.getElementById("savingsRate");

// Dashboard controls (monthly/overall view toggles)
const toggleMonthlyViewBtn = document.getElementById("toggleMonthlyView");
const toggleOverallViewBtn = document.getElementById("toggleOverallView");
const monthSelectorWrapper = document.getElementById("monthSelectorWrapper");
const dashboardMonthInput = document.getElementById("dashboardMonth");
const startingCashWrapper = document.getElementById("startingCashWrapper");
const startingCashValue = document.getElementById("startingCashValue");
const editStartingCashBtn = document.getElementById("editStartingCashBtn");

// Welcome Banner Savings
const savingsBannerText = document.getElementById("savingsBannerText");

// Dashboard Lists
const recentListEl = document.getElementById("recentList");
const recentEmptyState = document.getElementById("recentEmptyState");
const budgetQuickListEl = document.getElementById("budgetQuickList");
const budgetEmptyState = document.getElementById("budgetEmptyState");
const viewAllRecentLink = document.getElementById("viewAllRecentLink");
const viewAllBudgetsLink = document.getElementById("viewAllBudgetsLink");

// Transactions Tab Elements
const searchTxInput = document.getElementById("searchTx");
const filterTypeSelect = document.getElementById("filterType");
const filterCategorySelect = document.getElementById("filterCategory");
const filterStartDateInput = document.getElementById("filterStartDate");
const filterEndDateInput = document.getElementById("filterEndDate");
const clearFiltersBtn = document.getElementById("clearFiltersBtn");
const ledgerBodyEl = document.getElementById("ledgerBody");
const ledgerEmptyState = document.getElementById("ledgerEmptyState");
const showingResultsText = document.getElementById("showingResultsText");

// Budgets Tab Elements
const addBudgetBtn = document.getElementById("addBudgetBtn");
const budgetsGridEl = document.getElementById("budgetsGrid");
const budgetsEmptyState = document.getElementById("budgetsEmptyState");

// Settings Tab Elements
const currencySelect = document.getElementById("currencySelect");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const importBtn = document.getElementById("importBtn");
const importFileInput = document.getElementById("importFile");
const resetAppBtn = document.getElementById("resetAppBtn");

// Server API Configuration Elements
const apiSettingsForm = document.getElementById("apiSettingsForm");
const apiUrlInput = document.getElementById("apiUrlInput");

// Categories Manager Elements
const addCategoryForm = document.getElementById("addCategoryForm");
const newCatNameInput = document.getElementById("newCatName");
const newCatTypeSelect = document.getElementById("newCatType");
const customCategoriesListEl = document.getElementById("customCategoriesList");
const customCategoriesEmptyEl = document.getElementById("customCategoriesEmpty");

// Transaction Modal DOM
const txModal = document.getElementById("txModal");
const txForm = document.getElementById("txForm");
const modalTitle = document.getElementById("modalTitle");
const txIdInput = document.getElementById("txId");
const toggleIncomeBtn = document.getElementById("toggleIncome");
const toggleExpenseBtn = document.getElementById("toggleExpense");
const txAmountInput = document.getElementById("txAmount");
const txCategoryInput = document.getElementById("txCategory");
const txCategoriesDatalist = document.getElementById("txCategoriesDatalist");
const txDateInput = document.getElementById("txDate");
const txDescInput = document.getElementById("txDesc");
const closeTxModalBtn = document.getElementById("closeTxModalBtn");
const cancelTxBtn = document.getElementById("cancelTxBtn");
const modalCurrencyPrefix = document.getElementById("modalCurrencyPrefix");

// Budget Modal DOM
const budgetModal = document.getElementById("budgetModal");
const budgetForm = document.getElementById("budgetForm");
const budgetCategorySelect = document.getElementById("budgetCategory");
const budgetLimitInput = document.getElementById("budgetLimit");
const closeBudgetModalBtn = document.getElementById("closeBudgetModalBtn");
const cancelBudgetBtn = document.getElementById("cancelBudgetBtn");
const budgetModalCurrencyPrefix = document.getElementById("budgetModalCurrencyPrefix");

// Cash Modal DOM
const cashModal = document.getElementById("cashModal");
const cashForm = document.getElementById("cashForm");
const cashAmountInput = document.getElementById("cashAmount");
const closeCashModalBtn = document.getElementById("closeCashModalBtn");
const cancelCashBtn = document.getElementById("cancelCashBtn");
const cashModalCurrencyPrefix = document.getElementById("cashModalCurrencyPrefix");
const cashModalMonthText = document.getElementById("cashModalMonthText");

// Confirmation Dialogs
const confirmModal = document.getElementById("confirmModal");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const resetModal = document.getElementById("resetModal");
const confirmResetBtn = document.getElementById("confirmResetBtn");
const cancelResetBtn = document.getElementById("cancelResetBtn");

// Chart.js Instances
let trendChartInstance = null;
let categoryChartInstance = null;
let activeModalType = "income"; 
let targetDeleteId = null;

// ==========================================================================
// BACKEND API CLIENT WRAPPERS WITH LOCAL FALLBACKS
// ==========================================================================
async function apiFetch(endpoint, options = {}) {
  if (isOffline) {
    throw new Error("Offline Mode Active");
  }
  
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 3000); // 3-second timeout

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...options
    });
    clearTimeout(id);
    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`);
    }
    return await response.json();
  } catch (err) {
    clearTimeout(id);
    isOffline = true;
    console.warn("Connection to database server failed. Running in Local Storage Offline Mode.");
    throw err;
  }
}

function updateDatabaseStatus(status) {
  const badge = document.getElementById("dbStatusBadge");
  const text = document.getElementById("dbStatusText");
  if (!badge || !text) return;

  badge.className = "status-badge"; // reset classes
  if (status === "connecting") {
    badge.classList.add("status-connecting");
    text.innerText = "Connecting...";
  } else if (status === "online") {
    badge.classList.add("status-online");
    text.innerText = "Cloud Sync Active";
  } else {
    badge.classList.add("status-offline");
    text.innerText = "Local/Offline Mode";
  }
}

async function loadState() {
  updateDatabaseStatus("connecting");
  try {
    // Attempt loading from database server
    transactions = await apiFetch("/transactions");
    budgets = await apiFetch("/budgets");
    openingBalances = await apiFetch("/balances") || {};
    
    const dbCats = await apiFetch("/categories");
    customCategories = dbCats || [];
    
    isOffline = false;
    updateDatabaseStatus("online");
    console.log("State synchronized successfully from database server.");
  } catch (err) {
    // Database Server Offline -> Fallback to localStorage
    isOffline = true;
    updateDatabaseStatus("offline");
    
    // Load Transactions
    transactions = JSON.parse(localStorage.getItem("pc_transactions"));
    if (!transactions) {
      // Migrate legacy formats
      const wfTx = JSON.parse(localStorage.getItem("wf_transactions"));
      const legacyTx = JSON.parse(localStorage.getItem("transactions"));
      transactions = wfTx || legacyTx || [];
      localStorage.setItem("pc_transactions", JSON.stringify(transactions));
    }

    // Load Budgets
    budgets = JSON.parse(localStorage.getItem("pc_budgets"));
    if (!budgets) {
      const wfBudgets = JSON.parse(localStorage.getItem("wf_budgets"));
      budgets = wfBudgets || {};
      localStorage.setItem("pc_budgets", JSON.stringify(budgets));
    }

    // Load Categories
    customCategories = JSON.parse(localStorage.getItem("pc_custom_categories")) || [];

    // Load Opening Balances
    openingBalances = JSON.parse(localStorage.getItem("pc_opening_balances")) || {};
  }

  // Load preferences
  currency = localStorage.getItem("pc_currency") || "₹";
  activeTheme = localStorage.getItem("pc_theme") || "light-theme";
}

async function saveTransactionState(tx) {
  if (!isOffline) {
    try {
      await apiFetch("/transactions", {
        method: "POST",
        body: JSON.stringify(tx)
      });
      // Synchronize in local array
      const idx = transactions.findIndex(t => t.id === tx.id);
      if (idx !== -1) transactions[idx] = tx;
      else transactions.push(tx);
      return;
    } catch (err) {
      // API call failed, flows down to offline fallback
    }
  }

  // Offline Mode
  const idx = transactions.findIndex(t => t.id === tx.id);
  if (idx !== -1) transactions[idx] = tx;
  else transactions.push(tx);
  localStorage.setItem("pc_transactions", JSON.stringify(transactions));
}

async function deleteTransactionState(id) {
  if (!isOffline) {
    try {
      await apiFetch(`/transactions/${id}`, { method: "DELETE" });
      transactions = transactions.filter(t => t.id !== id);
      return;
    } catch (err) {
      // Fallback
    }
  }
  transactions = transactions.filter(t => t.id !== id);
  localStorage.setItem("pc_transactions", JSON.stringify(transactions));
}

async function saveBudgetState(category, limit) {
  if (!isOffline) {
    try {
      await apiFetch("/budgets", {
        method: "POST",
        body: JSON.stringify({ category, limit_amount: limit })
      });
      budgets[category] = limit;
      return;
    } catch (err) {
      // Fallback
    }
  }
  budgets[category] = limit;
  localStorage.setItem("pc_budgets", JSON.stringify(budgets));
}

async function deleteBudgetState(category) {
  if (!isOffline) {
    try {
      await apiFetch(`/budgets/${category}`, { method: "DELETE" });
      delete budgets[category];
      return;
    } catch (err) {
      // Fallback
    }
  }
  delete budgets[category];
  localStorage.setItem("pc_budgets", JSON.stringify(budgets));
}

async function saveOpeningBalanceState(month, amount) {
  if (!isOffline) {
    try {
      await apiFetch("/balances", {
        method: "POST",
        body: JSON.stringify({ month, amount })
      });
      openingBalances[month] = amount;
      return;
    } catch (err) {
      // Fallback
    }
  }
  openingBalances[month] = amount;
  localStorage.setItem("pc_opening_balances", JSON.stringify(openingBalances));
}

async function saveCategoryState(cat) {
  if (!isOffline) {
    try {
      await apiFetch("/categories", {
        method: "POST",
        body: JSON.stringify(cat)
      });
      customCategories.push(cat);
      return;
    } catch (err) {
      // Fallback
    }
  }
  customCategories.push(cat);
  localStorage.setItem("pc_custom_categories", JSON.stringify(customCategories));
}

async function deleteCategoryState(name) {
  if (!isOffline) {
    try {
      await apiFetch(`/categories/${name}`, { method: "DELETE" });
      customCategories = customCategories.filter(c => c.name !== name);
      return;
    } catch (err) {
      // Fallback
    }
  }
  customCategories = customCategories.filter(c => c.name !== name);
  localStorage.setItem("pc_custom_categories", JSON.stringify(customCategories));
}

async function wipeDatabaseState() {
  if (!isOffline) {
    try {
      await apiFetch("/reset", { method: "POST" });
      transactions = [];
      budgets = {};
      customCategories = [];
      openingBalances = {};
      return;
    } catch (err) {
      // Fallback
    }
  }
  
  localStorage.removeItem("pc_transactions");
  localStorage.removeItem("pc_budgets");
  localStorage.removeItem("pc_custom_categories");
  localStorage.removeItem("pc_opening_balances");
  transactions = [];
  budgets = {};
  customCategories = [];
  openingBalances = {};
}

// ==========================================================================
// APP INITIALIZATION
// ==========================================================================
window.addEventListener("DOMContentLoaded", async () => {
  // Initialize default month in selector to current month
  const now = new Date();
  selectedMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  dashboardMonthInput.value = selectedMonth;

  // Set currentDateDisplay
  updateDateDisplay();

  // Load backend states or offline local states
  await loadState();

  // Draw UI themes
  setTheme(activeTheme);
  currencySelect.value = currency;
  updateCurrencyPrefixes();
  if (apiUrlInput) {
    apiUrlInput.value = localStorage.getItem("pc_api_url") || "";
  }

  // Setup menus and chips
  populateCategorySelections();

  // Bind tabs navigation
  initNavigation();

  // Bind clicks
  setupEventListeners();

  // Populate modals default dates
  const todayStr = now.toISOString().substring(0, 10);
  txDateInput.value = todayStr;

  // Run full UI render cycle
  updateUI();
});

function updateDateDisplay() {
  const options = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
  currentDateDisplay.innerText = new Date().toLocaleDateString("en-US", options);
}

function updateCurrencyPrefixes() {
  modalCurrencyPrefix.innerText = currency;
  budgetModalCurrencyPrefix.innerText = currency;
  if (cashModalCurrencyPrefix) {
    cashModalCurrencyPrefix.innerText = currency;
  }
}

function getCategories(type) {
  const defaults = categoriesConfig[type];
  const customs = customCategories.filter(c => c.type === type).map(c => c.name);
  // Merge defaults and customs, deduplicating
  return [...new Set([...defaults, ...customs])];
}

function populateCategorySelections() {
  // Clear categories dropdown filters
  filterCategorySelect.innerHTML = '<option value="all">All Categories</option>';
  
  const allCategories = [...new Set([...getCategories("income"), ...getCategories("expense")])];
  allCategories.forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat.toLowerCase();
    opt.innerText = cat;
    filterCategorySelect.appendChild(opt);
  });

  // Populate Budgets form category dropdown (expense categories only)
  budgetCategorySelect.innerHTML = "";
  getCategories("expense").forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.innerText = cat;
    budgetCategorySelect.appendChild(opt);
  });
}

function updateModalCategories(type) {
  txCategoriesDatalist.innerHTML = "";
  getCategories(type).forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat;
    txCategoriesDatalist.appendChild(opt);
  });
}

// ==========================================================================
// TABS & NAVIGATION SYSTEM
// ==========================================================================
function initNavigation() {
  sidebarLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const tabId = link.getAttribute("data-tab");
      switchTab(tabId);
    });
  });

  // View All / Manage quick links
  viewAllRecentLink.addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("transactions");
  });

  viewAllBudgetsLink.addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("budgets");
  });
}

function switchTab(tabId) {
  sidebarLinks.forEach(l => l.classList.remove("active"));
  const activeLink = document.querySelector(`.menu-item[data-tab="${tabId}"]`);
  if (activeLink) activeLink.classList.add("active");

  tabPanels.forEach(panel => {
    panel.classList.remove("active");
    if (panel.id === tabId) {
      panel.classList.add("active");
    }
  });

  // Update header text
  pageTitle.innerText = tabId.charAt(0).toUpperCase() + tabId.slice(1);
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (tabId === "dashboard") {
    setTimeout(() => {
      drawTrendChart();
      drawCategoryChart();
    }, 50);
  }
}

// ==========================================================================
// THEME toggling
// ==========================================================================
function setTheme(themeName) {
  if (themeName === "dark-theme") {
    appBody.classList.remove("light-theme");
    appBody.classList.add("dark-theme");
    themeToggleBtn.querySelector(".theme-text").innerText = "Light Mode";
  } else {
    appBody.classList.remove("dark-theme");
    appBody.classList.add("light-theme");
    themeToggleBtn.querySelector(".theme-text").innerText = "Dark Mode";
  }
  activeTheme = themeName;
  localStorage.setItem("pc_theme", themeName);
}

// ==========================================================================
// DATA TIMELINE FILTERING
// ==========================================================================
function getFilteredTransactions() {
  if (selectedView === "overall") {
    return transactions;
  } else {
    // Filter transactions to matching YYYY-MM month picker
    return transactions.filter(t => t.date.substring(0, 7) === selectedMonth);
  }
}

// ==========================================================================
// GENERAL RENDER CYCLE
// ==========================================================================
function updateUI() {
  calculateSummaryStats();
  renderRecentActivity();
  renderBudgetsSummary();
  renderLedgerTable();
  renderBudgetsGrid();
  renderCustomCategoriesList();
  checkBudgetAlerts();

  const isDashboardActive = document.getElementById("dashboard").classList.contains("active");
  if (isDashboardActive) {
    drawTrendChart();
    drawCategoryChart();
  }
}

function getOpeningBalanceForMonth(monthStr) {
  // 1. If there is a manual override, use it
  if (openingBalances[monthStr] !== undefined) {
    return openingBalances[monthStr];
  }

  // 2. Base Case: If there are no transactions, starting balance is 0
  if (transactions.length === 0) {
    return 0;
  }

  // Find the earliest month from transactions to stop infinite recursion
  const sortedDates = transactions.map(t => t.date).sort();
  const earliestMonth = sortedDates[0].substring(0, 7);
  if (monthStr <= earliestMonth) {
    return 0; // Pre-dates or equals the start of records, default starting cash is 0
  }

  // Calculate previous month string YYYY-MM
  const parts = monthStr.split("-");
  const year = parseInt(parts[0]);
  const month = parseInt(parts[1]);

  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth === 0) {
    prevMonth = 12;
    prevYear -= 1;
  }
  const prevMonthStr = `${prevYear}-${String(prevMonth).padStart(2, "0")}`;

  // Recursive Closing Balance: Opening Balance + Incomes - Expenses
  const prevOpening = getOpeningBalanceForMonth(prevMonthStr);
  const prevTxs = transactions.filter(t => t.date.substring(0, 7) === prevMonthStr);
  const prevIncome = prevTxs.filter(t => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const prevExpense = prevTxs.filter(t => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);

  return prevOpening + prevIncome - prevExpense;
}

function calculateSummaryStats() {
  const filteredTxs = getFilteredTransactions();
  
  let incomeTotal = 0;
  let expenseTotal = 0;

  filteredTxs.forEach(t => {
    if (t.type === "income") {
      incomeTotal += t.amount;
    } else {
      expenseTotal += t.amount;
    }
  });

  let openingBal = 0;
  if (selectedView === "monthly") {
    openingBal = getOpeningBalanceForMonth(selectedMonth);
    
    // Update dashboard Starting Cash indicators
    if (startingCashWrapper && startingCashValue) {
      startingCashWrapper.style.display = "flex";
      startingCashValue.innerText = formatMoney(openingBal);
    }
  } else {
    // Overall view: Starting Cash is the first month's opening balance
    if (startingCashWrapper) {
      startingCashWrapper.style.display = "none";
    }
    if (transactions.length > 0) {
      const sortedDates = transactions.map(t => t.date).sort();
      const earliestMonth = sortedDates[0].substring(0, 7);
      openingBal = openingBalances[earliestMonth] || 0;
    }
  }

  const netBalance = openingBal + incomeTotal - expenseTotal;
  
  let savingsRate = 0;
  if (incomeTotal > 0) {
    // Savings rate is relative to incoming cash flow behavior
    const monthlyNetFlow = incomeTotal - expenseTotal;
    savingsRate = Math.max(0, Math.round((monthlyNetFlow / incomeTotal) * 100));
  }

  // Inject in Stats cards
  totalBalanceEl.innerText = formatMoney(netBalance);
  if (netBalance >= 0) {
    totalBalanceEl.classList.remove("expense-color");
    totalBalanceEl.classList.add("income-color");
  } else {
    totalBalanceEl.classList.remove("income-color");
    totalBalanceEl.classList.add("expense-color");
  }

  totalIncomeEl.innerText = formatMoney(incomeTotal);
  totalExpensesEl.innerText = formatMoney(expenseTotal);
  savingsRateEl.innerText = `${savingsRate}%`;

  // Inject in welcome banner savings card
  if (savingsBannerText) {
    savingsBannerText.innerText = `${savingsRate}%`;
  }
}

function formatMoney(amount) {
  const sign = amount < 0 ? "-" : "";
  return `${sign}${currency}${Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

// Render Recent Activities (Limit 5 from filtered timeline)
function renderRecentActivity() {
  recentListEl.innerHTML = "";
  const filtered = getFilteredTransactions();

  if (filtered.length === 0) {
    recentEmptyState.style.display = "flex";
    return;
  }
  
  recentEmptyState.style.display = "none";
  
  const sorted = [...filtered].sort((a, b) => {
    return new Date(b.date) - new Date(a.date) || b.id - a.id;
  });

  const recent = sorted.slice(0, 5);
  recent.forEach(tx => {
    const li = document.createElement("li");
    li.className = "activity-item";
    
    const iconColorClass = tx.type === "income" ? "income" : "expense";
    const iconSvg = tx.type === "income" 
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>`;

    li.innerHTML = `
      <div class="tx-main-details">
        <div class="tx-icon-circle ${iconColorClass}">
          ${iconSvg}
        </div>
        <div class="tx-meta">
          <span class="tx-title">${escapeHTML(tx.description || tx.category)}</span>
          <span class="tx-subtitle">${tx.category} • ${formatDateString(tx.date)}</span>
        </div>
      </div>
      <div class="tx-right-side">
        <span class="tx-val ${iconColorClass}">${tx.type === "income" ? "+" : "-"}${formatMoney(tx.amount)}</span>
        <div class="tx-row-actions">
          <button class="mini-action-btn edit-tx-btn" data-id="${tx.id}" title="Edit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button class="mini-action-btn delete-hover delete-tx-btn" data-id="${tx.id}" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </div>
    `;

    li.querySelector(".edit-tx-btn").addEventListener("click", () => openEditTransaction(tx.id));
    li.querySelector(".delete-tx-btn").addEventListener("click", () => openDeleteConfirm(tx.id));

    recentListEl.appendChild(li);
  });
}

// Render Dashboard Budget progress list (current view month)
function renderBudgetsSummary() {
  budgetQuickListEl.innerHTML = "";
  
  const budgetKeys = Object.keys(budgets);
  if (budgetKeys.length === 0) {
    budgetEmptyState.style.display = "flex";
    return;
  }
  
  budgetEmptyState.style.display = "none";
  
  const sortedCategories = budgetKeys.sort((a, b) => budgets[b] - budgets[a]).slice(0, 4);

  sortedCategories.forEach(cat => {
    const limit = budgets[cat];
    const spent = calculateSpentByCategory(cat);
    const percent = Math.min(100, Math.round((spent / limit) * 100));
    
    let fillClass = "normal";
    if (percent >= 90) fillClass = "alert";
    else if (percent >= 70) fillClass = "warning";

    const item = document.createElement("div");
    item.className = "budget-quick-item";
    item.innerHTML = `
      <div class="budget-quick-meta">
        <span class="cat">${cat}</span>
        <span class="amt">${formatMoney(spent)} / ${formatMoney(limit)} (${percent}%)</span>
      </div>
      <div class="budget-progress-track">
        <div class="budget-progress-fill ${fillClass}" style="width: ${percent}%;"></div>
      </div>
    `;
    budgetQuickListEl.appendChild(item);
  });
}

function calculateSpentByCategory(category) {
  // Always check spent against the active selectedMonth
  return transactions
    .filter(t => t.type === "expense" && t.category === category && t.date.substring(0, 7) === selectedMonth)
    .reduce((sum, t) => sum + t.amount, 0);
}

// Check budgets and enable notification dot
function checkBudgetAlerts() {
  const alertDot = document.getElementById("budgetAlertDot");
  if (!alertDot) return;

  let anyExceeded = false;
  const expenseCategories = getCategories("expense");

  for (const cat of expenseCategories) {
    const limit = budgets[cat];
    if (limit && limit > 0) {
      const spent = calculateSpentByCategory(cat);
      if (spent > limit) {
        anyExceeded = true;
        break;
      }
    }
  }

  if (anyExceeded) {
    alertDot.classList.add("active");
  } else {
    alertDot.classList.remove("active");
  }
}

// ==========================================================================
// LEDGER TABLE RENDERING WITH RESPONSIVE data-labels
// ==========================================================================
function renderLedgerTable() {
  ledgerBodyEl.innerHTML = "";

  const typeFilter = filterTypeSelect.value;
  const catFilter = filterCategorySelect.value.toLowerCase();
  const startFilter = filterStartDateInput.value;
  const endFilter = filterEndDateInput.value;
  const searchQuery = searchTxInput.value.toLowerCase().trim();

  const filtered = transactions.filter(tx => {
    if (typeFilter !== "all" && tx.type !== typeFilter) return false;
    if (catFilter !== "all" && tx.category.toLowerCase() !== catFilter) return false;
    if (startFilter && tx.date < startFilter) return false;
    if (endFilter && tx.date > endFilter) return false;

    if (searchQuery) {
      const matchCat = tx.category.toLowerCase().includes(searchQuery);
      const matchDesc = (tx.description || "").toLowerCase().includes(searchQuery);
      if (!matchCat && !matchDesc) return false;
    }
    return true;
  });

  filtered.sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);

  if (filtered.length === 0) {
    ledgerEmptyState.style.display = "flex";
    showingResultsText.innerText = "Showing 0 transactions";
    return;
  }

  ledgerEmptyState.style.display = "none";
  showingResultsText.innerText = `Showing ${filtered.length} transaction${filtered.length === 1 ? "" : "s"}`;

  filtered.forEach(tx => {
    const tr = document.createElement("tr");
    
    // data-label attributes map header cells to responsive blocks on mobile
    tr.innerHTML = `
      <td data-label="Date">${formatDateString(tx.date)}</td>
      <td data-label="Category"><span class="category-tag">${tx.category}</span></td>
      <td data-label="Description" class="tx-desc-cell">${escapeHTML(tx.description || "—")}</td>
      <td data-label="Type"><span class="badge ${tx.type}">${tx.type}</span></td>
      <td data-label="Amount" class="text-right tx-val ${tx.type}">${tx.type === "income" ? "+" : "-"}${formatMoney(tx.amount)}</td>
      <td data-label="Actions" class="text-center">
        <div class="tx-row-actions" style="justify-content: center;">
          <button class="mini-action-btn edit-tx-btn" data-id="${tx.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button class="mini-action-btn delete-hover delete-tx-btn" data-id="${tx.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </td>
    `;

    tr.querySelector(".edit-tx-btn").addEventListener("click", () => openEditTransaction(tx.id));
    tr.querySelector(".delete-tx-btn").addEventListener("click", () => openDeleteConfirm(tx.id));

    ledgerBodyEl.appendChild(tr);
  });
}

// ==========================================================================
// BUDGETS GRID RENDERING
// ==========================================================================
function renderBudgetsGrid() {
  budgetsGridEl.innerHTML = "";

  const budgetCategories = Object.keys(budgets);

  if (budgetCategories.length === 0) {
    budgetsEmptyState.style.display = "flex";
    return;
  }

  budgetsEmptyState.style.display = "none";

  budgetCategories.forEach(cat => {
    const limit = budgets[cat];
    const spent = calculateSpentByCategory(cat);
    const remaining = limit - spent;
    const percent = Math.min(100, Math.round((spent / limit) * 100));

    let fillClass = "normal";
    if (percent >= 90) fillClass = "alert";
    else if (percent >= 70) fillClass = "warning";

    const card = document.createElement("div");
    card.className = "budget-card";
    card.innerHTML = `
      <div class="budget-card-header">
        <span class="budget-cat-name">${cat}</span>
        <div class="tx-row-actions">
          <button class="mini-action-btn edit-budget-btn" data-category="${cat}" title="Edit Limit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button class="mini-action-btn delete-hover delete-budget-btn" data-category="${cat}" title="Remove Limit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </div>
      <div class="budget-amounts">
        <span class="budget-spent">${formatMoney(spent)}</span>
        <span class="budget-limit">of ${formatMoney(limit)}</span>
      </div>
      <div class="budget-progress-track">
        <div class="budget-progress-fill ${fillClass}" style="width: ${percent}%;"></div>
      </div>
      <div class="budget-card-footer">
        <span>${percent}% spent</span>
        <span class="budget-remaining ${remaining >= 0 ? 'ok' : 'over'}">
          ${remaining >= 0 ? 'Remaining: ' + formatMoney(remaining) : 'Over budget: ' + formatMoney(Math.abs(remaining))}
        </span>
      </div>
    `;

    card.querySelector(".edit-budget-btn").addEventListener("click", () => openEditBudget(cat));
    card.querySelector(".delete-budget-btn").addEventListener("click", () => removeBudget(cat));

    budgetsGridEl.appendChild(card);
  });
}

function openEditBudget(cat) {
  budgetCategorySelect.value = cat;
  budgetLimitInput.value = budgets[cat];
  budgetModal.style.display = "flex";
}

async function removeBudget(cat) {
  if (confirm(`Remove the budget limit for ${cat}?`)) {
    await deleteBudgetState(cat);
    updateUI();
  }
}

// ==========================================================================
// CUSTOM CATEGORIES LIST RENDERING
// ==========================================================================
function renderCustomCategoriesList() {
  customCategoriesListEl.innerHTML = "";

  if (customCategories.length === 0) {
    customCategoriesEmptyEl.style.display = "block";
    return;
  }

  customCategoriesEmptyEl.style.display = "none";

  customCategories.forEach(cat => {
    const li = document.createElement("li");
    li.className = `custom-category-chip ${cat.type}`;
    li.innerHTML = `
      <span>${cat.name}</span>
      <button type="button" class="delete-cat-btn" data-name="${cat.name}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    li.querySelector(".delete-cat-btn").addEventListener("click", () => removeCustomCategory(cat.name));
    customCategoriesListEl.appendChild(li);
  });
}

async function removeCustomCategory(name) {
  if (confirm(`Remove the custom category "${name}"? Transactions associated with this category will remain unchanged.`)) {
    await deleteCategoryState(name);
    populateCategorySelections();
    updateUI();
  }
}

// ==========================================================================
// DIALOG MODALS OPEN/CLOSE CONTROL
// ==========================================================================
function openAddTransaction() {
  txIdInput.value = "";
  txAmountInput.value = "";
  txDescInput.value = "";
  
  const todayStr = new Date().toISOString().substring(0, 10);
  txDateInput.value = todayStr;

  modalTitle.innerText = "Add Transaction";
  setModalType("income");

  txModal.style.display = "flex";
  txAmountInput.focus();
}

function openEditTransaction(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;

  txIdInput.value = tx.id;
  txAmountInput.value = tx.amount;
  txDateInput.value = tx.date;
  txDescInput.value = tx.description || "";

  modalTitle.innerText = "Edit Transaction";
  setModalType(tx.type);
  txCategoryInput.value = tx.category;

  txModal.style.display = "flex";
  txAmountInput.focus();
}

function setModalType(type) {
  activeModalType = type;
  updateModalCategories(type);

  if (type === "income") {
    toggleIncomeBtn.classList.add("active");
    toggleExpenseBtn.classList.remove("active");
  } else {
    toggleExpenseBtn.classList.add("active");
    toggleIncomeBtn.classList.remove("active");
  }
}

function closeTxModal() {
  txModal.style.display = "none";
  txForm.reset();
}

function openAddBudget() {
  budgetLimitInput.value = "";
  budgetModal.style.display = "flex";
}

function closeBudgetModal() {
  budgetModal.style.display = "none";
  budgetForm.reset();
}

function openEditStartingCash() {
  if (cashModalMonthText) {
    cashModalMonthText.innerText = formatDateMonthYear(selectedMonth);
  }
  const currentVal = openingBalances[selectedMonth] !== undefined ? openingBalances[selectedMonth] : getOpeningBalanceForMonth(selectedMonth);
  cashAmountInput.value = currentVal.toFixed(2);
  cashModal.style.display = "flex";
  cashAmountInput.focus();
}

function closeCashModal() {
  cashModal.style.display = "none";
  cashForm.reset();
}

function formatDateMonthYear(monthStr) {
  const parts = monthStr.split("-");
  const year = parts[0];
  const month = parseInt(parts[1]) - 1;
  const dateObj = new Date(year, month);
  return dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function openDeleteConfirm(id) {
  targetDeleteId = id;
  confirmModal.style.display = "flex";
}

function closeDeleteModal() {
  confirmModal.style.display = "none";
  targetDeleteId = null;
}

// ==========================================================================
// DATA SUBMISSION HANDLERS (CRUD ACTION)
// ==========================================================================
async function handleTxSubmit(e) {
  e.preventDefault();

  const id = txIdInput.value ? Number(txIdInput.value) : Date.now();
  const amount = parseFloat(txAmountInput.value);
  const rawCategory = txCategoryInput.value.trim();
  const date = txDateInput.value;
  const description = txDescInput.value.trim();

  if (isNaN(amount) || amount <= 0) {
    alert("Please enter a valid positive amount.");
    return;
  }

  if (!rawCategory) {
    alert("Please select or type a category.");
    return;
  }

  // Format category: capitalized (e.g. "shopping" -> "Shopping")
  const category = rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1);

  // Automatically save as a custom category if it doesn't exist
  const existingCats = getCategories(activeModalType).map(c => c.toLowerCase());
  if (!existingCats.includes(category.toLowerCase())) {
    const newCategory = { name: category, type: activeModalType };
    await saveCategoryState(newCategory);
    populateCategorySelections();
  }

  const transactionData = {
    id,
    type: activeModalType,
    amount,
    category,
    date,
    description
  };

  await saveTransactionState(transactionData);
  closeTxModal();
  updateUI();
}

async function executeDelete() {
  if (!targetDeleteId) return;

  await deleteTransactionState(targetDeleteId);
  closeDeleteModal();
  updateUI();
}

async function handleBudgetSubmit(e) {
  e.preventDefault();

  const category = budgetCategorySelect.value;
  const limit = parseFloat(budgetLimitInput.value);

  if (isNaN(limit) || limit <= 0) {
    alert("Please enter a valid monthly limit.");
    return;
  }

  await saveBudgetState(category, limit);
  closeBudgetModal();
  updateUI();
}

async function handleCashSubmit(e) {
  e.preventDefault();
  const amount = parseFloat(cashAmountInput.value);
  if (isNaN(amount) || amount < 0) {
    alert("Please enter a valid starting cash amount.");
    return;
  }

  await saveOpeningBalanceState(selectedMonth, amount);
  closeCashModal();
  updateUI();
}

async function handleCategorySubmit(e) {
  e.preventDefault();

  const name = newCatNameInput.value.trim();
  const type = newCatTypeSelect.value;

  if (!name) return;

  // Check duplicate
  const duplicates = getCategories(type).map(c => c.toLowerCase());
  if (duplicates.includes(name.toLowerCase())) {
    alert(`Category "${name}" already exists under ${type}s.`);
    return;
  }

  const newCategory = { name, type };
  await saveCategoryState(newCategory);
  
  newCatNameInput.value = "";
  populateCategorySelections();
  updateUI();
}

// ==========================================================================
// EXPORTS & BACKUPS
// ==========================================================================
function exportCSV() {
  if (transactions.length === 0) {
    alert("No transactions available to export.");
    return;
  }

  let csvContent = "data:text/csv;charset=utf-8,Date,Category,Description,Type,Amount\r\n";
  const sorted = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
  
  sorted.forEach(tx => {
    const escapedDesc = (tx.description || "").replace(/"/g, '""');
    const formattedDesc = escapedDesc.includes(",") ? `"${escapedDesc}"` : escapedDesc;
    const row = `${tx.date},${tx.category},${formattedDesc},${tx.type},${tx.amount.toFixed(2)}`;
    csvContent += row + "\r\n";
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `PettyCash_Backup_${new Date().toISOString().substring(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function exportJSON() {
  const exportData = {
    transactions,
    budgets,
    customCategories,
    openingBalances,
    currency,
    theme: activeTheme,
    version: "3.0"
  };

  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
  const link = document.createElement("a");
  link.setAttribute("href", dataStr);
  link.setAttribute("download", `PettyCash_Full_Backup_${new Date().toISOString().substring(0, 10)}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function handleJSONImport(e) {
  const fileReader = new FileReader();
  const file = e.target.files[0];
  if (!file) return;

  fileReader.onload = async (event) => {
    try {
      const importedData = JSON.parse(event.target.result);
      
      if (!importedData.transactions || !Array.isArray(importedData.transactions)) {
        throw new Error("Corrupted backup file structure.");
      }

      // Sync variables
      transactions = importedData.transactions;
      budgets = importedData.budgets || {};
      customCategories = importedData.customCategories || [];
      openingBalances = importedData.openingBalances || {};
      currency = importedData.currency || "₹";
      activeTheme = importedData.theme || "light-theme";

      // Save to SQL Database (one by one or trigger total re-save)
      if (!isOffline) {
        try {
          // Reset server data first
          await apiFetch("/reset", { method: "POST" });
          
          // Re-post transactions
          for (const tx of transactions) {
            await apiFetch("/transactions", { method: "POST", body: JSON.stringify(tx) });
          }
          // Re-post budgets
          for (const cat of Object.keys(budgets)) {
            await apiFetch("/budgets", { method: "POST", body: JSON.stringify({ category: cat, limit_amount: budgets[cat] }) });
          }
          // Re-post categories
          for (const cat of customCategories) {
            await apiFetch("/categories", { method: "POST", body: JSON.stringify(cat) });
          }
          // Re-post opening balances
          for (const month of Object.keys(openingBalances)) {
            await apiFetch("/balances", { method: "POST", body: JSON.stringify({ month, amount: openingBalances[month] }) });
          }
        } catch (serverErr) {
          console.warn("Failed to sync import with cloud server. Saving locally.");
        }
      }

      // Sync browser local storage
      localStorage.setItem("pc_transactions", JSON.stringify(transactions));
      localStorage.setItem("pc_budgets", JSON.stringify(budgets));
      localStorage.setItem("pc_custom_categories", JSON.stringify(customCategories));
      localStorage.setItem("pc_opening_balances", JSON.stringify(openingBalances));
      localStorage.setItem("pc_currency", currency);
      localStorage.setItem("pc_theme", activeTheme);

      currencySelect.value = currency;
      updateCurrencyPrefixes();
      setTheme(activeTheme);
      populateCategorySelections();
      
      updateUI();
      alert("Database successfully restored!");
    } catch (err) {
      alert("Import failed. " + err.message);
    }
  };

  fileReader.readAsText(file);
  importFileInput.value = "";
}

async function executeSystemReset() {
  await wipeDatabaseState();
  
  currency = "₹";
  activeTheme = "light-theme";
  
  currencySelect.value = "₹";
  updateCurrencyPrefixes();
  setTheme("light-theme");
  populateCategorySelections();

  resetModal.style.display = "none";
  updateUI();
  switchTab("dashboard");
}

// ==========================================================================
// CHARTS GENERATION (CHART.JS)
// ==========================================================================
function getChartThemeColors() {
  const isDark = appBody.classList.contains("dark-theme");
  return {
    textColor: isDark ? "#9ca3af" : "#475569",
    gridColor: isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(15, 23, 42, 0.05)",
    tooltipBg: isDark ? "#1f2937" : "#ffffff",
    tooltipBorder: isDark ? "#374151" : "#e2e8f0",
  };
}

function drawTrendChart() {
  const ctx = document.getElementById("trendChart").getContext("2d");
  const colors = getChartThemeColors();

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const labels = [];
  const incomeData = [];
  const expenseData = [];
  
  const today = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const yearMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().substring(2)}`;
    labels.push(label);

    const txsInMonth = transactions.filter(t => t.date.substring(0, 7) === yearMonth);
    const monthIncome = txsInMonth.filter(t => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const monthExpense = txsInMonth.filter(t => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);

    incomeData.push(monthIncome);
    expenseData.push(monthExpense);
  }

  if (trendChartInstance) {
    trendChartInstance.destroy();
  }

  trendChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Income",
          data: incomeData,
          backgroundColor: "#10b981", 
          borderRadius: 6,
          barThickness: 16
        },
        {
          label: "Expenses",
          data: expenseData,
          backgroundColor: "#e11d48", 
          borderRadius: 6,
          barThickness: 16
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top",
          labels: {
            color: colors.textColor,
            font: { family: "Outfit", size: 12, weight: "bold" },
            boxWidth: 12,
            boxHeight: 12,
            padding: 16
          }
        },
        tooltip: {
          backgroundColor: colors.tooltipBg,
          titleColor: colors.textColor,
          bodyColor: colors.textColor,
          borderColor: colors.tooltipBorder,
          borderWidth: 1,
          padding: 12,
          titleFont: { family: "Outfit", size: 12, weight: "bold" },
          bodyFont: { family: "Outfit", size: 13 },
          callbacks: {
            label: function (context) {
              return ` ${context.dataset.label}: ${currency}${context.raw.toFixed(2)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: colors.textColor, font: { family: "Outfit" } }
        },
        y: {
          grid: { color: colors.gridColor },
          ticks: {
            color: colors.textColor,
            font: { family: "Outfit" },
            callback: value => currency + value.toLocaleString()
          }
        }
      }
    }
  });
}

function drawCategoryChart() {
  const ctx = document.getElementById("categoryChart").getContext("2d");
  const colors = getChartThemeColors();

  // Aggregate stats based on active timeline (Monthly vs Overall selection)
  const filteredTxs = getFilteredTransactions();
  
  const income = filteredTxs.filter(t => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const expense = filteredTxs.filter(t => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  const netBalance = income - expense;

  const centerEl = document.getElementById("doughnutCenterBalance");
  if (centerEl) {
    centerEl.innerText = formatMoney(netBalance);
    if (netBalance >= 0) {
      centerEl.style.color = "var(--income-color)";
    } else {
      centerEl.style.color = "var(--expense-color)";
    }
  }

  let labels = ["Income", "Expenses"];
  let data = [income, expense];
  let bgColors = ["#059669", "#e11d48"]; 
  let showTooltips = true;

  if (income === 0 && expense === 0) {
    labels = ["No Data"];
    data = [1];
    bgColors = [colors.gridColor];
    showTooltips = false;
  }

  if (categoryChartInstance) {
    categoryChartInstance.destroy();
  }

  categoryChartInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: bgColors,
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "80%",
      plugins: {
        legend: {
          display: true,
          position: "bottom",
          labels: {
            color: colors.textColor,
            font: { family: "Outfit", size: 11 },
            boxWidth: 8,
            boxHeight: 8,
            padding: 8
          }
        },
        tooltip: {
          enabled: showTooltips,
          backgroundColor: colors.tooltipBg,
          titleColor: colors.textColor,
          bodyColor: colors.textColor,
          borderColor: colors.tooltipBorder,
          borderWidth: 1,
          padding: 10,
          titleFont: { family: "Outfit", size: 12, weight: "bold" },
          bodyFont: { family: "Outfit", size: 13 },
          callbacks: {
            label: function(context) {
              const labelText = context.label;
              const valueText = currency + context.raw.toFixed(2);
              const total = income + expense;
              const percentage = total > 0 ? ((context.raw / total) * 100).toFixed(0) : 0;
              return ` ${labelText}: ${valueText} (${percentage}%)`;
            }
          }
        }
      }
    }
  });
}

// ==========================================================================
// EVENT LISTENERS BINDING
// ==========================================================================
function setupEventListeners() {
  // Add dialog triggers
  quickAddBtn.addEventListener("click", openAddTransaction);
  closeTxModalBtn.addEventListener("click", closeTxModal);
  cancelTxBtn.addEventListener("click", closeTxModal);
  
  toggleIncomeBtn.addEventListener("click", () => setModalType("income"));
  toggleExpenseBtn.addEventListener("click", () => setModalType("expense"));

  txForm.addEventListener("submit", handleTxSubmit);
  budgetForm.addEventListener("submit", handleBudgetSubmit);

  addBudgetBtn.addEventListener("click", openAddBudget);
  closeBudgetModalBtn.addEventListener("click", closeBudgetModal);
  cancelBudgetBtn.addEventListener("click", closeBudgetModal);

  // Filters listeners
  searchTxInput.addEventListener("input", renderLedgerTable);
  filterTypeSelect.addEventListener("change", renderLedgerTable);
  filterCategorySelect.addEventListener("change", renderLedgerTable);
  filterStartDateInput.addEventListener("change", renderLedgerTable);
  filterEndDateInput.addEventListener("change", renderLedgerTable);
  clearFiltersBtn.addEventListener("click", resetLedgerFilters);

  // Settings custom category submission
  addCategoryForm.addEventListener("submit", handleCategorySubmit);

  // Theme switches
  themeToggleBtn.addEventListener("click", () => {
    const nextTheme = activeTheme === "dark-theme" ? "light-theme" : "dark-theme";
    setTheme(nextTheme);
    updateUI(); 
  });

  // Currency select
  currencySelect.addEventListener("change", (e) => {
    currency = e.target.value;
    localStorage.setItem("pc_currency", currency);
    updateCurrencyPrefixes();
    updateUI();
  });

  // Backup & Import
  exportCsvBtn.addEventListener("click", exportCSV);
  exportJsonBtn.addEventListener("click", exportJSON);
  importBtn.addEventListener("click", () => importFileInput.click());
  importFileInput.addEventListener("change", handleJSONImport);

  // Confirm delete triggers
  confirmDeleteBtn.addEventListener("click", executeDelete);
  cancelDeleteBtn.addEventListener("click", closeDeleteModal);

  // Reset database triggers
  resetAppBtn.addEventListener("click", () => {
    resetModal.style.display = "flex";
  });
  confirmResetBtn.addEventListener("click", executeSystemReset);
  cancelResetBtn.addEventListener("click", () => {
    resetModal.style.display = "none";
  });

  // Dashboard time filter view toggles
  toggleMonthlyViewBtn.addEventListener("click", () => {
    selectedView = "monthly";
    toggleMonthlyViewBtn.classList.add("active");
    toggleOverallViewBtn.classList.remove("active");
    monthSelectorWrapper.style.display = "flex";
    updateUI();
  });

  toggleOverallViewBtn.addEventListener("click", () => {
    selectedView = "overall";
    toggleOverallViewBtn.classList.add("active");
    toggleMonthlyViewBtn.classList.remove("active");
    monthSelectorWrapper.style.display = "none";
    updateUI();
  });

  dashboardMonthInput.addEventListener("change", (e) => {
    selectedMonth = e.target.value;
    updateUI();
  });

  // Starting Cash triggers
  editStartingCashBtn.addEventListener("click", openEditStartingCash);
  closeCashModalBtn.addEventListener("click", closeCashModal);
  cancelCashBtn.addEventListener("click", closeCashModal);
  cashForm.addEventListener("submit", handleCashSubmit);

  // Server API settings submission
  if (apiSettingsForm) {
    apiSettingsForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      let url = apiUrlInput.value.trim();
      if (url) {
        if (url.endsWith("/")) {
          url = url.slice(0, -1);
        }
        localStorage.setItem("pc_api_url", url);
        API_URL = url;
      } else {
        localStorage.removeItem("pc_api_url");
        API_URL = "/api";
      }

      alert("Universal Database Connection URL Saved! Connecting...");
      isOffline = false; // Reset offline status
      try {
        await loadState();
        updateUI();
      } catch (err) {
        console.error("Failed to connect to configured API URL:", err);
      }
    });
  }
}

function resetLedgerFilters() {
  searchTxInput.value = "";
  filterTypeSelect.value = "all";
  filterCategorySelect.value = "all";
  filterStartDateInput.value = "";
  filterEndDateInput.value = "";
  renderLedgerTable();
}

// ==========================================================================
// UTILITIES
// ==========================================================================
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function formatDateString(dateStr) {
  if (!dateStr) return "";
  const parts = dateStr.split("-"); 
  if (parts.length !== 3) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

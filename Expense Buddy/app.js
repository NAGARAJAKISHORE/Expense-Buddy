// Initial application state
const defaultCategories = [
  { id: "food", name: "Food", icon: "🍔" },
  { id: "transport", name: "Transport", icon: "🚗" },
  { id: "shopping", name: "Shopping", icon: "🛍️" },
  { id: "entertainment", name: "Entertainment", icon: "🎮" },
  { id: "groceries", name: "Groceries", icon: "🛒" }
];

let state = {
  expenses: [],
  categories: [...defaultCategories],
  budget: {
    monthly: 0,
    savingsGoal: 0,
    currentSavings: 0
  },
  sharedExpenses: [],
  bankTransactions: []
};

// Save to localStorage
function saveState() {
  localStorage.setItem("expenseTrackerState", JSON.stringify(state));
}

// Load State
function loadState() {
  const savedState = localStorage.getItem("expenseTrackerState");
  if (savedState) {
    state = JSON.parse(savedState);
  }
}

// Initialize app
document.addEventListener("DOMContentLoaded", () => {
  loadState();
  setupNavigation();
  renderAllViews();
});

// Navigation between sidebar menu
function setupNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  
  navItems.forEach(item => {
    item.addEventListener("click", () => {
      document.querySelector(".nav-item.active")?.classList.remove("active");
      item.classList.add("active");

      const viewName = item.dataset.view;

      document.querySelector(".view.active")?.classList.remove("active");
      document.querySelector(`#${viewName}-view`).classList.add("active");
      
      if (viewName === "dashboard") renderDashboard();
      if (viewName === "expenses") renderExpensesView();
      if (viewName === "categories") renderCategories();
      if (viewName === "sharing") renderSharedExpenses();
      if (viewName === "banking") renderBankTransactions();
    });
  });

  // Activate first view
  navItems[0].classList.add("active");
  document.querySelector(".view").classList.add("active");
}

// ✅ Add Expense Dialog
document.getElementById("add-expense-btn").addEventListener("click", () => {
  const desc = prompt("Enter expense description:");
  if (!desc) return;

  const amt = parseFloat(prompt("Enter amount (in ₹):"));
  if (isNaN(amt) || amt <= 0) return alert("Invalid amount!");

  const category = prompt("Enter category (e.g., Food):") || "Other";
  
  const newExp = {
    id: Date.now(),
    description: desc,
    amount: amt,
    category,
    date: new Date().toISOString().split("T")[0],
    shared: false
  };

  state.expenses.push(newExp);
  saveState();
  renderDashboard();
  renderExpensesView();
});
// Format to ₹ currency
function formatINR(value) {
  return `₹${value.toFixed(2)}`;
}

// ==========================
// DASHBOARD RENDER
// ==========================
let monthlyChart;
let categoryChart;

function renderDashboard() {
  const totalExpenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  document.getElementById("total-expenses").textContent = formatINR(totalExpenses);

  // Budget Status
  const budget = state.budget.monthly || 0;
  document.getElementById("monthly-budget").textContent = formatINR(budget);

  document.getElementById("current-savings").textContent = formatINR(state.budget.currentSavings);

  const savingsGoal = state.budget.savingsGoal || 0;
  const percent = savingsGoal > 0 ? (state.budget.currentSavings / savingsGoal) * 100 : 0;
  document.getElementById("savings-progress-text").textContent =
    `${formatINR(state.budget.currentSavings)} / ${formatINR(savingsGoal)}`;
  document.getElementById("savings-percentage").textContent = `${percent.toFixed(0)}%`;
  document.getElementById("savings-progress-fill").style.width = `${percent}%`;

  const statusElement = document.getElementById("budget-status");
  if (budget > 0 && totalExpenses > budget) {
    statusElement.textContent = "Over Budget";
    statusElement.parentElement.classList.add("alert-card");
  } else {
    statusElement.textContent = "On Track";
    statusElement.parentElement.classList.remove("alert-card");
  }

  updateTopCategory();
  updateRecentTransactions();
  renderMonthlyChart();
  renderCategoryPieChart();
}

// ==========================
// TOP CATEGORY
// ==========================
function updateTopCategory() {
  if (state.expenses.length === 0) {
    document.getElementById("top-category").innerHTML = "<p>No data yet</p>";
    return;
  }

  const totals = {};
  state.expenses.forEach(e => {
    totals[e.category] = (totals[e.category] || 0) + e.amount;
  });

  const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
  const categoryObj = state.categories.find(c => c.name === top[0]) || { icon: "🏷️" };

  document.getElementById("top-category").innerHTML = `
    <span class="category-icon">${categoryObj.icon}</span>
    <div>
      <div class="category-name">${top[0]}</div>
      <div class="category-amount">${formatINR(top[1])}</div>
    </div>
  `;
}

// ==========================
// RECENT TRANSACTIONS
// ==========================
function updateRecentTransactions() {
  const container = document.getElementById("recent-transactions");
  container.innerHTML = "";

  const recent = [...state.expenses]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  if (recent.length === 0) {
    container.innerHTML = "<p>No recent transactions</p>";
    return;
  }

  recent.forEach(exp => {
    const div = document.createElement("div");
    div.classList.add("transaction-item");
    div.innerHTML = `
      <div>${exp.description}</div>
      <div class="transaction-amount">${formatINR(exp.amount)}</div>
    `;
    container.appendChild(div);
  });
}

// ==========================
// MONTHLY CHART
// ==========================
function renderMonthlyChart() {
  const ctx = document.getElementById("monthly-trends-chart").getContext("2d");
  const months = [...Array(12)].map((_, i) => new Date(0, i).toLocaleString("en", { month: "short" }));
  const monthlyTotals = new Array(12).fill(0);

  state.expenses.forEach(exp => {
    const m = new Date(exp.date).getMonth();
    monthlyTotals[m] += exp.amount;
  });

  if (monthlyChart) monthlyChart.destroy();

  monthlyChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: months,
      datasets: [{
        label: "Expenses (₹)",
        data: monthlyTotals,
        borderWidth: 2,
        fill: false,
      }]
    },
    options: {
      scales: {
        y: {
          ticks: {
            callback: (value) => formatINR(value)
          }
        }
      }
    }
  });
}

// ==========================
// CATEGORY PIE CHART
// ==========================
function renderCategoryPieChart() {
  const ctx = document.getElementById("category-pie-chart").getContext("2d");
  const labels = [];
  const values = [];

  state.categories.forEach(cat => {
    const total = state.expenses
      .filter(e => e.category === cat.name)
      .reduce((sum, e) => sum + e.amount, 0);
    if (total > 0) {
      labels.push(cat.name);
      values.push(total);
    }
  });

  if (categoryChart) categoryChart.destroy();

  categoryChart = new Chart(ctx, {
    type: "pie",
    data: {
      labels,
      datasets: [{
        data: values
      }]
    }
  });
}
// ==========================
// EXPENSES VIEW
// ==========================
function renderExpensesView() {
  const tbody = document.getElementById("expenses-table-body");
  tbody.innerHTML = "";

  let filtered = [...state.expenses];

  // Category filter
  const selectedCategory = document.getElementById("filter-category").value;
  if (selectedCategory) {
    filtered = filtered.filter(e => e.category === selectedCategory);
  }

  // Date filters
  const from = document.getElementById("filter-date-from").value;
  const to = document.getElementById("filter-date-to").value;
  if (from) filtered = filtered.filter(e => e.date >= from);
  if (to) filtered = filtered.filter(e => e.date <= to);

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6">No expenses found</td></tr>`;
    return;
  }

  filtered.forEach(exp => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${exp.date}</td>
      <td>${exp.description}</td>
      <td>${exp.category}</td>
      <td><strong>${formatINR(exp.amount)}</strong></td>
      <td>${exp.shared ? "Yes" : "No"}</td>
      <td><button class="btn btn--danger" onclick="deleteExpense(${exp.id})">Delete</button></td>
    `;
    tbody.appendChild(tr);
  });

  renderFilterCategories();
  saveState();
}

function deleteExpense(id) {
  state.expenses = state.expenses.filter(e => e.id !== id);
  saveState();
  renderDashboard();
  renderExpensesView();
}

document.getElementById("clear-filters-btn").addEventListener("click", () => {
  document.getElementById("filter-category").value = "";
  document.getElementById("filter-date-from").value = "";
  document.getElementById("filter-date-to").value = "";
  renderExpensesView();
});

function renderFilterCategories() {
  const select = document.getElementById("filter-category");
  select.innerHTML = `<option value="">All Categories</option>`;
  state.categories.forEach(cat => {
    select.innerHTML += `<option value="${cat.name}">${cat.name}</option>`;
  });
}

// ==========================
// CATEGORY VIEW
// ==========================
function renderCategories() {
  const grid = document.getElementById("categories-grid");
  grid.innerHTML = "";

  state.categories.forEach(cat => {
    const div = document.createElement("div");
    div.classList.add("category-card");
    div.innerHTML = `
      <div class="category-icon">${cat.icon}</div>
      <div class="category-name">${cat.name}</div>
    `;
    grid.appendChild(div);
  });

  saveState();
}

document.getElementById("add-category-btn").addEventListener("click", () => {
  const name = prompt("Enter category name:");
  if (!name) return;
  const icon = prompt("Enter emoji icon for category:") || "🏷️";

  state.categories.push({
    id: Date.now(),
    name,
    icon
  });

  saveState();
  renderCategories();
});

// ==========================
// SHARED EXPENSES
// ==========================
function renderSharedExpenses() {
  const container = document.getElementById("shared-expenses-list");
  container.innerHTML = "";

  if (state.sharedExpenses.length === 0) {
    container.innerHTML = "<p>No shared expenses yet</p>";
    return;
  }

  state.sharedExpenses.forEach(exp => {
    const splitAmount = exp.amount / exp.people.length;
    const div = document.createElement("div");
    div.classList.add("shared-expense-card");
    div.innerHTML = `
      <div><strong>${exp.description}</strong></div>
      <div>Total: ${formatINR(exp.amount)}</div>
      <div>Split equally: ${formatINR(splitAmount)} per person</div>
      <div>People: ${exp.people.join(", ")}</div>
    `;
    container.appendChild(div);
  });
}

document.getElementById("add-shared-expense-btn").addEventListener("click", () => {
  const desc = prompt("Description:");
  const amt = parseFloat(prompt("Amount (₹):"));
  if (!desc || isNaN(amt)) return;

  const people = prompt("Enter names separated by comma:").split(",").map(p => p.trim());

  state.sharedExpenses.push({
    id: Date.now(),
    description: desc,
    amount: amt,
    people
  });

  saveState();
  renderSharedExpenses();
});

// ==========================
// BANK IMPORT
// ==========================
document.getElementById("connect-bank-btn").addEventListener("click", () => {
  const mockData = [
    {
      id: Date.now(),
      date: "2025-01-20",
      description: "Salary",
      amount: 15000,
      type: "credit",
      bank: "SBI"
    },
    {
      id: Date.now() + 1,
      date: "2025-01-22",
      description: "Online Food",
      amount: -600,
      type: "debit",
      bank: "HDFC"
    }
  ];

  state.bankTransactions.push(...mockData);
  saveState();
  renderBankTransactions();
});

function renderBankTransactions() {
  const tbody = document.getElementById("bank-transactions-body");
  tbody.innerHTML = "";

  state.bankTransactions.forEach(t => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${t.date}</td>
      <td>${t.description}</td>
      <td><strong>${t.amount < 0 ? "-" + formatINR(Math.abs(t.amount)) : "+" + formatINR(t.amount)}</strong></td>
      <td>${t.bank}</td>
      <td>${t.type}</td>
      <td><button class="btn btn--danger" onclick="deleteBankTransaction(${t.id})">Delete</button></td>
    `;
    tbody.appendChild(tr);
  });
}

function deleteBankTransaction(id) {
  state.bankTransactions = state.bankTransactions.filter(t => t.id !== id);
  saveState();
  renderBankTransactions();
}

// ==========================
// SETTINGS FORM
// ==========================
document.getElementById("budget-form").addEventListener("submit", (e) => {
  e.preventDefault();

  state.budget.monthly = parseFloat(document.getElementById("monthly-budget-input").value) || 0;
  state.budget.savingsGoal = parseFloat(document.getElementById("savings-goal-input").value) || 0;
  state.budget.currentSavings = parseFloat(document.getElementById("current-savings-input").value) || 0;

  saveState();
  renderDashboard();
  alert("Settings updated!");
});

// Initial render
renderDashboard();
renderExpensesView();
renderCategories();
renderSharedExpenses();
renderBankTransactions();

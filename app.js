
/* ==========================================
   OTC AI TRADE PRO
   JavaScript Engine 2.0
   SIMULATED DEMO - NO REAL TRADING
   ========================================== */

"use strict";

/* ---------- CONFIGURATION ---------- */

const CONFIG = {
  startingBalance: 10000,
  payoutRate: 0.85,
  priceUpdateMs: 1000,
  candleCount: 90
};

const ASSETS = [
  { symbol: "EUR/USD", name: "Euro / US Dollar", category: "forex", price: 1.08452, digits: 5, icon: "EU" },
  { symbol: "GBP/USD", name: "British Pound", category: "forex", price: 1.27185, digits: 5, icon: "GB" },
  { symbol: "USD/JPY", name: "US Dollar / Yen", category: "forex", price: 149.625, digits: 3, icon: "JP" },
  { symbol: "AUD/USD", name: "Australian Dollar", category: "forex", price: 0.65321, digits: 5, icon: "AU" },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", category: "forex", price: 1.36142, digits: 5, icon: "CA" },
  { symbol: "EUR/GBP", name: "Euro / Pound", category: "forex", price: 0.85214, digits: 5, icon: "EG" },
  { symbol: "EUR/USD OTC", name: "Euro / US Dollar OTC", category: "otc", price: 1.09215, digits: 5, icon: "EU" },
  { symbol: "GBP/USD OTC", name: "British Pound OTC", category: "otc", price: 1.27845, digits: 5, icon: "GB" },
  { symbol: "USD/JPY OTC", name: "US Dollar / Yen OTC", category: "otc", price: 149.845, digits: 3, icon: "JP" },
  { symbol: "AUD/USD OTC", name: "Australian Dollar OTC", category: "otc", price: 0.65925, digits: 5, icon: "AU" },
  { symbol: "BTC/USD", name: "Bitcoin", category: "crypto", price: 67520.45, digits: 2, icon: "BTC" },
  { symbol: "ETH/USD", name: "Ethereum", category: "crypto", price: 3520.25, digits: 2, icon: "ETH" },
  { symbol: "SOL/USD", name: "Solana", category: "crypto", price: 148.52, digits: 2, icon: "SOL" },
  { symbol: "GOLD", name: "Gold / US Dollar", category: "forex", price: 2342.65, digits: 2, icon: "AU" }
];

const $ = id => document.getElementById(id);

const state = {
  balance: CONFIG.startingBalance,
  selectedAsset: ASSETS[0],
  filter: "all",
  search: "",
  timeframe: "1m",
  chartType: "candles",
  chartGrid: true,
  autoScroll: true,
  crosshair: false,
  zoom: 1,
  lightTheme: false,
  activePage: "trading",
  activeBottomTab: "openTrades",
  direction: "buy",
  favorites: new Set(),
  indicators: { sma: false, ema: false },
  candles: [],
  trades: [],
  transactions: [],
  tradeId: 1,
  lastAnalysis: ""
};

/* ---------- HELPERS ---------- */

function formatPrice(asset, value) {
  return Number(value).toFixed(asset.digits);
}

function money(value) {
  return "$" + Number(value).toFixed(2);
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showMessage(message, type = "info") {
  const el = $("tradeMessage");
  if (!el) return;

  el.textContent = message;
  el.style.color =
    type === "success" ? "var(--green)" :
    type === "error" ? "var(--red)" :
    "var(--muted)";
}

function addTransaction(type, amount, description) {
  state.transactions.unshift({
    type,
    amount,
    description,
    time: new Date()
  });

  renderTransactions();
}

function getAsset(symbol) {
  return ASSETS.find(asset => asset.symbol === symbol);
}

/* ---------- CANDLE GENERATOR ---------- */

function createCandle(previousClose, asset) {
  const volatility = Math.max(previousClose * 0.00035, 0.00001);
  const open = previousClose;
  const close = open + randomBetween(-volatility, volatility);
  const high = Math.max(open, close) + randomBetween(0, volatility * 0.5);
  const low = Math.min(open, close) - randomBetween(0, volatility * 0.5);

  return {
    open,
    close,
    high,
    low,
    time: Date.now()
  };
}

function initializeCandles(asset) {
  state.candles = [];

  let price = asset.price;

  for (let i = 0; i < CONFIG.candleCount; i++) {
    const candle = createCandle(price, asset);
    state.candles.push(candle);
    price = candle.close;
  }

  asset.price = price;
}

function updateCandle() {
  const asset = state.selectedAsset;
  const volatility = Math.max(asset.price * 0.00025, 0.00001);
  const movement = randomBetween(-volatility, volatility);

  asset.price += movement;

  const last = state.candles[state.candles.length - 1];

  last.close = asset.price;
  last.high = Math.max(last.high, asset.price);
  last.low = Math.min(last.low, asset.price);

  if (Date.now() - last.time > getTimeframeMs()) {
    state.candles.push(createCandle(asset.price, asset));

    if (state.candles.length > 180) {
      state.candles.shift();
    }
  }
}

function getTimeframeMs() {
  const values = {
    "1m": 60000,
    "5m": 300000,
    "15m": 900000,
    "30m": 1800000,
    "1h": 3600000,
    "4h": 14400000
  };

  return values[state.timeframe] || 60000;
}

/* ---------- MARKET LIST ---------- */

function renderAssets() {
  const container = $("assetList");
  if (!container) return;

  const filtered = ASSETS.filter(asset => {
    const matchesCategory =
      state.filter === "all" ||
      asset.category === state.filter;

    const matchesSearch =
      asset.symbol.toLowerCase().includes(state.search) ||
      asset.name.toLowerCase().includes(state.search);

    return matchesCategory && matchesSearch;
  });

  container.innerHTML = "";

  filtered.forEach(asset => {
    const row = document.createElement("button");
    row.className = "asset-row" +
      (asset.symbol === state.selectedAsset.symbol ? " selected" : "");

    row.dataset.asset = asset.symbol;

    const change = asset.change || 0;

    row.innerHTML = `
      <span class="asset-symbol">${safeText(asset.icon)}</span>
      <span class="asset-info">
        <b>${safeText(asset.symbol)}</b>
        <small>${safeText(asset.name)}</small>
      </span>
      <span class="asset-price">
        ${formatPrice(asset, asset.price)}
        <small class="${change >= 0 ? "positive" : "negative"}">
          ${change >= 0 ? "+" : ""}${change.toFixed(2)}%
        </small>
      </span>
    `;

    row.addEventListener("click", () => selectAsset(asset));
    container.appendChild(row);
  });

  if (!filtered.length) {
    container.innerHTML = '<div class="empty-state">No matching markets found</div>';
  }
}

function selectAsset(asset) {
  state.selectedAsset = asset;
  initializeCandles(asset);
  updateAssetHeader();
  renderAssets();
  drawChart();
  showMessage("Selected " + asset.symbol + " — simulated market.");
}

function updateAssetHeader() {
  const asset = state.selectedAsset;

  if ($("assetName")) $("assetName").textContent = asset.symbol;
  if ($("currentPrice")) $("currentPrice").textContent = formatPrice(asset, asset.price);
  if ($("chartAssetLabel")) $("chartAssetLabel").textContent = asset.symbol;
  if ($("chartPriceLabel")) $("chartPriceLabel").textContent = formatPrice(asset, asset.price);

  if ($("priceChange")) {
    const first = state.candles[0]?.open || asset.price;
    const change = ((asset.price - first) / first) * 100;

    $("priceChange").textContent =
      (change >= 0 ? "+" : "") + change.toFixed(3) + "%";

    $("priceChange").className = change >= 0 ? "positive" : "negative";
  }

  const icon = document.querySelector(".large-asset-icon");
  if (icon) icon.textContent = asset.icon;
}

/* ---------- CHART ENGINE ---------- */

function movingAverage(values, period) {
  return values.map((_, index) => {
    if (index < period - 1) return null;

    const slice = values.slice(index - period + 1, index + 1);
    return slice.reduce((sum, value) => sum + value, 0) / period;
  });
}

function drawChart() {
  const canvas = $("priceChart");
  if (!canvas) return;

  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const ratio = window.devicePixelRatio || 1;
  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;

  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const width = rect.width;
  const height = rect.height;

  ctx.clearRect(0, 0, width, height);

  const candles = state.candles;
  if (!candles.length) return;

  const visibleCount = Math.max(
    15,
    Math.floor(candles.length / state.zoom)
  );

  const data = candles.slice(-visibleCount);

  const values = data.flatMap(c => [c.high, c.low]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  const left = 12;
  const right = 66;
  const top = 38;
  const bottom = 28;

  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const y = value =>
    top + ((max - value) / range) * chartHeight;

  if (state.chartGrid) {
    ctx.strokeStyle = "rgba(130,155,180,.13)";
    ctx.lineWidth = 1;

    for (let i = 0; i <= 5; i++) {
      const yy = top + chartHeight * i / 5;
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(width - right, yy);
      ctx.stroke();
    }
  }

  const slot = chartWidth / data.length;
  const candleWidth = Math.max(2, Math.min(12, slot * 0.62));

  if (state.chartType === "line") {
    ctx.beginPath();
    ctx.strokeStyle = "#36b9ff";
    ctx.lineWidth = 2;

    data.forEach((candle, i) => {
      const x = left + i * slot + slot / 2;
      const yy = y(candle.close);

      if (i === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    });

    ctx.stroke();
  } else {
    data.forEach((candle, i) => {
      const x = left + i * slot + slot / 2;
      const rising = candle.close >= candle.open;
      const color = rising ? "#00d99a" : "#ff536b";

      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.moveTo(x, y(candle.high));
      ctx.lineTo(x, y(candle.low));
      ctx.stroke();

      if (state.chartType === "bars") {
        ctx.beginPath();
        ctx.moveTo(x - candleWidth / 2, y(candle.open));
        ctx.lineTo(x, y(candle.open));
        ctx.moveTo(x, y(candle.close));
        ctx.lineTo(x + candleWidth / 2, y(candle.close));
        ctx.stroke();
      } else {
        const candleTop = y(Math.max(candle.open, candle.close));
        const candleBottom = y(Math.min(candle.open, candle.close));

        ctx.fillRect(
          x - candleWidth / 2,
          candleTop,
          candleWidth,
          Math.max(1, candleBottom - candleTop)
        );
      }
    });
  }

  const closes = data.map(c => c.close);

  function drawAverage(period, color) {
    const average = movingAverage(closes, period);

    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    let started = false;

    average.forEach((value, i) => {
      if (value === null) return;

      const x = left + i * slot + slot / 2;
      const yy = y(value);

      if (!started) {
        ctx.moveTo(x, yy);
        started = true;
      } else {
        ctx.lineTo(x, yy);
      }
    });

    if (started) ctx.stroke();
  }

  if (state.indicators.sma) drawAverage(14, "#eab968");
  if (state.indicators.ema) drawAverage(9, "#b48cff");

  const current = data[data.length - 1].close;
  const currentY = y(current);

  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(0,217,154,.55)";
  ctx.beginPath();
  ctx.moveTo(left, currentY);
  ctx.lineTo(width - right, currentY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#00d99a";
  ctx.fillRect(width - right + 5, currentY - 9, right - 10, 18);

  ctx.fillStyle = "#061b14";
  ctx.font = "bold 10px Arial";
  ctx.fillText(
    formatPrice(state.selectedAsset, current),
    width - right + 9,
    currentY + 4
  );

  ctx.fillStyle = "#8796aa";
  ctx.font = "10px Arial";

  for (let i = 0; i <= 5; i++) {
    const value = max - range * i / 5;
    ctx.fillText(
      formatPrice(state.selectedAsset, value),
      width - right + 5,
      top + chartHeight * i / 5 + 4
    );
  }
}

/* ---------- DEMO BALANCE ---------- */

function updateBalances() {
  if ($("balance")) $("balance").textContent = money(state.balance);
  if ($("walletBalance")) $("walletBalance").textContent = money(state.balance);
  if ($("availableBalance")) $("availableBalance").textContent = money(state.balance);

  const investment = Number($("investment")?.value || 0);
  const profit = investment * CONFIG.payoutRate;

  if ($("payout")) $("payout").textContent = CONFIG.payoutRate * 100 + "%";
  if ($("potentialProfit")) $("potentialProfit").textContent = money(profit);
}

/* ---------- TRADING ---------- */

function getExpirySeconds() {
  const value = $("expiry")?.value || "60";
  return Math.max(5, Number(value) || 60);
}

function placeTrade(direction) {
  const investment = Number($("investment")?.value);
  const expiry = getExpirySeconds();

  if (!Number.isFinite(investment) || investment <= 0) {
    showMessage("Enter a valid investment amount.", "error");
    return;
  }

  if (investment > state.balance) {
    showMessage("Insufficient demo balance.", "error");
    return;
  }

  if ($("confirmTrade")?.checked) {
    const confirmed = window.confirm(
      "Confirm simulated " + direction.toUpperCase() +
      " trade of " + money(investment) +
      " on " + state.selectedAsset.symbol + "?"
    );

    if (!confirmed) return;
  }

  const trade = {
    id: state.tradeId++,
    asset: state.selectedAsset.symbol,
    direction,
    investment,
    entryPrice: state.selectedAsset.price,
    expiry,
    endTime: Date.now() + expiry * 1000,
    status: "open",
    result: null
  };

  state.balance -= investment;
  state.trades.unshift(trade);

  addTransaction("stake", -investment, "Demo trade #" + trade.id);
  updateBalances();
  renderTrades();
  showMessage("Demo trade #" + trade.id + " opened successfully.", "success");

  const timer = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((trade.endTime - Date.now()) / 1000));

    const timerEl = document.querySelector(`[data-timer="${trade.id}"]`);
    if (timerEl) timerEl.textContent = remaining + "s";

    if (remaining <= 0) {
      clearInterval(timer);
      settleTrade(trade);
    }
  }, 250);

  trade.timer = timer;
}

function settleTrade(trade) {
  if (trade.status !== "open") return;

  const asset = getAsset(trade.asset);
  const exitPrice = asset ? asset.price : trade.entryPrice;

  let result;

  if (Math.abs(exitPrice - trade.entryPrice) < Number.EPSILON) {
    result = "draw";
    state.balance += trade.investment;
  } else if (
    (trade.direction === "buy" && exitPrice > trade.entryPrice) ||
    (trade.direction === "sell" && exitPrice < trade.entryPrice)
  ) {
    result = "win";
    state.balance += trade.investment * (1 + CONFIG.payoutRate);
  } else {
    result = "loss";
  }

  trade.status = "closed";
  trade.result = result;
  trade.exitPrice = exitPrice;
  trade.closedAt = new Date();

  const profit =
    result === "win" ? trade.investment * CONFIG.payoutRate :
    result === "draw" ? 0 :
    -trade.investment;

  trade.profit = profit;

  if (result === "win") {
    addTransaction("win", trade.investment * (1 + CONFIG.payoutRate), "Demo trade #" + trade.id + " won");
  } else if (result === "draw") {
    addTransaction("refund", trade.investment, "Demo trade #" + trade.id + " refunded");
  }

  updateBalances();
  renderTrades();
  renderAnalytics();

  showMessage(
    "Trade #" + trade.id + " " + result.toUpperCase() +
    " — " + money(profit),
    result === "win" ? "success" : result === "loss" ? "error" : "info"
  );

  renderHistory();
}

function renderTrades() {
  const open = state.trades.filter(t => t.status === "open");
  const closed = state.trades.filter(t => t.status === "closed");

  if ($("openTrades")) {
    $("openTrades").innerHTML = open.length
      ? open.map(t => `
        <div class="trade-summary">
          <div>
            <b>${safeText(t.asset)} · ${t.direction.toUpperCase()}</b>
            <span>${money(t.investment)} stake</span>
          </div>
          <div>
            <b data-timer="${t.id}">${Math.max(0, Math.ceil((t.endTime - Date.now()) / 1000))}s</b>
            <span>${formatPrice(getAsset(t.asset), t.entryPrice)} entry</span>
          </div>
        </div>
      `).join("")
      : '<div class="empty-state">No open demo trades</div>';
  }

  if ($("tradeHistory")) {
    $("tradeHistory").innerHTML = closed.length
      ? closed.slice(0, 20).map(t => `
        <div class="trade-summary">
          <div>
            <b>${safeText(t.asset)} · ${t.direction.toUpperCase()}</b>
            <span>${money(t.investment)} stake</span>
          </div>
          <div>
            <b class="${t.result === "win" ? "positive" : t.result === "loss" ? "negative" : ""}">
              ${t.result.toUpperCase()} ${money(t.profit)}
            </b>
            <span>${formatPrice(getAsset(t.asset), t.exitPrice)}</span>
          </div>
        </div>
      `).join("")
      : '<div class="empty-state">No completed trades yet</div>';
  }

  if ($("orders")) {
    $("orders").innerHTML = state.trades.length
      ? state.trades.slice(0, 20).map(t => `
        <div class="trade-summary">
          <div>
            <b>Order #${t.id} · ${safeText(t.asset)}</b>
            <span>${t.direction.toUpperCase()}</span>
          </div>
          <div><b>${t.status.toUpperCase()}</b></div>
        </div>
      `).join("")
      : '<div class="empty-state">No orders yet</div>';
  }
}

function renderHistory() {
  if (!$("fullHistory")) return;

  const closed = state.trades.filter(t => t.status === "closed");

  $("fullHistory").innerHTML = closed.length
    ? closed.map(t => `
      <div class="trade-summary panel" style="padding:14px;margin-bottom:8px">
        <div>
          <b>${safeText(t.asset)} · ${t.direction.toUpperCase()}</b>
          <span>Entry: ${formatPrice(getAsset(t.asset), t.entryPrice)}</span>
        </div>
        <div>
          <b class="${t.result === "win" ? "positive" : t.result === "loss" ? "negative" : ""}">
            ${t.result.toUpperCase()} ${money(t.profit)}
          </b>
          <span>Exit: ${formatPrice(getAsset(t.asset), t.exitPrice)}</span>
        </div>
      </div>
    `).join("")
    : '<div class="empty-state">Your demo trade history will appear here.</div>';
}

/* ---------- TRANSACTIONS ---------- */

function renderTransactions() {
  if (!$("walletTransactions")) return;

  $("walletTransactions").innerHTML = state.transactions.length
    ? state.transactions.slice(0, 30).map(tx => `
      <div class="trade-summary">
        <div>
          <b>${safeText(tx.description)}</b>
          <span>${tx.time.toLocaleTimeString()}</span>
        </div>
        <b class="${tx.amount >= 0 ? "positive" : "negative"}">
          ${tx.amount >= 0 ? "+" : ""}${money(tx.amount)}
        </b>
      </div>
    `).join("")
    : '<div class="empty-state">No demo wallet transactions yet.</div>';
}

/* ---------- ANALYTICS ---------- */

function renderAnalytics() {
  const closed = state.trades.filter(t => t.status === "closed");
  const wins = closed.filter(t => t.result === "win").length;
  const losses = closed.filter(t => t.result === "loss").length;
  const total = closed.length;
  const winRate = total ? (wins / total) * 100 : 0;

  if ($("totalTrades")) $("totalTrades").textContent = total;
  if ($("winningTrades")) $("winningTrades").textContent = wins;
  if ($("losingTrades")) $("losingTrades").textContent = losses;
  if ($("winRate")) $("winRate").textContent = winRate.toFixed(1) + "%";

  if ($("analyticsSummary")) {
    $("analyticsSummary").textContent =
      "Demo results: " + total + " completed trades, " +
      wins + " wins, " + losses + " losses. " +
      "Win rate: " + winRate.toFixed(1) +
      "%. These statistics are generated from this browser session only.";
  }
}

/* ---------- EDUCATIONAL MARKET ANALYSIS ---------- */

function runAnalysis() {
  const candles = state.candles;
  if (candles.length < 15) return;

  const recent = candles.slice(-15);
  const first = recent[0].open;
  const last = recent[recent.length - 1].close;
  const highest = Math.max(...recent.map(c => c.high));
  const lowest = Math.min(...recent.map(c => c.low));

  const direction = last > first ? "bullish" : "bearish";
  const change = ((last - first) / first) * 100;

  const previous = candles.slice(-30, -15);
  const previousHigh = previous.length ? Math.max(...previous.map(c => c.high)) : highest;
  const previousLow = previous.length ? Math.min(...previous.map(c => c.low)) : lowest;

  let structure = "Consolidating structure";

  if (highest > previousHigh && last > previousHigh) {
    structure = "Possible bullish structure break in the simulated candles";
  } else if (lowest < previousLow && last < previousLow) {
    structure = "Possible bearish structure break in the simulated candles";
  } else if (highest > previousHigh && last < previousHigh) {
    structure = "Possible liquidity sweep above the previous simulated high";
  } else if (lowest < previousLow && last > previousLow) {
    structure = "Possible liquidity sweep below the previous simulated low";
  }

  const output = `
    <div class="secondary-card panel">
      <h3>${safeText(state.selectedAsset.symbol)} — Educational Structure Review</h3>
      <p><b>Short-term direction:</b> ${direction}</p>
      <p><b>15-candle movement:</b> ${change.toFixed(3)}%</p>
      <p><b>Recent high:</b> ${formatPrice(state.selectedAsset, highest)}</p>
      <p><b>Recent low:</b> ${formatPrice(state.selectedAsset, lowest)}</p>
      <p><b>Structure observation:</b> ${safeText(structure)}</p>
      <p><b>ICT/SMC learning note:</b> Observe swing highs and lows, liquidity, displacement and possible market structure shifts. Confirm concepts with additional price action before drawing conclusions.</p>
      <p style="color:var(--gold)">This is a rule-based educational demonstration using generated demo prices, not an AI prediction or trading signal.</p>
    </div>
  `;

  if ($("aiStructure")) $("aiStructure").innerHTML = output;
  state.lastAnalysis = structure;
}

/* ---------- NAVIGATION ---------- */

function navigate(page) {
  state.activePage = page;

  const pages = {
    trading: "tradingPage",
    analytics: "analyticsPage",
    ai: "aiPage",
    history: "historyPage",
    wallet: "walletPage"
  };

  Object.entries(pages).forEach(([key, id]) => {
    const element = $(id);
    if (element) element.classList.toggle("hidden", key !== page);
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  if (page === "analytics") renderAnalytics();
  if (page === "history") renderHistory();
  if (page === "wallet") {
    updateBalances();
    renderTransactions();
  }

  if (page === "trading") {
    setTimeout(drawChart, 50);
  }
}

/* ---------- MODALS ---------- */

function openModal(id) {
  const modal = $(id);
  if (modal) modal.classList.remove("hidden");
}

function closeModal(element) {
  const modal = element.closest(".modal-backdrop");
  if (modal) modal.classList.add("hidden");
}

/* ---------- BOTTOM TABS ---------- */

function setBottomTab(tab) {
  state.activeBottomTab = tab;

  document.querySelectorAll(".bottom-tab").forEach(button => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });

  ["openTrades", "tradeHistory", "orders"].forEach(id => {
    const element = $(id);
    if (element) element.classList.toggle("hidden", id !== tab);
  });
}

/* ---------- SETTINGS AND CHART CONTROLS ---------- */

function toggleTheme() {
  state.lightTheme = !state.lightTheme;
  document.body.classList.toggle("light-theme", state.lightTheme);
  if ($("themeSelect")) $("themeSelect").value = state.lightTheme ? "light" : "dark";
  drawChart();
}

function updateChartType() {
  const value = $("chartType")?.value;
  if (value) state.chartType = value;
  drawChart();
}

function updateTimeframe() {
  const value = $("timeframe")?.value;
  if (value) state.timeframe = value;
  initializeCandles(state.selectedAsset);
  drawChart();
}

function toggleGrid() {
  state.chartGrid = !state.chartGrid;

  const container = $("chartContainer");
  if (container) container.classList.toggle("grid-off", !state.chartGrid);

  drawChart();
}

function toggleCrosshair() {
  state.crosshair = !state.crosshair;

  const canvas = $("priceChart");
  if (canvas) canvas.style.cursor = state.crosshair ? "crosshair" : "default";
}

function toggleFullscreen() {
  const container = $("chartContainer");
  if (!container) return;

  if (!document.fullscreenElement && container.requestFullscreen) {
    container.requestFullscreen().catch(() => {
      showMessage("Fullscreen is not available in this browser.");
    });
  } else if (document.exitFullscreen) {
    document.exitFullscreen();
  }
}

function changeZoom(amount) {
  state.zoom = Math.max(0.5, Math.min(3, state.zoom + amount));
  drawChart();
}

/* ---------- EVENTS ---------- */

function setupEvents() {
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => navigate(button.dataset.page));
  });

  document.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;

      document.querySelectorAll("[data-filter]").forEach(item => {
        item.classList.toggle("selected", item === button);
      });

      renderAssets();
    });
  });

  if ($("assetSearch")) {
    $("assetSearch").addEventListener("input", event => {
      state.search = event.target.value.toLowerCase().trim();
      renderAssets();
    });
  }

  if ($("investment")) {
    $("investment").addEventListener("input", updateBalances);
  }

  document.querySelectorAll("[data-amount]").forEach(button => {
    button.addEventListener("click", () => {
      if ($("investment")) {
        $("investment").value = button.dataset.amount;
        updateBalances();
      }
    });
  });

  if ($("buyBtn")) $("buyBtn").addEventListener("click", () => placeTrade("buy"));
  if ($("sellBtn")) $("sellBtn").addEventListener("click", () => placeTrade("sell"));

  if ($("timeframe")) $("timeframe").addEventListener("change", updateTimeframe);
  if ($("chartType")) $("chartType").addEventListener("change", updateChartType);

  if ($("indicatorsBtn")) {
    $("indicatorsBtn").addEventListener("click", () => {
      $("indicatorPanel")?.classList.toggle("hidden");
    });
  }

  if ($("drawingBtn")) {
    $("drawingBtn").addEventListener("click", () => {
      $("drawingPanel")?.classList.toggle("hidden");
    });
  }

  if ($("applyIndicators")) {
    $("applyIndicators").addEventListener("click", () => {
      state.indicators.sma = Boolean($("smaIndicator")?.checked);
      state.indicators.ema = Boolean($("emaIndicator")?.checked);
      drawChart();
      $("indicatorPanel")?.classList.add("hidden");
      showMessage("Chart indicators updated.", "success");
    });
  }

  document.querySelectorAll("[data-drawing]").forEach(button => {
    button.addEventListener("click", () => {
      const tool = button.dataset.drawing;
      const canvas = $("priceChart");

      if (canvas) {
        canvas.style.cursor = tool === "crosshair" ? "crosshair" : "default";
      }

      showMessage(tool + " drawing tool selected. Visual demo only.");
    });
  });

  document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => closeModal(button));
  });

  document.querySelectorAll(".bottom-tab").forEach(button => {
    button.addEventListener("click", () => setBottomTab(button.dataset.tab));
  });

  if ($("themeBtn")) $("themeBtn").addEventListener("click", toggleTheme);
  if ($("themeSelect")) {
    $("themeSelect").addEventListener("change", event => {
      state.lightTheme = event.target.value === "light";
      document.body.classList.toggle("light-theme", state.lightTheme);
      drawChart();
    });
  }

  if ($("settingsBtn")) $("settingsBtn").addEventListener("click", () => openModal("settingsModal"));
  if ($("notificationBtn")) $("notificationBtn").addEventListener("click", () => openModal("notificationModal"));
  if ($("profileBtn")) $("profileBtn").addEventListener("click", () => openModal("profileModal"));

  if ($("crosshairBtn")) $("crosshairBtn").addEventListener("click", toggleCrosshair);
  if ($("fullscreenBtn")) $("fullscreenBtn").addEventListener("click", toggleFullscreen);

  if ($("gridBtn")) $("gridBtn").addEventListener("click", toggleGrid);
  if ($("zoomIn")) $("zoomIn").addEventListener("click", () => changeZoom(0.25));
  if ($("zoomOut")) $("zoomOut").addEventListener("click", () => changeZoom(-0.25));

  if ($("resetChart")) {
    $("resetChart").addEventListener("click", () => {
      state.zoom = 1;
      drawChart();
    });
  }

  if ($("autoScrollBtn")) {
    $("autoScrollBtn").addEventListener("click", () => {
      state.autoScroll = !state.autoScroll;
      showMessage("Auto-scroll " + (state.autoScroll ? "enabled" : "disabled"));
    });
  }

  if ($("watchlistBtn")) {
    $("watchlistBtn").addEventListener("click", () => {
      const symbol = state.selectedAsset.symbol;

      if (state.favorites.has(symbol)) {
        state.favorites.delete(symbol);
        showMessage(symbol + " removed from favorites.");
      } else {
        state.favorites.add(symbol);
        showMessage(symbol + " added to favorites.", "success");
      }
    });
  }

  if ($("runAnalysis")) {
    $("runAnalysis").addEventListener("click", runAnalysis);
  }

  if ($("resetBalance")) {
    $("resetBalance").addEventListener("click", () => {
      const open = state.trades.some(t => t.status === "open");

      if (open) {
        alert("Wait until all open demo trades have settled before resetting.");
        return;
      }

      if (!confirm("Reset demo balance to " + money(CONFIG.startingBalance) + "?")) return;

      state.balance = CONFIG.startingBalance;
      state.trades = [];
      state.transactions = [];

      updateBalances();
      renderTrades();
      renderAnalytics();
      renderHistory();
      renderTransactions();

      showMessage("Demo account reset successfully.", "success");
    });
  }

  document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) backdrop.classList.add("hidden");
    });
  });

  window.addEventListener("resize", drawChart);
}

/* ---------- MAIN SIMULATION LOOP ---------- */

function marketTick() {
  ASSETS.forEach(asset => {
    const volatility = Math.max(asset.price * 0.00012, 0.00001);
    const previous = asset.price;

    asset.price += randomBetween(-volatility, volatility);
    asset.change = ((asset.price - previous) / previous) * 100;
  });

  updateCandle();
  updateAssetHeader();
  updateBalances();
  renderAssets();

  if (state.activePage === "trading") drawChart();
}

/* ---------- INITIALIZATION ---------- */

function initializeApp() {
  initializeCandles(state.selectedAsset);

  setupEvents();

  updateAssetHeader();
  renderAssets();
  updateBalances();
  renderTrades();
  renderAnalytics();
  renderHistory();
  renderTransactions();

  navigate("trading");
  setBottomTab("openTrades");

  if ($("payout")) $("payout").textContent = "85%";

  showMessage("Demo terminal ready. Prices are simulated.");

  setInterval(marketTick, CONFIG.priceUpdateMs);
}

document.addEventListener("DOMContentLoaded", initializeApp);

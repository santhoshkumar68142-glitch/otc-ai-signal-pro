
"use strict";

// OTC AI TRADE PRO
// Educational simulated demo only. No real-money execution.

const $ = (id) => document.getElementById(id);

let balance = 10000;
let currentPrice = 1.08450;
let previousPrice = currentPrice;
let chartPoints = [];
let activeTrades = [];
let history = [];
let chartZoom = 1;
let priceTimer = null;

const payoutRate = 0.85;

const assets = {
  "EUR/USD OTC": 1.08450,
  "GBP/USD OTC": 1.27120,
  "USD/JPY OTC": 149.250,
  "AUD/USD OTC": 0.65420,
  "BTC/USD DEMO": 67500,
  "GOLD DEMO": 2650
};

function formatMoney(value) {
  return "$" + Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function getAsset() {
  return $("assetSelect").value;
}

function updateBalance() {
  $("balance").textContent = formatMoney(balance);
}

function updateAsset() {
  const asset = getAsset();
  currentPrice = assets[asset];
  previousPrice = currentPrice;
  chartPoints = [];

  for (let i = 0; i < 45; i++) {
    currentPrice += (Math.random() - 0.5) * currentPrice * 0.0005;
    chartPoints.push(currentPrice);
  }

  $("assetName").textContent = asset;
  drawChart();
}

function generatePrice() {
  previousPrice = currentPrice;

  const asset = getAsset();
  const volatility = asset.includes("BTC") ? 0.002 :
    asset.includes("GOLD") ? 0.0008 : 0.0004;

  currentPrice += (Math.random() - 0.5) * currentPrice * volatility;

  chartPoints.push(currentPrice);

  if (chartPoints.length > 120) {
    chartPoints.shift();
  }

  drawChart();
  updateActiveTradePrices();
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
  ctx.scale(ratio, ratio);

  const width = rect.width;
  const height = rect.height;

  ctx.clearRect(0, 0, width, height);

  if (chartPoints.length < 2) return;

  const visibleCount = Math.max(
    10,
    Math.floor(chartPoints.length / chartZoom)
  );

  const points = chartPoints.slice(-visibleCount);

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || currentPrice * 0.001;

  const padding = 25;
  const chartHeight = height - padding * 2;

  const coords = points.map((price, index) => ({
    x: (index / (points.length - 1)) * width,
    y: padding + ((max - price) / range) * chartHeight
  }));

  // Chart area gradient
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "rgba(0,230,160,0.18)");
  gradient.addColorStop(1, "rgba(0,230,160,0)");

  ctx.beginPath();
  coords.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });

  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Price line
  ctx.beginPath();
  coords.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });

  const isUp = currentPrice >= previousPrice;
  ctx.strokeStyle = isUp ? "#00e6a0" : "#ff526d";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Current price label
  const last = coords[coords.length - 1];

  ctx.beginPath();
  ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = isUp ? "#00e6a0" : "#ff526d";
  ctx.fill();
}

function updateActiveTradePrices() {
  activeTrades.forEach((trade) => {
    trade.currentPrice = currentPrice;
  });
}

function placeTrade(direction) {
  const amount = Number($("investment").value);
  const expiry = Number($("expiry").value);

  if (!Number.isFinite(amount) || amount <= 0) {
    $("tradeMessage").textContent = "Enter a valid investment amount.";
    return;
  }

  if (amount > balance) {
    $("tradeMessage").textContent = "Insufficient virtual demo balance.";
    return;
  }

  if (amount > 10000) {
    $("tradeMessage").textContent = "Maximum demo investment is $10,000.";
    return;
  }

  const trade = {
    id: Date.now() + Math.random(),
    asset: getAsset(),
    direction,
    amount,
    entryPrice: currentPrice,
    currentPrice,
    expiry,
    remaining: expiry,
    status: "OPEN"
  };

  balance -= amount;
  updateBalance();

  activeTrades.push(trade);

  $("tradeMessage").textContent =
    `${direction} demo trade opened. Expiry: ${expiry} seconds.`;

  renderHistory();

  trade.timer = setInterval(() => {
    trade.remaining--;

    if (trade.remaining <= 0) {
      settleTrade(trade);
    } else if (activeTrades.includes(trade)) {
      $("tradeMessage").textContent =
        `${trade.asset}: ${trade.direction} · ${trade.remaining}s remaining`;
    }
  }, 1000);
}

function settleTrade(trade) {
  clearInterval(trade.timer);

  const index = activeTrades.indexOf(trade);
  if (index === -1) return;

  activeTrades.splice(index, 1);

  const difference = trade.currentPrice - trade.entryPrice;

  let result = "DRAW";

  if (difference > 0 && trade.direction === "BUY") {
    result = "WIN";
  } else if (difference < 0 && trade.direction === "SELL") {
    result = "WIN";
  } else if (difference !== 0) {
    result = "LOSS";
  }

  let profit = 0;

  if (result === "WIN") {
    profit = trade.amount * payoutRate;
    balance += trade.amount + profit;
  } else if (result === "DRAW") {
    balance += trade.amount;
  } else {
    profit = -trade.amount;
  }

  history.unshift({
    asset: trade.asset,
    direction: trade.direction,
    result,
    amount: trade.amount,
    profit,
    entryPrice: trade.entryPrice,
    exitPrice: trade.currentPrice,
    time: new Date().toLocaleTimeString()
  });

  if (history.length > 30) {
    history.pop();
  }

  updateBalance();
  renderHistory();

  $("tradeMessage").textContent =
    `${result}: ${trade.asset} · ${formatMoney(profit)}`;
}

function renderHistory() {
  const container = $("historyList");

  if (history.length === 0 && activeTrades.length === 0) {
    container.innerHTML = '<p class="muted">No demo trades yet.</p>';
    return;
  }

  const openHTML = activeTrades.map((trade) => `
    <div class="history-item">
      <span>
        ${trade.asset}<br>
        <small class="muted">${trade.direction} · ${trade.remaining}s left</small>
      </span>
      <strong class="green-text">OPEN</strong>
    </div>
  `).join("");

  const historyHTML = history.map((trade) => `
    <div class="history-item">
      <span>
        ${trade.asset}<br>
        <small class="muted">
          ${trade.direction} · ${trade.time}
        </small>
      </span>
      <span>
        <strong class="${trade.result === "WIN" ? "history-win" :
          trade.result === "LOSS" ? "history-loss" : ""}">
          ${trade.result}
        </strong><br>
        <small>${formatMoney(trade.profit)}</small>
      </span>
    </div>
  `).join("");

  container.innerHTML = openHTML + historyHTML;
}

function enterTerminal() {
  $("welcomeScreen").classList.add("hidden");
  $("terminal").classList.remove("hidden");

  updateAsset();

  if (!priceTimer) {
    priceTimer = setInterval(generatePrice, 1000);
  }

  setTimeout(drawChart, 100);
}

function toggleTheme() {
  document.body.classList.toggle("light-theme");
  setTimeout(drawChart, 50);
}

// Button events
$("enterBtn").addEventListener("click", enterTerminal);

$("buyBtn").addEventListener("click", () => {
  placeTrade("BUY");
});

$("sellBtn").addEventListener("click", () => {
  placeTrade("SELL");
});

$("assetSelect").addEventListener("change", updateAsset);

$("themeBtn").addEventListener("click", toggleTheme);

$("zoomIn").addEventListener("click", () => {
  chartZoom = Math.min(chartZoom * 1.4, 5);
  drawChart();
});

$("zoomOut").addEventListener("click", () => {
  chartZoom = Math.max(chartZoom / 1.4, 1);
  drawChart();
});

$("resetChart").addEventListener("click", () => {
  chartZoom = 1;
  drawChart();
});

$("timeframe").addEventListener("change", () => {
  $("tradeMessage").textContent =
    "Chart display setting changed. Prices remain simulated.";
});

$("investment").addEventListener("input", () => {
  const amount = Number($("investment").value);

  $("payout").textContent = "85%";

  if (amount > balance) {
    $("tradeMessage").textContent =
      "Investment is above your available demo balance.";
  }
});

window.addEventListener("resize", drawChart);

// Initialize demo
updateBalance();
updateAsset();
renderHistory();


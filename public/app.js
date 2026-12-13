const API_BASE = "window.location.origin";
const WS_PROTOCOL = windows.location.protocol === "https:" ? "wss:" : "ws:";
    const WS_URL = `${WS_PROTOCOL}//${window.location.host}/ws`;

    let allReadings = [];

    const STATUS_STYLES = {
      safe:    { icon: "safe_icon.png",    color: "green",  label: "Safe to skate" },
      caution: { icon: "caution_icon.png", color: "yellow", label: "Exercise caution" },
      danger:  { icon: "danger_icon.png",  color: "red",    label: "Unsafe to skate" }
    };

    const SECTION_COLORS = {
      north: "#2563eb",
      pretoria: "#16a34a",
      lansdowne: "#d97706"
    };
    const latestSectionTimestamps = {
  north: null,
  pretoria: null,
  lansdowne: null
};

const SIX_MINUTES_SEC = 6 * 60; // 360 seconds

// --- Appends or updates the device health notice on a card ---
function appendDeviceHealthNotice(sectionId) {
  const card = document.getElementById(sectionId);
  if (!card) return;

  // Remove any existing health notice before appending the updated one
  const existingNotice = card.querySelector(".device-health");
  if (existingNotice) existingNotice.remove();

  const notice = document.createElement("p");
  const lastTs = latestSectionTimestamps[sectionId];
  const nowSec = Math.floor(Date.now() / 1000);

  if (!lastTs || (nowSec - lastTs) > SIX_MINUTES_SEC) {
    notice.className = "device-health offline";
    notice.textContent = "Device Health: Connection error: this device may be under maintenance.";
  } else {
    notice.className = "device-health healthy";
    notice.textContent = "Device Health: Operating normally.";
  }

  card.appendChild(notice);
}

    // --- 1. Parse Cosmos DB Document ---
    function parseSensorItem(item) {
      const loc = String(item.location || "").toLowerCase();
      let sectionId = null;
      if (loc.includes("north")) sectionId = "north";
      else if (loc.includes("pretoria")) sectionId = "pretoria";
      else if (loc.includes("lansdowne")) sectionId = "lansdowne";

      let statusKey = "caution";
      if (Number(item.Unsafe) === 1) statusKey = "danger";
      else if (Number(item.Caution) === 1) statusKey = "caution";
      else if (Number(item.Safe) === 1) statusKey = "safe";

      const dateObj = new Date((item._ts || Date.now() / 1000) * 1000);

      return {
        raw: item,
        sectionId,
        sectionTitle: sectionId ? sectionId.charAt(0).toUpperCase() + sectionId.slice(1) : item.location,
        statusKey,
        timeLabel: dateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        timestamp: item._ts || 0
      };
    }

    // --- 2. Populate Matching <article class="card"> ---
function updateSectionCard(rawItem) {
  const parsed = parseSensorItem(rawItem);
  if (!parsed.sectionId) return;

  const card = document.getElementById(parsed.sectionId);
  if (!card) return;

  // Record the newest timestamp seen for this device
  if (!latestSectionTimestamps[parsed.sectionId] || parsed.timestamp > latestSectionTimestamps[parsed.sectionId]) {
    latestSectionTimestamps[parsed.sectionId] = parsed.timestamp;
  }

  const badge = STATUS_STYLES[parsed.statusKey];

  card.innerHTML = `
    <div class="card-header">
      <h2>${parsed.sectionTitle}</h2>
      <img src="${badge.icon}" alt="${badge.label}" width="24" height="24"
           style="background-color: ${badge.color}; border-radius: 50%">
    </div>
    <p><strong>Status:</strong> ${badge.label}</p>
    <ul class="metrics-list">
      <li><strong>Average ice thickness:</strong> ${rawItem.AvgIceThickness ?? "N/A"} cm</li>
      <li><strong>Min/Max ice thickness:</strong> ${rawItem.MinIceThickness ?? "N/A"} – ${rawItem.MaxIceThickness ?? "N/A"} cm</li>
      <li><strong>Average surface temperature:</strong> ${rawItem.AvgSurfaceTemp ?? "N/A"} °C</li>
      <li><strong>Min/Max surface temperature:</strong> ${rawItem.MinSurfaceTemp ?? "N/A"} – ${rawItem.MaxSurfaceTemp ?? "N/A"} °C</li>
      <li><strong>Maximum snow accumulation:</strong> ${rawItem.MaxSnowThickness ?? "N/A"} cm</li>
      <li><strong>Average external temperature:</strong> ${rawItem.AvgAirTemp ?? "N/A"} °C</li>
      <li><strong>Reading count:</strong> ${rawItem.ReadingCount ?? "N/A"}</li>
    </ul>
    <small>Last updated: ${parsed.timeLabel}</small>
  `;

  // Append the device health notice to the card
  appendDeviceHealthNotice(parsed.sectionId);

  card.classList.add("flash");
  setTimeout(() => card.classList.remove("flash"), 1200);
}

// --- Continuously re-evaluate all 3 devices every 15 seconds ---
function checkAllDevicesHealth() {
  ["north", "pretoria", "lansdowne"].forEach(sectionId => {
    appendDeviceHealthNotice(sectionId);
  });
} 
    // --- 3. Native HTML5 Canvas Line Chart Renderer ---
    function drawTrendChart() {
      const canvas = document.getElementById("conditionsChart");
      const ctx = canvas.getContext("2d");
      const selectedMetric = document.getElementById("metricSelector").value;

      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width || 880;
      canvas.height = 300;

      const W = canvas.width;
      const H = canvas.height;
      const pad = { top: 20, right: 24, bottom: 36, left: 52 };
      const plotW = W - pad.left - pad.right;
      const plotH = H - pad.top - pad.bottom;

      ctx.clearRect(0, 0, W, H);

      const sorted = [...allReadings].sort((a, b) => (a._ts || 0) - (b._ts || 0));
      const labels = [];
      const series = { north: [], pretoria: [], lansdowne: [] };

      sorted.forEach(item => {
        const parsed = parseSensorItem(item);
        if (!parsed.sectionId) return;

        if (labels[labels.length - 1] !== parsed.timeLabel) {
          labels.push(parsed.timeLabel);
          series.north.push(null);
          series.pretoria.push(null);
          series.lansdowne.push(null);
        }
        const idx = labels.length - 1;
        const val = Number(item[selectedMetric]);
        series[parsed.sectionId][idx] = Number.isFinite(val) ? val : null;
      });

      const allVals = [...series.north, ...series.pretoria, ...series.lansdowne].filter(v => v !== null);

      if (allVals.length === 0) {
        ctx.fillStyle = "#6b7280";
        ctx.font = "14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("No telemetry readings available for the last hour yet.", W / 2, H / 2);
        return;
      }

      let minVal = Math.min(...allVals);
      let maxVal = Math.max(...allVals);
      if (minVal === maxVal) { minVal -= 1; maxVal += 1; }
      const range = maxVal - minVal;
      minVal -= range * 0.1;
      maxVal += range * 0.1;

      const xForIndex = (i) => pad.left + (labels.length === 1 ? plotW / 2 : (i / (labels.length - 1)) * plotW);
      const yForValue = (v) => pad.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;

      ctx.strokeStyle = "#e5e7eb";
      ctx.fillStyle = "#4b5563";
      ctx.font = "12px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      const gridSteps = 5;
      for (let i = 0; i <= gridSteps; i++) {
        const val = minVal + ((maxVal - minVal) * i) / gridSteps;
        const y = yForValue(val);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(W - pad.right, y);
        ctx.stroke();
        ctx.fillText(val.toFixed(1), pad.left - 8, y);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const labelStep = Math.max(1, Math.ceil(labels.length / 8));
      labels.forEach((lbl, i) => {
        if (i % labelStep === 0 || i === labels.length - 1) {
          ctx.fillText(lbl, xForIndex(i), pad.top + plotH + 10);
        }
      });

      Object.entries(series).forEach(([sectionId, values]) => {
        const color = SECTION_COLORS[sectionId];
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        let started = false;
        values.forEach((v, i) => {
          if (v === null) return;
          const x = xForIndex(i);
          const y = yForValue(v);
          if (!started) { ctx.moveTo(x, y); started = true; }
          else { ctx.lineTo(x, y); }
        });
        ctx.stroke();

        values.forEach((v, i) => {
          if (v === null) return;
          ctx.beginPath();
          ctx.arc(xForIndex(i), yForValue(v), 4, 0, Math.PI * 2);
          ctx.fill();
        });
      });
    }

    document.getElementById("metricSelector").addEventListener("change", drawTrendChart);
    window.addEventListener("resize", drawTrendChart);

    // --- 4. Fetch Last Hour Data on Initial Page Load ---
    async function loadLastHourTrends() {
      try {
        const response = await fetch(`${API_BASE}/api/last-hour`);
        const payload = await response.json();

        allReadings = (payload.items || []).sort((a, b) => (a._ts || 0) - (b._ts || 0));
        allReadings.forEach(item => updateSectionCard(item));
        drawTrendChart();
      } catch (err) {
        console.error("Error loading /api/last-hour:", err);
      }
    }

     // --- 5. Connect WebSocket for 30-Second Live Updates ---
    function connectWebSocket() {
      const statusEl = document.getElementById("ws-status");
      const socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        statusEl.textContent = "Live feed: Connected (auto-updates every 30s)";
        statusEl.style.color = "green";
      };

      socket.onmessage = (event) => {
        const payload = JSON.parse(event.data);

        if (payload.type === "new_cosmos_data" && Array.isArray(payload.items)) {
          payload.items.forEach(item => {
            updateSectionCard(item);
            allReadings.push(item);
          });

          const oneHourAgo = Math.floor(Date.now() / 1000) - 3600;
          allReadings = allReadings.filter(item => (item._ts || 0) >= oneHourAgo);
          drawTrendChart();
        }
      };

      socket.onclose = () => {
        statusEl.textContent = "Live feed: Disconnected. Reconnecting in 5s...";
        statusEl.style.color = "crimson";
        setTimeout(connectWebSocket, 5000);
      };
    }

    loadLastHourTrends();
    connectWebSocket();
    checkAllDevicesHealth();
    setInterval(checkAllDevicesHealth, 15000);

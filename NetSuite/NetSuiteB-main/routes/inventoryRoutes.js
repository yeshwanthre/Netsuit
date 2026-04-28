// routes/inventoryRoutes.js
const express = require('express');
const fetch = require('node-fetch');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
const { getAuthHeader } = require('../netsuite');

const router = express.Router();

const width = 800;
const height = 600;
const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height, backgroundColour: 'white' });

// Simple in-memory cache for inventory items by id
const allItemsCache = Object.create(null);

// ---------- Internal helpers (exported at bottom) ----------
async function fetchAllInventoryItemIds() {
  const url = `https://${process.env.ACCOUNT_ID_URL.toLowerCase()}.suitetalk.api.netsuite.com/services/rest/record/v1/inventoryitem/`;
  const headers = {
    ...getAuthHeader(url, 'GET'),
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const resp = await fetch(url, { method: 'GET', headers });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(`Error fetching all items: ${JSON.stringify(data)}`);
  }
  return (data.items || []).map(i => i.id);
}

async function fetchInventoryItemById(itemId) {
  if (allItemsCache[itemId]) return allItemsCache[itemId];

  const url = `https://${process.env.ACCOUNT_ID_URL.toLowerCase()}.suitetalk.api.netsuite.com/services/rest/record/v1/inventoryitem/${itemId}`;
  const headers = {
    ...getAuthHeader(url, 'GET'),
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const resp = await fetch(url, { method: 'GET', headers });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(`Error fetching item ${itemId}: ${JSON.stringify(data)}`);
  }
  allItemsCache[itemId] = data;
  return data;
}

function parseCost(val) {
  if (val === undefined || val === null) return 0;
  const n = parseFloat(val.toString().replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function safe(val, fallback = '-') {
  return val !== undefined && val !== null && val !== '' ? val : fallback;
}

function extractLocations(itemData) {
  let labels = [];
  if (
    itemData.locations?.links &&
    Array.isArray(itemData.locations.links) &&
    itemData.locations.links.length > 0
  ) {
    labels = itemData.locations.links
      .map((loc) => loc.refName || loc.id || (loc.rel && loc.rel !== 'self' ? loc.rel : null))
      .filter(Boolean);
  }
  return labels;
}

function toItemRowObj(itemData) {
  const locations = extractLocations(itemData);
  return {
    id: safe(itemData.id ?? itemData.internalId),
    itemName: safe(itemData.itemId),
    displayName: safe(itemData.displayName),
    baseUnit: safe(itemData.baseUnit),
    cost: itemData.cost !== undefined ? `$${parseCost(itemData.cost).toFixed(2)}` : 'No item or record found',
    costType: safe(itemData.costEstimateType?.refName),
    costingMethod: safe(itemData.costingMethod?.refName),
    consumptionUnit: safe(itemData.consumptionUnit),
    purchaseUnit: safe(itemData.purchaseUnit),
    saleUnit: safe(itemData.saleUnit),
    stockUnit: safe(itemData.stockUnit),
    unitsType: safe(itemData.unitsType?.refName),
    created: itemData.createdDate ? new Date(itemData.createdDate).toLocaleDateString() : 'No item or record found',
    department: safe(itemData.department?.refName),
    incomeAccount: safe(itemData.incomeAccount?.refName),
    assetAccount: safe(itemData.assetAccount?.refName),
    class: safe(itemData.class?.refName),
    subsidiary: itemData.subsidiary?.links ? 'Yes' : 'No item or record found',
    purchaseDescription: safe(itemData.purchaseDescription),
    locations: locations.length ? locations.join(', ') : 'No location found',
  };
}

function itemsToHtmlTable(items) {
  let table = '<table border="1"><tr><th>Item ID</th><th>Item Name</th><th>Display Name</th><th>Base Unit</th><th>Cost</th><th>Cost Type</th><th>Costing Method</th><th>Consumption Unit</th><th>Purchase Unit</th><th>Sale Unit</th><th>Stock Unit</th><th>Units Type</th><th>Created</th><th>Department</th><th>Income Account</th><th>Asset Account</th><th>Class</th><th>Subsidiary</th><th>Purchase Description</th><th>Locations</th></tr>';
  items.forEach(item => {
    table += `<tr>
      <td>${item.id}</td>
      <td>${item.itemName}</td>
      <td>${item.displayName}</td>
      <td>${item.baseUnit}</td>
      <td>${item.cost}</td>
      <td>${item.costType}</td>
      <td>${item.costingMethod}</td>
      <td>${item.consumptionUnit}</td>
      <td>${item.purchaseUnit}</td>
      <td>${item.saleUnit}</td>
      <td>${item.stockUnit}</td>
      <td>${item.unitsType}</td>
      <td>${item.created}</td>
      <td>${item.department}</td>
      <td>${item.incomeAccount}</td>
      <td>${item.assetAccount}</td>
      <td>${item.class}</td>
      <td>${item.subsidiary}</td>
      <td>${item.purchaseDescription}</td>
      <td>${item.locations}</td>
    </tr>`;
  });
  table += '</table>';
  return table;
}

async function generateCostGraphBase64(itemIds) {
  // If itemIds empty -> fetch all
  const ids = itemIds && itemIds.length ? itemIds : await fetchAllInventoryItemIds();
  const itemNames = [];
  const values = [];
  const errors = [];

  for (const id of ids) {
    try {
      const data = await fetchInventoryItemById(id);
      const name = data.displayName || data.itemId || id;
      const value = parseCost(data.cost);
      itemNames.push(name);
      values.push(value);
    } catch (e) {
      errors.push(`❌ ${e.message}\n`);
    }
  }

  if (!itemNames.length) {
    return { html: 'No items found to graph.', errors };
  }

  const labelsWithPrices = itemNames.map((n, i) => `${n} ($${values[i].toFixed(2)})`);
  const chartData = {
    type: 'bar',
    data: {
      labels: labelsWithPrices,
      datasets: [{
        label: 'Cost ($)',
        data: values,
        backgroundColor: 'black',
        borderColor: 'black',
        borderWidth: 1
      }]
    },
    options: {
      plugins: {
        tooltip: {
          callbacks: {
            label: (ctx) => 'Cost: $' + ctx.parsed.y.toFixed(2)
          }
        }
      },
      scales: { y: { beginAtZero: true } }
    }
  };

  const image = await chartJSNodeCanvas.renderToBuffer(chartData);
  const base64 = image.toString('base64');
  const html = `<img src="data:image/png;base64,${base64}" alt="Cost Graph"><br><button onclick="const a = document.createElement('a'); a.href='data:image/png;base64,${base64}'; a.download='cost_graph.png'; a.click();" style="background-color: #004d40; color: white;">Download PNG</button>`;
  return { html, errors };
}

// ---------- Routes (REST) ----------
router.get('/inventory/items', async (req, res) => {
  try {
    // Optional filters: ?op=gt|lt&value=100 (value can contain currency symbol)
    const op = (req.query.op || '').toLowerCase(); // gt, lt
    const rawValue = (req.query.value || '').toString();
    const value = parseFloat(rawValue.replace(/[^0-9.-]/g, ''));
    const doFilter = (op === 'gt' || op === 'lt') && Number.isFinite(value);

    const ids = await fetchAllInventoryItemIds();

    const rows = [];
    const errors = [];
    for (const id of ids) {
      try {
        const item = await fetchInventoryItemById(id);
        const cost = parseCost(item.cost);
        if (!doFilter || (op === 'gt' && cost > value) || (op === 'lt' && cost < value)) {
          rows.push(toItemRowObj(item));
        }
      } catch (e) {
        errors.push(`❌ ${e.message}\n`);
      }
    }

    const table = rows.length ? itemsToHtmlTable(rows) : 'No items found matching the criteria.';
    res.json({ html: table, errors });
  } catch (err) {
    console.error('GET /inventory/items failed:', err);
    res.status(500).json({ error: 'Failed to list inventory items' });
  }
});

router.get('/inventory/items/:id', async (req, res) => {
  try {
    const data = await fetchInventoryItemById(req.params.id);
    res.json({ data });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

router.get('/inventory/graph', async (req, res) => {
  try {
    // Optional ?ids=1,2,3
    const ids = (req.query.ids || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const { html, errors } = await generateCostGraphBase64(ids);
    res.json({ html, errors });
  } catch (err) {
    console.error('GET /inventory/graph failed:', err);
    res.status(500).json({ error: 'Failed to generate cost graph' });
  }
});

// ---------- Exports ----------
module.exports = {
  router,
  // helpers used by chat
  fetchAllInventoryItemIds,
  fetchInventoryItemById,
  generateCostGraphBase64,
  itemsToHtmlTable,
  toItemRowObj,
  parseCost,
};

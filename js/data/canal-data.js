window.FairCanal = window.FairCanal || {};

var DEFAULT_CANAL_SETTINGS = {
  availableWater: 4200,
  maxCanalCapacity: 7000
};

var DEFAULT_DEMAND_CFG = {
  applyOverdrawOffset: false,
  overdrawReductionPct: 20,
  tailMinimumFloorPct: 0,
  minDeliverableVolume: 50
};

var DEFAULT_HISTORY = [
  {
    cycleId: "CYC-12",
    date: "2026-11-12",
    availableWater: 4200,
    totalAllocated: 4200,
    allocations: [
      { farmerName: "Ramesh Patel", reach: "Head", demand: 900, allocated: 1200, turn: 1 },
      { farmerName: "Suresh Desai", reach: "Head", demand: 650, allocated: 850, turn: 2 },
      { farmerName: "Meena Parmar", reach: "Middle", demand: 950, allocated: 720, turn: 3 },
      { farmerName: "Vikram Chauhan", reach: "Middle", demand: 750, allocated: 650, turn: 4 },
      { farmerName: "Kavita Solanki", reach: "Tail", demand: 1300, allocated: 400, turn: 5 },
      { farmerName: "Harish Rathod", reach: "Tail", demand: 1050, allocated: 380, turn: 6 }
    ]
  },
  {
    cycleId: "CYC-13",
    date: "2026-11-23",
    availableWater: 4200,
    totalAllocated: 4200,
    allocations: [
      { farmerName: "Kavita Solanki", reach: "Tail", demand: 1300, allocated: 975, turn: 1 },
      { farmerName: "Harish Rathod", reach: "Tail", demand: 1050, allocated: 788, turn: 2 },
      { farmerName: "Meena Parmar", reach: "Middle", demand: 950, allocated: 713, turn: 3 },
      { farmerName: "Vikram Chauhan", reach: "Middle", demand: 750, allocated: 563, turn: 4 },
      { farmerName: "Ramesh Patel", reach: "Head", demand: 900, allocated: 675, turn: 5 },
      { farmerName: "Suresh Desai", reach: "Head", demand: 650, allocated: 486, turn: 6 }
    ]
  }
];

function getOrSeedCanalItem(key, fallback) {
  var Storage = window.FairCanal.Storage;
  var value = Storage.getItem(key, null);
  if (!value) {
    value = JSON.parse(JSON.stringify(fallback));
    Storage.setItem(key, value);
  }
  return value;
}

window.FairCanal.CanalData = {
  getSettings: function () {
    return getOrSeedCanalItem(window.FairCanal.Storage.KEYS.CANAL_SETTINGS, DEFAULT_CANAL_SETTINGS);
  },

  updateAvailableWater: function (amount) {
    var settings = this.getSettings();
    var num = Math.max(0, Number(amount) || 0);
    if (num > settings.maxCanalCapacity) {
      num = settings.maxCanalCapacity;
    }
    settings.availableWater = num;
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.CANAL_SETTINGS, settings);
    return settings;
  },

  getDemandConfig: function () {
    return getOrSeedCanalItem(window.FairCanal.Storage.KEYS.DEMAND_CONFIG, DEFAULT_DEMAND_CFG);
  },

  saveDemandConfig: function (config) {
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.DEMAND_CONFIG, config);
  },

  getPriorityDecision: function () {
    return window.FairCanal.Storage.getItem(window.FairCanal.Storage.KEYS.PRIORITY_DECISION, null);
  },

  savePriorityDecision: function (decision) {
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.PRIORITY_DECISION, decision);
    return decision;
  },

  getHistory: function () {
    return getOrSeedCanalItem(window.FairCanal.Storage.KEYS.HISTORY, DEFAULT_HISTORY);
  },

  addHistoryCycle: function (entry) {
    var history = this.getHistory();
    history.unshift(entry);
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.HISTORY, history);
    return history;
  }
};

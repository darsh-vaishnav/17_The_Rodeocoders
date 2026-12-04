window.FairCanal = window.FairCanal || {};

var DEFAULT_FARMERS = [
  { id: "F-101", name: "Ramesh Patel", canalLocation: "Head", fieldAreaHa: 2.5, cropType: "Sugarcane", cropStage: "Vegetative", waterDemand: 900, previousTarget: 900, previousWaterReceived: 1150, daysSinceLastIrrigation: 3, waterDeficit: 120 },
  { id: "F-102", name: "Suresh Desai", canalLocation: "Head", fieldAreaHa: 2.0, cropType: "Wheat", cropStage: "Maturity", waterDemand: 650, previousTarget: 650, previousWaterReceived: 800, daysSinceLastIrrigation: 4, waterDeficit: 140 },
  { id: "F-103", name: "Meena Parmar", canalLocation: "Middle", fieldAreaHa: 2.2, cropType: "Cotton", cropStage: "Flowering", waterDemand: 950, previousTarget: 950, previousWaterReceived: 700, daysSinceLastIrrigation: 5, waterDeficit: 380 },
  { id: "F-104", name: "Vikram Chauhan", canalLocation: "Middle", fieldAreaHa: 1.8, cropType: "Maize", cropStage: "Vegetative", waterDemand: 750, previousTarget: 750, previousWaterReceived: 680, daysSinceLastIrrigation: 6, waterDeficit: 280 },
  { id: "F-105", name: "Kavita Solanki", canalLocation: "Tail", fieldAreaHa: 2.4, cropType: "Rice (Paddy)", cropStage: "Panicle Initiation", waterDemand: 1300, previousTarget: 1300, previousWaterReceived: 450, daysSinceLastIrrigation: 11, waterDeficit: 780, demandReason: "Panicle initiation stage; missed last canal turn." },
  { id: "F-106", name: "Harish Rathod", canalLocation: "Tail", fieldAreaHa: 1.9, cropType: "Groundnut", cropStage: "Pod Formation", waterDemand: 1050, previousTarget: 1050, previousWaterReceived: 420, daysSinceLastIrrigation: 9, waterDeficit: 590 }
];

window.FairCanal.FarmersData = {
  getFarmers: function () {
    var Storage = window.FairCanal.Storage;
    var list = Storage.getItem(Storage.KEYS.FARMERS, null);

    if (!list || !Array.isArray(list) || list.length === 0) {
      list = JSON.parse(JSON.stringify(DEFAULT_FARMERS));
      Storage.setItem(Storage.KEYS.FARMERS, list);
    }
    return list;
  },

  getFarmerById: function (id) {
    var list = this.getFarmers();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return null;
  },

  addFarmer: function (newFarmer) {
    var list = this.getFarmers();
    list.push(newFarmer);
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.FARMERS, list);
    return list;
  },

  updateFarmer: function (id, updates) {
    var list = this.getFarmers();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        for (var key in updates) {
          list[i][key] = updates[key];
        }
      }
    }
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.FARMERS, list);
    return list;
  },

  deleteFarmer: function (id) {
    var list = this.getFarmers();
    var kept = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== id) {
        kept.push(list[i]);
      }
    }
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.FARMERS, kept);
    return kept;
  },

  generateNextId: function () {
    var list = this.getFarmers();
    var maxNum = 100;
    for (var i = 0; i < list.length; i++) {
      var parts = String(list[i].id).split("-");
      var num = parseInt(parts[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
    return "F-" + (maxNum + 1);
  }
};

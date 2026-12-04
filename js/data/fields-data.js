window.FairCanal = window.FairCanal || {};

var CROP_STAGES = {
  "Panicle Initiation": { urgency: "Critical", factor: 1.25 },
  "Flowering": { urgency: "Critical", factor: 1.20 },
  "Pod Formation": { urgency: "Critical", factor: 1.15 },
  "Grain Filling": { urgency: "Critical", factor: 1.15 },
  "Vegetative": { urgency: "Moderate", factor: 1.00 },
  "Tillering": { urgency: "Moderate", factor: 1.00 },
  "Initial": { urgency: "Moderate", factor: 0.90 },
  "Maturity": { urgency: "Low", factor: 0.70 }
};

var LAND_UNITS = {
  bigha: { label: "Bigha", toHa: 0.2529 },
  acre: { label: "Acre", toHa: 0.4047 },
  are: { label: "Are (Area)", toHa: 0.01 },
  hectare: { label: "Hectare", toHa: 1.0 }
};

var CROP_WATER_FACTORS = {
  "Rice (Paddy)": 435,
  "Sugarcane": 360,
  "Cotton": 360,
  "Wheat": 465,
  "Maize": 415,
  "Groundnut": 480,
  "Vegetables": 380,
  "Other": 350
};

window.FairCanal.FieldsData = {
  STAGE_OPTIONS: Object.keys(CROP_STAGES),
  LAND_UNITS: LAND_UNITS,
  CROP_OPTIONS: Object.keys(CROP_WATER_FACTORS),

  getStageInfo: function (stageName) {
    if (CROP_STAGES[stageName]) {
      return CROP_STAGES[stageName];
    }
    return { urgency: "Moderate", factor: 1.0 };
  },

  getCropBaseRate: function (cropName) {
    var lowerName = String(cropName || "").toLowerCase();
    var cropKeys = Object.keys(CROP_WATER_FACTORS);

    for (var i = 0; i < cropKeys.length; i++) {
      var key = cropKeys[i];
      var firstWord = key.toLowerCase().split(" ")[0];
      if (key.toLowerCase() === lowerName || lowerName.indexOf(firstWord) !== -1) {
        return CROP_WATER_FACTORS[key];
      }
    }
    return CROP_WATER_FACTORS.Other;
  },

  convertLandToHectares: function (value, unitKey) {
    var numValue = Math.max(0, Number(value) || 0);
    var unit = LAND_UNITS[unitKey] || LAND_UNITS.hectare;
    var hectares = numValue * unit.toHa;

    return {
      inputValue: numValue,
      unitLabel: unit.label,
      hectares: Math.round(hectares * 100) / 100,
      acres: Math.round((hectares / LAND_UNITS.acre.toHa) * 100) / 100,
      bigha: Math.round((hectares / LAND_UNITS.bigha.toHa) * 100) / 100,
      ares: Math.round((hectares / LAND_UNITS.are.toHa) * 10) / 10
    };
  },

  estimateWaterRequirement: function (crop, stage, value, unit) {
    var converted = this.convertLandToHectares(value, unit);
    var stageInfo = this.getStageInfo(stage);
    var rate = this.getCropBaseRate(crop);
    var waterM3 = Math.round((converted.hectares * rate * stageInfo.factor) / 10) * 10;

    return {
      hectares: converted.hectares,
      acres: converted.acres,
      ares: converted.ares,
      estimatedWaterM3: Math.max(50, waterM3)
    };
  }
};

window.FairCanal = window.FairCanal || {};

// 1. OFFICER DASHBOARD & FARMER PORTAL
function drawCanalReachMap(container, farmers, demandResult) {
  var DOM = window.FairCanal.DOM;
  DOM.clearEl(container);

  container.appendChild(DOM.el("div", {
    className: "canal-flow-track",
    children: [
      DOM.el("span", { text: "Canal Intake (Head)" }),
      DOM.el("span", { text: "\u2192 Flow Direction \u2192" }),
      DOM.el("span", { text: "End Gate (Tail)" })
    ]
  }));

  var reaches = [
    { key: "Head", label: "Head (0\u20132 km)", cls: "reach-head" },
    { key: "Middle", label: "Middle (2\u20135 km)", cls: "reach-middle" },
    { key: "Tail", label: "Tail (5\u20138 km)", cls: "reach-tail" }
  ];

  var reachBoxes = [];
  for (var i = 0; i < reaches.length; i++) {
    var reach = reaches[i];
    var summary = demandResult.reachSummary[reach.key];
    var prevPct = summary.demand ? Math.round((summary.previousReceived / summary.demand) * 100) : 0;
    var fairPct = summary.demand ? Math.round((summary.allocated / summary.demand) * 100) : 0;

    var farmerChips = [];
    for (var j = 0; j < farmers.length; j++) {
      if (farmers[j].canalLocation === reach.key) {
        farmerChips.push(DOM.el("span", {
          className: "reach-farmer-chip",
          text: farmers[j].name + " (" + farmers[j].cropType + ")"
        }));
      }
    }

    reachBoxes.push(DOM.el("div", {
      className: "reach-box " + reach.cls,
      children: [
        DOM.el("div", { className: "reach-title", children: [DOM.el("span", { text: reach.label }), DOM.reachBadge(reach.key)] }),
        DOM.el("div", { className: "reach-stat-row", children: [DOM.el("span", { text: "Demand:" }), DOM.el("strong", { text: DOM.formatVolume(summary.demand) })] }),
        DOM.el("div", { className: "reach-stat-row", children: [DOM.el("span", { text: "Previous:" }), DOM.el("strong", { text: DOM.formatVolume(summary.previousReceived) + " (" + prevPct + "%)" })] }),
        DOM.el("div", { className: "reach-stat-row", children: [DOM.el("span", { text: "Fair Plan:" }), DOM.el("strong", { text: DOM.formatVolume(summary.allocated) + " (" + fairPct + "%)" })] }),
        DOM.el("div", { className: "reach-farmers-list", children: farmerChips })
      ]
    }));
  }

  container.appendChild(DOM.el("div", { className: "canal-reaches", children: reachBoxes }));
}

function initDashboardPage() {
  var DOM = window.FairCanal.DOM;
  var CanalData = window.FairCanal.CanalData;
  var FarmersData = window.FairCanal.FarmersData;
  var Auth = window.FairCanal.Auth;

  var user = Auth ? Auth.getCurrentUser() : null;
  var isFarmer = Boolean(user && user.role === "farmer");
  var waterInput = DOM.qs("#dash-water-input");
  var farmerView = DOM.qs("#farmer-portal-view");
  var officerView = DOM.qs("#officer-dashboard-view");

  if (isFarmer) {
    DOM.qs("#dash-supply-controls").classList.add("hidden");
    officerView.classList.add("hidden");
    farmerView.classList.remove("hidden");
    DOM.qs("#dash-page-title").setAttribute("data-i18n", "farmer_portal_title");
    DOM.qs("#dash-page-sub").setAttribute("data-i18n", "farmer_portal_sub");
    window.FairCanal.I18n.applyTranslations();
  } else {
    farmerView.classList.add("hidden");
    officerView.classList.remove("hidden");
  }

  function renderDashboard() {
    var settings = CanalData.getSettings();
    var farmers = FarmersData.getFarmers();
    var demandResult = window.FairCanal.DemandAllocation.generateSchedule(settings.availableWater);
    var alertsResult = window.FairCanal.DrynessAlerts.evaluateAllFields();
    var banner = DOM.qs("#dash-role-banner");
    DOM.clearEl(banner);

    if (isFarmer && user.farmerId) {
      banner.className = "notice-banner notice-success";
      var myFarmer = FarmersData.getFarmerById(user.farmerId);

      var myRow = null;
      for (var i = 0; i < demandResult.scheduledRows.length; i++) {
        if (demandResult.scheduledRows[i].farmerId === user.farmerId) {
          myRow = demandResult.scheduledRows[i];
          break;
        }
      }

      var myAlert = null;
      for (var j = 0; j < alertsResult.alerts.length; j++) {
        if (alertsResult.alerts[j].farmerId === user.farmerId) {
          myAlert = alertsResult.alerts[j];
          break;
        }
      }

      var summaryText = user.name;
      if (myRow) {
        summaryText = user.name + " (" + user.farmerId + " • " + myRow.canalLocation + "): Turn #" + myRow.proposedTurn + " • Score " + myRow.priorityScore + "/100 • " + DOM.formatVolume(myRow.allocated);
      }

      var bannerParts = [DOM.el("strong", { text: summaryText })];
      var firstPri = demandResult.firstPriority;
      if (firstPri && firstPri.officerReason) {
        bannerParts.push(DOM.el("div", {
          className: "small-text",
          text: "1st Priority (" + firstPri.farmerName + ", Score " + firstPri.score + "/100) — Officer Reason: " + firstPri.officerReason
        }));
      }
      banner.appendChild(DOM.el("div", { children: bannerParts }));

      if (myRow) {
        DOM.qs("#fp-turn").textContent = "Turn #" + myRow.proposedTurn;
        DOM.qs("#fp-water").textContent = DOM.formatVolume(myRow.allocated);
        DOM.qs("#fp-score").textContent = myRow.priorityScore + " / 100";
      }
      if (myFarmer) {
        var landLabel = myFarmer.fieldAreaHa + " ha";
        if (myFarmer.landInputValue) {
          landLabel = myFarmer.landInputValue + " " + myFarmer.landInputUnit + " (" + myFarmer.fieldAreaHa + " ha)";
        }
        DOM.qs("#fp-crop-land").textContent = myFarmer.cropType + " • " + landLabel;
      }
      if (myAlert) {
        DOM.qs("#fp-risk").textContent = myAlert.level;
        window.FairCanal.DrynessAlerts.renderAlertCards(DOM.qs("#farmer-my-alert-wrap"), [myAlert]);
      }
      return;
    }

    banner.className = "notice-banner notice-info";
    var fp = demandResult.firstPriority;
    var titleText = fp ? ("1st Priority: " + fp.farmerName + " (" + fp.farmerId + ") — Score " + fp.score + "/100") : "Officer View";
    var subText = (fp && fp.officerReason) ? ("Officer Reason: " + fp.officerReason) : "Turns are ordered by Farmer Priority Score (highest score gets water first). Open Demand Plan to set 1st priority & write your reason.";

    banner.appendChild(DOM.el("div", {
      children: [DOM.el("strong", { text: titleText }), DOM.el("div", { className: "small-text", text: subText })]
    }));
    banner.appendChild(DOM.el("a", {
      className: "btn btn-outline btn-sm",
      text: "Prioritize & Give Reason",
      attrs: { href: "demand.html" }
    }));

    waterInput.value = settings.availableWater;
    DOM.qs("#dash-kpi-supply").textContent = DOM.formatVolume(settings.availableWater);
    DOM.qs("#dash-kpi-farmers").textContent = String(farmers.length);
    DOM.qs("#dash-kpi-demand").textContent = DOM.formatVolume(demandResult.totalDemand);
    DOM.qs("#dash-kpi-allocated").textContent = DOM.formatVolume(demandResult.totalAllocated);
    DOM.qs("#dash-kpi-high-risk").textContent = String(alertsResult.counts.High);

    drawCanalReachMap(DOM.qs("#dash-canal-schematic"), farmers, demandResult);

    var turnsBody = DOM.qs("#dash-upcoming-turns-body");
    DOM.clearEl(turnsBody);

    for (var k = 0; k < demandResult.scheduledRows.length; k++) {
      var r = demandResult.scheduledRows[k];
      var nameParts = [DOM.el("strong", { text: r.farmerName })];
      if (r.isFirstPriority) {
        nameParts.push(DOM.el("span", { className: "badge badge-low", attrs: { style: "margin-left:6px;" }, text: "1st Priority" }));
      }
      if (r.officerReason) {
        nameParts.push(DOM.el("div", { className: "small-text", attrs: { style: "color:var(--secondary);font-weight:700;" }, text: "Officer Reason: " + r.officerReason }));
      }
      if (r.demandReason) {
        nameParts.push(DOM.el("div", { className: "small-text", attrs: { style: "color:var(--primary);" }, text: "Farmer Request: " + r.demandReason }));
      }

      var scoreClass = "badge-low";
      if (r.priorityScore >= 75) {
        scoreClass = "badge-high";
      } else if (r.priorityScore >= 50) {
        scoreClass = "badge-medium";
      }

      turnsBody.appendChild(DOM.el("tr", {
        children: [
          DOM.el("td", { text: "#" + r.proposedTurn }),
          DOM.el("td", { children: [DOM.el("span", { className: "badge " + scoreClass, text: r.priorityScore + " / 100" })] }),
          DOM.el("td", { children: nameParts }),
          DOM.el("td", { children: [DOM.reachBadge(r.canalLocation)] }),
          DOM.el("td", { text: r.cropType + " (" + r.cropStage + ")" }),
          DOM.el("td", { className: "num-col", text: DOM.formatVolume(r.demand) }),
          DOM.el("td", { className: "num-col", text: DOM.formatVolume(r.allocated) })
        ]
      }));
    }

    var urgentAlerts = [];
    for (var m = 0; m < alertsResult.alerts.length && urgentAlerts.length < 3; m++) {
      if (alertsResult.alerts[m].level !== "LOW RISK") {
        urgentAlerts.push(alertsResult.alerts[m]);
      }
    }
    window.FairCanal.DrynessAlerts.renderAlertCards(DOM.qs("#dash-risk-list"), urgentAlerts);
  }

  DOM.qs("#dash-water-save").addEventListener("click", function () {
    CanalData.updateAvailableWater(waterInput.value);
    renderDashboard();
    DOM.showToast("Canal supply updated.");
  });

  renderDashboard();
}

// 2. FARMERS & LAND CONVERTER
function initFarmersPage() {
  var DOM = window.FairCanal.DOM;
  var FarmersData = window.FairCanal.FarmersData;
  var FieldsData = window.FairCanal.FieldsData;
  var Auth = window.FairCanal.Auth;

  var form = DOM.qs("#farmer-form");
  var formHost = DOM.qs("#farmer-form-host");
  var openBtn = DOM.qs("#btn-open-farmer-modal");
  var selfCard = DOM.qs("#farmer-self-summary");

  var idInput = DOM.qs("#f-id");
  var nameInput = DOM.qs("#f-name");
  var reachSelect = DOM.qs("#f-reach");
  var landValInput = DOM.qs("#f-land-val");
  var landUnitSelect = DOM.qs("#f-land-unit");
  var areaInput = DOM.qs("#f-area");
  var cropSelect = DOM.qs("#f-crop");
  var stageSelect = DOM.qs("#f-stage");
  var demandInput = DOM.qs("#f-demand");
  var previewBox = DOM.qs("#f-conversion-preview");
  var prevRecInput = DOM.qs("#f-prev-received");
  var deficitInput = DOM.qs("#f-deficit");
  var waitInput = DOM.qs("#f-wait-days");
  var saveBtn = DOM.qs("#btn-save-farmer");

  var user = Auth ? Auth.getCurrentUser() : null;
  var isFarmer = Boolean(user && user.role === "farmer");
  var isOfficer = !isFarmer;
  var editingId = null;
  var reachFilter = "ALL";

  if (isFarmer) {
    var hiddenSelectors = ["#farmers-registry-card", "#fg-farmer-id", "#fg-prev-received", "#fg-deficit"];
    for (var h = 0; h < hiddenSelectors.length; h++) {
      var node = DOM.qs(hiddenSelectors[h]);
      if (node) {
        node.classList.add("hidden");
      }
    }
    openBtn.setAttribute("data-i18n", "update_my_field");
    DOM.qs("#farmers-page-title").setAttribute("data-i18n", "my_crop_land");
    window.FairCanal.I18n.applyTranslations();
  }

  for (var c = 0; c < FieldsData.CROP_OPTIONS.length; c++) {
    var crop = FieldsData.CROP_OPTIONS[c];
    cropSelect.appendChild(DOM.el("option", { text: crop, attrs: { value: crop } }));
  }
  for (var s = 0; s < FieldsData.STAGE_OPTIONS.length; s++) {
    var stage = FieldsData.STAGE_OPTIONS[s];
    stageSelect.appendChild(DOM.el("option", { text: stage, attrs: { value: stage } }));
  }

  function updateConversionPreview() {
    var est = FieldsData.estimateWaterRequirement(cropSelect.value, stageSelect.value, landValInput.value, landUnitSelect.value);
    areaInput.value = est.hectares;
    demandInput.value = est.estimatedWaterM3;
    var unitLabel = FieldsData.LAND_UNITS[landUnitSelect.value].label;
    var num = Number(landValInput.value) || 0;
    previewBox.textContent = num + " " + unitLabel + " = " + est.hectares + " ha (" + est.acres + " Acre / " + est.ares + " Are) \u2192 Water Need: " + est.estimatedWaterM3 + " m\u00B3";
  }

  cropSelect.addEventListener("change", updateConversionPreview);
  stageSelect.addEventListener("change", updateConversionPreview);
  landUnitSelect.addEventListener("change", updateConversionPreview);
  landValInput.addEventListener("input", updateConversionPreview);

  function putFormBack() {
    if (formHost && form.parentNode !== formHost) {
      formHost.appendChild(form);
    }
  }

  function resetForm() {
    editingId = null;
    saveBtn.textContent = "Save Farmer";
    form.reset();
    idInput.value = FarmersData.generateNextId();
    idInput.readOnly = false;
    landValInput.value = "5";
    landUnitSelect.value = "bigha";
    prevRecInput.value = "600";
    deficitInput.value = "250";
    waitInput.value = "5";
    updateConversionPreview();
  }

  function loadFarmerIntoForm(farmer) {
    editingId = farmer.id;
    saveBtn.textContent = "Update Farmer";
    idInput.value = farmer.id;
    idInput.readOnly = true;
    nameInput.value = farmer.name;
    reachSelect.value = farmer.canalLocation;
    landValInput.value = farmer.landInputValue || farmer.fieldAreaHa;
    landUnitSelect.value = farmer.landInputUnit || "hectare";
    areaInput.value = farmer.fieldAreaHa;

    var hasCropOption = false;
    for (var i = 0; i < cropSelect.options.length; i++) {
      if (cropSelect.options[i].value === farmer.cropType) {
        hasCropOption = true;
        break;
      }
    }
    if (!hasCropOption) {
      cropSelect.appendChild(DOM.el("option", { text: farmer.cropType, attrs: { value: farmer.cropType } }));
    }

    cropSelect.value = farmer.cropType;
    stageSelect.value = farmer.cropStage;
    demandInput.value = farmer.waterDemand;
    prevRecInput.value = farmer.previousWaterReceived;
    deficitInput.value = farmer.waterDeficit;
    waitInput.value = farmer.daysSinceLastIrrigation;

    var converted = FieldsData.convertLandToHectares(landValInput.value, landUnitSelect.value);
    previewBox.textContent = converted.inputValue + " " + converted.unitLabel + " = " + converted.hectares + " ha (" + converted.bigha + " Bigha / " + converted.acres + " Acre / " + converted.ares + " Are) \u2192 Water Need: " + farmer.waterDemand + " m\u00B3";
  }

  function renderFarmerSelfCard(farmer) {
    DOM.clearEl(selfCard);
    selfCard.classList.remove("hidden");
    selfCard.appendChild(DOM.el("div", {
      className: "card-header",
      children: [DOM.el("h2", { className: "card-title", text: farmer.name + " (" + farmer.canalLocation + ")" }), DOM.reachBadge(farmer.canalLocation)]
    }));
    var landText = farmer.fieldAreaHa + " ha";
    if (farmer.landInputValue) {
      landText = farmer.landInputValue + " " + farmer.landInputUnit + " (" + farmer.fieldAreaHa + " ha)";
    }
    selfCard.appendChild(DOM.el("p", {
      text: "Crop: " + farmer.cropType + " (" + farmer.cropStage + ") • Land: " + landText + " • Need: " + DOM.formatVolume(farmer.waterDemand)
    }));
  }

  function openRecordFlowModal(farmer) {
    var waterInput = DOM.el("input", { className: "form-control", attrs: { type: "number", min: "0", value: String(farmer.previousWaterReceived) } });
    var daysInput = DOM.el("input", { className: "form-control", attrs: { type: "number", min: "0", value: String(farmer.daysSinceLastIrrigation) } });
    var cancelBtn = DOM.el("button", { className: "btn btn-outline", text: "Cancel", attrs: { type: "button" } });
    cancelBtn.addEventListener("click", DOM.closeModal);

    var flowForm = DOM.el("form", {
      children: [
        DOM.el("div", { className: "form-group", children: [DOM.el("label", { text: "Water Delivered (m\u00B3)" }), waterInput] }),
        DOM.el("div", { className: "form-group", attrs: { style: "margin-top:10px;" }, children: [DOM.el("label", { text: "Days Since Irrigation" }), daysInput] }),
        DOM.el("div", { className: "form-actions", children: [DOM.el("button", { className: "btn btn-primary", text: "Save", attrs: { type: "submit" } }), cancelBtn] })
      ]
    });

    flowForm.addEventListener("submit", function (event) {
      event.preventDefault();
      FarmersData.updateFarmer(farmer.id, {
        previousWaterReceived: Math.max(0, Number(waterInput.value) || 0),
        daysSinceLastIrrigation: Math.max(0, Number(daysInput.value) || 0)
      });
      DOM.closeModal();
      renderFarmersTable();
      DOM.showToast("Flow recorded.");
    });

    DOM.openModal("Record Flow — " + farmer.name, flowForm);
  }

  function openFarmerActionsModal(farmer) {
    var editBtn = DOM.el("button", { className: "btn btn-primary", text: "Edit Farmer", attrs: { type: "button" } });
    var flowBtn = DOM.el("button", { className: "btn btn-secondary", text: "Record Flow", attrs: { type: "button" } });
    var removeBtn = DOM.el("button", { className: "btn btn-danger", text: "Remove Farmer", attrs: { type: "button" } });

    editBtn.addEventListener("click", function () {
      loadFarmerIntoForm(farmer);
      DOM.openModal("Edit Farmer — " + farmer.name, form, putFormBack);
    });
    flowBtn.addEventListener("click", function () {
      openRecordFlowModal(farmer);
    });
    removeBtn.addEventListener("click", function () {
      if (FarmersData.getFarmers().length <= 2) {
        DOM.showToast("Keep at least 2 farmers.");
        return;
      }
      FarmersData.deleteFarmer(farmer.id);
      DOM.closeModal();
      renderFarmersTable();
      DOM.showToast("Removed " + farmer.name);
    });

    DOM.openModal("Actions — " + farmer.name, DOM.el("div", {
      className: "action-menu-stack",
      children: [
        DOM.el("p", { className: "small-text muted", text: farmer.name + " (" + farmer.id + ") • " + farmer.canalLocation + " • " + farmer.cropType }),
        editBtn,
        flowBtn,
        removeBtn
      ]
    }));
  }

  function renderFarmersTable() {
    var tbody = DOM.qs("#farmers-table-body");
    DOM.clearEl(tbody);

    var allFarmers = FarmersData.getFarmers();
    var filtered = [];
    for (var i = 0; i < allFarmers.length; i++) {
      if (reachFilter === "ALL" || allFarmers[i].canalLocation === reachFilter) {
        filtered.push(allFarmers[i]);
      }
    }

    for (var j = 0; j < filtered.length; j++) {
      (function (farmer) {
        var actionCell = DOM.el("span", { className: "small-text muted", text: "View only" });
        if (isOfficer) {
          actionCell = DOM.el("button", { className: "btn btn-outline btn-sm", text: "Actions", attrs: { type: "button" } });
          actionCell.addEventListener("click", function () {
            openFarmerActionsModal(farmer);
          });
        }

        var landInfo = farmer.fieldAreaHa + " ha";
        if (farmer.landInputValue) {
          landInfo = farmer.landInputValue + " " + farmer.landInputUnit + " (" + farmer.fieldAreaHa + " ha)";
        }

        var nameParts = [
          DOM.el("strong", { text: farmer.name }),
          DOM.el("div", { className: "small-text muted", text: landInfo })
        ];
        if (farmer.demandReason) {
          nameParts.push(DOM.el("div", { className: "small-text", attrs: { style: "color:var(--primary);" }, text: "Reason: " + farmer.demandReason }));
        }

        tbody.appendChild(DOM.el("tr", {
          children: [
            DOM.el("td", { text: farmer.id }),
            DOM.el("td", { children: nameParts }),
            DOM.el("td", { children: [DOM.reachBadge(farmer.canalLocation)] }),
            DOM.el("td", { text: farmer.cropType + " (" + farmer.cropStage + ")" }),
            DOM.el("td", { className: "num-col", text: DOM.formatVolume(farmer.waterDemand) }),
            DOM.el("td", { className: "num-col", text: DOM.formatVolume(farmer.previousWaterReceived) }),
            DOM.el("td", { className: "num-col", text: farmer.daysSinceLastIrrigation + "d" }),
            DOM.el("td", { children: [actionCell] })
          ]
        }));
      })(filtered[j]);
    }

    DOM.qs("#farmers-count-label").textContent = "Showing " + filtered.length + " registered farmer(s)";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var farmerData = {
      id: idInput.value.trim() || FarmersData.generateNextId(),
      name: nameInput.value.trim(),
      canalLocation: reachSelect.value,
      landInputValue: Math.max(0.1, Number(landValInput.value) || 1),
      landInputUnit: landUnitSelect.value,
      fieldAreaHa: Math.max(0.05, Number(areaInput.value) || 1),
      cropType: cropSelect.value.trim(),
      cropStage: stageSelect.value,
      waterDemand: Math.max(50, Number(demandInput.value) || 500),
      previousTarget: Math.max(50, Number(demandInput.value) || 500),
      previousWaterReceived: Math.max(0, Number(prevRecInput.value) || 0),
      daysSinceLastIrrigation: Math.max(0, Number(waitInput.value) || 0),
      waterDeficit: Math.max(0, Number(deficitInput.value) || 0)
    };

    if (!farmerData.name) {
      DOM.showToast("Enter farmer name.");
      return;
    }

    if (editingId) {
      FarmersData.updateFarmer(editingId, farmerData);
    } else {
      FarmersData.addFarmer(farmerData);
    }

    DOM.closeModal();
    DOM.showToast("Saved " + farmerData.name);

    if (isFarmer && user.farmerId) {
      renderFarmerSelfCard(FarmersData.getFarmerById(user.farmerId));
      return;
    }
    resetForm();
    renderFarmersTable();
  });

  openBtn.addEventListener("click", function () {
    if (isFarmer && user.farmerId) {
      loadFarmerIntoForm(FarmersData.getFarmerById(user.farmerId));
      DOM.openModal("Update My Crop & Land", form, putFormBack);
      return;
    }
    resetForm();
    DOM.openModal("Add / Edit Farmer", form, putFormBack);
  });

  DOM.qs("#btn-cancel-edit").addEventListener("click", DOM.closeModal);

  var filterBtns = DOM.qsa(".reach-filter-btn");
  for (var b = 0; b < filterBtns.length; b++) {
    (function (btn) {
      btn.addEventListener("click", function () {
        for (var k = 0; k < filterBtns.length; k++) {
          filterBtns[k].classList.remove("active");
        }
        btn.classList.add("active");
        reachFilter = btn.getAttribute("data-reach") || "ALL";
        renderFarmersTable();
      });
    })(filterBtns[b]);
  }

  if (isFarmer && user.farmerId) {
    renderFarmerSelfCard(FarmersData.getFarmerById(user.farmerId));
  } else {
    resetForm();
    renderFarmersTable();
  }
}

// 3. ALLOCATION HISTORY
function initHistoryPage() {
  var DOM = window.FairCanal.DOM;
  var cycles = window.FairCanal.CanalData.getHistory();
  var buttonsBox = DOM.qs("#history-cycles-list");
  var selectedIndex = 0;

  function renderSelectedCycle() {
    var cycle = cycles[selectedIndex];
    if (!cycle) {
      return;
    }

    DOM.qs("#history-detail-title").textContent = cycle.cycleId + " (" + cycle.date + ")";
    var metaText = DOM.formatVolume(cycle.availableWater) + " Available \u2022 " + DOM.formatVolume(cycle.totalAllocated) + " Shared across " + cycle.allocations.length + " Farmers";
    if (cycle.firstPriority && cycle.firstPriority.farmerName) {
      metaText += " \u2022 1st Priority: " + cycle.firstPriority.farmerName + " (Score " + (cycle.firstPriority.score || "-") + "/100)";
      if (cycle.firstPriority.officerReason) {
        metaText += " \u2014 Reason: " + cycle.firstPriority.officerReason;
      }
    }
    DOM.qs("#history-detail-meta").textContent = metaText;

    var tbody = DOM.qs("#history-alloc-body");
    DOM.clearEl(tbody);

    for (var i = 0; i < cycle.allocations.length; i++) {
      var row = cycle.allocations[i];
      var nameBox = [DOM.el("strong", { text: row.farmerName })];
      if (row.officerReason) {
        nameBox.push(DOM.el("div", {
          className: "small-text",
          attrs: { style: "color:var(--secondary);font-weight:700;" },
          text: "Officer Reason: " + row.officerReason
        }));
      }

      var scoreText = row.score !== undefined ? (row.score + " / 100") : "-";
      tbody.appendChild(DOM.el("tr", {
        children: [
          DOM.el("td", { text: "#" + (row.turn || "-") }),
          DOM.el("td", { children: nameBox }),
          DOM.el("td", { children: [DOM.reachBadge(row.reach)] }),
          DOM.el("td", { className: "num-col", text: scoreText }),
          DOM.el("td", { className: "num-col", text: DOM.formatVolume(row.demand) }),
          DOM.el("td", { className: "num-col", text: DOM.formatVolume(row.allocated) })
        ]
      }));
    }
  }

  function renderCycleButtons() {
    DOM.clearEl(buttonsBox);
    for (var i = 0; i < cycles.length; i++) {
      (function (index) {
        var cycle = cycles[index];
        var cls = "filter-pill";
        if (index === selectedIndex) {
          cls += " active";
        }
        var btn = DOM.el("button", {
          className: cls,
          text: cycle.cycleId + " \u2014 " + cycle.date,
          attrs: { type: "button" }
        });
        btn.addEventListener("click", function () {
          selectedIndex = index;
          renderCycleButtons();
          renderSelectedCycle();
        });
        buttonsBox.appendChild(btn);
      })(i);
    }
  }

  renderCycleButtons();
  renderSelectedCycle();
}

// 4. PAGE BOOT ROUTER
function startPage() {
  var DOM = window.FairCanal.DOM;
  var I18n = window.FairCanal.I18n;
  var page = document.body.getAttribute("data-page") || "landing";

  window.FairCanal.Navigation.initNavigation(page);

  if (window.FairCanal.Auth && window.FairCanal.Auth.isFarmer() && page === "history") {
    var mainEl = DOM.qs("main.page-main");
    DOM.clearEl(mainEl);
    var card = DOM.el("section", {
      className: "card",
      attrs: { style: "max-width:540px;margin:30px auto;text-align:center;" },
      children: [
        DOM.el("h1", { className: "page-title", text: I18n.t("officer_only_title"), attrs: { "data-i18n": "officer_only_title" } }),
        DOM.el("p", { className: "muted", text: I18n.t("officer_only_msg"), attrs: { "data-i18n": "officer_only_msg" } }),
        DOM.el("a", { className: "btn btn-primary", text: I18n.t("back_to_portal"), attrs: { href: "dashboard.html", "data-i18n": "back_to_portal" } })
      ]
    });
    mainEl.appendChild(DOM.el("div", { className: "container", children: [card] }));
    return;
  }

  if (page === "dashboard") {
    initDashboardPage();
  } else if (page === "farmers") {
    initFarmersPage();
  } else if (page === "demand") {
    window.FairCanal.DemandAllocation.initDemandPage();
  } else if (page === "alerts") {
    window.FairCanal.DrynessAlerts.initAlertsPage();
  } else if (page === "history") {
    initHistoryPage();
  } else if (page === "login") {
    window.FairCanal.Auth.initLoginPage();
  } else if (page === "signup") {
    window.FairCanal.Auth.initSignupPage();
  }
}

document.addEventListener("DOMContentLoaded", startPage);

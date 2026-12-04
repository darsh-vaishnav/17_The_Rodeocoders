window.FairCanal = window.FairCanal || {};

function makeScoreBadge(score) {
  var DOM = window.FairCanal.DOM;
  var cls = "badge-low";
  if (score >= 75) {
    cls = "badge-high";
  } else if (score >= 50) {
    cls = "badge-medium";
  }
  return DOM.el("span", { className: "badge " + cls, text: score + " / 100" });
}

function renderReachBars(box, result) {
  var DOM = window.FairCanal.DOM;
  if (!box) {
    return;
  }
  DOM.clearEl(box);

  var reaches = ["Head", "Middle", "Tail"];
  for (var i = 0; i < reaches.length; i++) {
    var reach = reaches[i];
    var stats = result.reachSummary[reach];
    var givenPct = stats.demand > 0 ? Math.round((stats.allocated / stats.demand) * 100) : 0;
    var prevPct = stats.demand > 0 ? Math.round((stats.previousReceived / stats.demand) * 100) : 0;

    var fillCls = "bar-fill";
    if (reach === "Tail") {
      fillCls += " fill-secondary";
    } else if (reach === "Middle") {
      fillCls += " fill-warn";
    }

    var labelRow = DOM.el("div", {
      className: "bar-label-row",
      children: [
        DOM.el("strong", { text: reach + " Reach (" + stats.count + " farmers)" }),
        DOM.el("span", {
          text: "Given: " + DOM.formatVolume(stats.allocated) + " / " + DOM.formatVolume(stats.demand) + " (" + givenPct + "%) | Prev: " + DOM.formatVolume(stats.previousReceived) + " (" + prevPct + "%)"
        })
      ]
    });

    var track = DOM.el("div", {
      className: "bar-track",
      children: [DOM.el("div", { className: fillCls, attrs: { style: "width:" + Math.min(100, givenPct) + "%" } })]
    });

    box.appendChild(DOM.el("div", { className: "bar-group", children: [labelRow, track] }));
  }
}

function setupFarmerDemandView(user) {
  var DOM = window.FairCanal.DOM;
  var FarmersData = window.FairCanal.FarmersData;
  var farmer = FarmersData.getFarmerById(user.farmerId);

  var officerView = DOM.qs("#demand-officer-view");
  var approveBtn = DOM.qs("#btn-approve-demand");
  if (officerView) {
    officerView.classList.add("hidden");
  }
  if (approveBtn) {
    approveBtn.classList.add("hidden");
  }

  DOM.qs("#farmer-demand-view").classList.remove("hidden");
  DOM.qs("#demand-page-title").setAttribute("data-i18n", "farmer_demand_title");
  DOM.qs("#demand-page-sub").setAttribute("data-i18n", "farmer_demand_sub");
  window.FairCanal.I18n.applyTranslations();

  if (!farmer) {
    return;
  }

  var amountInput = DOM.qs("#fd-amount");
  var reasonInput = DOM.qs("#fd-reason");
  var statusBanner = DOM.qs("#fd-status-banner");

  DOM.qs("#fd-field-info").textContent = farmer.name + " (" + farmer.canalLocation + " Reach) • " + farmer.cropType + " (" + farmer.cropStage + ") • " + farmer.fieldAreaHa + " ha";
  amountInput.value = farmer.waterDemand;
  reasonInput.value = farmer.demandReason || "";

  function showSavedBanner(amount, reasonText) {
    if (!reasonText) {
      return;
    }
    statusBanner.classList.remove("hidden");
    statusBanner.textContent = "Submitted: " + DOM.formatVolume(amount) + " — Reason: " + reasonText;
  }
  showSavedBanner(farmer.waterDemand, farmer.demandReason);

  DOM.qs("#farmer-demand-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var amount = Math.max(50, Number(amountInput.value) || 500);
    var reasonText = reasonInput.value.trim();
    if (!reasonText) {
      DOM.showToast("Please write why you need water.");
      return;
    }
    FarmersData.updateFarmer(farmer.id, {
      waterDemand: amount,
      previousTarget: amount,
      demandReason: reasonText
    });
    showSavedBanner(amount, reasonText);
    DOM.showToast("Demand & reason sent to Officer.");
  });
}

window.FairCanal.DemandAllocation = {
  generateSchedule: function (overrideWater, overrideConfig) {
    var CanalData = window.FairCanal.CanalData;
    var farmers = window.FairCanal.FarmersData.getFarmers();
    var water = overrideWater !== undefined ? Number(overrideWater) : CanalData.getSettings().availableWater;
    var decision = CanalData.getPriorityDecision ? CanalData.getPriorityDecision() : null;
    var cfg = overrideConfig || CanalData.getDemandConfig();

    var result = window.FairCanal.CalculateDemand.computeDemandAllocation(farmers, water, cfg, decision);
    result.scheduledRows = result.rows.slice().sort(function (a, b) {
      if (a.isFirstPriority !== b.isFirstPriority) {
        return a.isFirstPriority ? -1 : 1;
      }
      if (b.priorityScore !== a.priorityScore) {
        return b.priorityScore - a.priorityScore;
      }
      return b.unmetDemand - a.unmetDemand;
    });

    for (var i = 0; i < result.scheduledRows.length; i++) {
      result.scheduledRows[i].proposedTurn = i + 1;
    }
    return result;
  },

  initDemandPage: function () {
    var DemandAllocation = this;
    var DOM = window.FairCanal.DOM;
    var CanalData = window.FairCanal.CanalData;
    var Auth = window.FairCanal.Auth;

    var user = Auth ? Auth.getCurrentUser() : null;
    if (user && user.role === "farmer") {
      setupFarmerDemandView(user);
      return;
    }

    var waterInput = DOM.qs("#demand-available-water");
    var overdrawCheck = DOM.qs("#cfg-overdraw-offset");
    var overdrawPctInput = DOM.qs("#cfg-overdraw-pct");
    var tailFloorInput = DOM.qs("#cfg-tail-floor");
    var minVolInput = DOM.qs("#cfg-min-volume");

    var prioritySelect = DOM.qs("#priority-farmer-select");
    var tablePrioritySelect = DOM.qs("#table-priority-select");
    var officerReasonInput = DOM.qs("#priority-officer-reason");
    var savePriorityBtn = DOM.qs("#btn-save-priority");
    var howScoreBtn = DOM.qs("#btn-how-score");
    var approveBtn = DOM.qs("#btn-approve-demand");

    var cfg = CanalData.getDemandConfig();
    var latestSchedule = null;

    waterInput.value = CanalData.getSettings().availableWater;
    overdrawCheck.checked = Boolean(cfg.applyOverdrawOffset);
    overdrawPctInput.value = cfg.overdrawReductionPct;
    tailFloorInput.value = cfg.tailMinimumFloorPct;
    minVolInput.value = cfg.minDeliverableVolume;

    function findScheduledRow(farmerId) {
      if (!latestSchedule) {
        return null;
      }
      for (var i = 0; i < latestSchedule.scheduledRows.length; i++) {
        if (latestSchedule.scheduledRows[i].farmerId === farmerId) {
          return latestSchedule.scheduledRows[i];
        }
      }
      return null;
    }

    function savePriorityChoice(farmerId, reasonText) {
      var reason = String(reasonText || "").trim();
      if (!reason) {
        DOM.showToast("Please enter the officer's reason for 1st priority.");
        if (officerReasonInput) {
          officerReasonInput.focus();
        }
        return false;
      }

      var match = findScheduledRow(farmerId);
      CanalData.savePriorityDecision({
        farmerId: farmerId,
        farmerName: match ? match.farmerName : farmerId,
        score: match ? match.priorityScore : 0,
        reason: reason,
        updatedAt: new Date().toISOString().slice(0, 10)
      });

      renderPage();
      DOM.showToast("1st priority & officer reason saved.");
      return true;
    }

    function openPriorityModal(row) {
      var reasonBox = DOM.el("textarea", {
        className: "form-control",
        attrs: { rows: "3", placeholder: "Explain why this farmer receives water on 1st priority..." }
      });

      if (row.officerReason) {
        reasonBox.value = row.officerReason;
      } else if (officerReasonInput && officerReasonInput.value) {
        reasonBox.value = officerReasonInput.value;
      }

      var cancelBtn = DOM.el("button", { className: "btn btn-outline", text: "Cancel", attrs: { type: "button" } });
      cancelBtn.addEventListener("click", DOM.closeModal);

      var modalForm = DOM.el("form", {
        children: [
          DOM.el("div", {
            className: "notice-banner notice-info",
            children: [DOM.el("strong", { text: "Priority Score: " + row.priorityScore + " / 100" })]
          }),
          DOM.el("div", {
            className: "form-group",
            children: [DOM.el("label", { text: "Officer Reason for 1st Priority" }), reasonBox]
          }),
          DOM.el("div", {
            className: "form-actions",
            children: [
              DOM.el("button", { className: "btn btn-primary", text: "Confirm 1st Priority", attrs: { type: "submit" } }),
              cancelBtn
            ]
          })
        ]
      });

      modalForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (savePriorityChoice(row.farmerId, reasonBox.value)) {
          DOM.closeModal();
        }
      });

      DOM.openModal("1st Priority — " + row.farmerName + " (" + row.farmerId + ")", modalForm);
    }

    function updatePriorityDropdowns() {
      if (!latestSchedule) {
        return;
      }

      var byScore = latestSchedule.scheduledRows.slice().sort(function (a, b) {
        return b.priorityScore - a.priorityScore;
      });
      var savedDecision = CanalData.getPriorityDecision();
      var activeFirst = latestSchedule.firstPriority;
      var dropdowns = [prioritySelect, tablePrioritySelect];

      for (var d = 0; d < dropdowns.length; d++) {
        var selectEl = dropdowns[d];
        if (!selectEl) {
          continue;
        }
        DOM.clearEl(selectEl);
        for (var i = 0; i < byScore.length; i++) {
          var row = byScore[i];
          var label = "#" + (i + 1) + " " + row.farmerName + " (" + row.farmerId + " • Score " + row.priorityScore + "/100)";
          selectEl.appendChild(DOM.el("option", { text: label, attrs: { value: row.farmerId } }));
        }
        if (activeFirst && activeFirst.farmerId) {
          selectEl.value = activeFirst.farmerId;
        }
      }

      if (officerReasonInput && savedDecision && savedDecision.reason) {
        officerReasonInput.value = savedDecision.reason;
      }
    }

    function renderPage() {
      var water = Math.max(0, Number(waterInput.value) || 0);
      CanalData.updateAvailableWater(water);

      var nextConfig = {
        applyOverdrawOffset: overdrawCheck.checked,
        overdrawReductionPct: Math.max(0, Math.min(60, Number(overdrawPctInput.value) || 0)),
        tailMinimumFloorPct: Math.max(0, Math.min(100, Number(tailFloorInput.value) || 0)),
        minDeliverableVolume: Math.max(0, Number(minVolInput.value) || 0)
      };

      CanalData.saveDemandConfig(nextConfig);
      latestSchedule = DemandAllocation.generateSchedule(water, nextConfig);

      DOM.qs("#sum-total-demand").textContent = DOM.formatVolume(latestSchedule.totalDemand);
      DOM.qs("#sum-available-water").textContent = DOM.formatVolume(latestSchedule.availableWater);
      DOM.qs("#sum-total-allocated").textContent = DOM.formatVolume(latestSchedule.totalAllocated);
      DOM.qs("#sum-unmet-demand").textContent = DOM.formatVolume(latestSchedule.totalUnmetDemand);
      DOM.qs("#sum-remaining-water").textContent = DOM.formatVolume(latestSchedule.remainingWater);

      updatePriorityDropdowns();
      renderReachBars(DOM.qs("#demand-reach-bars"), latestSchedule);

      var tbody = DOM.qs("#demand-table-body");
      DOM.clearEl(tbody);

      for (var i = 0; i < latestSchedule.scheduledRows.length; i++) {
        (function (row) {
          var nameCellChildren = [DOM.el("strong", { text: row.farmerName })];
          if (row.isFirstPriority) {
            nameCellChildren.push(DOM.el("span", {
              className: "badge badge-low",
              attrs: { style: "margin-left:6px;" },
              text: "1st Priority"
            }));
          }
          nameCellChildren.push(DOM.el("div", {
            className: "small-text muted",
            text: row.farmerId + " • " + row.fieldAreaHa + " ha"
          }));

          if (row.officerReason) {
            nameCellChildren.push(DOM.el("div", {
              className: "small-text",
              attrs: { style: "color:var(--secondary);font-weight:700;margin-top:3px;" },
              text: "Officer Reason: " + row.officerReason
            }));
          }
          if (row.demandReason) {
            nameCellChildren.push(DOM.el("div", {
              className: "small-text",
              attrs: { style: "color:var(--primary);margin-top:3px;" },
              text: "Farmer Request: " + row.demandReason
            }));
          }

          var priorityBtn = DOM.el("button", {
            className: "btn btn-sm " + (row.isFirstPriority ? "btn-primary" : "btn-outline"),
            text: row.isFirstPriority ? "Edit Reason" : "Set 1st Priority",
            attrs: { type: "button" }
          });
          priorityBtn.addEventListener("click", function () {
            openPriorityModal(row);
          });

          tbody.appendChild(DOM.el("tr", {
            children: [
              DOM.el("td", { text: "#" + row.proposedTurn }),
              DOM.el("td", { children: [makeScoreBadge(row.priorityScore)] }),
              DOM.el("td", { children: nameCellChildren }),
              DOM.el("td", { children: [DOM.reachBadge(row.canalLocation)] }),
              DOM.el("td", { text: row.cropType + " (" + row.cropStage + ")" }),
              DOM.el("td", { className: "num-col", text: DOM.formatVolume(row.demand) }),
              DOM.el("td", { className: "num-col", text: DOM.formatVolume(row.previousReceived) + " (" + row.previousPct + "%)" }),
              DOM.el("td", { className: "num-col", text: DOM.formatVolume(row.allocated) }),
              DOM.el("td", { children: [priorityBtn] })
            ]
          }));
        })(latestSchedule.scheduledRows[i]);
      }
    }

    function openHowScoreModal() {
      var top = null;
      if (latestSchedule && latestSchedule.scheduledRows.length > 0) {
        var sorted = latestSchedule.scheduledRows.slice().sort(function (a, b) {
          return b.priorityScore - a.priorityScore;
        });
        top = sorted[0];
      }

      var closeBtn = DOM.el("button", { className: "btn btn-primary", text: "Got It", attrs: { type: "button" } });
      closeBtn.addEventListener("click", DOM.closeModal);

      var content = [
        DOM.el("p", { className: "small-text muted", text: "Each farmer receives a priority score from 0 to 100 based on four irrigation factors:" }),
        DOM.el("ul", {
          className: "explain-breakdown-list",
          children: [
            DOM.el("li", { children: [DOM.el("span", { text: "1. Wait Days Since Last Irrigation (waitDays / 12 × 30)" }), DOM.el("strong", { text: "Up to 30 pts" })] }),
            DOM.el("li", { children: [DOM.el("span", { text: "2. Crop Growth Stage (Critical = 25, Moderate = 15, Low = 5)" }), DOM.el("strong", { text: "Up to 25 pts" })] }),
            DOM.el("li", { children: [DOM.el("span", { text: "3. Water Deficit & Previous Shortfall (65% deficit + 35% gap)" }), DOM.el("strong", { text: "Up to 25 pts" })] }),
            DOM.el("li", { children: [DOM.el("span", { text: "4. Canal Reach Position (Tail = 20, Middle = 12, Head = 4)" }), DOM.el("strong", { text: "Up to 20 pts" })] }),
            DOM.el("li", { children: [DOM.el("strong", { text: "Total Priority Score" }), DOM.el("strong", { text: "100 pts max" })] })
          ]
        })
      ];

      if (top && top.scoreBreakdown) {
        var sc = top.scoreBreakdown;
        content.push(DOM.el("div", {
          className: "notice-banner notice-success",
          attrs: { style: "margin-top:12px;" },
          children: [
            DOM.el("strong", { text: "Live Example — " + top.farmerName + " (" + top.farmerId + "): " }),
            DOM.el("span", { text: "Wait " + sc.waitPts + " + Stage " + sc.stagePts + " + Deficit " + sc.deficitPts + " + Reach " + sc.reachPts + " = " + top.priorityScore + " / 100" })
          ]
        }));
      }

      content.push(DOM.el("div", { className: "form-actions", children: [closeBtn] }));
      DOM.openModal("How Farmer Score Is Calculated", DOM.el("div", { children: content }));
    }

    if (howScoreBtn) {
      howScoreBtn.addEventListener("click", openHowScoreModal);
    }

    if (savePriorityBtn) {
      savePriorityBtn.addEventListener("click", function () {
        var selectedId = prioritySelect ? prioritySelect.value : "";
        savePriorityChoice(selectedId, officerReasonInput.value);
      });
    }

    if (prioritySelect) {
      prioritySelect.addEventListener("change", function () {
        if (tablePrioritySelect) {
          tablePrioritySelect.value = prioritySelect.value;
        }
      });
    }

    if (tablePrioritySelect) {
      tablePrioritySelect.addEventListener("change", function () {
        var farmerId = tablePrioritySelect.value;
        if (prioritySelect) {
          prioritySelect.value = farmerId;
        }
        var row = findScheduledRow(farmerId);
        var typedReason = officerReasonInput ? officerReasonInput.value.trim() : "";
        if (typedReason) {
          savePriorityChoice(farmerId, typedReason);
        } else if (row) {
          openPriorityModal(row);
        }
      });
    }

    DOM.qs("#btn-calc-demand").addEventListener("click", function () {
      renderPage();
      DOM.showToast("Allocation updated.");
    });

    overdrawCheck.addEventListener("change", renderPage);

    approveBtn.addEventListener("click", function () {
      if (!latestSchedule) {
        return;
      }
      var typedReason = officerReasonInput ? officerReasonInput.value.trim() : "";
      if (typedReason && prioritySelect && (!latestSchedule.firstPriority || !latestSchedule.firstPriority.officerReason)) {
        savePriorityChoice(prioritySelect.value, typedReason);
      }
      if (!latestSchedule.firstPriority || !latestSchedule.firstPriority.officerReason) {
        DOM.showToast("Please enter and save the officer's reason for 1st priority first.");
        if (officerReasonInput) {
          officerReasonInput.focus();
        }
        return;
      }

      var savedAllocations = [];
      for (var i = 0; i < latestSchedule.scheduledRows.length; i++) {
        var r = latestSchedule.scheduledRows[i];
        savedAllocations.push({
          farmerName: r.farmerName,
          reach: r.canalLocation,
          score: r.priorityScore,
          demand: r.demand,
          allocated: r.allocated,
          turn: r.proposedTurn,
          officerReason: r.officerReason || ""
        });
      }

      CanalData.addHistoryCycle({
        cycleId: "CYC-" + (14 + CanalData.getHistory().length - 1),
        date: new Date().toISOString().slice(0, 10),
        availableWater: latestSchedule.availableWater,
        totalAllocated: latestSchedule.totalAllocated,
        firstPriority: latestSchedule.firstPriority,
        allocations: savedAllocations
      });
      DOM.showToast("Saved to Allocation History.");
    });

    renderPage();
  }
};

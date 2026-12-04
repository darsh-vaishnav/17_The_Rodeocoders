window.FairCanal = window.FairCanal || {};

var ALERT_RULES = {
  highWaitDays: 9,
  mediumWaitDays: 6,
  highDeficitPct: 50,
  mediumDeficitPct: 30
};

window.FairCanal.DrynessAlerts = {
  evaluateAllFields: function () {
    var farmers = window.FairCanal.FarmersData.getFarmers();
    var schedule = window.FairCanal.DemandAllocation.generateSchedule();

    var waterByFarmer = {};
    for (var i = 0; i < schedule.scheduledRows.length; i++) {
      var row = schedule.scheduledRows[i];
      waterByFarmer[row.farmerId] = row.allocated;
    }

    var counts = { High: 0, Medium: 0, Low: 0 };
    var alerts = [];

    for (var j = 0; j < farmers.length; j++) {
      var farmer = farmers[j];
      var stageInfo = window.FairCanal.FieldsData.getStageInfo(farmer.cropStage);
      var isCritical = stageInfo.urgency === "Critical";
      var waitDays = Number(farmer.daysSinceLastIrrigation) || 0;
      var deficit = Number(farmer.waterDeficit) || 0;
      var demand = Math.max(1, Number(farmer.waterDemand) || 1);
      var deficitPct = Math.round((deficit / demand) * 100);

      var highWait = waitDays >= ALERT_RULES.highWaitDays;
      var highDeficit = deficitPct >= ALERT_RULES.highDeficitPct;
      var level = "LOW RISK";

      if ((highWait && isCritical) || (highDeficit && highWait) || (highDeficit && isCritical)) {
        level = "HIGH RISK";
        counts.High += 1;
      } else if (waitDays >= ALERT_RULES.mediumWaitDays || deficitPct >= ALERT_RULES.mediumDeficitPct || isCritical) {
        level = "MEDIUM RISK";
        counts.Medium += 1;
      } else {
        counts.Low += 1;
      }

      alerts.push({
        farmerId: farmer.id,
        farmerName: farmer.name,
        canalLocation: farmer.canalLocation,
        cropType: farmer.cropType,
        waterDeficit: deficit,
        deficitPct: deficitPct,
        daysSinceLastIrrigation: waitDays,
        expectedAllocated: waterByFarmer[farmer.id] || 0,
        level: level
      });
    }

    var order = { "HIGH RISK": 1, "MEDIUM RISK": 2, "LOW RISK": 3 };
    alerts.sort(function (a, b) {
      if (order[a.level] !== order[b.level]) {
        return order[a.level] - order[b.level];
      }
      return b.daysSinceLastIrrigation - a.daysSinceLastIrrigation;
    });

    return { alerts: alerts, counts: counts };
  },

  renderAlertCards: function (container, alerts) {
    var DOM = window.FairCanal.DOM;
    DOM.clearEl(container);

    if (!alerts.length) {
      container.appendChild(DOM.el("p", { className: "muted", text: "No alerts." }));
      return;
    }

    for (var i = 0; i < alerts.length; i++) {
      var alert = alerts[i];
      var cardClass = "alert-card alert-low";
      if (alert.level === "HIGH RISK") {
        cardClass = "alert-card alert-high";
      } else if (alert.level === "MEDIUM RISK") {
        cardClass = "alert-card alert-medium";
      }

      var headerLeft = DOM.el("div", {
        children: [
          DOM.el("h3", { text: alert.farmerName + " (" + alert.farmerId + ")" }),
          DOM.el("div", { className: "small-text muted", text: alert.cropType })
        ]
      });

      var headerRight = DOM.el("div", {
        className: "filter-pills",
        children: [DOM.reachBadge(alert.canalLocation), DOM.levelBadge(alert.level)]
      });

      var detailsBox = DOM.el("details", {
        className: "alert-details",
        children: [
          DOM.el("summary", { text: "Details" }),
          DOM.el("div", {
            className: "alert-meta",
            children: [
              DOM.el("span", { text: "Deficit: " + DOM.formatVolume(alert.waterDeficit) + " (" + alert.deficitPct + "%)" }),
              DOM.el("span", { text: "Waiting: " + alert.daysSinceLastIrrigation + " days" }),
              DOM.el("span", { text: "Water: " + DOM.formatVolume(alert.expectedAllocated) })
            ]
          })
        ]
      });

      container.appendChild(DOM.el("article", {
        className: cardClass,
        children: [
          DOM.el("div", { className: "alert-card-top", children: [headerLeft, headerRight] }),
          detailsBox
        ]
      }));
    }
  },

  initAlertsPage: function () {
    var Alerts = this;
    var DOM = window.FairCanal.DOM;
    var Auth = window.FairCanal.Auth;
    var user = Auth ? Auth.getCurrentUser() : null;
    var isFarmer = Boolean(user && user.role === "farmer");
    var currentFilter = "ALL";
    var filterButtons = DOM.qsa(".alert-filter-btn");

    if (isFarmer) {
      var summaryBox = DOM.qs("#alerts-officer-summary");
      var pillsBox = DOM.qs("#alerts-filter-pills");
      if (summaryBox) {
        summaryBox.classList.add("hidden");
      }
      if (pillsBox) {
        pillsBox.classList.add("hidden");
      }
      DOM.qs("#alerts-page-title").setAttribute("data-i18n", "my_alert_status");
      window.FairCanal.I18n.applyTranslations();
    }

    function renderAlerts() {
      var data = Alerts.evaluateAllFields();
      DOM.qs("#alert-count-high").textContent = String(data.counts.High);
      DOM.qs("#alert-count-med").textContent = String(data.counts.Medium);
      DOM.qs("#alert-count-low").textContent = String(data.counts.Low);

      var visible = [];
      for (var i = 0; i < data.alerts.length; i++) {
        var alert = data.alerts[i];
        if (isFarmer && user.farmerId) {
          if (alert.farmerId === user.farmerId) {
            visible.push(alert);
          }
        } else if (currentFilter === "ALL" || alert.level === currentFilter) {
          visible.push(alert);
        }
      }
      Alerts.renderAlertCards(DOM.qs("#alerts-cards-container"), visible);
    }

    for (var i = 0; i < filterButtons.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          for (var k = 0; k < filterButtons.length; k++) {
            filterButtons[k].classList.remove("active");
          }
          btn.classList.add("active");
          currentFilter = btn.getAttribute("data-filter") || "ALL";
          renderAlerts();
        });
      })(filterButtons[i]);
    }

    renderAlerts();
  }
};

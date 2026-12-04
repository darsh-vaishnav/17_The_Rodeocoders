window.FairCanal = window.FairCanal || {};

window.FairCanal.CalculateDemand = {
  scoreFarmer: function (farmer) {
    var Fields = window.FairCanal.FieldsData;
    var stageInfo = Fields ? Fields.getStageInfo(farmer.cropStage) : { urgency: "Moderate" };

    // 1. Wait days score (up to 30 points)
    var waitDays = Math.max(0, Number(farmer.daysSinceLastIrrigation) || 0);
    var waitPts = Math.round((waitDays / 12) * 30);
    if (waitPts > 30) {
      waitPts = 30;
    }

    // 2. Crop stage urgency score (up to 25 points)
    var stagePts = 5;
    if (stageInfo.urgency === "Critical") {
      stagePts = 25;
    } else if (stageInfo.urgency === "Moderate") {
      stagePts = 15;
    }

    // 3. Water deficit and previous shortfall score (up to 25 points)
    var demand = Math.max(1, Number(farmer.waterDemand) || 1);
    var prevTarget = Math.max(1, Number(farmer.previousTarget) || demand);
    var prevReceived = Math.max(0, Number(farmer.previousWaterReceived) || 0);
    var deficit = Math.max(0, Number(farmer.waterDeficit) || 0);

    var deficitRatio = Math.min(1, deficit / demand);
    var prevGapRatio = Math.min(1, Math.max(0, 1 - prevReceived / prevTarget));
    var deficitPts = Math.round((deficitRatio * 0.65 + prevGapRatio * 0.35) * 35);
    if (deficitPts > 25) {
      deficitPts = 25;
    }

    // 4. Canal reach fairness score (up to 20 points)
    var reachPts = 4;
    if (farmer.canalLocation === "Tail") {
      reachPts = 20;
    } else if (farmer.canalLocation === "Middle") {
      reachPts = 12;
    }

    var total = waitPts + stagePts + deficitPts + reachPts;
    if (total > 100) {
      total = 100;
    }

    return {
      total: total,
      waitPts: waitPts,
      stagePts: stagePts,
      deficitPts: deficitPts,
      reachPts: reachPts
    };
  },

  computeDemandAllocation: function (farmers, waterInput, demandCfg, priorityDec) {
    var available = Math.max(0, Number(waterInput) || 0);
    var cfg = demandCfg || window.FairCanal.CanalData.getDemandConfig();
    var decision = priorityDec;
    if (decision === undefined && window.FairCanal.CanalData.getPriorityDecision) {
      decision = window.FairCanal.CanalData.getPriorityDecision();
    }

    var totalDemand = 0;
    for (var i = 0; i < farmers.length; i++) {
      totalDemand += Math.max(0, Number(farmers[i].waterDemand) || 0);
    }
    var isSufficient = available >= totalDemand;

    // Step 1: Score every farmer and prepare allocation items
    var items = [];
    for (var j = 0; j < farmers.length; j++) {
      var farmer = farmers[j];
      var demand = Math.max(0, Number(farmer.waterDemand) || 0);
      var prevTarget = Math.max(1, Number(farmer.previousTarget) || demand || 1);
      var prevRec = Math.max(0, Number(farmer.previousWaterReceived) || 0);
      var score = this.scoreFarmer(farmer);

      var weight = demand;
      if (!isSufficient && cfg.applyOverdrawOffset && prevRec > prevTarget) {
        var factor = Math.max(0.1, 1 - (Number(cfg.overdrawReductionPct) || 0) / 100);
        weight = demand * factor;
      }

      items.push({
        f: farmer,
        d: demand,
        prevR: prevRec,
        prevPct: (prevRec / prevTarget) * 100,
        score: score,
        w: weight,
        alloc: demand,
        floor: 0
      });
    }

    // Sort a copy by highest score to find default 1st priority
    var rankedByScore = items.slice().sort(function (a, b) {
      if (b.score.total !== a.score.total) {
        return b.score.total - a.score.total;
      }
      return b.d - a.d;
    });

    var topItem = rankedByScore[0] || null;
    var chosenId = topItem ? topItem.f.id : null;
    if (decision && decision.farmerId) {
      chosenId = decision.farmerId;
    }

    var firstItem = topItem;
    for (var k = 0; k < items.length; k++) {
      if (items[k].f.id === chosenId) {
        firstItem = items[k];
        break;
      }
    }

    var officerReason = "";
    if (decision && firstItem && decision.farmerId === firstItem.f.id && decision.reason) {
      officerReason = decision.reason;
    }

    // Step 2: Give water first to the 1st-priority farmer, then share the rest
    if (!isSufficient) {
      var remainingPool = available;
      if (firstItem) {
        firstItem.alloc = Math.min(firstItem.d, remainingPool);
        remainingPool = Math.max(0, remainingPool - firstItem.alloc);
      }

      var restItems = [];
      var restWeight = 0;
      for (var m = 0; m < items.length; m++) {
        if (!firstItem || items[m].f.id !== firstItem.f.id) {
          restItems.push(items[m]);
          restWeight += items[m].w;
        }
      }

      var floorPct = Math.max(0, Math.min(100, Number(cfg.tailMinimumFloorPct) || 0));
      var tailBudget = 0;
      var nonFloorWeight = 0;

      if (floorPct > 0) {
        for (var t = 0; t < restItems.length; t++) {
          if (restItems[t].f.canalLocation === "Tail") {
            restItems[t].floor = restItems[t].d * (floorPct / 100);
            tailBudget += restItems[t].floor;
          } else {
            nonFloorWeight += restItems[t].w;
          }
        }
      }

      if (floorPct > 0 && tailBudget > 0 && tailBudget <= remainingPool) {
        var pool = remainingPool - tailBudget;
        for (var p = 0; p < restItems.length; p++) {
          var item = restItems[p];
          if (item.f.canalLocation === "Tail") {
            item.alloc = Math.min(item.d, item.floor);
          } else if (nonFloorWeight > 0) {
            item.alloc = Math.min(item.d, (item.w / nonFloorWeight) * pool);
          } else {
            item.alloc = 0;
          }
        }
      } else if (restWeight > 0 && remainingPool > 0) {
        var rem = remainingPool;
        var active = restItems.slice();
        var wSum = restWeight;

        for (var pass = 0; pass < restItems.length && wSum > 0 && rem > 0.01; pass++) {
          var nextActive = [];
          var nextWeight = 0;
          var used = 0;
          var hadOverflow = false;

          for (var a = 0; a < active.length; a++) {
            var cur = active[a];
            var share = (cur.w / wSum) * rem;
            if (share > cur.d) {
              cur.alloc = cur.d;
              used += cur.d;
              hadOverflow = true;
            } else {
              cur.alloc = share;
              nextActive.push(cur);
              nextWeight += cur.w;
            }
          }

          if (!hadOverflow) {
            break;
          }
          rem -= used;
          active = nextActive;
          wSum = nextWeight;
        }
      } else {
        for (var z = 0; z < restItems.length; z++) {
          restItems[z].alloc = 0;
        }
      }
    }

    // Step 3: Put 1st priority first, then round safely within available supply
    var ordered = [];
    if (firstItem) {
      ordered.push(firstItem);
    }
    for (var r = 0; r < rankedByScore.length; r++) {
      if (!firstItem || rankedByScore[r].f.id !== firstItem.f.id) {
        ordered.push(rankedByScore[r]);
      }
    }

    var totalAlloc = 0;
    var totalUnmet = 0;
    var reachSummary = {
      Head: { demand: 0, allocated: 0, unmet: 0, previousReceived: 0, count: 0 },
      Middle: { demand: 0, allocated: 0, unmet: 0, previousReceived: 0, count: 0 },
      Tail: { demand: 0, allocated: 0, unmet: 0, previousReceived: 0, count: 0 }
    };

    var rows = [];
    for (var idx = 0; idx < ordered.length; idx++) {
      var entry = ordered[idx];
      var isFirst = Boolean(firstItem && entry.f.id === firstItem.f.id);
      var alloc = Math.min(entry.d, Math.round(entry.alloc));
      if (totalAlloc + alloc > available) {
        alloc = Math.max(0, Math.floor(available - totalAlloc));
      }
      var unmet = Math.max(0, entry.d - alloc);
      totalAlloc += alloc;
      totalUnmet += unmet;

      var summary = reachSummary[entry.f.canalLocation];
      if (summary) {
        summary.demand += entry.d;
        summary.allocated += alloc;
        summary.unmet += unmet;
        summary.previousReceived += entry.prevR;
        summary.count += 1;
      }

      rows.push({
        farmerId: entry.f.id,
        farmerName: entry.f.name,
        canalLocation: entry.f.canalLocation,
        fieldAreaHa: entry.f.fieldAreaHa,
        cropType: entry.f.cropType,
        cropStage: entry.f.cropStage,
        demand: entry.d,
        previousReceived: entry.prevR,
        previousPct: Math.round(entry.prevPct),
        demandReason: entry.f.demandReason || "",
        priorityScore: entry.score.total,
        scoreBreakdown: entry.score,
        isFirstPriority: isFirst,
        officerReason: isFirst ? officerReason : "",
        allocated: alloc,
        unmetDemand: unmet
      });
    }

    var firstPriorityInfo = null;
    if (firstItem) {
      firstPriorityInfo = {
        farmerId: firstItem.f.id,
        farmerName: firstItem.f.name,
        score: firstItem.score.total,
        officerReason: officerReason
      };
    }

    return {
      availableWater: available,
      totalDemand: totalDemand,
      totalAllocated: totalAlloc,
      remainingWater: Math.max(0, available - totalAlloc),
      totalUnmetDemand: totalUnmet,
      firstPriority: firstPriorityInfo,
      reachSummary: reachSummary,
      rows: rows
    };
  }
};

window.FairCanal = window.FairCanal || {};

var DEFAULT_ACCOUNTS = [
  { id: "OFF-01", role: "officer", name: "S. Verma (Canal Officer)", email: "officer@canal.gov", password: "123", farmerId: null },
  { id: "FRM-01", role: "farmer", name: "Kavita Solanki", email: "kavita@farm.in", password: "123", farmerId: "F-105" }
];

function getSavedAccounts() {
  var Storage = window.FairCanal.Storage;
  var accounts = Storage.getItem(Storage.KEYS.AUTH_ACCOUNTS, null);
  if (!accounts || accounts.length === 0) {
    accounts = JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS));
    Storage.setItem(Storage.KEYS.AUTH_ACCOUNTS, accounts);
  }
  return accounts;
}

function saveCurrentSession(account) {
  var session = {
    id: account.id,
    role: account.role,
    name: account.name,
    email: account.email,
    farmerId: account.farmerId
  };
  window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.AUTH_USER, session);
  return { ok: true, user: session };
}

function createNewFarmerRecord(name, options) {
  var FarmersData = window.FairCanal.FarmersData;
  if (!FarmersData) {
    return null;
  }
  var opts = options || {};
  var location = opts.canalLocation || "Tail";
  var landVal = Number(opts.landValue) || 2;
  var landUnit = opts.landUnit || "acre";
  var cropType = opts.cropType || "Wheat";
  var cropStage = opts.cropStage || "Vegetative";

  var estimated = { hectares: 0.81, estimatedWaterM3: 380 };
  if (window.FairCanal.FieldsData) {
    estimated = window.FairCanal.FieldsData.estimateWaterRequirement(cropType, cropStage, landVal, landUnit);
  }

  var newId = FarmersData.generateNextId();
  var waterNeed = estimated.estimatedWaterM3 || 500;

  FarmersData.addFarmer({
    id: newId,
    name: name,
    canalLocation: location,
    fieldAreaHa: estimated.hectares || 1,
    landInputValue: landVal,
    landInputUnit: landUnit,
    cropType: cropType,
    cropStage: cropStage,
    waterDemand: waterNeed,
    previousTarget: waterNeed,
    previousWaterReceived: Math.round(waterNeed * 0.5),
    daysSinceLastIrrigation: 6,
    waterDeficit: Math.round(waterNeed * 0.4)
  });

  return newId;
}

function makeDisplayName(inputText, role) {
  var clean = String(inputText || "").trim();
  if (!clean) {
    if (role === "farmer") {
      return "Guest Farmer";
    }
    return "Canal Officer";
  }
  if (clean.indexOf("@") === -1) {
    return clean;
  }
  var beforeAt = clean.split("@")[0].replace(/[._-]+/g, " ").trim();
  if (!beforeAt) {
    return clean;
  }
  return beforeAt.charAt(0).toUpperCase() + beforeAt.slice(1);
}

function makeEmailFromName(rawText, name, role) {
  if (rawText.indexOf("@") !== -1) {
    return rawText;
  }
  var slug = name.toLowerCase().replace(/[^a-z0-9]+/g, ".") || "user";
  if (role === "farmer") {
    return slug + "@farm.in";
  }
  return slug + "@canal.gov";
}

window.FairCanal.Auth = {
  getCurrentUser: function () {
    return window.FairCanal.Storage.getItem(window.FairCanal.Storage.KEYS.AUTH_USER, null);
  },

  isFarmer: function () {
    var user = this.getCurrentUser();
    return Boolean(user && user.role === "farmer");
  },

  login: function (nameOrEmail, password, role) {
    var userRole = role === "farmer" ? "farmer" : "officer";
    var rawInput = String(nameOrEmail || "").trim();
    var search = rawInput.toLowerCase();
    var accounts = getSavedAccounts();

    for (var i = 0; i < accounts.length; i++) {
      var acc = accounts[i];
      if (acc.role === userRole && search) {
        var matchEmail = acc.email.toLowerCase() === search;
        var matchName = acc.name.toLowerCase() === search;
        var matchFarmerId = acc.farmerId && acc.farmerId.toLowerCase() === search;
        if (matchEmail || matchName || matchFarmerId) {
          return saveCurrentSession(acc);
        }
      }
    }

    if (userRole === "farmer" && window.FairCanal.FarmersData && search) {
      var farmers = window.FairCanal.FarmersData.getFarmers();
      for (var j = 0; j < farmers.length; j++) {
        var f = farmers[j];
        if (f.id.toLowerCase() === search || f.name.toLowerCase() === search) {
          return saveCurrentSession({
            id: "FRM-" + f.id,
            role: "farmer",
            name: f.name,
            email: f.id.toLowerCase() + "@farm.in",
            farmerId: f.id
          });
        }
      }
    }

    var displayName = makeDisplayName(rawInput, userRole);
    var email = makeEmailFromName(rawInput, displayName, userRole);
    var prefix = userRole === "officer" ? "OFF-" : "FRM-";
    var newAccount = {
      id: prefix + (accounts.length + 1),
      role: userRole,
      name: displayName,
      email: email,
      password: String(password || ""),
      farmerId: userRole === "farmer" ? createNewFarmerRecord(displayName) : null
    };

    accounts.push(newAccount);
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.AUTH_ACCOUNTS, accounts);
    return saveCurrentSession(newAccount);
  },

  signup: function (data) {
    var info = data || {};
    var userRole = info.role === "farmer" ? "farmer" : "officer";
    var accounts = getSavedAccounts();

    var name = String(info.name || "").trim();
    if (!name) {
      name = userRole === "farmer" ? "New Farmer" : "New Officer";
    }

    var email = String(info.email || "").trim();
    if (!email) {
      email = makeEmailFromName("", name, userRole);
    }

    for (var i = 0; i < accounts.length; i++) {
      if (accounts[i].email.toLowerCase() === email.toLowerCase() && accounts[i].role === userRole) {
        accounts[i].name = name;
        accounts[i].password = String(info.password || "");
        window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.AUTH_ACCOUNTS, accounts);
        return saveCurrentSession(accounts[i]);
      }
    }

    var prefix = userRole === "officer" ? "OFF-" : "FRM-";
    var newAccount = {
      id: prefix + (accounts.length + 1),
      role: userRole,
      name: name,
      email: email,
      password: String(info.password || ""),
      farmerId: userRole === "farmer" ? createNewFarmerRecord(name, info) : null
    };

    accounts.push(newAccount);
    window.FairCanal.Storage.setItem(window.FairCanal.Storage.KEYS.AUTH_ACCOUNTS, accounts);
    return saveCurrentSession(newAccount);
  },

  logout: function () {
    window.FairCanal.Storage.removeItem(window.FairCanal.Storage.KEYS.AUTH_USER);
  },

  renderCurrentBanner: function () {
    var DOM = window.FairCanal.DOM;
    var banner = DOM.qs("#auth-current-banner");
    if (!banner) {
      return;
    }

    var user = this.getCurrentUser();
    DOM.clearEl(banner);

    if (user) {
      var roleLabel = user.role === "officer" ? "Officer" : "Farmer";
      banner.className = "notice-banner notice-success";
      banner.appendChild(DOM.el("span", { text: "Signed in as " + user.name + " (" + roleLabel + ")" }));
      banner.appendChild(DOM.el("a", {
        className: "btn btn-primary btn-sm",
        text: "Open Dashboard",
        attrs: { href: "dashboard.html" }
      }));
    } else {
      banner.className = "notice-banner notice-info";
      banner.appendChild(DOM.el("span", { text: "Enter any name and password below to jump right in." }));
    }
  },

  initLoginPage: function () {
    var Auth = this;
    var DOM = window.FairCanal.DOM;
    var form = DOM.qs("#auth-login-form");
    var roleSelect = DOM.qs("#li-role");
    var query = window.location.search || "";

    if (query.indexOf("role=farmer") !== -1) {
      roleSelect.value = "farmer";
    } else if (query.indexOf("role=officer") !== -1) {
      roleSelect.value = "officer";
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var nameInput = DOM.qs("#li-email").value;
      var passInput = DOM.qs("#li-password").value;
      var result = Auth.login(nameInput, passInput, roleSelect.value);

      DOM.showToast("Welcome, " + result.user.name);
      setTimeout(function () {
        window.location.href = "dashboard.html";
      }, 350);
    });

    Auth.renderCurrentBanner();
  },

  initSignupPage: function () {
    var Auth = this;
    var DOM = window.FairCanal.DOM;
    var Fields = window.FairCanal.FieldsData;

    var form = DOM.qs("#auth-signup-form");
    var roleInput = DOM.qs("#su-role");
    var officerTab = DOM.qs("#su-tab-officer");
    var farmerTab = DOM.qs("#su-tab-farmer");
    var farmerFields = DOM.qs("#su-farmer-fields");

    var cropSelect = DOM.qs("#su-crop");
    var stageSelect = DOM.qs("#su-stage");
    var landValInput = DOM.qs("#su-land-val");
    var landUnitSelect = DOM.qs("#su-land-unit");
    var previewBox = DOM.qs("#su-conversion-preview");

    for (var i = 0; i < Fields.CROP_OPTIONS.length; i++) {
      var crop = Fields.CROP_OPTIONS[i];
      cropSelect.appendChild(DOM.el("option", { text: crop, attrs: { value: crop } }));
    }
    for (var j = 0; j < Fields.STAGE_OPTIONS.length; j++) {
      var stage = Fields.STAGE_OPTIONS[j];
      stageSelect.appendChild(DOM.el("option", { text: stage, attrs: { value: stage } }));
    }

    function updatePreview() {
      var est = Fields.estimateWaterRequirement(cropSelect.value, stageSelect.value, landValInput.value, landUnitSelect.value);
      var unitLabel = Fields.LAND_UNITS[landUnitSelect.value].label;
      var num = Number(landValInput.value) || 0;
      previewBox.textContent = num + " " + unitLabel + " = " + est.hectares + " ha (" + est.acres + " Acre) \u2192 Est. Water Need: " + est.estimatedWaterM3 + " m\u00B3";
    }

    cropSelect.addEventListener("change", updatePreview);
    stageSelect.addEventListener("change", updatePreview);
    landUnitSelect.addEventListener("change", updatePreview);
    landValInput.addEventListener("input", updatePreview);
    updatePreview();

    function selectRole(role) {
      var isFarmerRole = role === "farmer";
      roleInput.value = isFarmerRole ? "farmer" : "officer";
      officerTab.classList.toggle("active", !isFarmerRole);
      farmerTab.classList.toggle("active", isFarmerRole);
      farmerFields.classList.toggle("hidden", !isFarmerRole);
    }

    officerTab.addEventListener("click", function () {
      selectRole("officer");
    });
    farmerTab.addEventListener("click", function () {
      selectRole("farmer");
    });

    var query = window.location.search || "";
    if (query.indexOf("role=farmer") !== -1) {
      selectRole("farmer");
    } else {
      selectRole("officer");
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var result = Auth.signup({
        role: roleInput.value,
        name: DOM.qs("#su-name").value,
        email: DOM.qs("#su-email").value,
        password: DOM.qs("#su-password").value,
        canalLocation: DOM.qs("#su-reach").value,
        cropType: cropSelect.value,
        cropStage: stageSelect.value,
        landValue: landValInput.value,
        landUnit: landUnitSelect.value
      });

      DOM.showToast("Account created! Welcome, " + result.user.name);
      setTimeout(function () {
        window.location.href = "dashboard.html";
      }, 350);
    });

    Auth.renderCurrentBanner();
  }
};

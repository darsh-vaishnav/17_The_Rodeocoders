window.FairCanal = window.FairCanal || {};

window.FairCanal.Storage = {
  KEYS: {
    FARMERS: "fcw_farmers_v1",
    CANAL_SETTINGS: "fcw_canal_settings_v1",
    DEMAND_CONFIG: "fcw_demand_config_v1",
    HISTORY: "fcw_allocation_history_v1",
    AUTH_USER: "fcw_auth_user_v1",
    AUTH_ACCOUNTS: "fcw_auth_accounts_v1",
    LANG: "fcw_lang_v1",
    PRIORITY_DECISION: "fcw_priority_decision_v1"
  },

  getItem: function (key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  },

  setItem: function (key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  },

  removeItem: function (key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      // Ignore storage errors
    }
  }
};

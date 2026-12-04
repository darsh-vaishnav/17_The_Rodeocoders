window.FairCanal = window.FairCanal || {};

function renderHeaderAuthButtons() {
  var DOM = window.FairCanal.DOM;
  var Auth = window.FairCanal.Auth;
  var I18n = window.FairCanal.I18n;
  var slot = DOM.qs("#fcw-auth-slot");
  var isLanding = document.body && document.body.getAttribute("data-page") === "landing";

  if (!slot || !Auth || isLanding) {
    return;
  }
  DOM.clearEl(slot);

  var user = Auth.getCurrentUser();
  if (user) {
    var roleText = user.role === "officer" ? "Officer: " : "Farmer: ";
    var firstName = user.name.split(" ")[0];
    var pill = DOM.el("span", {
      className: "auth-pill",
      children: [
        DOM.el("span", { className: "auth-pill-dot" }),
        DOM.el("span", { text: roleText + firstName })
      ]
    });
    slot.appendChild(pill);

    var logoutBtn = DOM.el("button", {
      className: "btn btn-reset",
      text: I18n.t("btn_logout", "Logout"),
      attrs: { type: "button", style: "margin-left:6px;" }
    });
    logoutBtn.addEventListener("click", function () {
      Auth.logout();
      DOM.showToast("Signed out.");
      setTimeout(function () {
        window.location.href = "login.html";
      }, 350);
    });
    slot.appendChild(logoutBtn);
  } else {
    slot.appendChild(DOM.el("a", {
      className: "btn btn-outline btn-sm",
      text: I18n.t("nav_login", "Login"),
      attrs: { href: "login.html", "data-i18n": "nav_login" }
    }));
    slot.appendChild(DOM.el("a", {
      className: "btn btn-primary btn-sm",
      text: I18n.t("btn_signup", "Sign Up"),
      attrs: { href: "signup.html", "data-i18n": "btn_signup" }
    }));
  }
}

window.FairCanal.Navigation = {
  initNavigation: function (activePage) {
    var DOM = window.FairCanal.DOM;
    var Auth = window.FairCanal.Auth;
    var navLinks = DOM.qsa(".main-nav .nav-link");
    var isFarmer = Auth && Auth.isFarmer();

    var farmerLabels = {
      dashboard: "farmer_portal_title",
      farmers: "my_crop_land",
      demand: "nav_generate_demand",
      alerts: "my_alert_status"
    };

    for (var i = 0; i < navLinks.length; i++) {
      var link = navLinks[i];
      var navName = link.getAttribute("data-nav");
      link.classList.toggle("active", navName === activePage);

      if (isFarmer) {
        if (navName === "history") {
          link.classList.add("hidden");
        } else if (farmerLabels[navName]) {
          link.setAttribute("data-i18n", farmerLabels[navName]);
        }
      }
    }

    var toggleBtn = DOM.qs("#nav-toggle-btn");
    var navMenu = DOM.qs("#main-nav");
    if (toggleBtn && navMenu) {
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.addEventListener("click", function () {
        var isOpen = navMenu.classList.toggle("open");
        toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });
    }

    window.FairCanal.I18n.initLanguageSelector();
    renderHeaderAuthButtons();
  }
};

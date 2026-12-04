window.FairCanal = window.FairCanal || {};

var modalCloseCallback = null;

window.FairCanal.DOM = {
  qs: function (selector, parent) {
    if (parent) {
      return parent.querySelector(selector);
    }
    return document.querySelector(selector);
  },

  qsa: function (selector, parent) {
    if (parent) {
      return parent.querySelectorAll(selector);
    }
    return document.querySelectorAll(selector);
  },

  clearEl: function (element) {
    if (!element) {
      return;
    }
    while (element.firstChild) {
      element.removeChild(element.firstChild);
    }
  },

  el: function (tag, options) {
    var node = document.createElement(tag);
    if (!options) {
      return node;
    }

    if (options.className) {
      var parts = options.className.split(" ");
      for (var i = 0; i < parts.length; i++) {
        if (parts[i]) {
          node.classList.add(parts[i]);
        }
      }
    }

    if (options.text !== undefined && options.text !== null) {
      node.textContent = String(options.text);
    }

    if (options.attrs) {
      for (var attrName in options.attrs) {
        node.setAttribute(attrName, String(options.attrs[attrName]));
      }
    }

    if (options.children) {
      for (var j = 0; j < options.children.length; j++) {
        if (options.children[j]) {
          node.appendChild(options.children[j]);
        }
      }
    }

    return node;
  },

  formatVolume: function (value) {
    var num = Math.round(Number(value) || 0);
    return num.toLocaleString("en-IN") + " m\u00B3";
  },

  reachBadge: function (reach) {
    var cls = "badge-neutral";
    if (reach === "Head") {
      cls = "badge-head";
    } else if (reach === "Middle") {
      cls = "badge-middle";
    } else if (reach === "Tail") {
      cls = "badge-tail";
    }
    return this.el("span", { className: "badge " + cls, text: reach });
  },

  levelBadge: function (level) {
    var text = String(level || "").toLowerCase();
    var cls = "badge-neutral";
    if (text.indexOf("high") !== -1) {
      cls = "badge-high";
    } else if (text.indexOf("medium") !== -1) {
      cls = "badge-medium";
    } else if (text.indexOf("low") !== -1) {
      cls = "badge-low";
    }
    return this.el("span", { className: "badge " + cls, text: level });
  },

  showToast: function (message) {
    var toast = this.qs("#fcw-toast");
    if (!toast) {
      toast = this.el("div", {
        className: "toast-msg",
        attrs: { id: "fcw-toast", role: "status" }
      });
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("visible");

    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () {
      toast.classList.remove("visible");
    }, 3000);
  },

  closeModal: function () {
    if (modalCloseCallback) {
      var cb = modalCloseCallback;
      modalCloseCallback = null;
      cb();
    }
    var backdrop = window.FairCanal.DOM.qs("#fcw-modal-backdrop");
    if (backdrop) {
      backdrop.classList.remove("open");
    }
  },

  openModal: function (title, bodyElement, onClose) {
    var DOM = window.FairCanal.DOM;
    var backdrop = DOM.qs("#fcw-modal-backdrop");

    if (!backdrop) {
      var closeBtn = DOM.el("button", {
        className: "modal-close",
        text: "\u00D7",
        attrs: { type: "button" }
      });
      closeBtn.addEventListener("click", DOM.closeModal);

      var titleEl = DOM.el("h3", { className: "modal-title", attrs: { id: "fcw-modal-title" } });
      var headerEl = DOM.el("div", { className: "modal-header", children: [titleEl, closeBtn] });
      var bodyEl = DOM.el("div", { attrs: { id: "fcw-modal-body" } });
      var panelEl = DOM.el("div", { className: "modal-panel", children: [headerEl, bodyEl] });

      backdrop = DOM.el("div", {
        className: "modal-backdrop",
        attrs: { id: "fcw-modal-backdrop" },
        children: [panelEl]
      });

      backdrop.addEventListener("click", function (event) {
        if (event.target === backdrop) {
          DOM.closeModal();
        }
      });
      document.body.appendChild(backdrop);
    }

    if (modalCloseCallback) {
      var prevCb = modalCloseCallback;
      modalCloseCallback = null;
      prevCb();
    }

    if (typeof onClose === "function") {
      modalCloseCallback = onClose;
    } else {
      modalCloseCallback = null;
    }

    DOM.qs("#fcw-modal-title").textContent = title;
    var bodyBox = DOM.qs("#fcw-modal-body");
    DOM.clearEl(bodyBox);
    if (bodyElement) {
      bodyBox.appendChild(bodyElement);
    }
    backdrop.classList.add("open");
  }
};

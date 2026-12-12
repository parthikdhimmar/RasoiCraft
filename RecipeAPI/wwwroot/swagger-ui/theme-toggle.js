(function () {
  "use strict";

  function getSavedTheme() {
    try {
      return localStorage.getItem("rasoicraft-swagger-theme") || "dark";
    } catch (error) {
      return "dark";
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem("rasoicraft-swagger-theme", theme);
    } catch (error) {
      // Continue working when browser storage is unavailable.
    }
  }

  function applyTheme(theme, button) {
    const light = theme === "light";
    document.body.classList.toggle("swagger-light", light);
    button.textContent = light ? "☾" : "☀";
    button.title = light ? "Switch to dark theme" : "Switch to light theme";
    button.setAttribute("aria-label", button.title);
  }

  function mountToggle() {
    const wrapper = document.querySelector(".swagger-ui .topbar .wrapper");
    if (!wrapper) {
      window.requestAnimationFrame(mountToggle);
      return;
    }

    if (wrapper.querySelector(".swagger-theme-toggle")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "swagger-theme-toggle";
    button.addEventListener("click", function () {
      const nextTheme = document.body.classList.contains("swagger-light")
        ? "dark"
        : "light";
      saveTheme(nextTheme);
      applyTheme(nextTheme, button);
    });

    wrapper.appendChild(button);
    applyTheme(getSavedTheme(), button);
  }

  mountToggle();
})();

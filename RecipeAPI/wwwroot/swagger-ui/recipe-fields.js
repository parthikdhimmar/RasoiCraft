(function () {
  const badges = ["popular", "family-friendly", "quick-recipe", "healthy", "vegetarian", "non-vegetarian", "spicy", "budget-friendly", "chef-special", "kids-favorite", "high-protein", "low-calorie", "seafood", "egg-based", "biryani", "street-food"];

  const findSelect = (root, required) => [...root.querySelectorAll("select")].find(select =>
    required.every(value => [...select.options].some(option => option.value === value))
  );

  const findField = (root, name) => root.querySelector(`input[placeholder="${name}"], input[name="${name}"], textarea[placeholder="${name}"], textarea[name="${name}"]`);

  function setNativeValue(element, value) {
    if (!element) return;
    const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) {
      setter.call(element, value);
    } else {
      element.value = value;
    }
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function uncheckEmptyValue(element) {
    const row = element.closest("tr") || element.closest(".parameters") || element.parentElement;
    if (!row) return;
    const checkboxes = row.querySelectorAll("input[type='checkbox']");
    checkboxes.forEach(cb => {
      const label = cb.parentElement?.textContent || "";
      if (label.toLowerCase().includes("empty") && cb.checked) {
        cb.checked = false;
        cb.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }

  function bindTypeCategories(opblock) {
    const typeSelect = findSelect(opblock, ["veg", "nonveg"]);
    const vegSelect = findSelect(opblock, ["Sabji", "Dal", "Rice"]);
    const nonVegSelect = findSelect(opblock, ["Keema", "Biryani & Pulaos", "Seafood Specialties"]);
    if (!typeSelect || !vegSelect || !nonVegSelect) return;
    if (typeSelect.dataset.recipeTypeBound !== "true") {
      typeSelect.dataset.recipeTypeBound = "true";
      typeSelect.addEventListener("change", () => {
        const type = typeSelect.value.toLowerCase().replace(/[-_ ]/g, "");
        const isVeg = type === "veg";
        const isNonVeg = type === "nonveg";
        vegSelect.disabled = !isVeg;
        nonVegSelect.disabled = !isNonVeg;
        if (isVeg) nonVegSelect.value = "";
        if (isNonVeg) vegSelect.value = "";
        if (!isVeg && !isNonVeg) {
          vegSelect.value = "";
          nonVegSelect.value = "";
        }
      });
    }
    typeSelect.dispatchEvent(new Event("change"));
  }

  function hideIsNewPick(opblock) {
    opblock.querySelectorAll("tr").forEach(tr => {
      const nameEl = tr.querySelector(".parameter__name");
      if (nameEl && /isnewpick/i.test(nameEl.textContent.trim())) {
        tr.style.display = "none";
      }
    });
  }

  function bindBadges(opblock) {
    const input = findField(opblock, "BadgesJson");
    if (!input || input.dataset.recipeBadgesBound === "true") return;
    input.dataset.recipeBadgesBound = "true";

    const select = document.createElement("select");
    select.multiple = true;
    select.size = 5;
    select.className = input.className || "";
    select.setAttribute("aria-label", "Recipe badges");
    badges.forEach(value => select.add(new Option(value.replace(/-/g, " "), value)));

    try {
      const saved = JSON.parse(input.value || "[]");
      if (Array.isArray(saved)) [...select.options].forEach(option => { option.selected = saved.includes(option.value); });
    } catch { }

    input.style.display = "none";
    input.parentNode.insertBefore(select, input);
    const hint = document.createElement("small");
    hint.textContent = "Hold Ctrl + Click to select multiple badges";
    hint.style.display = "block";
    hint.style.marginTop = "6px";
    hint.style.color = "#9aa7bd";
    input.parentNode.insertBefore(hint, input);

    const syncBadges = () => {
      const selected = [...select.selectedOptions].map(option => option.value);
      const val = JSON.stringify(selected);
      setNativeValue(input, val);
      if (selected.length > 0) {
        uncheckEmptyValue(input);
      }
    };

    select.addEventListener("change", syncBadges);
    select.addEventListener("input", syncBadges);

    const form = input.closest("form");
    if (form && form.dataset.recipeBadgesSubmitBound !== "true") {
      form.dataset.recipeBadgesSubmitBound = "true";
      form.addEventListener("submit", syncBadges, true);
    }

    syncBadges();
  }

  function bind() {
    document.querySelectorAll(".opblock").forEach(opblock => {
      hideIsNewPick(opblock);
      bindTypeCategories(opblock);
      bindBadges(opblock);
    });
  }

  new MutationObserver(bind).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(bind, 500);
  bind();
})();
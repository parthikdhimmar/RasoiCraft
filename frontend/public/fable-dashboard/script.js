const recipes = [
  { title: "Paneer Butter Masala", stage: "#F7D7DE" },
  { title: "Masala Dosa", stage: "#F5E3CD" },
  { title: "Butter Pav Bhaji", stage: "#F5D9CF" },
  { title: "Hariyali Chicken", stage: "#EEF4C7" },
  { title: "Gulab Jamun", stage: "#F5E3CD" }
];

const field = document.querySelector(".orbit-field");
const items = [...document.querySelectorAll(".wheel-item")];
let titleWindow = document.querySelector(".recipe-title-window");
let titleCurrent = document.querySelector(".recipe-title-current");
let titleNext = document.querySelector(".recipe-title-next");
const aura = document.querySelector(".stage-aura");
const crumbs = [...document.querySelectorAll(".orbit-field .crumb")];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let activeIndex = 0;
let ingredientStep = 0;
let busy = false;
let cycleTimer;
const transitionMs = 900;
const holdMs = 1800;
const firstHoldMs = 2500;
const mod = (n, length = items.length) => (n + length) % length;

/* Six ingredient positions around the visible left side of the circle. */
const ingredientSlots = [
  { x: .05, y: .22 }, // 1 - top left
  { x: .38, y: .14 }, // 2 - top right
  { x: .55, y: .36 }, // 3 - right
  { x: .50, y: .68 }, // 4 - bottom right
  { x: .30, y: .84 }, // 5 - bottom
  { x: .1, y: .65 }  // 6 - left
];
function ingredientPoint(slot, slotIndex, rect) {
  const moveLeft = rect.width <= 700 ? 0 : (slotIndex === 5 ? 90 : 0);

  return {
    x: Math.max(1, slot.x * rect.width - moveLeft),
    y: slot.y * rect.height
  };
}/* Curved mid-points used while each ingredient moves to the next slot. */
const ingredientVia = [
  { x: .23, y: .10 },
  { x: .52, y: .20 },
  { x: .60, y: .53 },
  { x: .42, y: .80 },
  { x: .16, y: .82 },
  { x: .03, y: .42 }
];
const mobileIngredientSlots = [
  { x: .16, y: .18 },
  { x: .52, y: .10 },
  { x: .84, y: .29 },
  { x: .84, y: .68 },
  { x: .52, y: .88 },
  { x: .16, y: .68 }
];
const mobileIngredientVia = [
  { x: .34, y: .08 },
  { x: .72, y: .14 },
  { x: .90, y: .49 },
  { x: .70, y: .84 },
  { x: .32, y: .86 },
  { x: .08, y: .42 }
];

/* Each circle slot has its own resting angle.
   On every recipe change all six icons move clockwise to the next slot,
   rotate with the curve, overshoot slightly, then settle. */
const ingredientAngles = [-48, 8, 64, 122, 188, 246];
const ingredientIconOffsets = [-8, 10, -4, 6, -12, 14];

function ingredientAngle(slotIndex, crumbIndex) {
  return ingredientAngles[slotIndex] +
    ingredientIconOffsets[crumbIndex % ingredientIconOffsets.length];
}

function geometry() {
  const rect = field.getBoundingClientRect();
  const size = items[0]?.getBoundingClientRect().width || 350;
  const mobile = rect.width <= 700;

  if (mobile) {
    return {
      w: rect.width,
      h: rect.height,
      size,
      center: { x: rect.width * 0.52, y: rect.height * 0.53, s: 1.02, rot: 0 },
      top: { x: rect.width * 0.94, y: 0, s: .94, rot: -108 },
      bottom: { x: rect.width * 0.94, y: rect.height - size * 0.10, s: .94, rot: 108 },
      far: { x: rect.width + size * 0.70, y: rect.height * 0.52, s: .82, rot: 180 }
    };
  }

  return {
    w: rect.width,
    h: rect.height,
    size,
    center: { x: rect.width * 0.69, y: rect.height * 0.50, s: 1.06, rot: 0 },
    top: { x: rect.width * 0.94, y: 0, s: 1.10, rot: -108 },
    bottom: { x: rect.width * 0.94, y: rect.height - size * 0.10, s: 1.10, rot: 108 },
    far: { x: rect.width + size * 0.65, y: rect.height * 0.50, s: 0.90, rot: 180 }
  };
}

function toTransform(position) {
  return `translate3d(${position.x}px, ${position.y}px, 0) translate(-50%, -50%) scale(${position.s}) rotate(${position.rot}deg)`;
}

function place(item, position, opacity, zIndex) {
  item.style.transform = toTransform(position);
  item.style.opacity = opacity;
  item.style.zIndex = zIndex;
}

function setStable(index) {
  const g = geometry();

  const next = mod(index + 1);
  const previous = mod(index - 1);
  const hidden = mod(index + 2);

  /* Reset every plate first so the fifth plate never keeps a stale position. */
  items.forEach(item => {
    item.classList.remove("is-center");
    item.style.opacity = "0";
    item.style.zIndex = "0";
  });

  items[index].classList.add("is-center");

  place(items[index], g.center, "1", "7");
  place(items[next], g.top, "1", "6");
  place(items[previous], g.bottom, "1", "5");
  place(items[hidden], g.far, "0", "1");
}

function key(position, opacity, offset) {
  return { transform: toTransform(position), opacity, offset };
}
function mix(a, b, amount) {
  return a + (b - a) * amount;
}


function setIngredients() {
  const rect = field.getBoundingClientRect();
  const slots = rect.width <= 700 ? mobileIngredientSlots : ingredientSlots;

  crumbs.forEach((crumb, index) => {
    const slotIndex = mod(
      index + ingredientStep,
      slots.length
    );

    const slot = slots[slotIndex];
    const point = ingredientPoint(slot, slotIndex, rect);
    const angle = ingredientAngle(slotIndex, index);

    crumb.style.left = `${point.x}px`;
    crumb.style.top = `${point.y}px`;
    crumb.style.opacity = "1";

    crumb.style.transform =
      `translate(-50%, -50%) rotate(${angle}deg) scale(1)`;
  });
}

function rotateIngredients() {
  const rect = field.getBoundingClientRect();
  const slots = rect.width <= 700 ? mobileIngredientSlots : ingredientSlots;
  const vias = rect.width <= 700 ? mobileIngredientVia : ingredientVia;

  const animations = crumbs.map((crumb, index) => {
    const fromIndex = mod(index + ingredientStep, slots.length);
    const toIndex = mod(fromIndex + 1, slots.length);

   const from = ingredientPoint(
  slots[fromIndex],
  fromIndex,
  rect
);

const via = ingredientPoint(
  vias[fromIndex],
  fromIndex,
  rect
);

const to = ingredientPoint(
  slots[toIndex],
  toIndex,
  rect
);
    let fromAngle = ingredientAngle(fromIndex, index);
    let toAngle = ingredientAngle(toIndex, index);

    /* Always rotate clockwise. The last slot wraps smoothly to the first. */
    while (toAngle <= fromAngle) {
      toAngle += 360;
    }

    const delta = toAngle - fromAngle;
    const midAngle = fromAngle + delta * 0.58 + 28;
    const settleAngle = toAngle + 10;

    const nearTo = {
      x: to.x + (via.x - to.x) * 0.16,
      y: to.y + (via.y - to.y) * 0.16
    };

    return crumb.animate(
      [
        {
        left: `${from.x}px`,
top: `${from.y}px`,


          transform:
            `translate(-50%, -50%) rotate(${fromAngle}deg) scale(1)`,
          filter: "drop-shadow(0 5px 8px rgba(33,26,20,.12))",
          offset: 0
        },
        {
          left: `${via.x}px`,
top: `${via.y}px`,
          transform:
            `translate(-50%, -50%) rotate(${midAngle}deg) scale(1.14)`,
          filter: "drop-shadow(0 9px 14px rgba(33,26,20,.20))",
          offset: 0.52
        },
        {
          left: `${nearTo.x}px`,
top: `${nearTo.y}px`,
          transform:
            `translate(-50%, -50%) rotate(${settleAngle}deg) scale(1.05)`,
          filter: "drop-shadow(0 7px 11px rgba(33,26,20,.16))",
          offset: 0.84
        },
        {
         left: `${to.x}px`,
top: `${to.y}px`,
          transform:
            `translate(-50%, -50%) rotate(${toAngle}deg) scale(1)`,
          filter: "drop-shadow(0 5px 8px rgba(33,26,20,.12))",
          offset: 1
        }
      ],
      {
        duration: transitionMs,
        easing: "cubic-bezier(.72,0,.20,1)",
        fill: "forwards"
      }
    );
  });

  ingredientStep = mod(ingredientStep + 1, slots.length);
  return animations;
}

function scheduleNext(delay = holdMs) {
  clearTimeout(cycleTimer);
  cycleTimer = setTimeout(changeRecipe, delay);
}

async function changeRecipe() {
  if (busy || document.hidden) {
    scheduleNext(500);
    return;
  }

  busy = true;

  const g = geometry();
  const current = activeIndex;
  const next = mod(activeIndex + 1);
  const previous = mod(activeIndex - 1);
  const hidden = mod(activeIndex + 2);

field.classList.add("is-switching");

/* Change color immediately */
field.style.setProperty(
  "--stage-color",
  recipes[next].stage
);

  titleWindow = titleWindow || document.querySelector(".recipe-title-window");
  titleCurrent = titleCurrent || document.querySelector(".recipe-title-current");
  titleNext = titleNext || document.querySelector(".recipe-title-next");

  if (titleNext) {
    titleNext.textContent = recipes[next].title;
    titleNext.setAttribute("aria-hidden", "false");
  }
  if (titleWindow) {
    titleWindow.classList.add("is-changing");
  }

  /* Wait so the new recipe name displays BEFORE the plate image swoops into center */
  await new Promise(resolve => setTimeout(resolve, 450));

  const ingredientAnimations = rotateIngredients();

  aura.classList.remove("is-changing");
  void aura.offsetWidth;
  aura.classList.add("is-changing");

const incomingPath = [


  key(g.top, 1, 0),

  key({
    x: mix(g.top.x, g.center.x, 0.25),
    y: mix(g.top.y, g.center.y, 0.25),
    s: mix(g.top.s, g.center.s, 0.25),
    rot: -81
  }, 1, 0.25),

  key({
    x: mix(g.top.x, g.center.x, 0.55),
    y: mix(g.top.y, g.center.y, 0.55),
    s: mix(g.top.s, g.center.s, 0.55),
    rot: -49
  }, 1, 0.55),

  key({
    x: mix(g.top.x, g.center.x, 0.82),
    y: mix(g.top.y, g.center.y, 0.82),
    s: mix(g.top.s, g.center.s, 0.82),
    rot: -19
  }, 1, 0.82),

  key(g.center, 1, 1)

];

const leavingPath = [

  key(g.center, 1, 0),

  key({
    x: mix(g.center.x, g.bottom.x, 0.25),
    y: mix(g.center.y, g.bottom.y, 0.25),
    s: mix(g.center.s, g.bottom.s, 0.25),
    rot: 27
  }, 1, 0.25),

  key({
    x: mix(g.center.x, g.bottom.x, 0.55),
    y: mix(g.center.y, g.bottom.y, 0.55),
    s: mix(g.center.s, g.bottom.s, 0.55),
    rot: 59
  }, 1, 0.55),

  key({
    x: mix(g.center.x, g.bottom.x, 0.82),
    y: mix(g.center.y, g.bottom.y, 0.82),
    s: mix(g.center.s, g.bottom.s, 0.82),
    rot: 89
  }, 1, 0.82),

  key(g.bottom, 1, 1)

];

const oldBottomPath = [

  key(g.bottom, 1, 0),

  key(g.bottom, 1, 0.35),

  key(g.bottom, 0, 0.70),

  key(g.bottom, 0, 1)

];

const newTopPath = [

  key(g.top, 0, 0),

  key(g.top, 0, 0.35),

  key(g.top, 0.25, 0.60),

  key(g.top, 1, 1)

];

  const options = {
    duration: transitionMs,
easing: "cubic-bezier(.62,.02,.22,1)",
fill: "both"
  };

  items[next].style.zIndex = "8";
  items[current].style.zIndex = "7";
  items[hidden].style.zIndex = "6";
  items[previous].style.zIndex = "4";

  const plateAnimations = [
    items[next].animate(incomingPath, options),
    items[current].animate(leavingPath, options),
    items[previous].animate(oldBottomPath, options),
    items[hidden].animate(newTopPath, options)
  ];

  await Promise.all([
    ...plateAnimations.map(animation => animation.finished.catch(() => {})),
    ...ingredientAnimations.map(animation => animation.finished.catch(() => {}))
  ]);

/* Remove old animation effects first */

plateAnimations.forEach(
  animation => animation.cancel()
);

ingredientAnimations.forEach(
  animation => animation.cancel()
);


/* Then set exact final positions */

activeIndex = next;

setStable(activeIndex);

setIngredients();

  if (titleCurrent) {
    titleCurrent.textContent = recipes[activeIndex].title;
  }
  if (titleNext) {
    titleNext.textContent = recipes[mod(activeIndex + 1)].title;
    titleNext.setAttribute("aria-hidden", "true");
  }
  if (titleWindow) {
    titleWindow.classList.remove("is-changing");
  }

  field.classList.remove("is-switching");
  aura.classList.remove("is-changing");
  busy = false;
  scheduleNext();
}

function resetLayout() {
  if (!busy) {
    setStable(activeIndex);
    setIngredients();
  }
}

window.addEventListener("resize", resetLayout);

document.body.classList.remove("in");
field.style.setProperty("--stage-color", recipes[0].stage);
setStable(activeIndex);
setIngredients();

titleWindow = titleWindow || document.querySelector(".recipe-title-window");
titleCurrent = titleCurrent || document.querySelector(".recipe-title-current");
titleNext = titleNext || document.querySelector(".recipe-title-next");

if (titleCurrent) {
  titleCurrent.textContent = recipes[0].title;
}
if (titleNext) {
  titleNext.textContent = recipes[1].title;
  titleNext.setAttribute("aria-hidden", "true");
}

setTimeout(() => {
  document.body.classList.add("in");
}, 90);

if (!reduceMotion && items.length === recipes.length) {
  scheduleNext(firstHoldMs);
}

const magnet = document.querySelector(".magnetic");

if (magnet) {
  magnet.addEventListener("mousemove", event => {
    const rect = magnet.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    magnet.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
  });

  magnet.addEventListener("mouseleave", () => {
    magnet.style.transform = "translate(0,0)";
  });

  magnet.addEventListener("click", event => {
    const rect = magnet.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.style.left = `${event.clientX - rect.left}px`;
    ripple.style.top = `${event.clientY - rect.top}px`;
    ripple.style.width = ripple.style.height = `${Math.max(rect.width, rect.height)}px`;
    magnet.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  });
}


/* Dashboard hero search */
function submitDashboardSearch(event) {
  event.preventDefault();

  const input = document.getElementById("heroSearch");
  const query = input ? input.value.trim() : "";

  window.top.location.hash = query
    ? `#/search?q=${encodeURIComponent(query)}`
    : "#/recipes";
}

/* =========================================================
   FABLE DASHBOARD THEME SYNC (Light & Dark Mode)
   ========================================================= */
function syncDashboardTheme(themeName) {
  let activeTheme = themeName;
  if (!activeTheme) {
    try {
      if (window.parent && window.parent !== window && window.parent.document && window.parent.document.documentElement) {
        activeTheme = window.parent.document.documentElement.getAttribute("data-theme");
      }
    } catch (e) {}
  }
  if (!activeTheme) {
    try {
      activeTheme = localStorage.getItem("rc_theme") || localStorage.getItem("ss_theme");
    } catch (e) {}
  }
  if (!activeTheme) {
    try {
      const params = new URLSearchParams(window.location.search);
      activeTheme = params.get("theme");
    } catch (e) {}
  }
  if (activeTheme !== "dark" && activeTheme !== "light") {
    activeTheme = "light";
  }

  const isDark = activeTheme === "dark";
  document.documentElement.setAttribute("data-theme", activeTheme);
  document.documentElement.classList.toggle("dark-theme", isDark);
  document.documentElement.classList.toggle("light-theme", !isDark);

  if (document.body) {
    document.body.setAttribute("data-theme", activeTheme);
    document.body.classList.toggle("dark-theme", isDark);
    document.body.classList.toggle("light-theme", !isDark);
    document.body.style.setProperty(
      "background-image",
      isDark
        ? 'url("assets/dashboard_background_black.png")'
        : 'url("assets/dashboard-background.png")',
      "important"
    );
    document.body.style.setProperty(
      "background-color",
      isDark ? "#0c0a08" : "#fff9f3",
      "important"
    );
  }
}

window.syncDashboardTheme = syncDashboardTheme;

// Initial sync on load
syncDashboardTheme();

// Listen for live theme change messages from parent window
window.addEventListener("message", function (event) {
  if (event && event.data && event.data.type === "THEME_CHANGE") {
    syncDashboardTheme(event.data.theme);
  }
});

// Listen for localStorage changes across frames
window.addEventListener("storage", function (event) {
  if (!event || event.key === "rc_theme" || event.key === "ss_theme") {
    syncDashboardTheme(event ? event.newValue : null);
  }
});

// Observe parent html[data-theme] directly for zero-latency sync
try {
  if (window.parent && window.parent !== window && window.parent.document && window.parent.document.documentElement) {
    const parentHtml = window.parent.document.documentElement;
    const observer = new MutationObserver(function () {
      const t = parentHtml.getAttribute("data-theme");
      if (t === "dark" || t === "light") {
        syncDashboardTheme(t);
      }
    });
    observer.observe(parentHtml, { attributes: true, attributeFilter: ["data-theme", "class"] });
  }
} catch (e) {}


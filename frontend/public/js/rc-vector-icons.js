/**
 * RasoiCraft Master Vector Color Icons Registry
 * Custom-crafted culinary vector icons matching Indian culinary standards
 * (FSSAI Veg Green Dot, FSSAI Non-Veg Red Triangle, Chef Hat with Utensils, and Dish Vectors)
 */
(function () {
  'use strict';

  const RC_ICONS = {
    // 1. Official Indian Food Safety (FSSAI) Standard Symbols
    // Authentic green square with green filled dot (FSSAI Vegetarian Mark)
    veg: `<svg class="rc-fssai-icon rc-fssai-veg" viewBox="0 0 24 24" width="16" height="16" aria-label="Pure Vegetarian" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#ffffff" stroke="#16a34a" stroke-width="2.4"/>
      <circle cx="12" cy="12" r="5.2" fill="#16a34a"/>
    </svg>`,

    // Authentic red square with red filled upward triangle (FSSAI Non-Vegetarian Mark)
    nonveg: `<svg class="rc-fssai-icon rc-fssai-nonveg" viewBox="0 0 24 24" width="16" height="16" aria-label="Non-Vegetarian" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#ffffff" stroke="#dc2626" stroke-width="2.4"/>
      <polygon points="12,5.2 18.8,17.2 5.2,17.2" fill="#dc2626"/>
    </svg>`,

    // 2. Chef Hat with Crossed Spoon & Spatula (RasoiCraft Styled & High Contrast)
    chefHat: `<svg class="rc-vec-icon rc-chef-hat-icon" viewBox="0 0 100 100" width="24" height="24" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <!-- Hat Crown Puffs -->
      <path d="M26 48 C18 45 14 36 16 27 C18 18 27 15 34 18 C38 9 50 7 58 10 C65 12 69 17 70 21 C77 18 86 23 87 32 C88 40 83 46 74 48" fill="#ffffff" stroke="#ea580c" stroke-width="4.5" stroke-linejoin="round"/>
      <!-- Inner Pleats -->
      <path d="M37 43 C36 34 38 27 42 21" stroke="#ea580c" stroke-width="3" stroke-linecap="round" fill="none"/>
      <path d="M51 43 C52 33 53 25 54 18" stroke="#ea580c" stroke-width="3" stroke-linecap="round" fill="none"/>
      <path d="M64 43 C65 34 63 27 60 21" stroke="#ea580c" stroke-width="3" stroke-linecap="round" fill="none"/>
      <!-- Hat Band -->
      <path d="M26 49 Q50 44 74 49 L71 61 Q50 56 29 61 Z" fill="#fff7ed" stroke="#ea580c" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M28 55 Q50 50 72 55" stroke="#ea580c" stroke-width="2.4" fill="none"/>
      <!-- Crossed Spoon: Bowl at Top-Left, Handle down to Bottom-Right -->
      <line x1="74" y1="92" x2="38" y2="67" stroke="#292524" stroke-width="5.5" stroke-linecap="round"/>
      <ellipse cx="26" cy="60" rx="9" ry="6.5" transform="rotate(-32 26 60)" fill="#fef3c7" stroke="#292524" stroke-width="4"/>
      <!-- Crossed Spatula: Slotted head at Top-Right, Handle down to Bottom-Left -->
      <line x1="26" y1="92" x2="62" y2="67" stroke="#292524" stroke-width="5.5" stroke-linecap="round"/>
      <rect x="66" y="54" width="15" height="12" rx="2.5" transform="rotate(32 73.5 60)" fill="#fed7aa" stroke="#292524" stroke-width="4"/>
      <line x1="72" y1="57" x2="76" y2="64" stroke="#292524" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,

    chefHatMono: `<svg class="rc-vec-icon rc-chef-hat-mono" viewBox="0 0 100 100" width="24" height="24" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M26 48 C18 45 14 36 16 27 C18 18 27 15 34 18 C38 9 50 7 58 10 C65 12 69 17 70 21 C77 18 86 23 87 32 C88 40 83 46 74 48" fill="#ffffff" stroke="#1c1917" stroke-width="5" stroke-linejoin="round"/>
      <path d="M37 43 C36 34 38 27 42 21" stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M51 43 C52 33 53 25 54 18" stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M64 43 C65 34 63 27 60 21" stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M26 49 Q50 44 74 49 L71 61 Q50 56 29 61 Z" fill="#ffffff" stroke="#1c1917" stroke-width="5" stroke-linejoin="round"/>
      <path d="M28 55 Q50 50 72 55" stroke="#1c1917" stroke-width="2.5" fill="none"/>
      <line x1="74" y1="92" x2="38" y2="67" stroke="#1c1917" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="26" cy="60" rx="9" ry="6.5" transform="rotate(-32 26 60)" fill="#1c1917"/>
      <line x1="26" y1="92" x2="62" y2="67" stroke="#1c1917" stroke-width="6" stroke-linecap="round"/>
      <rect x="66" y="54" width="15" height="12" rx="2.5" transform="rotate(32 73.5 60)" fill="#1c1917"/>
      <line x1="72" y1="57" x2="76" y2="64" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,

    // 3. Category Vector Color Icons (Authentic Indian Culinary Concepts)
    sabji: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 13 C3 18.5 7 21 12 21 C17 21 21 18.5 21 13 Z" fill="#ea580c" opacity="0.22"/>
      <path d="M2 13 C2 18.5 6.5 21 12 21 C17.5 21 22 18.5 22 13 L2 13 Z" fill="none" stroke="#ea580c" stroke-width="2"/>
      <path d="M7 11 C7 7 9 5 12 5 C15 5 17 7 17 11" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12" cy="10" r="2.5" fill="#f59e0b"/>
      <circle cx="8.5" cy="12" r="2" fill="#16a34a"/>
      <circle cx="15.5" cy="12" r="2" fill="#ef4444"/>
    </svg>`,

    dal: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 12 C3 18 7 21 12 21 C17 21 21 18 21 12 Z" fill="#f59e0b" opacity="0.32"/>
      <path d="M2 12 C2 18 6.5 21 12 21 C17.5 21 22 18 22 12 Z" fill="none" stroke="#d97706" stroke-width="2"/>
      <ellipse cx="12" cy="12" rx="10" ry="3.5" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
      <circle cx="12" cy="12" r="1.8" fill="#ea580c"/>
      <circle cx="9" cy="12.5" r="1" fill="#78350f"/>
      <circle cx="15" cy="12.2" r="1" fill="#16a34a"/>
      <path d="M10 5 Q11 3 10 2 M14 5 Q15 3 14 2" stroke="#ea580c" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </svg>`,

    rice: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 13 C3 18.5 7 21 12 21 C17 21 21 18.5 21 13 Z" fill="#f59e0b" opacity="0.18"/>
      <path d="M2 13 C2 18.5 6.5 21 12 21 C17.5 21 22 18.5 22 13 Z" fill="none" stroke="#d97706" stroke-width="2"/>
      <path d="M3.5 13 C5 8.5 19 8.5 20.5 13 Z" fill="#ffffff" stroke="#d97706" stroke-width="1.8"/>
      <path d="M9 10 Q10 7 12 7 Q14 7 15 10" stroke="#16a34a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <circle cx="12" cy="6" r="1.2" fill="#16a34a"/>
    </svg>`,

    sweets: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <ellipse cx="12" cy="18" rx="8" ry="3" fill="#ea580c" opacity="0.22"/>
      <circle cx="12" cy="10" r="5" fill="#f59e0b" stroke="#d97706" stroke-width="1.8"/>
      <circle cx="7" cy="14" r="4" fill="#d97706" stroke="#b45309" stroke-width="1.6"/>
      <circle cx="17" cy="14" r="4" fill="#d97706" stroke="#b45309" stroke-width="1.6"/>
      <circle cx="12" cy="9" r="1.2" fill="#16a34a"/>
      <circle cx="8" cy="13" r="0.9" fill="#16a34a"/>
      <circle cx="16" cy="13" r="0.9" fill="#16a34a"/>
      <path d="M4 18 Q12 23 20 18" stroke="#d97706" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`,

    chaat: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <polygon points="12,3 21,19 3,19" fill="#fef3c7" stroke="#d97706" stroke-width="2" stroke-linejoin="round"/>
      <polygon points="12,6 19,18 5,18" fill="#f59e0b" opacity="0.55"/>
      <circle cx="10" cy="14" r="1.6" fill="#16a34a"/>
      <circle cx="14" cy="14" r="1.6" fill="#ef4444"/>
      <circle cx="12" cy="11" r="1.3" fill="#78350f"/>
    </svg>`,

    breakfast: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <ellipse cx="11" cy="13" rx="8" ry="6" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <circle cx="11" cy="13" r="3.2" fill="#f59e0b"/>
      <line x1="17.5" y1="17" x2="22" y2="21" stroke="#ea580c" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`,

    salad: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 12 C3 18 7 21 12 21 C17 21 21 18 21 12 Z" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
      <circle cx="8" cy="9.5" r="2.4" fill="#ef4444"/>
      <circle cx="16" cy="9.5" r="2.4" fill="#ef4444"/>
      <circle cx="12" cy="8" r="2.2" fill="#22c55e"/>
      <path d="M7 11 Q12 6 17 11" stroke="#15803d" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`,

    drinks: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M5 4 L7 20 C7 21 8 22 9 22 L15 22 C16 22 17 21 17 20 L19 4 Z" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <path d="M6.5 9 L17.5 9 L16.8 18 C16.5 19 16 20 15 20 L9 20 C8 20 7.5 19 7.2 18 Z" fill="#f59e0b" opacity="0.5"/>
      <line x1="13" y1="2" x2="16" y2="12" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <circle cx="10" cy="14" r="1.5" fill="#ffffff" opacity="0.8"/>
      <circle cx="13" cy="16" r="1" fill="#ffffff" opacity="0.8"/>
    </svg>`,

    chutney: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="6" y="8" width="12" height="13" rx="3" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <path d="M7 11 Q12 13 17 11 L17 18 C17 19.5 16 20 14.5 20 L9.5 20 C8 20 7 19.5 7 18 Z" fill="#16a34a" opacity="0.6"/>
      <rect x="7" y="5" width="10" height="3" rx="1.5" fill="#ea580c"/>
    </svg>`,

    tandoor: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <line x1="12" y1="2" x2="12" y2="22" stroke="#78716c" stroke-width="2" stroke-linecap="round"/>
      <rect x="8" y="5" width="8" height="4" rx="1.5" fill="#f59e0b" stroke="#d97706" stroke-width="1.5"/>
      <rect x="9" y="10" width="6" height="3" rx="1" fill="#16a34a" stroke="#15803d" stroke-width="1.5"/>
      <rect x="8" y="14" width="8" height="4" rx="1.5" fill="#ea580c" stroke="#c2410c" stroke-width="1.5"/>
    </svg>`,

    biryani: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <ellipse cx="12" cy="14" rx="9" ry="5" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
      <path d="M5 14 Q12 8 19 14" fill="#f59e0b" stroke="#d97706" stroke-width="1.8"/>
      <circle cx="10" cy="13" r="1.5" fill="#ea580c"/>
      <circle cx="14" cy="12" r="1.5" fill="#16a34a"/>
      <path d="M8 8 Q10 4 9 2 M15 8 Q17 4 16 2" stroke="#ea580c" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </svg>`,

    chinese: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 13 C3 18.5 7 21 12 21 C17 21 21 18.5 21 13 Z" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
      <line x1="7" y1="4" x2="16" y2="13" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="10" y1="3" x2="18" y2="12" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M8 14 Q12 12 16 14" stroke="#f59e0b" stroke-width="2" fill="none"/>
    </svg>`,

    frozen: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M7 14 C7 8 10 3 12 3 C14 3 17 8 17 14 L7 14 Z" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
      <line x1="12" y1="14" x2="12" y2="21" stroke="#d97706" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="11" cy="8" r="0.8" fill="#16a34a"/>
      <circle cx="13" cy="10" r="0.8" fill="#16a34a"/>
    </svg>`,

    seafood: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 12 C8 7 16 7 21 12 C16 17 8 17 3 12 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
      <polygon points="3,12 1,9 1,15" fill="#0284c7"/>
      <circle cx="16" cy="12" r="1.5" fill="#0369a1"/>
    </svg>`,

    egg: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M12 2 C8 2 5 7 5 13 C5 18 8 22 12 22 C16 22 19 18 19 13 C19 7 16 2 12 2 Z" fill="#ffffff" stroke="#ea580c" stroke-width="2"/>
      <circle cx="12" cy="13" r="4" fill="#f59e0b"/>
    </svg>`,

    // 4. Metrics & Nutrition Vector Icons
    time: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <circle cx="12" cy="13" r="8" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <polyline points="12 9 12 13 15 15" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <line x1="12" y1="2" x2="12" y2="4" stroke="#ea580c" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`,

    clock: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <circle cx="12" cy="12" r="9" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <polyline points="12 7 12 12 15 15" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </svg>`,

    calories: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M12 2 C12 2 17 7 17 13 C17 17.5 14.5 21 12 21 C9.5 21 7 17.5 7 13 C7 7 12 2 12 2 Z" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
      <path d="M12 9 C12 9 14.5 12 14.5 15 C14.5 17 13.5 19 12 19 C10.5 19 9.5 17 9.5 15 C9.5 12 12 9 12 9 Z" fill="#ea580c"/>
    </svg>`,

    lightning: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" fill="#f59e0b" stroke="#d97706" stroke-width="1.8" stroke-linejoin="round"/>
    </svg>`,

    servings: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <circle cx="9" cy="7" r="4" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
    </svg>`,

    // 5. Ingredient Measurement Unit Filters
    spoon: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <ellipse cx="8" cy="8" rx="5" ry="3.5" transform="rotate(-45 8 8)" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
      <line x1="10.5" y1="10.5" x2="20" y2="20" stroke="#ea580c" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,

    cup: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M4 6 L5 16 C5 18 7 19 9 19 L13 19 C15 19 17 18 17 16 L18 6 Z" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <path d="M18 9 C20 9 21.5 10.5 21.5 12.5 C21.5 14.5 20 16 18 16" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <line x1="7" y1="11" x2="10" y2="11" stroke="#ea580c" stroke-width="1.6"/>
      <line x1="7" y1="14" x2="12" y2="14" stroke="#ea580c" stroke-width="1.6"/>
    </svg>`,

    scale: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="3" y="13" width="18" height="8" rx="2" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <line x1="12" y1="4" x2="12" y2="13" stroke="#ea580c" stroke-width="2"/>
      <line x1="6" y1="4" x2="18" y2="4" stroke="#ea580c" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="12" cy="17" r="1.8" fill="#ea580c"/>
    </svg>`,

    beaker: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M6 3 L18 3 M7 3 L7 9 L3 19 C2.5 20 3.2 21 4.5 21 L19.5 21 C20.8 21 21.5 20 21 19 L17 9 L17 3" fill="#fff7ed" stroke="#ea580c" stroke-width="2" stroke-linejoin="round"/>
      <path d="M6 16 Q12 18 18 16 L19.5 21 L4.5 21 Z" fill="#fed7aa"/>
    </svg>`,

    count: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="3" y="4" width="18" height="16" rx="3" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <line x1="7" y1="9" x2="9" y2="7" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="9" y1="7" x2="9" y2="15" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M13 11 C13 9 16 9 16 11 C16 13 13 15 17 15" fill="none" stroke="#ea580c" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,

    pinch: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M12 3 C10 3 9 5 9 7 C9 9 11 11 11 13 L11 20" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <path d="M14 6 C14 8 13 10 13 12 L13 20" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12" cy="18" r="0.8" fill="#ea580c"/>
      <circle cx="10" cy="20" r="0.8" fill="#ea580c"/>
      <circle cx="14" cy="20" r="0.8" fill="#ea580c"/>
    </svg>`,

    salt: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="7" y="9" width="10" height="12" rx="2" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <path d="M9 9 L9 5 C9 4 10 3 12 3 C14 3 15 4 15 5 L15 9" fill="none" stroke="#ea580c" stroke-width="2"/>
      <circle cx="12" cy="6" r="0.7" fill="#ea580c"/>
      <circle cx="10" cy="13" r="0.8" fill="#ea580c"/>
      <circle cx="14" cy="14" r="0.8" fill="#ea580c"/>
    </svg>`,

    ruler: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="3" y="7" width="18" height="10" rx="1.5" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <line x1="7" y1="7" x2="7" y2="11" stroke="#ea580c" stroke-width="1.8"/>
      <line x1="11" y1="7" x2="11" y2="13" stroke="#ea580c" stroke-width="1.8"/>
      <line x1="15" y1="7" x2="15" y2="11" stroke="#ea580c" stroke-width="1.8"/>
    </svg>`,

    // 6. Kitchen Tools & Storage
    knife: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M3 14 L15 14 Q21 14 21 9 L8 9 Z" fill="#e7e5e4" stroke="#44403c" stroke-width="2" stroke-linejoin="round"/>
      <rect x="2" y="11" width="5" height="4" rx="1" fill="#78350f" stroke="#44403c" stroke-width="1.5"/>
    </svg>`,

    cutlery: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <line x1="5" y1="3" x2="5" y2="21" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <path d="M3 3 L7 3 L6 9 C6 10 5.5 11 5 11 C4.5 11 4 10 4 9 Z" fill="#fed7aa" stroke="#ea580c" stroke-width="1.5"/>
      <line x1="19" y1="3" x2="19" y2="21" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
      <path d="M16 3 L19 3 C20.5 3 21 6 21 9 L19 9 Z" fill="#fed7aa" stroke="#ea580c" stroke-width="1.5"/>
    </svg>`,

    ice: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <line x1="12" y1="2" x2="12" y2="22" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>
      <line x1="3.3" y1="7" x2="20.7" y2="17" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>
      <line x1="3.3" y1="17" x2="20.7" y2="7" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="2" fill="#38bdf8"/>
    </svg>`,

    // 7. Actions & Contact Info
    printer: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M6 9V2h12v7" fill="none" stroke="#ea580c" stroke-width="2"/>
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <rect x="6" y="14" width="12" height="8" rx="1" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
    </svg>`,

    pdf: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <polyline points="14 2 14 8 20 8" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
      <line x1="16" y1="13" x2="8" y2="13" stroke="#ea580c" stroke-width="1.8"/>
      <line x1="16" y1="17" x2="8" y2="17" stroke="#ea580c" stroke-width="1.8"/>
    </svg>`,

    photo: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <circle cx="12" cy="13" r="4" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
    </svg>`,

    link: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" fill="none" stroke="#ea580c" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,

    clipboard: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="8" y="2" width="8" height="4" rx="1" fill="#ea580c"/>
      <rect x="4" y="5" width="16" height="16" rx="2" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
    </svg>`,

    pencil: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" fill="#fff7ed" stroke="#ea580c" stroke-width="2" stroke-linejoin="round"/>
    </svg>`,

    phone: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
    </svg>`,

    email: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <rect x="2" y="4" width="20" height="16" rx="2" fill="#fff7ed" stroke="#ea580c" stroke-width="2"/>
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" fill="none" stroke="#ea580c" stroke-width="2"/>
    </svg>`,

    location: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" fill="#fed7aa" stroke="#ea580c" stroke-width="2"/>
      <circle cx="12" cy="10" r="3" fill="#ea580c"/>
    </svg>`,

    shield: `<svg class="rc-vec-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
      <polyline points="9 12 11 14 15 10" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  };

  /**
   * Helper function to get a category-specific vector icon
   * Avoids the duplicate broccoli issue by inspecting category name/id!
   */
  function getCategoryVectorIcon(nameOrSlug, isVeg) {
    const raw = String(nameOrSlug || '').toLowerCase().trim();
    if (raw.includes('sabji') || raw.includes('vegetable')) return RC_ICONS.sabji;
    if (raw.includes('dal') || raw.includes('daal') || raw.includes('lentil')) return RC_ICONS.dal;
    if (raw.includes('biryani')) return RC_ICONS.biryani;
    if (raw.includes('pulao') || raw.includes('rice') || raw.includes('chawal')) return RC_ICONS.rice;
    if (raw.includes('sweet') || raw.includes('mithai') || raw.includes('dessert') || raw.includes('halwa') || raw.includes('kheer')) return RC_ICONS.sweets;
    if (raw.includes('street') || raw.includes('chaat') || raw.includes('samosa') || raw.includes('fast') || raw.includes('snack')) return RC_ICONS.chaat;
    if (raw.includes('breakfast') || raw.includes('nashta') || raw.includes('dosa') || raw.includes('idli')) return RC_ICONS.breakfast;
    if (raw.includes('salad') || raw.includes('raita')) return RC_ICONS.salad;
    if (raw.includes('drink') || raw.includes('beverage') || raw.includes('lassi') || raw.includes('juice') || raw.includes('shake')) return RC_ICONS.drinks;
    if (raw.includes('chutney') || raw.includes('pickle') || raw.includes('achaar')) return RC_ICONS.chutney;
    if (raw.includes('tandoor') || raw.includes('grill') || raw.includes('kebab') || raw.includes('tikka') || raw.includes('roast')) return RC_ICONS.tandoor;
    if (raw.includes('chinese') || raw.includes('noodle') || raw.includes('manchurian')) return RC_ICONS.chinese;
    if (raw.includes('frozen') || raw.includes('kulfi') || raw.includes('ice cream')) return RC_ICONS.frozen;
    if (raw.includes('seafood') || raw.includes('fish') || raw.includes('prawn')) return RC_ICONS.seafood;
    if (raw.includes('egg') || raw.includes('anda')) return RC_ICONS.egg;
    return isVeg === false ? RC_ICONS.nonveg : RC_ICONS.veg;
  }

  window.RC_ICONS = RC_ICONS;
  window.getCategoryVectorIcon = getCategoryVectorIcon;
})();

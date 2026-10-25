<script setup lang="ts">
import { ref, watch, computed, onMounted } from "vue";

type Range = { min: number; max: number; step: number };
type Ranges = {
  mpg: Range;
  milesPerKwh: Range;
  pricePerKwh: Range;
  baseFee: Range; // NEW
  pricePerGallon: Range;
  chargingEfficiency: Range;
  milesToGo: Range;
};

// Nuxt auto-imports useRoute/useRouter
const route = useRoute();
const router = useRouter();

// ---------------------------
// Slider values
// ---------------------------
const mpg = ref(33.3);
const milesPerKwh = ref(3.0);
const pricePerKwh = ref(0.4);
const baseFee = ref(0.0); // per-session/start fee ($)
const pricePerGallon = ref(3.75);
const chargingEfficiency = ref(90); // percent 0–100
const milesToGo = ref(100);

// ---------------------------
// Ranges (with defaults)
// ---------------------------
const DEFAULT_RANGES: Ranges = {
  mpg: { min: 10, max: 70, step: 0.1 },
  milesPerKwh: { min: 0.5, max: 10, step: 0.1 },
  pricePerKwh: { min: 0.01, max: 2.0, step: 0.01 },
  baseFee: { min: 0.0, max: 20.0, step: 0.01 },
  pricePerGallon: { min: 1.0, max: 10, step: 0.01 },
  chargingEfficiency: { min: 50, max: 100, step: 0.01 },
  milesToGo: { min: 1, max: 100, step: 1 },
};
const ranges = ref<Ranges>({ ...DEFAULT_RANGES });

// ---------------------------
// Formatting helpers
// ---------------------------
function decimalsFromStep(step: number) {
  const s = step.toString();
  const i = s.indexOf(".");
  return i === -1 ? 0 : s.length - i - 1;
}
function fmtByStep(value: number, step: number) {
  return value.toFixed(decimalsFromStep(step));
}

// ---------------------------
// Computed costs
// ---------------------------
const costElectric = computed(() => {
  if (milesPerKwh.value <= 0 || chargingEfficiency.value <= 0) return 0;
  const kwhNeeded = milesToGo.value / milesPerKwh.value;
  const energyCost =
    (kwhNeeded / (chargingEfficiency.value / 100.0)) * pricePerKwh.value;
  const sessionFee = Math.max(0, baseFee.value); // apply once
  return energyCost + (kwhNeeded > 0 ? sessionFee : 0);
});
const costGas = computed(() => {
  if (mpg.value <= 0) return 0;
  const gallonsNeeded = milesToGo.value / mpg.value;
  return gallonsNeeded * pricePerGallon.value;
});

// Which side is cheaper?
const cheaperSide = computed<"electric" | "gas" | "tie">(() => {
  if (Math.abs(costElectric.value - costGas.value) < 1e-9) return "tie";
  return costElectric.value < costGas.value ? "electric" : "gas";
});
function amountClass(side: "electric" | "gas") {
  return cheaperSide.value === side
    ? "text-success font-weight-bold"
    : "text-white";
}

// Centered % better/worse stats (kept)
const isElectricCheaper = computed(() => costElectric.value < costGas.value);
const pctElectricCheaper_vsGasCost = computed(
  () =>
    Math.round(
      ((costGas.value - costElectric.value) / (costGas.value || 1)) * 10000
    ) / 100
);
const pctGasMore_vsElectricCost = computed(
  () =>
    Math.round(
      ((costGas.value - costElectric.value) / (costElectric.value || 1)) * 10000
    ) / 100
);
const pctGasCheaper_vsElectricCost = computed(
  () =>
    Math.round(
      ((costElectric.value - costGas.value) / (costElectric.value || 1)) * 10000
    ) / 100
);
const pctElectricMore_vsGasCost = computed(
  () =>
    Math.round(
      ((costElectric.value - costGas.value) / (costGas.value || 1)) * 10000
    ) / 100
);

// ---------------------------
// LocalStorage helpers
// ---------------------------
const STORAGE_KEY = "car-comparison-settings";
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

function saveToLocalStorage() {
  if (typeof window === "undefined") return;
  const data = {
    mpg: mpg.value,
    milesPerKwh: milesPerKwh.value,
    pricePerKwh: pricePerKwh.value,
    baseFee: baseFee.value,
    pricePerGallon: pricePerGallon.value,
    chargingEfficiency: chargingEfficiency.value,
    milesToGo: milesToGo.value,
    ranges: ranges.value,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
function loadFromLocalStorage() {
  if (typeof window === "undefined") return;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    if (typeof data.mpg === "number") mpg.value = data.mpg;
    if (typeof data.milesPerKwh === "number")
      milesPerKwh.value = data.milesPerKwh;
    if (typeof data.pricePerKwh === "number")
      pricePerKwh.value = data.pricePerKwh;
    if (typeof data.baseFee === "number") baseFee.value = data.baseFee;
    if (typeof data.pricePerGallon === "number")
      pricePerGallon.value = data.pricePerGallon;
    if (typeof data.chargingEfficiency === "number")
      chargingEfficiency.value = data.chargingEfficiency;
    if (typeof data.milesToGo === "number") milesToGo.value = data.milesToGo;
    if (data.ranges && typeof data.ranges === "object") {
      ranges.value = { ...DEFAULT_RANGES, ...data.ranges };
    }
  } catch (e) {
    console.warn("Failed to load settings:", e);
  }
}

// Debounced change handler
function onChanged() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    saveToLocalStorage();
    debounceTimer = null;
  }, 1000);
}

// Clamp values to ranges
function clamp(val: number, r: Range) {
  if (Number.isNaN(val)) return r.min;
  return Math.min(r.max, Math.max(r.min, val));
}
function clampAllValuesToRanges() {
  mpg.value = clamp(mpg.value, ranges.value.mpg);
  milesPerKwh.value = clamp(milesPerKwh.value, ranges.value.milesPerKwh);
  pricePerKwh.value = clamp(pricePerKwh.value, ranges.value.pricePerKwh);
  baseFee.value = clamp(baseFee.value, ranges.value.baseFee);
  pricePerGallon.value = clamp(
    pricePerGallon.value,
    ranges.value.pricePerGallon
  );
  chargingEfficiency.value = clamp(
    chargingEfficiency.value,
    ranges.value.chargingEfficiency
  );
  milesToGo.value = clamp(milesToGo.value, ranges.value.milesToGo);
}

// Watch values + ranges and persist (debounced)
watch(
  [
    mpg,
    milesPerKwh,
    pricePerKwh,
    baseFee,
    pricePerGallon,
    chargingEfficiency,
    milesToGo,
    ranges,
  ],
  () => {
    clampAllValuesToRanges();
    onChanged();
  },
  { deep: true }
);

// ---------------------------
// URL <-> State helpers
// ---------------------------
function numFromQuery(qVal: unknown): number | null {
  if (qVal == null) return null;
  const str = Array.isArray(qVal) ? qVal[0] : (qVal as string);
  const n = parseFloat(str);
  return Number.isFinite(n) ? n : null;
}

// Load only the params that exist in the URL (others left as-is)
function loadFromQuery() {
  const q = route.query as Record<string, unknown>;

  // simple values
  const simpleMap: Record<string, (n: number) => void> = {
    mpg: (n) => (mpg.value = n),
    milesPerKwh: (n) => (milesPerKwh.value = n),
    pricePerKwh: (n) => (pricePerKwh.value = n),
    baseFee: (n) => (baseFee.value = n),
    pricePerGallon: (n) => (pricePerGallon.value = n),
    chargingEfficiency: (n) => (chargingEfficiency.value = n),
    milesToGo: (n) => (milesToGo.value = n),
  };
  for (const key in simpleMap) {
    const v = numFromQuery(q[key]);
    if (v !== null) simpleMap[key](v);
  }

  // ranges: r_<key>_<field>
  const rangeKeys = Object.keys(ranges.value) as (keyof Ranges)[];
  const fields: (keyof Range)[] = ["min", "max", "step"];
  for (const rkey of rangeKeys) {
    for (const f of fields) {
      const qKey = `r_${String(rkey)}_${f}`;
      const v = numFromQuery(q[qKey]);
      if (v !== null) {
        (ranges.value[rkey][f] as number) = v;
      }
    }
  }
}

// Build the complete query object from current state
function buildQueryFromState(): Record<string, string> {
  const query: Record<string, string> = {
    mpg: fmtByStep(mpg.value, ranges.value.mpg.step),
    milesPerKwh: fmtByStep(milesPerKwh.value, ranges.value.milesPerKwh.step),
    pricePerKwh: fmtByStep(pricePerKwh.value, ranges.value.pricePerKwh.step),
    baseFee: fmtByStep(baseFee.value, ranges.value.baseFee.step),
    pricePerGallon: fmtByStep(
      pricePerGallon.value,
      ranges.value.pricePerGallon.step
    ),
    chargingEfficiency: fmtByStep(
      chargingEfficiency.value,
      ranges.value.chargingEfficiency.step
    ),
    milesToGo: fmtByStep(milesToGo.value, ranges.value.milesToGo.step),
  };

  // include ranges
  const fields: (keyof Range)[] = ["min", "max", "step"];
  (Object.keys(ranges.value) as (keyof Ranges)[]).forEach((k) => {
    fields.forEach((f) => {
      query[`r_${String(k)}_${f}`] = String(ranges.value[k][f]);
    });
  });

  return query;
}

// Save all state to URL (updates address bar w/o reload)
async function saveToUrl() {
  const query = buildQueryFromState();
  await router.replace({ query }); // overwrites existing query with our full set
}

// ---------------------------
// Mount order: LS -> Query -> clamp
// ---------------------------
onMounted(() => {
  loadFromLocalStorage();
  loadFromQuery(); // URL params override LS if present
  clampAllValuesToRanges();
});

// Dialog state (kept)
const showConfigDialog = ref(false);
function resetRangesToDefaults() {
  ranges.value = JSON.parse(JSON.stringify(DEFAULT_RANGES));
}
</script>

<template>
  <v-container class="my-5">
    <!-- Buttons -->
    <div class="mb-3 d-flex align-center">
      <v-btn
        color="primary"
        density="comfortable"
        @click="showConfigDialog = true"
      >
        Configure Ranges
      </v-btn>
      <v-btn
        class="ml-2"
        color="secondary"
        variant="tonal"
        density="comfortable"
        @click="saveToUrl"
      >
        Save to URL
      </v-btn>
    </div>

    <!-- Accordion: each panel shows current value in the title -->
    <v-expansion-panels class="mb-4" :multiple="false">
      <!-- MPG -->
      <v-expansion-panel>
        <template #title>
          <div class="panel-title">
            <span>MPG (excluding battery bonus)</span>
            <v-chip size="small" color="primary" variant="tonal">
              {{ fmtByStep(mpg, ranges.mpg.step) }}
            </v-chip>
          </div>
        </template>
        <template #text>
          <v-row class="compact-row" align="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="mpg"
                :min="ranges.mpg.min"
                :max="ranges.mpg.max"
                :step="ranges.mpg.step"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-0"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="mpg"
                label="MPG"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>
        </template>
      </v-expansion-panel>

      <!-- Miles per kWh -->
      <v-expansion-panel>
        <template #title>
          <div class="panel-title">
            <span>Miles per kWh</span>
            <v-chip size="small" color="primary" variant="tonal">
              {{ fmtByStep(milesPerKwh, ranges.milesPerKwh.step) }}
            </v-chip>
          </div>
        </template>
        <template #text>
          <v-row class="compact-row" align="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="milesPerKwh"
                :min="ranges.milesPerKwh.min"
                :max="ranges.milesPerKwh.max"
                :step="ranges.milesPerKwh.step"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-0"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="milesPerKwh"
                label="mi/kWh"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>
        </template>
      </v-expansion-panel>

      <!-- Price per kWh (+ Base Fee) -->
      <v-expansion-panel>
        <template #title>
          <div class="panel-title">
            <span>Price per kWh ($)</span>
            <div class="d-flex align-center gap-2">
              <v-chip size="small" color="primary" variant="tonal">
                ${{ fmtByStep(pricePerKwh, ranges.pricePerKwh.step) }}/kWh
              </v-chip>
              <v-chip
                v-if="baseFee > 0"
                size="small"
                color="secondary"
                variant="tonal"
                class="ml-1"
              >
                +${{ fmtByStep(baseFee, ranges.baseFee.step) }} fee
              </v-chip>
            </div>
          </div>
        </template>
        <template #text>
          <!-- $/kWh -->
          <v-row class="compact-row" align="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="pricePerKwh"
                :min="ranges.pricePerKwh.min"
                :max="ranges.pricePerKwh.max"
                :step="ranges.pricePerKwh.step"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-0"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="pricePerKwh"
                label="$ / kWh"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>

          <!-- Base Fee -->
          <v-row class="compact-row" align="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="baseFee"
                :min="ranges.baseFee.min"
                :max="ranges.baseFee.max"
                :step="ranges.baseFee.step"
                label="One-time session/base fee ($)"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-1"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="baseFee"
                label="Base fee ($)"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>
        </template>
      </v-expansion-panel>

      <!-- Price per gallon -->
      <v-expansion-panel>
        <template #title>
          <div class="panel-title">
            <span>Price per Gallon ($)</span>
            <v-chip size="small" color="primary" variant="tonal">
              ${{ fmtByStep(pricePerGallon, ranges.pricePerGallon.step) }}
            </v-chip>
          </div>
        </template>
        <template #text>
          <v-row class="compact-row" align="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="pricePerGallon"
                :min="ranges.pricePerGallon.min"
                :max="ranges.pricePerGallon.max"
                :step="ranges.pricePerGallon.step"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-0"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="pricePerGallon"
                label="$ / gal"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>
        </template>
      </v-expansion-panel>

      <!-- Charging efficiency -->
      <v-expansion-panel>
        <template #title>
          <div class="panel-title">
            <span>Charging Efficiency (%)</span>
            <v-chip size="small" color="primary" variant="tonal">
              {{
                fmtByStep(chargingEfficiency, ranges.chargingEfficiency.step)
              }}%
            </v-chip>
          </div>
        </template>
        <template #text>
          <v-row class="compact-row" align="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="chargingEfficiency"
                :min="ranges.chargingEfficiency.min"
                :max="ranges.chargingEfficiency.max"
                :step="ranges.chargingEfficiency.step"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-0"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="chargingEfficiency"
                label="%"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>
        </template>
      </v-expansion-panel>

      <!-- Miles to Go -->
      <v-expansion-panel>
        <template #title>
          <div class="panel-title">
            <span>Miles to Go</span>
            <v-chip size="small" color="primary" variant="tonal">
              {{ fmtByStep(milesToGo, ranges.milesToGo.step) }}
            </v-chip>
          </div>
        </template>
        <template #text>
          <v-row class="compact-row" align="center" justify="center">
            <v-col cols="12" sm="9" md="10">
              <v-slider
                v-model="milesToGo"
                :min="ranges.milesToGo.min"
                :max="ranges.milesToGo.max"
                :step="ranges.milesToGo.step"
                thumb-label="always"
                density="compact"
                hide-details
                class="my-0"
              />
            </v-col>
            <v-col cols="12" sm="3" md="2" class="d-flex justify-end">
              <v-text-field
                v-model.number="milesToGo"
                label="mi"
                type="number"
                density="compact"
                hide-details
                class="num-input my-0"
              />
            </v-col>
          </v-row>
        </template>
      </v-expansion-panel>
    </v-expansion-panels>

    <!-- Price comparison table -->
    <v-card color="grey-darken-4" class="pa-6 mt-2" elevation="8">
      <v-row justify="center">
        <v-col cols="12" class="text-center">
          <h2 class="text-h5 text-white">
            Price to go {{ milesToGo }} mile<span v-if="milesToGo != 1">s</span>
            on:
          </h2>
        </v-col>
      </v-row>

      <v-row>
        <v-col cols="6" class="text-center">
          <h3 class="text-h6 text-blue-lighten-2">Fully Electric</h3>
          <div class="text-h4" :class="amountClass('electric')">
            ${{ costElectric.toFixed(2) }}
          </div>
        </v-col>
        <v-col cols="6" class="text-center">
          <h3 class="text-h6 text-red-lighten-2">Fully Gas</h3>
          <div class="text-h4" :class="amountClass('gas')">
            ${{ costGas.toFixed(2) }}
          </div>
        </v-col>
      </v-row>

      <!-- Centered better/worse block -->
      <v-row justify="center" class="mt-4">
        <v-col
          cols="12"
          md="8"
          class="d-flex flex-column align-center text-center gap-2"
        >
          <template v-if="isElectricCheaper">
            <div>
              It is <strong>{{ pctElectricCheaper_vsGasCost }}%</strong> cheaper
              to use electric.
            </div>
            <div>
              It is <strong>{{ pctGasMore_vsElectricCost }}%</strong> more
              expensive to use gas.
            </div>
          </template>
          <template v-else>
            <div>
              It is <strong>{{ pctGasCheaper_vsElectricCost }}%</strong> cheaper
              to use GAS.
            </div>
            <div>
              It is <strong>{{ pctElectricMore_vsGasCost }}%</strong> more
              expensive to use electric.
            </div>
          </template>
        </v-col>
      </v-row>
    </v-card>

    <!-- Configure Ranges Dialog -->
    <v-dialog v-model="showConfigDialog" max-width="720">
      <v-card>
        <v-card-title>Configure Ranges</v-card-title>
        <v-card-text>
          <v-alert type="info" variant="tonal" class="mb-4" density="compact">
            Changes are saved automatically (debounced) and values are clamped
            to the new ranges.
          </v-alert>

          <!-- MPG -->
          <h3 class="text-subtitle-1 mb-2">MPG</h3>
          <v-row class="mb-2">
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.mpg.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.mpg.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.mpg.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>

          <!-- Miles per kWh -->
          <h3 class="text-subtitle-1 mb-2">Miles per kWh</h3>
          <v-row class="mb-2">
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.milesPerKwh.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.milesPerKwh.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.milesPerKwh.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>

          <!-- Price per kWh -->
          <h3 class="text-subtitle-1 mb-2">Price per kWh ($)</h3>
          <v-row class="mb-2">
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.pricePerKwh.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.pricePerKwh.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.pricePerKwh.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>

          <!-- Base Fee ($) -->
          <h3 class="text-subtitle-1 mb-2">Base Fee ($)</h3>
          <v-row class="mb-2">
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.baseFee.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.baseFee.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.baseFee.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>

          <!-- Price per Gallon -->
          <h3 class="text-subtitle-1 mb-2">Price per Gallon ($)</h3>
          <v-row class="mb-2">
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.pricePerGallon.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.pricePerGallon.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.pricePerGallon.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>

          <!-- Charging Efficiency -->
          <h3 class="text-subtitle-1 mb-2">Charging Efficiency (%)</h3>
          <v-row class="mb-2">
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.chargingEfficiency.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.chargingEfficiency.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.chargingEfficiency.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>

          <!-- Miles to Go -->
          <h3 class="text-subtitle-1 mb-2">Miles to Go</h3>
          <v-row>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.milesToGo.min"
                label="Min"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.milesToGo.max"
                label="Max"
                type="number"
                density="compact"
            /></v-col>
            <v-col cols="4"
              ><v-text-field
                v-model.number="ranges.milesToGo.step"
                label="Step"
                type="number"
                density="compact"
            /></v-col>
          </v-row>
        </v-card-text>

        <v-card-actions>
          <v-btn
            variant="text"
            density="comfortable"
            @click="resetRangesToDefaults"
          >
            Reset to defaults
          </v-btn>
          <v-spacer />
          <v-btn
            color="primary"
            density="comfortable"
            @click="showConfigDialog = false"
          >
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.compact-row {
  margin-bottom: 8px;
}
.num-input {
  max-width: 140px;
}
.panel-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
.gap-2 {
  gap: 8px;
}
</style>

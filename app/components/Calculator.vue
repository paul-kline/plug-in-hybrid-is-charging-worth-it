<script setup lang="ts">
import { ref, watch, computed, onMounted } from "vue";

type Range = { min: number; max: number; step: number };
type Ranges = {
  mpg: Range;
  milesPerKwh: Range;
  pricePerKwh: Range;
  pricePerGallon: Range;
  chargingEfficiency: Range;
  milesToGo: Range;
};

// ---------------------------
// Slider values (yours)
// ---------------------------
const mpg = ref(25.0);
const milesPerKwh = ref(3.5);
const pricePerKwh = ref(0.15);
const pricePerGallon = ref(3.5);
const chargingEfficiency = ref(90); // percent 0–100
const milesToGo = ref(100);

// ---------------------------
// Ranges (with defaults)
// ---------------------------
const DEFAULT_RANGES: Ranges = {
  mpg: { min: 0.1, max: 100, step: 0.1 },
  milesPerKwh: { min: 0.1, max: 100, step: 0.1 },
  pricePerKwh: { min: 0.01, max: 2.0, step: 0.01 },
  pricePerGallon: { min: 0.01, max: 15.0, step: 0.01 },
  chargingEfficiency: { min: 0.01, max: 100, step: 0.01 },
  milesToGo: { min: 1, max: 1000, step: 1 },
};

const ranges = ref<Ranges>({ ...DEFAULT_RANGES });

// ---------------------------
// Computed costs (yours)
// ---------------------------
const costElectric = computed(() => {
  if (milesPerKwh.value <= 0 || chargingEfficiency.value <= 0) return 0;
  const kwhNeeded = milesToGo.value / milesPerKwh.value;
  return (kwhNeeded / (chargingEfficiency.value / 100.0)) * pricePerKwh.value;
});

const costGas = computed(() => {
  if (mpg.value <= 0) return 0;
  const gallonsNeeded = milesToGo.value / mpg.value;
  return gallonsNeeded * pricePerGallon.value;
});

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
    if (typeof data.pricePerGallon === "number")
      pricePerGallon.value = data.pricePerGallon;
    if (typeof data.chargingEfficiency === "number")
      chargingEfficiency.value = data.chargingEfficiency;
    if (typeof data.milesToGo === "number") milesToGo.value = data.milesToGo;
    if (data.ranges && typeof data.ranges === "object") {
      ranges.value = {
        ...DEFAULT_RANGES,
        ...data.ranges,
      };
    }
  } catch (e) {
    console.warn("Failed to load settings:", e);
  }
}

// ---------------------------
// Debounced change handler
// ---------------------------
function onChanged() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    saveToLocalStorage();
    debounceTimer = null;
  }, 1000);
}

// clamp any value to its range
function clamp(val: number, r: Range) {
  if (Number.isNaN(val)) return r.min;
  return Math.min(r.max, Math.max(r.min, val));
}

function clampAllValuesToRanges() {
  mpg.value = clamp(mpg.value, ranges.value.mpg);
  milesPerKwh.value = clamp(milesPerKwh.value, ranges.value.milesPerKwh);
  pricePerKwh.value = clamp(pricePerKwh.value, ranges.value.pricePerKwh);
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

// watch main values + ranges (deep) and save
watch(
  [
    mpg,
    milesPerKwh,
    pricePerKwh,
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

// Load saved values at mount
onMounted(() => {
  loadFromLocalStorage();
  clampAllValuesToRanges();
});

// ---------------------------
// Dialog state + helpers
// ---------------------------
const showConfigDialog = ref(false);
function resetRangesToDefaults() {
  ranges.value = JSON.parse(JSON.stringify(DEFAULT_RANGES));
}
</script>

<template>
  <v-container class="my-5">
    <!-- Configure Ranges Button -->
    <div class="mb-3">
      <v-btn
        color="primary"
        density="comfortable"
        @click="showConfigDialog = true"
      >
        Configure Ranges
      </v-btn>
    </div>

    <!-- MPG -->
    <v-row class="compact-row" align="center">
      <v-col cols="12" sm="9" md="10">
        <v-slider
          v-model="mpg"
          :min="ranges.mpg.min"
          :max="ranges.mpg.max"
          :step="ranges.mpg.step"
          label="MPG (excluding battery bonus)"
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

    <!-- Miles per KWH -->
    <v-row class="compact-row" align="center">
      <v-col cols="12" sm="9" md="10">
        <v-slider
          v-model="milesPerKwh"
          :min="ranges.milesPerKwh.min"
          :max="ranges.milesPerKwh.max"
          :step="ranges.milesPerKwh.step"
          label="Miles per KWH"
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

    <!-- Price per KWH -->
    <v-row class="compact-row" align="center">
      <v-col cols="12" sm="9" md="10">
        <v-slider
          v-model="pricePerKwh"
          :min="ranges.pricePerKwh.min"
          :max="ranges.pricePerKwh.max"
          :step="ranges.pricePerKwh.step"
          label="Price per KWH ($)"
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

    <!-- Price per gallon -->
    <v-row class="compact-row" align="center">
      <v-col cols="12" sm="9" md="10">
        <v-slider
          v-model="pricePerGallon"
          :min="ranges.pricePerGallon.min"
          :max="ranges.pricePerGallon.max"
          :step="ranges.pricePerGallon.step"
          label="Price per Gallon ($)"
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

    <!-- Charging efficiency -->
    <v-row class="compact-row" align="center">
      <v-col cols="12" sm="9" md="10">
        <v-slider
          v-model="chargingEfficiency"
          :min="ranges.chargingEfficiency.min"
          :max="ranges.chargingEfficiency.max"
          :step="ranges.chargingEfficiency.step"
          label="Charging Efficiency (%)"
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

    <!-- New "miles to go" + table -->
    <v-divider class="my-4"></v-divider>

    <!-- Miles to Go -->
    <v-row class="compact-row" align="center" justify="center">
      <v-col cols="12" sm="9" md="10">
        <v-slider
          v-model="milesToGo"
          :min="ranges.milesToGo.min"
          :max="ranges.milesToGo.max"
          :step="ranges.milesToGo.step"
          label="Miles to Go"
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

    <!-- Price comparison table -->
    <v-card color="grey-darken-4" class="pa-6 mt-6" elevation="8">
      <v-row justify="center">
        <v-col cols="12" class="text-center">
          <h2 class="text-h5 text-white">
            Price to go {{ milesToGo }} mile<span v-if="milesToGo != 1">s</span>
            on:
          </h2>
        </v-col>
      </v-row>

      <v-row>
        <!-- Electric -->
        <v-col cols="6" class="text-center">
          <h3 class="text-h6 text-blue-lighten-2">Fully Electric</h3>
          <div class="text-h4 text-white">${{ costElectric.toFixed(2) }}</div>
        </v-col>

        <!-- Gas -->
        <v-col cols="6" class="text-center">
          <h3 class="text-h6 text-red-lighten-2">Fully Gas</h3>
          <div class="text-h4 text-white">${{ costGas.toFixed(2) }}</div>
        </v-col>
      </v-row>

      <v-row class="text-center">
        <div v-if="costElectric < costGas" class="text-center">
          <div>
            It is
            {{
              Math.round(
                ((costGas - costElectric) / (costGas * 1.0)) * 100 * 100
              ) / 100
            }}% <strong>cheaper to use electric</strong>.
          </div>
          <div>
            It is
            {{
              Math.round(
                ((costGas - costElectric) / (costElectric * 1.0)) * 100 * 100
              ) / 100
            }}% more expensive to use gas.
          </div>
        </div>
        <div v-else class="text-center">
          <div>
            It is
            {{
              Math.round(
                ((costElectric - costGas) / (costElectric * 1.0)) * 100 * 100
              ) / 100
            }}% <strong>cheaper to use GAS.</strong>
          </div>
          <div>
            It is
            {{
              Math.round(
                ((costElectric - costGas) / (costGas * 1.0)) * 100 * 100
              ) / 100
            }}% more expensive to use electric.
          </div>
        </div>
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
            >Reset to defaults</v-btn
          >
          <v-spacer />
          <v-btn
            color="primary"
            density="comfortable"
            @click="showConfigDialog = false"
            >Close</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.compact-row {
  margin-bottom: 8px; /* tighten vertical spacing between rows */
}
.num-input {
  max-width: 140px; /* make number fields narrower */
}
</style>

<script setup>
// Puce d'une maintenance, utilisée dans la vue mois (variant="month")
// et dans la ligne "Journée" de la vue semaine (variant="week").
// Composant visuel : tous les libellés (title, period, statusLabel) arrivent dans `maintenance`.
import { computed } from "vue";

const props = defineProps({
  maintenance: { type: Object, required: true },
  variant: { type: String, default: "month" } // 'month' | 'week'
});
const emit = defineEmits(["select"]);

const isWeek = computed(() => props.variant === "week");
const label = computed(() => props.maintenance.stepLabel || props.maintenance.code);
const labelWords = computed(() =>
  String(label.value ?? "").trim().split(/\s+/).filter(Boolean)
);
const isMultiWord = computed(() => labelWords.value.length > 1);
const formattedLabel = computed(() =>
  isMultiWord.value ? labelWords.value.join("\n") : label.value
);
const vehicleLabel = computed(() => props.maintenance.vehicle || props.maintenance.code);

const title = computed(() => {
  const { stepLabel, detailsLabel, period } = props.maintenance;
  return [stepLabel, detailsLabel, period].filter(Boolean).join(" · ");
});

const unselectedTitle = computed(() =>
  isWeek.value
    ? "Nouvelle demande non sélectionnée"
    : props.maintenance.statusLabel
);
</script>

<template>
  <button
    type="button"
    class="maintenance-chip"
    :class="[`is-${variant}`, { 'is-validated': maintenance.isStepComplete }]"
    :style="{ '--badge-color': maintenance.color }"
    :title="title"
    @click.stop="emit('select')"
  >
    <span class="chip-watermark-clip" aria-hidden="true">
      <span
        v-if="maintenance.stepOrder"
        class="step-order-watermark"
      >
        {{ maintenance.stepOrder }}
      </span>
    </span>
    <v-icon class="classification-badge">
      {{ maintenance.icon }}
    </v-icon>
    <span
      v-if="maintenance.isUnselected"
      class="new-request-indicator"
      :title="unselectedTitle"
    ></span>
    <span class="chip-copy">
      <strong :class="{ 'is-stacked': isMultiWord }">{{ formattedLabel }}</strong>
      <small>{{ vehicleLabel }}</small>
    </span>
  </button>
</template>

<style scoped lang="scss">
.maintenance-chip {
  --chip-bg: #e8f0fb;
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin: 12px 0 4px;
  padding: 14px 10px 9px;
  border: 0;
  border-radius: 9px;
  color: #17324d;
  background-color: var(--chip-bg);
  font-family: inherit;
  text-align: left;
  font-size: 0.97rem;
  line-height: 1.35;
  cursor: pointer;
  overflow: visible;
  box-shadow: 0 2px 5px rgba(15, 23, 42, 0.14);
  transition: transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 9px rgba(15, 23, 42, 0.2);
  }

  &:focus-visible {
    outline: 3px solid #0f172a;
    outline-offset: 2px;
  }

  &.is-validated {
    --chip-bg: #f0f8f0;
    color: #245b35;

    &:hover {
      --chip-bg: #e2f2e2;
    }
  }
}

.chip-watermark-clip {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
  z-index: 0;
}

.step-order-watermark {
  position: absolute;
  z-index: 0;
  top: 50%;
  right: 8px;
  max-width: 65%;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.52);
  -webkit-text-stroke: 0.5px rgba(147, 162, 146, 0.95);
  font-size: 3rem;
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.08em;
  text-overflow: clip;
  white-space: nowrap;
  pointer-events: none;
  transform: translateY(-50%);
  text-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
}

/* ---------- Carré morphé dans le cadre du type de maintenance ---------- */
.classification-badge {
  position: absolute;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  top: -10px;
  left: 10px;
  width: 24px;
  height: 24px;
  border: 2.5px solid var(--chip-bg);
  border-radius: 6px;
  background-color: var(--badge-color);
  color: #fff;
  font-size: 14px;
  box-shadow: 0 -1px 3px rgba(15, 23, 42, 0.1);
  transition: border-color 0.15s ease;
}

/* ---------- Pastille "nouvelle demande" ---------- */
.new-request-indicator {
  position: absolute;
  z-index: 2;
  top: 3px;
  right: 3px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--chip-bg);
  border-radius: 50%;
  background-color: #f59e0b;
  box-shadow: 0 0 0 1px rgba(120, 53, 15, 0.18);
}

/* ---------- Texte ---------- */
.chip-copy {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chip-copy small {
  overflow: hidden;
  color: inherit;
  font-size: 0.78rem;
  opacity: 0.82;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ====================================================
   VARIANTE MOIS (bulles qui rétrécissent selon le nombre)
   ==================================================== */
.maintenance-chip.is-month {
  position: relative;
  display: grid;
  grid-template-rows: calc(10px * var(--bubble-scale, 1)) minmax(0, 1fr);
  width: 100%;
  height: 100%;
  min-height: 0;
  margin: 0;
  padding: 2px;
  gap: 1px;
  border-radius: calc(12px * var(--bubble-scale, 1));

  .classification-badge {
    top: calc(-7px * var(--bubble-scale, 1));
    left: calc(8px * var(--bubble-scale, 1));
    width: calc(19px * var(--bubble-scale, 1));
    height: calc(19px * var(--bubble-scale, 1));
    border-width: max(1.5px, calc(2px * var(--bubble-scale, 1)));
    border-radius: calc(5px * var(--bubble-scale, 1));
    font-size: calc(11px * var(--bubble-scale, 1));
  }

  .new-request-indicator {
    top: 2px;
    right: 2px;
    width: calc(10px * var(--bubble-scale, 1));
    height: calc(10px * var(--bubble-scale, 1));
  }

  .chip-copy {
    grid-row: 2;
    position: relative;
    z-index: 1;
    width: 100%;
    padding-inline: calc(4px * var(--bubble-scale, 1));
    align-items: flex-start;
    justify-content: center;
    text-align: left;
  }

  strong {
    max-width: 100%;
    overflow: hidden;
    font-size: max(0.6rem, calc(0.84rem * var(--bubble-scale, 1)));
    font-weight: 700;
    line-height: 1.1;
    text-overflow: ellipsis;
    white-space: nowrap;

    &.is-stacked {
      overflow: visible;
      text-overflow: clip;
      white-space: pre-line;
    }
  }

  .step-order-watermark {
    right: 3px;
    max-width: 75%;
    font-size: clamp(1.8rem, calc(3.1rem * var(--bubble-scale, 1)), 3.1rem);
  }

  .chip-copy small {
    max-width: 100%;
    font-size: max(0.55rem, calc(0.68rem * var(--bubble-scale, 1)));
  }
}

/* ====================================================
   VARIANTE SEMAINE (ligne "Journée")
   ==================================================== */
.maintenance-chip.is-week {
  position: relative;
  width: 100%;
  min-height: 58px;
  margin: 12px 0 4px;
  padding: 15px 10px 9px;
  font-size: 0.9rem;

  .classification-badge {
    top: -10px;
    left: 10px;
    width: 24px;
    height: 24px;
    font-size: 14px;
  }

  .new-request-indicator {
    top: 5px;
    right: 5px;
  }

  strong {
    position: relative;
    z-index: 1;
    font-size: 0.97rem;
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;

    &.is-stacked {
      white-space: pre-line;
    }
  }

  small {
    position: relative;
    z-index: 1;
    display: block;
    max-width: 100%;
    overflow: hidden;
    color: #40566e;
    font-size: 0.86rem;
    line-height: 1.25;
    white-space: normal;
  }

  .step-order-watermark {
    right: 10px;
    font-size: 3.4rem;
  }
}
</style>

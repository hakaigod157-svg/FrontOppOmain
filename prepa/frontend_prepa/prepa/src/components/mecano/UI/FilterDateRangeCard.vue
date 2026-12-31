<script setup>
defineProps({
  title: { type: String, default: "Période" },
  start: { type: String, default: "" },
  end: { type: String, default: "" },
  icon: { type: String, default: "mdi-calendar-range" },
});

const emit = defineEmits(["update:start", "update:end"]);

const clearRange = () => {
  emit("update:start", "");
  emit("update:end", "");
};
</script>

<template>
  <v-card class="filter-date-card" variant="outlined" rounded="lg">
    <div class="filter-date-card__heading">
      <div class="filter-date-card__title">
        <v-icon :icon="icon" size="16" color="#0b3b17" />
        <span>{{ title }}</span>
      </div>
      <button
        v-if="start || end"
        type="button"
        class="filter-date-card__clear"
        title="Réinitialiser la période"
        aria-label="Réinitialiser la période"
        @click="clearRange"
      >
        Effacer
      </button>
    </div>
    <div class="filter-date-card__fields">
      <label class="filter-date-card__field">
        <span>Du</span>
        <input
          type="date"
          :value="start"
          :max="end || undefined"
          aria-label="Date de début"
          @input="emit('update:start', $event.target.value)"
        />
      </label>
      <label class="filter-date-card__field">
        <span>Au</span>
        <input
          type="date"
          :value="end"
          :min="start || undefined"
          aria-label="Date de fin"
          @input="emit('update:end', $event.target.value)"
        />
      </label>
    </div>
  </v-card>
</template>

<style scoped>
.filter-date-card {
  min-width: 0;
  padding: 9px 12px 7px;
  border-color: rgba(20, 79, 14, 0.2);
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.filter-date-card__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.filter-date-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(15, 23, 42, 0.72);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.045em;
  line-height: 1.2;
  text-transform: uppercase;
}

.filter-date-card__clear {
  border: 0;
  padding: 0;
  background: transparent;
  color: #144f0e;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
}

.filter-date-card__clear:hover {
  text-decoration: underline;
}

.filter-date-card__fields {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.filter-date-card__field {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
}

.filter-date-card__field span {
  font-size: 0.76rem;
  color: rgba(15, 23, 42, 0.7);
  font-weight: 500;
}

.filter-date-card__field input[type="date"] {
  height: 28px;
  padding: 0 6px;
  border: 1px solid rgba(20, 79, 14, 0.24);
  border-radius: 6px;
  background: #ffffff;
  color: #172b1b;
  font-size: 0.78rem;
  outline: none;
  transition: border-color 0.15s ease;
}

.filter-date-card__field input[type="date"]:focus {
  border-color: #0b3b17;
}
</style>

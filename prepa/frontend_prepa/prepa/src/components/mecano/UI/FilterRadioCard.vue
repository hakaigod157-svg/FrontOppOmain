<script setup>
defineProps({
  title: { type: String, required: true },
  modelValue: { type: [String, Number], default: "" },
  options: { type: Array, default: () => [] },
  icon: { type: String, default: "mdi-filter-variant" },
});

const emit = defineEmits(["update:modelValue"]);
</script>

<template>
  <v-card class="filter-radio-card" variant="outlined" rounded="lg">
    <div class="filter-radio-card__heading">
      <v-icon :icon="icon" size="16" color="#0b3b17" />
      <span>{{ title }}</span>
    </div>
    <v-radio-group
      :model-value="modelValue"
      inline
      hide-details
      density="compact"
      color="#0b3b17"
      class="filter-radio-card__options"
      @update:model-value="emit('update:modelValue', $event)"
    >
      <v-radio
        v-for="option in options"
        :key="String(option.value)"
        :label="option.label"
        :value="option.value"
        density="compact"
      />
    </v-radio-group>
  </v-card>
</template>

<style scoped>
.filter-radio-card {
  min-width: 0;
  padding: 7px 10px 2px;
  border-color: rgba(20, 79, 14, 0.2);
  /* background: rgb(var(--v-theme-surface)); */
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.filter-radio-card__heading {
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

.filter-radio-card__options {
  margin-top: 2px;
}

.filter-radio-card__options :deep(.v-selection-control-group) {
  flex-wrap: wrap;
  column-gap: 7px;
}

.filter-radio-card__options :deep(.v-label) {
  font-size: 0.78rem;
  opacity: 0.82;
}
</style>

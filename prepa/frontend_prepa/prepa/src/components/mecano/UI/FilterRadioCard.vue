<script setup>
import { computed } from "vue";

const props = defineProps({
  title: { type: String, required: true },
  modelValue: { type: Array, default: () => ["*"] },
  options: { type: Array, default: () => [] },
  icon: { type: String, default: "mdi-filter-variant" },
});

const emit = defineEmits(["update:modelValue"]);
const values = computed(() => props.options.filter((option) => option.value !== "*").map((option) => option.value));
const allSelected = computed(() => props.modelValue.includes("*") || (values.value.length > 0 && values.value.every((value) => props.modelValue.includes(value))));
const isSelected = (value) => props.modelValue.includes("*") || props.modelValue.includes(value);
const toggle = (value, checked) => {
  if (value === "*") {
    emit("update:modelValue", checked ? ["*"] : []);
    return;
  }
  const selected = props.modelValue.includes("*") ? [...values.value] : [...props.modelValue];
  const next = checked ? [...new Set([...selected, value])] : selected.filter((item) => item !== value);
  emit("update:modelValue", values.value.length > 0 && values.value.every((item) => next.includes(item)) ? ["*"] : next);
};
</script>

<template>
  <v-card class="filter-radio-card" variant="outlined" rounded="lg">
    <div class="filter-radio-card__heading">
      <v-icon :icon="icon" size="16" color="#0b3b17" />
      <span>{{ title }}</span>
    </div>
    <div class="filter-radio-card__options">
      <v-checkbox
        v-for="option in options"
        :key="String(option.value)"
        :model-value="option.value === '*' ? allSelected : isSelected(option.value)"
        :label="option.label"
        density="compact"
        hide-details
        color="#0b3b17"
        @update:model-value="toggle(option.value, $event)"
      />
    </div>
  </v-card>
</template>

<style scoped>
.filter-radio-card {
  min-width: 0;
  padding: 9px 12px 7px;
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 8px;
  row-gap: 0;
  margin-top: 2px;
}

.filter-radio-card__options :deep(.v-selection-control) {
  min-height: 30px;
  flex: 0 0 auto;
}

.filter-radio-card__options :deep(.v-label) {
  font-size: 0.78rem;
  opacity: 0.82;
}

.filter-radio-card__options :deep(.v-selection-control__input) {
  width: 28px;
  height: 28px;
}
</style>

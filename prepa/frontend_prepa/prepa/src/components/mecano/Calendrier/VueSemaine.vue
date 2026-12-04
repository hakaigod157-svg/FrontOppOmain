<script setup>
import MaintenanceChip from "./MaintenanceChip.vue";

defineProps({
  // Chaque jour : { date, dayName, dayNumber, monthShort, isToday, isSelected, maintenances }
  days: { type: Array, required: true },
  loading: { type: Boolean, default: false }
});

const emit = defineEmits(["open-day", "open-slot"]);
</script>

<template>
  <div class="view-week">
    <div class="week-header-grid">
      <div
        v-for="(day, index) in days"
        :key="index"
        class="week-day-header"
        :class="{
          'is-today': day.isToday,
          'is-selected': day.isSelected
        }"
        @click="emit('open-day', day.date)"
        title="Cliquer pour afficher la journée"
      >
        <div class="week-day-name text-capitalize">{{ day.dayName }}</div>
        <div class="week-day-badge" :class="{ 'today-badge': day.isToday }">
          {{ day.dayNumber }} {{ day.monthShort }}
        </div>
      </div>
    </div>

    <div class="week-days-grid">
      <div
        v-for="(day, index) in days"
        :key="`day-${index}`"
        class="week-day-content"
        :class="{ 'is-today-col': day.isToday }"
      >
        <v-skeleton-loader
          v-if="loading"
          type="chip"
          class="week-cell-skeleton"
        />
        <template v-else-if="day.maintenances.length">
          <MaintenanceChip
            v-for="maintenance in day.maintenances"
            :key="maintenance.id"
            :maintenance="maintenance"
            variant="week"
            @select="emit('open-slot', day.date)"
          />
        </template>
        <button
          v-else
          type="button"
          class="empty-day-button"
          @click="emit('open-slot', day.date)"
        >
          <v-icon size="small">mdi-plus</v-icon>
          <span>Aucune intervention</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.week-header-grid,
.week-days-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
}

.week-header-grid {
  border-bottom: 2px solid #e0e0e0;
  background-color: #f8fafc;
}

.week-day-header {
  padding: 10px 4px;
  text-align: center;
  border-right: 1px solid #e5e7eb;
  cursor: pointer;

  &:hover,
  &.is-selected {
    background-color: #f1f5f9;
  }

  &.is-today {
    background-color: #f0fdf4;
  }
}

.week-day-name {
  font-size: 0.97rem;
  font-weight: 600;
  color: #64748b;
}

.week-day-badge {
  display: inline-block;
  margin-top: 2px;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 1rem;
  font-weight: 700;
  color: #1e293b;

  &.today-badge {
    background-color: #2e7d32;
    color: #ffffff;
  }
}

.week-day-content {
  min-height: 220px;
  padding: 8px;
  border-right: 1px solid #e5e7eb;
  border-bottom: 1px solid #e5e7eb;
  background-color: #ffffff;

  &.is-today-col {
    background-color: #fafff8;
  }
}

.week-cell-skeleton {
  width: min(100%, 110px);
  border-radius: 12px;
}

.empty-day-button {
  display: flex;
  width: 100%;
  min-height: 52px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;

  &:hover {
    border-color: #81c784;
    background-color: #f1f8e9;
    color: #2e7d32;
  }
}

@media (max-width: 600px) {
  .week-day-content {
    min-height: 160px;
    padding: 4px;
  }
}
</style>

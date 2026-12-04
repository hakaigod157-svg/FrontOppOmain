<script setup>
// Vue par jour : bannière et maintenances prévues pour la journée.
// Composant visuel, sans logique de dates.
import MaintenanceDetail from "./MaintenanceDetail.vue";

defineProps({
  
  day: { type: Object, required: true },
  maintenances: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false }
});

const emit = defineEmits(["open-slot", "open-maintenance"]);
</script>

<template>
  <div class="view-day">
    <!-- Bannière du jour sélectionné -->
    <div class="day-view-banner pa-4 d-flex flex-wrap align-center justify-space-between ga-3">
      <div class="d-flex align-center ga-3">
        <div
          class="day-large-number-box text-center"
          :class="{ 'is-today-box': day.isToday }"
        >
          <span class="day-large-num">{{ day.number }}</span>
          <span class="day-large-month text-uppercase">{{ day.monthShort }}</span>
        </div>
        <div>
          <h3 class="text-h6 font-weight-bold mb-0 text-capitalize">
            {{ day.longName }}
          </h3>
          <p class="text-caption text-medium-emphasis mb-0">
            Semaine {{ day.weekNumber }} &bull;
            {{ day.isToday ? "Aujourd'hui" : "Jour sélectionné" }}
          </p>
        </div>
      </div>

      <!-- Résumé des maintenances de la journée -->
      <div class="d-flex align-center ga-2">
        <v-skeleton-loader
          v-if="loading"
          type="chip"
          class="day-summary-skeleton"
        />
        <v-chip
          v-else
          color="success"
          variant="tonal"
          size="small"
          prepend-icon="mdi-check-circle-outline"
        >
          {{ maintenances.length
            ? `${maintenances.length} maintenance(s) prévue(s)`
            : "Journée libre" }}
        </v-chip>
      </div>
    </div>

    <v-divider />

    <div v-if="loading" class="day-maintenance-list pa-4">
      <div class="text-caption text-medium-emphasis mb-2">Chargement des maintenances…</div>
      <v-skeleton-loader
        v-for="index in 2"
        :key="`day-maintenance-skeleton-${index}`"
        type="list-item-two-line"
        class="day-maintenance-skeleton"
      />
    </div>
    <div v-else class="day-maintenance-list pa-4">
      <div class="text-caption text-medium-emphasis mb-2">Maintenances prévues ce jour</div>
      <div v-if="!maintenances.length" class="empty-day-card">
        <span>Aucune maintenance prévue pour cette journée.</span>
        <v-btn
          color="#0b3b17"
          variant="outlined"
          size="small"
          prepend-icon="mdi-plus"
          class="text-none mt-3"
          @click="emit('open-slot')"
        >
          Ajouter une maintenance
        </v-btn>
      </div>
      <template v-else>
        <MaintenanceDetail
          v-for="maintenance in maintenances"
          :key="maintenance.id"
          :maintenance="maintenance"
          variant="day"
          @view-maintenance="emit('open-maintenance', $event)"
        />
      </template>
    </div>

  </div>
</template>

<style scoped lang="scss">
.day-view-banner {
  background: linear-gradient(to right, #f8fafc, #ffffff);
  border-bottom: 1px solid #e5e7eb;
}

.day-large-number-box {
  width: 60px;
  height: 60px;
  background-color: #f1f5f9;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1px solid #e2e8f0;

  &.is-today-box {
    background-color: #2e7d32;
    color: #ffffff;
    border-color: #2e7d32;

    .day-large-num,
    .day-large-month {
      color: #ffffff;
    }
  }
}

.day-large-num {
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.1;
  color: #1e293b;
}

.day-large-month {
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #64748b;
}

.day-summary-skeleton {
  width: 190px;
  border-radius: 16px;
  overflow: hidden;
}

.day-summary-skeleton :deep(.v-skeleton-loader__chip) {
  margin: 0;
}

.day-maintenance-skeleton {
  margin-bottom: 8px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
}

.empty-day-card {
  padding: 16px;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  background-color: #ffffff;
}
</style>

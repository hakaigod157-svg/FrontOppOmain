<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useCalendarStore } from "@/store/Maintenance/calendrier_store";
import { useDemandeMaintenance } from "@/store/Maintenance/demande_store";
import { getMaintenanceTypeColor } from "@/utils/maintenanceTypeColor";
import {
  ajouterJours,
  dateSansHeure,
  FORMATTERS,
  formaterDateComplete,
  formaterPeriodeSemaine,
  indiceJourSemaine,
  numeroSemaine,
  memeJour,
  lireDateDuChamp,
  debutSemaine,
  dateVersChamp
} from "@/utils/calendarDates";
import VueJour from "@/components/mecano/Calendrier/VueJour.vue";
import VueMois from "@/components/mecano/Calendrier/VueMois.vue";
import VueSemaine from "@/components/mecano/Calendrier/VueSemaine.vue";
import SlotDialog from "@/components/mecano/Calendrier/SlotDialog.vue";
import CalendarLegend from "@/components/mecano/Calendrier/CalendarLegend.vue";

// Paramètres visibles par l'utilisateur et correspondance des données.

const WEEK_DAYS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi"
  // "Dimanche"
];

const CLOCK_INTERVAL_MS = 60000;
const REFRESH_INTERVAL_MS = 60000;

const MAINTENANCE_FILTERS = [
  {
    title: "En cours",
    value: "in-progress",
    predicate: (maintenance) =>
      maintenance.steps.some((step) => !step.isComplete)
  },
  { title: "Totalité ", value: "all", predicate: () => true }
];

const titreMaintenance = (item) =>
  `${item.vehicle || item.code} · ${item.type || item.classification || "Maintenance"}`;

// ---------- Projection d'un événement sur un jour donné ----------
const estActiveLe = (event, day) =>
  event.steps.some((step) => step.date.getTime() === day.getTime());

const formaterDateBulle = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short"
});

/** Prépare les libellés affichés dans une bulle et dans le détail du jour. */
const afficherEvenementDuJour = (event, day) => {
  const etape = event.steps[0];
  const date = formaterDateBulle.format(day);

  return {
    ...event,
    title: titreMaintenance(event),
    statusLabel: "En cours",
    period: `${formaterDateComplete(event.startDate)} – ${formaterDateComplete(event.endDate)}`,
    stepLabel: etape.label,
    detailsLabel: `${event.vehicle} · ${date} · ${event.type}`,
    stepOrder: String(etape.order),
    isStepComplete: false,
    isStepInProgress: true
  };
};

// Chargement et filtrage des maintenances.
const calendarStore = useCalendarStore();
const demandeStore = useDemandeMaintenance();
const router = useRouter();

const libelleTypeMaintenance = (entry) =>
  String(entry?.enum_CODE ??  entry ?? "").trim();

const iconeTypeMaintenance = (type) => {
  const normalizedType = String(type ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalizedType.includes("ponct")) return "mdi-wrench";
  if (normalizedType.includes("prevent")) return "mdi-engine";
  if (normalizedType.includes("assur")) return "mdi-shield-car";
  if (normalizedType.includes("visite") || normalizedType.includes("tec")) {
    return "mdi-car-cog";
  }

  const types = [...new Set(
    (demandeStore.typeMaintenance || [])
      .map(libelleTypeMaintenance)
      .filter(Boolean)
  )].sort((first, second) => first.localeCompare(second));
  const index = types.indexOf(type);
  return ["mdi-wrench", "mdi-engine", "mdi-shield-car", "mdi-car-cog"][index] || "mdi-wrench";
};

const legendItems = computed(() => {
  const types = [...new Set(
    (demandeStore.typeMaintenance || []).map(libelleTypeMaintenance).filter(Boolean)
  )].sort((first, second) => first.localeCompare(second));

  return [
    ...types.map((type) => ({
      label: type,
      type: "badge",
      color: getMaintenanceTypeColor(type, demandeStore.typeMaintenance),
      icon: iconeTypeMaintenance(type)
    })),
    // { label: "Demande à sélectionner", type: "dot" },
    { label: "Étape terminée", type: "validated" }
  ];
});

const ouvrirMaintenanceDansListe = (maintenance) => {
  const code = typeof maintenance === "string" || typeof maintenance === "number"
    ? maintenance
    : maintenance?.code || maintenance?.maintenanceCode || maintenance?.maint_CODE ||
      maintenance?.MAINT_CODE || maintenance?.maint_code ||
      maintenance?.MAINT_CODE_LIGNE || maintenance?.MAINT_CODE_REAL ||
      maintenance?.maint_CODE_LIGNE || maintenance?.maint_CODE_REAL;
  if (code == null || String(code).trim() === "") return;

  const maintenanceCode = String(code).trim();
  router.push({
    name: "maintenance-liste",
    query: { highlightMaint: maintenanceCode, openMaint: maintenanceCode }
  });
};

const events = ref([]);
// Affiche les placeholders dès l'ouverture, y compris pendant le chargement
// initial de la liste des types de maintenance.
const loading = ref(true);
const loadingRequest = ref(false);
const hasLoadedOnce = ref(false);
const maintenanceFilter = ref("in-progress");

const creerEvenementDepuisEtape = (etape, index) => {
  const date = dateSansHeure(etape.maint_ETAPE_PREVU);
  if (!date) return null;

  const vehicle = String(etape.voit_NUM || "Véhicule non renseigné").trim();
  const type = String(etape.maint_TYPE || "Type non renseigné").trim();
  const label = String(etape.maint_ETAPE_LIGNE || "Étape à préciser").trim();

  return {
    id: `${date.getTime()}-${vehicle}-${index}`,
    code: etape.maint_CODE || etape.MAINT_CODE || etape.maint_code ||
      etape.MAINT_CODE_LIGNE || etape.MAINT_CODE_REAL ||
      etape.maint_CODE_LIGNE || etape.maint_CODE_REAL || null,
    startDate: date,
    endDate: date,
    steps: [{ date, label, nature: "Étape", order: index + 1, isSelected: true, isComplete: false }],
    vehicle,
    type,
    classification: type,
    isInProgress: true,
    isComplete: false,
    isNotInProgress: false,
    isUnselected: false,
    color: getMaintenanceTypeColor(type, demandeStore.typeMaintenance),
    icon: iconeTypeMaintenance(type)
  };
};

const maintenancesVisibles = computed(() => {
  const active =
    MAINTENANCE_FILTERS.find((item) => item.value === maintenanceFilter.value) ??
    MAINTENANCE_FILTERS[0];
  return events.value.filter(active.predicate);
});

/** Maintenances actives un jour donné, enrichies pour ce jour. */
const maintenancesDuJour = (date) => {
  const day = dateSansHeure(date);
  if (!day || day.getDay() === 0) return [];

  const showUnfinishedStepsOnly = maintenanceFilter.value === "in-progress";

  return maintenancesVisibles.value
    .filter((event) => estActiveLe(event, day))
    .map((event) => afficherEvenementDuJour(event, day))
    .filter((maintenance) =>
      !showUnfinishedStepsOnly || !maintenance.isStepComplete
    );
};

const chargerMaintenances = async () => {
  if (loadingRequest.value) return;
  loadingRequest.value = true;
  if (!hasLoadedOnce.value) loading.value = true;

  try {
    await calendarStore.affichageCalendrier();
    events.value = calendarStore.etapes
      .map(creerEvenementDepuisEtape)
      .filter(Boolean);
    hasLoadedOnce.value = true;
  } catch (error) {
    console.error("Chargement des maintenances impossible :", error);
  } finally {
    loading.value = false;
    loadingRequest.value = false;
  }
};

const libelleCompteur = computed(() => {
  if (loading.value) return "Chargement…";
  const count = maintenancesVisibles.value.length;
  return `${count} maintenance${count === 1 ? "" : "s"}`;
});

// L'horloge met à jour le repère « aujourd'hui ».
const now = ref(new Date());

let refreshTimer = null;
let clockTimer = null;

onMounted(async () => {
  await demandeStore.getTypeMaint();
  chargerMaintenances();
  refreshTimer = setInterval(chargerMaintenances, REFRESH_INTERVAL_MS);
  clockTimer = setInterval(() => {
    now.value = new Date();
  }, CLOCK_INTERVAL_MS);
});

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
  if (clockTimer) clearInterval(clockTimer);
});


const currentView = ref("month"); 
const initialDate = new Date();
if (initialDate.getDay() === 0) initialDate.setDate(initialDate.getDate() + 1);
const currentDate = ref(new Date(initialDate)); 
const selectedDate = ref(new Date(initialDate));

const choisirDate = (date, sundayDirection = 1) => {
  const visibleDate = new Date(date);
 
  if (visibleDate.getDay() === 0) {
    visibleDate.setDate(visibleDate.getDate() + sundayDirection);
  }
  currentDate.value = new Date(visibleDate);
  selectedDate.value = new Date(visibleDate);
};

const allerAujourdhui = () => choisirDate(new Date());

const naviguerPeriode = (direction) => {
  const base = currentDate.value;

  if (currentView.value === "month") {
    // On borne le jour pour éviter 31 janvier + 1 mois = début mars.
    const target = new Date(base.getFullYear(), base.getMonth() + direction, 1);
    const daysInTarget = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0
    ).getDate();
    target.setDate(Math.min(base.getDate(), daysInTarget));
    currentDate.value = target;
    return;
  }

  const dayOffset = direction * (currentView.value === "week" ? 7 : 1);
  choisirDate(ajouterJours(base, dayOffset), direction);
};

const libellePeriode = computed(() => {
  if (currentView.value === "month") {
    return FORMATTERS.monthYear.format(currentDate.value);
  }
  if (currentView.value === "week") {
    return formaterPeriodeSemaine(debutSemaine(currentDate.value));
  }
  return formaterDateComplete(selectedDate.value);
});

const creerJour = (date) => ({
  date,
  isToday: memeJour(date, now.value),
  isSelected: memeJour(date, selectedDate.value),
  maintenances: maintenancesDuJour(date)
});

const joursDuMois = computed(() => {
  const reference = currentDate.value;
  const premierJour = new Date(reference.getFullYear(), reference.getMonth(), 1);
  const dernierJour = new Date(reference.getFullYear(), reference.getMonth() + 1, 0);

  // Le calendrier affiche lundi à samedi ; les dimanches ne sont pas des cases.
  const debutVisible = premierJour.getDay() === 0
    ? ajouterJours(premierJour, 1)
    : premierJour;
  const finVisible = dernierJour.getDay() === 0
    ? ajouterJours(dernierJour, -1)
    : dernierJour;
  const debutGrille = debutSemaine(debutVisible);
  const finGrille = ajouterJours(finVisible, 5 - indiceJourSemaine(finVisible));
  const nombreDeJours = Math.round((finGrille - debutGrille) / 86400000) + 1;

  return Array.from({ length: nombreDeJours }, (_, index) => {
    const date = ajouterJours(debutGrille, index);
    return date.getDay() === 0 ? null : {
      ...creerJour(date),
      dayNumber: date.getDate(),
      isCurrentMonth: date.getMonth() === reference.getMonth(),
      isWeekend: date.getDay() === 6
    };
  }).filter((jour) => jour !== null);
});

const joursDeLaSemaine = computed(() => {
  const weekStart = debutSemaine(currentDate.value);

  return Array.from({ length: 6 }, (_, index) => {
    const date = ajouterJours(weekStart, index);

    return {
      ...creerJour(date),
      dayName: FORMATTERS.weekdayShort.format(date),
      dayNumber: date.getDate(),
      monthShort: FORMATTERS.monthShort.format(date)
    };
  });
});

const jourSelectionne = computed(() => {
  const date = selectedDate.value;

  return {
    number: date.getDate(),
    monthShort: FORMATTERS.monthShort.format(date),
    longName: formaterDateComplete(date),
    weekNumber: numeroSemaine(date),
    isToday: memeJour(date, now.value)
  };
});

const maintenancesJourSelectionne = computed(() =>
  maintenancesDuJour(selectedDate.value)
);

// Actions de la barre d'outils, du dialogue et des vues.
const dialogVisible = ref(false);
const dialogDate = ref(new Date());

const dialogDateLabel = computed(() => formaterDateComplete(dialogDate.value));
const dialogMaintenances = computed(() => maintenancesDuJour(dialogDate.value));

const ouvrirDialogueJour = (date) => {
  dialogDate.value = new Date(date);
  dialogVisible.value = true;
};

const fermerDialogueJour = () => {
  dialogVisible.value = false;
};

const snackbarVisible = ref(false);
const snackbarText = ref("");

const afficherMessage = (text) => {
  snackbarText.value = text;
  snackbarVisible.value = true;
};

const dateDuChamp = computed(() => dateVersChamp(selectedDate.value));

const afficherAujourdhui = () => {
  allerAujourdhui();
  afficherMessage("Affichage réinitialisé à aujourd'hui");
};

const changerDateDepuisChamp = (event) => {
  const date = lireDateDuChamp(event.target.value);
  if (!date) return;
  choisirDate(date);
  afficherMessage(`Date sélectionnée : ${formaterDateComplete(date)}`);
};

const selectionnerJour = (date) => {
  choisirDate(date);
  ouvrirDialogueJour(date);
};

const afficherVueJour = (date) => {
  choisirDate(date);
  currentView.value = "day";
  fermerDialogueJour();
  afficherMessage(`Affichage de la journée du ${formaterDateComplete(date)}`);
};
</script>


<template>
  <div class="calendar-page">
    <!-- BARRE D'OUTILS PRINCIPALE DU CALENDRIER -->
    <v-card class="calendar-toolbar-card mb-4" elevation="1">
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 pa-3">
        <!-- Navigation temporelle -->
        <div class="d-flex align-center flex-wrap ga-2">
          <v-btn
            variant="outlined"
            color="#0b3b17"
            size="small"
            class="calendar-action text-none px-3"
            prepend-icon="mdi-calendar-today"
            @click="afficherAujourdhui"
          >
            Aujourd'hui
          </v-btn>

          <div class="d-flex align-center">
            <v-btn
              icon="mdi-chevron-left"
              variant="text"
              color="#0b3b17"
              size="small"
              title="Précédent"
              @click="naviguerPeriode(-1)"
            />
            <v-btn
              icon="mdi-chevron-right"
              variant="text"
              color="#0b3b17"
              size="small"
              title="Suivant"
              @click="naviguerPeriode(1)"
            />
          </div>

          <!-- Titre de la période courante -->
          <h2 class="calendar-title text-h6 font-weight-bold mb-0 text-capitalize">
            {{ libellePeriode }}
          </h2>
        </div>

        <!-- Sélecteur de date rapide & sélecteur de vues -->
        <div class="d-flex align-center flex-wrap ga-3">
          <!-- Saut rapide vers une date -->
          <div class="date-picker-wrapper d-flex align-center">
            <v-icon size="small" class="mr-2 text-medium-emphasis">mdi-calendar-search</v-icon>
            <input
              type="date"
              class="quick-date-input"
              :value="dateDuChamp"
              @change="changerDateDepuisChamp"
              title="Sélectionner une date"
            />
          </div>

         <div class="maintenance-filter">
          <v-checkbox
            v-for="filter in MAINTENANCE_FILTERS"
            :key="filter.value"
            v-model="maintenanceFilter"
            :value="filter.value"
            :label="filter.title"
            density="compact"
            hide-details
          />
        </div>

        <!-- <v-radio-group
          v-model="maintenanceFilter"
          hide-details
          class="maintenance-filter"
        >
          <v-radio
            v-for="filter in MAINTENANCE_FILTERS"
            :key="filter.value"
            :label="filter.title"
            :value="filter.value"
          />
        </v-radio-group> -->

          <v-btn-toggle
            v-model="currentView"
            mandatory
            color="#0b3b17"
            variant="outlined"
            divided
            class="view-toggle"
          >
            <v-btn value="month" size="small" class="text-none calendar-action">
              <v-icon start size="small">mdi-calendar-month</v-icon>
              <span>Mois</span>
            </v-btn>
            <v-btn value="week" size="small" class="text-none calendar-action">
              <v-icon start size="small">mdi-calendar-week</v-icon>
              <span>Semaine</span>
            </v-btn>
            <v-btn value="day" size="small" class="text-none calendar-action">
              <v-icon start size="small">mdi-calendar-day</v-icon>
              <span>Jour</span>
            </v-btn>
          </v-btn-toggle>

          <!-- Compteur de maintenances -->
          <v-chip
            color="grey-darken-1"
            variant="flat"
            size="small"
            prepend-icon="mdi-information-outline"
            class="d-none d-sm-inline-flex"
          >
            {{ libelleCompteur }}
          </v-chip>
        </div>
      </div>
    </v-card>

   
    <v-card class="calendar-main-card" elevation="2">
      <VueMois
        v-if="currentView === 'month'"
        :cells="joursDuMois"
        :week-day-names="WEEK_DAYS"
        :loading="loading"
        @select-day="selectionnerJour"
        @open-day="afficherVueJour"
        @open-slot="ouvrirDialogueJour"
      />

      <VueSemaine
        v-else-if="currentView === 'week'"
        :days="joursDeLaSemaine"
        :loading="loading"
        @open-day="afficherVueJour"
        @open-slot="ouvrirDialogueJour"
      />

      <VueJour
        v-else
        :day="jourSelectionne"
        :maintenances="maintenancesJourSelectionne"
        :loading="loading"
        @open-slot="ouvrirDialogueJour(selectedDate)"
        @open-maintenance="ouvrirMaintenanceDansListe"
      />
    </v-card>

    <CalendarLegend
      :items="legendItems"
      title="Types et repères"
      label="Légende du calendrier des maintenances"
    />

    <!-- DIALOGUE INTERACTIF DU CRÉNEAU / DU JOUR -->
    <SlotDialog
      v-model="dialogVisible"
      :date-label="dialogDateLabel"
      :maintenances="dialogMaintenances"
      :can-jump-to-day="currentView !== 'day'"
      @open-day="afficherVueJour(dialogDate)"
      @open-maintenance="ouvrirMaintenanceDansListe"
    />

    <!-- SNACKBAR DE CONFIRMATION INTERACTION -->
    <v-snackbar
      v-model="snackbarVisible"
      :timeout="2200"
      color="grey-darken-3"
      location="bottom right"
      density="compact"
    >
      {{ snackbarText }}
      <template #actions>
        <v-btn
          color="white"
          variant="text"
          size="small"
          @click="snackbarVisible = false"
        >
          OK
        </v-btn>
      </template>
    </v-snackbar>
  </div>
</template>

<style scoped lang="scss">
.calendar-page {
  font-family: inherit;
  width: 100%;
  font-size: 1.1em;
}

.calendar-page :deep(.text-caption) {
  font-size: 0.9rem !important;
}

.calendar-page :deep(.text-body-1),
.calendar-page :deep(.text-subtitle-1) {
  font-size: 1.15rem !important;
}

.calendar-toolbar-card {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #ffffff;
}

.calendar-title {
  color: #2e3a59;
  letter-spacing: -0.2px;
}

.quick-date-input {
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 1rem;
  color: #333333;
  outline: none;
  background-color: #fafafa;
  transition: border-color 0.2s;

  &:focus {
    border-color: #2e7d32;
    background-color: #ffffff;
  }
}

.view-toggle {
  border-radius: 6px;
  overflow: hidden;
}

.maintenance-filter {
  // width: 245px;
  // min-width: 215px;
  padding-left : 50px;
  padding-right : 50px;
}

.calendar-main-card {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #ffffff;
  overflow: hidden;
}
</style>




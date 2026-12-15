<script setup>
import { reactive, ref, computed, watch } from "vue";
import { useDemandeMaintenance } from "@/store/Maintenance/demande_store";
import { useVoitureStore } from "@/store/Maintenance/voiture_store";

const props = defineProps({
  
  modelValue: {
    type: Boolean,
    default: false,
  },
  typeDemande: {
    type: String,
    default: "",
  },
  // Code pré-généré depuis le sélecteur de type
  preGeneratedCode: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["update:modelValue", "saved"]);

const store = useDemandeMaintenance();
const voitureStore = useVoitureStore();

const loading = ref(false);
const preparing = ref(false);
const erreur = ref("");


const detailsVoiture = ref(null);
const loadingDetails = ref(false);

const userID = localStorage.getItem("userID");


const formatKm = (valeur) =>
  String(valeur).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

const dateDuJour = () => {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const form = reactive({
  DEMANDE_CODE: "",
  DEMANDE_DATE: dateDuJour(),
  DEMANDE_VOITURE: null,
  DEMANDE_KM: null,
  DEMANDE_MARQUE: null,
  DEMANDE_TYPE: props.typeDemande,
  DEMANDE_AUTEUR: userID ?? "",
  DEMANDE_DESCR: null,
});

const resetForm = () => {
  form.DEMANDE_CODE = props.preGeneratedCode || "";
  form.DEMANDE_DATE = dateDuJour();
  form.DEMANDE_VOITURE = null;
  form.DEMANDE_KM =null;
  form.DEMANDE_MARQUE = null;
  form.DEMANDE_TYPE = props.typeDemande;
  form.DEMANDE_AUTEUR = userID ?? "";
  form.DEMANDE_DESCR = null;
  erreur.value = "";
};

const getVoitureImmat = (v) =>
  String(v?.voiture_IMMAT ?? v?.IMMATRICULATION ?? v?.immatriculation ?? v?.voit_NUM ?? "").trim();

const getVoitureMarque = (v) =>
  String(v?.voiture_MARQUE ?? v?.MARQUE ?? v?.marque ?? "").trim();

const getVoitureModele = (v) =>
  String(v?.voiture_MODELE ?? v?.MODELE ?? v?.modele ?? "").trim();

const listeVoitNum = computed(() => {
  const byImmat = new Map();
  for (const v of voitureStore.voiture || []) {
    const immat = getVoitureImmat(v);
    if (!immat || byImmat.has(immat)) continue;
    byImmat.set(immat, {
      title: immat,
      value: immat,
      marque: getVoitureMarque(v),
      modele: getVoitureModele(v),
    });
  }
  return Array.from(byImmat.values());
});

const filterVoitureOption = (_value, queryText, item) => {
  const q = String(queryText ?? "").trim().toLowerCase();
  if (!q) return true;
  const raw = item?.raw ?? {};
  return [raw.title, raw.marque, raw.modele].some((field) =>
    String(field ?? "").toLowerCase().includes(q)
  );
};

const listeTypesMaintenance = computed(() => {
  return (store.typeMaintenance || [])
    .map((e) => e.enum_CODE)
    .filter(Boolean);
});


const preparer = async () => {
  resetForm();

  // Si un code pré-généré est fourni (depuis le sélecteur de type), l'utiliser
  if (props.preGeneratedCode) {
    form.DEMANDE_CODE = props.preGeneratedCode;
  }

  // Si un type pré-sélectionné est fourni, l'appliquer
  if (props.typeDemande) {
    form.DEMANDE_TYPE = props.typeDemande;
  }

  await voitureStore.ficheVoitureRHTRA();
  await store.getTypeMaint();

  if (form.DEMANDE_CODE) return;

  preparing.value = true;
  try {
    form.DEMANDE_CODE = await store.genererCodeDemande();
  } catch (error) {
    console.error("Impossible de préparer la nouvelle demande :", error);
    erreur.value = "Impossible de générer le code de la demande.";
  } finally {
    preparing.value = false;
  }
};

watch(
  () => props.modelValue,
  (ouvert) => {
    if (ouvert) preparer();
  },
  { immediate: true }
);

watch(
  () => props.preGeneratedCode,
  (nouveauCode) => {
    if (nouveauCode) form.DEMANDE_CODE = nouveauCode;
  }
);

// watch(
//   () => form.DEMANDE_VOITURE ,
// )

watch(
  () => props.typeDemande,
  (nouveauType) => {
    form.DEMANDE_TYPE = nouveauType;
  }
);

watch(
  () => form.DEMANDE_VOITURE,
  async (immat) => {
    if (!immat) {
      detailsVoiture.value = null;
      form.DEMANDE_KM = null;
      form.DEMANDE_MARQUE = null;
      return;
    }

    const voitureSelectionnee = (voitureStore.voiture || []).find(
      (v) => getVoitureImmat(v) === String(immat).trim()
    );
    const marque = voitureSelectionnee ? getVoitureMarque(voitureSelectionnee) : "";
    form.DEMANDE_MARQUE = marque || null;

    loadingDetails.value = true;
    try {
      const kmApi = await store.getKmVoiture(immat);
      const kmFiche = voitureSelectionnee?.voiture_KM ?? voitureSelectionnee?.KM ?? voitureSelectionnee?.km ?? null;
      detailsVoiture.value = kmApi ?? kmFiche;
      form.DEMANDE_KM = detailsVoiture.value;
    } finally {
      loadingDetails.value = false;
    }
  }
);


const fermer = () => {
  if (loading.value) return;
  visible.value = false;
};

const save = async () => {
  erreur.value = "";

  if (!form.DEMANDE_CODE) {
    erreur.value = "Aucun code de demande n'a été généré.";
    return;
  }

  if (!form.DEMANDE_VOITURE || !form.DEMANDE_DESCR.trim()) {
    erreur.value = "Veuillez renseigner tous les champs.";
    return;
  }

  loading.value = true;

  try {
    const payload = {
      DEMANDE_VOITURE: form.DEMANDE_VOITURE,
      DEMANDE_KM: form.DEMANDE_KM,
      DEMANDE_MARQUE: form.DEMANDE_MARQUE,
      DEMANDE_TYPE: form.DEMANDE_TYPE,
      DEMANDE_AUTEUR: form.DEMANDE_AUTEUR,
      DEMANDE_DESCR: form.DEMANDE_DESCR,
    };

    await store.insertDemande(form.DEMANDE_CODE, payload);

    console.log("Demande créée :", form.DEMANDE_CODE);

    emit("saved", form.DEMANDE_CODE);
    visible.value = false;
  } catch (error) {
    console.error("Erreur lors de la création :", error);
    erreur.value = "Erreur lors de la création de la demande :" , error;
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <v-dialog
    v-model="visible"
    max-width="760"
    scrim="black"
    class="demande-dialog"
    :persistent="loading"
  >
    <v-card class="form-dialog-card" rounded="lg">
      <div class="form-dialog-header">
        <div class="header-spacer" aria-hidden="true" />
        <div class="form-dialog-heading">
          <h1 class="form-dialog-title">Nouvelle demande de maintenance</h1>
        </div>
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          color="#0b3b17"
          :disabled="loading"
          @click="fermer"
        />
      </div>

      <v-card-text class="px-0 pb-2">
        <v-alert
          v-if="erreur"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
          closable
          @click:close="erreur = ''"
        >
          {{ erreur }}
        </v-alert>

        <v-row>
          <!-- CODE -->
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.DEMANDE_CODE"
              label="Code de la demande"
              variant="outlined"
              density="compact"
              color="#0b3b17"
              :loading="preparing"
              persistent-placeholder
              hide-details="auto"
              readonly
            />
          </v-col>

      <!--  DATE -->
          <!-- <v-col cols="12" md="6">
            <v-text-field
              v-model="form.DEMANDE_DATE"
              label="Date"
              type="date"
              variant="outlined"
              density="compact"
              color="#0b3b17"
              readonly
            />
          </v-col> -->

            <!-- TYPE -->
          <v-col cols="12" md="6">
            <v-select
              v-model="form.DEMANDE_TYPE"
              :items="listeTypesMaintenance"
              label="Type de demande"
              variant="outlined"
              density="compact"
              color="#0b3b17"
              placeholder="Choisir le type de Maintenance"
              persistent-placeholder
              hide-details="auto"
              clearable
              required
            />
          </v-col>


          <!-- VOITURE -->
          <v-col cols="12" md="6">
            <v-autocomplete
              v-model="form.DEMANDE_VOITURE"
              :items="listeVoitNum"
              item-title="title"
              item-value="value"
              :custom-filter="filterVoitureOption"
              label="Voiture"
              variant="outlined"
              density="compact"
              color="#0b3b17"
              clearable
              placeholder="Entrez l'Immatriculation du véhicule"
              persistent-placeholder
              hide-details="auto"
              required
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item v-bind="itemProps" class="voiture-option">
                  <template #title>
                    <span class="voiture-option__immat">{{ item.raw.title }}</span>
                  </template>
                  <template #subtitle>
                    <span v-if="item.raw.marque || item.raw.modele" class="voiture-option__meta">
                      <span v-if="item.raw.marque" class="voiture-option__marque">{{ item.raw.marque }}</span>
                      <span v-if="item.raw.marque && item.raw.modele" class="voiture-option__sep">•</span>
                      <span v-if="item.raw.modele" class="voiture-option__modele">{{ item.raw.modele }}</span>
                    </span>
                  </template>
                </v-list-item>
              </template>
            </v-autocomplete>
          </v-col>

          <!-- MARQUE -->
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.DEMANDE_MARQUE"
              label="Marque"
              variant="outlined"
              density="compact"
              color="#0b3b17"
              placeholder="La marque est optionnelle"
              persistent-placeholder
              hide-details="auto"
            />
          </v-col>

          <v-col cols="12" md="6" class="vehicle-details-column">
            <div v-if="loadingDetails" class="km-readout km-readout--loading">
              <span class="km-readout__label">Relevé kilométrique</span>
              <v-progress-linear indeterminate color="#0b3b17" height="2" class="km-readout__progress" />
            </div>
            <div
              v-else
              class="km-readout"
              :class="{ 'km-readout--empty': detailsVoiture === null || detailsVoiture === undefined }"
            >
              <div class="km-readout__left">
                <v-icon icon="mdi-counter" size="17" class="km-readout__icon" />
                <span class="km-readout__label">Kilométrage actuel</span>
              </div>
              <div v-if="detailsVoiture !== null && detailsVoiture !== undefined" class="km-readout__value">
                <strong>{{ formatKm(detailsVoiture) }}</strong>
                <span>km</span>
              </div>
              <div v-else class="km-readout__empty">
                ....
              </div>
            </div>
          </v-col>
        
        
          <!-- AUTEUR -->
          <!-- <v-col cols="12" md="6">
            <v-text-field
              v-model="form.DEMANDE_AUTEUR"
              label="Auteur"
              variant="outlined"
              density="compact"
            />
          </v-col> -->






          <!-- DESCRIPTION -->
          <v-col cols="12">
            <v-textarea
              v-model="form.DEMANDE_DESCR"
              label="Description de la demande"
              variant="outlined"
              color="#0b3b17"
              placeholder="Décrivez le problème ou l'intervention demandée"
              persistent-placeholder
              hide-details="auto"
              required
              rows="4"
            />
          </v-col>
        </v-row>
      </v-card-text>

      <v-card-actions class="justify-end px-0 pt-2">
        <v-btn variant="text" class="text-none" :disabled="loading" @click="fermer">
          Annuler
        </v-btn>
        <v-btn
          color="#0b3b17"
          variant="flat"
          class="text-none px-5 font-weight-bold"
          :loading="loading"
          :disabled="loading || preparing || !form.DEMANDE_CODE"
          @click="save"
        >
          Enregistrer
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped lang="scss">
.form-dialog-card {
  width: 100%;
  background: rgba(248, 255, 249, 0.82);
  -webkit-backdrop-filter: blur(28px) saturate(145%);
  backdrop-filter: blur(28px) saturate(145%);
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 20px 52px rgba(7, 36, 17, 0.14);
  padding: 24px 28px 24px;
  position: relative;
}

.form-dialog-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}

.form-dialog-heading {
  flex: 1;
  min-width: 0;
  text-align: center;
}

.header-spacer {
  width: 36px;
}

.form-dialog-title {
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: 0;
  color: #212121;
  font-family: inherit;
  margin: 0;
}

.form-dialog-card :deep(.v-field-label),
.form-dialog-card :deep(.v-field-label--floating) {
  opacity: 1;
  color: #1c3120;
  font-weight: 700;
}

.form-dialog-card :deep(.v-field) {
  background-color: rgba(255, 255, 255, 0.85);
  border-radius: 8px;
}

.form-dialog-card :deep(.v-field__outline) {
  --v-field-border-opacity: 1;
  color: rgba(11, 59, 23, 0.28);
}

.form-dialog-card :deep(.v-field:hover .v-field__outline) {
  color: rgba(11, 59, 23, 0.55);
}

.form-dialog-card :deep(.v-field--focused .v-field__outline) {
  color: #0b3b17;
}
</style>

<style>
/* Non scopé : le v-dialog est téléporté à la racine du <body> */
.demande-dialog .v-overlay__scrim {
  opacity: 0.35;
  backdrop-filter: blur(25px);
  -webkit-backdrop-filter: blur(25px);
}


.km-readout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
  padding: 6px 12px;
  background: #ffffff;
  border: 1px solid #cfd9d0;
  border-radius: 6px;
}

.km-readout--loading {
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 6px;
}

.km-readout__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.km-readout__icon {
  color: #285b2a;
  flex-shrink: 0;
}

.km-readout__label {
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #526052;
  white-space: nowrap;
}

.km-readout__value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.km-readout__value strong {
  font-size: 0.98rem;
  font-weight: 700;
  color: #132215;
  letter-spacing: 0.02em;
}

.km-readout__value span {
  font-size: 0.75rem;
  font-weight: 600;
  color: #5f6e60;
  text-transform: uppercase;
}

.km-readout--empty {
  background: rgba(255, 255, 255, 0.7);
  border-color: rgba(11, 59, 23, 0.22);
}

.km-readout__empty {
  font-size: 0.82rem;
  font-weight: 500;
  color: #6b796c;
  white-space: nowrap;
}

.km-readout__progress {
  border-radius: 2px;
}

.vehicle-details-column {
  min-height: 52px;
}

.details-titre {
  font-weight: 600;
  margin-bottom: 6px;
  color: #1976d2;
}

.voiture-option {
  padding-top: 6px !important;
  padding-bottom: 6px !important;
  border-bottom: 1px solid rgba(11, 59, 23, 0.08);
}

.voiture-option:last-child {
  border-bottom: none;
}

.voiture-option__immat {
  display: block;
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #0b3b17;
  line-height: 1.25;
}

.voiture-option__meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: 0.78rem;
  line-height: 1.2;
}

.voiture-option__marque {
  font-weight: 600;
  color: #285b2a;
}

.voiture-option__sep {
  color: #829782;
}

.voiture-option__modele {
  color: #526052;
}
</style>

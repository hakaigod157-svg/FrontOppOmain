<script setup>
import { reactive, ref, computed, watch } from "vue";
import { useDemandeMaintenance } from "@/store/Maintenance/demande_store";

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

const listeVoitNum = computed(() => {
  return (store.voitures || [])
    .map((v) => v.voit_NUM)
    .filter(Boolean);
});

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

  await store.getVoitureRhtra();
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
      return;
    }

    loadingDetails.value = true;
    try {
      detailsVoiture.value = await store.getKmVoiture(immat);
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
              readonly
            />
          </v-col>

          <!-- DATE
          <v-col cols="12" md="6">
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
              clearable
              required
            />
          </v-col>


          <!-- VOITURE -->
          <v-col cols="12" md="6">
            <v-autocomplete
              v-model="form.DEMANDE_VOITURE"
              :items="listeVoitNum"
              label="Voiture"
              variant="outlined"
              density="compact"
              color="#0b3b17"
              clearable
              placeholder="Entrez l'Immatriculation du véhicule"
              required
            />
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
            />
          </v-col>

          <v-col cols="12" md="6" class="vehicle-details-column">
            <div v-if="loadingDetails" class="details-voiture details-voiture--loading">
              <v-progress-linear indeterminate />
            </div>
            <div v-else-if="detailsVoiture" class="details-voiture">
              Km actuel du véhicule : {{ formatKm(detailsVoiture) }} km
            </div>
            <div v-else class="details-voiture-placeholder" aria-hidden="true" />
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


.details-voiture {
  background: #eefff0;            /* fond différent du reste du formulaire */
  border-left: 4px solid #0b3b17; /* petit trait de couleur à gauche */
  border-radius: 6px;
  padding: 12px 16px;
}

.vehicle-details-column {
  min-height: 64px;
}

.details-voiture-placeholder,
.details-voiture--loading {
  min-height: 40px;
}

.details-voiture--loading {
  display: flex;
  align-items: center;
}

.details-titre {
  font-weight: 600;
  margin-bottom: 6px;
  color: #1976d2;
}
</style>

<script setup>
import { computed, ref } from "vue";
import TableVirtuelle from "@/components/mecano/TableVirtuelle.vue";
import { useDemandeMaintenance } from "@/store/Maintenance/demande_store";
import { useEtapeStore } from "@/store/Maintenance/etape_store";
import { getMaintenanceTypeColor } from "@/utils/maintenanceTypeColor";
import CardHorizontale from "@/components/mecano/UI/CardHorizontale.vue";
import BoutonRetourFermer from "@/components/mecano/UI/BoutonRetourFermer.vue";

const props = defineProps({
  typeMaintenance: { type: String, required: true },
  classificationSelectionnee: { type: String, required: true },
});
const emit = defineEmits(["close"]);

const maintenanceStore = useDemandeMaintenance();
const etapeStore = useEtapeStore();
const types = ref([]);
const classifications = ref([]);
const typeSelectionne = ref(null);
const kanban = ref([]);
// État initial des énumérations, indexé par ENUM_VALEUR.
const listesInitiales = ref([]);
// Changements en attente : une entrée par ENUM_VALEUR modifiée.
const changements = ref([]);
const couleurType = computed(() => getMaintenanceTypeColor(typeSelectionne.value?.type, maintenanceStore.typeMaintenance));
const loadingTypes = ref(false);
const loadingEtapes = ref(false);
const rechercheType = ref("");
const etapeGlissee = ref(null);
const messageEdition = ref("");
const etapesDisponibles = ref([]);
const loadingDisponibles = ref(false);
const enregistrementEnCours = ref(false);

const headers = [
  { title: "Type de maintenance", key: "type", width: "32%" },
  { title: "Étapes disponibles", key: "description" },
  { title: "Sélection", key: "selection", width: "150px", align: "center" },
];

const nombreTypesVisibles = computed(() => {
  const query = rechercheType.value.trim().toLowerCase();
  if (!query) return types.value.length;
  return types.value.filter((item) =>
    `${item.type} ${item.description} ${item.selection}`.toLowerCase().includes(query)
  ).length;
});
const hauteurTableau = computed(() => loadingTypes.value
  ? 230
  : Math.max(80, nombreTypesVisibles.value * 50 + 40)
);

const lireCode = (item) => String(typeof item === "string"
  ? item
  : item?.enum_CODE ??  item?.enum_code ?? item?.enum_VALEUR ?? item?.maint_TYPE ?? ""
).trim();

const chargerTypes = async () => {
  loadingTypes.value = true;
  const liste = await maintenanceStore.getTypeMaint();
  const typesUniques = new Map();
  for (const item of (Array.isArray(liste) ? liste : maintenanceStore.typeMaintenance || [])) {
    const type = lireCode(item);
    if (!type) continue;
    typesUniques.set(type.toUpperCase(), {
      type,
      description: type.toUpperCase() === "PONCTUELLE"
        ? "Étapes regroupées par classification"
        : "Étapes associées à ce type de maintenance",
      selection: "Afficher les étapes",
    });
  }
  types.value = [...typesUniques.values()];
  loadingTypes.value = false;
};

const chargerEtapesDisponibles = async () => {
  loadingDisponibles.value = true;
  const liste = await etapeStore.getParametreRhtra();
  const source = Array.isArray(liste) ? liste : etapeStore.parametre || [];
  etapesDisponibles.value = [...new Map(source.map((item) => {
    const code = String(item?.code ?? item?.enum_CODE ?? item?.param_CODE ?? item ?? "").trim();
    return [code.toLocaleLowerCase(), { ...((typeof item === "object" && item) ? item : {}), code }];
  }).filter(([code]) => code)).values()];
  loadingDisponibles.value = false;
};

const chargerClassifications = async () => {
  const liste = await maintenanceStore.getClassification();
  const source = Array.isArray(liste) ? liste : maintenanceStore.enumerations || [];
  classifications.value = [...new Set(source.map(lireCode).filter(Boolean))];
};

const suffixeEnumeration = (type, classification) => {
  if (type.toUpperCase() === "PONCTUELLE") return classification;
  return type.toUpperCase() === "PREVENTIVE" ? "PREVENTIVE" : type;
};

const valeurEnumeration = (prefixe, type, classification) =>
  `${prefixe}${suffixeEnumeration(type, classification)}`;

const codeEtape = (etape) => lireCode(
  etape?.enum_CODE ?? etape?.code ?? etape?.maint_ETAPE_LIGNE ?? etape?.maint_INTERV_REAL ?? ""
);

const codesEtapes = (etapes) => etapes.map(codeEtape).filter(Boolean);

const trierParOrdre = (etapes) => [...etapes].sort((a, b) => {
  const oa = a?.ordre ?? a?.ORDRE;
  const ob = b?.ordre ?? b?.ORDRE;
  if (oa == null && ob == null) return 0;
  if (oa == null) return 1;
  if (ob == null) return -1;
  return Number(oa) - Number(ob);
});

const reindexerEtapes = (etapes, enumValeur) => {
  etapes.forEach((etape, idx) => {
    etape.enum_VALEUR = enumValeur;
    etape.ordre = idx + 1;
  });
};

const chargerEnumerationEtapes = async (prefixe, type, classification) => {
  const valeur = valeurEnumeration(prefixe, type, classification);
  const liste = await maintenanceStore.getEnumeration(valeur);
  return Array.isArray(liste) ? trierParOrdre(liste) : [];
};

const selectionnerType = async (type) => {
  typeSelectionne.value = type;
  kanban.value = [];
  listesInitiales.value = [];
  changements.value = [];
  classifications.value = [];
  loadingEtapes.value = true;
  if (props.classificationSelectionnee) {
    classifications.value = [props.classificationSelectionnee];
  } else if (type.type.trim().toUpperCase() === "PONCTUELLE") {
    await chargerClassifications();
  } else {
    classifications.value = [type.type];
  }
  kanban.value = await Promise.all(classifications.value.map(async (classification) => {
    const [prepa, real] = await Promise.all([
      chargerEnumerationEtapes("ETAPE_PREPA_", type.type, classification),
      chargerEnumerationEtapes("ETAPE_REAL_", type.type, classification),
    ]);
    return { classification, prepa: [...prepa], real: [...real] };
  }));
  listesInitiales.value = kanban.value.flatMap((colonne) => ([
    {
      enum_VALEUR: valeurEnumeration("ETAPE_PREPA_", type.type, colonne.classification),
      codesInitiaux: codesEtapes(colonne.prepa),
    },
    {
      enum_VALEUR: valeurEnumeration("ETAPE_REAL_", type.type, colonne.classification),
      codesInitiaux: codesEtapes(colonne.real),
    },
  ]));
  loadingEtapes.value = false;
};

const labelEtape = (etape, nature) => {
  const code = nature === "prepa"
    ? etape?.enum_CODE ??  etape?.maint_ETAPE_LIGNE ?? etape?.code
    : etape?.enum_CODE ??  etape?.maint_INTERV_REAL ?? etape?.code;
  return code || etape?.enum_VALEUR;
};

const debutGlisser = (event, etape, nature, index, classification) => {
  etapeGlissee.value = { etape, nature, index, classification };
  event.dataTransfer.effectAllowed = "move";
};




/**
 * Enregistre un changement dans la liste `changements` (List<Change>).
 * Stocke chaque ENUM_VALEUR modifiée de façon unique avant l'envoi.
 */

const enregistrerChangement = (enumValeur) => {
  if (!enumValeur) return;
  const existant = changements.value.findIndex((c) => c.enum_VALEUR === enumValeur);
  if (existant === -1) {
    changements.value.push({ enum_VALEUR: enumValeur });
  }
};

/**
 * Amle carte batabataina be io 
 * 
 */
const deposerEtape = (event, destination, classification, targetIndex = null) => {
  event.preventDefault();
  const source = etapeGlissee.value;
  if (!source || !typeSelectionne.value) return;

  const colonneCible = kanban.value.find((item) => item.classification === classification);
  const listeCible = destination === "prepa" ? colonneCible?.prepa : colonneCible?.real;
  if (!listeCible) return;

  const prefixeCible = destination === "prepa" ? "ETAPE_PREPA_" : "ETAPE_REAL_";
  const enumValeurCible = valeurEnumeration(prefixeCible, typeSelectionne.value.type, classification);

  if (source.nature === "available") {
    const codeSource = lireCode(source.etape?.code ?? codeEtape(source.etape));
    if (!codeSource || listeCible.some((item) => codeEtape(item) === codeSource)) {
      etapeGlissee.value = null;
      return;
    }
    const insertion = targetIndex == null ? listeCible.length : targetIndex;
    const nouvelleEtape = {
      ...source.etape,
      enum_CODE: codeSource,
      enum_VALEUR: enumValeurCible,
      ordre: insertion + 1,
    };
    listeCible.splice(insertion, 0, nouvelleEtape);
    reindexerEtapes(listeCible, enumValeurCible);
    enregistrerChangement(enumValeurCible);
  } else {
    const colonneSource = kanban.value.find((item) => item.classification === source.classification);
    const listeSource = source.nature === "prepa" ? colonneSource?.prepa : colonneSource?.real;
    if (!listeSource) return;

    const prefixeSource = source.nature === "prepa" ? "ETAPE_PREPA_" : "ETAPE_REAL_";
    const enumValeurSource = valeurEnumeration(prefixeSource, typeSelectionne.value.type, source.classification);

    const etapeADeplacer = listeSource[source.index];
    if (!etapeADeplacer) return;

    if (listeSource !== listeCible) {
      const codeDeplace = codeEtape(etapeADeplacer);
      if (listeCible.some((item) => codeEtape(item) === codeDeplace)) {
        etapeGlissee.value = null;
        messageEdition.value = `L’étape « ${codeDeplace} » existe déjà dans cette liste.`;
        return;
      }
    }

    const [etape] = listeSource.splice(source.index, 1);
    let insertion = targetIndex == null ? listeCible.length : targetIndex;
    if (listeSource === listeCible && source.index < insertion) insertion -= 1;
    listeCible.splice(Math.max(0, insertion), 0, etape);

    reindexerEtapes(listeCible, enumValeurCible);
    if (enumValeurSource !== enumValeurCible) {
      reindexerEtapes(listeSource, enumValeurSource);
      enregistrerChangement(enumValeurSource);
    }
    enregistrerChangement(enumValeurCible);
  }

  etapeGlissee.value = null;
  messageEdition.value = "Étape déplacée. Pensez à enregistrer les changements.";
};

const supprimerEtape = (nature, index, classification) => {
  if (!typeSelectionne.value) return;
  const colonne = kanban.value.find((item) => item.classification === classification);
  const liste = nature === "prepa" ? colonne?.prepa : colonne?.real;
  if (!liste) return;
  liste.splice(index, 1);
  const prefixe = nature === "prepa" ? "ETAPE_PREPA_" : "ETAPE_REAL_";
  const enumValeur = valeurEnumeration(prefixe, typeSelectionne.value.type, classification);
  reindexerEtapes(liste, enumValeur);
  enregistrerChangement(enumValeur);
  messageEdition.value = "Étape retirée du tableau. Pensez à enregistrer les changements.";
};

const trouverListeParEnumValeur = (enumValeur) => {
  for (const colonne of kanban.value) {
    const valPrepa = valeurEnumeration("ETAPE_PREPA_", typeSelectionne.value.type, colonne.classification);
    if (valPrepa === enumValeur) {
      return { colonne, nature: "prepa", etapes: colonne.prepa };
    }
    const valReal = valeurEnumeration("ETAPE_REAL_", typeSelectionne.value.type, colonne.classification);
    if (valReal === enumValeur) {
      return { colonne, nature: "real", etapes: colonne.real };
    }
  }
  return null;
};

const enregistrerModifications = async () => {
  if (enregistrementEnCours.value || !typeSelectionne.value) return;

  // Vérifier d'abord quelles listes stockées dans changements ont réellement changé par rapport à l'état initial.
  const changementsEffectifs = changements.value
    .map(({ enum_VALEUR }) => {
      const cible = trouverListeParEnumValeur(enum_VALEUR);
      if (!cible) return null;

      const codes = codesEtapes(cible.etapes);
      const initiale = listesInitiales.value.find((item) => item.enum_VALEUR === enum_VALEUR);
      const codesInitiaux = initiale?.codesInitiaux ?? [];

      if (codes.join(",") === codesInitiaux.join(",")) return null;
      return { enum_VALEUR, codes, cible };
    })
    .filter(Boolean);

  if (!changementsEffectifs.length) {
    changements.value = [];
    messageEdition.value = "Aucune liste n’a changé.";
    return;
  }

  const listeVide = changementsEffectifs.find(({ codes }) => codes.length === 0);
  if (listeVide) {
    messageEdition.value = `La liste « ${listeVide.enum_VALEUR} » est vide. La procédure refuse d’enregistrer une liste vide.`;
    return;
  }
  const listeTropLongue = changementsEffectifs.find(({ codes }) => codes.join(",").length > 254);
  if (listeTropLongue) {
    messageEdition.value = `La liste « ${listeTropLongue.enum_VALEUR} » dépasse la limite de 254 caractères de la procédure.`;
    return;
  }

  // Vider la liste temporaire dès la validation de l'enregistrement; réajouter les listes non enregistrées si erreur.
  changements.value = [];
  enregistrementEnCours.value = true;
  const restants = changementsEffectifs.map(({ enum_VALEUR }) => ({ enum_VALEUR }));

  try {
    for (const { enum_VALEUR, codes, cible } of changementsEffectifs) {
      const payload = {
        valeur: enum_VALEUR,
        PAYLOAD: codes.join(","),
      };
      const resultat = await etapeStore.upadeTypeMaintenance(payload);
      const initiale = listesInitiales.value.find((item) => item.enum_VALEUR === enum_VALEUR);

      if (Array.isArray(resultat) && resultat.length > 0) {
        const filtres = resultat.filter((item) => {
          const v = item?.enum_VALEUR ;
          return !v || v === enum_VALEUR;
        });
        const miseAJour = trierParOrdre(filtres.length > 0 ? filtres : resultat);
        if (cible.nature === "prepa") {
          cible.colonne.prepa = miseAJour;
        } else {
          cible.colonne.real = miseAJour;
        }
        if (initiale) initiale.codesInitiaux = codesEtapes(miseAJour);
      } else if (initiale) {
        initiale.codesInitiaux = [...codes];
      }

      const idx = restants.findIndex((item) => item.enum_VALEUR === enum_VALEUR);
      if (idx !== -1) restants.splice(idx, 1);
    }
    messageEdition.value = "Les étapes ont été enregistrées.";
    
  } catch (error) {
    changements.value = restants;
    console.error("Erreur lors de l’enregistrement des étapes :", error?.response?.status, error?.response?.data || error);
    const messageServeur = typeof error?.response?.data === "string"
      ? error.response.data
      : (error?.response?.data?.message || error?.response?.data?.error || error?.message);
    messageEdition.value = messageServeur || "Une erreur est survenue pendant l’enregistrement des étapes.";
  } finally {
    enregistrementEnCours.value = false;
  }
};

typeSelectionne.value = { type: props.typeMaintenance };
selectionnerType(typeSelectionne.value);
chargerEtapesDisponibles();
</script>

<template>
  <div class="page-reparations">
    <v-card-actions density="compact" class="page-actions">
      <BoutonRetourFermer label="Retour" density="compact" @click="emit('close')" />
      <v-spacer />
      <div>

        <h1>Modifier les étapes · {{ classificationSelectionnee }}</h1>
        <v-spacer />
      </div>
    </v-card-actions>

    <div v-if="false" class="types-section">
      <div class="types-toolbar">
        <v-text-field
          v-model="rechercheType"
          placeholder="Rechercher un type de maintenance"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          class="search-types"
        />
        <span class="types-count">{{ types.length }} type(s)</span>
      </div>
      <TableVirtuelle
        :headers="headers"
        :items="types"
        :search="rechercheType"
        :loading="loadingTypes"
        :height="hauteurTableau"
        :selected-item-id="typeSelectionne?.type"
        selected-item-key="type"
        @click:row="selectionnerType"
      >
        <template #item.type="{ item }">
          <div class="type-cell">
            <strong>{{ item.type }}</strong>
          </div>
        </template>
        <template #item.selection="{ item }">
          <span class="selection-label" :class="{ selected: item.type === typeSelectionne?.type }">
            {{ item.type === typeSelectionne?.type ? "Sélectionné" : item.selection }}
          </span>
        </template>
      </TableVirtuelle>
    </div>

    <section v-if="typeSelectionne" class="details-section">
      <!-- <div class="selected-type">
        <span>Type de maintenance sélectionné</span>
        <strong>{{ typeSelectionne.type }}</strong>
      </div> -->
      <div class="edit-toolbar">
        <span>Glissez les étapes pour les réordonner ou les déplacer entre Étape et Technique.</span>
      </div>
      <v-alert
        v-if="messageEdition"
        density="compact"
        variant="tonal"
        :type="messageEdition === 'Les étapes ont été enregistrées.' ? 'success' : 'info'"
        :class="{ 'message-success': messageEdition === 'Les étapes ont été enregistrées.' }"
      >{{ messageEdition }}</v-alert>

      <div v-if="loadingEtapes" class="kanban kanban-skeleton" aria-label="Chargement des étapes">
        <section
          v-for="classification in (classifications.length ? classifications : [typeSelectionne.type])"
          :key="`skeleton-${classification}`"
          class="classification"
        >
        
          <v-skeleton-loader type="text" class="skeleton-title" />
          <div class="lanes">
            <section v-for="lane in 2" :key="lane" class="lane">
              <header class="lane-heading">
                <v-skeleton-loader type="text" class="skeleton-lane-heading" />
                <v-skeleton-loader type="text" class="skeleton-count" />
              </header>
              <div v-for="ligne in 3" :key="ligne" class="skeleton-step">
                <v-skeleton-loader type="text" />
              </div>
            </section>
          </div>

        </section>
      </div>
      <div v-else-if="!kanban.length" class="empty-state">
        Aucune étape disponible pour ce type.
      </div>
      <div v-else class="kanban">
        <aside class="available-steps">
          <h3>Étapes disponibles</h3>
          <div v-if="loadingDisponibles" class="available-loading">Chargement des étapes…</div>
          <div v-else-if="!etapesDisponibles.length" class="available-loading">Aucune étape disponible</div>
          <CardHorizontale
            v-for="etape in etapesDisponibles"
            :key="etape.code"
            class="step-card available-step"
            compact
            :color="couleurType"
            draggable="true"
            @dragstart="debutGlisser($event, etape, 'available', -1, '')"
          >
            <span>{{ etape.code }}</span>
          </CardHorizontale>
        </aside>
        <section v-for="colonne in kanban" :key="colonne.classification" class="classification">
          <h3>{{ colonne.classification }}</h3>
          <div class="lanes">
            <section class="lane lane-prepa" @dragover.prevent @drop="deposerEtape($event, 'prepa', colonne.classification)">
              <header class="lane-heading">
                <strong>Étape</strong>
                <span>{{ colonne.prepa.length }}</span>
              </header>
              <CardHorizontale v-for="(etape, index) in colonne.prepa" :key="index" class="step-card draggable-step" compact :color="couleurType" draggable="true" @dragstart="debutGlisser($event, etape, 'prepa', index, colonne.classification)" @dragover.prevent @drop.stop="deposerEtape($event, 'prepa', colonne.classification, index)">
                <span class="step-label">{{ labelEtape(etape, 'prepa') }}</span>
                <v-btn icon="mdi-trash-can-outline" size="x-small" variant="text" color="error" :aria-label="`Supprimer ${labelEtape(etape, 'prepa')}`" @click.stop="supprimerEtape('prepa', index, colonne.classification)" />
              </CardHorizontale>
              <p v-if="!colonne.prepa.length" class="lane-empty">Aucune étape enregistrée</p>
            </section>

            <section class="lane lane-technique" @dragover.prevent @drop="deposerEtape($event, 'real', colonne.classification)">
              <header class="lane-heading">
                <strong>Technique</strong>
                <span>{{ colonne.real.length }}</span>
              </header>
              <CardHorizontale v-for="(etape, index) in colonne.real" :key="index" class="step-card draggable-step" compact :color="couleurType" draggable="true" @dragstart="debutGlisser($event, etape, 'real', index, colonne.classification)" @dragover.prevent @drop.stop="deposerEtape($event, 'real', colonne.classification, index)">
                <span class="step-label">{{ labelEtape(etape, 'real') }}</span>
                <v-btn icon="mdi-trash-can-outline" size="x-small" variant="text" color="error" :aria-label="`Supprimer ${labelEtape(etape, 'real')}`" @click.stop="supprimerEtape('real', index, colonne.classification)" />
              </CardHorizontale>
              <p v-if="!colonne.real.length" class="lane-empty">Aucune étape enregistrée</p>
            </section>
            

          </div>
          <div class="btnEnregistrer">
              <v-btn density="compact" color="success" :loading="enregistrementEnCours" :disabled="enregistrementEnCours" @click="enregistrerModifications">Enregistrer</v-btn>
            </div>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.btnEnregistrer{ display : flex ; justify-content: center; padding-top: 15px;}
.page-reparations { display: flex; flex-direction: column; gap: 14px; width: 100%; }
.page-actions { padding: 0; }
.page-actions h2 { margin: 0; font-size: 1.1rem; font-weight: 400; }
.types-section { margin-bottom: 8px; }
.types-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 8px; }
.search-types { max-width: 420px; font-size: .875rem; }
.search-types :deep(.v-field) { border-radius: 4px; box-shadow: none; }
.types-count { color: #757575; font-size: .82rem; white-space: nowrap; }
.type-cell { display: flex; align-items: center; min-height: 43px; line-height: 1.3; }
.type-cell strong { color: #263238; font-size: .85rem; font-weight: 600; }
.selection-label { color: #526057; font-size: .76rem; }
.selection-label.selected { color: #144f0e; font-weight: 700; }
.types-section :deep(.maint_header tbody tr.v-data-table__tr) { cursor: pointer; }
.types-section :deep(.maint_header tbody tr.v-data-table__tr:hover) { background: #f4f7f4; }
.types-section :deep(.maint_header tbody tr.v-data-table__tr > td) { height: 30px !important; padding-left: 15px !important; }
.types-section :deep(.maint_header tbody tr:not(.v-data-table__tr)) { display: none; }
.details-section { display: flex; flex-direction: column; gap: 8px; }
.message-success { animation: success-pop 280ms ease-out; background-color: #0b3b17 !important; color: #fff !important; }
.message-success :deep(.v-alert__prepend), .message-success :deep(.v-alert__content) { color: #fff !important; }
@keyframes success-pop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
.edit-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 54px; padding: 8px 14px; border: 1px solid #dfe6e0; border-radius: 6px; background: #f8faf8; color: #526057; font-size: .95rem; }
.edit-toolbar :deep(.v-btn) { min-height: 44px; padding-inline: 20px; font-weight: 600; }
.selected-type { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 42px; padding: 8px 12px; border: 1px solid #dfe6e0; border-left: 3px solid #2e7d32; border-radius: 4px; background: #f5f7f5; }
.selected-type span { color: #526057; font-size: .82rem; }
.selected-type strong { color: #24402a; font-size: .9rem; font-weight: 700; }
.kanban { display: flex; align-items: stretch; gap: 18px; width: 85%; min-height: 35vh; overflow-x: auto; }
.available-steps { flex: 0 0 285px; max-height: 72vh; overflow-y: auto; padding: 16px; border: 1px solid #dfe6e0; border-radius: 7px; background: #f5f7f5; }
.available-steps h3 { position: sticky; top: -16px; z-index: 1; margin: -16px -16px 12px; padding: 16px; border-bottom: 1px solid #dfe6e0; border-radius: 7px 7px 0 0; background: #f5f7f5; color: #24402a; font-size: 1.05rem; font-weight: 700; }
.available-step { cursor: grab; }
.available-loading { padding: 8px 0; color: #757575; font-size: .8rem; }
.classification { flex: 1 0 760px; min-width: 760px; padding: 18px; border: 1px solid #e0e0e0; border-radius: 7px; background: #fafafa; }
.classification > h3 { margin: 0 0 16px; padding-bottom: 12px; border-bottom: 1px solid #e0e0e0; font-size: 1.2rem; font-weight: 700; }
.lanes { display: grid; grid-template-columns: minmax(320px, 1fr) minmax(320px, 1fr); gap: 16px; min-height: 55vh; }
.lane { min-width: 0; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; background: white; }
.lane-heading { display: flex; justify-content: space-between; align-items: center; min-height: 48px; margin: -12px -12px 12px; padding: 8px 12px; border-bottom: 1px solid #e0e0e0; color: #424242; font-size: .95rem; }
.lane-prepa .lane-heading { border-bottom-color: #c9ddca; background: #edf5ed; color: #285b2d; }
.lane-technique .lane-heading { border-bottom-color: #cbd5e1; background: #eef2f7; color: #3e536d; }
.lane-heading span { color: #757575; font-weight: 400; }
.step-card { margin-bottom: 9px; font-size: .95rem; line-height: 1.45; }
.step-label { flex: 1; min-width: 0; }
.draggable-step { cursor: grab; }
.draggable-step :deep(.v-btn) { width: 38px; height: 38px; }
.draggable-step:active { cursor: grabbing; opacity: .65; }
.lane-empty { padding: 8px 0; color: #757575; font-size: .8rem; }
.kanban-skeleton .skeleton-title { width: 45%; margin-bottom: 12px; }
.kanban-skeleton .skeleton-lane-heading { width: 70%; }
.kanban-skeleton .skeleton-count { width: 18px; }
.kanban-skeleton .skeleton-step { min-height: 37px; margin-bottom: 7px; padding: 9px; border: 1px solid #e0e0e0; border-left: 3px solid #cfd8dc; border-radius: 4px; }
.kanban-skeleton :deep(.v-skeleton-loader__text) { margin: 0; }
.empty-state { display: flex; align-items: center; gap: 10px; min-height: 70px; color: #757575; font-size: .88rem; }
@media (max-width: 500px) {
  .kanban { flex-direction: column; min-height: 0; overflow: visible; }
  .available-steps { flex: auto; max-height: 35vh; }
  .classification { flex: auto; min-width: 0; }
  .lanes { grid-template-columns: 1fr; min-height: 0; }
  .edit-toolbar { align-items: stretch; flex-direction: column; }
}
</style>

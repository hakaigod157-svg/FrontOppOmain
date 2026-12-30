<script setup>
import NouvelleEntiteButton from "@/components/mecano/UI/NouvelleEntiteButton.vue";
import BoutonOutline from "@/components/mecano/UI/BoutonOutline.vue";
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { maintStore } from "@/store/Maintenance/maintenance_store";
import { useDemandeMaintenance } from "@/store/Maintenance/demande_store";
import { useVoitureStore } from "@/store/Maintenance/voiture_store";
import TableVirtuelle from "@/components/mecano/TableVirtuelle.vue";
import SelecteurAffichage from "@/components/mecano/FicheVoiture/SelecteurAffichage.vue";
import AjoutVoiture from "@/components/mecano/FicheVoiture/AjoutVoiture.vue";
import EditVoiture from "@/components/mecano/FicheVoiture/EditVoiture.vue";
import DetailVehicule from "@/components/mecano/FicheVoiture/DétailVéhicule.vue";

import imageDamas from "@/assets/damas.jpg";
import imageBt50 from "@/assets/bt50.jpeg";
import imageGeely from "@/assets/geely.jpeg";

const searchQuery = ref("");
const viewMode = ref("table");
const filtreMarque = ref(null);
const filtreAnnee = ref(null);
const filtreStatut = ref(null);
const dateHeure = ref(new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }));
const maintenanceStore = maintStore();
const demandeStore = useDemandeMaintenance();
const voitureStore = useVoitureStore();
const router = useRouter();

const selectedVehicule = ref(null);
const panelVisible = ref(false);
const loadingDetails = ref(false);
const ajoutOuvert = ref(false);
const editionOuverte = ref(false);
const ajoutErreur = ref("");
const editionErreur = ref("");
const detailPleinEcran = ref(false);
const maintenanceExpandedId = ref(null);

const selectionRequestId = ref(0);

const getDefaultImage = (marque, modele) => {
  const label = `${marque ?? ""} ${modele ?? ""}`.toUpperCase();
  if (label.includes("DAMAS")) return imageDamas;
  if (label.includes("GEELY")) return imageGeely;
  if (label.includes("BT-50") || label.includes("BT50") || label.includes("MAZDA")) return imageBt50;
  return "";
};

const detectImageMime = (bytes) => {
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 4 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return "image/webp";
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return "image/gif";
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) return "image/bmp";
  return "image/jpeg";
};

const bytesToBase64 = (bytes) => {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

const formatImageSrc = (rawImage, marque, modele) => {
  if (Array.isArray(rawImage) || rawImage instanceof Uint8Array) {
    if (!rawImage.length) return getDefaultImage(marque, modele);
    const bytes = Uint8Array.from(rawImage, (b) => b & 0xff);
    return `data:${detectImageMime(bytes)};base64,${bytesToBase64(bytes)}`;
  }

  if (typeof rawImage !== "string" || !rawImage.trim()) {
    return getDefaultImage(marque, modele);
  }

  const val = rawImage.trim();
  if (
    /^(data:|blob:|https?:\/\/)/i.test(val) ||
    (!val.startsWith("/9j/") && /^\/(img|assets|media|static)\//i.test(val))
  ) {
    return val;
  }

  const hex = val.replace(/^(0x|0X|\\x)/, "").replace(/\s+/g, "");
  if (hex.length >= 8 && hex.length % 2 === 0 && /^[0-9A-Fa-f]+$/.test(hex)) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }
    return `data:${detectImageMime(bytes)};base64,${bytesToBase64(bytes)}`;
  }

  const b64 = val.replace(/\s+/g, "");
  const mime = b64.startsWith("iVBOR")
    ? "image/png"
    : b64.startsWith("UklGR")
      ? "image/webp"
      : b64.startsWith("R0lG")
        ? "image/gif"
        : b64.startsWith("Qk")
          ? "image/bmp"
          : "image/jpeg";
  return `data:${mime};base64,${b64}`;
};

const normalizeStatut = (item) => {
  const etatRaw = item?.ETAT ?? item?.etat ?? item?.VOITURE_ETAT ?? item?.voiture_ETAT ?? item?.statut;
  if (etatRaw === 0 || etatRaw === "0") return "Inactif";
  if (etatRaw === 1 || etatRaw === "1") return "Actif";
  if (typeof item?.statut === "string" && item.statut.trim()) {
    return item.statut.trim();
  }
  return "Actif";
};

const normalizeVehicule = (item, index) => {
  const immat = String(item?.voiture_IMMAT ?? item?.IMMATRICULATION ?? item?.immatriculation ?? item?.VOITURE_NUM ?? "").trim();
  const marque = String(item?.voiture_MARQUE ?? item?.MARQUE ?? item?.marque ?? item?.VOITURE_MARQUE ?? "").trim();
  const modele = String(item?.voiture_MODELE ?? item?.MODELE ?? item?.modele ?? item?.VOITURE_MODELE ?? "").trim();
  const anneeRaw = item?.voiture_ANNEE ?? item?.ANNEE ?? item?.annee ?? item?.VOITURE_ANNEE ?? null;
  const kmRaw = item?.voiture_KM ?? item?.KM ?? item?.km ?? item?.VOITURE_KM ?? null;
  const beneficiaire = String(item?.beneficiaire ?? item?.BENEFICIAIRE ?? item?.BENEFICIARE ?? "").trim();
  const statut = normalizeStatut(item);
  const rawImage =
    item?.image ??
    item?.IMAGE ??
    item?.voiture_IMAGE ??
    item?.voiture_IMG ??
    item?.VOITURE_IMAGE ??
    item?.VOITURE_IMG ??
    item?.img ??
    "";
  const immatKey = immat.toUpperCase();
  const cachedImage = immatKey ? voitureStore.images[immatKey] : "";
  const image = cachedImage || formatImageSrc(rawImage, marque, modele);

  return {
    ...item,
    id: item?.id ?? (immat || index + 1),
    voiture_IMMAT: immat,
    voiture_MARQUE: marque,
    voiture_ANNEE: anneeRaw !== null && anneeRaw !== "" ? Number(anneeRaw) : null,
    voiture_MODELE: modele,
    voiture_KM: kmRaw !== null && kmRaw !== "" ? Number(kmRaw) : null,
    beneficiaire,
    statut,
    image,
  };
};

const vehicules = computed(() =>
  (Array.isArray(voitureStore.voiture) ? voitureStore.voiture : []).map(normalizeVehicule)
);

onMounted(async () => {
  await Promise.all([
    voitureStore.ficheVoitureRHTRA(),
    maintenanceStore.getMaintenances(),
    demandeStore.fetchDemandes(),
  ]);
});

const vehiculesFiltres = computed(() => {
  const normaliser = (value) => String(value ?? "").trim().toLocaleLowerCase("fr");
  const query = normaliser(searchQuery.value);

  return vehicules.value.filter((vehicule) => {
    const correspondRecherche = !query || [
      vehicule.voiture_IMMAT,
      vehicule.voiture_MARQUE,
      vehicule.voiture_ANNEE,
      vehicule.voiture_MODELE,
      vehicule.voiture_KM,
      vehicule.beneficiaire,
      vehicule.statut,
    ].some((value) => normaliser(value).includes(query));

    return correspondRecherche &&
      (!filtreMarque.value || normaliser(vehicule.voiture_MARQUE) === normaliser(filtreMarque.value)) &&
      (!filtreAnnee.value || Number(vehicule.voiture_ANNEE) === Number(filtreAnnee.value)) &&
      (!filtreStatut.value || normaliser(vehicule.statut) === normaliser(filtreStatut.value));
  });
});

const marquesDisponibles = computed(() => [...new Set(vehicules.value.map((v) => v.voiture_MARQUE).filter(Boolean))]);
const anneesDisponibles = computed(() => [...new Set(vehicules.value.map((v) => v.voiture_ANNEE).filter(Boolean))].sort((a, b) => b - a));

const normalizeImmat = (value) => String(value ?? "").trim().toUpperCase();

const maintenancesParVoiture = computed(() => {
  const demandeVoitureParCode = new Map();
  for (const demande of demandeStore.demandes || []) {
    const code = normalizeImmat(demande?.demande_CODE ?? demande?.DEMANDE_CODE);
    const immat = normalizeImmat(demande?.demande_VOITURE ?? demande?.DEMANDE_VOITURE);
    if (code && immat) {
      demandeVoitureParCode.set(code, immat);
    }
  }

  const map = new Map();
  for (const item of maintenanceStore.maintnces || []) {
    const demandeCode = normalizeImmat(item?.maint_DEMANDE ?? item?.MAINT_DEMANDE);
    const immat = normalizeImmat(
      item?.maint_VOITURE ??
      item?.maint_NUMVOITURE ??
      item?.VOIT_NUM ??
      demandeVoitureParCode.get(demandeCode)
    );
    if (!immat) continue;
    if (!map.has(immat)) {
      map.set(immat, []);
    }
    map.get(immat).push(item);
  }
  return map;
});

const getMaintenancesVehicule = (vehicule) => {
  const immatKey = normalizeImmat(vehicule?.voiture_IMMAT);
  if (!immatKey) return [];

  const cached = maintenanceStore.voitMtnceByVoiture?.[immatKey];
  if (Array.isArray(cached)) return cached;

  return maintenancesParVoiture.value.get(immatKey) ?? [];
};

const nombreMaintenances = (vehicule) => getMaintenancesVehicule(vehicule).length;

const historiqueVehicule = (vehicule) =>
  getMaintenancesVehicule(vehicule).map((item, index) => ({
    id: item.maint_CODE ?? item.MAINT_CODE ?? index,
    type: item.maint_TYPE ?? item.MAINT_TYPE ?? "Maintenance",
    date: item.maint_DATE ?? item.MAINT_DATE ?? "Date non renseignée",
    description: item.maint_DESCRIPTION ?? item.MAINT_DESCRIPTION ?? "",
    km: item.maint_KM ?? item.MAINT_KM,
    donnees: item,
  }));

const historiqueSelectionne = computed(() => historiqueVehicule(selectedVehicule.value));

const headersVehicules = [
  { title: "Immatriculation", key: "voiture_IMMAT" },
  { title: "Marque", key: "voiture_MARQUE" },
  { title: "Année", key: "voiture_ANNEE" },
  { title: "Modèle", key: "voiture_MODELE" },
  { title: "Bénéficiaire", key: "beneficiaire" },
  { title: "KM", key: "voiture_KM" },
  { title: "État", key: "statut", align: "center" },
  { title: "Action", key: "actions", align: "center", sortable: false },
];

const getStatusCellStyle = (item) => {
  if (item?.statut === "Actif") {
    return {
      backgroundColor: "#dcfce7",
      color: "#0b3b17",
    };
  }
  return {
    backgroundColor: "#fee2e2",
    color: "#991b1b",
  };
};

const formatKm = (value) => {
  if (value === null || value === undefined || value === "") return "";

  return Number(value).toLocaleString("fr-FR") + " km";
};

const chargerImagesCartes = async () => {
  const manquantes = vehicules.value.filter((v) => {
    const immatKey = v.voiture_IMMAT?.toUpperCase();
    return immatKey && !Object.prototype.hasOwnProperty.call(voitureStore.images, immatKey);
  });
  await Promise.all(
    manquantes.map((v) => voitureStore.fetchVoitureImage(v.voiture_IMMAT))
  );
};

watch(viewMode, async (mode) => {
  if (mode !== "table") {
    await chargerImagesCartes();
  }
});

const handleRowClick = async (item) => {
  if (!item) return;

  if (
    selectedVehicule.value?.id === item.id &&
    !loadingDetails.value
  ) {
    return;
  }
  const currentRequest = ++selectionRequestId.value;
  panelVisible.value = true;
  loadingDetails.value = true;
  selectedVehicule.value = item;

  // Charger les maintenances et l'image du véhicule depuis l'API
  await Promise.all([
    maintenanceStore.getVoitureMaintenance(item.voiture_IMMAT),
    voitureStore.fetchVoitureImage(item.voiture_IMMAT),
  ]);

  if (currentRequest !== selectionRequestId.value) return;

  selectedVehicule.value =
    vehicules.value.find(
      (v) => v.voiture_IMMAT.toUpperCase() === item.voiture_IMMAT.toUpperCase()
    ) ?? item;

  loadingDetails.value = false;
};

const handleCardClick = (vehicule) => {
  handleRowClick(vehicule);
};

const ouvrirAjout = () => {
  ajoutErreur.value = "";
  ajoutOuvert.value = true;
};

const extraireMessageErreur = (error, fallback) => {
  const data = error?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data.message === "string" && data.message.trim()) return data.message;
  return fallback;
};

const ajouterVehicule = async (vehicule) => {
  ajoutErreur.value = "";
  if (vehicules.value.some((item) => item.voiture_IMMAT.toLowerCase() === vehicule.voiture_IMMAT.toLowerCase())) {
    ajoutErreur.value = "Un véhicule avec cette immatriculation existe déjà.";
    return;
  }
  try {
    await voitureStore.ajouterVoiture(vehicule);
    const nouveau =
      vehicules.value.find(
        (item) => item.voiture_IMMAT.toLowerCase() === vehicule.voiture_IMMAT.toLowerCase()
      ) ?? normalizeVehicule({ ...vehicule, id: vehicule.voiture_IMMAT }, 0);
    selectedVehicule.value = nouveau;
    panelVisible.value = true;
    ajoutOuvert.value = false;
  } catch (error) {
    ajoutErreur.value = extraireMessageErreur(error, "Impossible d'enregistrer le véhicule.");
  }
};

const modifierVehicule = async (modifications) => {
  editionErreur.value = "";
  const immatCible = selectedVehicule.value?.voiture_IMMAT || modifications.voiture_IMMAT;
  if (!immatCible) return;
  try {
    await voitureStore.modifierVoiture({ ...modifications, voiture_IMMAT: immatCible });
    const updated =
      vehicules.value.find(
        (item) => item.voiture_IMMAT.toLowerCase() === immatCible.toLowerCase()
      ) ?? normalizeVehicule({ ...selectedVehicule.value, ...modifications, voiture_IMMAT: immatCible }, 0);
    selectedVehicule.value = updated;
    editionOuverte.value = false;
  } catch (error) {
    editionErreur.value = extraireMessageErreur(error, "Impossible de modifier le véhicule.");
  }
};

const modifierVehiculeDepuisListe = async (vehicule) => {
  editionErreur.value = "";
  selectedVehicule.value = vehicule;
  editionOuverte.value = true;
  await voitureStore.fetchVoitureImage(vehicule.voiture_IMMAT);
  if (selectedVehicule.value?.voiture_IMMAT?.toUpperCase() === vehicule.voiture_IMMAT?.toUpperCase()) {
    selectedVehicule.value =
      vehicules.value.find(
        (v) => v.voiture_IMMAT.toUpperCase() === vehicule.voiture_IMMAT.toUpperCase()
      ) ?? vehicule;
  }
};

const toggleMaintenanceExpand = (maintenanceId) => {
  maintenanceExpandedId.value = maintenanceExpandedId.value === maintenanceId ? null : maintenanceId;
};

const voirDetailMaintenance = (maintenance) => {
  const code = maintenance.donnees?.maint_CODE ?? maintenance.id;
  if (!code) return;
  router.push({
    name: "maintenance-liste",
    query: { highlightMaint: String(code), openMaint: String(code) },
  });
};
</script>

<template>
  <div class="page-vehicule">
    <Transition name="layout-transition" mode="out-in">
    <DetailVehicule
      v-if="detailPleinEcran && selectedVehicule"
      :vehicule="{ ...selectedVehicule, historique: historiqueSelectionne }"
      :date-heure="dateHeure"
      @back="detailPleinEcran = false"
      @voir-detail-maintenance="voirDetailMaintenance"
    />

    <div
      v-else
      class="vehicule-layout"
      :class="{ 'vehicule-layout--cards': viewMode !== 'table' }"
    >

      <!-- PANNEAU GAUCHE -->
      <section class="vehicule-details">
        <div class="vehicule-details__heading">
          <v-icon icon="mdi-car-info" size="20" />
          <h2>Véhicule sélectionné</h2>
        </div>

        <Transition name="slide-panel" appear>
          <div v-if="panelVisible" class="details-content">

            <!-- SKELETON -->
            <div v-if="loadingDetails" class="details-skeleton">

              <v-skeleton-loader
                type="image"
                height="190"
                class="mb-3"
              />

              <v-skeleton-loader
                type="heading, paragraph"
                class="mb-3"
              />

              <v-divider class="my-3" />

              <v-skeleton-loader
                type="list-item-three-line, list-item-three-line, list-item-three-line"
              />

            </div>

            <!-- INFORMATIONS VEHICULE -->
            <div v-else-if="selectedVehicule" class="details-loaded">

              <!-- IMAGE DU VEHICULE -->
              <div class="vehicule-image">
                <img
                  v-if="selectedVehicule.image"
                  :src="selectedVehicule.image"
                  :alt="`${selectedVehicule.voiture_MARQUE} ${selectedVehicule.voiture_MODELE}`"
                />
                <div v-else class="vehicule-image__placeholder">
                  <v-icon icon="mdi-car-outline" size="48" />
                </div>
              </div>

              <!-- IDENTITE DU VEHICULE -->
              <div class="vehicule-identite">
                <div>
                  <h2>
                    {{ selectedVehicule.voiture_MARQUE }}
                    {{ selectedVehicule.voiture_MODELE }}
                  </h2>

                  <p>{{ selectedVehicule.voiture_IMMAT }}</p>
                </div>

                <span
                  class="statut-vehicule"
                  :style="getStatusCellStyle(selectedVehicule)"
                >
                  {{ selectedVehicule.statut }}
                </span>
              </div>

              <!-- INFORMATIONS -->
              <div class="vehicule-informations">

                <div>
                  <span>Bénéficiaire</span>
                  <strong>{{ selectedVehicule.beneficiaire || "Non renseigné" }}</strong>
                </div>

                <div>
                  <span>Année</span>
                  <strong>{{ selectedVehicule.voiture_ANNEE || "Non renseignée" }}</strong>
                </div>

                <div>
                  <span>Kilométrage</span>
                  <strong>
                    {{ formatKm(selectedVehicule.voiture_KM) || "Non renseigné" }}
                  </strong>
                </div>

              </div>

              <v-divider class="my-4" />

              <!-- HISTORIQUE -->
              <div class="historique-header">
                <h3>Historique des maintenances</h3>

                <span>
                  {{ historiqueSelectionne.length }}
                </span>
              </div>

              <div
                v-if="historiqueSelectionne.length"
                class="historique-list"
              >
                <div
                  v-for="maintenance in historiqueSelectionne"
                  :key="maintenance.id"
                  class="maintenance-item-compact"
                  :class="{ 'maintenance-item-compact--expanded': maintenanceExpandedId === maintenance.id }"
                  @click="toggleMaintenanceExpand(maintenance.id)"
                >
                  <!-- Ligne compacte : type / classification -->
                  <div class="maintenance-item-summary">
                    <v-icon size="16" class="maintenance-item-chevron" :class="{ 'maintenance-item-chevron--open': maintenanceExpandedId === maintenance.id }">mdi-chevron-right</v-icon>
                    <strong>{{ maintenance.type }}</strong>
                    <span class="maintenance-item-date">{{ maintenance.date }}</span>
                  </div>

                  <!-- Détails dépliés au clic -->
                  <Transition name="expand-detail">
                    <div v-if="maintenanceExpandedId === maintenance.id" class="maintenance-item-details">
                      <div class="maintenance-item-details__row">
                        <span>Description</span>
                        <strong>{{ maintenance.description || '—' }}</strong>
                      </div>
                      <div class="maintenance-item-details__row">
                        <span>Kilométrage</span>
                        <strong>{{ formatKm(maintenance.km) || '—' }}</strong>
                      </div>
                      <div class="maintenance-item-details__row">
                        <span>Date</span>
                        <strong>{{ maintenance.date }}</strong>
                      </div>

                      <v-btn
                        size="small"
                        variant="elevated"
                        color="#144f0e"
                        class="voir-detail-btn"
                        prepend-icon="mdi-eye-outline"
                        @click.stop="voirDetailMaintenance(maintenance)"
                      >
                        VOIR DÉTAIL
                      </v-btn>
                    </div>
                  </Transition>
                </div>
              </div>

              <div v-else class="historique-vide">
                <v-icon icon="mdi-history" size="28" />

                <p>Aucune maintenance enregistrée.</p>
              </div>

            </div>
          </div>
        </Transition>

        <!-- ETAT INITIAL -->
        <div v-if="!panelVisible" class="empty-selection">
          <v-icon icon="mdi-car-search-outline" size="42" />
          <p>Sélectionnez un véhicule dans la liste pour afficher sa fiche.</p>
        </div>

        <BoutonOutline class="voir-vehicule-btn" label="Voir le véhicule" :disabled="!selectedVehicule" @click="detailPleinEcran = true" />

      </section>

      <!-- ZONE DROITE : TABLEAU OU CARTES -->
      <section class="vehicule-table">
        <div class="vehicule-heading-row">
          <h2>FICHE VEHICULE</h2>

          <NouvelleEntiteButton class="nouvelle-voiture-btn" label="Nouvelle voiture" icon="mdi-plus" @click="ouvrirAjout" />
        </div>
        <div class="vehicule-toolbar">
          <v-text-field
            v-model="searchQuery"
            placeholder="Rechercher un véhicule..."
            prepend-inner-icon="mdi-magnify"
            density="compact"
            variant="outlined"
            hide-details
            clearable
            class="search"
          />
          <v-spacer></v-spacer>
          <SelecteurAffichage v-model="viewMode" />
        </div>

        <div class="vehicule-filtres">
          <v-select v-model="filtreMarque" :items="marquesDisponibles" label="Marque" placeholder="Toutes" density="compact" variant="outlined" hide-details clearable />
          <v-select v-model="filtreAnnee" :items="anneesDisponibles" label="Année" placeholder="Toutes" density="compact" variant="outlined" hide-details clearable />
          <v-select v-model="filtreStatut" :items="['Actif', 'Inactif']" label="État" placeholder="Tous" density="compact" variant="outlined" hide-details clearable />
        </div>

        <!-- VUE TABLEAU -->
        <TableVirtuelle
          v-if="viewMode === 'table'"
          :headers="headersVehicules"
          :items="vehiculesFiltres"
          :loading="voitureStore.loading"
          :height="550"
          selected-item-key="id"
          :selected-item-id="selectedVehicule?.id"
          @click:row="handleRowClick"
        >
          <template #item.actions="{ item }">
            <v-btn icon size="small" variant="text" color="warning" title="Modifier le véhicule" aria-label="Modifier le véhicule" @click.stop="modifierVehiculeDepuisListe(item)">
              <v-icon size="20">mdi-pencil</v-icon>
            </v-btn>
          </template>
        </TableVirtuelle>

        <!-- VUE CARTES -->
        <div v-else class="vehicule-grid">
          <div
            v-for="vehicule in vehiculesFiltres"
            :key="vehicule.id"
            class="vehicule-card"
            :class="{ 'vehicule-card--selected': selectedVehicule?.id === vehicule.id }"
            @click="handleCardClick(vehicule)"
          >
            <div class="vehicule-card__image">
              <img
                v-if="vehicule.image"
                :src="vehicule.image"
                :alt="`${vehicule.voiture_MARQUE} ${vehicule.voiture_MODELE}`"
              />
              <div v-else class="vehicule-image__placeholder">
                <v-icon icon="mdi-car-outline" size="40" />
              </div>
            </div>
            <div class="vehicule-card__body">
              <div class="vehicule-card__header">
                <h3 class="vehicule-card__name">
                  {{ vehicule.voiture_MARQUE }} {{ vehicule.voiture_MODELE }}
                </h3>
                <span
                  class="vehicule-card__status"
                  :style="getStatusCellStyle(vehicule)"
                >
                  {{ vehicule.statut }}
                </span>
              </div>
              <p class="vehicule-card__immat">{{ vehicule.voiture_IMMAT }}</p>
              <p class="vehicule-card__immat">{{ vehicule.beneficiaire || "Non renseigné" }}</p>
              <div class="vehicule-card__meta">
                <span>{{ vehicule.voiture_ANNEE }}</span>
                <span>{{ formatKm(vehicule.voiture_KM) }}</span>
              </div>
              <div class="vehicule-card__footer">
                <v-icon icon="mdi-wrench-outline" size="14" />
                <span>{{ nombreMaintenances(vehicule) }} maintenance{{ nombreMaintenances(vehicule) !== 1 ? 's' : '' }}</span>
                <v-spacer />
                <v-btn icon size="small" variant="text" color="warning" title="Modifier le véhicule" aria-label="Modifier le véhicule" @click.stop="modifierVehiculeDepuisListe(vehicule)">
                  <v-icon size="20">mdi-pencil</v-icon>
                </v-btn>
              </div>
            </div>
          </div>
          <div v-if="!vehiculesFiltres.length" class="vehicule-grid__empty">
            Aucun véhicule trouvé.
          </div>
        </div>

      </section>

    </div>
    </Transition>
    <AjoutVoiture v-model="ajoutOuvert" :loading="voitureStore.saving" :error-message="ajoutErreur" @saved="ajouterVehicule" />
    <EditVoiture v-model="editionOuverte" :vehicule="selectedVehicule" :loading="voitureStore.saving" :error-message="editionErreur" @saved="modifierVehicule" />
  </div>
</template>

<style scoped>
.page-vehicule {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vehicule__actions {
  display: flex;
  padding-inline: 0;
  justify-content: flex-end;
  align-items: center;
}

.vehicule-heading-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.vehicule-heading-row h2 { font-size: 18px; font-weight: 650; }

.nouvelle-voiture-btn {
  min-height: 28px;
  border-radius: 4px;
  font-weight: 600;
}

.vehicule-layout {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: 16px;
  align-items: stretch;
}

.vehicule-layout--cards {
  align-items: start;
}

.vehicule-layout--cards .vehicule-details {
  position: sticky;
  top: 64px;
  min-height: min(691px, calc(100vh - 80px));
  max-height: calc(100vh - 80px);
  overflow-y: auto;
}

.vehicule-details,
.vehicule-table {
  min-width: 0;
}

.vehicule-details {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding: 16px;
  border: 1px solid #dce5dc;
  border-radius: 8px;
  background: #f7f7f7;
  box-shadow: 0 1px 4px rgba(20, 79, 14, 0.06);
}

.vehicule-details__heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #ccddca;
  color: #245d28;
}

.vehicule-details__heading h2 {
  font-size: 16px;
  font-weight: 700;
}

.vehicule-details .details-content { color: #202720; }
.vehicule-details .empty-selection { color: #365c38; }
.voir-vehicule-btn { margin-top: auto; align-self: center; min-width: 150px; font-weight: 600; text-transform: none; }
.layout-transition-enter-active,
.layout-transition-leave-active { transition: opacity 180ms ease, transform 180ms ease; }
.layout-transition-enter-from { opacity: 0; transform: translateY(8px) scale(.995); }
.layout-transition-leave-to { opacity: 0; transform: translateY(-5px) scale(.997); }
.date-heure { margin-left: auto; color: #687568; font-size: 13px; }
.vehicule-filtres { display: flex; gap: 8px; margin: 0 0 10px; }
.vehicule-filtres > * { width: 145px; }

.details-content {
  width: 100%;
}

.details-loaded {
  width: 100%;
  padding: 12px;
  border: 1px solid #dce7db;
  border-radius: 7px;
  background: #fff;
}

/* IMAGE DU VEHICULE */
.vehicule-image {
  width: 100%;
  height: 190px;
  overflow: hidden;
  border-radius: 10px;
  background-color: #f2f2f2;
  margin-bottom: 16px;
}

.vehicule-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.vehicule-image__placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a998a;
  background-color: #eef3ee;
}

/* IDENTITE */
.vehicule-identite {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.vehicule-identite h2 {
  color: #202720;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.25;
}

.vehicule-identite p {
  color: #526052;
  margin-top: 4px;
  font-size: 13px;
}

.statut-vehicule {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  white-space: nowrap;
}

/* INFORMATIONS */
.vehicule-informations {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 20px;
}

.vehicule-informations > div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.vehicule-informations span {
  color: #526052;
  font-size: 13px;
}

.vehicule-informations strong {
  font-size: 13px;
}

/* HISTORIQUE */
.historique-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.historique-header h3 {
  color: #263626;
  font-size: 14px;
  font-weight: 700;
}

.historique-header span {
  font-size: 12px;
  color: #344934;
  background-color: #edf3ed;
  padding: 3px 8px;
  border-radius: 12px;
}

.historique-list {
  display: flex;
  flex-direction: column;
}

/* Liste compacte des maintenances */
.maintenance-item-compact {
  border-bottom: 1px solid #e5e5e5;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.maintenance-item-compact:hover {
  background-color: #f0f4f0;
}

.maintenance-item-compact--expanded {
  background-color: #f7faf7;
}

.maintenance-item-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 4px;
}

.maintenance-item-summary strong {
  font-size: 13px;
  color: #263626;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.maintenance-item-date {
  color: #526052;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}

.maintenance-item-chevron {
  color: #607160;
  transition: transform 0.2s ease;
  flex-shrink: 0;
}

.maintenance-item-chevron--open {
  transform: rotate(90deg);
}

/* Détails dépliés */
.maintenance-item-details {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px 14px 28px;
  border-top: 1px solid #e8ede8;
}

.maintenance-item-details__row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.maintenance-item-details__row > span {
  color: #607160;
}

.maintenance-item-details__row > strong {
  font-size: 12px;
  color: #202720;
  text-align: right;
  overflow-wrap: anywhere;
}

.voir-detail-btn {
  margin-top: 8px;
  align-self: flex-end;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  border-radius: 6px;
}

/* Transition expand */
.expand-detail-enter-active {
  transition: all 0.2s ease-out;
  overflow: hidden;
}
.expand-detail-leave-active {
  transition: all 0.15s ease-in;
  overflow: hidden;
}
.expand-detail-enter-from,
.expand-detail-leave-to {
  opacity: 0;
  max-height: 0;
  padding-top: 0;
  padding-bottom: 0;
}
.expand-detail-enter-to,
.expand-detail-leave-from {
  opacity: 1;
  max-height: 200px;
}

.historique-vide {
  padding: 20px 10px;
  text-align: center;
  color: #526052;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

/* ETAT INITIAL */
.empty-selection {
  flex: 1;
  min-height: 450px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 12px;
  padding: 20px;
  color: #687568;
  text-align: center;
}

.empty-selection p {
  max-width: 230px;
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}

/* BARRE DE RECHERCHE */
.vehicule-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top : 15px;
  margin-bottom: 8px;
}

.search {
  max-width: 420px;
}

@media (max-width: 900px) {
  .vehicule-layout { grid-template-columns: 280px minmax(0, 1fr); }
}
@media (max-width: 700px) {
  .vehicule-layout { grid-template-columns: 1fr; }
  .vehicule-details { min-height: 260px; }
  .vehicule-layout--cards .vehicule-details {
    position: static;
    min-height: 260px;
    max-height: none;
    overflow-y: visible;
  }
  .vehicule-heading-row { align-items: flex-start; }
  .vehicule-heading-row h2 { font-size: 16px; }
  .vehicule-toolbar { gap: 8px; }
  .search { min-width: 0; }
  .vehicule-filtres { flex-wrap: wrap; }
  .vehicule-filtres > * { flex: 1 1 130px; }
}

@media (prefers-reduced-motion: reduce) {
  .layout-transition-enter-active,
  .layout-transition-leave-active { transition: none; }
}

/* SKELETON */
.details-skeleton {
  width: 100%;
}

/* ANIMATION INITIALE UNIQUEMENT */
.slide-panel-enter-active {
  transition:
    opacity 280ms ease-out,
    transform 280ms ease-out;
}

.slide-panel-enter-from {
  opacity: 0;
  transform: translateX(-20px);
}

/* ===================== */
/* VUE CARTES (GRID)     */
/* ===================== */
.vehicule-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
  padding: 4px 0;
}

.vehicule-grid__empty {
  grid-column: 1 / -1;
  padding: 32px 16px;
  color: #687568;
  text-align: center;
}

.vehicule-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--color-border, #dfe6e0);
  border-radius: var(--radius-sm, 8px);
  background: var(--color-surface, #f5f7f5);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.vehicule-card:hover {
  border-color: var(--color-primary, #2e7d32);
  box-shadow: 0 2px 8px rgba(46, 125, 50, 0.12);
}

.vehicule-card--selected {
  border-color: var(--color-primary, #2e7d32);
  box-shadow: 0 0 0 2px var(--color-primary-soft, #e8f5e9);
}

.vehicule-card__image {
  height: 140px;
  overflow: hidden;
  background-color: #f2f2f2;
}

.vehicule-card__image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.vehicule-card__body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vehicule-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.vehicule-card__name {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.3;
}

.vehicule-card__status {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}

.vehicule-card__immat {
  color: var(--color-text-muted, #5b675d);
  font-size: 12px;
  margin: 0;
}

.vehicule-card__meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--color-text-muted, #5b675d);
}

.vehicule-card__footer {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--color-text-muted, #5b675d);
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--color-border, #dfe6e0);
}
</style>

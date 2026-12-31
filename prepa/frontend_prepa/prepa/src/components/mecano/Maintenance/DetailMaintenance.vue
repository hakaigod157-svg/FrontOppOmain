<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import dayjs from "dayjs";
import { useDemandeMaintenance } from "@/store/Maintenance/demande_store";
import { useEtapeStore } from "@/store/Maintenance/etape_store";
import { maintStore } from "@/store/Maintenance/maintenance_store";
import DialogUploadPJ from "./DialogUploadPJ.vue";

const props = defineProps({
  maintenance: { type: Object, required: true },
});
const emit = defineEmits(["close"]);

const storeDemande = useDemandeMaintenance();
const storeMaint = maintStore();
const storeEtape = useEtapeStore();


const deleteDate = async (maintCode, etapeLigne) => {
  if (demandeCloturee.value) return;
  await storeEtape.DeleteDate(maintCode, etapeLigne);
  await chargerDonneesEtEtapes(false);
};

const deleteDateReal = async (maintCode, intervReal) => {
  if (demandeCloturee.value) return;
  await storeEtape.DeleteDateREAL(maintCode, intervReal);
  await chargerDonneesEtEtapes(false);
};



// ═══════════════════════════════════════════════════════════════
// 1. HELPERS
// ═══════════════════════════════════════════════════════════════

/** Première valeur renseignée (ni null, ni undefined, ni ""), sinon null. */
const first = (...valeurs) =>
  valeurs.find((v) => v !== null && v !== undefined && v !== "") ?? null;

const formatKm = (valeur) => String(valeur).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

const formatDate = (date) => {
  if (!date) return "-";
  if (typeof date === "string" && /^\d{2}\/\d{2}\/\d{4}/.test(date)) return date;
  const d = dayjs(date);
  return d.isValid() ? d.format("DD/MM/YYYY") : String(date);
};

const formatMontant = (val) => {
  if (val === null || val === undefined || val === "") return "-";
  const num = Number(val);
  return isNaN(num) ? String(val) : num.toLocaleString("fr-FR") + " Ar";
};

const toIso = (d) => (d ? dayjs(d).toISOString() : null);
const dateISO = (d) => (d && dayjs(d).isValid() ? dayjs(d).format("YYYY-MM-DD") : null);

/** Exécute une action async ; en cas d'erreur, log et renvoie null. */
const essayer = async (action, messageErreur) => {
  try {
    return await action();
  } catch (e) {
    console.error(messageErreur, e);
    return null;
  }
};

/** Liste d'énumérations -> liste de codes. */
const codesEnum = (liste) => (liste || []).map((e) => e.enum_CODE).filter(Boolean);

// ═══════════════════════════════════════════════════════════════
// 2. ÉTAT
// ═══════════════════════════════════════════════════════════════

const tab = ref("prepa");

const loadingEtapes = ref(false);
const loadingActionPrepa = ref(false);
const loadingActionReal = ref(false);
const loadingDateMax = ref(false);
const loadingCloture = ref(false);
const demandeTerminee = ref(false);
const dialogConfirmationCloture = ref(false);
const dialogConfirmationDeleteDate = ref(false);
const dialogConfirmationDeleteDateReal = ref(false);
const etapeASupprimerDate = ref(null);
const realASupprimerDate = ref(null);
const loadingDeleteDate = ref(false);

// Données reliées, chargées par synchroniserDonnees()
const linkedMaintenance = ref(null);
const linkedDemande = ref(null);
const fetchedKm = ref(null);

const etapesPrepa = ref([]);
const etapesReal = ref([]);

// Validation d'une étape par date
const dialogDateValidation = ref(false);
const etapeAValider = ref(null);
const typeEtapeAValider = ref(null);
const dateValidationSelectionnee = ref(new Date());
const TYPES_AVEC_DEADLINE = ["prepa", "intervention", "real"];

// Ajout d'une étape de réalisation
const dialogAjoutReal = ref(false);
const loadingAjoutReal = ref(false);
const erreurAjoutReal = ref("");
const formAjoutVide = () => ({
  intervReal: null,
  datePrevu: dayjs().format("YYYY-MM-DD"),
  action: null,
});
const formAjoutReal = ref(formAjoutVide());

// Pièces jointes
const selectedEtapeFiles = ref({});
const pjRequiredByEtape = ref({});
const erreurFichierEtape = ref("");


//10 mo io 
const MAX_ETAPE_FILE_SIZE = 10000000;
const ALLOWED_ETAPE_FILE_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "webp"];
const dialogUpload = ref(false);
const uploadTargetItem = ref(null);

// Prévisualisation des pièces jointes
const dialogPJ = ref(false);
const filePJPreview = ref(null);
const mimePJ = ref("");
const loadingPJ = ref(false);
const nomFichierPJ = ref("piece-jointe");

// ═══════════════════════════════════════════════════════════════
// 3. EN-TÊTES DES TABLEAUX
// ═══════════════════════════════════════════════════════════════

const headersEtapes = [
  { title: "N°", key: "ligne_NUMERO", align: "start", width: "70px" },
  { title: "Étape d'intervention", key: "etape_LIBELLE", align: "start" },
  { title: "Date d'écheance Prévue", key: "etape_DATE_PREV", align: "start", width: "160px" },
  { title: "Pièce Jointe", key: "etape_PJ", align: "center", width: "180px" },
  { title: "Date réalisation", key: "etape_DATE", align: "start", width: "220px" },
];

const headersEtapesReal = [
  { title: "N°", key: "ligne_NUMERO", align: "start", width: "55px" },
  { title: "Intervention", key: "etape_LIBELLE", align: "start", minWidth: "180px" },
  { title: "Action", key: "action", align: "start", width: "140px" },
  { title: "Type d'exécution", key: "exect", align: "start", width: "140px" },
  { title: "Fournisseur", key: "fournisseur", align: "start", width: "140px" },
  { title: "Marque", key: "marque", align: "start", width: "120px" },
  { title: "Référence", key: "reference", align: "start", width: "120px" },
  { title: "Prix (Ar)", key: "prix", align: "end", width: "115px" },
  { title: "Pièce Jointe", key: "etape_PJ", align: "center", width: "105px" },
  { title: "Date réalisation", key: "etape_DATE", align: "center", width: "135px" },
  { title: "Validation", key: "actions", align: "center", width: "100px" },
];

// ═══════════════════════════════════════════════════════════════
// 4. DONNÉES CALCULÉES
// ═══════════════════════════════════════════════════════════════

const itemData = computed(() => {
  const obj = props.maintenance;
  if (!obj) return {};
  return obj.raw ? { ...obj.raw, ...obj } : obj;
});

const getMaintCode = () =>
  first(
    itemData.value.maint_CODE,
    itemData.value.maint_CODE_LIGNE,
    linkedMaintenance.value?.maint_CODE
  );

// Listes déroulantes
const listeTypesActions = computed(() => codesEnum(storeEtape.actions));
const listeTypesExecution = computed(() => codesEnum(storeEtape.exect));
const listeFournisseurs = computed(() => codesEnum(storeEtape.fournisseurs));
const listeMarquePiece = computed(() => codesEnum(storeEtape.marques));
const listeReferences = computed(() => codesEnum(storeEtape.reference));

const listeLibellesEtape = computed(() => [
  ...new Set(
    (storeEtape.parametre || [])
      .map((e) => String(e?.code ?? "").trim())
      .filter(Boolean)
  ),
]);

const extractRealisationLabel = (e) => {
  if (typeof e === "string") return e.trim();
  if (!e || typeof e !== "object") return "";
  const candidate = first(
    e.code,
    e.enum_CODE,
    e.enum_code,
    e.etape_LIBELLE,
    e.maint_ETAPE_LIBELLE,
    e.maint_INTERV_REAL,
    e.libelle,
    e.etape_CODE
  );
  if (candidate !== null) return String(candidate).trim();
  const fallback = Object.values(e).find((v) => typeof v === "string" && v.trim());
  return fallback ? fallback.trim() : "";
};

const listeRealisation = computed(() => [
  ...new Set(
    (storeMaint.realisation || [])
      .map(extractRealisationLabel)
      .filter(Boolean)
  ),
]);

/**
 * Toutes les valeurs d'en-tête, avec leur ordre de repli :
 * élément reçu (i) > maintenance liée (m) > demande liée (d).
 * Pour ajouter ou changer un champ, ne modifier QUE cet objet.
 */
const display = computed(() => {
  const i = itemData.value;
  const m = linkedMaintenance.value || {};
  const d = linkedDemande.value || {};

  const voiture = first(i.demande_VOITURE, d.demande_VOITURE, i.maint_VOITURE);
  const marque = first(i.demande_MARQUE, d.demande_MARQUE);
  const km = first(i.maint_KM, m.maint_KM, fetchedKm.value, i.demande_KM, i.VOIT_KM);

  return {
    code: first(i.maint_CODE, m.maint_CODE, i.demande_CODE) ?? "DEMANDE",
    date: first(i.maint_DATE, m.maint_DATE, i.demande_DATE),
    demandeCode: first(i.maint_DEMANDE, i.demande_CODE, d.demande_CODE) ?? "-",
    demandeDate: first(i.demande_DATE, d.demande_DATE, i.maint_DATE),
    type: first(i.maint_TYPE, m.maint_TYPE, i.demande_TYPE, d.demande_TYPE) ?? "Type Maintenance ",
    vehicule: voiture && marque ? `${marque} (${voiture})` : voiture || marque || "Véhicule interne",
    km: km === null ? "-" : `${formatKm(km)} km`,
    userCre:
      first(
        i.maint_USERCRE,
        m.maint_USERCRE,
        i.demande_USER_CRE,
        d.demande_USER_CRE,
        i.demande_AUTEUR,
        d.demande_AUTEUR
      ) ?? "Admin",
    dateCre: first(i.maint_DATECRE, m.maint_DATECRE, i.demande_DATE_CRE, d.demande_DATE_CRE),
    userModif: first(i.maint_USERMODIF, m.maint_USERMODIF, i.demande_USER_MODIF, d.demande_USER_MODIF),
    classification:
      first(
        i.maint_CLASSIFICATION,
        i.MAINT_CLASSIFICATION,
        i.CLASSIFICATION,
        m.maint_CLASSIFICATION,
        m.MAINT_CLASSIFICATION,
        m.CLASSIFICATION,
        i.demande_CLASSIFICATION,
        d.demande_CLASSIFICATION
      ) ?? "",
    description:
      first(i.demande_DESCR, d.demande_DESCR, i.maint_CLASSIFICATION, m.maint_CLASSIFICATION) ??
      "Aucune description complémentaire saisie.",
  };
});

// Alias utilisés par le template. À terme, utiliser display.xxx directement.
const displayCode = computed(() => display.value.code);
const displayDate = computed(() => display.value.date);
const displayDemandeCode = computed(() => display.value.demandeCode);
const displayDemandeDate = computed(() => display.value.demandeDate);
const displayType = computed(() => display.value.type);
const displayVehicule = computed(() => display.value.vehicule);
const displayKm = computed(() => display.value.km);
const displayUserCre = computed(() => display.value.userCre);
const displayDateCre = computed(() => display.value.dateCre);
const displayUserModif = computed(() => display.value.userModif);
const displayClassification = computed(() => display.value.classification);
const displayDescription = computed(() => display.value.description);

const isMaintenanceActive = computed(
  () =>
    String(display.value.code).startsWith("MNT") ||
    !!itemData.value.maint_CODE ||
    !!linkedMaintenance.value?.maint_CODE
);
// const statusChipColor = computed(() => (isMaintenanceActive.value ? "#f57c00" : "#1976d2"));
// const statusChipText = computed(() =>
//   isMaintenanceActive.value ? "MAINTENANCE ACTIVE" : "ATTENTE VALIDATION"
// );

// ─── Avancement des étapes ───
const nbRealisees = (liste) => liste.filter((e) => e.etape_DATE).length;
const toutValide = (liste) => liste.length > 0 && liste.every((e) => e.valide);

const etapesPrepaRealiseesCount = computed(() => nbRealisees(etapesPrepa.value));
const etapesRealRealiseesCount = computed(() => nbRealisees(etapesReal.value));
const toutesEtapesPrepaValidees = computed(() => toutValide(etapesPrepa.value));
const toutesEtapesRealValidees = computed(() => toutValide(etapesReal.value));

const getRowProps = ({ item }) =>
  item?.etape_DATE || item?.raw?.etape_DATE ? { class: "row-realisee" } : {};


  
// L'étape PREPA dont le libellé correspond à la classification = étape technique
const etapeTechnique = computed(() => {
  const classification = display.value.classification.trim().toLocaleUpperCase();
  return (
    etapesPrepa.value.find(
      // (e) => String(e.etape_LIBELLE || "").trim().toLocaleUpperCase() === classification ) || null // renvoie l'étape complète, y compris .code
      (e) => String(e.etape_LIBELLE || "").trim().toLocaleUpperCase().includes("MAINTENANCE_")) || null // renvoie l'étape complète, y compris .code
  );
});



const interventionCloturee = computed(() => !!etapeTechnique.value?.valide);

const demandeEtat = computed(() =>
  Number(itemData.value.demande_ETAT ?? linkedDemande.value?.demande_ETAT)
);
const demandeStatutTermine = computed(() => {
  const s = String(itemData.value.statut ?? linkedDemande.value?.statut ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
  return ["TERMIN", "CLOTUR", "FINI", "ACHEV"].some((mot) => s.includes(mot));
});
const demandeCloturee = computed(
  () => demandeTerminee.value || demandeEtat.value === 99 || demandeStatutTermine.value
);

const peutAjouterRealisation = computed(
  () => !!etapeTechnique.value?.enCours && !interventionCloturee.value && !demandeCloturee.value
);

// ═══════════════════════════════════════════════════════════════
// 5. CHARGEMENT DES DONNÉES
// ═══════════════════════════════════════════════════════════════

/** Retrouve la maintenance, la demande et le km reliés à l'élément affiché. */
const synchroniserDonnees = async () => {
  const i = itemData.value;
  const dmdCode = first(i.demande_CODE, i.DEMANDE_CODE, i.maint_DEMANDE);
  const maintCode = first(i.maint_CODE, i.MAINT_CODE, i.maint_CODE_LIGNE);

  linkedMaintenance.value = null;
  linkedDemande.value = null;
  fetchedKm.value = null;

  const trouverMaintenance = () => {
    const norm = (val) => String(val ?? "").trim().toUpperCase();
    const dmdNorm = norm(dmdCode);
    const maintNorm = norm(maintCode);

    return (
      (storeMaint.maintnces || []).find((m) => {
        const mDmd = norm(first(m.maint_DEMANDE, m.MAINT_DEMANDE));
        const mCode = norm(first(m.maint_CODE, m.MAINT_CODE));
        return (dmdNorm && mDmd === dmdNorm) || (maintNorm && mCode === maintNorm);
      }) ?? null
    );
  };

  if (!storeMaint.maintnces?.length) {
    await essayer(() => storeMaint.getMaintenances(), "Erreur chargement maintenances :");
  }

  if (dmdCode || maintCode) {
    linkedMaintenance.value = trouverMaintenance();

    // Si la demande vient d'être validée, rafraîchir la liste des maintenances pour récupérer sa classification
    if (!linkedMaintenance.value) {
      await essayer(() => storeMaint.getMaintenances(), "Erreur rafraîchissement maintenances :");
      linkedMaintenance.value = trouverMaintenance();
    }
  }

  if (dmdCode) {
    let demande = (storeDemande.demandes || []).find(
      (d) => String(d.demande_CODE ?? d.DEMANDE_CODE ?? "").trim() === String(dmdCode).trim()
    );
    const etat = i.demande_ETAT ?? demande?.demande_ETAT;
    if (!demande || etat == null) {
      demande =
        (await essayer(
          () => storeDemande.getDemandeByDmdCode(dmdCode),
          "Erreur chargement demande reliée :"
        )) ?? demande;
    }
    linkedDemande.value = demande ?? null;
  }

  // Le km n'est cherché côté voiture que si la maintenance n'en a pas
  const kmMaint = first(i.maint_KM, linkedMaintenance.value?.maint_KM);
  const voiture = first(i.demande_VOITURE, linkedDemande.value?.demande_VOITURE);
  if (kmMaint === null && voiture) {
    fetchedKm.value = await essayer(
      () => storeDemande.getKmVoiture(voiture),
      "Erreur récupération km voiture :"
    );
  }
};

const listEtape = async () => {
  const code = getMaintCode();
  if (!code) {
    etapesPrepa.value = [];
    return;
  }
  try {
    const [rows, etapeActuelle] = await Promise.all([
      storeEtape.getListePrepaMaint(code),
      storeEtape.getEtapeMaint(code),
    ]);
    const valeursEtapeActuelle = [
      etapeActuelle?.etape_CODE,
      etapeActuelle?.maint_ETAPE_CODE,
      etapeActuelle?.etape_EN_COURS,
      etapeActuelle?.etape_LIBELLE,
      etapeActuelle?.maint_ETAPE_LIGNE,
    ].map((value) => String(value ?? "").trim().toLocaleUpperCase()).filter(Boolean);

    etapesPrepa.value = (Array.isArray(rows) ? rows : []).map((r, index) => {
      const etat = Number(r.maint_ETAPE_ETAT);
      const identifiantsEtape = [r.maint_ETAPE_CODE, r.etape_CODE, r.maint_ETAPE_LIGNE]
        .map((value) => String(value ?? "").trim().toLocaleUpperCase())
        .filter(Boolean);
      return {
        ligne_NUMERO: index + 1,
        etape_LIBELLE: r.maint_ETAPE_LIGNE,
        etape_DATE_PREV: toIso(r.maint_ETAPE_PREVU),
        etape_DATE: r.maint_ETAPE_REEL ?? null,
        etape_USER: r.maint_ETAPE_USER ?? r.intervenant ?? r.maint_USER ?? "",
        code: r.maint_ETAPE_LIGNE, // utilisé par le template pour repérer l'étape technique
        etape_UPLOAD: r.maint_ETAPE_UPLOAD,
        etape_PJ: Number(r.maint_ETAPE_HAS_PJ) === 1,
        enCours: identifiantsEtape.some((value) => valeursEtapeActuelle.includes(value)),
        valide: etat === 2,
        nature: "PREPA",
      };
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des étapes PREPA :", error);
    etapesPrepa.value = [];
  }
};

// À appeler APRÈS listEtape() : dépend de etapeTechnique
const listEtapeReal = async () => {
  const code = getMaintCode();
  try {
    const rows = await storeEtape.getListeRealMaint(code);
    const techniqueActive = !!etapeTechnique.value?.enCours;

    etapesReal.value = (Array.isArray(rows) ? rows : []).map((r, index) => {
      const dateReal = r.maint_DATE_REAL ?? null;
      const enCours = !demandeCloturee.value && techniqueActive && !dateReal;
      const item = {
        ligne_NUMERO: index + 1,
        etape_LIBELLE: r.maint_INTERV_REAL,
        etape_DATE_PREV: toIso(r.maint_DATE_PREVU),
        etape_DATE: toIso(dateReal),
        etape_USER: r.maint_USER ?? r.MAINT_USER ?? "",
        code: r.maint_INTERV_REAL,
        etape_UPLOAD: r.maint_UPLOAD_REAL,
        etape_PJ: Number(r.maint_REAL_HAS_PJ) === 1,
        action: r.maint_ACTION_REAL,
        exect: String(r.maint_EXECUTION ?? "").trim() || null,
        fournisseur: r.maint_FNR_REAL,
        marque: r.maint_MRAQUE_MARQUE ?? null,
        reference: r.maint_REFERENCE_PIECE,
        prix: r.maint_PRIX_REAL ?? null,
        enCours,
        valide: !!dateReal,
        nature: "REAL",
      };
      if (enCours && hasAction(item)) {
        if (isVerification(item) || isRetour(item)) {
          item.exect = "INTERNE";
        } else if (isRemplacement(item) || isRenouvellement(item)) {
          item.exect = "EXTERNE";
        } else if (!item.exect) {
          item.exect = "INTERNE";
        }
      }
      return item;
    });
  } catch (error) {
    console.error("Erreur lors de la récupération des étapes REAL :", error);
    etapesReal.value = [];
  }
};

const choisirOngletInitial = () => {
  // Si tout est validé, on reste sur ETAPE pour « Clôturer demande »
  tab.value = !toutesEtapesPrepaValidees.value && etapeTechnique.value?.enCours ? "realisation" : "prepa";
};

/** Données de la maintenance affichée (à recharger après chaque validation). */
const chargerDonneesEtEtapes = async (choisirOnglet = true) => {
  loadingEtapes.value = true;
  try {
    await synchroniserDonnees();
    const classification = String(displayClassification.value ?? "").trim();
    await listEtape();
    await Promise.all([
      listEtapeReal(),
      classification
        ? essayer(
            () => storeMaint.ListeEtapeReal(classification),
            "Erreur chargement étapes réalisation :"
          )
        : Promise.resolve((storeMaint.realisation = [])),
    ]);
    await verifierPjEtapesEnCours();
    if (choisirOnglet) choisirOngletInitial();
  } finally {
    loadingEtapes.value = false;
  }
};

/** Listes de référence (ne changent pas pendant la session : chargées une fois). */
const chargerReferences = () =>
  Promise.all([
    storeEtape.getTypeExecution(),
    storeEtape.getTypeActionReal(),
    storeEtape.getFournisseurs(),
    storeEtape.getMarques(),
    storeEtape.getReferences(),
    storeEtape.getParametreRhtra(),
  ]);

onMounted(async () => {
  await Promise.all([chargerReferences(), chargerDonneesEtEtapes()]);
});

watch(
  displayClassification,
  async (classification) => {
    const classif = String(classification ?? "").trim();
    if (classif) {
      await essayer(
        () => storeMaint.ListeEtapeReal(classif),
        "Erreur chargement étapes réalisation :"
      );
    } else {
      storeMaint.realisation = [];
    }
  }
);

watch(
  () => props.maintenance,
  async () => {
    demandeTerminee.value = false;
    await chargerDonneesEtEtapes();
  }
);

// ═══════════════════════════════════════════════════════════════
// 6. PIÈCES JOINTES À ENVOYER
// ═══════════════════════════════════════════════════════════════

const etapeFileKey = (item) => `${item.nature}:${item.etape_LIBELLE}`;

const extraireValeurPJ = (res) => {
  let data = res;
  if (data && typeof data === "object" && data.target !== undefined) data = data.target;
  if (Array.isArray(data)) data = data[0] ?? null;
  if (data === null || data === undefined) return 0;
  if (typeof data === "object") {
    const cle = Object.keys(data).find((k) =>
      ["pj", "maint_etape_upload", "maint_upload_real", "etape_upload", "upload", "required", "valeur", "value"].includes(
        k.toLowerCase()
      )
    );
    const val = cle ? data[cle] : Object.values(data)[0];
    return Number(val) === 1 || val === true ? 1 : 0;
  }
  return Number(data) === 1 || data === true ? 1 : 0;
};

const isEtapeTechnique = (item) =>
  item?.nature === "PREPA" &&
  !!etapeTechnique.value?.code &&
  item?.code === etapeTechnique.value.code;

const verifierPjEtapesEnCours = async () => {
  const enCours = [...etapesPrepa.value, ...etapesReal.value].filter(
    (item) =>
      item.enCours &&
      !item.etape_DATE &&
      !isEtapeTechnique(item) &&
      (item.etape_LIBELLE || item.code)
  );
  if (!enCours.length) {
    pjRequiredByEtape.value = {};
    return;
  }

  const codesUniques = [...new Set(enCours.map((item) => item.etape_LIBELLE || item.code))];
  const resultats = {};
  await Promise.all(
    codesUniques.map(async (codeEtape) => {
      const res = await storeMaint.PJChecker(codeEtape);
      resultats[codeEtape] = extraireValeurPJ(res) === 1;
    })
  );

  const nextMap = {};
  for (const item of enCours) {
    const codeEtape = item.etape_LIBELLE || item.code;
    nextMap[etapeFileKey(item)] = !!resultats[codeEtape];
  }
  pjRequiredByEtape.value = nextMap;
};

const uploadAutorise = (item) =>
  !demandeCloturee.value && !item?.etape_DATE && !isEtapeTechnique(item);
const isPjRequired = (item) =>
  !!item?.enCours &&
  !item?.etape_DATE &&
  !item?.etape_PJ &&
  !isEtapeTechnique(item) &&
  (pjRequiredByEtape.value[etapeFileKey(item)] === true || isExterne(item));
const manquePj = (item) =>
  isPjRequired(item) && !selectedEtapeFiles.value[etapeFileKey(item)];

const ajouterFichier = (item, file) => {
  selectedEtapeFiles.value = { ...selectedEtapeFiles.value, [etapeFileKey(item)]: file };
};

const retirerFichier = (key) => {
  const { [key]: _retire, ...reste } = selectedEtapeFiles.value;
  selectedEtapeFiles.value = reste;
};

const chooseEtapeFile = (item, event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!ALLOWED_ETAPE_FILE_EXTENSIONS.includes(extension)) {
    erreurFichierEtape.value = "Format non accepté. Choisissez un PDF, JPG, PNG ou WEBP.";
    return;
  }
  if (file.size > MAX_ETAPE_FILE_SIZE) {
    erreurFichierEtape.value = "Le fichier dépasse la limite de 10 Mo.";
    return;
  }
  erreurFichierEtape.value = "";
  ajouterFichier(item, file);
};

const openUploadDialog = (item) => {
  uploadTargetItem.value = item;
  erreurFichierEtape.value = "";
  dialogUpload.value = true;
};

const updateRealPJAutorise = (item) =>
  !demandeCloturee.value && item?.nature === "REAL" && !!item?.etape_DATE && !!item?.etape_PJ;
const updatePrepaPJAutorise = (item) =>
  !demandeCloturee.value && item?.nature === "PREPA" && !!item?.etape_DATE && !!item?.etape_PJ;

const onFileSelectedFromDialog = async ({ item, file }) => {
  if (!item || !file) return;
  erreurFichierEtape.value = "";
  dialogUpload.value = false;

  if (updatePrepaPJAutorise(item)) {
    const code = getMaintCode();
    if (!code) return;
    loadingActionPrepa.value = true;
    try {
      await storeEtape.updatePieceJointe(code, item.etape_LIBELLE, file);
      await chargerDonneesEtEtapes(false);
    } catch (error) {
      console.error("Erreur mise à jour PJ PREPA :", error);
      erreurFichierEtape.value = "La mise à jour de la pièce jointe a échoué.";
    } finally {
      loadingActionPrepa.value = false;
    }
    return;
  }

  if (updateRealPJAutorise(item)) {
    const code = getMaintCode();
    if (!code) return;
    loadingActionReal.value = true;
    try {
      await storeEtape.updatePJReal(file, code, item.etape_LIBELLE);
      await chargerDonneesEtEtapes(false);
    } catch (error) {
      console.error("Erreur mise à jour PJ REAL :", error);
      erreurFichierEtape.value = "La mise à jour de la pièce jointe a échoué.";
    } finally {
      loadingActionReal.value = false;
    }
    return;
  }

  ajouterFichier(item, file);
};

// ═══════════════════════════════════════════════════════════════
// 7. VALIDATION D'UNE ÉTAPE (PREPA ou REAL)
// ═══════════════════════════════════════════════════════════════

// Colonne de x_GetRealisationDeadline (DATE_DEBUT, DATE_FIN).
// La casse de la clé dépend du backend : on la cherche sans tenir compte de la casse.
const champDeadline = (nom) => {
  const d = storeEtape.deadLine;
  if (!d || typeof d !== "object") return null;
  const cle = Object.keys(d).find((k) => k.toLowerCase() === nom.toLowerCase());
  return cle ? d[cle] : null;
};

const avecDeadline = computed(() => TYPES_AVEC_DEADLINE.includes(typeEtapeAValider.value));

// Minimum : DATE_DEBUT renvoyée par getDeadline (aucun repli sur aujourd'hui).
const dateValidationMin = computed(() =>
  avecDeadline.value ? dateISO(champDeadline("DATE_DEBUT")) : null
);

// Maximum : DATE_FIN (pas de limite si elle est vide)
const dateValidationMax = computed(() =>
  avecDeadline.value ? dateISO(champDeadline("DATE_FIN")) : null
);
const dateSelectionHorsDeadline = computed(() => {
  if (!dateValidationMax.value || !dateValidationSelectionnee.value) return false;
  return dayjs(dateValidationSelectionnee.value).isAfter(dayjs(dateValidationMax.value), "day");
});

const ouvrirDatePickerValidation = async (item, type) => {
  if (demandeCloturee.value) return;
  if (manquePj(item)) {
    erreurFichierEtape.value = "Une pièce jointe est obligatoire pour valider cette étape.";
    return;
  }
  erreurFichierEtape.value = "";
  etapeAValider.value = item;
  typeEtapeAValider.value = type;

 
  if (TYPES_AVEC_DEADLINE.includes(type)) {
    await storeEtape.getDeadline(getMaintCode());
  }

  // Date proposée : aujourd'hui, ramenée au minimum autorisé.
  const min = dayjs(dateValidationMin.value);
  let selected = dayjs();
  if (min.isValid() && selected.isBefore(min, "day")) selected = min;

  dateValidationSelectionnee.value = selected.toDate();
  dialogDateValidation.value = true;
};





const cloturerInterventionAvecDateMax = async (item) => {
  if (!item) return;
  if (manquePj(item)) {
    erreurFichierEtape.value = "Une pièce jointe est obligatoire pour clôturer cette étape.";
    return;
  }

  loadingDateMax.value = true;
  erreurFichierEtape.value = "";
  try {
    const dateMax = await storeEtape.getDateMax(getMaintCode());
    const dateIso = dateISO(dateMax);
    if (!dateIso) {
      erreurFichierEtape.value = "La date maximale de l'intervention est indisponible.";
      return;
    }

    etapeAValider.value = item;
    typeEtapeAValider.value = "intervention";
    dateValidationSelectionnee.value = dayjs(dateIso).toDate();
    await confirmerValidationEtape();
  } catch (error) {
    console.error("Erreur lors de la clôture de l'intervention :", error);
    erreurFichierEtape.value = "La clôture de l'intervention a échoué.";
  } finally {
    loadingDateMax.value = false;
  }
};


const validerAvecFichier = async (loading, item, appelStore) => {
  const key = etapeFileKey(item);
  const file = selectedEtapeFiles.value[key];
  loading.value = true;
  try {
    await appelStore(file);
    if (file) retirerFichier(key);
    await chargerDonneesEtEtapes(false);
    return true;
  } catch (err) {
    console.error("Erreur lors de la validation :", err);
    return false;
  } finally {
    loading.value = false;
  }
};

const validerEtapePrepaAction = async (item, datePrepa) => {
  const code = getMaintCode();
  if (!code || !datePrepa) return;
  if (manquePj(item)) {
    erreurFichierEtape.value = "Une pièce jointe est obligatoire pour valider cette étape.";
    return;
  }
  const etapeValidee = await validerAvecFichier(loadingActionPrepa, item, (file) =>
    storeEtape.validerEtapePrepa(code, item.etape_LIBELLE, datePrepa, file)
  );
  const toutesEtapesPrepaRemplies =
    toutesEtapesPrepaValidees.value ||
    (etapesPrepa.value.length > 0 && etapesPrepa.value.every((e) => !!e.etape_DATE));
  if (etapeValidee && toutesEtapesPrepaRemplies && !demandeCloturee.value) {
    await cloturerMaintenance();
  }
};

const validerEtapeRealDirect = async (item, dateReal) => {
  if (!dateReal || !item.action || incomplet(item)) return;
  if (manquePj(item)) {
    erreurFichierEtape.value = "Une pièce jointe est obligatoire pour valider cette étape.";
    return;
  }
  const code = getMaintCode();
  const sansDetails = isVerification(item) || isRetour(item);
  const prixSaisi = item.prix === null || item.prix === undefined || item.prix === "" ? null : Number(item.prix);

  await validerAvecFichier(loadingActionReal, item, (file) =>
    storeEtape.validerEtapeReal(
      code,
      {
        intervReal: item.etape_LIBELLE,
        action: item.action,
        exect: item.exect || "INTERNE",
        // En VERIFICATION et RETOUR : pas de fournisseur, marque, référence ni prix
        fournisseur: sansDetails ? null : item.fournisseur || null,
        marque: sansDetails ? null : item.marque || null,
        reference: sansDetails ? null : item.reference || null,
        prix: sansDetails ? null : prixSaisi,
        dateReal,
      },
      file
    )
  );
};

const confirmerValidationEtape = async () => {
  if (!etapeAValider.value || !dateValidationSelectionnee.value) return;
  const dateChoisie = dayjs(dateValidationSelectionnee.value).format("YYYY-MM-DD");
  const estPrepa = ["prepa", "intervention"].includes(typeEtapeAValider.value);
  const item = etapeAValider.value;

  dialogDateValidation.value = false;
  await (estPrepa ? validerEtapePrepaAction(item, dateChoisie) : validerEtapeRealDirect(item, dateChoisie));

  etapeAValider.value = null;
  typeEtapeAValider.value = null;
};

// ═══════════════════════════════════════════════════════════════
// 8. ÉTAPES DE RÉALISATION : règles de saisie et ajout
// ═══════════════════════════════════════════════════════════════

const actionDe = (item) =>
  String(item?.action || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
const hasAction = (item) => actionDe(item) !== "";
const isVerification = (item) => actionDe(item) === "VERIFICATION";
const isRetour = (item) => actionDe(item) === "RETOUR";
const isRemplacement = (item) => actionDe(item) === "REMPLACEMENT";
const isRenouvellement = (item) => actionDe(item) === "RENOUVELLEMENT";
const isExterne = (item) => String(item?.exect || "").trim().toUpperCase() === "EXTERNE";

const exectDisabled = (item) =>
  !hasAction(item) ||
  isVerification(item) ||
  isRetour(item) ||
  isRemplacement(item) ||
  isRenouvellement(item);

const detailsDisabled = (item) => !hasAction(item) || isVerification(item) || isRetour(item);

// Fournisseur, marque, référence et prix obligatoires uniquement lorsque EXTERNE est coché
const requis = (item) => isExterne(item);
const incomplet = (item) =>
  requis(item) && (!item.fournisseur || !item.marque || !item.reference || !(Number(item.prix) > 0));

const toggleExect = (item, checked) => {
  if (exectDisabled(item)) return;
  item.exect = checked ? "EXTERNE" : "INTERNE";
};

const onActionChange = (item) => {
  if (!hasAction(item)) {
    item.exect = null;
    item.fournisseur = null;
    item.marque = null;
    item.reference = null;
    item.prix = null;
    return;
  }
  if (isVerification(item) || isRetour(item)) {
    item.exect = "INTERNE";
    item.fournisseur = null;
    item.marque = null;
    item.reference = null;
    item.prix = null;
    return;
  }
  if (isRemplacement(item) || isRenouvellement(item)) {
    item.exect = "EXTERNE";
    return;
  }
  item.exect = "INTERNE";
};

// Contrôle du champ prix
const prixInvalide = (v) => v !== "" && v !== null && v !== undefined && Number(v) <= 0;
const bloquerCaracteres = (e) => {
  if (["-", "+", "e", "E"].includes(e.key)) e.preventDefault();
};
const corrigerPrix = (item) => {
  if (prixInvalide(item.prix)) item.prix = null;
};

const ouvrirDialogAjoutReal = async () => {
  if (!peutAjouterRealisation.value) return;
  formAjoutReal.value = formAjoutVide();
  erreurAjoutReal.value = "";
  const classification = String(displayClassification.value ?? "").trim();
  if (classification) {
    await essayer(
      () => storeMaint.ListeEtapeReal(classification),
      "Erreur chargement étapes réalisation :"
    );
  }
  dialogAjoutReal.value = true;
};

const soumettreAjoutReal = async () => {
  if (!peutAjouterRealisation.value) {
    dialogAjoutReal.value = false;
    return;
  }
  const libelle = String(formAjoutReal.value.intervReal ?? "").trim();
  if (!libelle) {
    erreurAjoutReal.value = "Le libellé de l'intervention est obligatoire.";
    return;
  }
  const code = getMaintCode();
  if (!code) {
    erreurAjoutReal.value = "Code de maintenance introuvable.";
    return;
  }

  loadingAjoutReal.value = true;
  erreurAjoutReal.value = "";
  try {
    await storeEtape.ajouterEtapeReal(code, {
      intervReal: libelle,
      datePrevu: formAjoutReal.value.datePrevu,
      action: formAjoutReal.value.action,
    });
    dialogAjoutReal.value = false;
    await chargerDonneesEtEtapes(false);
  } catch (err) {
    console.error("Erreur ajout étape REAL :", err);
    erreurAjoutReal.value = "Erreur lors de l'enregistrement de l'étape de réalisation.";
  } finally {
    loadingAjoutReal.value = false;
  }
};

// ═══════════════════════════════════════════════════════════════
// 9. CLÔTURE
// ═══════════════════════════════════════════════════════════════

const cloturerMaintenance = async () => {
  const code = getMaintCode();
  if (!code || code === "-") return;

  loadingCloture.value = true;
  try {
    if (await storeEtape.cloturerMaintenance(code)) {
      demandeTerminee.value = true;
      dialogConfirmationCloture.value = false;
      window.location.reload();
    }
  } finally {
    loadingCloture.value = false;
  }
};

const ouvrirDialogDeleteDate = (item) => {
  if (demandeCloturee.value) return;
  etapeASupprimerDate.value = item;
  dialogConfirmationDeleteDate.value = true;
};

const confirmerDeleteDate = async () => {
  if (demandeCloturee.value || !etapeASupprimerDate.value) return;
  loadingDeleteDate.value = true;
  try {
    await deleteDate(getMaintCode(), etapeASupprimerDate.value.etape_LIBELLE);
    dialogConfirmationDeleteDate.value = false;
    etapeASupprimerDate.value = null;
  } finally {
    loadingDeleteDate.value = false;
  }
};

const ouvrirDialogDeleteDateReal = (item) => {
  if (demandeCloturee.value) return;
  realASupprimerDate.value = item;
  dialogConfirmationDeleteDateReal.value = true;
};

const confirmerDeleteDateReal = async () => {
  if (demandeCloturee.value || !realASupprimerDate.value) return;
  loadingDeleteDate.value = true;
  try {
    await deleteDateReal(getMaintCode(), realASupprimerDate.value.etape_LIBELLE);
    dialogConfirmationDeleteDateReal.value = false;
    realASupprimerDate.value = null;
  } finally {
    loadingDeleteDate.value = false;
  }
};

// ═══════════════════════════════════════════════════════════════
// 10. PRÉVISUALISATION DES PIÈCES JOINTES
// ═══════════════════════════════════════════════════════════════

// Type de fichier reconnu d'après les premiers octets
const SIGNATURES = [
  ["application/pdf", [0x25, 0x50, 0x44, 0x46]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/webp", [0x52, 0x49, 0x46, 0x46]],
];
const EXTENSIONS = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const base64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const hexToBytes = (hex) => Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16));


const deadlineCss = computed(() => {
  const d = dateValidationMax.value; // "YYYY-MM-DD" (issu de dateISO)
  if (!d) return "";
  const cible = `[data-v-date="${d}"]`;
  const jaune = "rgb(var(--v-theme-warning))";
  return `
    .v-btn${cible}, ${cible} .v-btn {
      border-radius: 50% !important;
      box-shadow: inset 0 0 0 2px ${jaune} !important;
    }
    .v-btn${cible}:not(.v-btn--variant-flat), ${cible} .v-btn:not(.v-btn--variant-flat) {
      color: ${jaune} !important;
    }`;
});

/** Accepte une data URL, de l'hexadécimal ou du base64 ; renvoie les octets et le type MIME. */
const decodeFiche = (data) => {
  let bytes;
  let mime = null;

  if (data.startsWith("data:")) {
    const match = data.match(/^data:(.*?);base64,(.*)$/);
    if (!match) throw new Error("Data URL invalide");
    mime = match[1];
    bytes = base64ToBytes(match[2]);
  } else if (/^[0-9A-Fa-f]+$/.test(data) && data.length % 2 === 0) {
    bytes = hexToBytes(data);
  } else {
    bytes = base64ToBytes(data);
  }

  mime ??= SIGNATURES.find(([, sig]) => sig.every((b, i) => bytes[i] === b))?.[0] ?? "application/pdf";
  return { bytes, mime };
};

const isImagePJ = computed(() => mimePJ.value.startsWith("image/"));
const isPDFPJ = computed(() => mimePJ.value === "application/pdf");

const libererPreview = () => {
  if (filePJPreview.value) URL.revokeObjectURL(filePJPreview.value);
  filePJPreview.value = null;
};

const closePJPreview = () => {
  dialogPJ.value = false;
  libererPreview();
};

onBeforeUnmount(libererPreview);

const openPJPreview = async (item, fetchPJ) => {
  const code = getMaintCode();
  const etapeLigne = item.etape_LIBELLE;
  if (!code || !etapeLigne) {
    console.error("Données manquantes pour récupérer la PJ");
    return;
  }

  loadingPJ.value = true;
  try {
    const data = await fetchPJ(code, etapeLigne);
    if (!data) throw new Error("Aucun fichier trouvé");

    const { bytes, mime } = decodeFiche(data);
    libererPreview();
    filePJPreview.value = URL.createObjectURL(new Blob([bytes], { type: mime }));
    mimePJ.value = mime;
    nomFichierPJ.value = `piece-jointe-${String(etapeLigne).replace(/[^a-zA-Z0-9_-]/g, "-")}.${EXTENSIONS[mime] || "bin"}`;
    dialogPJ.value = true;
  } catch (err) {
    console.error("Erreur lors de la récupération du fichier :", err);
  } finally {
    loadingPJ.value = false;
  }
};

const openPrepaPJPreview = (item) =>
  openPJPreview(item, (code, etapeLigne) => storeEtape.fetchEtapePrepaPJ(code, etapeLigne));

const openRealPJPreview = (item) =>
  openPJPreview(item, (code, etapeLigne) => storeEtape.fetchEtapeRealPJ(code, etapeLigne));
</script>

<template>
  <v-card class="detail-maintenance-card">
    <!-- En-tête : Titre, code et bouton fermer -->
    <v-card-title class="custom-card-dm">
      <div class="title-container">
        <div class="title-left">
          <v-icon size="24" color="deep-purple-accent-4" class="mr-2">mdi-wrench-cog</v-icon>
          <span class="title-text">
            <strong>Détail de la maintenance - </strong>
            <span class="maint-code">{{ displayCode }}</span>
            <!-- <span v-if="displayDate" class="maint-date"> - {{ formatDate(displayDate) }}</span> -->
          </span>
          <!-- <v-chip
          size="small"
          class="ml-3 font-weight-bold"
          :color="statusChipColor"
          variant="flat"
          >
          {{ statusChipText }}
        </v-chip> -->
      </div>
      
   

        <div class="d-flex align-center">
          <v-btn
            size="small"
            variant="tonal"
            color="deep-purple-accent-4"
            prepend-icon="mdi-refresh"
            class="mr-2 text-none"
            :loading="loadingEtapes"
            @click="chargerDonneesEtEtapes(false)"
          >
            Actualiser
          </v-btn>
          <v-btn
            icon
            variant="text"
            color="grey-darken-1"
            size="small"
            class="close-btn"
            aria-label="Fermer"
            @click="$emit('close')"
          >
            <v-icon size="22">mdi-close</v-icon>
          </v-btn>

        </div>
      </div>
    </v-card-title>

    <v-divider class="my-2"></v-divider>

    <!-- Informations principales -->
    <v-card-text class="pt-0">
      <div class="info-principale-cards">
        <v-row dense class="info-row-container">
          <!-- Demande -->
          <v-col cols="12" md="3">
            <v-card class="info-card" outlined>
              <v-card-title class="card-title">DEMANDE</v-card-title>
              <v-card-text class="pa-2">
                <div class="info-row">
                  <v-text-field
                    label="Code"
                    variant="outlined"
                    density="compact"
                    :model-value="displayDemandeCode"
                    readonly
                    hide-details
                    class="readonly-field"
                  />
                  <v-text-field
                    label="Date demande"
                    variant="outlined"
                    density="compact"
                    :model-value="formatDate(displayDemandeDate)"
                    readonly
                    hide-details
                    class="readonly-field"
                  />
                </div>
              </v-card-text>
            </v-card>
          </v-col>

          <!--Véhicule & Travaux-->
          <v-col cols="12" md="5">
            <v-card class="info-card" outlined>
              <v-card-title class="card-title">VÉHICULE & TRAVAUX</v-card-title>
              <v-card-text class="pa-2">
                <div class="info-row">
                  <v-text-field
                    label="Type"
                    variant="outlined"
                    density="compact"
                    :model-value="displayClassification"
                    readonly
                    hide-details
                    class="readonly-field"
                    style="max-width: 130px"
                  />
                  <v-text-field
                    label="Véhicule / Immat."
                    variant="outlined"
                    density="compact"
                    :model-value="displayVehicule"
                    readonly
                    hide-details
                    class="readonly-field"
                  />
                  <v-text-field
                    label="Km"
                    variant="outlined"
                    density="compact"
                    :model-value="displayKm"
                    readonly
                    hide-details
                    class="readonly-field"
                    style="max-width: 100px"
                  />
                </div>
              </v-card-text>
            </v-card>
          </v-col>

          <!--Traçabilité-->
          <v-col cols="12" md="4">
            <v-card class="info-card tracabilite-card" outlined>
              <v-card-title class="card-title" style="justify-content: flex-end">TRAÇABILITÉ</v-card-title>
              <v-card-text class="pa-2">
                <div class="info-row">
                  <v-text-field
                    label="Créé par"
                    variant="outlined"
                    density="compact"
                    :model-value="displayUserCre"
                    readonly
                    hide-details
                    class="readonly-field"
                    style="max-width: 130px"
                  />
                  <v-text-field
                    label="Date création"
                    variant="outlined"
                    density="compact"
                    :model-value="formatDate(displayDateCre)"
                    readonly
                    hide-details
                    class="readonly-field"
                  />
                  <v-text-field
                    v-if="displayUserModif"
                    label="Modifié par"
                    variant="outlined"
                    density="compact"
                    :model-value="displayUserModif"
                    readonly
                    hide-details
                    class="readonly-field"
                    style="max-width: 120px"
                  />
                </div>
              </v-card-text>
            </v-card>
          </v-col>
        </v-row>
      </div>

      <v-divider class="my-2"></v-divider>

      
      <v-toolbar :elevation="1" density="compact" color="#d7ead5" class="tabs-toolbar">
        <v-tabs
          v-model="tab"
          color="#0b3b17"
          background-color="#d7ead5"
          class="custom-tabs"
          grow
          :show-arrows="false"
          slider-color="#0b3b17"
        >
          <v-tab value="prepa" class="tab-item">
            ETAPE
            <v-badge
              :content="etapesPrepa.length"
              color="#FF8A65"
              inline
              class="ml-1"
            />
          </v-tab>
          <v-tab value="realisation" class="tab-item">
            TECHNIQUE
            <v-badge
              :content="etapesReal.length"
              color="#388e3c"
              inline
              class="ml-1"
            />
          </v-tab>
           <!-- <v-tab value="description" class="tab-item">
            DESCRIPTION & OBSERVATIONS
          </v-tab> -->
    <!--      <v-tab value="pieces" class="tab-item">
            PIÈCES & FOURNITURES
            <v-badge
              content="0"
              color="#9E9E9E"
              inline
              class="ml-1"
            />
          </v-tab> -->
        </v-tabs>
      </v-toolbar>

      <v-card class="mt-3 tab-content-card" variant="outlined" style="border-color: #e0e0e0">


        <v-card-text class="pa-2 tab-content-body">


          <div v-if="tab === 'prepa'" class="tab1 tableau-maint-wrapper">
            <!-- Skeleton loading comme les listes -->
            <div v-if="loadingEtapes" class="pa-3 flex-grow-1 overflow-hidden">
              <div class="d-flex ga-2 mb-3">
                <v-skeleton-loader
                  v-for="(header, idx) in headersEtapes"
                  :key="'sk-prepa-head-' + idx"
                  type="chip"
                  class="flex-grow-1"
                />
              </div>
              <v-skeleton-loader
                v-for="n in 5"
                :key="'sk-prepa-row-' + n"
                type="table-row"
                class="my-1"
              />
            </div>

            <v-data-table
              v-else
              :headers="headersEtapes"
              :items="etapesPrepa"
              :row-props="getRowProps"
              density="compact"
              hover
              hide-default-footer
              class="custom-table1 maint-table"
            >
            
              <template #headers="{ columns }">
                <tr>
                  <th
                    v-for="column in columns"
                    :key="column.key"
                    class="table-header"
                    :style="column.width ? { width: column.width, minWidth: column.width } : {}"
                  >
                    {{ column.title }}
                  </th>
                </tr>
              </template>

              <!-- Colonne N° -->
              <template v-slot:[`item.ligne_NUMERO`]="{ item }">
                <span class="font-weight-bold text-medium-emphasis">
                  #{{ item.ligne_NUMERO }}
                </span>
              </template>

              <!-- Colonne Libellé -->
              <template v-slot:[`item.etape_LIBELLE`]="{ item }">
                <div class="technical-step-label">
                  <span
                    v-if="item.code === etapeTechnique?.code"
                    class="technical-step-pin"
                    title="Étape technique"
                    aria-label="Étape technique"
                  ></span>
                  <span class="font-weight-bold">{{ item.etape_LIBELLE }}</span>
                </div>
              </template>

              <!-- Colonne Date prévue -->
              <template v-slot:[`item.etape_DATE_PREV`]="{ item }">
                <span>{{ item.etape_DATE_PREV ? formatDate(item.etape_DATE_PREV) : "-" }}</span>
              </template>

              <!-- Colonne Date réalisation -->
              <template v-slot:[`item.etape_DATE`]="{ item }">
                <div class="cell-with-button d-flex align-center justify-center">
                  <template v-if="item.etape_DATE">
                    <v-icon size="16" color="green-darken-1" class="mr-1">mdi-check-circle</v-icon>
                    <span class="cell-text">{{ formatDate(item.etape_DATE) }}</span>
                    <v-btn
                    size="x-medium"
                    :color="demandeCloturee ? 'grey' : 'error'"
                    :disabled="demandeCloturee"
                    density="compact"
                    @click="ouvrirDialogDeleteDate(item)" 
                    > 
                    <v-icon size="15">mdi-close</v-icon> 
                  </v-btn>
                  </template>

              <template v-else-if="item.enCours && item.code !== etapeTechnique?.code && !demandeCloturee">
                    <v-btn
                      size="x-medium"
                      color="success"
                      prepend-icon="mdi-check"
                      class="tb-date-btn"
                      :loading="loadingActionPrepa"
                      :disabled="manquePj(item)"
                      :title="manquePj(item) ? 'Pièce jointe obligatoire pour valider cette étape' : undefined"
                      @click="ouvrirDatePickerValidation(item, 'prepa')"
                    >
                      Valider
                    </v-btn>
                  </template>

                  <template v-else>
                    <span class="text-grey text-caption">—</span>
                  </template>
                </div>
              </template>

              <!-- Colonne Statut -->
              <template v-slot:[`item.etape_STATUT`]="{ item }">
                <v-chip
                  size="x-small"
                  :color="item.etape_DATE ? 'green-darken-1' : (item.enCours ? 'deep-purple-accent-4' : 'grey')"
                  variant="flat"
                  class="font-weight-medium"
                >
                  {{ item.etape_DATE ? 'Réalisée' : (item.enCours ? 'En cours' : 'À venir') }}
                </v-chip>
              </template>

              <!-- Colonne Intervenant -->
              <template v-slot:[`item.etape_USER`]="{ item }">
                <span class="text-caption text-medium-emphasis">
                  {{ item.etape_USER || "" }}
                </span>
              </template>

              <template v-slot:[`item.etape_PJ`]="{ item }">
                <div class="d-flex align-center justify-center ga-2">
                  <!-- Bouton Aperçu si fichier déjà en BDD -->
                  <v-btn v-if="item.etape_PJ"
                    icon="mdi-eye" size="x-small" variant="text"
                    color="primary" density="compact" title="Aperçu"
                    :loading="loadingPJ"
                    @click.stop="openPrepaPJPreview(item)" />

                  <!-- Upload via dialog drag & drop -->
                  <template v-if="uploadAutorise(item)">
                    <v-btn
                      size="x-small"
                      :color="!item?.enCours ? 'grey' : (manquePj(item) ? 'error' : 'primary')"
                      :variant="!item?.enCours ? 'tonal' : (manquePj(item) ? 'outlined' : 'flat')"
                      prepend-icon="mdi-paperclip"
                      :disabled="!item?.enCours"
                      :title="!item?.enCours ? 'Disponible lorsque l\'étape est en cours' : (isPjRequired(item) ? 'Pièce jointe obligatoire' : 'Joindre un fichier (optionnel)')"
                      @click="openUploadDialog(item)"
                    >
                      {{ selectedEtapeFiles[etapeFileKey(item)] ? "Changer" : (isPjRequired(item) ? "Joindre *" : "Joindre") }}
                    </v-btn>
                    <span v-if="selectedEtapeFiles[etapeFileKey(item)]" class="text-caption text-truncate" style="max-width: 110px">
                      {{ selectedEtapeFiles[etapeFileKey(item)].name }}
                    </span>
                  </template>

                  <v-btn
                    v-else-if="updatePrepaPJAutorise(item)"
                    icon="mdi-pencil"
                    size="x-small"
                    variant="text"
                    color="primary"
                    density="compact"
                    :loading="loadingActionPrepa"
                    :title="item.etape_PJ ? 'Remplacer la pièce jointe' : 'Ajouter une pièce jointe'"
                    aria-label="Mettre à jour la pièce jointe de l'étape"
                    @click="openUploadDialog(item)"
                  />

                  <span v-if="!uploadAutorise(item) && !updatePrepaPJAutorise(item) && !item.etape_PJ" class="text-grey text-caption">—</span>
                </div>
              </template>
            </v-data-table>
            <v-alert v-if="erreurFichierEtape" type="error" density="compact" class="mt-2">{{ erreurFichierEtape }}</v-alert>

            <div v-if="!loadingEtapes" class="summary-line mt-2">
              <b>{{ etapesPrepa.length }}</b> étape<span v-if="etapesPrepa.length > 1">s</span> de préparation &bull;
              <b>{{ etapesPrepaRealiseesCount }}</b> réalisée<span v-if="etapesPrepaRealiseesCount > 1">s</span> &bull;
              <b>{{ etapesPrepa.length - etapesPrepaRealiseesCount }}</b> restante<span v-if="etapesPrepa.length - etapesPrepaRealiseesCount > 1">s</span>.
            </div>

            <div
              v-if="toutesEtapesPrepaValidees"
              class="d-flex justify-center py-3"
            >
              <v-chip
                v-if="demandeCloturee"
                size="medium"
                color="green-darken-1"
                variant="flat"
                class="font-weight-bold closure-control"
                prepend-icon="mdi-check-decagram"
              >Demande clôturée</v-chip>
              <v-btn
                v-else
                color="success"
                variant="flat"
                class="px-5 font-weight-bold closure-control"
                prepend-icon="mdi-flag-checkered"
                :loading="loadingCloture"
                @click="dialogConfirmationCloture = true"
              >Clôturer demande</v-btn>
            </div>
          </div>

          <div v-else-if="tab === 'realisation'" class="tab1 tableau-maint-wrapper">
            <div class="d-flex align-center justify-space-between mb-2">
              <div class="text-caption text-medium-emphasis d-flex align-center">
                <v-icon size="16" color="deep-purple-accent-4" class="mr-1">mdi-tools</v-icon>
              </div>
              <v-btn
                size="small"
                color="deep-purple-accent-4"
                variant="flat"
                prepend-icon="mdi-plus-circle"
                class="text-none font-weight-bold"
                :disabled="!peutAjouterRealisation"
                @click="ouvrirDialogAjoutReal"
              >
                Ajouter une réalisation
              </v-btn>
            </div>

            <div v-if="loadingEtapes" class="pa-3 flex-grow-1 overflow-hidden">
              <div class="d-flex ga-2 mb-3">
                <v-skeleton-loader
                  v-for="(header, idx) in headersEtapesReal"
                  :key="'sk-real-head-' + idx"
                  type="chip"
                  class="flex-grow-1"
                />
              </div>
              <v-skeleton-loader
                v-for="n in 5"
                :key="'sk-real-row-' + n"
                type="table-row"
                class="my-1"
              />
            </div>

            <v-data-table
              v-else
              :headers="headersEtapesReal"
              :items="etapesReal"
              :row-props="getRowProps"
              density="compact"
              hover
              hide-default-footer
              class="custom-table1 maint-table"
            >
              <template #headers="{ columns }">
                <tr>
                  <th
                    v-for="column in columns"
                    :key="column.key"
                    class="table-header"
                    :style="column.width ? { width: column.width, minWidth: column.width } : {}"
                  >
                    {{ column.title }}
                  </th>
                </tr>
              </template>

              <template v-slot:[`item.ligne_NUMERO`]="{ item }">
                <span class="font-weight-bold text-medium-emphasis">
                  #{{ item.ligne_NUMERO }}
                </span>
              </template>

              <template v-slot:[`item.etape_LIBELLE`]="{ item }">
                <span class="font-weight-bold">{{ item.etape_LIBELLE }}</span>
              </template>

              <template v-slot:[`item.etape_DATE_PREV`]="{ item }">
                <span>{{ item.etape_DATE_PREV ? formatDate(item.etape_DATE_PREV) : "-" }}</span>
              </template>

              <!-- Colonne Action -->
              <template v-slot:[`item.action`]="{ item }">
                <template v-if="!item.etape_DATE && item.enCours">
                  <v-autocomplete
                    v-model="item.action"
                    :items="listeTypesActions"
                    placeholder="Action..."
                    density="compact"
                    variant="underlined"
                    clearable
                    hide-details
                    required
                    class="table-inline-input"
                    @update:modelValue="onActionChange(item)"
                  />
                </template>
                <template v-else>
                  <span class="text-caption">{{ item.action || "-" }}</span>
                </template>
              </template>

              <template v-slot:[`item.exect`]="{ item }">
                <template v-if="!item.etape_DATE && item.enCours">
                  <v-checkbox
                    :model-value="isExterne(item)"
                    label="EXTERNE"
                    color="#0b3b17"
                    density="compact"
                    hide-details
                    :disabled="exectDisabled(item)"
                    :title="!hasAction(item) ? 'Sélectionnez d\'abord une action' : (isExterne(item) ? 'Exécution : EXTERNE' : 'Exécution : INTERNE (par défaut)')"
                    class="exect-checkbox"
                    @update:modelValue="toggleExect(item, $event)"
                  />
                </template>
                <template v-else>
                  <span class="text-caption">{{ item.exect || "-" }}</span>
                </template>
              </template>

              <!-- Colonne Fournisseur -->
              <template v-slot:[`item.fournisseur`]="{ item }">
                <template v-if="!item.etape_DATE && item.enCours">
                  <v-autocomplete
                    v-model="item.fournisseur"
                    :items="listeFournisseurs"
                    placeholder="Fournisseur..."
                    density="compact"
                    variant="underlined"
                    clearable
                    hide-details
                    class="table-inline-input"
                    :disabled="detailsDisabled(item)"

                    :error="requis(item) && !item.fournisseur"
                  />
                </template>
                <template v-else>
                  <span class="text-caption">{{ item.fournisseur || "-" }}</span>
                </template>
              </template>

              <!-- Colonne Marque -->
              <template v-slot:[`item.marque`]="{ item }">
                <template v-if="!item.etape_DATE && item.enCours">
                  <v-autocomplete 
                    v-model="item.marque"
                    :items="listeMarquePiece"
                    placeholder="Marque..."
                    density="compact"
                    variant="underlined"
                    clearable
                    hide-details
                    class="table-inline-input"
                    :disabled="detailsDisabled(item)"

                    :error="requis(item) && !item.marque"
                    
                  />
                </template>
                <template v-else>
                  <span class="text-caption">{{ item.marque || "-" }}</span>
                </template>
              </template>

              <!-- REFERENCE -->
              <template v-slot:[`item.reference`]="{ item }">
                <template v-if="!item.etape_DATE && item.enCours">
                  <v-autocomplete 
                    v-model="item.reference"
                    :items="listeReferences"
                    placeholder="Reference de la pièce..."
                    density="compact"
                    variant="underlined"
                    clearable
                    hide-details
                    class="table-inline-input"
                    :disabled="detailsDisabled(item)"
                    :error="requis(item) && !item.reference"
                    
                  />
                </template>
                <template v-else>
                  <span class="text-caption">{{ item.reference || "-" }}</span>
                </template>
              </template>

              <template v-slot:[`item.prix`]="{ item }">
                <template v-if="!item.etape_DATE && item.enCours">
                  <v-text-field
                  v-model.number="item.prix"
                  type="number"
                  min="100"
                  step="1"
                  placeholder="Prix"
                  density="compact"
                  variant="underlined"
                  hide-details
                  :error="(requis(item) && !(Number(item.prix) > 0)) || prixInvalide(item.prix)"
                  class="table-inline-input text-right"
                  :disabled="detailsDisabled(item)"
                  @keydown="bloquerCaracteres"
                  @blur="corrigerPrix(item)"
                />
                </template>
                <template v-else>
                  <span class="font-weight-bold text-caption" :class="{ 'text-primary': !!item.prix }">
                    {{ formatMontant(item.prix) }}
                  </span>
                </template>
              </template>





              <template v-slot:[`item.etape_DATE`]="{ item }">
                <div class="d-flex align-center justify-center">
                  <template v-if="item.etape_DATE">
                    <v-icon size="16" color="green-darken-1" class="mr-1">mdi-check-circle</v-icon>
                    <span class="cell-text">{{ formatDate(item.etape_DATE) }}</span>
                    <v-btn
                      size="x-medium"
                      :color="demandeCloturee ? 'grey' : 'error'"
                      :disabled="demandeCloturee"
                      density="compact"
                      class="ml-1"
                      @click="ouvrirDialogDeleteDateReal(item)"
                    >
                      <v-icon size="15">mdi-close</v-icon>
                    </v-btn>
                  </template>
                  <template v-else>
                    <span class="text-grey text-caption">—</span>
                  </template>
                </div>
              </template>


              <template v-slot:[`item.etape_STATUT`]="{ item }">
                <v-chip
                  size="x-small"
                  :color="item.etape_DATE ? 'green-darken-1' : (item.enCours ? 'deep-purple-accent-4' : 'grey')"
                  variant="flat"
                  class="font-weight-medium"
                >
                  {{ item.etape_DATE ? 'Réalisée' : (item.enCours ? 'En cours' : 'À venir') }}
                </v-chip>
              </template>

              <template v-slot:[`item.etape_PJ`]="{ item }">
                <div class="d-flex align-center justify-center ga-2">
                  <v-btn v-if="item.etape_PJ"
                    icon="mdi-eye" size="x-small" variant="text"
                    color="primary" density="compact" title="Aperçu"
                    :loading="loadingPJ"
                    @click.stop="openRealPJPreview(item)" />

                  <template v-if="uploadAutorise(item)">
                    <v-btn
                      size="x-small"
                      :variant="manquePj(item) ? 'outlined' : 'tonal'"
                      :color="manquePj(item) ? 'error' : 'primary'"
                      icon="mdi-paperclip"
                      :disabled="!item?.enCours"
                      :title="isPjRequired(item) ? 'Pièce jointe obligatoire' : 'Joindre un fichier (optionnel)'"
                      :aria-label="selectedEtapeFiles[etapeFileKey(item)] ? 'Changer le fichier' : 'Joindre un fichier'"
                      @click="openUploadDialog(item)"
                    />
                    <span v-if="selectedEtapeFiles[etapeFileKey(item)]" class="text-caption text-truncate" style="max-width: 90px">
                      {{ selectedEtapeFiles[etapeFileKey(item)].name }}
                    </span>
                  </template>

                  <v-btn
                    v-else-if="updateRealPJAutorise(item)"
                    size="x-small"
                    variant="text"
                    color="primary"
                    density="compact"
                    icon="mdi-pencil"
                    :loading="loadingActionReal"
                    :title="item.etape_PJ ? 'Remplacer la pièce jointe' : 'Ajouter une pièce jointe'"
                    aria-label="Mettre à jour la pièce jointe"
                    @click="openUploadDialog(item)"
                  />

                  <span v-if="!uploadAutorise(item) && !updateRealPJAutorise(item) && !item.etape_PJ" class="text-grey text-caption">—</span>
                </div>
              </template>

              <template v-slot:[`item.actions`]="{ item }">
                <div class="d-flex align-center justify-center">
                  <template v-if="item.etape_DATE">
                    <v-icon size="18" color="green-darken-1">mdi-check-decagram</v-icon>
                  </template>
                  <template v-else-if="item.enCours">
                    <v-btn
                      size="x-medium"
                      color="success"
                      class="tb-date-btn"
                      prepend-icon="mdi-check"
                      :loading="loadingActionReal"
                      :disabled="incomplet(item) || !item.action || manquePj(item)"
                      :title="manquePj(item) ? 'Pièce jointe obligatoire pour valider cette étape' : undefined"
                      @click="ouvrirDatePickerValidation(item, 'real')"
                    >
                      Valider
                    </v-btn>
                  </template>
                  <template v-else>
                    <span class="text-grey text-caption">—</span>
                  </template>
                </div>
              </template>
            </v-data-table>
            <v-alert v-if="erreurFichierEtape" type="error" density="compact" class="mt-2">{{ erreurFichierEtape }}</v-alert>

            <div
              v-if="toutesEtapesRealValidees && etapeTechnique && !etapeTechnique.valide && !demandeCloturee"
              class="d-flex justify-center py-3"
            >
              <v-btn
                color="success"
                variant="flat"
                class="px-5 font-weight-bold closure-control"
                prepend-icon="mdi-check"
                :loading="loadingDateMax || loadingActionPrepa"
                :disabled="loadingDateMax || loadingActionPrepa"
                @click="cloturerInterventionAvecDateMax(etapeTechnique)"
              >
                Clôturer intervention
              </v-btn>
            </div>

            <div v-if="!loadingEtapes" class="summary-line mt-2">
              <b>{{ etapesReal.length }}</b> étape<span v-if="etapesReal.length > 1">s</span> de réalisation &bull;
              <b>{{ etapesRealRealiseesCount }}</b> réalisée<span v-if="etapesRealRealiseesCount > 1">s</span> &bull;
              <b>{{ etapesReal.length - etapesRealRealiseesCount }}</b> restante<span v-if="etapesReal.length - etapesRealRealiseesCount > 1">s</span>.
            </div>
          </div>

          <div v-else-if="tab === 'description'" class="pa-4">
            <h4 class="text-subtitle-2 mb-2 font-weight-bold" style="color: #388e3c">
              Motif & Description de l'intervention
            </h4>
            <v-card variant="flat" color="#f9fbf9" class="pa-3 rounded border">
              <p class="text-body-2 mb-0" style="white-space: pre-wrap">
                {{ displayDescription }}
              </p>
            </v-card>

            <v-row class="mt-4" dense>
              <v-col cols="6">
                <div class="text-caption text-medium-emphasis">Classification</div>
                <div class="text-body-2 font-weight-bold">{{ displayClassification }}</div>
              </v-col>
              <v-col cols="6">
                <div class="text-caption text-medium-emphasis">Véhicule</div>
                <div class="text-body-2 font-weight-bold">{{ displayVehicule }}</div>
              </v-col>
            </v-row>
          </div>

          <!-- <div v-else-if="tab === 'pieces'" class="pa-6 text-center">
            <v-icon size="40" color="grey-lighten-1" class="mb-2">mdi-cog-box</v-icon>
            <div class="text-body-2 text-medium-emphasis">
              Aucune pièce détachée spécifique enregistrée pour cette maintenance.
            </div>
          </div> -->
        </v-card-text>
      </v-card>
    </v-card-text>

   
    <v-card-actions class="px-4 py-2">
  <div class="text-caption text-medium-emphasis ml-2">
    OMAIN &bull; ERPO
  </div>
  <v-spacer />

  <v-btn
    color="red-darken-1"
    density="compact"
    variant="outlined"
    class="px-4"
    @click="$emit('close')"
  >
    Fermer
  </v-btn>
</v-card-actions>

    <v-dialog v-model="dialogConfirmationCloture" max-width="460">
      <v-card>
        <v-card-title class="text-h6">Clôturer la demande ?</v-card-title>
        <v-card-text>
          Confirmez-vous la clôture de la maintenance {{ getMaintCode() }} ?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="loadingCloture"
            @click="dialogConfirmationCloture = false"
          >
            Annuler
          </v-btn>
          <v-btn
            color="success"
            variant="flat"
            :loading="loadingCloture"
            @click="cloturerMaintenance"
          >
            Valider
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="dialogConfirmationDeleteDate" max-width="460">
      <v-card>
        <v-card-title class="text-h6">Supprimer la date ?</v-card-title>
        <v-card-text>
          Confirmez-vous la suppression de la date pour l'étape
          <strong>{{ etapeASupprimerDate?.etape_LIBELLE }}</strong> ?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="loadingDeleteDate"
            @click="dialogConfirmationDeleteDate = false"
          >
            Annuler
          </v-btn>
          <v-btn
            color="error"
            variant="flat"
            :loading="loadingDeleteDate"
            @click="confirmerDeleteDate"
          >
            Supprimer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>





     <v-dialog v-model="dialogConfirmationDeleteDateReal" max-width="460">
      <v-card>
        <v-card-title class="text-h6">Supprimer la date ?</v-card-title>
        <v-card-text>
          Confirmez-vous la suppression de la date pour l'étape
          <strong>{{ realASupprimerDate?.etape_LIBELLE }}</strong> ?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="loadingDeleteDate"
            @click="dialogConfirmationDeleteDateReal = false"
          >
            Annuler
          </v-btn>
          <v-btn
            color="error"
            variant="flat"
            :loading="loadingDeleteDate"
            @click="confirmerDeleteDateReal"
          >
            Supprimer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>


    <!-- Dialog Ajout Étape Réalisation -->




    <v-dialog v-model="dialogAjoutReal" max-width="580" scrim="black" persistent>
      <v-card class="pa-2 rounded-lg">
        <v-card-title class="d-flex align-center font-weight-bold" style="color: #0e4934">
          <v-icon color="#0e4934" class="mr-2">mdi-plus-circle-outline</v-icon>
          <span>Nouvelle étape de réalisation</span>
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" size="small" :disabled="loadingAjoutReal" @click="dialogAjoutReal = false" />
        </v-card-title>

        <v-card-text>
          <v-alert
            v-if="erreurAjoutReal"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-3"
            closable
            @click:close="erreurAjoutReal = ''"
          >
            {{ erreurAjoutReal }}
          </v-alert>

          <v-row dense>
            <v-col cols="12">
              <v-autocomplete
                v-model="formAjoutReal.intervReal"
               
                :items="listeRealisation"
                label="Intervention / Libellé de l'étape *"
                placeholder="Ex: Changement filtre à huile..."
                variant="outlined"
                density="compact"
                required
                clearable
                no-data-text="Aucune étape disponible"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="formAjoutReal.datePrevu"
                label="Date prévue"
                type="date"
                variant="outlined"
                density="compact"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="formAjoutReal.action"
                label="Action (optionnel)"
                placeholder="Ex: Remplacement"
                variant="outlined"
                density="compact"
              />
            </v-col>
            <!-- <v-col cols="12" md="6">
              <v-text-field
                v-model="formAjoutReal.fournisseur"
                label="Fournisseur (optionnel)"
                placeholder="Ex: Fournisseur X"
                variant="outlined"
                density="compact"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="formAjoutReal.marque"
                label="Marque (optionnel)"
                placeholder="Ex: Marque Y"
                variant="outlined"
                density="compact"
              />
            </v-col>
            <v-col cols="12">
              <v-text-field
                v-model.number="formAjoutReal.prix"
                label="Prix estimé / Coût (Ar)"
                type="number"
                suffix="Ar"
                variant="outlined"
                density="compact"
              />
            </v-col> -->
          </v-row>
        </v-card-text>

        <v-card-actions class="px-4 pb-3">
          <v-spacer />
          <v-btn
            variant="outlined"
            density="compact"
            :disabled="loadingAjoutReal"
            @click="dialogAjoutReal = false"
          >
            Annuler
          </v-btn>
          <v-btn
            color="#0e4934"
            variant="flat"
            density="compact"
            prepend-icon="mdi-plus"
            class="px-4 font-weight-bold"
            :loading="loadingAjoutReal"
            @click="soumettreAjoutReal"
          >
            Ajouter l'étape
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- ══════ Composant Dialog Upload Drag & Drop ══════ -->
    <DialogUploadPJ
      v-model="dialogUpload"
      :target-item="uploadTargetItem"
      @file-selected="onFileSelectedFromDialog"
    />

    <!-- ══════ Dialog Prévisualisation PJ ══════ -->
    <v-dialog v-model="dialogPJ" max-width="1000" width="92vw" persistent
      @update:model-value="(v) => !v && closePJPreview()">
      <v-card class="pj-preview-card">

        <v-card-title class="d-flex align-center py-2">

          <v-icon size="small" class="mr-2">mdi-file-eye</v-icon>

          <span class="text-body-1">Aperçu pièce jointe</span>
          <v-spacer />
              <v-btn v-if="filePJPreview" icon="mdi-download" variant="text" size="small" :href="filePJPreview" :download="nomFichierPJ" title="Télécharger" />
              <v-btn icon="mdi-close" variant="text" size="small" @click="closePJPreview" />
        </v-card-title>

        <v-card-text class="pj-preview-content pa-3">
          <iframe v-if="isPDFPJ && filePJPreview" :src="filePJPreview" :title="nomFichierPJ" class="pj-preview-pdf" />
          <div v-else-if="isImagePJ && filePJPreview" class="pj-preview-image-wrap">
            <img :src="filePJPreview" :alt="nomFichierPJ" class="pj-preview-image" />
          </div>
          <div v-else class="text-center pa-8">Aperçu indisponible pour ce format. 
            <a v-if="filePJPreview" 
            :href="filePJPreview" 
            :download="nomFichierPJ">Télécharger le fichier</a>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>

    <v-dialog v-model="dialogDateValidation" max-width="360">
      <v-card>
        <v-card-title>Choisir la date de réalisation</v-card-title>
        <v-card-text class="d-flex justify-center">
          <v-date-picker
            v-model="dateValidationSelectionnee"
            color="success"
            show-adjacent-months
            locale="fr-FR"
            :min="dateValidationMin"
            @dblclick="confirmerValidationEtape"
          />
          <component :is="'style'" v-if="deadlineCss">{{ deadlineCss }}</component>
            <v-if></v-if>
        </v-card-text>
        <div v-if="dateSelectionHorsDeadline" class="text-warning d-flex align-center ga-2 px-4 pb-2" role="status">
          <v-icon color="warning" icon="mdi-alert" />
          <span>La date choisie dépasse la date prévue : {{ formatDate(dateValidationMax) }}.</span>
        </div>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialogDateValidation = false">Annuler</v-btn>
          <v-btn
            color="success"
            variant="flat"
            :loading="typeEtapeAValider === 'prepa' ? loadingActionPrepa : loadingActionReal"
            @click="confirmerValidationEtape"
          >
            Confirmer
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

  </v-card>
</template>



<style>
.detail-maintenance-card {
  height: 680px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ===== Card Header ===== */
.detail-maintenance-card .custom-card-dm {
  background-color: #f7faf7;
  padding: 10px 18px;
  border-bottom: 1px solid #e0e0e0;
}

.detail-maintenance-card .title-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.detail-maintenance-card .title-left {
  display: flex;
  align-items: center;
  gap: 4px;
}

.detail-maintenance-card .title-text {
  font-size: 16px;
  color: #333;
}

.detail-maintenance-card .maint-code {
  color: #0f621e;
  font-weight: 700;
}

.detail-maintenance-card .maint-date {
  font-size: 13px;
  color: #666;
  font-weight: 400;
}

/* ===== Info Cards ===== */
.detail-maintenance-card .info-principale-cards {
  margin-bottom: 4px;
  margin-top: 4px;
}

.detail-maintenance-card .info-card {
  padding: 8px 12px;
  background-color: #edededf2;
  border-radius: 20px;
  border: 1px solid #e8e8e8;
  min-height: 90px;
}

.detail-maintenance-card .card-title {
  font-size: 11px;
  margin-top: 5px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #084715;
  padding: 0 0 4px 0;
}

.detail-maintenance-card .info-row {
  display: flex;
  border-radius: 35px;
  gap: 6px;
}

.detail-maintenance-card .readonly-field {
  cursor: not-allowed;
  background-color: #f9f9f9;
  pointer-events: none;
  user-select: none;
}

.detail-maintenance-card .readonly-field :deep(.v-field__input) {
  font-size: 12.5px;
  font-weight: 600;
  padding-top: 4px;
  padding-bottom: 4px;
}

.detail-maintenance-card .readonly-field :deep(.v-label) {
  font-size: 11px;
}

/* ===== Toolbar / Tabs permanents sans défilement ===== */
.detail-maintenance-card .tabs-toolbar {
  overflow: visible !important;
}

.detail-maintenance-card .custom-tabs {
  width: 100% !important;
  max-width: 100% !important;
}

.detail-maintenance-card .custom-tabs :deep(.v-slide-group__container) {
  overflow: visible !important;
  contain: none !important;
}

.detail-maintenance-card .custom-tabs :deep(.v-slide-group__content) {
  display: flex !important;
  width: 100% !important;
}

.detail-maintenance-card .custom-tabs :deep(.v-slide-group__prev),
.detail-maintenance-card .custom-tabs :deep(.v-slide-group__next) {
  display: none !important;
}

.detail-maintenance-card .custom-tabs .tab-item {
  flex: 1 1 0 !important;
  min-width: 0 !important;
  max-width: none !important;
  padding: 0 12px !important;
  color: #3a5a3d !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  white-space: nowrap !important;
  transition: background-color 0.18s ease, color 0.18s ease !important;
}

.detail-maintenance-card .custom-tabs .tab-item:hover {
  background-color: rgba(11, 59, 23, 0.07) !important;
  color: #0b3b17 !important;
}

.detail-maintenance-card .custom-tabs .tab-item.v-tab--selected {
  background-color: #b6d8b3 !important;
  color: #0b3b17 !important;
  font-weight: 700 !important;
}

.detail-maintenance-card .custom-tabs .tab-item .v-tab__slider {
  height: 2.5px !important;
}

/* ===== Conteneur d'onglets à taille constante ===== */
.detail-maintenance-card .tab-content-card {
  height: 410px;
  min-height: 410px;
  max-height: 410px;
  overflow: hidden;
}

.detail-maintenance-card .tab-content-body {
  height: 410px;
  min-height: 410px;
  max-height: 410px;
  overflow-y: auto;
}

/* ===== Tableau d'étapes (vrai tableau ERP propre) ===== */
.detail-maintenance-card .tab1 {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-maintenance-card .tableau-maint-wrapper .v-data-table .v-table__wrapper table th,
.detail-maintenance-card .tableau-maint-wrapper .v-data-table .v-table__wrapper table td {
  width: auto !important;
  max-width: none !important;
  min-width: 0 !important;
}

.detail-maintenance-card .custom-table1 {
  border-radius: 6px;
  font-size: 13px;
  overflow: hidden;
  white-space: nowrap;
  border: 1px solid #e0e0e0;
}

/* Header des tableaux d'étape - Vert Maintenance garanti contre tout style externe */
.detail-maintenance-card .maint-table .v-table__wrapper > table > thead > tr,
.detail-maintenance-card .maint-table .v-table__wrapper > table > thead > tr:hover,
.detail-maintenance-card .maint-table .v-table__wrapper > table > thead > tr > th,
.detail-maintenance-card .maint-table .v-table__wrapper > table > thead > tr:hover > th,
.detail-maintenance-card .table-header {
  background: #0e4934fb !important;
  background-color: #0e4934fb !important;
  background-image: none !important;
  color: white !important;
  font-weight: 600 !important;
  text-transform: uppercase !important;
  padding: 9px 12px !important;
  font-size: 12px !important;
  text-align: left !important;
  border-right: 1px solid rgba(255, 255, 255, 0.15) !important;
}

.detail-maintenance-card .v-data-table.custom-table1 .v-table__wrapper table th,
.detail-maintenance-card .v-data-table.custom-table1 .v-table__wrapper table td {
  border-right: 1px solid #e8e8e8;
  border-bottom: 1px solid #e8e8e8;
  padding: 8px 12px;
}

.detail-maintenance-card .v-data-table.custom-table1 tbody tr:hover {
  background-color: #f7faf7 !important;
}

/* Ligne d'étape terminée / réalisée : mise en valeur douce façon hover / complétée */
.detail-maintenance-card .v-data-table.custom-table1 tbody tr.row-realisee,
.detail-maintenance-card .v-data-table.custom-table1 tbody tr.row-realisee > td {
  background-color: #f0f8f0 !important;
}

.detail-maintenance-card .v-data-table.custom-table1 tbody tr.row-realisee:hover,
.detail-maintenance-card .v-data-table.custom-table1 tbody tr.row-realisee:hover > td {
  background-color: #e2f2e2 !important;
}

.detail-maintenance-card .summary-line {
  background-color: #f4f8f3;
  border: 1px solid #d7ead5;
  border-radius: 3px;
  font-size: 12.5px;
  font-weight: 600;
  color: #2e7d32;
  padding: 6px 12px;
  text-align: left;
}

.detail-maintenance-card .closure-control {
  width: 210px;
  min-width: 210px;
  height: 36px;
  justify-content: center;
}

.detail-maintenance-card .cell-with-button {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.technical-step-label {
  display: flex;
  align-items: flex-start;
}

.technical-step-pin {
  display: inline-block;
  width: 8px;
  height: 8px;
  flex: 0 0 8px;
  margin: 2px 3px 0 0;
  border-radius: 50%;
  background: #ff8a00;
  box-shadow: 0 0 0 2px rgba(255, 138, 0, 0.16), 0 0 8px rgba(255, 138, 0, 0.8);
  animation: technical-pin-glow 1.8s ease-in-out infinite;
  vertical-align: top;
}

@keyframes technical-pin-glow {
  50% {
    box-shadow: 0 0 0 4px rgba(255, 138, 0, 0.1), 0 0 11px rgba(255, 138, 0, 0.95);
  }
}

.detail-maintenance-card .tb-date-btn {
  font-weight: 600;
  letter-spacing: 0.3px;
  text-transform: none;
  min-width: 10px;
  min-height : 25px;
  padding: 0 18px;
}

.deadline-date {
  border-radius: 50% !important;
  background: transparent !important;
  box-shadow: inset 0 0 0 1.5px rgb(var(--v-theme-warning)) !important;
  color: rgb(var(--v-theme-warning)) !important;
}

/* ===== Inputs intégrés directement dans les lignes du tableau REAL ===== */
.detail-maintenance-card .table-inline-input {
  min-width: 90px;
}

.detail-maintenance-card .table-inline-input :deep(.v-field__input) {
  font-size: 14px !important;
  padding-top: 2px !important;
  padding-bottom: 2px !important;
  min-height: 26px !important;
  height: 26px !important;
}

.detail-maintenance-card .table-inline-input :deep(.v-field) {
  padding-left: 0 !important;
  padding-right: 0 !important;
}

.detail-maintenance-card .exect-checkbox {
  display: inline-flex;
}

.detail-maintenance-card .exect-checkbox .v-selection-control {
  min-height: 26px !important;
}

.detail-maintenance-card .exect-checkbox .v-label {
  font-size: 12px !important;
  font-weight: 600 !important;
  opacity: 1 !important;
  padding-inline-start: 4px !important;
}

.detail-maintenance-card .exect-checkbox .v-selection-control--disabled .v-label {
  opacity: 0.45 !important;
}

.pj-preview-card {
  height: min(82vh, 820px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pj-preview-content {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.pj-preview-pdf {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 50vh;
  border: 0;
  border: 1px solid #e0e0e0;
  background: white;
}

.pj-preview-image-wrap {
  width: 100%;
  height: 100%;
  min-height: 50vh;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  background: #f5f5f5;
}

.pj-preview-image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
</style>

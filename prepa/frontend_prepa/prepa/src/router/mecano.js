import Maintenance from "@/views/mecano/maintenance.vue";
import listDemande from "@/views/mecano/listDemande.vue";
import listeMaintenance from "@/views/mecano/Maintenance/listeMaintenance.vue";

import useCheckSessionID from "@/composables/useCheckSessionID";
import EditDemande from "@/views/mecano/editDemande.vue";
// import Calendrier from "@/views/mecano/calendrier.vue";
import Calendrier from "@/views/mecano/calendrier/Calendrier.vue";
import FicheVoiture from "@/views/mecano/FicheVoiture/FicheVoiture.vue";
import TESTFICHE from "@/views/mecano/FicheVoiture/TESTFICHE.vue";
import TypeReparation from "@/views/mecano/TypeReparation.vue";

const { checkSessionID } = useCheckSessionID();

export default [
  {
    path: "/maintenance",
    name: "maintenance",
    component: Maintenance,
    beforeEnter: checkSessionID,

    children: [
      {
        path: "demandeList",
        name: "maintenance-demande",
        component: listDemande,
      },

      {
        path: "listMain",
        name: "maintenance-liste",
        component: listeMaintenance,
      },
      
      {
        path: "editDMD/:code",
        name: "formUpdt-demande",
        component: EditDemande,
      },
      {
        path: "calendar",
        name: "maintenance-calendar",
        component: Calendrier,
      },
      {
        path: "carsFile",
        name: "maintenance-cars-file",
        component: FicheVoiture,
      },
      {
        path: "testFiche",
        name: "maintenance-test-fiche",
        component: TESTFICHE,
      },
      {
        path: "typeReparation",
        name: "maintenance-reparation",
        component: TypeReparation,
      },


      {
        path: "",
                redirect: {
                    name: "maintenance-demande",
                },
              }
    ],
  },
];

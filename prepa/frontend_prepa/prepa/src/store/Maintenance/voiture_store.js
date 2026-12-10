import { defineStore } from "pinia";

import Config from "@/utils/config.js";
import axios from "@/utils/axiosConfig";
import useLogout from "@/composables/useLogout";


export const useVoitureStore = defineStore("voitureStore", {
    state: () => ({
       voiture :[],
        loading: false,
    }),

    actions: {

        async ficheVoitureRHTRA(){
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            
            this.loading = true;
            try {
                const etapeAseho = await axios.get(Config.SERVER_URL + "api/getFicheVoitures",
                    {
                      headers:{
                            "Authorization" : sessionId
                        }
                    }
                );
                if (Array.isArray(etapeAseho.data)) {
                    this.voiture = etapeAseho.data.map(
                        (vroum) => ({ ...vroum })
                    );
                    console.log("Voitures:" , this.voiture)
                } else if (
                    etapeAseho.data &&
                    Array.isArray(etapeAseho.data.target)
                ) {
                    this.voiture = etapeAseho.data.target.map(
                        (etapeAseho) => ({ ...etapeAseho })
                    );
                } else {
                    this.voiture = [];
                    console.log(
                        "Mande requeten'ise fa VIDE BASE"
                    );
                }
                return this.voiture;
            } catch (error) {
                console.error("Erreur de récuperation des ETAPES /calendrier : " , error);
                if (error?.response?.status === 401) {
                    await handleLogout();
                }
                return null;
            } finally {
                this.loading = false;
            }
        },
        
       
    }
});

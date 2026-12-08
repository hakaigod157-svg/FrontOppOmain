import { defineStore } from "pinia";

import Config from "@/utils/config.js";
import axios from "@/utils/axiosConfig";
import useLogout from "@/composables/useLogout";


export const useCalendarStore = defineStore("calendarStore", {
    state: () => ({
        enumerations: [],
        etapes: [],
        etapeEnCours: null,
        loading: false,
    }),

    actions: {

        async affichageCalendrier(){
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            
            this.loading = true;
            try {
                const etapeAseho = await axios.get(Config.SERVER_URL + "api/afficheCalendar",
                    {
                      headers:{
                            "Authorization" : sessionId
                        }
                    }
                );
                if (Array.isArray(etapeAseho.data)) {
                    this.etapes = etapeAseho.data.map(
                        (etpMapped) => ({ ...etpMapped })
                    );
                    console.log("Etapes:" , this.etapes)
                } else if (
                    etapeAseho.data &&
                    Array.isArray(etapeAseho.data.target)
                ) {
                    this.etapes = etapeAseho.data.target.map(
                        (etapeAseho) => ({ ...etapeAseho })
                    );
                } else {
                    this.etapes = [];
                    console.log(
                        "Mande requeten'ise fa VIDE BASE"
                    );
                }
                return this.etapes;
            } catch (error) {
                console.error("Erreur de récuperation des ETAPES /calendrier : " , error);
                if (error?.response?.status === 401) {
                    await handleLogout();
                }
                return null;
            }
        },
        
       
    }
});

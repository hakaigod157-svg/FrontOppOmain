import { defineStore } from "pinia";

import Config from "@/utils/config.js";
import axios from "@/utils/axiosConfig";
import useLogout from "@/composables/useLogout";

export const maintStore = defineStore("maintStore", {
    state: () => ({
        maintnces: [],
        voitMtnce : [],
        voitMtnceByVoiture: {},
        categorie : [],
        realisation : [],
        pjCheck : [],
        loading: false,
    }),

    actions: {
        async getMaintenances() {
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            this.loading = true;
            try {
                const response = await axios.get(
                    Config.SERVER_URL + "api/listMtnce",
                    {
                        headers: {
                            Authorization: sessionId
                        }
                    }
                );
                // console.log(
                //     "Ireto ny données hitako" , response.data
                // );
                if (Array.isArray(response.data)) {
                    this.maintnces = response.data.map(
                        (mtnce) => ({ ...mtnce })
                    );
                } else if (
                    response.data &&
                    Array.isArray(response.data.target)
                ) {
                    this.maintnces = response.data.target.map(
                        (mtnce) => ({ ...mtnce })
                    );
                } else {
                    this.maintnces = [];
                    console.log(
                        "vide be base de mtnce, tsy misy na 1 ary"
                    );
                }
            } catch (error) {
                console.error(
                    "Erreur lors du chargement des demandes :",
                    error
                );
                this.maintnces = [];
                if (error?.response?.status === 401 || error?.response?.status === 403) {
                    await handleLogout();
                }
            } finally {
                this.loading = false;
            }
        },

        async getVoitureMaintenance(voitNumero) {
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            const immatKey = String(voitNumero ?? "").trim().toUpperCase();
            this.loading = true;
            try {
                const response = await axios.get(
                    Config.SERVER_URL + "api/voitureMaint",
                    {
                        headers: {
                            Authorization: sessionId
                        },
                         params: {
                            VOIT_NUM: voitNumero
                        }
                    }
                );

                let list = [];
                if (Array.isArray(response.data)) {
                    list = response.data.map(
                        (voituremt) => ({ ...voituremt })
                    );
                } else if (
                    response.data &&
                    Array.isArray(response.data.target)
                ) {
                    list = response.data.target.map(
                        (voituremt) => ({ ...voituremt })
                    );
                } else {
                    console.log(
                        "vide be base de mtnce, tsy misy na 1 ary"
                    );
                }
                this.voitMtnce = list;
                if (immatKey) {
                    this.voitMtnceByVoiture = {
                        ...this.voitMtnceByVoiture,
                        [immatKey]: list,
                    };
                }
                return this.voitMtnce;
            } catch (error) {
                console.error(
                    "Erreur lors du chargement des demandes :",
                    error
                );
                this.voitMtnce = [];
                if (error?.response?.status === 401 || error?.response?.status === 403) {
                    await handleLogout();
                }
                return this.voitMtnce;
            } finally {
                this.loading = false;
            }
        },


        async getCategorieAction(){
          const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            this.loading = true;
            try {
                const gris = await axios.get(
                    Config.SERVER_URL + "api/catgris",
                    {
                        headers: {
                            Authorization : sessionId
                        }
                    }
                );
                const data = gris.data;

                const lignes = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.target)
                      ? data.target
                      : null;

                if (lignes) {
                    this.categorie = lignes.map(({ ordre, liste }) => ({
                        ordre,
                        liste: String(liste ?? "")
                            .replaceAll(".", ",")
                            .split(",")
                            .map((n) => Number(n.trim()))
                            .filter((n) => !Number.isNaN(n)),
                            
                    }));
                    console.log("CONVERTI", JSON.stringify(this.categorie));
                } else {
                    console.error("Format inattendu pour api/catgris :", data);
                    this.categorie = [];
                }
            } catch (error) {
                console.error(
                    "Erreur lors du chargement des demandes :",
                    error
                );
                this.categorie = [];
                if (error?.response?.status === 401 || error?.response?.status === 403) {
                    await handleLogout();
                }
            } finally {
                this.loading = false;
            }
        },

        async getCategorieActionFLTRD(ordre){
          const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            this.loading = true;
            try {
                const gris = await axios.get(
                    Config.SERVER_URL + "api/catAct",
                    {
                        headers: {
                            Authorization : sessionId
                        },
                        params: {
                            ORDRE: ordre
                        }
                    }
                );
                const data = gris.data;

                const lignes = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.target)
                      ? data.target
                      : null;

                if (lignes) {
                    this.categorie = lignes.map(({ ordre, liste }) => ({
                        ordre,
                        liste: String(liste ?? "")
                            .replaceAll(".", ",")
                            .split(",")
                            .map((n) => Number(n.trim()))
                            .filter((n) => !Number.isNaN(n)),
                            
                    }));
                    console.log("CONVERTI", JSON.stringify(this.categorie));
                } else {
                    console.error("Format inattendu pour api/catgris :", data);
                    this.categorie = [];
                }
            } catch (error) {
                console.error(
                    "Erreur lors du chargement des demandes :",
                    error
                );
                this.categorie = [];
                if (error?.response?.status === 401 || error?.response?.status === 403) {
                    await handleLogout();
                }
            } finally {
                this.loading = false;
            }
        },

        async ListeEtapeReal(classification){
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
          
            this.loading = true;
            try { 
                const response = await axios.get(
                    Config.SERVER_URL + "api/getRealisation",
                    {
                        headers: {
                            Authorization: sessionId
                        },
                        params: {
                            MAINT_CLASSIFICATION: classification
                        }
                    }
                );
          
              
                if (Array.isArray(response.data)) {
                    this.realisation = response.data.map((etape) =>
                        typeof etape === "string" ? etape : { ...etape }
                    );
                } else if (
                    response.data &&
                    Array.isArray(response.data.target)
                ) {
                    this.realisation = response.data.target.map((etape) =>
                        typeof etape === "string" ? etape : { ...etape }
                    );
                } else {
                    this.realisation = [];
                    console.log(
                        "vide be base de mtnce, tsy misy na 1 ary"
                    );
                }
                return this.realisation;
            } catch (error) {
                console.error(
                    "Erreur lors du chargement des demandes :",
                    error
                );
                this.realisation = [];
                await handleLogout();
                return this.realisation;
            } finally {
                this.loading = false;
            }   
        }, 
        
        
        async PJChecker(etape){
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            this.loading = true;
            try {
                const response = await axios.get(
                    Config.SERVER_URL + "api/pjCheck",
                    {
                        headers: {
                            Authorization: sessionId
                        },
                        params: {
                            CODE: etape
                        }
                    }
                );
                this.pjCheck = response.data;
                return response.data;
            } catch (error) {
                console.error(
                    "Erreur lors de la requête APi fa tsy voavaly :",
                    error
                );
                this.pjCheck = [];
                if (error?.response?.status === 401 || error?.response?.status === 403) {
                    await handleLogout();
                }
                return this.pjCheck;
            } finally {
                this.loading = false;
            }
        }   
    }
});

import { defineStore } from "pinia";

import Config from "@/utils/config.js";
import axios from "@/utils/axiosConfig";
import useLogout from "@/composables/useLogout";


const IMAGE_SIGNATURES = [
    ["image/jpeg", [0xff, 0xd8, 0xff]],
    ["image/png", [0x89, 0x50, 0x4e, 0x47]],
    ["image/webp", [0x52, 0x49, 0x46, 0x46]],
    ["image/gif", [0x47, 0x49, 0x46, 0x38]],
    ["image/bmp", [0x42, 0x4d]],
];

const base64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const hexToBytes = (hex) => Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16));

/**
 * Même principe que decodeFiche dans DetailMaintenance.vue :
 * accepte data URL, hexadécimal, base64 ou tableau d'octets ; renvoie une Blob URL.
 */
const decodeImageToBlobUrl = (data) => {
    if (!data) return null;

    let bytes;
    let mime = null;

    if (Array.isArray(data) || data instanceof Uint8Array) {
        if (!data.length) return null;
        bytes = Uint8Array.from(data, (b) => b & 0xff);
    } else if (typeof data === "string") {
        const s = data.trim();
        if (!s) return null;

        if (s.startsWith("blob:") || /^https?:\/\//i.test(s) || (!s.startsWith("/9j/") && /^\/(img|assets|media|static)\//i.test(s))) {
            return s;
        }
        if (s.startsWith("data:")) {
            const match = s.match(/^data:(.*?);base64,(.*)$/);
            if (!match) return null;
            mime = match[1];
            bytes = base64ToBytes(match[2].replace(/\s+/g, ""));
        } else {
            const hex = s.replace(/^(0x|0X|\\x)/, "").replace(/\s+/g, "");
            if (hex.length >= 8 && hex.length % 2 === 0 && /^[0-9A-Fa-f]+$/.test(hex)) {
                bytes = hexToBytes(hex);
            } else {
                const b64 = s.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
                bytes = base64ToBytes(b64);
            }
        }
    } else {
        return null;
    }

    mime ??= IMAGE_SIGNATURES.find(([, sig]) => sig.every((b, i) => bytes[i] === b))?.[0] ?? "image/jpeg";
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
};

const toEtatInt = (vehicule) => {
    if (vehicule?.ETAT !== undefined && vehicule?.ETAT !== null && vehicule?.ETAT !== "") {
        return Number(vehicule.ETAT);
    }
    const statut = String(vehicule?.statut ?? "").trim().toLowerCase();
    if (statut === "inactif" || statut === "0") {
        return 0;
    }
    return 1;
};

const buildVoitureFormData = async (vehicule = {}) => {
    const formData = new FormData();
    const immatriculation = String(
        vehicule.IMMATRICULATION ?? vehicule.voiture_IMMAT ?? ""
    )
        .trim()
        .toUpperCase();
    const marque = String(vehicule.MARQUE ?? vehicule.voiture_MARQUE ?? "")
        .trim()
        .toUpperCase();
    const modele = String(vehicule.MODELE ?? vehicule.voiture_MODELE ?? "").trim();
    const beneficiaire = String(
        vehicule.BENEFICIAIRE ?? vehicule.beneficiaire ?? ""
    ).trim();
    const annee = vehicule.ANNEE ?? vehicule.voiture_ANNEE;
    const km = vehicule.KM ?? vehicule.voiture_KM ?? 0;
    const etat = toEtatInt(vehicule);

    formData.append("IMMATRICULATION", immatriculation);
    formData.append("MARQUE", marque);
    formData.append("ANNEE", annee !== null && annee !== undefined ? String(Number(annee)) : "");
    formData.append("MODELE", modele);
    formData.append("BENEFICIAIRE", beneficiaire);
    formData.append("KM", km !== null && km !== undefined && km !== "" ? String(Number(km)) : "0");
    formData.append("ETAT", String(etat));

    const file = vehicule.imageFile ?? (vehicule.IMAGE instanceof Blob ? vehicule.IMAGE : null);
    if (file instanceof Blob) {
        const octets = await file.arrayBuffer();
        const fichierOctets = new Blob([octets], {
            type: "application/octet-stream",
        });
        formData.append("IMAGE", fichierOctets, file.name || "vehicule.jpg");
    }

    return formData;
};

export const useVoitureStore = defineStore("voitureStore", {
    state: () => ({
       voiture :[],
        images: {},
        loading: false,
        saving: false,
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

        async fetchVoitureImage(immatriculation, { force = false } = {}) {
            const immat = String(immatriculation ?? "").trim().toUpperCase();
            if (!immat) return null;

            if (!force && Object.prototype.hasOwnProperty.call(this.images, immat)) {
                return this.images[immat] || null;
            }

            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();

            try {
                const response = await axios.get(
                    Config.SERVER_URL + "api/getVoitureImage",
                    {
                        params: { IMMATRICULATION: immat },
                        headers: { Authorization: sessionId },
                    }
                );

                const oldUrl = this.images[immat];
                if (typeof oldUrl === "string" && oldUrl.startsWith("blob:")) {
                    URL.revokeObjectURL(oldUrl);
                }

                const blobUrl = decodeImageToBlobUrl(response.data);
                this.images = { ...this.images, [immat]: blobUrl || "" };
                return blobUrl;
            } catch (error) {
                if (error?.response?.status === 401) {
                    await handleLogout();
                } else if (error?.response?.status !== 404) {
                    console.error(`[fetchVoitureImage] Erreur pour ${immat} :`, error);
                }
                this.images = { ...this.images, [immat]: "" };
                return null;
            }
        },

        async saveVoiture(endpoint, method, vehicule) {
            const sessionId = localStorage.getItem("sessionId");
            const { handleLogout } = useLogout();
            const formData = await buildVoitureFormData(vehicule);
            const immat = String(
                vehicule?.IMMATRICULATION ?? vehicule?.voiture_IMMAT ?? ""
            )
                .trim()
                .toUpperCase();

            this.saving = true;
            try {
                const response = await axios({
                    method,
                    url: Config.SERVER_URL + endpoint,
                    data: formData,
                    headers: {
                        Authorization: sessionId,
                    },
                });
                await this.ficheVoitureRHTRA();
                if (immat && vehicule?.imageFile instanceof Blob) {
                    await this.fetchVoitureImage(immat, { force: true });
                }
                return response.data;
            } catch (error) {
                console.error(`Erreur lors de l'enregistrement du véhicule (${endpoint}) :`, error);
                if (error?.response?.status === 401) {
                    await handleLogout();
                }
                throw error;
            } finally {
                this.saving = false;
            }
        },

        async ajouterVoiture(vehicule) {
            return this.saveVoiture("api/addFicheVoiture", "post", vehicule);
        },

        async modifierVoiture(vehicule) {
            return this.saveVoiture("api/updateFicheVoiture", "put", vehicule);
        },
        
       
    }
});

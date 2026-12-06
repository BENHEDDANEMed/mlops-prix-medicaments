import { motion } from "framer-motion";
import { useState } from "react";
import { FileCode2, Gauge, ShieldCheck, Sparkles, TriangleAlert, Variable } from "lucide-react";
import { ActionEnTete, Carte, DonneesAbsentes, EnTete } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { nomVariable } from "../format.js";

// Libelles lisibles des reglages de params.yaml (les valeurs viennent toutes du fichier exporte)
const SECTIONS = {
  qualite: { titre: "Règle de promotion", icone: ShieldCheck, classe: "carte-citron",
    aide: "Un modèle n'est promu @production que s'il respecte cette règle (promouvoir.py, Prefect, CI).",
    libelles: { metrique: "Métrique", r2_min: "R² minimum", battre_reference: "Battre la référence (MAE)" } },
  anomalies: { titre: "Prix anormaux", icone: TriangleAlert, classe: "carte",
    aide: "Seuils des deux méthodes de détection (T11 équivalents, T12 modèle).",
    libelles: { min_equivalents: "Équivalents minimum", seuil_equivalents: "Seuil équivalents (×)",
      seuil_modele: "Seuil modèle (×)", plis_cv: "Plis de validation croisée" } },
  automl: { titre: "AutoML (FLAML)", icone: Sparkles, classe: "carte",
    aide: "Budgets de temps comparés pour l'apprentissage automatique.",
    libelles: { budgets: "Budgets (s)", metrique: "Métrique optimisée", budget_ci: "Budget en CI (s)" } },
  explication: { titre: "Explications", icone: Gauge, classe: "carte",
    aide: "Réglages de SHAP et de la stabilité LIME.",
    libelles: { fond: "Fond SHAP", n_global: "Médicaments (importance globale)", n_anomalies: "Prix anormaux expliqués",
      graines_lime: "Graines LIME" } },
  preparation: { titre: "Préparation", icone: FileCode2, classe: "carte",
    aide: "Découpage apprentissage / test (T4).",
    libelles: { taille_test: "Part du test", graine: "Graine", complet: "Fichier complet", train: "Apprentissage", test: "Test" } },
};

// Repartition des taches du dossier de projet (section planning) ; les taches communes sont a part
export const EQUIPE = [
  { nom: "Mohamed Benheddane", initiales: "MB", role: "Pipeline, automatisation et déploiement", ton: "bg-encre text-citron",
    taches: [["T1", "Dépôt, structure et CI minimale"], ["T5", "Pipeline DVC"], ["T17", "API FastAPI"], ["T19", "Image Docker du service"],
      ["T10", "Règle de qualité et CI"], ["T20", "Kubernetes avec kind"], ["T16", "Workflow Prefect"], ["T21", "Vrai modèle et démo"]] },
  { nom: "Yassir Drissi", initiales: "YD", role: "Modèles et explicabilité", ton: "bg-[#ffd29c] text-encre",
    taches: [["T3", "Formats communs (contrat)"], ["T7", "Référence, forêt, lisible"], ["T8", "AutoML FLAML"], ["T9", "Évaluation et registre"],
      ["T12", "Prix anormaux : modèle"], ["T13", "Explications SHAP"], ["T14", "LIME et phrase"]] },
  { nom: "Zineb Baqloul", initiales: "ZB", role: "Données, exploration et interface", ton: "bg-citron text-encre",
    taches: [["T2", "Import DVC et inspection"], ["T4", "Préparation des données"], ["T6", "Exploration Orange"], ["T11", "Prix anormaux : équivalents"],
      ["T15", "Model Card"], ["T18", "Interface web"]] },
];
const COMMUNES = [["T22", "Diapositives", "les trois"], ["T23", "Vidéo de secours", "Zineb et Yassir"]];

function Equipe() {
  const [qui, setQui] = useState("tous");
  const total = EQUIPE.reduce((n, e) => n + e.taches.length, 0) + COMMUNES.length;
  const membres = EQUIPE.filter((e) => qui === "tous" || e.initiales === qui);
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Carte index={0} className="carte xl:col-span-2">
        <EnTete titre="Équipe du projet" sousTitre={`${EQUIPE.length} membres · ${total} tâches dans le dossier`} />
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par membre">
          {[["tous", `Tout le monde ${EQUIPE.length}`], ...EQUIPE.map((e) => [e.initiales, `${e.nom.split(" ")[0]} ${e.taches.length}`])].map(([v, t]) => (
            <button key={v} onClick={() => setQui(v)} aria-pressed={qui === v}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${qui === v ? "bg-encre text-white" : "bg-white/60 text-gris hover:bg-white"}`}>{t}</button>
          ))}
        </div>
        <table className="w-full text-left text-sm">
          <thead className="text-[0.66rem] tracking-wide text-gris uppercase">
            <tr><th className="py-2 font-medium">Membre</th><th className="py-2 font-medium">Rôle</th><th className="py-2 font-medium">Tâches</th></tr>
          </thead>
          <tbody>
            {membres.map((e, i) => (
              <motion.tr key={e.nom} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.07 }}
                className="border-t border-encre/[0.06] align-top">
                <td className="py-3 pr-3">
                  <span className="flex items-center gap-2.5">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ${e.ton}`}>{e.initiales}</span>
                    <span className="font-semibold">{e.nom}{e.initiales === "ZB" && <span className="puce puce-citron ml-2 !py-0 !text-[0.6rem]">vous</span>}</span>
                  </span>
                </td>
                <td className="py-3 pr-3"><span className="puce">{e.role}</span></td>
                <td className="py-3">
                  <span className="flex flex-wrap gap-1">
                    {e.taches.map(([t, nom]) => <span key={t} title={nom} className="puce !bg-white/70 !text-[0.66rem]"><b>{t}</b> {nom}</span>)}
                  </span>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </Carte>
      <Carte index={1} className="carte">
        <EnTete titre="Répartition" sousTitre="Tâches par membre (dossier de projet)" />
        <div className="flex h-2.5 overflow-hidden rounded-full">
          {EQUIPE.map((e, i) => (
            <motion.span key={e.nom} className={e.ton.split(" ")[0]} initial={{ width: 0 }}
              animate={{ width: `${(e.taches.length / total) * 100}%` }} transition={{ duration: 0.8, delay: 0.3 + i * 0.1 }} />
          ))}
        </div>
        <ul className="mt-3 grid gap-1.5 text-xs">
          {EQUIPE.map((e) => (
            <li key={e.nom} className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${e.ton.split(" ")[0]}`} />{e.nom.split(" ")[0]}<b className="ml-auto">{e.taches.length}</b>
            </li>
          ))}
        </ul>
        <p className="mt-4 mb-2 text-xs font-semibold">Tâches communes</p>
        <ul className="grid gap-1.5">
          {COMMUNES.map(([t, nom, qui2]) => (
            <li key={t} className="rounded-xl bg-white/55 px-3 py-2 text-xs"><b>{t}</b> {nom}<span className="block text-gris">{qui2}</span></li>
          ))}
        </ul>
      </Carte>
    </div>
  );
}

function Valeur({ v }) {
  if (Array.isArray(v)) return <span className="flex flex-wrap justify-end gap-1">{v.map((x) => <span key={String(x)} className="puce">{String(x)}</span>)}</span>;
  if (typeof v === "boolean") return <span className={`puce ${v ? "puce-citron" : ""}`}>{v ? "oui" : "non"}</span>;
  if (v === null) return <span className="text-gris">aucune</span>;
  return <code className="rounded-md bg-encre/[0.06] px-1.5 py-0.5 text-[0.78rem]">{String(v)}</code>;
}

function Lignes({ objet, libelles = {} }) {
  return (
    <dl className="grid gap-1.5">
      {Object.entries(objet).map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 rounded-xl bg-white/50 px-3 py-2 text-sm">
          <dt className="text-encre/70">{libelles[k] ?? k}</dt>
          <dd className="text-right">{v && typeof v === "object" && !Array.isArray(v) ? <Lignes objet={v} /> : <Valeur v={v} />}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Parametres() {
  const { etat, tableau } = useDonnees();
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  const p = tableau?.parametres;
  if (!p) return <DonneesAbsentes />;
  const v = p.variables ?? {};
  const modeles = Object.entries(p.modeles ?? {}).filter(([, x]) => x && typeof x === "object");

  return (
    <div className="grid gap-5">
      <ActionEnTete>
        <a className="bouton bouton-clair py-2 text-xs" href="https://github.com/BENHEDDANEMed/mlops-prix-medicaments/blob/main/params.yaml"
          target="_blank" rel="noreferrer"><FileCode2 className="size-3.5" />Ouvrir params.yaml</a>
      </ActionEnTete>
      <Equipe />
      <Carte index={2} className="carte">
        <EnTete titre={<span className="flex items-center gap-2"><Variable className="size-4" />Contrat des variables (T3)</span>}
          sousTitre={`Cible : ${v.cible} · le modèle, l'API et l'interface utilisent ces mêmes noms`}
          droite={<span className="puce">params.yaml</span>} />
        <div className="grid gap-4 md:grid-cols-3">
          {[["Catégorielles", v.categorielles, "puce-sombre"], ["Numériques", v.numeriques, "puce-citron"],
            ["Interdites (fuite de données)", v.interdites, "puce-orange"]].map(([titre, liste, ton]) => (
            <div key={titre}>
              <p className="mb-2 text-xs font-semibold text-gris">{titre}</p>
              <div className="flex flex-wrap gap-1.5">
                {(liste ?? []).map((x) => <span key={x} className={`puce ${ton}`}>{nomVariable(x)} <span className="opacity-60">{x}</span></span>)}
              </div>
            </div>
          ))}
        </div>
      </Carte>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {Object.entries(SECTIONS).filter(([cle]) => p[cle]).map(([cle, s], i) => (
          <Carte key={cle} index={i + 3} className={s.classe}>
            <EnTete titre={<span className="flex items-center gap-2"><s.icone className="size-4" />{s.titre}</span>} sousTitre={s.aide} />
            <Lignes objet={p[cle]} libelles={s.libelles} />
          </Carte>
        ))}
        <Carte index={9} className="carte">
          <EnTete titre="Modèles entraînés" sousTitre="Hyperparamètres de entrainer.py" />
          <div className="grid gap-3">
            {modeles.map(([nom, reglages]) => (
              <div key={nom}>
                <p className="mb-1.5 text-xs font-semibold capitalize">{nom}</p>
                <Lignes objet={reglages} />
              </div>
            ))}
          </div>
        </Carte>
      </div>
      <p className="text-xs text-gris">Lecture seule : pour changer un réglage, modifiez <code>params.yaml</code> puis relancez <code>dvc repro</code>.</p>
    </div>
  );
}

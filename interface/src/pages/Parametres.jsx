import { FileCode2, Gauge, ShieldCheck, Sparkles, TriangleAlert, Variable } from "lucide-react";
import { Carte, DonneesAbsentes, EnTete } from "../composants/ui.jsx";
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
      <Carte index={0} className="carte">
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
          <Carte key={cle} index={i + 1} className={s.classe}>
            <EnTete titre={<span className="flex items-center gap-2"><s.icone className="size-4" />{s.titre}</span>} sousTitre={s.aide} />
            <Lignes objet={p[cle]} libelles={s.libelles} />
          </Carte>
        ))}
        <Carte index={7} className="carte">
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

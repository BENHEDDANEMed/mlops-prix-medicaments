import { motion } from "framer-motion";
import { ArrowDown, Boxes, CircleCheck, CircleX, Crown, FileText, Scale, Sparkles, Target, Timer, TriangleAlert } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ActionEnTete, Anneau, Carte, DonneesAbsentes, EnTete, InfoBulle, Kpi } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre, nomModele, nomVariable } from "../format.js";

const DESCRIPTIONS = {
  inspecter: "Contrôle du fichier CNOPS brut", preparer: "Nettoyage, dosage, découpage 80 / 20",
  entrainer: "Référence, forêt aléatoire, Ridge", automl: "FLAML à plusieurs budgets",
  evaluer: "Comparaison et registre MLflow", anomalies: "Prix anormaux par équivalents",
  anomalies_modele: "Prix anormaux par le modèle", expliquer: "SHAP et importance par permutation",
  verifier_explications: "Stabilité LIME contre SHAP",
};

export const r2Log = (m) => m?.r2_log ?? null;

/** Le modele passe-t-il la regle de promotion de params.yaml ? */
export function passeRegle(m, reference, qualite) {
  if (!m || r2Log(m) === null) return false;
  const r2Ok = r2Log(m) >= qualite.r2_min;
  const maeOk = !qualite.battre_reference || !reference || m.mae < reference.mae;
  return r2Ok && maeOk;
}

/** Objectifs qualite affiches en anneaux (cartes « Goals » de la video). */
export function construireObjectifs(m, q, lime) {
  const r2 = r2Log(m.candidat) ?? 0;
  const gain = m.reference?.mae ? 1 - m.candidat.mae / m.reference.mae : 0;
  const nbVar = lime ? Object.keys(lime.variables).length : 0;
  const objectifs = [
    { titre: "R² sur log(PPV)", icone: Target, aide: `Objectif : au moins ${q.r2_min} (params.yaml)`, ok: r2 >= q.r2_min,
      part: r2, affiche: `${Math.round(r2 * 100)} %`, unite: "R² log",
      lignes: [["Actuel", nombre(r2, 3)], ["Objectif", `≥ ${q.r2_min}`]] },
    { titre: "Erreur sous la référence", icone: Scale, aide: "La MAE doit être plus faible que la médiane par molécule et forme",
      ok: gain > 0, part: 1 - gain, affiche: `${Math.round((1 - gain) * 100)} %`, unite: "de la référence",
      lignes: [["Modèle", dh(m.candidat.mae, 0)], ["Référence", dh(m.reference?.mae, 0)], ["Gain", `−${nombre(gain * 100, 1)} %`]] },
  ];
  if (lime) {
    const part = lime.stables.length / nbVar;
    objectifs.push({ titre: "Explications stables", icone: Sparkles, aide: "Variables dont LIME garde le signe sur les 5 graines",
      ok: part >= 0.5, part, affiche: `${lime.stables.length}/${nbVar}`, unite: "stables",
      lignes: [["Stables", lime.stables.map(nomVariable).join(", ")], ["Instables", `${lime.instables.length}`]] });
  }
  return objectifs;
}

function Etape({ e, i, dernier }) {
  return (
    <motion.li initial={{ opacity: 0, x: -10, filter: "blur(4px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
      transition={{ delay: 0.15 + i * 0.06 }} className="relative pl-12">
      {!dernier && <span className="absolute top-9 bottom-[-0.5rem] left-[1.05rem] w-px bg-encre/15" aria-hidden />}
      <span className="absolute top-1.5 left-0 grid size-9 place-items-center rounded-xl bg-encre text-[0.72rem] font-bold text-citron">{i + 1}</span>
      <div className="rounded-2xl border border-white/80 bg-white/55 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{e.nom} <span className="font-normal text-gris">· {DESCRIPTIONS[e.nom] ?? ""}</span></p>
          <code className="rounded-md bg-encre/[0.06] px-1.5 py-0.5 text-[0.7rem]">{e.commande}</code>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {e.sorties.slice(0, 5).map((s) => <span key={s} className="puce !text-[0.66rem]">{s}</span>)}
          {e.sorties.length > 5 && <span className="puce !text-[0.66rem]">+{e.sorties.length - 5}</span>}
        </div>
      </div>
    </motion.li>
  );
}

export default function Pipeline() {
  const { etat, tableau } = useDonnees();
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  if (!tableau?.metriques) return <DonneesAbsentes />;
  const m = tableau.metriques;
  const q = tableau.qualite;
  const modeles = Object.entries(m.modeles ?? {})
    .map(([nom, x]) => ({ nom, ...x, ok: passeRegle(x, m.reference, q) }))
    .sort((a, b) => (r2Log(b) ?? -9) - (r2Log(a) ?? -9));
  const budgets = (tableau.budget_flaml ?? []).map((b) => ({ ...b, etiquette: `${b.budget_s} s` }));
  const etapes = tableau.pipeline ?? [];
  const objectifs = construireObjectifs(m, q, tableau.lime);

  return (
    <div className="grid gap-5">
      <ActionEnTete>
        <a className="bouton py-2 text-xs" href="https://github.com/BENHEDDANEMed/mlops-prix-medicaments/blob/main/MODEL_CARD.md"
          target="_blank" rel="noreferrer"><FileText className="size-3.5" />Model Card</a>
      </ActionEnTete>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi index={0} titre="Objectifs atteints" icone={CircleCheck} valeur={objectifs.filter((o) => o.ok).length}
          puce={`sur ${objectifs.length}`} pied="Règle de promotion de params.yaml" />
        <Kpi index={1} titre="À surveiller" icone={TriangleAlert} valeur={objectifs.filter((o) => !o.ok).length} tonPuce="orange"
          puce="suivi" pied="Objectifs non atteints" />
        <Kpi index={2} titre="Modèles comparés" icone={Boxes} valeur={modeles.length} puce={`${modeles.filter((x) => x.ok).length} passent`}
          pied="Référence, forêt, Ridge et FLAML" />
        <Kpi index={3} titre="Modèle en production" icone={Crown} texte={nomModele(m.meilleur)} puce={`v${m.version_registre}`}
          pied="Registre MLflow · alias @production" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {objectifs.map((o, i) => (
          <Carte key={o.titre} index={4 + i} className="carte">
            <EnTete titre={<span className="flex items-center gap-2"><span className={`grid size-7 place-items-center rounded-lg ${o.ok ? "bg-menthe text-[#3d5a00]" : "bg-[#fff0e2] text-[#a2470b]"}`}><o.icone className="size-3.5" /></span>{o.titre}</span>}
              sousTitre={o.aide} />
            <div className="flex items-center gap-5">
              <Anneau part={o.part} couleur={o.ok ? "#6f9a00" : "#ff8a4c"}>
                <span><span className="block text-xl font-semibold">{o.affiche}</span><span className="block text-[0.62rem] text-gris">{o.unite}</span></span>
              </Anneau>
              <dl className="grid gap-2 text-xs">
                {o.lignes.map(([k, v]) => (
                  <div key={k}><dt className="text-[0.66rem] tracking-wide text-gris uppercase">{k}</dt><dd className="text-base font-semibold">{v}</dd></div>
                ))}
                <dd><span className={`puce ${o.ok ? "puce-citron" : "puce-orange"}`}>{o.ok ? "atteint" : "à surveiller"}</span></dd>
              </dl>
            </div>
          </Carte>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Carte index={7} className="carte xl:col-span-3">
          <EnTete titre="Étapes DVC" sousTitre="dvc.yaml · relancées par dvc repro quand une entrée change"
            droite={<span className="puce">{etapes.length} étapes</span>} />
          <ol className="grid gap-3">
            {etapes.map((e, i) => <Etape key={e.nom} e={e} i={i} dernier={i === etapes.length - 1} />)}
          </ol>
          <p className="mt-4 flex items-center gap-2 text-xs text-gris">
            <ArrowDown className="size-3.5" /> Ensuite : API FastAPI (T17) → image Docker → Kubernetes (T19), CI GitHub Actions (T10).
          </p>
        </Carte>

        <div className="grid content-start gap-4 xl:col-span-2">
          <Carte index={8} className="carte">
            <EnTete titre="Comparaison des modèles" sousTitre={`Règle : R² log ≥ ${q.r2_min}${q.battre_reference ? " et MAE < référence" : ""}`} />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[0.7rem] text-gris">
                    <th className="pb-2 font-medium">Modèle</th><th className="pb-2 text-right font-medium">R² log</th>
                    <th className="pb-2 text-right font-medium">MAE</th><th className="pb-2 text-right font-medium">Règle</th>
                  </tr>
                </thead>
                <tbody>
                  {modeles.map((x) => (
                    <tr key={x.nom} className={`border-t border-encre/[0.06] ${x.nom === m.meilleur ? "font-semibold" : ""}`}>
                      <td className="py-2">{nomModele(x.nom)} {x.nom === m.meilleur && <span className="puce puce-citron ml-1 !py-0 !text-[0.6rem]">@prod</span>}</td>
                      <td className="py-2 text-right tabular-nums">{nombre(r2Log(x), 3)}</td>
                      <td className="py-2 text-right tabular-nums">{dh(x.mae, 0)}</td>
                      <td className="py-2 text-right">
                        {x.ok ? <CircleCheck className="ml-auto size-4 text-citron-fonce" aria-label="passe" />
                          : <CircleX className="ml-auto size-4 text-corail" aria-label="ne passe pas" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Carte>

          {budgets.length > 0 && (
            <Carte index={9} className="carte">
              <EnTete titre={<span className="flex items-center gap-2"><Timer className="size-4" />Budget FLAML</span>}
                sousTitre="MAE en DH selon le temps donné à l'AutoML" />
              <div className="h-44">
                <ResponsiveContainer>
                  <BarChart data={budgets} margin={{ left: -10, right: 4, top: 6 }}>
                    <XAxis dataKey="etiquette" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} domain={[0, "auto"]} />
                    <Tooltip cursor={{ fill: "rgba(17,19,17,0.05)" }} content={<InfoBulle rendu={(b) => (
                      <><b>{dh(b.mae, 0)}</b><span className="text-gris"> · {b.meilleur} · {nombre(b.duree_s, 0)} s</span></>)} />} />
                    <Bar dataKey="mae" radius={[8, 8, 2, 2]}>
                      {budgets.map((b, i) => <Cell key={b.budget_s} fill={i === budgets.length - 1 ? "#111311" : "#9fdc1c"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Carte>
          )}
        </div>
      </div>
    </div>
  );
}

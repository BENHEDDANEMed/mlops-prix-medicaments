import { motion } from "framer-motion";
import { CircleCheck, CircleHelp, Sigma } from "lucide-react";
import { useState } from "react";
import { Carte, DonneesAbsentes, EnTete } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre, nomVariable, signe } from "../format.js";

/** Cascade SHAP : prix moyen + effets = prix estime (chaque effet en DH). */
export function cascade(explication) {
  let courant = explication.prix_moyen_dh;
  return explication.contributions.map((c) => {
    const debut = courant;
    courant += c.effet_dh;
    return { ...c, debut, fin: courant };
  });
}

function Cascade({ explication }) {
  const pas = cascade(explication);
  const bornes = [explication.prix_moyen_dh, ...pas.map((p) => p.fin)];
  const min = Math.min(0, ...bornes), max = Math.max(...bornes);
  const x = (v) => ((v - min) / (max - min || 1)) * 100;
  return (
    <div className="grid gap-1.5">
      <Ligne etiquette="Prix moyen (fond SHAP)" valeur={dh(explication.prix_moyen_dh, 0)}>
        <span className="absolute inset-y-0 w-0.5 rounded bg-encre/50" style={{ left: `${x(explication.prix_moyen_dh)}%` }} />
      </Ligne>
      {pas.map((p, i) => {
        const g = x(Math.min(p.debut, p.fin)), l = Math.abs(x(p.fin) - x(p.debut));
        return (
          <Ligne key={p.variable} etiquette={<>{nomVariable(p.variable)} <span className="text-gris">= {p.valeur ?? "absent"}</span></>}
            valeur={<span className={p.effet_dh >= 0 ? "text-[#a2470b]" : "text-citron-fonce"}>{signe(p.effet_dh, 1)} DH</span>}>
            <motion.span className={`absolute inset-y-0.5 rounded-md ${p.effet_dh >= 0 ? "bg-corail" : "bg-[#9fdc1c]"}`}
              initial={{ left: `${g}%`, width: 0 }} animate={{ left: `${g}%`, width: `${Math.max(l, 0.6)}%` }}
              transition={{ duration: 0.5, delay: 0.2 + i * 0.06 }} />
          </Ligne>
        );
      })}
      <Ligne etiquette={<b>Prix estimé</b>} valeur={<b>{dh(explication.prix_estime_dh, 2)}</b>}>
        <span className="absolute inset-y-0 w-1 rounded bg-encre" style={{ left: `${x(explication.prix_estime_dh)}%` }} />
      </Ligne>
    </div>
  );
}

function Ligne({ etiquette, valeur, children }) {
  return (
    <div className="grid grid-cols-[minmax(0,13rem)_1fr_5.5rem] items-center gap-3 text-xs">
      <span className="truncate">{etiquette}</span>
      <span className="relative h-5 rounded-md bg-encre/[0.05]">{children}</span>
      <span className="text-right tabular-nums">{valeur}</span>
    </div>
  );
}

function Importance({ titre, valeurs, couleur, index, aide }) {
  const lignes = Object.entries(valeurs).sort((a, b) => b[1] - a[1]);
  const max = lignes[0]?.[1] || 1;
  return (
    <Carte index={index} className="carte">
      <EnTete titre={titre} sousTitre={aide} />
      <ul className="grid gap-2">
        {lignes.map(([v, n], i) => (
          <li key={v} className="grid grid-cols-[8rem_1fr_4.5rem] items-center gap-3 text-xs">
            <span className="truncate font-medium">{nomVariable(v)}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-encre/[0.06]">
              <motion.span className="block h-full rounded-full" style={{ background: i === 0 ? "#111311" : couleur }}
                initial={{ width: 0 }} animate={{ width: `${(n / max) * 100}%` }} transition={{ duration: 0.7, delay: 0.2 + i * 0.05 }} />
            </span>
            <span className="text-right tabular-nums">{nombre(n, 1)} DH</span>
          </li>
        ))}
      </ul>
    </Carte>
  );
}

export default function Explications() {
  const { etat, tableau } = useDonnees();
  const [choix, setChoix] = useState("fil_rouge");
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  const ex = tableau?.explications;
  if (!ex) return <DonneesAbsentes />;
  const lime = tableau.lime;
  const cas = [{ id: "fil_rouge", nom: "Paracétamol 500 mg (fil rouge)", e: ex.fil_rouge },
    ...(ex.prix_anormaux ?? []).map((e, i) => ({ id: `a${i}`, nom: e.nom, e }))];
  const actif = cas.find((c) => c.id === choix) ?? cas[0];

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <Importance index={0} titre="Importance SHAP" valeurs={ex.importance.shap_moyen_abs_dh} couleur="#9fdc1c"
          aide={`Effet moyen absolu sur le prix, en DH · modèle ${ex.modele}`} />
        <Importance index={1} titre="Importance par permutation" valeurs={ex.importance.permutation_hausse_mae_dh} couleur="#ffb36b"
          aide="Hausse de la MAE quand la variable est mélangée" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Carte index={2} className="carte xl:col-span-2">
          <EnTete titre={<span className="flex items-center gap-2"><Sigma className="size-4" />Pourquoi ce prix ?</span>}
            sousTitre="Prix moyen + somme des effets SHAP = prix estimé par le modèle" />
          <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Médicament expliqué">
            {cas.map((c) => (
              <button key={c.id} onClick={() => setChoix(c.id)} aria-pressed={actif.id === c.id}
                className={`relative rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  actif.id === c.id ? "text-encre" : "bg-white/50 text-gris hover:bg-white/80"}`}>
                {actif.id === c.id && <motion.span layoutId="cas-actif" className="absolute inset-0 rounded-full bg-citron" />}
                <span className="relative">{c.nom}</span>
              </button>
            ))}
          </div>
          <motion.div key={actif.id} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}>
            <Cascade explication={actif.e} />
            {actif.e.ppv_reel_dh !== undefined && (
              <p className="mt-3 rounded-xl bg-[#fff0e2] px-3 py-2 text-xs text-[#a2470b]">
                Prix réel {dh(actif.e.ppv_reel_dh, 0)}, soit × {nombre(actif.e.ppv_reel_dh / actif.e.prix_estime_dh, 1)} le prix estimé.
              </p>
            )}
          </motion.div>
          <p className="mt-3 flex gap-4 text-[0.7rem] text-gris">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#9fdc1c]" />baisse le prix</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-corail" />augmente le prix</span>
          </p>
        </Carte>

        {lime && (
          <Carte index={3} className="carte-sombre">
            <EnTete titre={<span className="text-white">Stabilité LIME</span>}
              sousTitre={<span className="text-white/50">{lime.graines.length} graines sur le fil rouge, comparées à SHAP</span>} />
            <ul className="grid gap-1.5">
              {Object.entries(lime.variables).map(([v, s], i) => (
                <motion.li key={v} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.05 }}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.05] px-3 py-2">
                  {s.stable ? <CircleCheck className="size-4 shrink-0 text-citron" aria-label="stable" />
                    : <CircleHelp className="size-4 shrink-0 text-orange" aria-label="instable" />}
                  <span className="min-w-0 flex-1 text-xs">
                    <span className="block font-semibold">{nomVariable(v)}</span>
                    <span className="block text-white/45">LIME {signe(s.moyenne_dh, 1)} ± {nombre(s.ecart_type_dh, 1)} · SHAP {signe(s.effet_shap_dh, 1)}</span>
                  </span>
                </motion.li>
              ))}
            </ul>
            <p className="mt-3 text-[0.7rem] text-white/45">
              {lime.stables.length} variables stables : même signe à chaque graine et écart-type faible.
            </p>
          </Carte>
        )}
      </div>
    </div>
  );
}

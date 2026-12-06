import { motion } from "framer-motion";
import { ArrowRight, CircleCheck, CircleHelp } from "lucide-react";
import { Link } from "react-router-dom";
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
  const [liste, setListe] = useState("tous");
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
        <Carte index={2} className="carte !p-0 xl:col-span-2">
          <div className="grid md:grid-cols-[17rem_1fr]">
            <div className="border-b border-encre/[0.07] p-4 md:border-r md:border-b-0">
              <div className="mb-3 flex gap-4 border-b border-encre/10 text-xs font-semibold" role="tablist">
                {[["tous", "Tous", cas.length], ["anormaux", "Prix anormaux", cas.length - 1]].map(([v, t, n]) => (
                  <button key={v} role="tab" aria-selected={liste === v} onClick={() => setListe(v)}
                    className={`relative pb-2 ${liste === v ? "text-encre" : "text-gris"}`}>
                    {t} <span className="ml-0.5 rounded-full bg-encre/[0.07] px-1.5 text-[0.62rem]">{n}</span>
                    {liste === v && <motion.span layoutId="onglet-cas" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-encre" />}
                  </button>
                ))}
              </div>
              <ul className="grid gap-1.5">
                {cas.filter((c) => liste === "tous" || c.id !== "fil_rouge").map((c) => {
                  const ratio = c.e.ppv_reel_dh ? c.e.ppv_reel_dh / c.e.prix_estime_dh : null;
                  return (
                    <li key={c.id}>
                      <button onClick={() => setChoix(c.id)} aria-pressed={actif.id === c.id}
                        className={`relative flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          actif.id === c.id ? "bg-white shadow-sm" : "hover:bg-white/50"}`}>
                        {actif.id === c.id && <span className="absolute top-3 bottom-3 left-0 w-1 rounded-full bg-citron-fonce" />}
                        <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-[0.65rem] font-bold ${
                          c.id === "fil_rouge" ? "bg-menthe text-[#3d5a00]" : "bg-[#fff0e2] text-[#a2470b]"}`}>{c.nom.slice(0, 2).toUpperCase()}</span>
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-[0.8rem] font-semibold">{c.nom}</span>
                          <span className="block truncate text-[0.68rem] text-gris">estimé {dh(c.e.prix_estime_dh, 0)}{c.e.ppv_reel_dh ? ` · réel ${dh(c.e.ppv_reel_dh, 0)}` : ""}</span>
                          <span className={`puce mt-1 !py-0 !text-[0.6rem] ${ratio ? "puce-orange" : "puce-citron"}`}>{ratio ? `× ${nombre(ratio, 1)}` : "fil rouge"}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="p-5">
              <motion.div key={actif.id} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className={`puce ${actif.e.ppv_reel_dh ? "puce-orange" : "puce-citron"}`}>{actif.e.ppv_reel_dh ? "Prix anormal" : "Fil rouge (ENF-02)"}</span>
                    <h2 className="mt-2 text-xl font-semibold">{actif.nom}</h2>
                    <p className="text-xs text-gris">Prix moyen + somme des effets SHAP = prix estimé par le modèle</p>
                  </div>
                  <Link to={actif.id === "fil_rouge" ? "/prediction" : "/anomalies"} className="bouton py-2 text-xs">
                    {actif.id === "fil_rouge" ? "Ouvrir la prédiction" : "Voir les prix anormaux"} <ArrowRight className="size-3.5" />
                  </Link>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[["Prix moyen", dh(actif.e.prix_moyen_dh, 0)], ["Prix estimé", dh(actif.e.prix_estime_dh, 2)],
                    ["Prix réel", actif.e.ppv_reel_dh ? dh(actif.e.ppv_reel_dh, 0) : "–"]].map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-white/80 bg-white/55 px-3 py-2">
                      <p className="text-[0.66rem] text-gris">{k}</p><p className="text-sm font-semibold">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4"><Cascade explication={actif.e} /></div>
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
            </div>
          </div>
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

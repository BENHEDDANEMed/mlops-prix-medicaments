import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight, ArrowUpRight, BarChart3, Boxes, CircleCheck, Lightbulb, Pill, Settings, TrendingUp, TriangleAlert, Workflow,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Barre, Carte, ChiffreAnime, Courbe, DonneesAbsentes, EnTete, InfoBulle, entree } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre, nomModele } from "../format.js";

const ACTIONS = [
  { vers: "/prediction", titre: "Nouvelle prédiction", detail: "7 variables", icone: TrendingUp },
  { vers: "/anomalies", titre: "Prix anormaux", detail: "à vérifier", icone: TriangleAlert, cle: "anomalies" },
  { vers: "/analyse", titre: "Analyse de prix", detail: "formes, statuts", icone: BarChart3 },
  { vers: "/explications", titre: "Explications", detail: "SHAP et LIME", icone: Lightbulb },
  { vers: "/pipeline", titre: "Pipeline", detail: "DVC → MLflow", icone: Workflow },
  { vers: "/parametres", titre: "Paramètres", detail: "params.yaml", icone: Settings },
];

function ActionsRapides({ total }) {
  const reduit = useReducedMotion();
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
      {ACTIONS.map(({ vers, titre, detail, icone: Icone, cle }, i) => {
        const e = entree(i * 0.5);
        return (
          <motion.div key={vers} initial={reduit ? false : e.initial} animate={e.animate} transition={e.transition}>
            <Link to={vers} className="action">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-encre shadow-sm">
                <Icone className="size-4" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[0.82rem] font-semibold">{titre}</span>
                <span className="block truncate text-[0.7rem] text-gris">{cle === "anomalies" ? `${nombre(total)} ${detail}` : detail}</span>
              </span>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}

/** Indicateur en verre : icone, libelle, puce d'ecart, grand chiffre, pied, courbe (cartes « Analytics » de la video). */
function Kpi({ index, titre, icone: Icone, valeur, decimales, suffixe, pied, puce, tonPuce = "citron", courbe, couleur }) {
  return (
    <Carte index={index} className="carte flex flex-col overflow-hidden !pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white shadow-sm"><Icone className="size-3.5" /></span>
          <span className="truncate text-[0.8rem] font-medium text-gris">{titre}</span>
        </span>
        {puce && <span className={`puce puce-${tonPuce} shrink-0 !px-2 !py-0.5 !text-[0.66rem]`}>{puce}</span>}
      </div>
      <p className="mt-3 text-[2rem] leading-none font-semibold">
        <ChiffreAnime valeur={valeur} decimales={decimales} suffixe={suffixe} />
      </p>
      <p className="mt-1.5 truncate text-[0.72rem] text-gris">{pied}</p>
      <div className="-mx-5 mt-auto pt-3"><Courbe valeurs={courbe} couleur={couleur} id={`kpi-${index}`} /></div>
    </Carte>
  );
}

const fmtPrix = (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : Math.round(v));

/** Grand graphique a barres : distribution des prix, tranche la plus peuplee mise en avant (bloc « Revenue » de la video). */
function CarteDistribution({ resume, distribution, parStatut }) {
  const [vue, setVue] = useState("n");
  const pic = distribution.reduce((a, b) => (b.n > a.n ? b : a), distribution[0]);
  const donnees = distribution.map((b) => ({ ...b, part: (b.n / resume.n) * 100 }));
  const cle = vue === "n" ? "n" : "part";
  const g = parStatut.find((s) => s.statut === "G");
  const p = parStatut.find((s) => s.statut === "P");
  return (
    <Carte index={4} className="carte xl:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium text-gris">
            <span className="size-2 rounded-full bg-citron-fonce" /> Prix public de vente · référentiel CNOPS
          </p>
          <p className="mt-2 flex items-center gap-3">
            <span className="text-[2.6rem] leading-none font-semibold"><ChiffreAnime valeur={resume.mediane} decimales={1} suffixe=" DH" /></span>
            <span className="puce puce-citron">médiane</span>
          </p>
          <p className="mt-1.5 text-xs text-gris">Moyenne {dh(resume.moyenne, 0)} · de {dh(resume.min)} à {dh(resume.max, 0)}</p>
        </div>
        <div className="segment" role="group" aria-label="Unité du graphique">
          {[["n", "Nombre"], ["part", "Part %"]].map(([v, t]) => (
            <button key={v} aria-pressed={vue === v} onClick={() => setVue(v)}>
              {vue === v && <motion.span layoutId="seg-distribution" className="absolute inset-0 rounded-full bg-white shadow-sm" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="puce"><span className="size-1.5 rounded-full bg-encre" /> Princeps · médiane <b>{dh(p?.mediane, 0)}</b></span>
        <span className="puce"><span className="size-1.5 rounded-full bg-citron-fonce" /> Génériques · médiane <b>{dh(g?.mediane, 0)}</b></span>
        <span className="puce"><BarChart3 className="size-3" /> Pic : <b>{dh(pic.prix_min, 0)} – {dh(pic.prix_max, 0)}</b></span>
      </div>
      <div className="mt-4 h-60">
        <ResponsiveContainer>
          <BarChart data={donnees} margin={{ left: -14, right: 4, top: 10 }} barCategoryGap="22%">
            <XAxis dataKey="prix_min" tickFormatter={fmtPrix} axisLine={false} tickLine={false} interval={4} />
            <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => (vue === "n" ? v : `${v.toFixed(0)}%`)} />
            <Tooltip cursor={{ fill: "rgba(17,19,17,0.05)", radius: 6 }}
              content={<InfoBulle rendu={(b) => (
                <><b>{vue === "n" ? `${nombre(b.n)} médicaments` : `${nombre(b.part, 1)} %`}</b>
                  <span className="text-gris"> · {dh(b.prix_min, 0)} – {dh(b.prix_max, 0)}</span></>)} />} />
            <Bar dataKey={cle} radius={[6, 6, 2, 2]} animationDuration={900}>
              {donnees.map((b) => (
                <Cell key={b.log10_min} fill={b.log10_min === pic.log10_min ? "#111311" : b.prix_min < resume.mediane ? "#9fdc1c" : "#c9d0bd"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-4 text-[0.7rem] text-gris">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#9fdc1c]" />Sous la médiane</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#c9d0bd]" />Au-dessus</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-encre" />Tranche la plus fréquente</span>
        <span className="ml-auto">Échelle de prix logarithmique</span>
      </p>
    </Carte>
  );
}

/** Carte sombre « en direct » : les plus gros ecarts, premiere ligne en surbrillance (bloc « Live » de la video). */
function CarteEcarts({ anomalies, total }) {
  const liste = [...anomalies].filter((a) => a.ratio).sort((x, y) => Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio))).slice(0, 6);
  return (
    <Carte index={5} className="carte-sombre flex flex-col">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[0.68rem] font-semibold">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-citron opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-citron" />
          </span> Signalements
        </span>
        <Link to="/anomalies" className="grid size-8 place-items-center rounded-full bg-white/[0.07] hover:bg-white/15" aria-label="Tous les prix anormaux">
          <ArrowUpRight className="size-4" />
        </Link>
      </div>
      <p className="mt-4 text-xs text-white/50">Prix anormaux détectés</p>
      <p className="mt-1 text-[2.4rem] leading-none font-semibold"><ChiffreAnime valeur={total} /></p>
      <p className="mt-1.5 text-[0.72rem] text-white/45">Équivalents (T11) et modèle hors échantillon (T12)</p>
      <ul className="mt-4 grid gap-1.5">
        {liste.map((a, i) => (
          <motion.li key={a.code} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.45 + i * 0.07 }}>
            <Link to={`/prediction?code=${a.code}`}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                i === 0 ? "bg-citron text-encre" : "hover:bg-white/[0.06]"}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-[0.65rem] font-bold ${
                i === 0 ? "bg-encre text-citron" : "bg-white/[0.08] text-white/80"}`}>{a.nom.slice(0, 2)}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[0.8rem] font-semibold">{a.nom}</span>
                <span className={`block truncate text-[0.68rem] ${i === 0 ? "text-encre/70" : "text-white/45"}`}>
                  {dh(a.ppv, 0)} · attendu {dh(a.prix_predit, 0)}
                </span>
              </span>
              <span className={`shrink-0 text-[0.75rem] font-bold ${i === 0 ? "" : a.ratio >= 1 ? "text-orange" : "text-citron"}`}>
                × {nombre(a.ratio >= 1 ? a.ratio : 1 / a.ratio, 1)}
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
    </Carte>
  );
}

function ligneAnomalie(a) {
  const ratio = a.rapport_modele ?? a.rapport_equivalents;
  return { ...a, ratio, cher: ratio >= 1 };
}

export default function Dashboard() {
  const { etat, tableau } = useDonnees();
  const anomalies = useMemo(() => (tableau?.anomalies?.cas ?? []).map(ligneAnomalie), [tableau]);
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  if (!tableau) return <DonneesAbsentes />;

  const { resume, distribution, par_statut: parStatut, par_forme: parForme } = tableau.statistiques;
  const m = tableau.metriques;
  const total = tableau.anomalies?.total ?? 0;
  const lesDeux = tableau.anomalies?.par_methode?.["les deux"] ?? 0;
  const aVerifier = anomalies.filter((a) => a.methodes === "les deux").slice(0, 4);
  const counts = distribution.map((b) => b.n);
  const cumul = counts.reduce((acc, n) => [...acc, (acc.at(-1) ?? 0) + n], []);
  const ratios = anomalies.map((a) => Math.abs(Math.log10(a.ratio || 1))).sort((a, b) => a - b);
  const r2s = Object.values(m?.modeles ?? {}).map((x) => x.r2_log ?? 0);
  const formes = [...parForme].sort((a, b) => b.n - a.n).slice(0, 14).map((f) => f.mediane);

  return (
    <div className="grid gap-5">
      <ActionsRapides total={total} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi index={0} titre="Médicaments" icone={Pill} valeur={resume.n}
          puce={`${nombre(resume.generiques)} G`} pied={`${nombre(resume.n_molecules)} molécules · ${resume.n_formes} formes`}
          courbe={counts} couleur="#6f9a00" />
        <Kpi index={1} titre="Prix médian" icone={Boxes} valeur={resume.mediane} decimales={1} suffixe=" DH"
          puce="PPV" pied={`Moyenne ${dh(resume.moyenne, 0)}`} courbe={formes} couleur="#111311" />
        <Kpi index={2} titre="Prix anormaux" icone={TriangleAlert} valeur={total} tonPuce="orange"
          puce={`${lesDeux} sûrs`} pied={`${nombre((total / resume.n) * 100, 1)} % du référentiel`} courbe={ratios} couleur="#ff8a4c" />
        <Kpi index={3} titre="Modèle en production" icone={CircleCheck}
          valeur={m?.candidat?.r2_log !== undefined ? m.candidat.r2_log * 100 : null} decimales={0} suffixe=" %"
          puce={`v${m?.version_registre ?? "–"}`} pied={`R² log · ${nomModele(m?.meilleur)} · MAE ${dh(m?.candidat?.mae, 0)}`}
          courbe={r2s.length > 1 ? r2s : cumul} couleur="#6f9a00" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <CarteDistribution resume={resume} distribution={distribution} parStatut={parStatut} />
        <CarteEcarts anomalies={anomalies} total={total} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Carte index={6} className="carte xl:col-span-2">
          <EnTete
            titre={<span className="flex items-center gap-2"><span className="size-2 rounded-full bg-citron-fonce" />À vérifier
              <span className="puce">{lesDeux}</span></span>}
            sousTitre="Prix signalés à la fois par les équivalents (T11) et par le modèle (T12)"
            droite={<Link to="/anomalies" className="flex items-center gap-1 text-xs font-semibold">Tout voir <ArrowRight className="size-3" /></Link>}
          />
          <div className="grid gap-2">
            {aVerifier.map((a, i) => (
              <motion.div key={a.code}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.07 }}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/80 bg-white/50 px-4 py-3 transition-colors hover:bg-white/85">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${
                  a.cher ? "bg-[#fff0e2] text-[#a2470b]" : "bg-menthe text-[#3d5a00]"}`}>{a.nom.slice(0, 2)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.nom} <span className="font-normal text-gris">· {a.dci}</span></p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span className="puce puce-sombre">{a.forme}</span>
                    <span className="puce">Réel {dh(a.ppv, 0)}</span>
                    <span className="puce">Prédit {dh(a.prix_predit, 0)}</span>
                  </div>
                </div>
                <div className="w-32">
                  <p className="text-right text-xs font-semibold">× {nombre(a.ratio, 2)}</p>
                  <Barre part={Math.min(1, Math.log10(Math.max(a.ratio, 1 / a.ratio)) / 1.5)}
                    couleur={a.cher ? "#ff8a4c" : "#6f9a00"} />
                </div>
                <Link to={`/prediction?code=${a.code}`} className="bouton py-2 text-xs">Expliquer</Link>
              </motion.div>
            ))}
          </div>
        </Carte>

        <Carte index={7} className="carte-citron">
          <EnTete titre="Chaîne MLOps" droite={<span className="text-[0.7rem] text-encre/60">dernière exécution</span>} />
          <ul className="grid gap-2">
            {[
              ["Données DVC", `${nombre(resume.n)} lignes`],
              ["Entraînement", `${Object.keys(m?.modeles ?? {}).length} modèles`],
              ["Règle de qualité", `R² log ≥ ${tableau.qualite?.r2_min}`],
              ["Registre MLflow", `@production v${m?.version_registre ?? "–"}`],
            ].map(([nom, detail], i) => (
              <motion.li key={nom} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 + i * 0.1 }}
                className="flex items-center justify-between rounded-2xl bg-white/55 px-3.5 py-2.5 backdrop-blur">
                <span className="flex items-center gap-3">
                  <span className="grid size-7 place-items-center rounded-lg bg-encre text-[0.7rem] font-bold text-citron">{i + 1}</span>
                  <span className="text-sm font-medium">{nom}<span className="block text-[0.7rem] font-normal text-encre/60">{detail}</span></span>
                </span>
                <span className="relative h-5 w-9 rounded-full bg-encre">
                  <motion.span className="absolute top-0.5 size-4 rounded-full bg-citron"
                    initial={{ left: 2 }} animate={{ left: 18 }} transition={{ delay: 0.7 + i * 0.12, type: "spring" }} />
                </span>
              </motion.li>
            ))}
          </ul>
          <Link to="/prediction" className="mt-3 flex items-center gap-2 rounded-full bg-encre px-4 py-2.5 text-xs text-white/80 hover:text-white">
            Estimer le prix du fil rouge (paracétamol 500 mg)
            <ArrowRight className="ml-auto size-3.5 text-citron" />
          </Link>
        </Carte>
      </div>
    </div>
  );
}

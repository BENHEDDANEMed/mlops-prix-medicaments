import { AnimatePresence, motion } from "framer-motion";
import { Boxes, Download, Layers, Lightbulb, Pill, Scale, Search, Tags, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ActionEnTete, Carte, ChiffreAnime, DonneesAbsentes, EnTete, InfoBulle, Kpi, telechargerCsv,
} from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre } from "../format.js";

const mediane = (v) => {
  const t = [...v].sort((a, b) => a - b);
  const m = Math.floor(t.length / 2);
  return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2;
};

/** Molecules regroupees : nombre de presentations, prix min / median / max (calcule sur la liste exportee). */
export function parMolecule(medicaments) {
  const groupes = new Map();
  for (const m of medicaments) {
    if (!groupes.has(m.dci)) groupes.set(m.dci, []);
    groupes.get(m.dci).push(m);
  }
  return [...groupes.entries()].map(([dci, liste]) => {
    const prix = liste.map((m) => m.ppv);
    return {
      dci, n: liste.length, min: Math.min(...prix), max: Math.max(...prix), mediane: mediane(prix),
      generiques: liste.filter((m) => m.statut === "G").length,
    };
  });
}

/** Repartition des prix par statut sur les memes tranches log10 que la distribution exportee. */
export function courbesParStatut(medicaments, distribution) {
  const tranches = distribution.map((b) => ({ ...b, P: 0, G: 0 }));
  for (const m of medicaments) {
    const l = Math.log10(m.ppv);
    const t = tranches.find((b, i) => l >= b.log10_min - 1e-9 && (i === tranches.length - 1 || l < tranches[i + 1].log10_min - 1e-9));
    if (t && (m.statut === "P" || m.statut === "G")) t[m.statut] += 1;
  }
  return tranches;
}

const ONGLETS = [["ensemble", "Vue d'ensemble"], ["formes", "Formes"], ["molecules", "Molécules"]];
const fmtPrix = (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : Math.round(v));

function Onglets({ valeur, onChange }) {
  return (
    <div className="flex gap-5 border-b border-encre/10" role="tablist" aria-label="Vues de l'analyse">
      {ONGLETS.map(([v, t]) => (
        <button key={v} role="tab" aria-selected={valeur === v} onClick={() => onChange(v)}
          className={`relative pb-2.5 text-sm font-semibold transition-colors ${valeur === v ? "text-encre" : "text-gris hover:text-encre"}`}>
          {t}
          {valeur === v && <motion.span layoutId="onglet-analyse" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-encre" />}
        </button>
      ))}
    </div>
  );
}

function VueEnsemble({ tableau, molecules }) {
  const { resume, distribution, par_forme: parForme, par_statut: parStatut } = tableau.statistiques;
  const courbes = useMemo(() => courbesParStatut(tableau.medicaments, distribution), [tableau, distribution]);
  const p = parStatut.find((s) => s.statut === "P"), g = parStatut.find((s) => s.statut === "G");
  const chere = [...parForme].sort((a, b) => b.mediane - a.mediane)[0];
  const ecart = molecules.filter((m) => m.n >= 3).sort((a, b) => b.max / b.min - a.max / a.min)[0];
  const sous100 = tableau.medicaments.filter((m) => m.ppv < 100).length / resume.n;
  const pointes = courbes.reduce((a, b) => (b.G > a.G ? b : a), courbes[0]);
  const faits = [
    { icone: TrendingUp, ton: "bg-menthe text-[#3d5a00]", texte: <>Un princeps coûte en médiane <b>× {nombre(p.mediane / g.mediane, 2)}</b> le prix d'un générique ({dh(p.mediane, 0)} contre {dh(g.mediane, 0)}).</> },
    { icone: Layers, ton: "bg-[#fff0e2] text-[#a2470b]", texte: <>La forme la plus chère est <b>{chere.forme.toLowerCase()}</b> : médiane {dh(chere.mediane, 0)} sur {nombre(chere.n)} médicaments.</> },
    { icone: Scale, ton: "bg-encre text-citron", texte: <><b>{ecart.dci}</b> va de {dh(ecart.min, 0)} à {dh(ecart.max, 0)} selon la forme et la boîte (× {nombre(ecart.max / ecart.min, 0)}).</> },
    { icone: Tags, ton: "bg-white text-encre", texte: <><b>{nombre(sous100 * 100, 0)} %</b> des médicaments coûtent moins de 100 DH ; les génériques sont les plus nombreux vers {dh(pointes.prix_min, 0)}.</> },
  ];
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Carte index={0} className="carte xl:col-span-2">
        <EnTete titre="Princeps contre génériques" sousTitre="Nombre de médicaments par tranche de prix (échelle logarithmique)"
          droite={<span className="puce puce-citron">× {nombre(p.mediane / g.mediane, 2)}</span>} />
        <p className="mb-2 flex gap-4 text-[0.72rem] text-gris">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-citron-fonce" />Génériques ({nombre(g.n)})</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded bg-encre" />Princeps ({nombre(p.n)})</span>
        </p>
        <div className="h-64">
          <ResponsiveContainer>
            <AreaChart data={courbes} margin={{ left: -16, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="aire-g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9fdc1c" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#9fdc1c" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="prix_min" tickFormatter={fmtPrix} axisLine={false} tickLine={false} interval={4} />
              <YAxis axisLine={false} tickLine={false} />
              <Tooltip content={<InfoBulle rendu={(b) => (
                <><b>{dh(b.prix_min, 0)} – {dh(b.prix_max, 0)}</b><span className="text-gris"> · G {b.G} · P {b.P}</span></>)} />} />
              <Area type="monotone" dataKey="G" stroke="#6f9a00" strokeWidth={2.2} fill="url(#aire-g)" animationDuration={1100} />
              <Area type="monotone" dataKey="P" stroke="#111311" strokeWidth={1.6} strokeDasharray="5 4" fill="none" animationDuration={1300} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Carte>
      <Carte index={1} className="carte">
        <EnTete titre={<span className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-lg bg-white shadow-sm"><Lightbulb className="size-3.5" /></span>Ce qui ressort</span>}
          sousTitre={`Calculé sur les ${nombre(resume.n)} médicaments du référentiel`} />
        <ul className="grid gap-3">
          {faits.map(({ icone: Icone, ton, texte }, i) => (
            <motion.li key={i} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.08 }}
              className="flex gap-3 text-[0.8rem] leading-snug">
              <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${ton}`}><Icone className="size-3.5" /></span>
              <span>{texte}</span>
            </motion.li>
          ))}
        </ul>
      </Carte>
    </div>
  );
}

function VueFormes({ tableau }) {
  const { resume, par_forme: parForme, par_statut: parStatut } = tableau.statistiques;
  const formes = [...parForme].sort((a, b) => b.mediane - a.mediane);
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <Carte index={0} className="carte xl:col-span-2">
        <EnTete titre={<span className="flex items-center gap-2"><Layers className="size-4" />Prix médian par forme</span>}
          sousTitre="Formes d'au moins 90 médicaments, de la plus chère à la moins chère" />
        <div style={{ height: Math.max(220, formes.length * 30) }}>
          <ResponsiveContainer>
            <BarChart data={formes} layout="vertical" margin={{ left: 8, right: 24 }} barCategoryGap="28%">
              <XAxis type="number" axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="forme" width={170} axisLine={false} tickLine={false}
                tick={{ fontSize: 11, fill: "#5f645b" }} tickFormatter={(f) => (f.length > 24 ? `${f.slice(0, 23)}…` : f)} />
              <Tooltip cursor={{ fill: "rgba(17,19,17,0.05)" }} content={<InfoBulle rendu={(f) => (
                <><b>{f.forme}</b><span className="text-gris"> · médiane {dh(f.mediane)} · {nombre(f.n)} médicaments</span></>)} />} />
              <Bar dataKey="mediane" radius={[2, 8, 8, 2]} animationDuration={900}>
                {formes.map((f, i) => <Cell key={f.forme} fill={i === 0 ? "#111311" : f.mediane >= resume.mediane ? "#c9d0bd" : "#9fdc1c"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 flex gap-4 text-[0.7rem] text-gris">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#9fdc1c]" />Sous la médiane globale ({dh(resume.mediane, 1)})</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#c9d0bd]" />Au-dessus</span>
        </p>
      </Carte>
      <div className="grid content-start gap-4">
        {[["Princeps", "P", "carte", "#111311"], ["Génériques", "G", "carte-citron", "#111311"]].map(([titre, s, classe, couleur], i) => {
          const ligne = parStatut.find((x) => x.statut === s);
          return (
            <Carte key={s} index={i + 1} className={classe}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{titre}</p>
                <span className="puce !bg-white/60">{nombre((ligne.n / resume.n) * 100, 0)} %</span>
              </div>
              <p className="mt-3 text-[2.2rem] leading-none font-semibold"><ChiffreAnime valeur={ligne.mediane} decimales={1} suffixe=" DH" /></p>
              <p className="mt-1.5 text-xs opacity-70">Prix médian · {nombre(ligne.n)} médicaments · moyenne {dh(ligne.moyenne, 0)}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-encre/10">
                <motion.div className="h-full rounded-full" style={{ background: couleur }} initial={{ width: 0 }}
                  animate={{ width: `${(ligne.n / resume.n) * 100}%` }} transition={{ duration: 0.9, delay: 0.3 }} />
              </div>
            </Carte>
          );
        })}
      </div>
    </div>
  );
}

function VueMolecules({ resume, molecules, texte, setTexte, tri, setTri }) {
  const liste = useMemo(() => {
    const t = texte.trim().toUpperCase();
    return molecules.filter((m) => !t || m.dci.includes(t))
      .sort((a, b) => (tri === "n" ? b.n - a.n : tri === "ecart" ? b.max / b.min - a.max / a.min : b.mediane - a.mediane))
      .slice(0, 24);
  }, [molecules, texte, tri]);
  const pos = (v) => Math.log10(v / resume.min) / Math.log10(resume.max / resume.min);
  return (
    <Carte index={0} className="carte">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gris" />
          <input className="champ pl-10" placeholder="Rechercher une molécule" value={texte}
            onChange={(e) => setTexte(e.target.value)} aria-label="Filtrer les molécules" />
        </div>
        <div className="segment" role="group" aria-label="Tri des molécules">
          {[["n", "Présentations"], ["ecart", "Écart"], ["prix", "Prix médian"]].map(([v, t]) => (
            <button key={v} aria-pressed={tri === v} onClick={() => setTri(v)}>
              {tri === v && <motion.span layoutId="seg-molecules" className="absolute inset-0 rounded-full bg-white shadow-sm" />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {liste.map((m, i) => (
          <motion.div key={m.dci} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
            className="rounded-xl border border-white/80 bg-white/50 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-semibold">{m.dci}</span>
              <span className="shrink-0 text-gris">{m.n} prés. · méd. {dh(m.mediane, 0)}</span>
            </div>
            <div className="relative mt-2 h-1.5 rounded-full bg-encre/[0.07]" aria-hidden>
              <motion.span className="absolute h-full rounded-full bg-citron-fonce"
                initial={{ left: `${pos(m.min) * 100}%`, width: 0 }}
                animate={{ left: `${pos(m.min) * 100}%`, width: `${Math.max(1.5, (pos(m.max) - pos(m.min)) * 100)}%` }}
                transition={{ duration: 0.6, delay: 0.15 + i * 0.02 }} />
            </div>
            <p className="mt-1 flex justify-between text-[0.66rem] text-gris"><span>{dh(m.min, 0)}</span><span>{dh(m.max, 0)}</span></p>
          </motion.div>
        ))}
      </div>
      {liste.length === 0 && <p className="py-8 text-center text-sm text-gris">Aucune molécule ne correspond.</p>}
      <p className="mt-3 text-[0.7rem] text-gris">Barre : plage de prix sur l'échelle logarithmique de {dh(resume.min)} à {dh(resume.max, 0)}.</p>
    </Carte>
  );
}

export default function Analyse() {
  const { etat, tableau } = useDonnees();
  const [onglet, setOnglet] = useState("ensemble");
  const [tri, setTri] = useState("n");
  const [texte, setTexte] = useState("");
  const molecules = useMemo(() => parMolecule(tableau?.medicaments ?? []), [tableau]);
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  if (!tableau) return <DonneesAbsentes />;

  const { resume, distribution, par_forme: parForme, par_statut: parStatut } = tableau.statistiques;
  const p = parStatut.find((s) => s.statut === "P"), g = parStatut.find((s) => s.statut === "G");
  const exporter = () => telechargerCsv("molecules-prix.csv",
    [...molecules].sort((a, b) => b.n - a.n).map(({ dci, n, generiques, min, mediane: med, max }) =>
      ({ molecule: dci, presentations: n, generiques, prix_min_dh: min, prix_median_dh: med, prix_max_dh: max })));

  return (
    <div className="grid gap-5">
      <ActionEnTete>
        <button onClick={exporter} className="bouton bouton-clair py-2 text-xs"><Download className="size-3.5" />Exporter CSV</button>
      </ActionEnTete>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi index={0} titre="Médicaments" icone={Pill} valeur={resume.n} puce={`${resume.n_formes} formes`}
          pied="Référentiel CNOPS préparé (T4)" courbe={distribution.map((b) => b.n)} couleur="#6f9a00" />
        <Kpi index={1} titre="Molécules" icone={Boxes} valeur={resume.n_molecules} puce={`${nombre(resume.n / resume.n_molecules, 1)} / mol.`}
          pied="Présentations par molécule en moyenne" courbe={[...molecules].sort((a, b) => b.n - a.n).slice(0, 40).map((m) => m.n)} couleur="#111311" />
        <Kpi index={2} titre="Prix médian" icone={Tags} valeur={resume.mediane} decimales={1} suffixe=" DH" puce="PPV"
          pied={`Moyenne ${dh(resume.moyenne, 0)}`} courbe={[...parForme].sort((a, b) => a.mediane - b.mediane).map((f) => f.mediane)} couleur="#6f9a00" />
        <Kpi index={3} titre="Princeps" icone={Layers} valeur={(p.n / resume.n) * 100} decimales={0} suffixe=" %" tonPuce="orange"
          puce={dh(p.mediane, 0)} pied={`${nombre(p.n)} médicaments`} courbe={courbesParStatut(tableau.medicaments, distribution).map((b) => b.P)} couleur="#ff8a4c" />
        <Kpi index={4} titre="Princeps / générique" icone={Scale} valeur={p.mediane / g.mediane} decimales={2} prefixe="× "
          puce={`G ${dh(g.mediane, 0)}`} pied="Rapport des prix médians" courbe={courbesParStatut(tableau.medicaments, distribution).map((b) => b.G)} couleur="#6f9a00" />
      </div>

      <Onglets valeur={onglet} onChange={setOnglet} />
      <AnimatePresence mode="wait">
        <motion.div key={onglet} initial={{ opacity: 0, filter: "blur(6px)" }}
          animate={{ opacity: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
          exit={{ opacity: 0, filter: "blur(6px)", transition: { duration: 0.15 } }} transition={{ duration: 0.3 }}>
          {onglet === "ensemble" && <VueEnsemble tableau={tableau} molecules={molecules} />}
          {onglet === "formes" && <VueFormes tableau={tableau} />}
          {onglet === "molecules" && <VueMolecules resume={resume} molecules={molecules} texte={texte} setTexte={setTexte} tri={tri} setTri={setTri} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

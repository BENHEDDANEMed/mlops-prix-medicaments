import { motion } from "framer-motion";
import { Layers, Pill, Scale, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Carte, ChiffreAnime, DonneesAbsentes, EnTete, InfoBulle } from "../composants/ui.jsx";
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

function Statut({ index, titre, ligne, total, couleur, classe }) {
  return (
    <Carte index={index} className={classe}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{titre}</p>
        <span className="puce !bg-white/60">{nombre((ligne.n / total) * 100, 0)} %</span>
      </div>
      <p className="mt-4 text-[2.4rem] leading-none font-semibold"><ChiffreAnime valeur={ligne.mediane} decimales={1} suffixe=" DH" /></p>
      <p className="mt-1.5 text-xs opacity-70">Prix médian · {nombre(ligne.n)} médicaments · moyenne {dh(ligne.moyenne, 0)}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-encre/10">
        <motion.div className="h-full rounded-full" style={{ background: couleur }} initial={{ width: 0 }}
          animate={{ width: `${(ligne.n / total) * 100}%` }} transition={{ duration: 0.9, delay: 0.3 }} />
      </div>
    </Carte>
  );
}

export default function Analyse() {
  const { etat, tableau } = useDonnees();
  const [tri, setTri] = useState("n");
  const [texte, setTexte] = useState("");
  const molecules = useMemo(() => parMolecule(tableau?.medicaments ?? []), [tableau]);
  const liste = useMemo(() => {
    const t = texte.trim().toUpperCase();
    return molecules.filter((m) => !t || m.dci.includes(t))
      .sort((a, b) => (tri === "n" ? b.n - a.n : tri === "ecart" ? b.max / b.min - a.max / a.min : b.mediane - a.mediane))
      .slice(0, 12);
  }, [molecules, texte, tri]);
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  if (!tableau) return <DonneesAbsentes />;

  const { resume, par_forme: parForme, par_statut: parStatut } = tableau.statistiques;
  const p = parStatut.find((s) => s.statut === "P");
  const g = parStatut.find((s) => s.statut === "G");
  const formes = [...parForme].sort((a, b) => b.mediane - a.mediane);
  const ecartStatut = p && g ? p.mediane / g.mediane : null;

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <Statut index={0} titre="Princeps" ligne={p} total={resume.n} couleur="#111311" classe="carte" />
        <Statut index={1} titre="Génériques" ligne={g} total={resume.n} couleur="#6f9a00" classe="carte-citron" />
        <Carte index={2} className="carte-sombre">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Princeps / générique</p>
            <span className="grid size-8 place-items-center rounded-full bg-white/[0.07]"><Scale className="size-4 text-citron" /></span>
          </div>
          <p className="mt-4 text-[2.4rem] leading-none font-semibold">× <ChiffreAnime valeur={ecartStatut} decimales={2} /></p>
          <p className="mt-1.5 text-xs text-white/55">Rapport des prix médians. Le statut fait partie des 7 variables du modèle.</p>
          <p className="mt-4 text-xs text-white/45">{nombre(resume.n_molecules)} molécules · {resume.n_formes} formes · {nombre(resume.n)} médicaments</p>
        </Carte>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Carte index={3} className="carte xl:col-span-3">
          <EnTete titre={<span className="flex items-center gap-2"><Layers className="size-4" />Prix médian par forme</span>}
            sousTitre="Formes d'au moins 90 médicaments, de la plus chère à la moins chère" />
          <div style={{ height: Math.max(220, formes.length * 30) }}>
            <ResponsiveContainer>
              <BarChart data={formes} layout="vertical" margin={{ left: 8, right: 24 }} barCategoryGap="28%">
                <XAxis type="number" axisLine={false} tickLine={false} tickFormatter={(v) => `${v}`} />
                <YAxis type="category" dataKey="forme" width={170} axisLine={false} tickLine={false}
                  tick={{ fontSize: 11, fill: "#5f645b" }} tickFormatter={(f) => (f.length > 24 ? `${f.slice(0, 23)}…` : f)} />
                <Tooltip cursor={{ fill: "rgba(17,19,17,0.05)" }} content={<InfoBulle rendu={(f) => (
                  <><b>{f.forme}</b><br /><span className="text-gris">médiane {dh(f.mediane)} · {nombre(f.n)} médicaments</span></>)} />} />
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

        <Carte index={4} className="carte xl:col-span-2">
          <EnTete titre={<span className="flex items-center gap-2"><Pill className="size-4" />Molécules</span>}
            sousTitre="Même molécule, prix très différents selon la forme et la boîte" />
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-40 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-gris" />
              <input className="champ py-2 pl-9 text-xs" placeholder="Molécule" value={texte}
                onChange={(e) => setTexte(e.target.value)} aria-label="Filtrer les molécules" />
            </div>
            <div className="segment" role="group" aria-label="Tri des molécules">
              {[["n", "Présentations"], ["ecart", "Écart"], ["prix", "Prix"]].map(([v, t]) => (
                <button key={v} aria-pressed={tri === v} onClick={() => setTri(v)}>
                  {tri === v && <motion.span layoutId="seg-molecules" className="absolute inset-0 rounded-full bg-white shadow-sm" />}
                  <span className="relative">{t}</span>
                </button>
              ))}
            </div>
          </div>
          <ul className="grid gap-1.5">
            {liste.map((m, i) => {
              const gauche = Math.log10(m.min / resume.min) / Math.log10(resume.max / resume.min);
              const droite = Math.log10(m.max / resume.min) / Math.log10(resume.max / resume.min);
              return (
                <motion.li key={m.dci} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                  className="rounded-xl border border-white/80 bg-white/50 px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold">{m.dci}</span>
                    <span className="shrink-0 text-gris">{m.n} prés. · {dh(m.min, 0)} – {dh(m.max, 0)}</span>
                  </div>
                  <div className="relative mt-1.5 h-1.5 rounded-full bg-encre/[0.07]" aria-hidden>
                    <motion.span className="absolute h-full rounded-full bg-citron-fonce"
                      initial={{ left: `${gauche * 100}%`, width: 0 }}
                      animate={{ left: `${gauche * 100}%`, width: `${Math.max(1.5, (droite - gauche) * 100)}%` }}
                      transition={{ duration: 0.6, delay: 0.2 + i * 0.03 }} />
                  </div>
                </motion.li>
              );
            })}
          </ul>
          <p className="mt-2 text-[0.7rem] text-gris">Barre : plage de prix sur l'échelle logarithmique de {dh(resume.min)} à {dh(resume.max, 0)}.</p>
        </Carte>
      </div>
    </div>
  );
}

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Database } from "lucide-react";

const fr = (d) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

/** Entree commune (video de reference) : flou -> net, fondu, leger glissement, en cascade. */
export const entree = (index = 0) => ({
  initial: { opacity: 0, y: 16, scale: 0.985, filter: "blur(10px)" },
  animate: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } },
  transition: { duration: 0.45, delay: 0.06 + index * 0.06, ease: [0.22, 1, 0.36, 1] },
});

/** Carte animee a l'apparition (decalage par index). */
export function Carte({ className = "carte", index = 0, survol = true, children, ...reste }) {
  const reduit = useReducedMotion();
  const e = entree(index);
  return (
    <motion.section
      className={`${className} p-5`}
      initial={reduit ? false : e.initial}
      animate={e.animate}
      transition={e.transition}
      whileHover={reduit || !survol ? undefined : { y: -3 }}
      {...reste}
    >
      {children}
    </motion.section>
  );
}

/** Nombre qui defile jusqu'a sa valeur. */
export function ChiffreAnime({ valeur, decimales = 0, suffixe = "" }) {
  const reduit = useReducedMotion();
  const mv = useMotionValue(reduit ? valeur : 0);
  const texte = useTransform(mv, (v) => fr(decimales).format(v) + suffixe);
  useEffect(() => {
    if (valeur === null || valeur === undefined) return undefined;
    if (reduit) { mv.set(valeur); return undefined; }
    const c = animate(mv, valeur, { duration: 1.1, ease: [0.22, 1, 0.36, 1] });
    return c.stop;
  }, [valeur, reduit, mv]);
  if (valeur === null || valeur === undefined) return <span>–</span>;
  return <motion.span className="chiffres">{texte}</motion.span>;
}

export function EnTete({ titre, sousTitre, droite }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[0.95rem] font-semibold">{titre}</h2>
        {sousTitre && <p className="mt-0.5 text-xs text-gris">{sousTitre}</p>}
      </div>
      {droite}
    </div>
  );
}

export function Pastille({ couleur = "#8fbf12" }) {
  return <span className="inline-block size-2 rounded-full" style={{ background: couleur }} />;
}

/** Petit histogramme decoratif (style « Due this week » du modele). */
export function MiniBarres({ valeurs, couleur = "#111311", hauteur = 30 }) {
  const max = Math.max(...valeurs, 1);
  return (
    <div className="flex items-end gap-1" style={{ height: hauteur }} aria-hidden>
      {valeurs.map((v, i) => (
        <motion.span
          key={i}
          className="w-1.5 rounded-full"
          style={{ background: couleur, opacity: 0.25 + 0.75 * (v / max) }}
          initial={{ height: 2 }}
          animate={{ height: Math.max(3, (v / max) * hauteur) }}
          transition={{ duration: 0.6, delay: 0.2 + i * 0.03 }}
        />
      ))}
    </div>
  );
}

export function Barre({ part, couleur }) {
  return (
    <div className="barre">
      <motion.span
        style={couleur ? { background: couleur } : undefined}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, part * 100))}%` }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

export function DonneesAbsentes() {
  return (
    <div className="carte mx-auto mt-10 max-w-lg p-8 text-center">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-menthe">
        <Database className="size-6 text-citron-fonce" />
      </div>
      <h2 className="text-lg font-semibold">Données du tableau de bord absentes</h2>
      <p className="mt-2 text-sm text-gris">
        Lancez à la racine du projet <code className="rounded bg-fond px-1.5 py-0.5">python -m src.exporter_interface</code>,
        puis rechargez la page. La prédiction reste disponible via l'API.
      </p>
    </div>
  );
}

/** Infobulle commune aux graphiques. */
export function InfoBulle({ active, payload, label, rendu }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-encre px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg [&_.text-gris]:text-white/60">
      {rendu ? rendu(payload[0].payload, label) : <span>{label}</span>}
    </div>
  );
}

/** Courbe miniature sous les indicateurs (cartes « Analytics » de la video). */
export function Courbe({ valeurs, couleur = "#6f9a00", hauteur = 34, id }) {
  const reduit = useReducedMotion();
  if (!valeurs?.length) return null;
  const max = Math.max(...valeurs), min = Math.min(...valeurs), l = 100, h = hauteur;
  const pts = valeurs.map((v, i) => [(i / (valeurs.length - 1)) * l, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${l} ${h}`} preserveAspectRatio="none" className="w-full" style={{ height: h }} aria-hidden>
      <defs>
        <linearGradient id={`courbe-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={couleur} stopOpacity="0.28" />
          <stop offset="100%" stopColor={couleur} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={`${d} L${l},${h} L0,${h} Z`} fill={`url(#courbe-${id})`}
        initial={reduit ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.6 }} />
      <motion.path d={d} fill="none" stroke={couleur} strokeWidth="1.6" vectorEffect="non-scaling-stroke"
        strokeLinejoin="round" strokeLinecap="round"
        initial={reduit ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ delay: 0.3, duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
    </svg>
  );
}

/** Indicateur en verre : icone, libelle, puce, grand chiffre, pied, courbe optionnelle (cartes « Analytics » de la video). */
export function Kpi({ index, titre, icone: Icone, valeur, decimales, suffixe, prefixe, pied, puce, tonPuce = "citron", courbe, couleur, texte }) {
  return (
    <Carte index={index} className={`carte flex flex-col overflow-hidden ${courbe ? "!pb-0" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white shadow-sm"><Icone className="size-3.5" /></span>
          <span className="truncate text-[0.8rem] font-medium text-gris">{titre}</span>
        </span>
        {puce && <span className={`puce puce-${tonPuce} shrink-0 !px-2 !py-0.5 !text-[0.66rem]`}>{puce}</span>}
      </div>
      <p className="mt-3 text-[2rem] leading-none font-semibold">
        {prefixe}{texte ?? <ChiffreAnime valeur={valeur} decimales={decimales} suffixe={suffixe} />}
      </p>
      <p className="mt-1.5 truncate text-[0.72rem] text-gris">{pied}</p>
      {courbe && <div className="-mx-5 mt-auto pt-3"><Courbe valeurs={courbe} couleur={couleur} id={`kpi-${titre}`} /></div>}
    </Carte>
  );
}

/** Jauge en anneau (cartes « Goals » de la video). part entre 0 et 1. */
export function Anneau({ part, couleur = "#6f9a00", taille = 112, epaisseur = 10, children }) {
  const reduit = useReducedMotion();
  const r = (taille - epaisseur) / 2, c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, part ?? 0));
  return (
    <div className="relative shrink-0" style={{ width: taille, height: taille }}>
      <svg viewBox={`0 0 ${taille} ${taille}`} className="-rotate-90" aria-hidden>
        <circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="rgba(17,19,17,0.08)" strokeWidth={epaisseur} />
        <motion.circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke={couleur} strokeWidth={epaisseur}
          strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: reduit ? c * (1 - p) : c }} animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Bouton d'action place a droite du titre de la page (« Export », « Publish all » de la video). */
export function ActionEnTete({ children }) {
  const [cible, setCible] = useState(null);
  useEffect(() => { setCible(document.getElementById("action-page")); }, []);
  return cible ? createPortal(children, cible) : null;
}

/** Telecharge des lignes en CSV (separateur ; pour Excel en francais). */
export function telechargerCsv(nom, lignes) {
  if (!lignes.length) return;
  const cols = Object.keys(lignes[0]);
  const cellule = (v) => (v === null || v === undefined ? "" : /[;"\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  const texte = [cols.join(";"), ...lignes.map((l) => cols.map((c) => cellule(l[c])).join(";"))].join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + texte], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  URL.revokeObjectURL(url);
}

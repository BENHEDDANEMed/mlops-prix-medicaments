import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Brain, Download, Search, ShieldAlert, TriangleAlert, Users } from "lucide-react";
import { memo, useCallback, useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { ActionEnTete, Carte, ChiffreAnime, DonneesAbsentes, EnTete, InfoBulle, Kpi, telechargerCsv } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre } from "../format.js";

const METHODES = [["tous", "Toutes"], ["les deux", "Les deux"], ["equivalents", "Équivalents"], ["modele", "Modèle"]];
const COULEURS_METHODES = { "les deux": "#111311", equivalents: "#ff8a4c", modele: "#8fbf12" };

/** Tranches d'ecart (comme les barres d'etoiles de la video). */
export function trancherEcarts(cas) {
  const tranches = [
    { nom: "× 2 à 5", n: 0, couleur: "#ffb36b", ok: (r) => r >= 2 && r < 5 },
    { nom: "× 5 à 10", n: 0, couleur: "#ff8a4c", ok: (r) => r >= 5 && r < 10 },
    { nom: "× 10 et +", n: 0, couleur: "#111311", ok: (r) => r >= 10 },
    { nom: "Trop bas", n: 0, couleur: "#9fdc1c", ok: (r) => r < 1 },
    { nom: "× 1 à 2", n: 0, couleur: "#c9d0bd", ok: (r) => r >= 1 && r < 2 },
  ];
  for (const a of cas) {
    const t = tranches.find((x) => x.ok(a.ratio));
    if (t) t.n += 1;
  }
  return tranches.filter((t) => t.n > 0).map(({ nom, n, couleur }) => ({ nom, n, couleur }));
}

/** Cas prepares une seule fois : ecart, ecart absolu en log, texte de recherche ; tries par ecart decroissant. */
export function preparerCas(cas) {
  return cas
    .map((a) => {
      const ratio = a.rapport_modele ?? a.rapport_equivalents;
      return { ...a, ratio, force: Math.abs(Math.log(ratio)), cle: `${a.code}-${a.methodes}` };
    })
    .sort((a, b) => b.force - a.force);
}

/** Filtre des cas deja prepares (garde l'ordre, pas de nouveau tri). */
export function filtrerAnomalies(cas, { methode = "tous", sens = "tous", texte = "" }) {
  const t = texte.trim().toUpperCase();
  const prets = cas.length && cas[0].force === undefined ? preparerCas(cas) : cas;
  return prets.filter((a) => (methode === "tous" || a.methodes === methode)
    && (sens === "tous" || (sens === "cher" ? a.ratio >= 1 : a.ratio < 1))
    && (!t || a.nom.includes(t) || a.dci.includes(t)));
}

function Segment({ valeur, options, onChange, nom }) {
  return (
    <div className="flex gap-1 rounded-full bg-fond p-1" role="group" aria-label={nom}>
      {options.map(([v, etiquette]) => (
        <button key={v} onClick={() => onChange(v)} aria-pressed={valeur === v}
          className={`relative rounded-full px-3 py-1.5 text-xs font-semibold ${valeur === v ? "text-white" : "text-gris"}`}>
          {valeur === v && <motion.span layoutId={`seg-${nom}`} className="absolute inset-0 rounded-full bg-encre"
            transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">{etiquette}</span>
        </button>
      ))}
    </div>
  );
}

/** Repartition des ecarts : ne depend que de la liste complete, donc jamais redessinee pendant la saisie. */
const CarteEcarts = memo(function CarteEcarts({ tous }) {
  const tranches = trancherEcarts(tous);
  const max = Math.max(...tranches.map((x) => x.n), 1);
  const ecarts = tous.map((a) => Math.max(a.ratio, 1 / a.ratio)).sort((x, y) => x - y);
  return (
    <Carte index={4} className="carte lg:col-span-2">
      <EnTete titre="Répartition des écarts" sousTitre="Rapport entre le prix réel et le prix attendu" />
      <div className="flex items-end gap-3">
        <p className="text-[2.6rem] leading-none font-semibold">× <ChiffreAnime valeur={ecarts[Math.floor(ecarts.length / 2)]} decimales={1} /></p>
        <p className="pb-1 text-xs text-gris">écart médian<br />{nombre(tous.length)} prix signalés</p>
      </div>
      <ul className="mt-4 grid gap-2">
        {tranches.map((t, i) => (
          <motion.li layout key={t.nom} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-xs">
            <span className="font-medium">{t.nom}</span>
            <span className="h-2 overflow-hidden rounded-full bg-encre/[0.07]">
              <motion.span className="block h-full origin-left rounded-full" style={{ background: t.couleur }}
                initial={{ width: 0 }} animate={{ width: `${(t.n / max) * 100}%` }} transition={{ duration: 0.6, delay: 0.05 + i * 0.04, ease: [0.22, 1, 0.36, 1] }} />
            </span>
            <span className="text-right tabular-nums text-gris">{nombre(t.n)}</span>
          </motion.li>
        ))}
      </ul>
    </Carte>
  );
});

/** Point du nuage : simple cercle (plus leger que le symbole d3 par defaut de recharts). */
const Point = ({ cx, cy, fill, fillOpacity }) => <circle cx={cx} cy={cy} r={3} fill={fill} fillOpacity={fillOpacity} />;

/** Nuage de points recharts : les points suivent les boutons methode / sens ; axes fixes sur l'ensemble pour que le mouvement reste lisible. */
const Nuage = memo(function Nuage({ tous, vue, cle, compte }) {
  const domaine = useMemo(() => {
    const vals = tous.filter((a) => a.prix_predit > 0 && a.ppv > 0).flatMap((a) => [a.prix_predit, a.ppv]);
    if (!vals.length) return { bornes: ["auto", "auto"], ticks: undefined };
    const k0 = Math.floor(Math.log10(Math.min(...vals))), k1 = Math.ceil(Math.log10(Math.max(...vals)));
    const ticks = Array.from({ length: k1 - k0 + 1 }, (_, i) => 10 ** (k0 + i));
    return { bornes: [ticks[0], ticks.at(-1)], ticks };
  }, [tous]);
  // Les petites series (« les deux », « equivalents ») sont dessinees en dernier pour rester visibles.
  const series = useMemo(() => Object.keys(COULEURS_METHODES).reverse().map((m) => ({
    m, points: vue.filter((a) => a.methodes === m && a.prix_predit > 0 && a.ppv > 0)
      .map((a) => ({ nom: a.nom, ppv: a.ppv, prix_predit: a.prix_predit, x: a.prix_predit, y: a.ppv })),
  })), [vue]);
  return (
    <Carte index={5} className="carte min-w-0 lg:col-span-3">
      <EnTete titre="Prix réel contre prix prédit" sousTitre="Chaque point est un prix signalé ; au-dessus de la diagonale = plus cher que prévu (échelles log)" />
      <div className="nuage-anime h-60">
        <ResponsiveContainer>
          <ScatterChart margin={{ left: -10, right: 8, top: 4 }}>
            <XAxis type="number" dataKey="x" scale="log" domain={domaine.bornes} ticks={domaine.ticks} allowDataOverflow axisLine={false} tickLine={false}
              tickFormatter={(v) => nombre(v)} name="Prédit" />
            <YAxis type="number" dataKey="y" scale="log" domain={domaine.bornes} ticks={domaine.ticks} allowDataOverflow axisLine={false} tickLine={false}
              tickFormatter={(v) => nombre(v)} name="Réel" />
            <ZAxis range={[26, 26]} />
            <ReferenceLine segment={[{ x: domaine.bornes[0], y: domaine.bornes[0] }, { x: domaine.bornes[1], y: domaine.bornes[1] }]}
              stroke="rgba(17,19,17,0.25)" strokeDasharray="4 4" ifOverflow="hidden" />
            <Tooltip isAnimationActive={false} cursor={false} content={<InfoBulle rendu={(a) => (
              <><b>{a.nom}</b><span className="text-gris"> · réel {dh(a.ppv)} · prédit {dh(a.prix_predit)}</span></>)} />} />
            {series.map(({ m, points }) => (
              // Cle liee au filtre : la serie est recreee a chaque bouton et l'animation CSS des points rejoue.
              <Scatter key={`${m}-${cle}`} data={points} fill={COULEURS_METHODES[m]} fillOpacity={0.75} isAnimationActive={false} shape={Point} />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex gap-4 text-[0.7rem] text-gris">
        {Object.entries(COULEURS_METHODES).map(([m, c]) => (
          <span key={m} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: c }} />{m} ({nombre(compte[m] ?? 0)})</span>
        ))}
      </p>
    </Carte>
  );
});

const Ligne = memo(function Ligne({ a }) {
  const cher = a.ratio >= 1;
  return (
    <tr className="ligne-cas border-t border-ligne transition-colors hover:bg-white/60">
      <td className="py-2.5 pr-3">
        <p className="font-semibold">{a.nom}</p>
        <p className="text-xs text-gris">{a.dci} · {a.forme} · {a.statut === "P" ? "princeps" : "générique"}</p>
      </td>
      <td className="pr-3"><span className="puce capitalize">{a.methodes}</span></td>
      <td className="pr-3 text-right font-medium chiffres">{dh(a.ppv)}</td>
      <td className="pr-3 text-right text-gris chiffres">{dh(a.prix_predit)}</td>
      <td className="pr-3">
        <div className="flex items-center gap-2">
          {cher ? <ArrowUp className="size-3.5 text-corail" /> : <ArrowDown className="size-3.5 text-citron-fonce" />}
          <span className="w-12 text-xs font-semibold chiffres">× {nombre(a.ratio, 2)}</span>
          <div className="barre flex-1"><span style={{ width: `${Math.min(100, (a.force / Math.log(10) / 1.5) * 100)}%`, background: cher ? "#ff8a4c" : "#8fbf12" }} /></div>
        </div>
      </td>
      <td className="text-right"><Link to={`/prediction?code=${a.code}`} className="bouton px-3 py-1.5 text-xs">Expliquer</Link></td>
    </tr>
  );
});

const PAS = 50;

export default function Anomalies() {
  const { etat, tableau } = useDonnees();
  const [filtre, setFiltre] = useState({ methode: "tous", sens: "tous", texte: "" });
  const [visibles, setVisibles] = useState(PAS);
  const filtreDiffere = useDeferredValue(filtre);
  const tous = useMemo(() => preparerCas(tableau?.anomalies?.cas ?? []), [tableau]);
  const cas = useMemo(() => filtrerAnomalies(tous, filtreDiffere), [tous, filtreDiffere]);
  const vue = useMemo(() => filtrerAnomalies(tous, { methode: filtreDiffere.methode, sens: filtreDiffere.sens }),
    [tous, filtreDiffere.methode, filtreDiffere.sens]);
  // Le nuage (le plus lourd) se met a jour dans un second passage, apres le tableau et la repartition.
  const vueNuage = useDeferredValue(vue);
  const cleNuage = useDeferredValue(`${filtreDiffere.methode}-${filtreDiffere.sens}`);
  const compte = useMemo(() => ({ tous: tableau?.anomalies?.total ?? 0, ...(tableau?.anomalies?.par_methode ?? {}) }), [tableau]);
  const maj = useCallback((cle) => (v) => { setFiltre((f) => ({ ...f, [cle]: v })); setVisibles(PAS); }, []);
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  if (!tableau?.anomalies) return <DonneesAbsentes />;

  const enCours = filtre !== filtreDiffere;
  const exporter = () => telechargerCsv("prix-anormaux.csv", cas.map((a) => ({
    code: a.code, nom: a.nom, molecule: a.dci, forme: a.forme, statut: a.statut, methodes: a.methodes,
    prix_reel_dh: a.ppv, prix_predit_dh: a.prix_predit, ecart: a.ratio })));

  return (
    <div className="grid grid-cols-1 gap-5">
      <ActionEnTete>
        <button onClick={exporter} className="bouton py-2 text-xs"><Download className="size-3.5" />Exporter {nombre(cas.length)} lignes</button>
      </ActionEnTete>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi index={0} titre="Prix signalés" icone={TriangleAlert} valeur={tableau.anomalies.total} tonPuce="orange"
          puce={`${nombre((tableau.anomalies.total / tableau.statistiques.resume.n) * 100, 1)} %`} pied="du référentiel préparé" />
        <Kpi index={1} titre="Les deux méthodes" icone={ShieldAlert} valeur={compte["les deux"] ?? 0} puce="à vérifier d'abord" pied="Équivalents et modèle d'accord" />
        <Kpi index={2} titre="Équivalents (T11)" icone={Users} valeur={compte.equivalents ?? 0} pied={`Seuil × ${tableau.parametres?.anomalies?.seuil_equivalents ?? 2} contre la médiane des équivalents`} />
        <Kpi index={3} titre="Modèle (T12)" icone={Brain} valeur={compte.modele ?? 0} pied={`Seuil × ${tableau.parametres?.anomalies?.seuil_modele ?? 2}, prédiction hors échantillon`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <CarteEcarts tous={vue} />
        <Nuage tous={tous} vue={vueNuage} cle={cleNuage} compte={compte} />
      </div>

      <Carte index={6} className="carte-plein" survol={false}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Segment nom="methode" valeur={filtre.methode} onChange={maj("methode")}
            options={METHODES.map(([v, t]) => [v, <>{t} <span className="opacity-60">{nombre(compte[v] ?? 0)}</span></>])} />
          <Segment nom="sens" valeur={filtre.sens} onChange={maj("sens")}
            options={[["tous", "Tous"], ["cher", "Trop chers"], ["bas", "Trop bas"]]} />
          <div className="relative ml-auto w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gris" />
            <input className="champ pl-10" placeholder="Nom ou molécule" value={filtre.texte}
              onChange={(e) => maj("texte")(e.target.value)} aria-label="Filtrer les prix anormaux" />
          </div>
        </div>
        <div className={`defile max-h-[32rem] overflow-auto transition-opacity duration-150 ${enCours ? "opacity-60" : ""}`}>
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-[#f7f8f2] text-xs text-gris">
              <tr>
                <th className="py-2 pr-3 font-medium">Médicament</th>
                <th className="py-2 pr-3 font-medium">Méthodes</th>
                <th className="py-2 pr-3 text-right font-medium">Réel</th>
                <th className="py-2 pr-3 text-right font-medium">Prédit</th>
                <th className="w-44 py-2 pr-3 font-medium">Écart</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {cas.slice(0, visibles).map((a) => <Ligne key={a.cle} a={a} />)}
            </tbody>
          </table>
          {cas.length === 0 && <p className="py-10 text-center text-sm text-gris">Aucun prix ne correspond à ces filtres.</p>}
          {cas.length > visibles && (
            <div className="py-3 text-center">
              <button onClick={() => setVisibles((v) => v + PAS)} className="bouton bouton-clair py-2 text-xs">
                Afficher {nombre(Math.min(PAS, cas.length - visibles))} de plus
              </button>
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-gris">{nombre(Math.min(cas.length, visibles))} affichés sur {nombre(cas.length)} · triés par écart décroissant</p>
      </Carte>
    </div>
  );
}

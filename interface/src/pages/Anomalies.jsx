import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Cell, Pie, PieChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { Barre, Carte, ChiffreAnime, DonneesAbsentes, EnTete, InfoBulle } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre } from "../format.js";

const METHODES = [["tous", "Toutes"], ["les deux", "Les deux"], ["equivalents", "Équivalents"], ["modele", "Modèle"]];
const COULEURS_METHODES = { "les deux": "#111311", equivalents: "#ff8a4c", modele: "#8fbf12" };

/** Filtre et tri des cas, isoles pour les tests. */
export function filtrerAnomalies(cas, { methode = "tous", sens = "tous", texte = "" }) {
  const t = texte.trim().toUpperCase();
  return cas
    .map((a) => ({ ...a, ratio: a.rapport_modele ?? a.rapport_equivalents }))
    .filter((a) => methode === "tous" || a.methodes === methode)
    .filter((a) => sens === "tous" || (sens === "cher" ? a.ratio >= 1 : a.ratio < 1))
    .filter((a) => !t || a.nom.includes(t) || a.dci.includes(t))
    .sort((a, b) => Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio)));
}

function Segment({ valeur, options, onChange, nom }) {
  return (
    <div className="flex gap-1 rounded-full bg-fond p-1" role="group" aria-label={nom}>
      {options.map(([v, etiquette]) => (
        <button key={v} onClick={() => onChange(v)}
          className={`relative rounded-full px-3 py-1.5 text-xs font-semibold ${valeur === v ? "text-white" : "text-gris"}`}>
          {valeur === v && <motion.span layoutId={`seg-${nom}`} className="absolute inset-0 rounded-full bg-encre" />}
          <span className="relative">{etiquette}</span>
        </button>
      ))}
    </div>
  );
}

export default function Anomalies() {
  const { etat, tableau } = useDonnees();
  const [filtre, setFiltre] = useState({ methode: "tous", sens: "tous", texte: "" });
  const cas = useMemo(() => filtrerAnomalies(tableau?.anomalies?.cas ?? [], filtre), [tableau, filtre]);
  if (etat === "chargement") return <p className="text-sm text-gris">Chargement…</p>;
  if (!tableau?.anomalies) return <DonneesAbsentes />;

  const parMethode = Object.entries(tableau.anomalies.par_methode).map(([nom, n]) => ({ nom, n }));
  const points = cas.filter((a) => a.prix_predit > 0).map((a) => ({ ...a, x: a.prix_predit, y: a.ppv }));
  const maj = (cle) => (v) => setFiltre((f) => ({ ...f, [cle]: v }));

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-4">
        <Carte index={0} className="carte-orange">
          <p className="text-sm font-semibold">Prix signalés</p>
          <p className="mt-4 text-5xl font-semibold"><ChiffreAnime valeur={tableau.anomalies.total} /></p>
          <p className="mt-2 text-xs text-encre/70">Méthode des équivalents (T11) et modèle hors échantillon (T12)</p>
        </Carte>
        <Carte index={1} className="carte lg:col-span-1">
          <EnTete titre="Par méthode" />
          <div className="flex items-center gap-3">
            <div className="size-28">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={parMethode} dataKey="n" nameKey="nom" innerRadius={30} outerRadius={52} paddingAngle={3} stroke="none">
                    {parMethode.map((p) => <Cell key={p.nom} fill={COULEURS_METHODES[p.nom] ?? "#d9ddd2"} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="grid gap-1.5 text-xs">
              {parMethode.map((p) => (
                <li key={p.nom} className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: COULEURS_METHODES[p.nom] }} />
                  <span className="capitalize">{p.nom}</span><b className="ml-auto pl-2">{nombre(p.n)}</b>
                </li>
              ))}
            </ul>
          </div>
        </Carte>
        <Carte index={2} className="carte lg:col-span-2">
          <EnTete titre="Prix réel contre prix prédit" sousTitre="Chaque point est un prix signalé ; la diagonale = prix attendu (échelles log)" />
          <div className="h-36">
            <ResponsiveContainer>
              <ScatterChart margin={{ left: -10, right: 8, top: 4 }}>
                <XAxis type="number" dataKey="x" scale="log" domain={["auto", "auto"]} axisLine={false} tickLine={false}
                  tickFormatter={(v) => nombre(v)} name="Prédit" />
                <YAxis type="number" dataKey="y" scale="log" domain={["auto", "auto"]} axisLine={false} tickLine={false}
                  tickFormatter={(v) => nombre(v)} name="Réel" />
                <ZAxis range={[28, 28]} />
                <Tooltip content={<InfoBulle rendu={(a) => (
                  <><b>{a.nom}</b><br />Réel {dh(a.ppv)} · prédit {dh(a.prix_predit)}</>)} />} />
                <Scatter data={points} animationDuration={900}>
                  {points.map((p) => <Cell key={p.code} fill={p.ratio >= 1 ? "#ff8a4c" : "#8fbf12"} fillOpacity={0.75} />)}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Carte>
      </div>

      <Carte index={3} className="carte">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Segment nom="methode" valeur={filtre.methode} options={METHODES} onChange={maj("methode")} />
          <Segment nom="sens" valeur={filtre.sens} onChange={maj("sens")}
            options={[["tous", "Tous"], ["cher", "Trop chers"], ["bas", "Trop bas"]]} />
          <div className="relative ml-auto w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gris" />
            <input className="champ pl-10" placeholder="Nom ou molécule" value={filtre.texte}
              onChange={(e) => maj("texte")(e.target.value)} aria-label="Filtrer les prix anormaux" />
          </div>
        </div>
        <div className="defile max-h-[32rem] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white text-xs text-gris">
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
              {cas.slice(0, 150).map((a) => (
                <tr key={`${a.code}-${a.methodes}`} className="border-t border-ligne hover:bg-fond/60">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{a.nom}</p>
                    <p className="text-xs text-gris">{a.dci} · {a.forme} · {a.statut === "P" ? "princeps" : "générique"}</p>
                  </td>
                  <td className="pr-3"><span className="puce capitalize">{a.methodes}</span></td>
                  <td className="pr-3 text-right font-medium chiffres">{dh(a.ppv)}</td>
                  <td className="pr-3 text-right text-gris chiffres">{dh(a.prix_predit)}</td>
                  <td className="pr-3">
                    <div className="flex items-center gap-2">
                      {a.ratio >= 1 ? <ArrowUp className="size-3.5 text-corail" /> : <ArrowDown className="size-3.5 text-citron-fonce" />}
                      <span className="w-12 text-xs font-semibold chiffres">× {nombre(a.ratio, 2)}</span>
                      <div className="flex-1">
                        <Barre part={Math.min(1, Math.abs(Math.log10(a.ratio)) / 1.5)} couleur={a.ratio >= 1 ? "#ff8a4c" : "#8fbf12"} />
                      </div>
                    </div>
                  </td>
                  <td className="text-right"><Link to={`/prediction?code=${a.code}`} className="bouton px-3 py-1.5 text-xs">Expliquer</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          {cas.length === 0 && <p className="py-10 text-center text-sm text-gris">Aucun prix ne correspond à ces filtres.</p>}
        </div>
        <p className="mt-3 text-xs text-gris">{nombre(Math.min(cas.length, 150))} affichés sur {nombre(cas.length)} · triés par écart décroissant</p>
      </Carte>
    </div>
  );
}

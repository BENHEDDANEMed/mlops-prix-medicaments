// Pages /connexion et /inscription (reprises du projet immobilier : CadreAuth, Connexion, Inscription),
// adaptees au style de la plateforme : coque sombre, panneau creme, accents citron, entree floue.
import { motion, useReducedMotion } from "framer-motion";
import { Activity, CircleAlert, Eye, EyeOff, LoaderCircle, LogIn, ShieldCheck, TriangleAlert, UserPlus } from "lucide-react";
import { useId, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { Logo } from "../composants/Cadre.jsx";
import { entree } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { nombre } from "../format.js";

// Memes regles que le schema Pydantic « Inscription » (service/auth.py).
const MOTIF_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// eslint-disable-next-line react-refresh/only-export-components
export function verifierInscription({ nom, email, motDePasse }) {
  const erreurs = {};
  if (nom.trim().length < 2) erreurs.nom = "Au moins 2 caractères.";
  if (!MOTIF_EMAIL.test(email.trim())) erreurs.email = "Adresse email invalide.";
  if (motDePasse.length < 8) erreurs.motDePasse = "Au moins 8 caractères.";
  if (new TextEncoder().encode(motDePasse).length > 72) erreurs.motDePasse = "Au plus 72 octets.";
  return erreurs;
}

function Apercu() {
  const { tableau } = useDonnees();
  const r2 = tableau?.metriques?.candidat?.r2_log;
  const chiffres = [
    { icone: Activity, valeur: nombre(tableau?.statistiques?.resume?.n), libelle: "médicaments CNOPS" },
    { icone: ShieldCheck, valeur: r2 !== undefined ? `${Math.round(r2 * 100)} %` : "–", libelle: "R² log du modèle" },
    { icone: TriangleAlert, valeur: tableau?.anomalies ? nombre(tableau.anomalies.total) : "–", libelle: "prix à vérifier" },
  ];
  return (
    <div className="carte-sombre relative hidden min-h-[34rem] flex-col justify-between overflow-hidden p-8 md:flex">
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-citron/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-16 size-72 rounded-full bg-orange/20 blur-3xl" />
      <Logo />
      <div className="relative">
        <p className="text-xs font-semibold tracking-wider text-citron uppercase">MLOps · prix des médicaments</p>
        <p className="mt-3 text-[1.7rem] leading-tight font-semibold">
          Estimer, expliquer et surveiller le prix public des médicaments au Maroc.
        </p>
        <ul className="mt-7 grid grid-cols-3 gap-3">
          {chiffres.map(({ icone: Icone, valeur, libelle }, i) => (
            <motion.li key={libelle} {...entree(i + 2)} className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
              <Icone className="size-4 text-citron" />
              <p className="mt-2 text-xl font-semibold">{valeur}</p>
              <p className="text-[0.68rem] text-white/50">{libelle}</p>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function CadreAuth({ titre, sousTitre, children }) {
  const reduit = useReducedMotion();
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <motion.div className="panneau grid w-full max-w-5xl gap-3 p-3 md:grid-cols-[1fr_1.05fr]"
        initial={reduit ? false : { opacity: 0, y: 18, filter: "blur(10px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <div className="mb-8 md:hidden"><span className="inline-block rounded-2xl bg-coque px-3 py-2"><Logo /></span></div>
          <h1 className="text-[1.9rem] leading-tight font-semibold">{titre}</h1>
          <p className="mt-2 mb-7 text-sm text-gris">{sousTitre}</p>
          {children}
        </div>
        <Apercu />
      </motion.div>
    </div>
  );
}

function Champ({ label, type = "text", erreur, aide, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const motDePasse = type === "password";
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input id={id} type={motDePasse && visible ? "text" : type} aria-invalid={Boolean(erreur)}
          aria-describedby={erreur || aide ? `${id}-info` : undefined}
          className={`champ py-3 ${motDePasse ? "pr-12" : ""} ${erreur ? "!border-corail" : ""}`} {...props} />
        {motDePasse && (
          <button type="button" onClick={() => setVisible(!visible)}
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-gris hover:bg-fond">
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {(erreur || aide) && (
        <p id={`${id}-info`} className={`mt-1.5 text-xs ${erreur ? "text-[#c2410c]" : "text-gris"}`}>{erreur || aide}</p>
      )}
    </div>
  );
}

function MessageErreur({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-2 rounded-2xl border border-[#ffd7b3] bg-[#fff0e2] px-4 py-3 text-sm text-[#a2470b]">
      <CircleAlert className="mt-0.5 size-4 shrink-0" /><span>{children}</span>
    </div>
  );
}

function BoutonEnvoi({ envoi, desactive, icone: Icone, texte, texteEnvoi }) {
  return (
    <button type="submit" disabled={envoi || desactive} className="bouton bouton-citron mt-2 w-full py-3.5">
      {envoi ? <LoaderCircle className="size-4 animate-spin" /> : <Icone className="size-4" />}
      {envoi ? texteEnvoi : texte}
    </button>
  );
}

export function Connexion() {
  const { utilisateur, connexion } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);

  if (utilisateur && !envoi) return <Navigate to={location.state?.depuis || "/"} replace />;

  async function envoyer(e) {
    e.preventDefault();
    setErreur("");
    setEnvoi(true);
    try {
      await connexion(email.trim(), motDePasse);
      navigate(location.state?.depuis || "/", { replace: true });
    } catch (err) {
      setErreur(err.message);
      setEnvoi(false);
    }
  }

  return (
    <CadreAuth titre="Bon retour" sousTitre="Connectez-vous pour accéder au tableau de bord et aux prédictions.">
      <form onSubmit={envoyer} noValidate>
        <MessageErreur>{erreur}</MessageErreur>
        <Champ label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Champ label="Mot de passe" type="password" autoComplete="current-password" value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)} required />
        <BoutonEnvoi envoi={envoi} desactive={!email || !motDePasse} icone={LogIn} texte="Se connecter" texteEnvoi="Connexion…" />
      </form>
      <p className="mt-6 text-center text-sm text-gris">
        Pas encore de compte ? <Link to="/inscription" state={location.state} className="font-semibold text-encre underline-offset-4 hover:underline">Créer un compte</Link>
      </p>
    </CadreAuth>
  );
}

export function Inscription() {
  const { utilisateur, inscription } = useAuth();
  const navigate = useNavigate();
  const [champs, setChamps] = useState({ nom: "", email: "", motDePasse: "" });
  const [erreurs, setErreurs] = useState({});
  const [erreurApi, setErreurApi] = useState("");
  const [envoi, setEnvoi] = useState(false);

  if (utilisateur && !envoi) return <Navigate to="/" replace />;

  function modifier(cle, valeur) {
    const suivants = { ...champs, [cle]: valeur };
    setChamps(suivants);
    if (erreurs[cle]) setErreurs(verifierInscription(suivants));
  }

  async function envoyer(e) {
    e.preventDefault();
    setErreurApi("");
    const trouvees = verifierInscription(champs);
    setErreurs(trouvees);
    if (Object.keys(trouvees).length) return;
    setEnvoi(true);
    try {
      await inscription(champs.nom.trim(), champs.email.trim(), champs.motDePasse);
      // Nouveau compte : toujours la vue d'ensemble, quelle que soit la page demandee avant.
      navigate("/", { replace: true });
    } catch (err) {
      setErreurApi(err.message);
      setEnvoi(false);
    }
  }

  return (
    <CadreAuth titre="Créer un compte" sousTitre="Un compte par membre de l'équipe ou du jury pour suivre la démonstration.">
      <form onSubmit={envoyer} noValidate>
        <MessageErreur>{erreurApi}</MessageErreur>
        <Champ label="Nom" autoComplete="name" value={champs.nom} onChange={(e) => modifier("nom", e.target.value)} erreur={erreurs.nom} />
        <Champ label="Email" type="email" autoComplete="email" value={champs.email} onChange={(e) => modifier("email", e.target.value)} erreur={erreurs.email} />
        <Champ label="Mot de passe" type="password" autoComplete="new-password" value={champs.motDePasse}
          onChange={(e) => modifier("motDePasse", e.target.value)} erreur={erreurs.motDePasse} aide="8 caractères minimum." />
        <BoutonEnvoi envoi={envoi} icone={UserPlus} texte="Créer mon compte" texteEnvoi="Création du compte…" />
      </form>
      <p className="mt-6 text-center text-sm text-gris">
        Déjà inscrit ? <Link to="/connexion" className="font-semibold text-encre underline-offset-4 hover:underline">Se connecter</Link>
      </p>
    </CadreAuth>
  );
}

/** Laisse passer un utilisateur connecte, sinon redirige vers /connexion (puis retour a la page demandee). */
export function RouteProtegee({ children }) {
  const { utilisateur, verification } = useAuth();
  const location = useLocation();
  if (verification) {
    return <div className="grid min-h-screen place-items-center"><LoaderCircle className="size-6 animate-spin text-citron" aria-label="Vérification de la session" /></div>;
  }
  if (!utilisateur) return <Navigate to="/connexion" replace state={{ depuis: location.pathname + location.search }} />;
  return children;
}

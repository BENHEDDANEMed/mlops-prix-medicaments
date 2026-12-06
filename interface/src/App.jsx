import { Route, Routes } from "react-router-dom";
import Cadre from "./composants/Cadre.jsx";
import { FournisseurDonnees } from "./donnees.jsx";
import Anomalies from "./pages/Anomalies.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Prediction from "./pages/Prediction.jsx";

export default function App() {
  return (
    <FournisseurDonnees>
      <Cadre>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/prediction" element={<Prediction />} />
          <Route path="/anomalies" element={<Anomalies />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </Cadre>
    </FournisseurDonnees>
  );
}

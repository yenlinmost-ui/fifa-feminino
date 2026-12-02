import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import RegisterStep2 from "@/pages/RegisterStep2";
import TicketsPage from "@/pages/TicketsPage";
import FlexPackagePage from "@/pages/FlexPackagePage";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/cadastro/passo-2" element={<RegisterStep2 />} />
          <Route path="/ingressos" element={<TicketsPage />} />
          <Route path="/pacotes/passaporte-flex" element={<FlexPackagePage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;

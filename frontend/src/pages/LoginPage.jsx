import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./login.css";

const COUNTRIES = [
  ["AFG", "Afghanistan"], ["ALB", "Albania"], ["ALG", "Algeria"],
  ["ASA", "American Samoa"], ["AND", "Andorra"], ["ANG", "Angola"],
  ["AIA", "Anguilla"], ["ATG", "Antigua and Barbuda"], ["ARG", "Argentina"],
  ["ARM", "Armenia"], ["ARU", "Aruba"], ["AUS", "Australia"], ["AUT", "Austria"],
  ["AZE", "Azerbaijan"], ["BAH", "Bahamas"], ["BHR", "Bahrain"], ["BAN", "Bangladesh"],
  ["BRB", "Barbados"], ["BLR", "Belarus"], ["BEL", "Belgium"], ["BLZ", "Belize"],
  ["BEN", "Benin"], ["BER", "Bermuda"], ["BHU", "Bhutan"], ["BOL", "Bolivia"],
  ["BIH", "Bosnia and Herzegovina"], ["BOT", "Botswana"], ["BRA", "Brazil"],
  ["VGB", "British Virgin Islands"], ["BRU", "Brunei Darussalam"], ["BUL", "Bulgaria"],
  ["BFA", "Burkina Faso"], ["BDI", "Burundi"], ["CPV", "Cabo Verde"], ["CAM", "Cambodia"],
  ["CMR", "Cameroon"], ["CAN", "Canada"], ["CAY", "Cayman Islands"],
  ["CTA", "Central African Republic"], ["CHA", "Chad"], ["CHI", "Chile"],
  ["CHN", "China PR"], ["TPE", "Chinese Taipei"], ["COL", "Colombia"], ["COM", "Comoros"],
  ["CGO", "Congo"], ["COD", "Congo DR"], ["COK", "Cook Islands"], ["CRC", "Costa Rica"],
  ["CIV", "Côte d'Ivoire"], ["CRO", "Croatia"], ["CUB", "Cuba"], ["CUW", "Curaçao"],
  ["CYP", "Cyprus"], ["CZE", "Czechia"], ["DEN", "Denmark"], ["DJI", "Djibouti"],
  ["DMA", "Dominica"], ["DOM", "Dominican Republic"], ["ECU", "Ecuador"], ["EGY", "Egypt"],
  ["SLV", "El Salvador"], ["ENG", "England"], ["EQG", "Equatorial Guinea"],
  ["ERI", "Eritrea"], ["EST", "Estonia"], ["SWZ", "Eswatini"], ["ETH", "Ethiopia"],
  ["FRO", "Faroe Islands"], ["FIJ", "Fiji"], ["FIN", "Finland"], ["FRA", "France"],
  ["GAB", "Gabon"], ["GAM", "Gambia"], ["GEO", "Georgia"], ["GER", "Germany"],
  ["GHA", "Ghana"], ["GIB", "Gibraltar"], ["GRE", "Greece"], ["GRN", "Grenada"],
  ["GUM", "Guam"], ["GUA", "Guatemala"], ["GUI", "Guinea"], ["GNB", "Guinea-Bissau"],
  ["GUY", "Guyana"], ["HAI", "Haiti"], ["HON", "Honduras"], ["HKG", "Hong Kong"],
  ["HUN", "Hungary"], ["ISL", "Iceland"], ["IND", "India"], ["IDN", "Indonesia"],
  ["IRN", "Iran"], ["IRQ", "Iraq"], ["ISR", "Israel"], ["ITA", "Italy"],
  ["JAM", "Jamaica"], ["JPN", "Japan"], ["JOR", "Jordan"], ["KAZ", "Kazakhstan"],
  ["KEN", "Kenya"], ["PRK", "Korea DPR"], ["KOR", "Korea Republic"], ["KOS", "Kosovo"],
  ["KUW", "Kuwait"], ["KGZ", "Kyrgyz Republic"], ["LAO", "Laos"], ["LVA", "Latvia"],
  ["LBN", "Lebanon"], ["LES", "Lesotho"], ["LBR", "Liberia"], ["LBY", "Libya"],
  ["LIE", "Liechtenstein"], ["LTU", "Lithuania"], ["LUX", "Luxembourg"], ["MAC", "Macau"],
  ["MAD", "Madagascar"], ["MWI", "Malawi"], ["MAS", "Malaysia"], ["MDV", "Maldives"],
  ["MLI", "Mali"], ["MLT", "Malta"], ["MTN", "Mauritania"], ["MRI", "Mauritius"],
  ["MEX", "Mexico"], ["MDA", "Moldova"], ["MNG", "Mongolia"], ["MNE", "Montenegro"],
  ["MSR", "Montserrat"], ["MAR", "Morocco"], ["MOZ", "Mozambique"], ["MYA", "Myanmar"],
  ["NAM", "Namibia"], ["NEP", "Nepal"], ["NED", "Netherlands"], ["NCL", "New Caledonia"],
  ["NZL", "New Zealand"], ["NCA", "Nicaragua"], ["NIG", "Niger"], ["NGA", "Nigeria"],
  ["MKD", "North Macedonia"], ["NIR", "Northern Ireland"], ["NOR", "Norway"],
  ["OMA", "Oman"], ["PAK", "Pakistan"], ["PLE", "Palestine"], ["PAN", "Panama"],
  ["PNG", "Papua New Guinea"], ["PAR", "Paraguay"], ["PER", "Peru"], ["PHI", "Philippines"],
  ["POL", "Poland"], ["POR", "Portugal"], ["PUR", "Puerto Rico"], ["QAT", "Qatar"],
  ["IRL", "Republic of Ireland"], ["ROU", "Romania"], ["RUS", "Russia"], ["RWA", "Rwanda"],
  ["SKN", "St. Kitts and Nevis"], ["LCA", "St. Lucia"],
  ["VIN", "St. Vincent and the Grenadines"], ["SAM", "Samoa"], ["SMR", "San Marino"],
  ["STP", "Sao Tome e Principe"], ["KSA", "Saudi Arabia"], ["SCO", "Scotland"],
  ["SEN", "Senegal"], ["SRB", "Serbia"], ["SEY", "Seychelles"], ["SLE", "Sierra Leone"],
  ["SGP", "Singapore"], ["SVK", "Slovakia"], ["SVN", "Slovenia"], ["SOL", "Solomon Islands"],
  ["SOM", "Somalia"], ["RSA", "South Africa"], ["SSD", "South Sudan"], ["ESP", "Spain"],
  ["SRI", "Sri Lanka"], ["SDN", "Sudan"], ["SUR", "Suriname"], ["SWE", "Sweden"],
  ["SUI", "Switzerland"], ["SYR", "Syria"], ["TAH", "Tahiti"], ["TJK", "Tajikistan"],
  ["TAN", "Tanzania"], ["THA", "Thailand"], ["TLS", "Timor-Leste"], ["TOG", "Togo"],
  ["TGA", "Tonga"], ["TRI", "Trinidad and Tobago"], ["TUN", "Tunisia"], ["TUR", "Türkiye"],
  ["TKM", "Turkmenistan"], ["TCA", "Turks and Caicos Islands"], ["UGA", "Uganda"],
  ["UKR", "Ukraine"], ["UAE", "United Arab Emirates"], ["URU", "Uruguay"], ["USA", "USA"],
  ["VIR", "US Virgin Islands"], ["UZB", "Uzbekistan"], ["VAN", "Vanuatu"],
  ["VEN", "Venezuela"], ["VIE", "Vietnam"], ["WAL", "Wales"], ["YEM", "Yemen"],
  ["ZAM", "Zambia"], ["ZIM", "Zimbabwe"],
];

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const YEARS = Array.from({ length: 101 }, (_, i) => 2026 - i);
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export default function LoginPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstname: "",
    lastname: "",
    email: "",
    day: "",
    month: "",
    year: "",
    country: "",
    gender: "",
    language: "",
  });

  const update = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const emailValid = useMemo(
    () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()),
    [form.email]
  );

  const allFilled = useMemo(() => {
    return (
      form.firstname.trim() &&
      form.lastname.trim() &&
      emailValid &&
      form.day &&
      form.month &&
      form.year &&
      form.country &&
      form.gender &&
      form.language
    );
  }, [form, emailValid]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!allFilled) return;
    navigate("/cadastro/passo-2");
  };

  return (
    <div data-testid="login-page" className="fifa-login-root">
      <main className="fifa-login-container">
        {/* Lado esquerdo — imagem + texto */}
        <section
          className="fifa-login-image"
          style={{ backgroundImage: "url(/home-assets/img-1.jpeg)" }}
        >
          <div className="fifa-login-image-overlay" />
          <div className="fifa-login-image-content">
            <div className="fifa-login-brand">FIFA ID</div>
            <div className="fifa-login-headline">
              <h1>O futebol na ponta dos seus dedos.</h1>
              <p>
                Cadastre-se para acessar ingressos, jogar games e ficar atualizado
                sobre a Copa do Mundo Feminina da FIFA Brasil 2027™!
              </p>
            </div>
            <div />
          </div>
        </section>

        {/* Lado direito — formulário */}
        <section className="fifa-login-content">
          <div className="fifa-login-form-wrapper">
            <div className="fifa-login-steps">
              <div className="fifa-login-step active" />
              <div className="fifa-login-step" />
            </div>

            <div className="fifa-login-title">
              <h1>Cadastre-se</h1>
              <h2 className="fifa-login-subtitle">Passo 1 de 2</h2>
              <h3 className="fifa-login-section-title">Detalhes pessoais</h3>
            </div>

            <form onSubmit={handleSubmit} className="fifa-login-form" noValidate>
              <div className="fifa-field">
                <label htmlFor="firstname">Nome próprio</label>
                <input
                  type="text"
                  id="firstname"
                  name="firstname"
                  value={form.firstname}
                  onChange={update("firstname")}
                  autoComplete="given-name"
                />
              </div>

              <div className="fifa-field">
                <label htmlFor="lastname">Sobrenome</label>
                <input
                  type="text"
                  id="lastname"
                  name="lastname"
                  value={form.lastname}
                  onChange={update("lastname")}
                  autoComplete="family-name"
                />
              </div>

              <div className="fifa-field">
                <label htmlFor="email">E-mail</label>
                <p className="fifa-field-hint">Este será o seu FIFA ID</p>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={form.email}
                  onChange={update("email")}
                  autoComplete="email"
                />
              </div>

              <div className="fifa-field">
                <label>Data de nascimento</label>
                <div className="fifa-field-row">
                  <select
                    name="day"
                    value={form.day}
                    onChange={update("day")}
                    aria-label="Dia"
                  >
                    <option value="" disabled hidden>Dia</option>
                    {DAYS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    name="month"
                    value={form.month}
                    onChange={update("month")}
                    aria-label="Mês"
                  >
                    <option value="" disabled hidden>Mês</option>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i + 1}>{m}</option>
                    ))}
                  </select>
                  <select
                    name="year"
                    value={form.year}
                    onChange={update("year")}
                    aria-label="Ano"
                  >
                    <option value="" disabled hidden>Ano</option>
                    {YEARS.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="fifa-field">
                <label htmlFor="country">País de residência</label>
                <select
                  id="country"
                  name="country"
                  value={form.country}
                  onChange={update("country")}
                >
                  <option value="" disabled hidden>Escolha o país</option>
                  {COUNTRIES.map(([code, name]) => (
                    <option key={code} value={code}>{name}</option>
                  ))}
                </select>
              </div>

              <div className="fifa-field">
                <label htmlFor="gender">Gênero</label>
                <select
                  id="gender"
                  name="gender"
                  value={form.gender}
                  onChange={update("gender")}
                >
                  <option value="" disabled hidden>Selecione o seu gênero</option>
                  <option value="male">Masculino</option>
                  <option value="female">Feminino</option>
                  <option value="other">Outro</option>
                  <option value="prefer-not-to-say">Prefiro não dizer</option>
                </select>
              </div>

              <div className="fifa-field">
                <label htmlFor="language">Idioma de preferência</label>
                <select
                  id="language"
                  name="language"
                  value={form.language}
                  onChange={update("language")}
                >
                  <option value="" disabled hidden>Escolha um idioma</option>
                  <option value="pt">Português</option>
                  <option value="en-GB">English</option>
                  <option value="es">Español</option>
                </select>
              </div>

              <div className="fifa-submit">
                <button
                  type="submit"
                  className="fifa-btn-primary"
                  disabled={!allFilled}
                  data-testid="btn-continue"
                >
                  Continuar
                </button>
              </div>
            </form>

            <div className="fifa-login-footer">
              <a href="#">Termos</a>
              <span>&nbsp;|&nbsp;</span>
              <a href="#">Privacidade</a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

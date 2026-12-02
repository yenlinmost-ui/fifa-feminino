// Passaporte Seleção Brasileira — 3 jogos fixos do Brasil na fase de grupos (Grupo A)
import { CATEGORIES as FLEX_CATEGORIES } from "./flexGames";

export const BRAZIL_GAMES = [
  {
    id: 1,
    label: "Jogo 1",
    teams: "Brasil vs Equipe B",
    dateText: "qui 24 de jun de 2027",
    shortDate: "Qui 24 Jun 2027",
    venue: "Estádio do Maracanã",
    city: "Rio de Janeiro",
  },
  {
    id: 18,
    label: "Jogo 18",
    teams: "Brasil vs Equipe B",
    dateText: "ter 29 de jun de 2027",
    shortDate: "Ter 29 Jun 2027",
    venue: "Arena Itaquera",
    city: "São Paulo",
  },
  {
    id: 34,
    label: "Jogo 34",
    teams: "Equipe A vs Brasil",
    dateText: "dom 4 de jul de 2027",
    shortDate: "Dom 4 Jul 2027",
    venue: "Estádio Nacional",
    city: "Brasília",
  },
];

// Preço (meia | inteira) por PACOTE (3 jogos)
// Meia-entrada é 50% da inteira (padrão brasileiro). Acessibilidade segue o mesmo
// esquema do Passaporte Flex (valores reduzidos).
export const BRAZIL_CATEGORIES = [
  {
    id: "cat1",
    name: "Categoria 1",
    barColor: FLEX_CATEGORIES.find((c) => c.id === "cat1").barColor,
    priceHalf: 202.5,
    priceFull: 405,
    description: "",
    disabled: false,
  },
  {
    id: "cat2",
    name: "Categoria 2",
    barColor: FLEX_CATEGORIES.find((c) => c.id === "cat2").barColor,
    priceHalf: 145,
    priceFull: 290,
    description: "",
    disabled: false,
  },
  {
    id: "cat3",
    name: "Categoria 3",
    barColor: FLEX_CATEGORIES.find((c) => c.id === "cat3").barColor,
    priceHalf: 102.5,
    priceFull: 205,
    description: "",
    disabled: false,
  },
  {
    id: "cadeirante",
    name: "Usuário de cadeira de rodas",
    barColor: FLEX_CATEGORIES.find((c) => c.id === "cadeirante").barColor,
    priceHalf: null,
    priceFull: 102.5,
    description: "É necessário apresentar um comprovante de cumprimento dos requisitos. Espaço reservado para usuários de cadeiras de rodas, incluindo scooters de mobilidade.",
    disabled: false,
  },
  {
    id: "extralargo",
    name: "Acessibilidade com assento extralargo",
    barColor: FLEX_CATEGORIES.find((c) => c.id === "extralargo").barColor,
    priceHalf: null,
    priceFull: 102.5,
    description: "É necessário apresentar um comprovante de cumprimento dos requisitos. Assentos mais amplos para adultos (maiores de 18 anos), IMC mínimo de 40 kg/m².",
    disabled: false,
  },
];

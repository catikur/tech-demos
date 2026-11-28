import type { FamilyTree } from "../core/types.ts";

/**
 * "Örnek ailesi": a wholly fictional family. The people and the anecdotes are
 * invented; places and world events are historical, and every "source" in the
 * app is a mock citation for demo purposes.
 */
export const EXAMPLE_FAMILY: FamilyTree = {
  title: "Örnek ailesi: Üsküp, Girit ve Kars'tan Ankara'ya",
  subject: "p0",
  fictional: true,
  people: [
    { id: "p0", given: "Deniz", surname: "Örnek", sex: "K", birth: { year: 1994, place: "ankara" }, father: "pF", mother: "pM" },
    { id: "pF", given: "Kerem", surname: "Örnek", sex: "E", birth: { year: 1963, place: "bursa" }, father: "pFF", mother: "pFM" },
    { id: "pM", given: "Selin", surname: "Örnek", sex: "K", birth: { year: 1967, place: "ankara" }, father: "pMF", mother: "pMM" },
    { id: "pFF", given: "Rıza", surname: "Örnek", sex: "E", birth: { year: 1930, place: "bursa" }, death: { year: 2004 }, father: "pFFF", mother: "pFFM" },
    { id: "pFM", given: "Nermin", surname: "Örnek", sex: "K", birth: { year: 1934, place: "ayvalik" }, death: { year: 2015 }, father: "pFMF", mother: "pFMM" },
    { id: "pFFF", given: "Osman", surname: "Örnek", sex: "E", birth: { year: 1901, place: "uskup" }, death: { year: 1972 } },
    { id: "pFFM", given: "Hatice", surname: "Örnek", sex: "K", birth: { year: 1905, place: "uskup" }, death: { year: 1981 } },
    { id: "pFMF", given: "Mustafa", surname: "Zeytinci", sex: "E", birth: { year: 1898, place: "kandiye" }, death: { year: 1969 } },
    { id: "pFMM", given: "Zeynep", surname: "Zeytinci", sex: "K", birth: { year: 1903, place: "kandiye" }, death: { year: 1988 } },
    { id: "pMF", given: "Yusuf", surname: "Aydın", sex: "E", birth: { year: 1936, place: "kars" }, death: { year: 2011 }, father: "pMFF" },
    { id: "pMM", given: "Gülsüm", surname: "Aydın", sex: "K", birth: { year: 1940, place: "kars" }, death: { year: 2019 } },
    { id: "pMFF", given: "Hüseyin", surname: "Aydın", sex: "E", birth: { year: 1908, place: "kars" }, death: { year: 1980 } },
  ],
  stories: [
    {
      id: "st1",
      personIds: ["pFFF", "pFFM"],
      text: "Osman ile Hatice'nin aileleri 1913'te Üsküp'ten trenle Selanik'e, oradan vapurla Mudanya'ya geçti; yanlarında yalnızca bir bakır kazan vardı.",
      year: 1913,
      from: "uskup",
      to: "bursa",
    },
    {
      id: "st2",
      personIds: ["pFMF", "pFMM"],
      text: "Mustafa ile Zeynep 1924'te Kandiye'den Ayvalık'a gelirken bir torba zeytin fidanı getirdi.",
      year: 1924,
      from: "kandiye",
      to: "ayvalik",
    },
    {
      id: "st3",
      personIds: ["pMFF"],
      text: "Hüseyin dede çocukken Kars'ta Rusça bir okulda okuduğunu anlatırdı.",
      year: 1916,
    },
    {
      id: "st4",
      personIds: ["pMF", "pMM"],
      text: "Yusuf 1962 kışında Ankara'da bir inşaatta iş buldu; Gülsüm bir yıl sonra yanına geldi.",
      year: 1962,
      from: "kars",
      to: "ankara",
    },
  ],
};

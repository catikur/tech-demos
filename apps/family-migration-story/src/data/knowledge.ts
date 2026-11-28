import type { KnowledgeItem, Source, WorldEvent } from "../core/types.ts";

/**
 * Mock archive. The historical statements are general knowledge about the
 * places; the citations are representative placeholders ("temsilî künye"), not
 * real catalogue numbers. A real run would fill these from live archives.
 */
export const SOURCES: Source[] = [
  { id: "s-salname-kosova", kind: "salname", title: "Kosova Vilayeti Salnamesi (temsilî künye)", note: "Gerçek araştırmada salnamenin yılı ve sayfası buraya yazılır.", mock: true },
  { id: "s-salname-hudavendigar", kind: "salname", title: "Hüdavendigâr Vilayeti Salnamesi (temsilî künye)", note: "Bursa ve çevresi için idari ve iktisadi bilgiler.", mock: true },
  { id: "s-salname-girit", kind: "salname", title: "Girit Vilayeti Salnamesi (temsilî künye)", note: "Kandiye sancağı için idari bilgiler.", mock: true },
  { id: "s-wd-places", kind: "wikidata", title: "Wikidata yer kayıtları (temsilî)", note: "Yer adlarının farklı dillerdeki biçimleri ve koordinatları.", mock: true },
  { id: "s-dp-balkan", kind: "dergipark", title: "DergiPark: Balkan Savaşları muhacirleri ve Anadolu'da iskân (temsilî makale)", note: "Akademik makale; demo için temsilî künye.", mock: true },
  { id: "s-dp-mubadele", kind: "dergipark", title: "DergiPark: Girit mübadilleri ve Ege kıyısında iskân (temsilî makale)", note: "Akademik makale; demo için temsilî künye.", mock: true },
  { id: "s-dp-kars", kind: "dergipark", title: "DergiPark: Rus idaresinde Kars (1878–1918) (temsilî makale)", note: "Akademik makale; demo için temsilî künye.", mock: true },
  { id: "s-ia-bursa", kind: "internet-archive", title: "Internet Archive: Bursa ipekçiliği üzerine dönem raporu (temsilî)", note: "Dijitalleştirilmiş kitap; demo için temsilî künye.", mock: true },
  { id: "s-ia-kars", kind: "internet-archive", title: "Internet Archive: Kars oblastı istatistik yıllığı (temsilî)", note: "Dijitalleştirilmiş kitap; demo için temsilî künye.", mock: true },
  { id: "s-ans-lozan", kind: "ansiklopedi", title: "Türk ve Rum halklarının mübadelesine dair sözleşme, ansiklopedi maddesi (temsilî)", note: "İkincil kaynak.", mock: true },
  { id: "s-ans-ankara", kind: "ansiklopedi", title: "Ankara'nın başkent oluşu, ansiklopedi maddesi (temsilî)", note: "İkincil kaynak.", mock: true },
  { id: "s-resmi-soyadi", kind: "gazete", title: "Resmî Gazete: Soyadı Kanunu, 1934 (temsilî künye)", note: "Kanun metni.", mock: true },
  { id: "s-nufus-1927", kind: "nufus", title: "1927 Genel Nüfus Sayımı yayınları (temsilî)", note: "Cumhuriyet'in ilk nüfus sayımı.", mock: true },
  { id: "s-gazete-ankara", kind: "gazete", title: "Gazete arşivi: Ankara'da gecekondu haberleri, 1960'lar (temsilî)", note: "Dönem basını.", mock: true },
];

export const AILE_SOURCE: Source = {
  id: "s-aile",
  kind: "aile",
  title: "Aile görüşmesi (Kayıt aşamasında anlatılanlar)",
  note: "Ailenin kendi anlatısı; belgeyle doğrulanmadı.",
  mock: true,
};

/** place "*" items attach to wherever the family lived that year. */
export const KNOWLEDGE: KnowledgeItem[] = [
  // Üsküp
  { id: "k-usk-rail", place: "uskup", year: 1873, topic: "ekonomi", text: "Selanik'ten kuzeye uzanan demiryolu 1873'te Üsküp'e ulaştı; şehir Vardar vadisinin ticaret durağı oldu.", chip: "1873 · Selanik–Üsküp demiryolu", confidence: "belgeli", sources: ["s-wd-places", "s-salname-kosova"] },
  { id: "k-usk-center", place: "uskup", year: 1900, topic: "nufus", text: "Yüzyıl başında Üsküp, Kosova vilayetinin merkeziydi; Müslüman, Bulgar, Sırp, Arnavut ve Yahudi mahalleleri aynı çarşıyı paylaşıyordu.", chip: "Kosova vilayeti merkezi", confidence: "belgeli", sources: ["s-salname-kosova"] },
  { id: "k-usk-1912", place: "uskup", year: 1912, date: "1912-10-26", topic: "savas", text: "Birinci Balkan Savaşı'nda Kumanova yenilgisinin ardından Sırp ordusu 26 Ekim 1912'de Üsküp'e girdi.", chip: "26 Ekim 1912 · Sırp ordusu Üsküp'te", confidence: "belgeli", sources: ["s-dp-balkan"] },
  { id: "k-usk-1913", place: "uskup", year: 1913, date: "1913-08-10", topic: "sinir", text: "10 Ağustos 1913'te imzalanan Bükreş Antlaşması ile Üsküp Sırbistan'ın sınırları içinde kaldı.", chip: "10 Ağustos 1913 · Bükreş Antlaşması", confidence: "belgeli", sources: ["s-dp-balkan", "s-wd-places"] },
  { id: "k-usk-1963", place: "uskup", year: 1963, date: "1963-07-26", topic: "afet", text: "26 Temmuz 1963 depremi Üsküp'ün büyük bölümünü yıktı.", confidence: "belgeli", sources: ["s-wd-places"] },
  // Selanik (transit)
  { id: "k-sel-port", place: "selanik", year: 1913, topic: "goc", text: "Kayıtlar, Selanik limanının 1912–1913 kışında Anadolu'ya giden muhacir vapurlarının başlıca kalkış noktalarından biri olduğunu gösteriyor.", chip: "Selanik limanı · muhacir vapurları", confidence: "olasi", sources: ["s-dp-balkan"] },
  // Bursa
  { id: "k-bur-1855", place: "bursa", year: 1855, date: "1855-02-28", topic: "afet", text: "28 Şubat 1855 depremi Bursa'da camileri ve hanları ağır hasara uğrattı.", confidence: "belgeli", sources: ["s-wd-places"] },
  { id: "k-bur-muhacir", place: "bursa", year: 1913, topic: "goc", text: "Kayıtlar, Balkan muhacirlerinin önemli bir bölümünün Hüdavendigâr vilayetine, Bursa ve çevresindeki köylere yerleştirildiğini gösteriyor.", chip: "Muhacir iskânı · Hüdavendigâr", confidence: "olasi", sources: ["s-dp-balkan", "s-salname-hudavendigar"] },
  { id: "k-bur-1920", place: "bursa", year: 1920, date: "1920-07-08", topic: "savas", text: "Kurtuluş Savaşı sırasında Yunan ordusu 8 Temmuz 1920'de Bursa'ya girdi; kent 11 Eylül 1922'de geri alındı.", chip: "8 Temmuz 1920 · Bursa işgal altında", confidence: "belgeli", sources: ["s-wd-places"] },
  { id: "k-bur-silk", place: "bursa", year: 1927, topic: "ekonomi", text: "1920'lerde Bursa'nın başlıca geçim kaynağı büyük olasılıkla ipek böcekçiliği ve ipek fabrikalarıydı.", chip: "İpek böcekçiliği ve fabrikalar", confidence: "olasi", sources: ["s-ia-bursa", "s-nufus-1927"] },
  // Kandiye
  { id: "k-kan-trade", place: "kandiye", year: 1895, topic: "ekonomi", text: "Kandiye'nin ticareti zeytinyağı, sabun ve harnup ihracatına dayanıyordu.", chip: "Zeytinyağı · sabun · harnup", confidence: "olasi", sources: ["s-salname-girit"] },
  { id: "k-kan-1898", place: "kandiye", year: 1898, topic: "sinir", text: "1898'de Girit, Osmanlı egemenliğinde özerk bir devlet oldu ve son Osmanlı askerleri adadan çekildi.", chip: "1898 · Özerk Girit Devleti", confidence: "belgeli", sources: ["s-wd-places", "s-dp-mubadele"] },
  { id: "k-kan-1913", place: "kandiye", year: 1913, date: "1913-12-01", topic: "sinir", text: "Girit, 1 Aralık 1913'te resmen Yunanistan'a bağlandı.", chip: "1 Aralık 1913 · Girit Yunanistan'a bağlandı", confidence: "belgeli", sources: ["s-wd-places"] },
  { id: "k-kan-1923", place: "kandiye", year: 1923, date: "1923-01-30", topic: "goc", text: "30 Ocak 1923'te Lozan'da imzalanan sözleşmeyle Yunanistan'daki Müslümanlar ile Türkiye'deki Rumlar zorunlu mübadeleye tabi tutuldu.", chip: "30 Ocak 1923 · Mübadele sözleşmesi", confidence: "belgeli", sources: ["s-ans-lozan", "s-dp-mubadele"] },
  // Ayvalık
  { id: "k-ayv-1922", place: "ayvalik", year: 1922, topic: "ayna", text: "Aynanın öbür yüzü: Ayvalık'ın Rum nüfusu 1922'de kenti terk etti; kayıtlar çoğunun karşı kıyıdaki Midilli'ye geçtiğini gösteriyor.", chip: "1922 · Ayvalık Rumları Midilli'ye", confidence: "olasi", sources: ["s-dp-mubadele"] },
  { id: "k-ayv-1924", place: "ayvalik", year: 1924, topic: "goc", text: "Kayıtlar, 1924'te Girit ve Midilli'den gelen mübadillerin Ayvalık'a ve Cunda adasına yerleştirildiğini gösteriyor.", chip: "1924 · Girit mübadilleri Ayvalık'ta", confidence: "olasi", sources: ["s-dp-mubadele"] },
  { id: "k-ayv-olive", place: "ayvalik", year: 1935, topic: "ekonomi", text: "Zeytinyağı ve sabunhaneler mübadeleden sonra da kasabanın başlıca geçim kaynağı olarak kaldı.", chip: "Zeytinyağı ve sabunhaneler", confidence: "olasi", sources: ["s-nufus-1927", "s-dp-mubadele"] },
  // Kars
  { id: "k-kar-1878", place: "kars", year: 1878, date: "1878-07-13", topic: "sinir", text: "1877–78 Osmanlı-Rus Savaşı'nın ardından Kars, 13 Temmuz 1878 tarihli Berlin Antlaşması ile Rus İmparatorluğu'na bırakıldı.", chip: "1878 · Kars Rus idaresinde", confidence: "belgeli", sources: ["s-dp-kars", "s-wd-places"] },
  { id: "k-kar-grid", place: "kars", year: 1900, topic: "gundelik", text: "Rus döneminde kentin yeni kısmına dik açılı sokaklar ve Baltık üslubunda taş binalar yapıldı.", chip: "Baltık üslubu taş binalar", confidence: "belgeli", sources: ["s-dp-kars", "s-ia-kars"] },
  { id: "k-kar-1918", place: "kars", year: 1918, date: "1918-03-03", topic: "sinir", text: "3 Mart 1918'de imzalanan Brest-Litovsk Antlaşması ile Kars Osmanlı'ya bırakıldı; Osmanlı birlikleri Nisan'da kente girdi.", chip: "3 Mart 1918 · Brest-Litovsk", confidence: "belgeli", sources: ["s-dp-kars"] },
  { id: "k-kar-1920", place: "kars", year: 1920, date: "1920-10-30", topic: "savas", text: "30 Ekim 1920'de Kâzım Karabekir komutasındaki birlikler Kars'ı aldı.", chip: "30 Ekim 1920 · Kars alındı", confidence: "belgeli", sources: ["s-dp-kars"] },
  { id: "k-kar-1921", place: "kars", year: 1921, date: "1921-10-13", topic: "sinir", text: "13 Ekim 1921'de imzalanan Kars Antlaşması ile bugünkü doğu sınırı çizildi.", chip: "13 Ekim 1921 · Kars Antlaşması", confidence: "belgeli", sources: ["s-dp-kars", "s-wd-places"] },
  { id: "k-kar-1960", place: "kars", year: 1960, topic: "goc", text: "1950'lerden sonra doğu illerinden büyük kentlere, özellikle Ankara ve İstanbul'a iş göçü hızlandı.", chip: "1950'ler · büyük kentlere iş göçü", confidence: "belgeli", sources: ["s-gazete-ankara"] },
  // Ankara
  { id: "k-ank-tiftik", place: "ankara", year: 1900, topic: "ekonomi", text: "Yüzyıl başında Ankara tiftik ticaretiyle tanınan bir bozkır kentiydi.", confidence: "belgeli", sources: ["s-ans-ankara"] },
  { id: "k-ank-1923", place: "ankara", year: 1923, date: "1923-10-13", topic: "kanun", text: "13 Ekim 1923'te Ankara başkent ilan edildi.", chip: "13 Ekim 1923 · Ankara başkent", confidence: "belgeli", sources: ["s-ans-ankara"] },
  { id: "k-ank-gecekondu", place: "ankara", year: 1963, topic: "goc", text: "1960'larda Ankara'nın çevresinde gecekondu mahalleleri hızla büyüdü; inşaat işleri göçmenlerin ilk durağıydı.", chip: "1960'lar · gecekondu ve inşaat", confidence: "belgeli", sources: ["s-gazete-ankara"] },
  // Everywhere
  { id: "k-soyadi", place: "*", year: 1934, date: "1934-06-21", topic: "kanun", text: "21 Haziran 1934 tarihli Soyadı Kanunu ile herkes bir soyadı almak zorunda oldu.", chip: "21 Haziran 1934 · Soyadı Kanunu", confidence: "belgeli", sources: ["s-resmi-soyadi"] },
];

export const WORLD: WorldEvent[] = [
  { id: "w-1912", date: "1912-10-08", year: 1912, text: "Birinci Balkan Savaşı başladı", scope: "turkiye" },
  { id: "w-1914", date: "1914-07-28", year: 1914, text: "Birinci Dünya Savaşı başladı", scope: "dunya" },
  { id: "w-1918", date: "1918-10-30", year: 1918, text: "Mondros Mütarekesi imzalandı", scope: "turkiye" },
  { id: "w-1919", date: "1919-05-19", year: 1919, text: "Mustafa Kemal Samsun'a çıktı", scope: "turkiye" },
  { id: "w-1923a", date: "1923-07-24", year: 1923, text: "Lozan Antlaşması imzalandı", scope: "turkiye" },
  { id: "w-1923b", date: "1923-10-29", year: 1923, text: "Cumhuriyet ilan edildi", scope: "turkiye" },
  { id: "w-1929", date: "1929-10-29", year: 1929, text: "New York borsası çöktü; Büyük Buhran başladı", scope: "dunya" },
  { id: "w-1939", date: "1939-09-01", year: 1939, text: "İkinci Dünya Savaşı başladı", scope: "dunya" },
  { id: "w-1950", date: "1950-05-14", year: 1950, text: "Çok partili seçimle iktidar değişti", scope: "turkiye" },
  { id: "w-1961", date: "1961-10-30", year: 1961, text: "Almanya ile işgücü anlaşması imzalandı", scope: "turkiye" },
  { id: "w-1969", date: "1969-07-20", year: 1969, text: "İnsan ilk kez Ay'a ayak bastı", scope: "dunya" },
  { id: "w-1989", date: "1989-11-09", year: 1989, text: "Berlin Duvarı yıkıldı", scope: "dunya" },
  { id: "w-1999", date: "1999-08-17", year: 1999, text: "Marmara depremi", scope: "turkiye" },
];

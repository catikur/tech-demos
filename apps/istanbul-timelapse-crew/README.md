# İstanbul Timelapse Ekibi (istanbul-timelapse-crew)

**Çok ajanlı film stüdyosu — tamamen MOCK, tamamen çevrimdışı.**
Bir konu verirsiniz (varsayılan: *İstanbul'un tarihi*). Deterministik bir orkestratör ekibi
işe alır: yapımcı, storyboard sanatçısı, şehir inşacıları, render işçileri ve QA denetçileri.
Her birinin sahte bir model etiketi vardır. Orkestratör bir görev DAG'ı kurar ve seed'li bir
ayrık olay simülasyonu çalıştırır. Canlı panoda ajan durumları, DAG akışı, QA itirazları,
rework döngüleri ve maliyet/süre sayaçları izlenir. Çıktı, tarayıcıda Three.js ile
prosedürel olarak çizilen bir İstanbul timelapse'idir: Byzantion → Konstantinopolis →
Osmanlı → bugün.

İlham: [Jeff Grimes — Perplexity multiagent ile İstanbul belgesel timelapse'i](https://x.com/jeffgrimes9/status/2131447671881904308).
O yapımda ekip şöyleydi: 1 yapımcı ve 1 storyboard ajanı (Fable 5.2), 8 şehir inşacısı
(Opus 5.5), 36 render işçisi (Gemini Neon) ve 32 QA denetçisi (Opus 5.5); iş 80 saat sürdü.
Bu demo o fikrin klonu değil, özgün bir yorumudur. Thread'den alınan dersler ürün özelliğine
dönüştü:

- **"Kaça mal oldu?"** en çok sorulan soruydu. Bu yüzden model bazında canlı maliyet sayacı
  var ve benzer Everest yapımı için iddia edilen **~$1,160** referans çizgisi olarak gösteriliyor.
- **Yerel izleyiciler eksikleri hemen yakaladı** (Kapalıçarşı, Avrasya Tüneli, Marmaray,
  Galataport, Severus/Konstantin surları, havalimanı). Bu yüzden ayrı bir **"Yerel tarihçi"
  kapsam denetimi** var. Storyboard bu "kolay unutulan" yapıları seed'e bağlı olarak atlar;
  QA onları gazetteer'a karşı denetler ve eksikler için yeni inşa görevleri açar. Varsayılan
  seed, tam da Kapalıçarşı ile Avrasya Tüneli'ni unutup yakalatır.
- **Adlandırma hassasiyeti** (Byzantion / Konstantinopolis / İstanbul, BCE yerine MÖ):
  altyazılar döneme uygun şehir adını kullanır; final QA'da altyazı itirazları çıkar.

## Çalıştırma

```bash
cd apps/istanbul-timelapse-crew
bun install
bun run dev        # http://localhost:3000
bun test           # çekirdek mantık testleri
bun run typecheck  # tsc --noEmit
```

URL parametreleri: `?speed=200` (simülasyon hızı, dk/sn), `?tab=film` (doğrudan filmi aç).

## Neler var

| Bölüm | Açıklama |
| --- | --- |
| Orkestratör | Konu + seed + ekip ölçeği (mini / standart / Perplexity 1·1·8·36·32) → ekip + görev DAG'ı |
| Zamanlayıcı | Ayrık olay simülasyonu; Araştırma → Storyboard → İnşa → QA → Kapsam denetimi → Render → QA → Montaj → Final QA |
| QA döngüsü | Seed'li itirazlar (anakronizm, geometri, konum, ışık, altyazı, eksik yapı). Her rework'te itiraz olasılığı düşer; en fazla 3 deneme yapılır, sonra yapımcı onayı gelir |
| Maliyet modeli | Model başına token fiyatı (mock) + render için GPU dakikası; çalışan toplam ve projeksiyon |
| Pano | Ajan durum ızgarası, aşama şeritli DAG (çalışan görevlerin bağımlılık kenarları), QA akışı, sayaçlar, oynat/duraklat/sar |
| Timelapse | Paketlenmiş OSM tarzı kıyı çizgisi + 33 yapı; nüfusla büyüyen 7.000 binalık instanced kent dokusu; dönem renk geçişleri; altyazılar; zaman çubuğu; yapı başına ajan künyesi |

## Neler mock

- Hiçbir model çağrılmaz; "Fable 5.2 / Opus 5.5 / Gemini Neon" yalnızca etikettir.
- Fiyatlar, token sayıları, süreler ve itirazlar `src/core/*` içindeki seed'li RNG ile üretilir.
- "Uydu, DEM, OSM, Poly Haven/ambientCG, kamu malı görseller" araştırma adımları yalnızca görev
  adlarıdır; hiçbir şey indirilmez.
- Harita, elle hazırlanmış, Overpass `out geom` biçiminde yaklaşık bir örnektir
  (`src/data/istanbul-osm.json`). Konumlar ve nüfus değerleri yaklaşıktır.
- Malzemeler prosedüreldir (canvas gürültü dokusu, düz renkler); harici doku yoktur.

## Sınırlamalar

- Tarihsel doğruluk "makul demo" düzeyindedir. Yükseklik verisi yoktur (kara düzdür) ve kent
  dokusu sezgisel bir büyüme modelinden gelir.
- Film tarayıcıda gerçek zamanlı çizilir; MP4 dışa aktarımı yoktur.
- Konu metni yalnızca etiketi değiştirir; paketlenmiş veri sadece İstanbul içindir.
- Tek kullanıcılıdır, kalıcı depolama yoktur.

## Yapı

```
src/core/      rng, roles, orchestrator, scheduler, qa, cost, playback, types
src/data/      istanbul-osm.json, gazetteer.ts, eras.ts
src/ui/        dashboard.ts, timelapse.ts, landmarkMeshes.ts, cityModel.ts
src/server.ts  Bun.serve + HTML import (Vite yok)
tests/         scheduler, qa, cost, eras
```

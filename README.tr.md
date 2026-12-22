# leftrunning

**Açık unuttuğun geliştirme sunucularını bul, neden unutulmuş göründüklerini gör, belleğini geri al.**

[English](README.md)

```bash
npx leftrunning
```

```text
2 unutulmuş sunucu · 1,8 GB

❯ [x] :3000  old-blog  Next.js   4g  1,2 GB  sahipsiz · 12g git hareketi yok · 4g açık
  [ ] :5173  demo-app  Vite      2g  640 MB  klasörü silinmiş · 2g açık
  [ ] :8000  shop/api  Uvicorn  3sa  210 MB  kullanımda · 1 bağlantı

~/code/old-blog
1 seçili · 1,2 GB
```

Hiçbir sunucu senin yerine seçilmez, enter'a basmadan hiçbir şey durmaz.

## Nasıl karar veriyor?

| İşaret | Ağırlık |
|---|---:|
| Proje klasörü silinmiş (örneğin kaldırılmış bir git worktree) | 100 |
| Sahipsiz: onu başlatan terminal, editör veya ajan kapanmış | 40 |
| 3 gündür git hareketi yok (commit, checkout, stage) | 30 |
| 8 saattir / 24 saattir çalışıyor | 15 / 30 |

50 ve üzeri puan alan sunucu unutulmuş sayılır. Açık bir tarayıcı sekmesi gibi bağlı bir şey varsa puanı ne olursa olsun **kullanımda** görünür. Bu, makinene tek bir bakışla yapılan bir tahmindir; kararı bu yüzden sen verirsin.

## Nelere dokunmaz?

- Veritabanları, nginx gibi web sunucuları ve launchd, systemd veya PM2'nin yönettiği süreçler
- Başka kullanıcıların süreçleri ve editör eklentileri
- Terminalin: `npm run dev` gibi sarmalayıcılar sunucuyla birlikte kapanır, üstlerindeki terminal kapanmaz

Durdurmadan önce her sürecin hâlâ listede gördüğün süreç olduğunu yeniden kontrol eder. Sunuculara önce normal kapanma sinyali gönderilir. 5 saniye içinde kapanmayan olursa zorlamadan önce sana sorar.

## Seçenekler

```text
--list         listeyi yazdırıp çıkar
--json         listeyi JSON olarak yazdırıp çıkar
--lang en|tr   dil (varsayılan: sistem dili)
```

## Platformlar

macOS, Linux ve Windows; Node.js 20.12 veya üzeri. Bağımlılığı yoktur, ağa istek göndermez.

Windows'ta iki fark var: çalışma klasörü bilgisi alınamadığı için proje komut satırından çıkarılır ve bazen bilinmez; durdurma da her zaman zorla yapılır.

Bellek, süreçlerin yerleşik belleklerinin toplamıdır. Paylaşılan sayfalar birden fazla sayıldığı için tahmini bir değerdir.

## Geliştirme

```bash
npm install
npm run dev     # Node.js 22.18 veya üzeri gerekir
npm test
```

## Lisans

MIT

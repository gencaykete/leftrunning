# leftrunning

**Açık unuttuğun geliştirme sunucularını bul, neden unutulmuş göründüklerini gör, belleğini geri al.**

[English](README.md)

```bash
npx leftrunning
```

![leftrunning unutulmuş üç sunucuyu listeliyor ve seçilince durduruyor](demo/demo.tr.gif)

<sub>Örnek projelerle kaydedildi, açık kalma süreleri temsilidir. Bkz. [demo/](demo/).</sub>

Hiçbir sunucu senin yerine seçilmez, enter'a basmadan hiçbir şey durmaz.

## Tarayıcıda

```bash
npx leftrunning --ui
```

![Gece bir bina: her sunucu bir pencere, unutulanların ışığı yanıyor, alttaki liste nedenini yazıyor ve durdurmayı öneriyor](demo/ui.png)

<sub>Örnek projeler, açık kalma süreleri temsilidir.</sub>

Her sunucu bir pencere, genişliği de kullandığı bellek. Işığı yananlar unutulmuş görünüyor; durdurduğunda ışığı söner.

Sayfa yalnızca senin bilgisayarına açılır, tek kullanımlık bağlantı ister ve internetten hiçbir şey yüklemez. Sekmeyi kapattıktan birkaç dakika sonra kendiliğinden kapanır.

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
--ui           listeyi tarayıcında açar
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

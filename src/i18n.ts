export type Lang = "en" | "tr";

const en = {
  scanning: "Looking for dev servers…",
  none: "No dev servers running. Nothing to clean up.",
  noneForgotten: (n: number) => `${n} dev server${n === 1 ? "" : "s"} running, none look forgotten.`,
  summary: (n: number, mem: string) => `${n} forgotten server${n === 1 ? "" : "s"} · ${mem}`,
  running: "running",
  inUse: (n: number) => `in use · ${n} connection${n === 1 ? "" : "s"}`,
  gone: "folder deleted",
  orphaned: "orphaned",
  untouched: (t: string) => `no git activity for ${t}`,
  old: (t: string) => `up ${t}`,
  keys: "↑↓ move · space select · a all forgotten · enter stop · q quit",
  selected: (n: number, mem: string) => `${n} selected · ${mem}`,
  unknownPath: "folder unknown",
  nothing: "Nothing stopped.",
  stopping: "Stopping…",
  stopped: (n: number, mem: string) => `Stopped ${n} server${n === 1 ? "" : "s"}, about ${mem} freed.`,
  changed: (name: string) => `${name} had already exited, skipped.`,
  stubborn: (name: string) => `${name} is still running. Force it to quit? Unsaved work in it is lost. [y/N] `,
  failed: (name: string) => `${name} could not be stopped.`,
  yes: "y",
  units: { d: "d", h: "h", m: "m" },
  badOption: (o: string) => `Unknown option: ${o}`,
  help: `leftrunning: find the dev servers you forgot to stop

Usage: leftrunning [options]

  --list         print the list and exit
  --json         print the list as JSON and exit
  --lang en|tr   language (default: from your system)
  -v, --version  print the version
  -h, --help     print this help

Nothing is stopped unless you select it.`,
};

const tr: typeof en = {
  scanning: "Geliştirme sunucuları aranıyor…",
  none: "Çalışan geliştirme sunucusu yok. Temizlenecek bir şey yok.",
  noneForgotten: (n) => `${n} geliştirme sunucusu çalışıyor, hiçbiri unutulmuş görünmüyor.`,
  summary: (n, mem) => `${n} unutulmuş sunucu · ${mem}`,
  running: "çalışıyor",
  inUse: (n) => `kullanımda · ${n} bağlantı`,
  gone: "klasörü silinmiş",
  orphaned: "sahipsiz",
  untouched: (t) => `${t} git hareketi yok`,
  old: (t) => `${t} açık`,
  keys: "↑↓ gez · boşluk seç · a unutulanların hepsi · enter durdur · q çık",
  selected: (n, mem) => `${n} seçili · ${mem}`,
  unknownPath: "klasör bilinmiyor",
  nothing: "Hiçbir şey durdurulmadı.",
  stopping: "Durduruluyor…",
  stopped: (n, mem) => `${n} sunucu durduruldu, yaklaşık ${mem} boşaldı.`,
  changed: (name) => `${name} zaten kapanmış, atlandı.`,
  stubborn: (name) => `${name} hâlâ çalışıyor. Zorla kapatılsın mı? Kaydedilmemiş verisi kaybolur. [e/H] `,
  failed: (name) => `${name} durdurulamadı.`,
  yes: "e",
  units: { d: "g", h: "sa", m: "dk" },
  badOption: (o) => `Bilinmeyen seçenek: ${o}`,
  help: `leftrunning: açık unuttuğun geliştirme sunucularını bulur

Kullanım: leftrunning [seçenekler]

  --list         listeyi yazdırıp çıkar
  --json         listeyi JSON olarak yazdırıp çıkar
  --lang en|tr   dil (varsayılan: sistem dili)
  -v, --version  sürümü yazdırır
  -h, --help     bu yardımı yazdırır

Sen seçmedikçe hiçbir şey durdurulmaz.`,
};

export type Messages = typeof en;
export const messages: Record<Lang, Messages> = { en, tr };

export function detectLang(env: NodeJS.ProcessEnv, system = Intl.DateTimeFormat().resolvedOptions().locale): Lang {
  const fromEnv = [env.LC_ALL, env.LC_MESSAGES, env.LANG].find((v) => v && !/^(C|POSIX)(\.|$)/.test(v));
  return /^tr\b|^tr_/i.test(fromEnv ?? system) ? "tr" : "en";
}

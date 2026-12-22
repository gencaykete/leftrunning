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
  uiOpen: (url: string) => `Open in your browser: ${url}\nThe link works once. Press Ctrl+C to quit, or close the tab and it quits after a few minutes.`,
  uiClosed: "leftrunning has closed. Servers you did not stop are still running.",
  web: {
    loading: "Looking for dev servers…",
    headline: (n: number) => `${n} server${n === 1 ? " was" : "s were"} left on`,
    headlineNone: "Nothing was left on",
    headlineEmpty: "No dev servers are running",
    detail: (n: number, mem: string) => `Stopping ${n === 1 ? "it" : "them"} frees about ${mem}.`,
    detailNone: (n: number) => `${n === 1 ? "1 server is running and does" : `${n} servers are running and none`} ${n === 1 ? "not look" : "look"} forgotten.`,
    detailEmpty: "This page keeps checking while it is open.",
    key: "Yellow windows look forgotten. Wider windows use more memory.",
    off: "stopped",
    forgotten: "Looks forgotten",
    others: "Also running",
    gone: "Its folder was deleted.",
    orphaned: "Whatever started it has closed.",
    days: (n: number) => `${n} day${n === 1 ? "" : "s"}`,
    hours: (n: number) => `${n} hour${n === 1 ? "" : "s"}`,
    minutes: (n: number) => `${n} minute${n === 1 ? "" : "s"}`,
    up: (t: string) => `up ${t}`,
    untouched: (t: string) => `No git activity for ${t}.`,
    inUse: (n: number) => `In use, with ${n} open connection${n === 1 ? "" : "s"}.`,
    stop: "Stop",
    stopping: "Stopping…",
    stopAll: (n: number) => `Stop all ${n} forgotten servers`,
    askInUse: "Something is connected to this server, such as an open browser tab.",
    stopAnyway: "Stop anyway",
    stubborn: "It ignored the request to stop. Forcing it loses any unsaved work in it.",
    force: "Force it to stop",
    failed: "It could not be stopped. You may not have permission.",
    keep: "Keep running",
    error: "The request did not get through. Try again.",
    closedTitle: "leftrunning has closed",
    closedBody: "It quits by itself when this page has been away for a few minutes. Servers you did not stop are still running. To open it again, run:",
    usedTitle: "This link was already used",
    usedBody: "Each link opens one tab, so that other programs cannot stop your servers. To get a new one, run:",
  },
  units: { d: "d", h: "h", m: "m" },
  badOption: (o: string) => `Unknown option: ${o}`,
  help: `leftrunning: find the dev servers you forgot to stop

Usage: leftrunning [options]

  --ui           open the list in your browser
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
  uiOpen: (url) => `Tarayıcında aç: ${url}\nBağlantı bir kez çalışır. Çıkmak için Ctrl+C'ye bas ya da sekmeyi kapat, birkaç dakika içinde kendisi kapanır.`,
  uiClosed: "leftrunning kapandı. Durdurmadığın sunucular çalışmaya devam ediyor.",
  web: {
    loading: "Geliştirme sunucuları aranıyor…",
    headline: (n) => `${n} sunucu açık unutulmuş`,
    headlineNone: "Açık unutulan sunucu yok",
    headlineEmpty: "Çalışan geliştirme sunucusu yok",
    detail: (_, mem) => `Durdurursan yaklaşık ${mem} boşalır.`,
    detailNone: (n) => `${n} sunucu çalışıyor, unutulmuş görünen yok.`,
    detailEmpty: "Bu sayfa açık kaldığı sürece kontrol etmeye devam eder.",
    key: "Sarı pencereler unutulmuş görünüyor. Geniş pencereler daha çok bellek kullanıyor.",
    off: "durduruldu",
    forgotten: "Unutulmuş görünenler",
    others: "Çalışan diğerleri",
    gone: "Klasörü silinmiş.",
    orphaned: "Onu başlatan program kapanmış.",
    days: (n) => `${n} gündür`,
    hours: (n) => `${n} saattir`,
    minutes: (n) => `${n} dakikadır`,
    up: (t) => `${t} açık`,
    untouched: (t) => `${t} git hareketi yok.`,
    inUse: (n) => `Kullanımda, ${n} açık bağlantısı var.`,
    stop: "Durdur",
    stopping: "Durduruluyor…",
    stopAll: (n) => `Unutulan ${n} sunucuyu durdur`,
    askInUse: "Bu sunucuya bağlı bir şey var, örneğin açık bir tarayıcı sekmesi.",
    stopAnyway: "Yine de durdur",
    stubborn: "Durma isteğine yanıt vermedi. Zorla durdurursan kaydedilmemiş verisi kaybolur.",
    force: "Zorla durdur",
    failed: "Durdurulamadı. Yetkin olmayabilir.",
    keep: "Çalışmaya devam etsin",
    error: "İstek ulaşmadı. Yeniden dene.",
    closedTitle: "leftrunning kapandı",
    closedBody: "Bu sayfa birkaç dakika kapalı kalınca kendiliğinden kapanır. Durdurmadığın sunucular çalışmaya devam ediyor. Yeniden açmak için:",
    usedTitle: "Bu bağlantı daha önce kullanılmış",
    usedBody: "Başka programlar sunucularını durduramasın diye her bağlantı tek sekme açar. Yenisi için:",
  },
  units: { d: "g", h: "sa", m: "dk" },
  badOption: (o) => `Bilinmeyen seçenek: ${o}`,
  help: `leftrunning: açık unuttuğun geliştirme sunucularını bulur

Kullanım: leftrunning [seçenekler]

  --ui           listeyi tarayıcında açar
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

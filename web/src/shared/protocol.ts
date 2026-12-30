// Mesaj bicimleri. Istemci -> sunucu mesajlari sunucuda tek tek dogrulanir.
import type { Phase, Role, Settings, MapId } from './constants.js';
import type { Cos } from './cosmetics.js';
import type { MatchReward } from './economy.js';
import type { CamFeed } from './cameras.js';
import type { Vent } from './maps/types.js';

export type ClientMsg =
  | { t: 'sabotage'; kind: string; room?: string }
  | { t: 'fix'; id: string }
  | { t: 'create'; auth?: string; name: string; cos?: Partial<Cos>; lang?: string; settings?: Record<string, number | boolean>; /** v0.0.6 (1) admin TEST lobisi (sunucu isAdmin dogrular) */ test?: boolean }
  | { t: 'join'; auth?: string; name: string; code: string; cos?: Partial<Cos> }
  | { t: 'list' }
  | { t: 'local'; auth?: string; name: string; cos?: Partial<Cos>; lang?: string }
  | { t: 'profile'; name?: string; cos?: Partial<Cos> }
  | { t: 'resume'; code: string; token: string; auth?: string }
  | { t: 'color'; color: number }
  | { t: 'setting'; key: string; value: number | boolean }
  | { t: 'start' }
  | { t: 'loaded'; map: MapId }
  | { t: 'input'; seq: number; mx: number; my: number }
  | { t: 'leave' }
  | { t: 'toLobby' }
  | { t: 'kill'; target: number }
  | { t: 'report' }
  | { t: 'emergency' }
  | { t: 'vote'; target: number } // -1 = gec
  | { t: 'chat'; text: string }
  | { t: 'taskStart'; id: string }
  | { t: 'taskDone'; id: string; /** cozum (shared/taskdefs.ts check) */ a?: unknown }
  | { t: 'vent'; action: 'enter' | 'exit' | 'move'; to?: number }
  | { t: 'ability'; target?: number; action?: string }
  /** v0.0.6 Souler hayaleti: hedefin bedenini al */
  | { t: 'soul'; target: number }
  /** v0.0.6 (3) guvenlik kameralari: konsolda izlemeyi ac/kapat */
  | { t: 'cam'; on: boolean }
  /** v0.0.6 (3) toplanti yetenegi: Judge (target = atilacak oyuncu), Impatient (oylamayi atla) */
  | { t: 'power'; target?: number }
  /** v0.0.6 (1) admin TEST lobisi kontrolleri */
  | { t: 'admin'; action: 'setting' | 'role' | 'kill' | 'revive' | 'eject' | 'bring' | 'cooldowns' | 'meeting' | 'autoWin' | 'restart' | 'lobby'; target?: number; key?: string; value?: number | boolean; kind?: string }
  | { t: 'arrest'; target: number }
  | { t: 'rescue' }
  | { t: 'kick'; target: number; reason?: string }
  | { t: 'mute'; target: number; duration: number | string; reason?: string }
  | { t: 'reportPlayer'; target: number; cat: string; reason: string }
  | { t: 'rtc'; to: number; line: 'open' | 'team'; d: unknown }
  /** v0.0.7 (1) Photographer: kucuk JPEG/WebP data URL (oyunda) ve toplantida sohbete paylas */
  | { t: 'photo'; data: string }
  | { t: 'photoShare'; idx: number }
  /** v0.0.7 (1) Mars WC kabini ac/kapa ('Kullan') */
  | { t: 'stall'; id: string }
  | { t: 'ping'; at: number };

export interface PlayerInfo { id: number; name: string; color: number; host: boolean; connected: boolean; dead: boolean; cos: Cos; /** v0.0.5 hesap seviyesi (hesapsiz: yok) */ lvl?: number; /** v0.0.5 (2): sunucudaki isAdmin (istemci iddia edemez) */ admin?: boolean; /** v0.0.6 (1) TEST lobisi NPC'si */ npc?: boolean; /** v0.1.1 (1) Hirsiz Polis takim */ team?: 'polis' | 'hirsiz'; jailed?: boolean; }
/** Lobi bul listesi satiri (sadece herkese acik, lobide bekleyen odalar). */
export interface LobbySummary { code: string; host: string; players: number; max: number; roosters: number; lang: string; map: string; /** v0.0.7 (1) */ mapId?: MapId; }
/** g = hayalet (sadece hayaletlere gider). */
export interface PlayerState { id: number; x: number; y: number; ack: number; g?: 1; /** gorunmez (sadece horozlar ve kendisi alir) */ inv?: 1; /** v0.0.6 (3) Arsonist: yaniyor (herkes gorur) */ fire?: 1; /** v0.0.8 (1) Chameleon kiligi: bu oyuncunun gorunumuyle ciz */ lk?: number; /** v0.1.1 (1) hapiste */ j?: 1; /** v0.1.2 (1) Icemaker: donmus */ fz?: 1; }
export interface MeetingState {
  stage: 'splash' | 'discussion' | 'voting' | 'results'; leftMs: number; caller: number; body: number; voted: number[];
  /** sadece 'results': hedef -> oy verenler (gizli oyda bos dizi + sayi) */
  tally?: { target: number; voters: number[]; count: number }[];
  /** toplantida herkese gosterilecek duyuru (ornek: Polis yanlis kisiyi vurdu) */
  notice?: { key: string; p: Record<string, string> };
}

export type ServerMsg =
  /** v0.0.5 (4): yalniz bu oyuncunun dinleyici kumesi (open: genel/yakinlik, team: horoz hatti) ve ses eslesmesi yapilacak esler */
  | { t: 'voice'; on: boolean; peers: number[]; open: number[]; team: number[] }
  | { t: 'rtc'; from: number; line: 'open' | 'team'; d: unknown }
  | { t: 'joined'; code: string; you: number; token: string }
  | { t: 'error'; code: string; message: string }
  | { t: 'room'; code: string; phase: Phase; map: MapId; players: PlayerInfo[]; settings: Settings; countdown: number; loaded: number[]; /** v0.0.6 (1) admin TEST lobisi */ test?: boolean; autoWin?: boolean }
  | { t: 'loadMap'; map: MapId; spawn: { x: number; y: number } }
  | { t: 'role'; role: Role; kind: string; teammates: number[]; impostorCount: number }
  | { t: 'phase'; phase: Phase }
  | { t: 'snap'; tick: number; players: PlayerState[]; bodies: { id: number; x: number; y: number; bone: boolean; /** v0.0.6 (2) Poison Kill: erimeye kalan ms */ dis?: number }[] }
  | { t: 'me'; alive: boolean; killInMs: number; /** v0.0.7 (2) Ninja Coklu kill beklemesi (yalniz Ninja'ya) */ multiInMs?: number; emergencyLeft: number; emergencyInMs: number; tasks: { id: string; done: boolean; step?: number }[]; vent: number; abilityInMs: number;
      /** rol durumu: gorunmezlik kalan ms, bombali oyuncular (Bomber), tasinan ceset (Gravedigger) */
      invisMs?: number; bombs?: number[]; carry?: number;
      /** kendi durumu: kor (ms), yavas; civciv ilerlemesi (Symbiote hasta / Faker yavaslatma) ve ikinci yetenek bekleme */
      blindMs?: number; slowed?: boolean; progress?: number; goal?: number; ability2InMs?: number;
      /** Doctor: pil (ms) ve panel acikken canli/olu listesi */
      batteryMs?: number; vitals?: { id: number; alive: boolean }[];
      /** v0.0.6 Souler hayaleti: Soul dugmesi kalan sure (ms) */
      soulMs?: number;
      /** v0.0.6 (2) Poisoner: zehirledigi (Timed Kill bekleyen) oyuncular; Witch gorus artisi (carpan, kalan ms) */
      poisoned?: number[]; visionMul?: number; visionMs?: number; /** yavaslik carpani ve kalan ms (yoksa tur sonuna kadar) */ slowMul?: number; slowMs?: number;
      /** v0.0.6 (3) Arsonist: kibritliler (yalniz Arsonist), bu tur kalan kibrit; yanma kalan ms (kendisi); Judge/Impatient kalan hak */
      matched?: number[]; matchesLeft?: number; burnMs?: number; powerLeft?: number;
      /** v0.0.7 (1) Assassin hedefi (-1 yok) ve bu tur kill kullanildi mi; Photographer kalan hak + paylasilanlar; Scout takip kalan ms + hedef */
      atarget?: number; roundKillUsed?: boolean; photosLeft?: number; photoShared?: boolean[]; trackMs?: number; tracking?: number;
      /** v0.0.8 (1) Security Guard kamera sayisi/limiti + panel; Sherlock arastirma kalan ms; Chameleon kilik (-1 ms = sinirsiz); Custodian kalan vent */
      camsPlaced?: number; camsMax?: number; guardView?: boolean; researchMs?: number; disguiseAs?: number; disguiseMs?: number; ventsLeft?: number;
      /** v0.1.1 (1) Hirsiz Polis */
      jailed?: boolean; copsLeftMs?: number; arrestInMs?: number;
      /** v0.1.2 (1) yeni rol durumlari */
      freezeMs?: number; muteMs?: number; deafMs?: number; hackMs?: number; reverseMs?: number;
      xrayMs?: number; halfDeadMs?: number; gammaMs?: number; ability3InMs?: number;
      lover?: number; possessMs?: number; possessTarget?: number; possessedMs?: number; reflectTarget?: number }
  | { t: 'tp'; x: number; y: number }
  | { t: 'killed'; by: number; cause: 'kill' | 'shot' | 'misfire' | 'bomb' | 'poison' | 'fire'; /** v0.1.0 (1) 5 rastgele olum animasyonu (0..4), yalniz kurbana */ anim?: 0 | 1 | 2 | 3 | 4 }
  /** v0.0.9 (2) Ninja atilma (dash) gorsel efekti */
  | { t: 'dashFx'; id: number; x0: number; y0: number; x1: number; y1: number; color: number }
  | { t: 'sab'; kind: string | null; leftMs: number; fixed: string[]; doors: string[]; readyInMs: number;
      /** v0.0.7 (1) kapali WC kabinleri; (yalniz horoz) kapi grubu bekleme ms ve ilk kapi hazirligi */
      stalls?: string[]; doorCdMs?: Record<string, number>; doorsInMs?: number; extra?: string[] }
  /** v0.0.7 (1) Photographer toplantida fotograf paylasti (sohbette resim) */
  | { t: 'chatPhoto'; from: number; data: string }
  /** v0.0.7 (1) Scout: takip edilenin ayak izleri [x, y, yon(rad)] (yalniz Scout'a) */
  | { t: 'prints'; pts: [number, number, number][]; mode?: 'black' | 'red' | 'grey' }
  /** v0.0.7 (1) Mars gorsel gorevleri: su an aktif (calisan) istasyonlar */
  | { t: 'vtask'; on: string[] }
  | { t: 'soulTaken' }
  | { t: 'notice'; key: string; p: Record<string, string> }
  /** v0.0.6 (3) tum ekranlarda buyuk yazi ('Judge Has Spoken', 'Impatient Skipped The Voting') */
  | { t: 'banner'; key: string }
  /** v0.0.6 (3) kamera goruntusu (yalniz izleyene; on:false = izleme bitti) ve kirmizi kamera isigi (herkese; biri izliyorken yanar) */
  | { t: 'camview'; on: boolean; feeds?: CamFeed[]; why?: string; /** v0.0.8 (1) Security Guard'in kendi kameralari */ guard?: boolean }
  /** v0.0.8 (1) Custodian vent actiginda tum vent agi (null = haritanin kendi ventleri) */
  | { t: 'vents'; list: Vent[] | null }
  | { t: 'camlight'; on: boolean }
  | { t: 'arrow'; x: number; y: number; ms: number }
  | { t: 'meeting'; m: MeetingState }
  | { t: 'chat'; from: number; text: string; dead: boolean }
  | { t: 'taskbar'; pct: number }
  | { t: 'eject'; id: number; tie: boolean; name?: string; color?: number; wasImpostor?: boolean; remaining?: number }
  | { t: 'end'; winner: 'hen' | 'rooster' | 'chick'; reason: string; impostors: number[]; winners: number[];
      /** v0.0.5: gecis zamanlamasi (ms) ve bu oyuncunun Saman odulu (shared/economy.ts matchReward) */
      fx: { holdMs: number; fadeMs: number; inMs: number }; reward?: MatchReward }
  | { t: 'lobbies'; list: LobbySummary[] }
  | { t: 'pong'; at: number }
  /** v0.0.5: mac sonu hesaba eklenen Saman (gunluk ilk mac bonusu dahil) */
  | { t: 'wallet'; gained: number; doubled: boolean; saman: number; xpGained: number; fromLevel: number; level: number; xp: number; xpNext: number; unlocked: string[]; cube: { id: string; gained: number; points: number } | null };

/** Hata kodlari (istemci Turkce mesaj gosterir). */
export const ERR = {
  NOT_FOUND: 'not_found', FULL: 'full', IN_PROGRESS: 'in_progress', BAD_NAME: 'bad_name', BAD_MSG: 'bad_msg',
  COLOR_TAKEN: 'color_taken', NOT_HOST: 'not_host', NOT_ENOUGH: 'not_enough', RATE: 'rate', BAD_TOKEN: 'bad_token',
  DENIED: 'denied',
} as const;

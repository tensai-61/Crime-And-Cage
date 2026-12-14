// v0.0.8 (1): son 4 rol (Security Guard, Sherlock Holmes, Chameleon, Custodian) icin ortak sabitler (sunucu + istemci + testler).
/** Security Guard: kamera yerlestirme beklemesi sabit 10 sn (host degistiremez); yerlestirilen kameranin gorus yaricapi */
export const GUARD_PLACE_CD_MS = 10000;
export const GUARD_CAM_R = 650;
/** Custodian: oyun basina en fazla acilan vent; yeni vent mevcut bir vente bu kadar yakin olamaz */
export const CUSTODIAN_MAX_VENTS = 15;
export const CUSTODIAN_MIN_GAP = 160;
/** Chameleon: Zeyd karari (14 Ara): kiliktayken kill atabilir ve kill kiligi DUSURMEZ. Degistirmek icin true yapin. */
export const CHAMELEON_KILL_DROPS = false;
/** Chameleon kiliktayken tavuk/civciv istemcilerine gercek id yerine bu tabandan buyuk rastgele takma id gider (kimlik sizmaz) */
export const DISGUISE_ALIAS_BASE = 1_000_000;
/** Sherlock: katilin iz gecmisi (sunucuda) en fazla bu kadar tutulur */
export const TRAIL_KEEP_MS = 60000;

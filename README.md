# Ultra Us (Unreal 5) - derlenmedi, Zeyd'in bilgisayarinda ilk kez derlenecek
1. `git clone https://github.com/tensai-61/ultra-us.git`
2. `UltraUs.uproject` sag tik > Switch Unreal Engine version > kurulu 5.x
3. `UltraUs.uproject` cift tik > modulleri derle: Evet
4. Play'e bas: 4 pencere acilir (Play As Client, dedicated server arka planda). Herkes haritayi yukleyip sunucuya bildirince 3 sn sonra oyun baslar, karakterler Cafeteria'da dogar, roller dagitilir.

Lobi: 4-10 oyuncu, dolu lobi ve baslamis oyun yeni katilimi reddeder. Ilk giren host. Host konsol komutlari (lobi arayuzu gelene kadar): `UltraSet KillCooldown 30`, `UltraSet Impostors 2`, `UltraSettings`, `UltraStart`. Ayar adlari: MaxPlayers, Impostors, ConfirmEjects, EmergencyMeetings, AnonymousVotes, EmergencyCooldown, DiscussionTime, VotingTime, PlayerSpeed, CrewmateVision, ImpostorVision, KillCooldown, KillDistance(0-2), TaskBarUpdates(0-2), VisualTasks, CommonTasks, LongTasks, ShortTasks.
Kontrol: WASD / ok tuslari. Ayarlar: Config/*.ini, harita: Source/UltraUs/SkeldBlockout.cpp

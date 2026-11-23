# Ultra Us (Unreal Engine 5.8) - henuz derlenmedi, ilk derleme Zeyd'in bilgisayarinda
1. Proje klasorunde `git pull` (klasor adinda bosluk olmasin, ornek `C:\ultra-us`)
2. `UltraUs.uproject` sag tik > Generate Visual Studio project files (UE 5.8 secili olmali)
3. `UltraUs.uproject` cift tik > "modulleri derle" sorusuna Evet. Hata cikarsa `Saved/Logs` altindaki logu gonder.
4. Play'e bas: 4 pencere acilir (Play As Client, dedicated server arka planda). Herkes haritayi yukleyip sunucuya bildirince 3 sn sonra oyun baslar, karakterler Cafeteria'da dogar, roller dagitilir.

Lobi: 4-10 oyuncu, dolu lobi ve baslamis oyun yeni katilimi reddeder. Ilk giren host. Host konsol komutlari (lobi arayuzu gelene kadar): `UltraSet KillCooldown 30`, `UltraSet Impostors 2`, `UltraSettings`, `UltraStart`. Ayar adlari: MaxPlayers, Impostors, ConfirmEjects, EmergencyMeetings, AnonymousVotes, EmergencyCooldown, DiscussionTime, VotingTime, PlayerSpeed, CrewmateVision, ImpostorVision, KillCooldown, KillDistance(0-2), TaskBarUpdates(0-2), VisualTasks, CommonTasks, LongTasks, ShortTasks.
Kontrol: WASD / ok tuslari (Enhanced Input, tamamen kodda; .uasset gerekmez). Ayarlar: Config/*.ini, harita: Source/UltraUs/SkeldBlockout.cpp

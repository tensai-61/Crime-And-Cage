# Ultra Us (Unreal Engine 5.8)
1. Proje klasorunde `git pull` (klasor adinda bosluk olmasin, ornek `C:\ultra-us`)
2. Editor kapaliyken `TemizDerle.bat` cift tik. Eski derlemeyi siler, C++'i yeniden derler, editoru acar. (Editor .uproject cift tikla acilinca degisen kodu kendiliginden DERLEMEZ, eski DLL'i yukler; bu yuzden her pull'dan sonra bunu kullan.)
3. Yeni kodla acildiysa ekranin sol ustunde `Ultra Us surum ...` yazar.
4. Ilk acilista karakter ve Skeld modelleri otomatik ice aktarilir (birkac dakika; Output Log: `UltraUs import: tum modeller hazir`). Olmazsa editoru kapat, `ImportAssets.bat` calistir (yedek).
5. Play'e bas: 4 pencere acilir (Play As Client, dedicated server arka planda). Herkes haritayi yukleyip sunucuya bildirince 3 sn sonra oyun baslar, karakterler Cafeteria'da dogar, roller dagitilir.

Lobi: 4-10 oyuncu, dolu lobi ve baslamis oyun yeni katilimi reddeder. Ilk giren host. Host konsol komutlari (lobi arayuzu gelene kadar): `UltraSet KillCooldown 30`, `UltraSet Impostors 2`, `UltraSettings`, `UltraStart`. Ayar adlari: MaxPlayers, Impostors, ConfirmEjects, EmergencyMeetings, AnonymousVotes, EmergencyCooldown, DiscussionTime, VotingTime, PlayerSpeed, CrewmateVision, ImpostorVision, KillCooldown, KillDistance(0-2), TaskBarUpdates(0-2), VisualTasks, CommonTasks, LongTasks, ShortTasks.
Kontrol: WASD / ok tuslari, fare ile dugmeler. Enter=Baslat (host), Tab/M=Harita, O=Ayar paneli (host). Onizleme: `UltraPreview meeting|eject|win|lose|reveal|menu|none`.
Gecici arayuz (Canvas, .uasset yok): Source/UltraUs/UltraUsHUD.cpp, olculer UltraUsUILayout.h.
Dokumanlar: Docs/ui-plan.md (UI olculeri), Docs/skeld-layout.md (harita), Docs/asset-list.md (gereken modeller/gorseller).
Renk: lobide sag alttaki 12 kareden bos olana tikla ya da konsol `UltraColor Pink` / `UltraColor 3`. Sira: Red, Blue, Green, Pink, Orange, Yellow, Black, White, Purple, Brown, Cyan, Lime. Model ters duruyorsa `ultra.CrewmateYaw 180`.
Atif: CREDITS.md (karakter ve harita modelleri CC BY 4.0, sadece ozel kullanim). Harita: Docs/import-skeld.md, olcek `Config/DefaultGame.ini` [UltraUs.SkeldModel] Scale.

# Ultra Us Unreal iskeleti (derlenmedi, test edilmedi)
1. Unreal 5.5 (ya da yüklü 5.x; `.uproject` içindeki EngineAssociation'ı değiştirin) + Visual Studio 2022 (C++ oyun geliştirme).
2. `UltraUs.uproject` sağ tık > Generate Visual Studio project files > açıp derleyin.
3. Editörde Project Settings > Input: `MoveForward` (W +1, S -1), `MoveRight` (D +1, A -1) eksenleri ekleyin.
4. `Content/Maps/Skeld` adlı boş harita oluşturun, yerde bir NavMesh/zemin ve odalar için kutu duvarlar koyun, 15 adet PlayerStart ekleyin.
5. Play ayarları: Number of Players 2, Net Mode "Play As Client" (dedicated server otomatik açılır). `GameMode > MinPlayers` değerini 2 yapın, konsola `StartUltraUs` yazın: sunucu rolleri dağıtır.

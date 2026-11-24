# Karakter modelinin ice aktarimi

## Otomatik (varsayilan)
Editor acilinca `Content/Python/init_unreal.py` calisir (PythonScriptPlugin). `/Game/Characters/Crewmate/SM_Crewmate` yoksa
`Assets/Source/Characters/karakter.glb` dosyasini Interchange glTF ile tek bir Static Mesh olarak (meshler birlestirilir) aktarir, `SM_Crewmate` adini verir ve kaydeder.
Log: Output Log'da `UltraUs import:` satirlari. Bir kez olur; sonraki acilislarda atlanir.

Model dosyalari normal git dosyasi (LFS yok). Otomatik aktarim olmazsa editor kapaliyken `ImportAssets.bat`.

## Elle (otomatik basarisiz olursa)
1. Content Browser > `Characters/Crewmate` klasoru olustur.
2. Import > `Assets/Source/Characters/karakter.glb` sec.
3. Interchange penceresi: Static Meshes acik, Skeletal Meshes kapali, Animations kapali, **Combine Static Meshes = Combine/All** (5.8'de "Combine Static Meshes Behavior").
4. Olcek ve donusu degistirme (kod normalize eder). Import.
5. Olusan Static Mesh'i `SM_Crewmate` olarak yeniden adlandir, Save All.

## 2026-11-24c duzeltmesi
- Interchange 4 parcayi birlestirmedi; script ilk parcayi `SM_Crewmate` yapti, her oyuncu tek bir kavisli parca gordu. Ayrica Nanite acikti, SM6 olmadan harita gorunmedi.
- Artik kaynak GLB zaten **tek mesh** (Blender ile birlestirildi, `Tools/combine_glb.py`): Interchange ne yaparsa yapsin tek Static Mesh, 4 slot (Body, VisorRim, Visor, Backpack) cikar.
- Ice aktarma Nanite'siz. Surum dosyasi (`Content/UltraUsImport.version`) farkliysa eski `/Game/Characters/Crewmate` ve `/Game/Maps/Skeld` silinip bir kez yeniden aktarilir.
- Renk: Body + Backpack oyuncu rengi, Visor acik mavi cam, VisorRim koyu.

## Orijinal GLB bilgileri (box'ta incelendi)
- glTF 2.0, Sketchfab ihraci. 4 mesh: `Cube_personnage_0` (govde), `Cube_pourtour_0` (vizor cercevesi, koyu), `Cube_ecran_0` (vizor, mavi), `Cube.002_Material.001_0` (sirt cantasi).
- Materyaller (doku yok, sadece baseColorFactor): `personnage` 0.8 gri, `pourtour` ~siyah, `ecran` mavi, `Material.001` 0.8 gri.
- Iskelet yok, animasyon yok.
- glTF Y-up. Dugum donusumleriyle sahne boyutu: genislik 40.4, boy (Y) 76.0, derinlik (Z) 53.8 birim (metre olarak isaretli, yani cok buyuk). Vizor +Z (on), canta -Z (arka).
- Interchange Z-up'a cevirir ve m->cm yapar. Kod boyu ne olursa olsun 120 cm'ye olcekler.

## Kod tarafi (AUltraUsCharacter)
- Yol: `/Game/Characters/Crewmate/SM_Crewmate.SM_Crewmate`. Yoksa silindir kalir.
- Yon: derinlik ekseninde merkeze yakin taraf on kabul edilir (canta arkada). Ters/yan ise PIE konsolunda `ultra.CrewmateYaw 180` (ya da 90 / -90) dene, dogru degeri bana bildir, varsayilan yapayim.
- Renk: `personnage` ve `Material_001` slotlari boyanir; adinda `ecran`, `visor`, `pourtour` gecenler boyanmaz.
  Materyalde `BaseColorFactor`, `Base Color Factor`, `BaseColor`, `Color` ya da adinda "basecolor" gecen vektor parametresi aranir. Bulunamazsa slot motorun `BasicShapeMaterial` (parametre `Color`) ile degistirilir; Output Log'a mevcut parametre adlari yazilir.
- Renk gorunmuyorsa: Output Log'da `UltraUs:` uyarisini bul, parametre adini bana gonder.

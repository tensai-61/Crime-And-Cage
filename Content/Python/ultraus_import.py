# Ultra Us model ice aktarimi (karakter + Skeld haritasi). init_unreal.py, DefaultEngine.ini StartupScripts ve ImportAssets.bat kullanir.
#   karakter.glb -> /Game/Characters/Crewmate/SM_Crewmate
#   skeld.glb    -> /Game/Maps/Skeld/SM_Skeld (complex-as-simple collision)
# Elle: Docs/import-karakter.md, Docs/import-skeld.md
import os
import unreal

PROJ = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())

# (kaynak glb, hedef klasor, son asset yolu, collision complex-as-simple mi)
JOBS = [
    (os.path.join(PROJ, "Assets", "Source", "Characters", "karakter.glb"), "/Game/Characters/Crewmate", "/Game/Characters/Crewmate/SM_Crewmate", False),
    (os.path.join(PROJ, "Assets", "Source", "Maps", "skeld.glb"), "/Game/Maps/Skeld", "/Game/Maps/Skeld/SM_Skeld", True),
]


def _log(msg):
    unreal.log("UltraUs import: " + msg)


def _set(obj, name, value):
    try:
        obj.set_editor_property(name, value)
        return True
    except Exception as e:  # 5.x surumleri arasinda ad degisebilir; tum aktarimi durdurma
        unreal.log_warning("UltraUs import: '%s' ayarlanamadi (%s)" % (name, e))
        return False


def _pipeline():
    try:
        p = unreal.InterchangeGenericAssetsPipeline()
    except Exception as e:
        unreal.log_warning("UltraUs import: Interchange pipeline yok, varsayilan kullanilacak (%s)" % e)
        return None
    try:
        mesh = p.get_editor_property("mesh_pipeline")
        _set(mesh, "import_static_meshes", True)
        _set(mesh, "import_skeletal_meshes", False)
        beh = getattr(unreal, "InterchangeCombineStaticMeshesBehavior", None)
        member = None
        if beh is not None:
            for n in ("COMBINE_ALL", "COMBINE", "ALL", "VISIBLE_ONLY"):
                if hasattr(beh, n):
                    member = getattr(beh, n)
                    break
        if member is None or not _set(mesh, "combine_static_meshes_behavior", member):
            _set(mesh, "combine_static_meshes", True)  # eski surumler
        anim = p.get_editor_property("animation_pipeline")
        _set(anim, "import_animations", False)
    except Exception as e:
        unreal.log_warning("UltraUs import: pipeline ayari kismen basarisiz (%s)" % e)
    return p


def _complex_as_simple(mesh):
    flag_enum = getattr(unreal, "CollisionTraceFlag", None)
    flag = getattr(flag_enum, "CTF_USE_COMPLEX_AS_SIMPLE", None) if flag_enum else None
    if flag is None:
        unreal.log_warning("UltraUs import: CollisionTraceFlag bulunamadi; C++ calisma aninda ayarlar.")
        return
    try:
        body = mesh.get_editor_property("body_setup")
        if body is None:
            unreal.log_warning("UltraUs import: body_setup yok; C++ calisma aninda ayarlar.")
            return
        body.set_editor_property("collision_trace_flag", flag)
        _log("collision: complex-as-simple")
    except Exception as e:
        unreal.log_warning("UltraUs import: collision ayarlanamadi (%s); C++ calisma aninda ayarlar." % e)


def import_glb(src, dest, final, complex_collision):
    eal = unreal.EditorAssetLibrary
    if eal.does_asset_exist(final):
        return
    if not os.path.isfile(src):
        unreal.log_warning("UltraUs import: kaynak yok: %s (git lfs install + git lfs pull?)" % src)
        return
    if os.path.getsize(src) < 10000:
        unreal.log_warning("UltraUs import: %s cok kucuk, LFS isaretcisi olabilir. 'git lfs pull' calistir." % src)
        return
    _log("%s ice aktariliyor -> %s (buyuk dosyada birkac dakika surebilir)" % (os.path.basename(src), dest))
    task = unreal.AssetImportTask()
    task.set_editor_property("filename", src)
    task.set_editor_property("destination_path", dest)
    task.set_editor_property("automated", True)
    task.set_editor_property("save", True)
    task.set_editor_property("replace_existing", True)
    p = _pipeline()
    if p is not None:
        task.set_editor_property("options", p)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])

    # Olusan Static Mesh'i sabit ada tasi (C++ bu yolu yukler)
    meshes = []
    paths = []
    try:
        paths += list(task.get_editor_property("imported_object_paths") or [])
    except Exception:
        pass
    try:
        paths += list(eal.list_assets(dest, recursive=True, include_folder=False))
    except Exception as e:
        unreal.log_warning("UltraUs import: list_assets hatasi (%s)" % e)
    seen = set()
    for path in paths:
        path = str(path).split(".")[0]
        if path in seen or not path.startswith(dest):
            continue
        seen.add(path)
        a = eal.load_asset(path)
        if isinstance(a, unreal.StaticMesh):
            meshes.append(a)
    if not meshes:
        unreal.log_error("UltraUs import: %s icin Static Mesh olusmadi. Docs/import-karakter.md adimlarini elle uygula." % src)
        return
    if len(meshes) > 1:
        unreal.log_warning("UltraUs import: %d mesh olustu (birlestirme calismadi?). Ilki kullaniliyor." % len(meshes))
    mesh = meshes[0]
    if complex_collision:
        _complex_as_simple(mesh)
    src_path = mesh.get_path_name().split(".")[0]
    if src_path != final and not eal.rename_asset(src_path, final):
        unreal.log_error("UltraUs import: %s -> %s yeniden adlandirilamadi" % (src_path, final))
        return
    eal.save_directory(dest, only_if_is_dirty=False, recursive=True)
    _log("tamam: " + final)


def import_all():
    """Eksik olanlari aktarir. Dondurur: hala eksik olan hedef sayisi."""
    missing = 0
    for job in JOBS:
        try:
            import_glb(*job)
        except Exception as e:
            unreal.log_error("UltraUs import hatasi (%s): %s (Docs/import-karakter.md)" % (job[0], e))
        if not unreal.EditorAssetLibrary.does_asset_exist(job[2]):
            missing += 1
    return missing


# ---- Editor acilisinda: asset registry taramasi bitince bir kez calis ----
_state = {"handle": None, "waited": 0.0, "done": False}


def _registry_busy():
    try:
        return unreal.AssetRegistryHelpers.get_asset_registry().is_loading_assets()
    except Exception:
        return False


def _tick(delta):
    if _state["done"]:
        return
    _state["waited"] += delta
    if _registry_busy() and _state["waited"] < 300.0:
        return  # tarama bitmeden "asset var mi" sorusu yanlis cevap verebilir
    _state["done"] = True
    if _state["handle"] is not None:
        unreal.unregister_slate_post_tick_callback(_state["handle"])
        _state["handle"] = None
    try:
        missing = import_all()
        if missing:
            unreal.log_warning("UltraUs import: %d model hala yok. Output Log'daki hatalara bak ya da ImportAssets.bat calistir." % missing)
        else:
            _log("tum modeller hazir")
    except Exception as e:
        unreal.log_error("UltraUs import beklenmeyen hata: %s" % e)


def schedule():
    """init_unreal.py ve DefaultEngine.ini StartupScripts ikisi de cagirir; sadece bir kez kaydolur."""
    if _state["handle"] is not None or _state["done"]:
        return
    try:
        _state["handle"] = unreal.register_slate_post_tick_callback(_tick)
        _log("baslangic kontrolu planlandi")
    except Exception as e:  # Slate yok (commandlet): dogrudan calis
        _log("slate yok (%s), dogrudan calisiyor" % e)
        _state["done"] = True
        import_all()



# Ultra Us: editor acilisinda otomatik calisir (PythonScriptPlugin, Content/Python/init_unreal.py).
# Karakter modeli henuz ice aktarilmamissa Assets/Source/Characters/karakter.glb dosyasini
# tek bir Static Mesh olarak /Game/Characters/Crewmate/SM_Crewmate'e aktarir ve kaydeder.
# Elle yapmak icin: Docs/import-karakter.md
import os
import unreal

DEST = "/Game/Characters/Crewmate"
FINAL = DEST + "/SM_Crewmate"
SRC = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), "Assets", "Source", "Characters", "karakter.glb")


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


def import_crewmate():
    eal = unreal.EditorAssetLibrary
    if eal.does_asset_exist(FINAL):
        return
    if not os.path.isfile(SRC):
        unreal.log_warning("UltraUs import: kaynak yok: %s (git lfs install + git lfs pull?)" % SRC)
        return
    if os.path.getsize(SRC) < 10000:
        unreal.log_warning("UltraUs import: %s cok kucuk, LFS isaretcisi olabilir. 'git lfs pull' calistir." % SRC)
        return
    _log("karakter.glb ice aktariliyor -> " + DEST)
    task = unreal.AssetImportTask()
    task.set_editor_property("filename", SRC)
    task.set_editor_property("destination_path", DEST)
    task.set_editor_property("automated", True)
    task.set_editor_property("save", True)
    task.set_editor_property("replace_existing", True)
    p = _pipeline()
    if p is not None:
        task.set_editor_property("options", p)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])

    # Olusan Static Mesh'i sabit ada tasi (C++ bu yolu yukler)
    meshes = []
    for path in eal.list_assets(DEST, recursive=True, include_folder=False):
        a = eal.load_asset(path)
        if isinstance(a, unreal.StaticMesh):
            meshes.append(a)
    if not meshes:
        unreal.log_error("UltraUs import: Static Mesh olusmadi. Docs/import-karakter.md adimlarini elle uygula.")
        return
    if len(meshes) > 1:
        unreal.log_warning("UltraUs import: %d mesh olustu (birlestirme calismadi?). Ilki kullaniliyor." % len(meshes))
    src_path = meshes[0].get_path_name().split(".")[0]
    if src_path != FINAL and not eal.rename_asset(src_path, FINAL):
        unreal.log_error("UltraUs import: %s -> %s yeniden adlandirilamadi" % (src_path, FINAL))
        return
    eal.save_directory(DEST, only_if_is_dirty=False, recursive=True)
    _log("tamam: " + FINAL)


# Editor tamamen acildiktan sonra (ilk Slate karesi) bir kez calis
_handle = None


def _once(delta):
    global _handle
    if _handle is not None:
        unreal.unregister_slate_post_tick_callback(_handle)
        _handle = None
    try:
        import_crewmate()
    except Exception as e:
        unreal.log_error("UltraUs import hatasi: %s (Docs/import-karakter.md)" % e)


if getattr(unreal, "is_editor", lambda: True)():
    _handle = unreal.register_slate_post_tick_callback(_once)

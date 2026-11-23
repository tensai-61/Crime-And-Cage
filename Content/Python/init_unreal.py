# Ultra Us: UE 5.x, projenin Content/Python/init_unreal.py dosyasini editor acilisinda otomatik calistirir (PythonScriptPlugin).
# Asil is ultraus_import.py'de; burada sadece planlanir (DefaultEngine.ini StartupScripts de ayni seyi yapar, iki kez calismaz).
import unreal

try:
    import ultraus_import
    ultraus_import.schedule()
except Exception as e:
    unreal.log_error("UltraUs import: baslatilamadi: %s" % e)

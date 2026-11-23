# ImportAssets.bat ile: UnrealEditor-Cmd.exe UltraUs.uproject -run=pythonscript -script=<bu dosya>
import sys
import unreal
import ultraus_import

missing = ultraus_import.import_all()
if missing:
    unreal.log_error("UltraUs import: %d model aktarilamadi" % missing)
else:
    unreal.log("UltraUs import: tum modeller hazir")

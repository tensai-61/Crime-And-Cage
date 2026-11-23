using UnrealBuildTool;
public class UltraUsEditorTarget : TargetRules
{
    public UltraUsEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("UltraUs");
    }
}

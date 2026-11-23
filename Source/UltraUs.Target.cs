using UnrealBuildTool;
public class UltraUsTarget : TargetRules
{
    public UltraUsTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("UltraUs");
    }
}

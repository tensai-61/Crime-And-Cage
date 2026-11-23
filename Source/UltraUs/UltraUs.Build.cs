using UnrealBuildTool;

public class UltraUs : ModuleRules
{
    public UltraUs(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageType.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput", "NetCore" });
    }
}

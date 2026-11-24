#include "Modules/ModuleManager.h"

class FUltraUsModule : public FDefaultGameModuleImpl
{
public:
    virtual void StartupModule() override
    {
        UE_LOG(LogTemp, Display, TEXT("UltraUs surum 2026-11-24c yuklendi"));
    }
};

IMPLEMENT_PRIMARY_GAME_MODULE(FUltraUsModule, UltraUs, "UltraUs");

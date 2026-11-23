#pragma once
#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "UltraUsHUD.generated.h"

// Rol yazisi sadece bu HUD'un sahibi olan yerel oyuncunun ekranina cizilir.
UCLASS()
class AUltraUsHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};

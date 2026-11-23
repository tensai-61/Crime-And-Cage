#include "UltraUsHUD.h"
#include "UltraUsPlayerState.h"
#include "GameFramework/PlayerController.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"

void AUltraUsHUD::DrawHUD()
{
    Super::DrawHUD();
    APlayerController* PC = GetOwningPlayerController();
    if (!PC || !PC->IsLocalController() || !Canvas) return;
    const AUltraUsPlayerState* PS = PC->GetPlayerState<AUltraUsPlayerState>();
    if (!PS || PS->UltraRole == EUltraRole::None) return;

    const bool bImp = PS->UltraRole == EUltraRole::Impostor;
    UFont* Font = GEngine ? GEngine->GetLargeFont() : nullptr;
    DrawText(bImp ? TEXT("ROLUN: IMPOSTOR") : TEXT("ROLUN: CREWMATE"),
        bImp ? FLinearColor::Red : FLinearColor(0.f, 1.f, 1.f), 40.f, 40.f, Font, 2.f);

    if (bImp)
    {
        float Y = 90.f;
        for (const APlayerState* Mate : PS->ImpostorTeammates)
        {
            if (!Mate) continue;
            DrawText(FString::Printf(TEXT("Diger Impostor: %s"), *Mate->GetPlayerName()),
                FLinearColor::Red, 40.f, Y, Font, 1.2f);
            Y += 30.f;
        }
    }
}

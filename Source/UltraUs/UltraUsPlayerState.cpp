#include "UltraUsPlayerState.h"
#include "Net/UnrealNetwork.h"
#include "Engine/Engine.h"

AUltraUsPlayerState::AUltraUsPlayerState() {}   // APlayerState zaten replicate olur

void AUltraUsPlayerState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, UltraRole, COND_OwnerOnly);
    DOREPLIFETIME(AUltraUsPlayerState, bAlive);
    DOREPLIFETIME(AUltraUsPlayerState, ColorIndex);
    DOREPLIFETIME(AUltraUsPlayerState, bLoaded);
}

void AUltraUsPlayerState::OnRep_UltraRole()
{
    if (!GEngine || UltraRole == EUltraRole::None) return;
    const bool bImp = UltraRole == EUltraRole::Impostor;
    // Gecici gosterim (HUD sonra): her pencere sadece kendi rolunu gorur
    GEngine->AddOnScreenDebugMessage(-1, 15.f, bImp ? FColor::Red : FColor::Cyan,
        bImp ? TEXT("ROLUN: IMPOSTOR") : TEXT("ROLUN: CREWMATE"), true, FVector2D(3.f, 3.f));
}

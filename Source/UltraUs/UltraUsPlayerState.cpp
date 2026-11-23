#include "UltraUsPlayerState.h"
#include "Net/UnrealNetwork.h"
#include "Engine/Engine.h"

AUltraUsPlayerState::AUltraUsPlayerState() { bReplicates = true; }

void AUltraUsPlayerState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const
{
    Super::GetLifetimeReplicatedProps(Out);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, Role, COND_OwnerOnly);
    DOREPLIFETIME(AUltraUsPlayerState, bAlive);
    DOREPLIFETIME(AUltraUsPlayerState, ColorIndex);
    DOREPLIFETIME(AUltraUsPlayerState, bLoaded);
}

void AUltraUsPlayerState::OnRep_Role()
{
    if (!GEngine || Role == EUltraRole::None) return;
    const bool bImp = Role == EUltraRole::Impostor;
    // Gecici gosterim (HUD sonra): her pencere sadece kendi rolunu gorur
    GEngine->AddOnScreenDebugMessage(-1, 15.f, bImp ? FColor::Red : FColor::Cyan,
        bImp ? TEXT("ROLUN: IMPOSTOR") : TEXT("ROLUN: CREWMATE"), true, FVector2D(3.f, 3.f));
}

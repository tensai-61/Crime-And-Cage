#include "UltraUsPlayerState.h"
#include "Net/UnrealNetwork.h"

AUltraUsPlayerState::AUltraUsPlayerState() {}   // APlayerState zaten replicate olur

void AUltraUsPlayerState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, UltraRole, COND_OwnerOnly);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, ImpostorTeammates, COND_OwnerOnly);
    DOREPLIFETIME(AUltraUsPlayerState, bAlive);
    DOREPLIFETIME(AUltraUsPlayerState, ColorIndex);
    DOREPLIFETIME(AUltraUsPlayerState, bLoaded);
}

void AUltraUsPlayerState::OnRep_UltraRole()
{
    // Gosterim AUltraUsHUD'da, sadece sahibinin ekraninda. Debug mesaji PIE'de tum pencerelere dustugu icin kaldirildi.
}

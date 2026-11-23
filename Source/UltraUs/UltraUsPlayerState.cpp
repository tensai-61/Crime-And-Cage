#include "UltraUsPlayerState.h"
#include "Net/UnrealNetwork.h"

AUltraUsPlayerState::AUltraUsPlayerState() { bReplicates = true; }

void AUltraUsPlayerState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const
{
    Super::GetLifetimeReplicatedProps(Out);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, Role, COND_OwnerOnly);
    DOREPLIFETIME(AUltraUsPlayerState, bAlive);
    DOREPLIFETIME(AUltraUsPlayerState, ColorIndex);
}

void AUltraUsPlayerState::PreReplication(IRepChangedPropertyTracker& Tracker)
{
    Super::PreReplication(Tracker);
}

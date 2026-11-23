#include "UltraUsGameMode.h"
#include "UltraUsPlayerState.h"
#include "UltraUsCharacter.h"
#include "GameFramework/GameStateBase.h"
#include "Algo/RandomShuffle.h"

AUltraUsGameMode::AUltraUsGameMode()
{
    PlayerStateClass = AUltraUsPlayerState::StaticClass();
    DefaultPawnClass = AUltraUsCharacter::StaticClass();
}

void AUltraUsGameMode::StartUltraUs()
{
    if (!HasAuthority()) return;
    if (GameState->PlayerArray.Num() < MinPlayers) return;
    AssignRoles();
}

void AUltraUsGameMode::AssignRoles()
{
    TArray<AUltraUsPlayerState*> Players;
    for (APlayerState* PS : GameState->PlayerArray)
        if (AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(PS)) Players.Add(U);

    Algo::RandomShuffle(Players);
    const int32 N = FMath::Clamp(ImpostorCount, 1, FMath::Max(1, Players.Num() / 2));
    for (int32 i = 0; i < Players.Num(); ++i)
    {
        Players[i]->Role = (i < N) ? EUltraRole::Impostor : EUltraRole::Crewmate;
        Players[i]->bAlive = true;
        Players[i]->ForceNetUpdate();
    }
}

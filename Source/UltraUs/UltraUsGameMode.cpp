#include "UltraUsGameMode.h"
#include "UltraUsPlayerState.h"
#include "UltraUsCharacter.h"
#include "SkeldBlockout.h"
#include "GameFramework/GameStateBase.h"
#include "GameFramework/PlayerController.h"
#include "Algo/RandomShuffle.h"
#include "TimerManager.h"

AUltraUsGameMode::AUltraUsGameMode()
{
    PlayerStateClass = AUltraUsPlayerState::StaticClass();
    DefaultPawnClass = AUltraUsCharacter::StaticClass();
}

void AUltraUsGameMode::BeginPlay()
{
    Super::BeginPlay();
    GetWorld()->SpawnActor<ASkeldBlockout>(FVector::ZeroVector, FRotator::ZeroRotator);
}

AActor* AUltraUsGameMode::ChoosePlayerStart_Implementation(AController* Player)
{
    return nullptr; // Dogus noktasi RestartPlayer'da koddan verilir
}

void AUltraUsGameMode::RestartPlayer(AController* NewPlayer)
{
    if (!NewPlayer) return;
    const TArray<FVector> Points = ASkeldBlockout::SpawnPoints();
    const FVector Loc = Points[NextSpawn++ % Points.Num()];
    const FRotator Rot = (Points[0] - Loc).Rotation();
    RestartPlayerAtTransform(NewPlayer, FTransform(FRotator(0, Rot.Yaw, 0), Loc));
}

void AUltraUsGameMode::PostLogin(APlayerController* NewPlayer)
{
    Super::PostLogin(NewPlayer);
    if (!bStarted && GameState->PlayerArray.Num() >= MinPlayers)
        GetWorldTimerManager().SetTimer(StartTimer, this, &AUltraUsGameMode::StartUltraUs, StartDelay, false);
}

void AUltraUsGameMode::StartUltraUs()
{
    if (!HasAuthority() || bStarted) return;
    if (GameState->PlayerArray.Num() < MinPlayers) return;
    bStarted = true;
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
        Players[i]->ColorIndex = (uint8)i;
        Players[i]->bAlive = true;
        Players[i]->ForceNetUpdate();
    }
}

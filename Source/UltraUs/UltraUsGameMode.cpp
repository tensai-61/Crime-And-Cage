#include "UltraUsGameMode.h"
#include "UltraUsHUD.h"
#include "UltraUsPlayerState.h"
#include "UltraUsPlayerController.h"
#include "UltraUsGameState.h"
#include "UltraUsCharacter.h"
#include "SkeldBlockout.h"
#include "GameFramework/PlayerController.h"
#include "Algo/RandomShuffle.h"
#include "TimerManager.h"
#include "Engine/Engine.h"
#include "Engine/World.h"

// float -> uint8: once sinirla (negatif/buyuk deger tanimsiz davranis olmasin), sonra Sanitize araliga oturtur
static uint8 UltraToU8(float V) { return (uint8)FMath::Clamp(FMath::RoundToInt(V), 0, 255); }

AUltraUsGameMode::AUltraUsGameMode()
{
    PlayerStateClass = AUltraUsPlayerState::StaticClass();
    PlayerControllerClass = AUltraUsPlayerController::StaticClass();
    HUDClass = AUltraUsHUD::StaticClass();
    GameStateClass = AUltraUsGameState::StaticClass();
    DefaultPawnClass = AUltraUsCharacter::StaticClass();
    bStartPlayersAsSpectators = true;   // Herkes yuklenip oyun baslayana kadar kimse karakterle oyuna girmez
}

void AUltraUsGameMode::BeginPlay()
{
    Super::BeginPlay();
    GetWorld()->SpawnActor<ASkeldBlockout>(FVector::ZeroVector, FRotator::ZeroRotator);
}

void AUltraUsGameMode::PreLogin(const FString& Options, const FString& Address, const FUniqueNetIdRepl& UniqueId, FString& ErrorMessage)
{
    Super::PreLogin(Options, Address, UniqueId, ErrorMessage);
    if (!ErrorMessage.IsEmpty()) return;
    const AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    const int32 Max = GS ? FMath::Min<int32>(GS->Settings.MaxPlayers, MaxPlayersHard) : MaxPlayersHard;
    if (bStarted) ErrorMessage = TEXT("Oyun basladi, lobiye katilamazsin.");
    else if (GetNumPlayers() >= Max) ErrorMessage = TEXT("Lobi dolu.");
}

void AUltraUsGameMode::PostLogin(APlayerController* NewPlayer)
{
    Super::PostLogin(NewPlayer);
    AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    if (GS && !GS->Host) GS->Host = NewPlayer->PlayerState;   // ilk giren host
    // En kucuk bos renk (cikanin rengi PlayerArray'den dustugu icin kendiliginden bosalir)
    if (AUltraUsPlayerState* PS = NewPlayer ? NewPlayer->GetPlayerState<AUltraUsPlayerState>() : nullptr)
        for (int32 c = 0; c < UltraColors::Num; ++c)
            if (!IsColorTaken((uint8)c, PS)) { PS->SetColorIndex((uint8)c); break; }
}

bool AUltraUsGameMode::IsColorTaken(uint8 Color, const APlayerState* Except) const
{
    const AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    if (!GS) return false;
    for (const APlayerState* P : GS->PlayerArray)
        if (const AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(P))
            if (U != Except && U->ColorIndex == Color) return true;
    return false;
}

void AUltraUsGameMode::RequestColor(AUltraUsPlayerController* PC, uint8 Color)
{
    const AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    AUltraUsPlayerState* PS = PC ? PC->GetPlayerState<AUltraUsPlayerState>() : nullptr;
    if (!GS || !PS) return;
    if (bStarted || GS->Phase != EUltraPhase::Lobby) { PC->ClientMessage(TEXT("Renk sadece lobide degisir.")); return; }
    if (Color >= UltraColors::Num) { PC->ClientMessage(TEXT("Gecersiz renk (0-11).")); return; }
    if (PS->ColorIndex == Color) return;
    if (IsColorTaken(Color, PS)) { PC->ClientMessage(FString::Printf(TEXT("%s baska oyuncuda."), UltraColors::Name(Color))); return; }
    PS->SetColorIndex(Color);
}

void AUltraUsGameMode::Logout(AController* Exiting)
{
    Super::Logout(Exiting);
    AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    if (GS && Exiting && GS->Host == Exiting->PlayerState)
    {
        GS->Host = nullptr;   // host cikarsa siradaki oyuncu host olur
        for (APlayerState* PS : GS->PlayerArray) if (PS && PS != Exiting->PlayerState) { GS->Host = PS; break; }
    }
}

void AUltraUsGameMode::OnPlayerLoaded(AUltraUsPlayerController* PC)
{
    if (AUltraUsPlayerState* PS = PC ? PC->GetPlayerState<AUltraUsPlayerState>() : nullptr)
    {
        PS->bLoaded = true;
        PS->ForceNetUpdate();
    }
    TryAutoStart();
}

bool AUltraUsGameMode::AllLoadedAndEnough(FString* Why) const
{
    const AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    if (!GS) return false;
    const int32 N = GS->PlayerArray.Num();
    if (N < MinPlayers) { if (Why) *Why = FString::Printf(TEXT("En az %d oyuncu gerekli (%d var)."), MinPlayers, N); return false; }
    if (N < FUltraLobbySettings::MinPlayersForImpostors(GS->Settings.NumImpostors))
    { if (Why) *Why = TEXT("Bu Impostor sayisi icin oyuncu yetersiz."); return false; }
    for (APlayerState* PS : GS->PlayerArray)
    {
        const AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(PS);
        if (!U || !U->bLoaded) { if (Why) *Why = TEXT("Herkesin yuklemesi bitmedi."); return false; }
    }
    return true;
}

void AUltraUsGameMode::TryAutoStart()
{
    if (bStarted || !bAutoStartWhenAllLoaded || !AllLoadedAndEnough()) return;
    GetWorldTimerManager().SetTimer(StartTimer, this, &AUltraUsGameMode::StartMatch, StartDelay, false);
}

void AUltraUsGameMode::HostRequestStart(AUltraUsPlayerController* PC)
{
    const AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    if (bStarted || !GS || !PC || GS->Host != PC->PlayerState) return;
    FString Why;
    if (!AllLoadedAndEnough(&Why)) { PC->ClientMessage(Why); return; }
    StartMatch();
}

void AUltraUsGameMode::StartMatch()
{
    if (bStarted || !AllLoadedAndEnough()) return;   // gecikme sirasinda biri ciktiysa/yuklenmediyse baslama
    bStarted = true;
    AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    GS->Phase = EUltraPhase::Playing;
    AssignRoles();
    for (FConstPlayerControllerIterator It = GetWorld()->GetPlayerControllerIterator(); It; ++It)
    {
        APlayerController* PC = It->Get();
        if (!PC) continue;
        PC->PlayerState->SetIsSpectator(false);
        PC->PlayerState->SetIsOnlyASpectator(false);
        RestartPlayer(PC);
        if (AUltraUsCharacter* C = Cast<AUltraUsCharacter>(PC->GetPawn())) C->ApplySpeed(GS->Settings.PlayerSpeed);
    }
}

void AUltraUsGameMode::SetSetting(AUltraUsPlayerController* PC, const FString& Name, float V)
{
    AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    if (bStarted || !GS || !PC || GS->Host != PC->PlayerState) return;   // sadece host, sadece lobide
    FUltraLobbySettings& S = GS->Settings;
    const FString N = Name.ToLower();
    if (N == TEXT("maxplayers")) S.MaxPlayers = UltraToU8(V);
    else if (N == TEXT("impostors")) S.NumImpostors = UltraToU8(V);
    else if (N == TEXT("confirmejects")) S.bConfirmEjects = V != 0;
    else if (N == TEXT("emergencymeetings")) S.EmergencyMeetings = UltraToU8(V);
    else if (N == TEXT("anonymousvotes")) S.bAnonymousVotes = V != 0;
    else if (N == TEXT("emergencycooldown")) S.EmergencyCooldown = UltraToU8(V);
    else if (N == TEXT("discussiontime")) S.DiscussionTime = UltraToU8(V);
    else if (N == TEXT("votingtime")) S.VotingTime = FMath::RoundToInt(V);
    else if (N == TEXT("playerspeed")) S.PlayerSpeed = V;
    else if (N == TEXT("crewmatevision")) S.CrewmateVision = V;
    else if (N == TEXT("impostorvision")) S.ImpostorVision = V;
    else if (N == TEXT("killcooldown")) S.KillCooldown = V;
    else if (N == TEXT("killdistance")) S.KillDistance = (EKillDistance)FMath::Clamp((int32)V, 0, 2);
    else if (N == TEXT("taskbarupdates")) S.TaskBarUpdates = (ETaskBarUpdates)FMath::Clamp((int32)V, 0, 2);
    else if (N == TEXT("visualtasks")) S.bVisualTasks = V != 0;
    else if (N == TEXT("commontasks")) S.CommonTasks = UltraToU8(V);
    else if (N == TEXT("longtasks")) S.LongTasks = UltraToU8(V);
    else if (N == TEXT("shorttasks")) S.ShortTasks = UltraToU8(V);
    else { PC->ClientMessage(TEXT("Bilinmeyen ayar.")); return; }
    S.Sanitize();
    GS->ForceNetUpdate();
}

AActor* AUltraUsGameMode::ChoosePlayerStart_Implementation(AController* Player) { return nullptr; }

void AUltraUsGameMode::RestartPlayer(AController* NewPlayer)
{
    if (!NewPlayer || !bStarted) return;   // lobide karakter yok
    const TArray<FVector> Points = ASkeldBlockout::SpawnPoints();
    const FVector Loc = Points[NextSpawn++ % Points.Num()];
    const FRotator Rot = (Points[0] - Loc).Rotation();
    RestartPlayerAtTransform(NewPlayer, FTransform(FRotator(0, Rot.Yaw, 0), Loc));
}

void AUltraUsGameMode::AssignRoles()
{
    const AUltraUsGameState* GS = GetGameState<AUltraUsGameState>();
    TArray<AUltraUsPlayerState*> Players;
    for (APlayerState* PS : GS->PlayerArray)
        if (AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(PS)) Players.Add(U);

    Algo::RandomShuffle(Players);
    const int32 N = FMath::Clamp<int32>(GS->Settings.NumImpostors, 1, 2);
    for (int32 i = 0; i < Players.Num(); ++i)
    {
        Players[i]->UltraRole = (i < N) ? EUltraRole::Impostor : EUltraRole::Crewmate;
        Players[i]->bAlive = true;
        Players[i]->ImpostorTeammates.Reset();
    }
    // Impostor'lar birbirini bilir (owner-only replike edilir, Crewmate'lere gitmez)
    for (int32 i = 0; i < Players.Num(); ++i)
    {
        if (Players[i]->UltraRole == EUltraRole::Impostor)
            for (int32 j = 0; j < Players.Num(); ++j)
                if (j != i && Players[j]->UltraRole == EUltraRole::Impostor)
                    Players[i]->ImpostorTeammates.Add(Players[j]);
        Players[i]->ForceNetUpdate();
    }
}

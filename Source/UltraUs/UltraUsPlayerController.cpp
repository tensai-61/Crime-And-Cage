#include "UltraUsPlayerController.h"
#include "UltraUsGameMode.h"
#include "UltraUsGameState.h"
#include "SkeldBlockout.h"
#include "EngineUtils.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "TimerManager.h"

void AUltraUsPlayerController::BeginPlay()
{
    Super::BeginPlay();
    if (IsLocalController())
        GetWorldTimerManager().SetTimer(LoadTimer, this, &AUltraUsPlayerController::CheckLoaded, 0.25f, true);
}

void AUltraUsPlayerController::CheckLoaded()
{
    if (bReported) return;
    // Harita (koddan kurulan Skeld) bu makinede kurulmus ve GameState gelmis olmali
    bool bMap = false;
    for (TActorIterator<ASkeldBlockout> It(GetWorld()); It; ++It) if (It->IsBuilt()) { bMap = true; break; }
    if (!bMap || !GetWorld()->GetGameState<AUltraUsGameState>() || !PlayerState) return;
    bReported = true;
    GetWorldTimerManager().ClearTimer(LoadTimer);
    ServerReportLoaded();
}

void AUltraUsPlayerController::ServerReportLoaded_Implementation()
{
    if (AUltraUsGameMode* GM = GetWorld()->GetAuthGameMode<AUltraUsGameMode>()) GM->OnPlayerLoaded(this);
}

void AUltraUsPlayerController::ServerSetSetting_Implementation(const FString& Name, float Value)
{
    if (AUltraUsGameMode* GM = GetWorld()->GetAuthGameMode<AUltraUsGameMode>()) GM->SetSetting(this, Name, Value);
}

void AUltraUsPlayerController::ServerRequestStart_Implementation()
{
    if (AUltraUsGameMode* GM = GetWorld()->GetAuthGameMode<AUltraUsGameMode>()) GM->HostRequestStart(this);
}

void AUltraUsPlayerController::UltraSettings()
{
    const AUltraUsGameState* GS = GetWorld()->GetGameState<AUltraUsGameState>();
    if (!GS || !GEngine) return;
    const FUltraLobbySettings& S = GS->Settings;
    GEngine->AddOnScreenDebugMessage(-1, 10.f, FColor::White, FString::Printf(
        TEXT("Impostor %d | Kill CD %.1f | Hiz %.2f | Gorus C %.2f I %.2f | Toplanti %d (CD %d) | Tartisma %d | Oylama %d | Gorev O%d U%d K%d"),
        S.NumImpostors, S.KillCooldown, S.PlayerSpeed, S.CrewmateVision, S.ImpostorVision,
        S.EmergencyMeetings, S.EmergencyCooldown, S.DiscussionTime, S.VotingTime, S.CommonTasks, S.LongTasks, S.ShortTasks));
}

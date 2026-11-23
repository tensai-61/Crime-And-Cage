#include "UltraUsPlayerController.h"
#include "UltraUsGameMode.h"
#include "UltraUsGameState.h"
#include "SkeldBlockout.h"
#include "UltraUsHUD.h"
#include "UltraUsPlayerState.h"
#include "InputCoreTypes.h"
#include "EngineUtils.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "TimerManager.h"

void AUltraUsPlayerController::BeginPlay()
{
    Super::BeginPlay();
    if (IsLocalController())
    {
        GetWorldTimerManager().SetTimer(LoadTimer, this, &AUltraUsPlayerController::CheckLoaded, 0.25f, true);
        // Orijinal PC surumundeki gibi imlec hep gorunur; klavye oyuna gider
        bShowMouseCursor = true;
        FInputModeGameAndUI Mode;
        Mode.SetHideCursorDuringCapture(false);
        Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
        SetInputMode(Mode);
    }
}

void AUltraUsPlayerController::PlayerTick(float DeltaTime)
{
    Super::PlayerTick(DeltaTime);
    if (!IsLocalController()) return;
    AUltraUsHUD* H = GetHUD<AUltraUsHUD>();
    if (!H) return;

    EUltraUIAction Act = EUltraUIAction::None;
    uint8 ActParam = 0;
    if (WasInputKeyJustPressed(EKeys::LeftMouseButton))
    {
        float MX = 0.f, MY = 0.f;
        if (GetMousePosition(MX, MY)) Act = H->ActionAt(MX, MY, &ActParam);
    }
    if (WasInputKeyJustPressed(EKeys::Enter)) Act = EUltraUIAction::Start;
    if (WasInputKeyJustPressed(EKeys::Tab) || WasInputKeyJustPressed(EKeys::M)) Act = EUltraUIAction::ToggleMap;
    if (WasInputKeyJustPressed(EKeys::O)) Act = EUltraUIAction::ToggleOptions;   // F1/Esc PIE'de editorun tuslari, kullanilmaz

    const AUltraUsGameState* GS = GetWorld()->GetGameState<AUltraUsGameState>();
    const bool bLobby = GS && GS->Phase == EUltraPhase::Lobby;
    switch (Act)
    {
    case EUltraUIAction::Start:         if (bLobby) ServerRequestStart(); break;   // sunucu host/yukleme kurallarini dogrular
    case EUltraUIAction::ToggleOptions: if (bLobby) H->bOptionsOpen = !H->bOptionsOpen; break;
    case EUltraUIAction::ToggleMap:     if (!bLobby) H->bMapOpen = !H->bMapOpen; break;
    case EUltraUIAction::CloseMap:      H->bMapOpen = false; break;
    case EUltraUIAction::PickColor:     if (bLobby) ServerRequestColor(ActParam); break;
    default: break;
    }
}

void AUltraUsPlayerController::UltraPreview(const FString& Screen)
{
    AUltraUsHUD* H = GetHUD<AUltraUsHUD>();
    if (!H) return;
    const FString S = Screen.ToLower();
    H->Preview = S == TEXT("menu") ? EUltraPreview::Menu : S == TEXT("reveal") ? EUltraPreview::Reveal
        : S == TEXT("meeting") ? EUltraPreview::Meeting : S == TEXT("eject") ? EUltraPreview::Eject
        : S == TEXT("win") ? EUltraPreview::Win : S == TEXT("lose") ? EUltraPreview::Lose : EUltraPreview::None;
    H->PreviewStart = GetWorld()->GetTimeSeconds();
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

void AUltraUsPlayerController::UltraColor(const FString& ColorOrName)
{
    const int32 C = UltraColors::FromString(ColorOrName);
    if (C < 0) { ClientMessage(TEXT("Kullanim: UltraColor <0-11|Red|Blue|Green|Pink|Orange|Yellow|Black|White|Purple|Brown|Cyan|Lime>")); return; }
    ServerRequestColor((uint8)C);
}

void AUltraUsPlayerController::ServerRequestColor_Implementation(uint8 Color)
{
    if (AUltraUsGameMode* GM = GetWorld()->GetAuthGameMode<AUltraUsGameMode>()) GM->RequestColor(this, Color);
}

void AUltraUsPlayerController::UltraSettings()
{
    const AUltraUsGameState* GS = GetWorld()->GetGameState<AUltraUsGameState>();
    if (!GS) return;
    const FUltraLobbySettings& S = GS->Settings;
    ClientMessage(FString::Printf(
        TEXT("Impostor %d | Kill CD %.1f | Hiz %.2f | Gorus C %.2f I %.2f | Toplanti %d (CD %d) | Tartisma %d | Oylama %d | Gorev O%d U%d K%d"),
        S.NumImpostors, S.KillCooldown, S.PlayerSpeed, S.CrewmateVision, S.ImpostorVision,
        S.EmergencyMeetings, S.EmergencyCooldown, S.DiscussionTime, S.VotingTime, S.CommonTasks, S.LongTasks, S.ShortTasks));
}

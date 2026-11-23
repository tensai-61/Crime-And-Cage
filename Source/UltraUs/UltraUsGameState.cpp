#include "UltraUsGameState.h"
#include "Net/UnrealNetwork.h"
#include "GameFramework/PlayerState.h"

static float Snap(float V, float Lo, float Hi, float Step) { return FMath::Clamp(FMath::RoundToFloat(V / Step) * Step, Lo, Hi); }

void FUltraLobbySettings::Sanitize()
{
    MaxPlayers = (uint8)FMath::Clamp<int32>(MaxPlayers, 4, 10);
    NumImpostors = (uint8)FMath::Clamp<int32>(NumImpostors, 1, 2);
    EmergencyMeetings = (uint8)FMath::Clamp<int32>(EmergencyMeetings, 0, 9);
    EmergencyCooldown = (uint8)Snap((float)EmergencyCooldown, 0.f, 60.f, 5.f);
    DiscussionTime = (uint8)Snap((float)DiscussionTime, 0.f, 120.f, 15.f);
    VotingTime = FMath::RoundToInt(Snap((float)VotingTime, 0.f, 300.f, 15.f));
    PlayerSpeed = Snap(PlayerSpeed, 0.5f, 3.f, 0.25f);
    CrewmateVision = Snap(CrewmateVision, 0.25f, 5.f, 0.25f);
    ImpostorVision = Snap(ImpostorVision, 0.25f, 5.f, 0.25f);
    KillCooldown = Snap(KillCooldown, 10.f, 60.f, 2.5f);
    CommonTasks = (uint8)FMath::Clamp<int32>(CommonTasks, 0, 2);
    LongTasks = (uint8)FMath::Clamp<int32>(LongTasks, 0, 3);
    ShortTasks = (uint8)FMath::Clamp<int32>(ShortTasks, 0, 5);
}

void AUltraUsGameState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(AUltraUsGameState, Settings);
    DOREPLIFETIME(AUltraUsGameState, Phase);
    DOREPLIFETIME(AUltraUsGameState, Host);
}

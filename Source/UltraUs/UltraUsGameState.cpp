#include "UltraUsGameState.h"
#include "Net/UnrealNetwork.h"

static float Snap(float V, float Lo, float Hi, float Step) { return FMath::Clamp(FMath::RoundToFloat(V / Step) * Step, Lo, Hi); }

void FUltraLobbySettings::Sanitize()
{
    MaxPlayers = FMath::Clamp<int32>(MaxPlayers, 4, 10);
    NumImpostors = FMath::Clamp<int32>(NumImpostors, 1, 2);
    EmergencyMeetings = FMath::Clamp<int32>(EmergencyMeetings, 0, 9);
    EmergencyCooldown = (uint8)Snap(EmergencyCooldown, 0, 60, 5);
    DiscussionTime = (uint8)Snap(DiscussionTime, 0, 120, 15);
    VotingTime = (uint16)Snap(VotingTime, 0, 300, 15);
    PlayerSpeed = Snap(PlayerSpeed, 0.5f, 3.f, 0.25f);
    CrewmateVision = Snap(CrewmateVision, 0.25f, 5.f, 0.25f);
    ImpostorVision = Snap(ImpostorVision, 0.25f, 5.f, 0.25f);
    KillCooldown = Snap(KillCooldown, 10.f, 60.f, 2.5f);
    CommonTasks = FMath::Clamp<int32>(CommonTasks, 0, 2);
    LongTasks = FMath::Clamp<int32>(LongTasks, 0, 3);
    ShortTasks = FMath::Clamp<int32>(ShortTasks, 0, 5);
}

void AUltraUsGameState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const
{
    Super::GetLifetimeReplicatedProps(Out);
    DOREPLIFETIME(AUltraUsGameState, Settings);
    DOREPLIFETIME(AUltraUsGameState, Phase);
    DOREPLIFETIME(AUltraUsGameState, Host);
}

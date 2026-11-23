#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "UltraUsGameState.generated.h"

UENUM(BlueprintType) enum class EKillDistance : uint8 { Short, Medium, Long };
UENUM(BlueprintType) enum class ETaskBarUpdates : uint8 { Always, Meetings, Never };
UENUM(BlueprintType) enum class EUltraPhase : uint8 { Lobby, Playing, Meeting, Ended };

// Among Us Classic lobi ayarlari, varsayilanlar tasarim dokumani 4.1-4.2
USTRUCT(BlueprintType)
struct FUltraLobbySettings
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly) uint8 MaxPlayers = 10;          // 4-10 (Zeyd karari)
    UPROPERTY(BlueprintReadOnly) uint8 NumImpostors = 1;         // 1-3
    UPROPERTY(BlueprintReadOnly) bool bConfirmEjects = true;
    UPROPERTY(BlueprintReadOnly) uint8 EmergencyMeetings = 1;    // 0-9
    UPROPERTY(BlueprintReadOnly) bool bAnonymousVotes = false;
    UPROPERTY(BlueprintReadOnly) uint8 EmergencyCooldown = 15;   // 0-60, 5'er
    UPROPERTY(BlueprintReadOnly) uint8 DiscussionTime = 15;      // 0-120, 15'er
    UPROPERTY(BlueprintReadOnly) uint16 VotingTime = 120;        // 0-300, 15'er
    UPROPERTY(BlueprintReadOnly) float PlayerSpeed = 1.f;        // 0.5-3.0, 0.25
    UPROPERTY(BlueprintReadOnly) float CrewmateVision = 1.f;     // 0.25-5.0
    UPROPERTY(BlueprintReadOnly) float ImpostorVision = 1.5f;    // 0.25-5.0
    UPROPERTY(BlueprintReadOnly) float KillCooldown = 45.f;      // 10-60, 2.5'er
    UPROPERTY(BlueprintReadOnly) EKillDistance KillDistance = EKillDistance::Medium;
    UPROPERTY(BlueprintReadOnly) ETaskBarUpdates TaskBarUpdates = ETaskBarUpdates::Always;
    UPROPERTY(BlueprintReadOnly) bool bVisualTasks = true;
    UPROPERTY(BlueprintReadOnly) uint8 CommonTasks = 1;          // 0-2
    UPROPERTY(BlueprintReadOnly) uint8 LongTasks = 1;            // 0-3
    UPROPERTY(BlueprintReadOnly) uint8 ShortTasks = 2;           // 0-5

    // Aralik ve adimlara oturtur; Impostor sayisi oyuncu sayisina gore (1:4+, 2:7+, 3:9+)
    void Sanitize();
    static int32 MinPlayersForImpostors(int32 N) { return N >= 3 ? 9 : (N == 2 ? 7 : 4); }
};

UCLASS()
class AUltraUsGameState : public AGameStateBase
{
    GENERATED_BODY()
public:
    UPROPERTY(Replicated, BlueprintReadOnly) FUltraLobbySettings Settings;
    UPROPERTY(Replicated, BlueprintReadOnly) EUltraPhase Phase = EUltraPhase::Lobby;
    UPROPERTY(Replicated, BlueprintReadOnly) APlayerState* Host = nullptr;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const override;
};

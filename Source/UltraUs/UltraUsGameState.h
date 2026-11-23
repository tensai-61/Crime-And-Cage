#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameStateBase.h"
#include "UltraUsGameState.generated.h"

class APlayerState;

UENUM(BlueprintType) enum class EKillDistance : uint8 { Short, Medium, Long };
UENUM(BlueprintType) enum class ETaskBarUpdates : uint8 { Always, Meetings, Never };
UENUM(BlueprintType) enum class EUltraPhase : uint8 { Lobby, Playing, Meeting, Ended };

// Among Us Classic lobi ayarlari, varsayilanlar tasarim dokumani 4.1-4.2
USTRUCT(BlueprintType)
struct FUltraLobbySettings
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 MaxPlayers = 10;          // 4-10 (Zeyd karari)
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 NumImpostors = 1;         // 1-2 (Zeyd karari)
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") bool bConfirmEjects = true;
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 EmergencyMeetings = 1;    // 0-9
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") bool bAnonymousVotes = false;
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 EmergencyCooldown = 15;   // 0-60, 5'er
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 DiscussionTime = 15;      // 0-120, 15'er
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") int32 VotingTime = 120;         // 0-300, 15'er
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") float PlayerSpeed = 1.f;        // 0.5-3.0, 0.25
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") float CrewmateVision = 1.f;     // 0.25-5.0
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") float ImpostorVision = 1.5f;    // 0.25-5.0
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") float KillCooldown = 45.f;      // 10-60, 2.5'er
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") EKillDistance KillDistance = EKillDistance::Medium;
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") ETaskBarUpdates TaskBarUpdates = ETaskBarUpdates::Always;
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") bool bVisualTasks = true;
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 CommonTasks = 1;          // 0-2
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 LongTasks = 1;            // 0-3
    UPROPERTY(BlueprintReadOnly, Category="UltraUs") uint8 ShortTasks = 2;           // 0-5

    // Aralik ve adimlara oturtur; Impostor sayisi oyuncu sayisina gore (1:4+, 2:7+)
    void Sanitize();
    static int32 MinPlayersForImpostors(int32 N) { return N >= 2 ? 7 : 4; }
};

UCLASS()
class AUltraUsGameState : public AGameStateBase
{
    GENERATED_BODY()
public:
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") FUltraLobbySettings Settings;
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") EUltraPhase Phase = EUltraPhase::Lobby;
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") TObjectPtr<APlayerState> Host = nullptr;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
};

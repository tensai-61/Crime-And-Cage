#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "UltraUsGameMode.generated.h"

UCLASS()
class AUltraUsGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AUltraUsGameMode();
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") int32 MinPlayers = 4;   // PIE testinde 2 yapin
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") int32 ImpostorCount = 1;
    // Sadece sunucuda calisir. Konsol: "StartUltraUs" ya da lobiden cagrilir.
    UFUNCTION(Exec) void StartUltraUs();
    void AssignRoles();
};

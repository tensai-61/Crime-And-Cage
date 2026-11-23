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
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") int32 MinPlayers = 2;   // Orijinal oyunda 4; test icin 2
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") int32 ImpostorCount = 1;
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") float StartDelay = 3.f;
    virtual void BeginPlay() override;
    virtual void PostLogin(APlayerController* NewPlayer) override;
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
    virtual bool ShouldSpawnAtStartSpot(AController* Player) override { return false; }
    virtual void RestartPlayer(AController* NewPlayer) override;
    UFUNCTION(Exec) void StartUltraUs();
    void AssignRoles();
private:
    bool bStarted = false;
    int32 NextSpawn = 0;
    FTimerHandle StartTimer;
};

#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "Engine/TimerHandle.h"
#include "UltraUsGameMode.generated.h"

class AUltraUsPlayerController;
class APlayerState;

UCLASS()
class AUltraUsGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AUltraUsGameMode();
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") int32 MinPlayers = 4;
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") int32 MaxPlayersHard = 10;
    // PIE kolayligi: herkes yuklenip MinPlayers dolunca otomatik basla. Kapatilirsa host UltraStart yazar (Among Us'taki Start dugmesi).
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") bool bAutoStartWhenAllLoaded = true;
    UPROPERTY(EditDefaultsOnly, Category="UltraUs") float StartDelay = 3.f;

    virtual void BeginPlay() override;
    virtual void PreLogin(const FString& Options, const FString& Address, const FUniqueNetIdRepl& UniqueId, FString& ErrorMessage) override;
    virtual void PostLogin(APlayerController* NewPlayer) override;
    virtual void Logout(AController* Exiting) override;
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
    virtual bool ShouldSpawnAtStartSpot(AController* Player) override { return false; }
    virtual void RestartPlayer(AController* NewPlayer) override;

    void OnPlayerLoaded(AUltraUsPlayerController* PC);
    void SetSetting(AUltraUsPlayerController* PC, const FString& Name, float Value);
    void HostRequestStart(AUltraUsPlayerController* PC);
    // Lobide renk secimi (sunucu dogrular: aralik, faz, baskasinda olmamasi)
    void RequestColor(AUltraUsPlayerController* PC, uint8 Color);
    bool IsColorTaken(uint8 Color, const APlayerState* Except) const;
private:
    bool AllLoadedAndEnough(FString* Why = nullptr) const;
    void TryAutoStart();
    void StartMatch();
    void AssignRoles();
    bool bStarted = false;
    int32 NextSpawn = 0;
    FTimerHandle StartTimer;
};

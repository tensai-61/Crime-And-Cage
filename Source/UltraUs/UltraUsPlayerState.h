#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerState.h"
#include "UltraUsPlayerState.generated.h"

UENUM(BlueprintType)
enum class EUltraRole : uint8 { None, Crewmate, Impostor };

UCLASS()
class AUltraUsPlayerState : public APlayerState
{
    GENERATED_BODY()
public:
    AUltraUsPlayerState();
    // Rol sadece sahibine replicate edilir: Crewmate baskasinin rolunu goremez.
    UPROPERTY(Replicated, BlueprintReadOnly) EUltraRole Role = EUltraRole::None;
    UPROPERTY(Replicated, BlueprintReadOnly) bool bAlive = true;
    UPROPERTY(Replicated, BlueprintReadOnly) uint8 ColorIndex = 0;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const override;
    virtual void PreReplication(IRepChangedPropertyTracker& Tracker) override;
};

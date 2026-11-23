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
    UPROPERTY(ReplicatedUsing=OnRep_Role, BlueprintReadOnly) EUltraRole Role = EUltraRole::None;
    UPROPERTY(Replicated, BlueprintReadOnly) bool bAlive = true;
    UPROPERTY(Replicated, BlueprintReadOnly) uint8 ColorIndex = 0;
    UPROPERTY(Replicated, BlueprintReadOnly) bool bLoaded = false;   // istemci haritayi yukledi
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const override;
    UFUNCTION() void OnRep_Role();
};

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
    // Not: "Role" adi AActor::Role ile cakisir (UHT golgeleme hatasi), o yuzden UltraRole.
    UPROPERTY(ReplicatedUsing=OnRep_UltraRole, BlueprintReadOnly, Category="UltraUs") EUltraRole UltraRole = EUltraRole::None;
    // Sadece Impostor'larda dolu; yine sadece sahibine gider (orijinaldeki gibi Impostor'lar birbirini bilir).
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") TArray<TObjectPtr<APlayerState>> ImpostorTeammates;
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") bool bAlive = true;
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") uint8 ColorIndex = 0;
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") bool bLoaded = false;   // istemci haritayi yukledi
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
    UFUNCTION() void OnRep_UltraRole();
};

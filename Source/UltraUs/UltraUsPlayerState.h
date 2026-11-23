#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerState.h"
#include "UltraUsPlayerState.generated.h"

UENUM(BlueprintType)
enum class EUltraRole : uint8 { None, Crewmate, Impostor };

// Oyuncu renkleri: tam 12, bu sirada (ColorIndex)
namespace UltraColors
{
    constexpr int32 Num = 12;
    FLinearColor Get(int32 Index);          // gecersizse gri
    const TCHAR* Name(int32 Index);         // Red, Blue, ... Lime
    int32 FromString(const FString& S);     // "3" ya da "Pink" -> 3, gecersizse -1
}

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
    // 0-11 (UltraColors), 255 = henuz atanmadi. Sunucu PostLogin'de en kucuk bos rengi verir; lobide oyuncu degistirebilir.
    UPROPERTY(ReplicatedUsing=OnRep_ColorIndex, BlueprintReadOnly, Category="UltraUs") uint8 ColorIndex = 255;
    UFUNCTION() void OnRep_ColorIndex();
    // Sunucuda da cagrilir (OnRep sunucuda calismaz)
    void SetColorIndex(uint8 NewIndex);
    UPROPERTY(Replicated, BlueprintReadOnly, Category="UltraUs") bool bLoaded = false;   // istemci haritayi yukledi
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
    UFUNCTION() void OnRep_UltraRole();
};

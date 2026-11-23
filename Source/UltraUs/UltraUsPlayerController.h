#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "Engine/TimerHandle.h"
#include "UltraUsPlayerController.generated.h"

UCLASS()
class AUltraUsPlayerController : public APlayerController
{
    GENERATED_BODY()
public:
    virtual void BeginPlay() override;
    // Yerel: fare tiklamalari (HUD placeholder dugmeleri) ve kisayollar: Enter=Baslat(host), Tab/M=Harita, O=Ayar paneli(host)
    virtual void PlayerTick(float DeltaTime) override;

    // Istemci harita/varliklari yukleyince sunucuya bildirir
    UFUNCTION(Server, Reliable) void ServerReportLoaded();
    // Sadece host: ayar degistir (sunucu dogrular)
    UFUNCTION(Server, Reliable) void ServerSetSetting(const FString& Name, float Value);
    UFUNCTION(Server, Reliable) void ServerRequestStart();
    // Lobide renk sec (0-11); sunucu bos olup olmadigini kontrol eder
    UFUNCTION(Server, Reliable) void ServerRequestColor(uint8 Color);
    // Konsol: UltraColor 3  ya da  UltraColor Pink
    UFUNCTION(Exec) void UltraColor(const FString& ColorOrName);

    // Konsol komutlari (lobi arayuzu gelene kadar): UltraSet KillCooldown 30 / UltraStart / UltraSettings
    UFUNCTION(Exec) void UltraSet(const FString& Name, float Value) { ServerSetSetting(Name, Value); }
    UFUNCTION(Exec) void UltraStart() { ServerRequestStart(); }
    UFUNCTION(Exec) void UltraSettings();
    // Sadece bu pencerede ekran onizlemesi: menu / reveal / meeting / eject / win / lose / none
    UFUNCTION(Exec) void UltraPreview(const FString& Screen);
private:
    void CheckLoaded();
    FTimerHandle LoadTimer;
    bool bReported = false;
};

#pragma once
#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "UltraUsUILayout.h"
#include "UltraUsHUD.generated.h"

class UFont;
class AUltraUsPlayerState;
class AUltraUsGameState;

enum class EUltraUIAction : uint8 { None, Start, ToggleMap, ToggleOptions, CloseMap, PickColor };
enum class EUltraPreview : uint8 { None, Menu, Reveal, Meeting, Eject, Win, Lose };
struct FUltraHit { FBox2D Rect; EUltraUIAction Action; uint8 Param = 0; };

// Gecici arayuz: her sey bu HUD'un sahibi olan YEREL oyuncu icin Canvas'a cizilir (PIE'de pencere basina ayri).
// Olculer UltraUsUILayout.h (Docs/ui-plan.md). Gercek gorseller gelince UMG'ye tasinacak.
UCLASS()
class AUltraUsHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
    // Fare tiklamasi: tiklanan placeholder dugmenin eylemi (PlayerController cagirir)
    EUltraUIAction ActionAt(float X, float Y, uint8* OutParam = nullptr) const;

    bool bMapOpen = false;
    bool bOptionsOpen = false;
    EUltraPreview Preview = EUltraPreview::None;
    float PreviewStart = 0.f;
private:
    TArray<FUltraHit> Hits;
    float RevealUntil = -1.f;
    bool bRevealShown = false;

    FBox2D R(const UltraUI::FFrac& F) const;
    void Box(const UltraUI::FFrac& F, const FLinearColor& Fill, const FString& Label, EUltraUIAction Action = EUltraUIAction::None, float TextScale = 1.f);
    void Text(const FString& S, float FX, float FY, const FLinearColor& C, float Scale = 1.f, bool bCenter = false);

    void DrawLobby(const AUltraUsGameState* GS, const AUltraUsPlayerState* PS);
    void DrawColorPicker(const AUltraUsGameState* GS, const AUltraUsPlayerState* PS);
    void DrawGameHUD(const AUltraUsGameState* GS, const AUltraUsPlayerState* PS);
    void DrawMap();
    void DrawReveal(const AUltraUsPlayerState* PS);
    void DrawMeeting(const AUltraUsGameState* GS);
    void DrawEject(float T);
    void DrawEnd(bool bWin, const AUltraUsGameState* GS);
    void DrawMenu();
    UFont* Font() const;
};

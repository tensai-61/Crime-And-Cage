#include "UltraUsPlayerState.h"
#include "Net/UnrealNetwork.h"
#include "GameFramework/Pawn.h"
#include "UltraUsCharacter.h"

namespace UltraColors
{
    static const TCHAR* const Names[Num] = {
        TEXT("Red"), TEXT("Blue"), TEXT("Green"), TEXT("Pink"), TEXT("Orange"), TEXT("Yellow"),
        TEXT("Black"), TEXT("White"), TEXT("Purple"), TEXT("Brown"), TEXT("Cyan"), TEXT("Lime") };
    // sRGB, genel/standart tonlar
    static const FColor Colors[Num] = {
        FColor(220, 30, 30), FColor(30, 60, 220), FColor(30, 140, 50), FColor(240, 110, 190), FColor(245, 140, 20), FColor(250, 230, 60),
        FColor(50, 50, 55), FColor(235, 235, 240), FColor(120, 50, 190), FColor(120, 80, 40), FColor(60, 230, 230), FColor(140, 240, 60) };

    FLinearColor Get(int32 Index) { return (Index >= 0 && Index < Num) ? FLinearColor(Colors[Index]) : FLinearColor(0.4f, 0.4f, 0.4f); }
    const TCHAR* Name(int32 Index) { return (Index >= 0 && Index < Num) ? Names[Index] : TEXT("?"); }
    int32 FromString(const FString& S)
    {
        const FString T = S.TrimStartAndEnd();
        if (T.IsNumeric()) { const int32 V = FCString::Atoi(*T); return (V >= 0 && V < Num) ? V : -1; }
        for (int32 i = 0; i < Num; ++i) if (T.Equals(Names[i], ESearchCase::IgnoreCase)) return i;
        return -1;
    }
}

AUltraUsPlayerState::AUltraUsPlayerState() {}   // APlayerState zaten replicate olur

void AUltraUsPlayerState::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, UltraRole, COND_OwnerOnly);
    DOREPLIFETIME_CONDITION(AUltraUsPlayerState, ImpostorTeammates, COND_OwnerOnly);
    DOREPLIFETIME(AUltraUsPlayerState, bAlive);
    DOREPLIFETIME(AUltraUsPlayerState, ColorIndex);
    DOREPLIFETIME(AUltraUsPlayerState, bLoaded);
}

void AUltraUsPlayerState::SetColorIndex(uint8 NewIndex)
{
    ColorIndex = NewIndex;
    ForceNetUpdate();
    OnRep_ColorIndex();
}

void AUltraUsPlayerState::OnRep_ColorIndex()
{
    if (AUltraUsCharacter* C = GetPawn<AUltraUsCharacter>()) C->RefreshColor();
}

void AUltraUsPlayerState::OnRep_UltraRole()
{
    // Gosterim AUltraUsHUD'da, sadece sahibinin ekraninda. Debug mesaji PIE'de tum pencerelere dustugu icin kaldirildi.
}

#include "UltraUsHUD.h"
#include "UltraUsPlayerState.h"
#include "UltraUsGameState.h"
#include "SkeldBlockout.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/Pawn.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"

using namespace UltraUI;

namespace
{
    FLinearColor ColorOf(const APlayerState* P)
    {
        const AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(P);
        return UltraColors::Get(U ? U->ColorIndex : 255);
    }
    const FLinearColor BtnGray(0.15f, 0.15f, 0.18f, 0.85f);
    const FLinearColor PanelDark(0.05f, 0.06f, 0.10f, 0.85f);
    const TCHAR* KillDistName(EKillDistance D) { return D == EKillDistance::Short ? TEXT("Kisa") : D == EKillDistance::Long ? TEXT("Uzun") : TEXT("Orta"); }
    const TCHAR* TaskBarName(ETaskBarUpdates T) { return T == ETaskBarUpdates::Meetings ? TEXT("Toplantilarda") : T == ETaskBarUpdates::Never ? TEXT("Asla") : TEXT("Her zaman"); }
}

UFont* AUltraUsHUD::Font() const { return GEngine ? GEngine->GetMediumFont() : nullptr; }

FBox2D AUltraUsHUD::R(const FFrac& F) const
{
    const float W = Canvas->ClipX, H = Canvas->ClipY;
    return FBox2D(FVector2D(F.X * W, F.Y * H), FVector2D((F.X + F.W) * W, (F.Y + F.H) * H));
}

void AUltraUsHUD::Text(const FString& S, float FX, float FY, const FLinearColor& C, float Scale, bool bCenter)
{
    const float K = Scale * Canvas->ClipY / 1080.f;   // yaziyi cozunurlukle olcekle
    float X = FX * Canvas->ClipX, Y = FY * Canvas->ClipY;
    if (bCenter)
    {
        float TW = 0.f, TH = 0.f;
        GetTextSize(S, TW, TH, Font(), K);
        X -= TW * 0.5f; Y -= TH * 0.5f;
    }
    DrawText(S, C, X, Y, Font(), K);
}

void AUltraUsHUD::Box(const FFrac& F, const FLinearColor& Fill, const FString& Label, EUltraUIAction Action, float TextScale)
{
    const FBox2D B = R(F);
    DrawRect(Fill, float(B.Min.X), float(B.Min.Y), float(B.Max.X - B.Min.X), float(B.Max.Y - B.Min.Y));
    if (!Label.IsEmpty()) Text(Label, F.X + F.W * 0.5f, F.Y + F.H * 0.5f, FLinearColor::White, TextScale, true);
    if (Action != EUltraUIAction::None) Hits.Add({B, Action});
}

EUltraUIAction AUltraUsHUD::ActionAt(float X, float Y, uint8* OutParam) const
{
    for (int32 i = Hits.Num() - 1; i >= 0; --i)   // en son cizilen en ustte
        if (Hits[i].Rect.IsInside(FVector2D(X, Y)))
        {
            if (OutParam) *OutParam = Hits[i].Param;
            return Hits[i].Action;
        }
    return EUltraUIAction::None;
}

void AUltraUsHUD::DrawHUD()
{
    Super::DrawHUD();
    Hits.Reset();
    APlayerController* PC = GetOwningPlayerController();
    if (!PC || !PC->IsLocalController() || !Canvas || Canvas->ClipY <= 0.f) return;
    const AUltraUsPlayerState* PS = PC->GetPlayerState<AUltraUsPlayerState>();
    const AUltraUsGameState* GS = GetWorld()->GetGameState<AUltraUsGameState>();
    const float Now = GetWorld()->GetTimeSeconds();

    // Surum damgasi: bu yazi gorunuyorsa yeni C++ derlenmis demektir
    Text(TEXT("Ultra Us surum 2026-11-24b"), 0.005f, 0.005f, FLinearColor(1.f, 1.f, 1.f, 0.6f), 0.8f, false);

    // Onizleme (UltraPreview komutu): sadece bu pencerede, yerel
    if (Preview != EUltraPreview::None)
    {
        switch (Preview)
        {
        case EUltraPreview::Menu:    DrawMenu(); break;
        case EUltraPreview::Reveal:  DrawReveal(PS); break;
        case EUltraPreview::Meeting: DrawMeeting(GS); break;
        case EUltraPreview::Eject:   DrawEject(Now - PreviewStart); break;
        case EUltraPreview::Win:     DrawEnd(true, GS); break;
        case EUltraPreview::Lose:    DrawEnd(false, GS); break;
        default: break;
        }
        return;
    }
    if (!GS) return;

    // Rol ekrani: rol ilk geldiginde 4 sn (orijinaldeki gibi mac basinda)
    if (PS && PS->UltraRole != EUltraRole::None && !bRevealShown) { bRevealShown = true; RevealUntil = Now + 4.f; }
    if (Now < RevealUntil) { DrawReveal(PS); return; }

    switch (GS->Phase)
    {
    case EUltraPhase::Lobby:   DrawLobby(GS, PS); break;
    case EUltraPhase::Meeting: DrawMeeting(GS); break;
    case EUltraPhase::Ended:   DrawEnd(PS && PS->UltraRole == EUltraRole::Impostor, GS); break;   // TODO: kazanan taraf replike edilince
    default:                   DrawGameHUD(GS, PS); if (bMapOpen) DrawMap(); break;
    }
}

void AUltraUsHUD::DrawLobby(const AUltraUsGameState* GS, const AUltraUsPlayerState* PS)
{
    const FUltraLobbySettings& S = GS->Settings;
    const bool bHost = PS && GS->Host.Get() == PS;

    // Sol ust: herkesin gordugu ayar ozeti (host tiklarsa ayar paneli acilir)
    const FString Summary = FString::Printf(TEXT(
        "Harita: The Skeld\nImpostor: %d\nAtilani onayla: %s\nAcil toplanti: %d\nAnonim oy: %s\nAcil bekleme: %ds\n"
        "Tartisma: %ds\nOylama: %ds\nHiz: %.2fx\nMurettebat gorusu: %.2fx\nImpostor gorusu: %.2fx\nOldurme bekleme: %.1fs\n"
        "Oldurme mesafesi: %s\nGorev cubugu: %s\nGorsel gorevler: %s\nOrtak gorev: %d\nUzun gorev: %d\nKisa gorev: %d"),
        S.NumImpostors, S.bConfirmEjects ? TEXT("Acik") : TEXT("Kapali"), S.EmergencyMeetings, S.bAnonymousVotes ? TEXT("Acik") : TEXT("Kapali"),
        S.EmergencyCooldown, S.DiscussionTime, S.VotingTime, S.PlayerSpeed, S.CrewmateVision, S.ImpostorVision, S.KillCooldown,
        KillDistName(S.KillDistance), TaskBarName(S.TaskBarUpdates), S.bVisualTasks ? TEXT("Acik") : TEXT("Kapali"),
        S.CommonTasks, S.LongTasks, S.ShortTasks);
    Text(Summary, LobbySettingsText.X, LobbySettingsText.Y, FLinearColor::White, 0.8f);
    if (bHost) Hits.Add({R(LobbySettingsText), EUltraUIAction::ToggleOptions});

    // Alt orta: oyuncu sayisi + Start (sadece host)
    int32 N = 0, Loaded = 0;
    for (const APlayerState* P : GS->PlayerArray)
        if (const AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(P)) { ++N; if (U->bLoaded) ++Loaded; }
    const int32 Max = S.MaxPlayers;
    Box(LobbyPlayerCount, BtnGray, FString::Printf(TEXT("%d/%d"), N, Max), EUltraUIAction::None, 1.2f);
    if (bHost)
    {
        FString State; bool bReady = false;
        if (Loaded < N) State = TEXT("herkes yuklenmeli");
        else if (N < 4) State = TEXT("en az 4 oyuncu");
        else if (N < FUltraLobbySettings::MinPlayersForImpostors(S.NumImpostors)) State = TEXT("2 Impostor: en az 7");
        else { State = TEXT("BASLAT"); bReady = true; }
        Box(LobbyStart, bReady ? FLinearColor(0.1f, 0.55f, 0.15f, 0.9f) : FLinearColor(0.3f, 0.3f, 0.3f, 0.7f),
            State, EUltraUIAction::Start, bReady ? 1.3f : 0.7f);
    }
    else if (Loaded < N) Text(TEXT("herkes yukleniyor..."), 0.535f, 0.92f, FLinearColor::Gray, 0.8f, true);

    // Sag alt: Ozellestir (orijinalde dizustu bilgisayarin yanindayken Use dugmesi), sag ust: ayar/sohbet
    Box(LobbyCustomize, BtnGray, TEXT("Renk"), EUltraUIAction::None, 0.8f);
    DrawColorPicker(GS, PS);
    Box(Gear, BtnGray, TEXT("Ayar"), EUltraUIAction::None, 0.6f);
    Box(Chat, BtnGray, TEXT("Sohbet"), EUltraUIAction::None, 0.5f);

    if (bHost && bOptionsOpen)
    {
        Box(LobbyOptionsPanel, PanelDark, FString());
        Text(TEXT("OYUN AYARLARI (sadece host)"), LobbyOptionsPanel.X + LobbyOptionsPanel.W * 0.5f, LobbyOptionsPanel.Y + 0.03f, FLinearColor::Yellow, 1.f, true);
        Text(Summary, LobbyOptionsPanel.X + 0.03f, LobbyOptionsPanel.Y + 0.07f, FLinearColor::White, 0.9f);
        Text(TEXT("Degistirmek icin konsol: UltraSet <Ayar> <Deger>   (ornek: UltraSet KillCooldown 30)\nKapatmak: O tusu veya sol ustteki listeye tikla"),
            LobbyOptionsPanel.X + 0.03f, LobbyOptionsPanel.Y + LobbyOptionsPanel.H - 0.08f, FLinearColor::Gray, 0.7f);
    }
}

// Lobi renk secici (yer tutucu): 12 kare, alinmis olan soluk ve X'li, kendi rengin beyaz cerceveli. Tiklayinca ServerRequestColor.
void AUltraUsHUD::DrawColorPicker(const AUltraUsGameState* GS, const AUltraUsPlayerState* PS)
{
    const FBox2D P = R(LobbyColorPicker);
    const float PW = float(P.Max.X - P.Min.X), PH = float(P.Max.Y - P.Min.Y);
    DrawRect(PanelDark, float(P.Min.X), float(P.Min.Y), PW, PH);
    const int32 Cols = 6, Rows = 2;
    const float Gap = PH * 0.06f;
    const float S = FMath::Min((PW - Gap * (Cols + 1)) / Cols, (PH - Gap * (Rows + 1)) / Rows);
    for (int32 c = 0; c < UltraColors::Num; ++c)
    {
        bool bTaken = false;
        for (const APlayerState* O : GS->PlayerArray)
            if (const AUltraUsPlayerState* U = Cast<AUltraUsPlayerState>(O)) if (U != PS && U->ColorIndex == c) { bTaken = true; break; }
        const bool bMine = PS && PS->ColorIndex == c;
        const float X = float(P.Min.X) + Gap + (c % Cols) * (S + Gap);
        const float Y = float(P.Min.Y) + Gap + (c / Cols) * (S + Gap);
        if (bMine) DrawRect(FLinearColor::White, X - 3.f, Y - 3.f, S + 6.f, S + 6.f);
        FLinearColor Col = UltraColors::Get(c);
        if (bTaken) Col = FLinearColor::LerpUsingHSV(Col, FLinearColor(0.08f, 0.08f, 0.08f), 0.65f);
        DrawRect(Col, X, Y, S, S);
        if (bTaken)
        {
            DrawLine(X, Y, X + S, Y + S, FLinearColor(0.f, 0.f, 0.f, 0.9f), 2.f);
            DrawLine(X + S, Y, X, Y + S, FLinearColor(0.f, 0.f, 0.f, 0.9f), 2.f);
        }
        else if (!bMine) Hits.Add({FBox2D(FVector2D(X, Y), FVector2D(X + S, Y + S)), EUltraUIAction::PickColor, (uint8)c});
    }
}

void AUltraUsHUD::DrawGameHUD(const AUltraUsGameState* GS, const AUltraUsPlayerState* PS)
{
    const bool bImp = PS && PS->UltraRole == EUltraRole::Impostor;

    // Sol ust: toplam gorev cubugu (Impostor da gorur) + gorev listesi
    Box(TaskBar, FLinearColor(0.2f, 0.2f, 0.2f, 0.9f), FString());
    const FBox2D TB = R(TaskBar);
    DrawRect(FLinearColor(0.15f, 0.75f, 0.2f), float(TB.Min.X) + 4.f, float(TB.Min.Y) + 4.f, 0.f, float(TB.Max.Y - TB.Min.Y) - 8.f);   // dolum %0 (gorevler sonra)
    Text(TEXT("TOPLAM GOREV"), TaskBar.X + 0.01f, TaskBar.Y + TaskBar.H * 0.5f - 0.012f, FLinearColor::White, 0.7f);
    Box(TaskList, FLinearColor(0.f, 0.f, 0.f, 0.45f), FString());
    Text(bImp ? TEXT("Sabote et ve murettebati yok et.\nSahte gorevler:\n- (gorevler sonra)") : TEXT("Gorevler:\n- (gorevler sonra)"),
        TaskList.X + 0.008f, TaskList.Y + 0.01f, bImp ? FLinearColor(1.f, 0.3f, 0.3f) : FLinearColor::White, 0.75f);

    // Sag ust: ayar + harita dugmesi
    Box(Gear, BtnGray, TEXT("Ayar"), EUltraUIAction::None, 0.6f);
    Box(MapButton, BtnGray, TEXT("Harita"), EUltraUIAction::ToggleMap, 0.5f);

    // Sag alt dugmeler (yer tutucu, islevsiz)
    Box(ReportBtn, FLinearColor(0.45f, 0.1f, 0.1f, 0.6f), TEXT("BILDIR"), EUltraUIAction::None, 1.f);
    if (bImp)
    {
        Box(UseBtn, FLinearColor(0.5f, 0.1f, 0.1f, 0.85f), TEXT("SABOTAJ"), EUltraUIAction::None, 1.f);
        Box(KillBtn, FLinearColor(0.35f, 0.05f, 0.05f, 0.85f), FString::Printf(TEXT("OLDUR\n%.0f"), GS->Settings.KillCooldown), EUltraUIAction::None, 1.f);
        Box(VentBtn, FLinearColor(0.25f, 0.25f, 0.3f, 0.6f), TEXT("VENT"), EUltraUIAction::None, 1.f);
    }
    else
    {
        Box(UseBtn, FLinearColor(0.2f, 0.2f, 0.25f, 0.6f), TEXT("KULLAN"), EUltraUIAction::None, 1.f);
    }
}

void AUltraUsHUD::DrawMap()
{
    Box(MapOverlay, FLinearColor(0.05f, 0.12f, 0.35f, 0.88f), FString());
    Box({MapOverlay.X + 0.005f, MapOverlay.Y + 0.008f, 0.03f, 0.05f}, FLinearColor(0.6f, 0.1f, 0.1f), TEXT("X"), EUltraUIAction::CloseMap);
    const FBox2D Panel = R(MapOverlay);
    const FBox2D Plan = ASkeldBlockout::PlanBounds();
    const FVector2D PS = Plan.GetSize(), VS = Panel.GetSize() * 0.9f;
    const float K = float(FMath::Min(VS.X / PS.X, VS.Y / PS.Y));
    const FVector2D Off = Panel.GetCenter() - Plan.GetCenter() * K;
    for (int32 i = 0; i < ASkeldBlockout::NumRooms(); ++i)
    {
        FString Name;
        const FBox2D Rm = ASkeldBlockout::RoomRect(i, &Name);
        const FVector2D A = Rm.Min * K + Off, S = Rm.GetSize() * K;
        DrawRect(FLinearColor(0.6f, 0.75f, 0.9f, 0.5f), float(A.X), float(A.Y), float(S.X), float(S.Y));
        const FVector2D C = (A + S * 0.5f);
        Text(Name, float(C.X) / Canvas->ClipX, float(C.Y) / Canvas->ClipY, FLinearColor::White, 0.6f, true);
    }
    if (const APawn* P = GetOwningPawn())   // sadece kendi konumun
    {
        const FVector2D D = ASkeldBlockout::WorldToPlan(P->GetActorLocation()) * K + Off;
        DrawRect(FLinearColor::Red, float(D.X) - 6.f, float(D.Y) - 6.f, 12.f, 12.f);
    }
}

void AUltraUsHUD::DrawReveal(const AUltraUsPlayerState* PS)
{
    DrawRect(FLinearColor::Black, 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
    const bool bImp = PS && PS->UltraRole == EUltraRole::Impostor;
    Text(bImp ? TEXT("Impostor") : TEXT("Crewmate"), 0.5f, 0.18f, bImp ? FLinearColor::Red : FLinearColor(0.f, 0.9f, 1.f), 3.5f, true);
    if (bImp && PS)
    {
        FString Mates;
        for (const APlayerState* M : PS->ImpostorTeammates) if (M) Mates += M->GetPlayerName() + TEXT("  ");
        Text(Mates.IsEmpty() ? FString(TEXT("Tek Impostor sensin")) : FString(TEXT("Diger Impostor: ")) + Mates, 0.5f, 0.30f, FLinearColor::Red, 1.f, true);
    }
    else
    {
        const AUltraUsGameState* GS = GetWorld()->GetGameState<AUltraUsGameState>();
        Text(FString::Printf(TEXT("Aramizda %d Impostor var"), GS ? GS->Settings.NumImpostors : 1), 0.5f, 0.30f, FLinearColor::White, 1.f, true);
    }
    // Orta: oyuncu siluetleri yerine renkli kutular (kendin ortada)
    const float W = Canvas->ClipX, H = Canvas->ClipY;
    DrawRect(PS ? ColorOf(PS) : FLinearColor::White, W * 0.47f, H * 0.50f, W * 0.06f, H * 0.18f);
}

void AUltraUsHUD::DrawMeeting(const AUltraUsGameState* GS)
{
    DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
    Box(MeetingPanel, FLinearColor(0.55f, 0.62f, 0.72f, 0.97f), FString());
    Text(TEXT("Impostor kim?"), 0.5f, MeetingPanel.Y + 0.05f, FLinearColor::Black, 1.6f, true);
    Box(MeetingChat, BtnGray, TEXT("Sohbet"), EUltraUIAction::None, 0.5f);
    int32 i = 0;
    if (GS)
        for (const APlayerState* P : GS->PlayerArray)
        {
            if (!P || i >= 10) continue;
            const int32 Col = i % 2, Row = i / 2;   // 2 sutun x 5 satir
            const FFrac Plate{PlateX0 + Col * (PlateW + PlateGapX), PlateY0 + Row * (PlateH + PlateGapY), PlateW, PlateH};
            Box(Plate, FLinearColor(0.9f, 0.92f, 0.95f), FString());
            Box({Plate.X + 0.008f, Plate.Y + 0.012f, 0.05f, Plate.H - 0.024f}, ColorOf(P), FString());
            Text(P->GetPlayerName(), Plate.X + 0.07f, Plate.Y + 0.035f, FLinearColor::Black, 1.f);
            ++i;
        }
    Box(SkipVote, FLinearColor(0.85f, 0.85f, 0.85f), TEXT("OYLAMAYI GEC"), EUltraUIAction::None, 0.7f);
    Text(FString::Printf(TEXT("Oylama bitiyor: %ds"), GS ? GS->Settings.VotingTime : 0), VoteTimer.X, VoteTimer.Y, FLinearColor::Black, 1.f);
}

void AUltraUsHUD::DrawEject(float T)
{
    DrawRect(FLinearColor::Black, 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
    const float W = Canvas->ClipX, H = Canvas->ClipY;
    const float X = FMath::Fmod(T * 0.12f, 1.2f) - 0.1f;   // soldan saga suzulen kutu
    DrawRect(FLinearColor(0.78f, 0.07f, 0.07f), X * W, H * 0.40f, W * 0.05f, H * 0.12f);
    Text(TEXT("Oyuncu uzaya atildi."), 0.5f, 0.62f, FLinearColor::White, 1.4f, true);
}

void AUltraUsHUD::DrawEnd(bool bWin, const AUltraUsGameState* GS)
{
    DrawRect(FLinearColor::Black, 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
    Text(bWin ? TEXT("ZAFER") : TEXT("YENILGI"), 0.5f, 0.17f, bWin ? FLinearColor(0.2f, 0.6f, 1.f) : FLinearColor::Red, 3.5f, true);
    const float W = Canvas->ClipX, H = Canvas->ClipY;
    int32 i = 0;
    if (GS)
        for (const APlayerState* P : GS->PlayerArray)
        {
            if (!P || i >= 10) continue;
            DrawRect(ColorOf(P), W * (0.25f + 0.05f * i), H * 0.50f, W * 0.04f, H * 0.12f);
            ++i;
        }
}

void AUltraUsHUD::DrawMenu()
{
    DrawRect(FLinearColor(0.02f, 0.02f, 0.06f), 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
    Box(MenuTitle, FLinearColor(0.1f, 0.1f, 0.2f), TEXT("ULTRA US"), EUltraUIAction::None, 3.f);
    const TCHAR* Btns[] = {TEXT("Yerel"), TEXT("Cevrimici"), TEXT("Nasil oynanir"), TEXT("Serbest oyun")};
    for (int32 i = 0; i < 4; ++i)
        Box({MenuBtnX, MenuBtnY0 + i * (MenuBtnH + MenuBtnGap), MenuBtnW, MenuBtnH}, BtnGray, Btns[i], EUltraUIAction::None, 1.1f);
    Box(Gear, BtnGray, TEXT("Ayar"), EUltraUIAction::None, 0.6f);
}

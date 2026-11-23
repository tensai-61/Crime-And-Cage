#pragma once
#include "CoreMinimal.h"

// Ekran yerlesimi: 16:9 referans (1920x1080) uzerinden oranlar. Kaynak ve aciklama: Docs/ui-plan.md
// X,Y = sol ust kose; W,H = genislik/yukseklik. Hepsi 0-1 arasi oran (yaklasik olculer).
namespace UltraUI
{
    struct FFrac { float X, Y, W, H; };

    // Ortak (sag ust)
    constexpr FFrac Gear        {0.955f, 0.015f, 0.035f, 0.062f};
    constexpr FFrac Chat        {0.912f, 0.015f, 0.035f, 0.062f};
    constexpr FFrac MapButton   {0.955f, 0.090f, 0.035f, 0.062f};

    // Lobi
    constexpr FFrac LobbySettingsText {0.010f, 0.020f, 0.260f, 0.520f};
    constexpr FFrac LobbyPlayerCount  {0.400f, 0.885f, 0.070f, 0.070f};
    constexpr FFrac LobbyStart        {0.478f, 0.862f, 0.115f, 0.115f};
    constexpr FFrac LobbyCustomize    {0.885f, 0.800f, 0.100f, 0.178f};
    constexpr FFrac LobbyColorPicker  {0.660f, 0.800f, 0.215f, 0.178f};   // Renk dugmesinin solunda, 6x2 kare (yer tutucu)
    constexpr FFrac LobbyOptionsPanel {0.250f, 0.080f, 0.500f, 0.820f};

    // Oyun ici HUD (sag alt 2x2 dugme izgarasi)
    constexpr FFrac TaskBar   {0.010f, 0.015f, 0.320f, 0.045f};
    constexpr FFrac TaskList  {0.010f, 0.075f, 0.220f, 0.260f};
    constexpr FFrac UseBtn    {0.885f, 0.800f, 0.100f, 0.178f};   // Impostor'da ayni yerde Sabotage
    constexpr FFrac ReportBtn {0.885f, 0.610f, 0.100f, 0.178f};
    constexpr FFrac KillBtn   {0.775f, 0.800f, 0.100f, 0.178f};
    constexpr FFrac VentBtn   {0.775f, 0.610f, 0.100f, 0.178f};

    // Harita ve toplanti
    constexpr FFrac MapOverlay   {0.150f, 0.090f, 0.700f, 0.820f};
    constexpr FFrac MeetingPanel {0.110f, 0.050f, 0.780f, 0.900f};
    constexpr float PlateX0 = 0.135f, PlateY0 = 0.165f, PlateW = 0.355f, PlateH = 0.115f, PlateGapX = 0.020f, PlateGapY = 0.018f;
    constexpr FFrac SkipVote     {0.135f, 0.865f, 0.110f, 0.055f};
    constexpr FFrac VoteTimer    {0.600f, 0.875f, 0.270f, 0.040f};
    constexpr FFrac MeetingChat  {0.835f, 0.065f, 0.040f, 0.070f};

    // Ana menu (dikey dugme yigini, orta)
    constexpr FFrac MenuTitle {0.300f, 0.080f, 0.400f, 0.200f};
    constexpr float MenuBtnX = 0.400f, MenuBtnY0 = 0.400f, MenuBtnW = 0.200f, MenuBtnH = 0.080f, MenuBtnGap = 0.025f;
}

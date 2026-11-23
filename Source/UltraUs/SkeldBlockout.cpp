#include "SkeldBlockout.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
    // Plan koordinati (cm): X0,Y0 sol ust, X1,Y1 sag alt. Olculer yaklasik, Docs/skeld-layout.md
    struct FRect { const TCHAR* Name; float X0, Y0, X1, Y1; };
    const FRect Rooms[] = {
        {TEXT("Cafeteria"),      -1300, -3200,  1300, -1200},
        {TEXT("Weapons"),         2000, -3000,  3200, -1800},
        {TEXT("O2"),              1600, -1100,  2600,  -300},
        {TEXT("Navigation"),      3900, -1000,  5100,   400},
        {TEXT("Shields"),         2350,  1150,  3450,  2250},
        {TEXT("Communications"),   950,  2300,  2050,  3100},
        {TEXT("Storage"),         -800,   600,   800,  2400},
        {TEXT("Admin"),            950,  -250,  2050,   650},
        {TEXT("Electrical"),     -2100,   500, -1100,  1500},
        {TEXT("LowerEngine"),    -3950,   950, -2650,  2250},
        {TEXT("Security"),       -2700,  -250, -2100,   550},
        {TEXT("Reactor"),        -5250, -1100, -4150,   700},
        {TEXT("UpperEngine"),    -3950, -2750, -2650, -1450},
        {TEXT("MedBay"),         -2350, -1300, -1350,  -300},
    };
    // Koridorlar: odalara/diger koridorlara ~100 cm girer, kesisim yerlerinde duvarlar otomatik acilir (kapi bosluklari)
    const FRect Corridors[] = {
        {TEXT("UpperEngine-Cafeteria"),  -2750, -2300, -1200, -1900},
        {TEXT("MedBay kolu"),            -1900, -2300, -1500, -1200},
        {TEXT("Motor koridoru (dikey)"), -3500, -1550, -3100,  1050},
        {TEXT("Reactor kolu"),           -4250,  -200, -3400,   200},
        {TEXT("Security kolu"),          -3200,  -200, -2600,   200},
        {TEXT("LowerEngine-Storage"),    -2750,  1700,  -700,  2100},
        {TEXT("Electrical kolu"),        -1600,  1400, -1200,  2100},
        {TEXT("Cafeteria-Storage"),       -200, -1300,   200,   700},
        {TEXT("Admin kolu"),               100,     0,  1050,   400},
        {TEXT("Cafeteria-Weapons"),       1200, -2600,  2100, -2200},
        {TEXT("Weapons-guney"),           2700, -1900,  3100,  -300},
        {TEXT("O2 kolu"),                 2500, -1050,  2800,  -650},
        {TEXT("O2-Navigation"),           2700,  -700,  4000,  -300},
        {TEXT("Navigation-guney"),        4100,   300,  4500,  1700},
        {TEXT("Navigation-Shields"),      3350,  1300,  4500,  1700},
        {TEXT("Shields-Storage"),          700,  1750,  2450,  2150},
        {TEXT("Communications kolu"),     1300,  2050,  1700,  2400},
    };
    constexpr int32 NumR = UE_ARRAY_COUNT(Rooms);
    constexpr int32 NumC = UE_ARRAY_COUNT(Corridors);
    constexpr float WallH = 300.f, WallT = 40.f;

    const FRect& Area(int32 i) { return i < NumR ? Rooms[i] : Corridors[i - NumR]; }

    // Eksene paralel duvar cizgisi: bHoriz ise Y=C sabit, A0..A1 X boyunca; degilse X=C sabit, A0..A1 Y boyunca
    struct FWall { bool bHoriz; float C, A0, A1; int32 Owner; };
}

ASkeldBlockout::ASkeldBlockout()
{
    bReplicates = true;
    bAlwaysRelevant = true;
    RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
    Cube = CubeFinder.Object;

    UDirectionalLightComponent* Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
    Sun->SetupAttachment(RootComponent);
    Sun->SetRelativeRotation(FRotator(-60.f, 30.f, 0.f));
    Sun->SetIntensity(6.f);
    Sun->SetMobility(EComponentMobility::Movable);
    USkyLightComponent* Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky"));
    Sky->SetupAttachment(RootComponent);
    Sky->SetMobility(EComponentMobility::Movable);
    Sky->bLowerHemisphereIsBlack = false;
    Sky->SetLowerHemisphereColor(FLinearColor(0.3f, 0.3f, 0.35f));
    Sky->SetIntensity(1.5f);
}

void ASkeldBlockout::AddPlanBox(float MX, float MY, float Z, float SX, float SY, float SZ, bool bCollide)
{
    UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, FName(*FString::Printf(TEXT("Part%d"), NumParts++)));
    C->SetStaticMesh(Cube);
    C->SetMobility(EComponentMobility::Movable);
    C->SetupAttachment(RootComponent);
    C->SetRelativeLocation(PlanToWorld(MX, MY, Z));
    C->SetRelativeScale3D(FVector(SY, SX, SZ) / 100.f);   // plan -> dunya: eksenler yer degistirir; Cube 100 cm
    if (bCollide) C->SetCollisionProfileName(TEXT("BlockAll"));
    else C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    C->RegisterComponent();
}

void ASkeldBlockout::BeginPlay()
{
    Super::BeginPlay();
    if (bBuilt || !Cube) return;
    bBuilt = true;

    // Zemin
    const FBox2D B = PlanBounds();
    const FVector2D Ctr = B.GetCenter(), Sz = B.GetSize();
    AddPlanBox(float(Ctr.X), float(Ctr.Y), -25.f, float(Sz.X) + 400.f, float(Sz.Y) + 400.f, 50.f);

    // 1) Duvar cizgileri: odalarin 4 kenari, koridorlarin uzun iki kenari (koridor uclari acik)
    TArray<FWall> Walls;
    for (int32 i = 0; i < NumR + NumC; ++i)
    {
        const FRect& A = Area(i);
        const bool bCorr = i >= NumR;
        const bool bWide = (A.X1 - A.X0) >= (A.Y1 - A.Y0);
        if (!bCorr || bWide)
        {
            Walls.Add({true, A.Y0, A.X0, A.X1, i});
            Walls.Add({true, A.Y1, A.X0, A.X1, i});
        }
        if (!bCorr || !bWide)
        {
            Walls.Add({false, A.X0, A.Y0, A.Y1, i});
            Walls.Add({false, A.X1, A.Y0, A.Y1, i});
        }
    }

    // 2) Baska bir alanin icinden gecen duvar parcasi kesilir -> kapi bosluklari ve koridor kavsaklari kendiliginden olusur
    int32 n = 0;
    for (const FWall& W : Walls)
    {
        TArray<FVector2D> Segs = { FVector2D(W.A0, W.A1) };
        for (int32 j = 0; j < NumR + NumC; ++j)
        {
            if (j == W.Owner) continue;
            const FRect& O = Area(j);
            const float P0 = W.bHoriz ? O.Y0 : O.X0, P1 = W.bHoriz ? O.Y1 : O.X1;   // dik aralik
            if (!(W.C > P0 + 1.f && W.C < P1 - 1.f)) continue;                   // cizgi alanin kesin icinde degil
            const float Q0 = W.bHoriz ? O.X0 : O.Y0, Q1 = W.bHoriz ? O.X1 : O.Y1;   // paralel aralik
            TArray<FVector2D> Out;
            for (const FVector2D& S : Segs)
            {
                if (Q1 <= S.X || Q0 >= S.Y) { Out.Add(S); continue; }
                if (Q0 > S.X) Out.Add(FVector2D(S.X, Q0));
                if (Q1 < S.Y) Out.Add(FVector2D(Q1, S.Y));
            }
            Segs = MoveTemp(Out);
        }
        for (const FVector2D& S : Segs)
        {
            const float Len = float(S.Y - S.X);
            if (Len < 20.f) continue;
            const float Mid = float(S.X + S.Y) * 0.5f;
            if (W.bHoriz) AddPlanBox(Mid, W.C, WallH * 0.5f, Len + WallT, WallT, WallH);
            else          AddPlanBox(W.C, Mid, WallH * 0.5f, WallT, Len + WallT, WallH);
            ++n;
        }
    }

    // 3) Isaretler: Cafeteria masasi + acil durum dugmesi (masa ortasinda)
    const FRect& Caf = Rooms[0];
    const float CX = (Caf.X0 + Caf.X1) * 0.5f, CY = (Caf.Y0 + Caf.Y1) * 0.5f;
    AddPlanBox(CX, CY, 40.f, 260.f, 260.f, 80.f);
    AddPlanBox(CX, CY, 100.f, 50.f, 50.f, 40.f);

    // Havalandirmalar (yere gomulu ince plaka, carpismasiz). Plan koordinatlari skeld-layout.md tablosuyla ayni.
    const float Vents[][2] = {
        {-3300, -1700}, {-4600, -900}, {-4600, 500}, {-3300, 1900},          // Upper Engine, Reactor x2, Lower Engine
        {-1700, -600}, {-2300, 300}, {-1800, 800},                          // MedBay, Security, Electrical
        {900, -2900}, {1700, 500}, {0, 300},                                // Cafeteria, Admin, Cafeteria-Storage koridoru
        {2900, -2600}, {4300, -800}, {4600, 200}, {2800, 1900},              // Weapons, Navigation x2, Shields
    };
    for (const auto& V : Vents) AddPlanBox(V[0], V[1], 2.f, 120.f, 80.f, 6.f, false);
    UE_LOG(LogTemp, Log, TEXT("UltraUs: Skeld kuruldu, %d duvar parcasi."), n);
}

TArray<FVector> ASkeldBlockout::SpawnPoints()
{
    // Orijinaldeki gibi herkes Cafeteria'da, masa etrafinda daire seklinde baslar
    const FRect& Caf = Rooms[0];
    const float CX = (Caf.X0 + Caf.X1) * 0.5f, CY = (Caf.Y0 + Caf.Y1) * 0.5f;
    TArray<FVector> P;
    for (int32 k = 0; k < 15; ++k)
    {
        const float A = 2.f * UE_PI * k / 15.f;
        P.Add(PlanToWorld(CX + FMath::Cos(A) * 500.f, CY + FMath::Sin(A) * 500.f, 120.f));
    }
    return P;
}

int32 ASkeldBlockout::NumRooms() { return NumR; }

FBox2D ASkeldBlockout::RoomRect(int32 Index, FString* OutName)
{
    if (Index < 0 || Index >= NumR) return FBox2D(ForceInit);
    if (OutName) *OutName = Rooms[Index].Name;
    return FBox2D(FVector2D(Rooms[Index].X0, Rooms[Index].Y0), FVector2D(Rooms[Index].X1, Rooms[Index].Y1));
}

FBox2D ASkeldBlockout::PlanBounds()
{
    FBox2D B(ForceInit);
    for (int32 i = 0; i < NumR + NumC; ++i)
    {
        B += FVector2D(Area(i).X0, Area(i).Y0);
        B += FVector2D(Area(i).X1, Area(i).Y1);
    }
    return B;
}

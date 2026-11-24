#include "SkeldBlockout.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PostProcessComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/ExponentialHeightFog.h"
#include "EngineUtils.h"
#include "UObject/ConstructorHelpers.h"
#include "UObject/SoftObjectPtr.h"
#include "PhysicsEngine/BodySetup.h"
#include "Misc/ConfigCacheIni.h"
#include "Misc/PackageName.h"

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

    // Blockout ventleri (plan MX, MY)
    const float BlockoutVents[][2] = {
        {-3300, -1700}, {-4600, -900}, {-4600, 500}, {-3300, 1900},          // Upper Engine, Reactor x2, Lower Engine
        {-1700, -600}, {-2300, 300}, {-1800, 800},                          // MedBay, Security, Electrical
        {900, -2900}, {1700, 500}, {0, 300},                                // Cafeteria, Admin, koridor
        {2900, -2600}, {4300, -800}, {4600, 200}, {2800, 1900},              // Weapons, Navigation x2, Shields
    };

    // ===== Ice aktarilmis model (skeld.glb) =====
    // Model koordinati (glb icindeki Sketchfab_model altindaki ham birimler, Z-up): x = dogu, y = kuzey, z = yukari. Zemin z = 0.
    // Kaynak: Docs/skeld-layout.md "Modele hizali noktalar" (box'ta GLB analiz edilerek cikarildi).
    const FVector ModelMin(131.9, 6.6, -370.1), ModelMax(5197.5, 2977.9, 259.8);   // tum sahne kutusu (eksen tespiti icin)
    const FVector2D ModelOrigin(2810.0, 2250.0);                                    // Cafeteria orta masa = dunya (0,0)
    struct FModelRect { const TCHAR* Name; float X0, Y0, X1, Y1; };
    const FModelRect ModelRooms[] = {   // zemin meshlerinin kutulari (x0,y0 = bati-guney)
        {TEXT("Cafeteria"),      2188, 1597, 3451, 2848},
        {TEXT("Weapons"),        3680, 1996, 4200, 2588},
        {TEXT("O2"),             3391, 1608, 3770, 1866},
        {TEXT("Navigation"),     4584, 1341, 5068, 1864},
        {TEXT("Shields"),        3670,  429, 4205, 1027},
        {TEXT("Communications"), 3057,  141, 3627,  573},
        {TEXT("Storage"),        2313,  137, 3009, 1187},
        {TEXT("Admin"),          3110,  938, 3675, 1446},
        {TEXT("Electrical"),     1752,  692, 2319, 1321},
        {TEXT("LowerEngine"),     713,  532, 1252, 1086},
        {TEXT("Security"),       1275, 1271, 1577, 1883},
        {TEXT("Reactor"),         262, 1086,  738, 1991},
        {TEXT("UpperEngine"),     713, 1991, 1252, 2502},
        {TEXT("MedBay"),         1640, 1434, 2325, 2076},
    };
    struct FModelPoint { const TCHAR* Name; float X, Y; };
    const FModelPoint ModelVents[] = {   // 14 ayni zemin izgarasi (55x40, z~0)
        {TEXT("UpperEngine"), 1207, 2464}, {TEXT("ReactorTop"), 453, 1698}, {TEXT("ReactorBottom"), 601, 1333}, {TEXT("LowerEngine"), 1200, 576},
        {TEXT("MedBay"), 1716, 1633}, {TEXT("Security"), 1512, 1389}, {TEXT("Electrical"), 1820, 1257},
        {TEXT("Cafeteria"), 3352, 2097}, {TEXT("Admin"), 3176, 1001}, {TEXT("EastCorridor"), 3953, 1469},
        {TEXT("Weapons"), 3872, 2541}, {TEXT("NavigationTop"), 4705, 1812}, {TEXT("NavigationBottom"), 4705, 1400}, {TEXT("Shields"), 3953, 508},
    };
    const FModelPoint ModelTasks[] = {   // oda merkezleri + taninan nesneler (yaklasik)
        {TEXT("MedBay Scan"), 2075, 1575}, {TEXT("Admin Swipe/Map"), 3395, 1145}, {TEXT("Cafeteria"), 2530, 2530},
        {TEXT("Weapons"), 3940, 2292}, {TEXT("O2"), 3580, 1737}, {TEXT("Navigation"), 4826, 1602}, {TEXT("Shields"), 3937, 728},
        {TEXT("Communications"), 3342, 357}, {TEXT("Storage"), 2661, 662}, {TEXT("Electrical"), 2035, 1006},
        {TEXT("LowerEngine"), 982, 809}, {TEXT("UpperEngine"), 982, 2246}, {TEXT("Security"), 1426, 1577}, {TEXT("Reactor"), 500, 1538},
    };
    constexpr int32 NumModelRooms = UE_ARRAY_COUNT(ModelRooms);
    bool GModelActive = false;

    // Model (x dogu, y kuzey, z yukari) -> dunya. Dunya: X = kuzey (kamera ileri), Y = dogu (plan MX ile ayni kural).
    FVector ModelToWorld(double X, double Y, double Z)
    {
        const double S = ASkeldBlockout::ModelScale();
        return FVector((Y - ModelOrigin.Y) * S, (X - ModelOrigin.X) * S, Z * S);
    }
}

ASkeldBlockout::ASkeldBlockout()
{
    bReplicates = true;
    bAlwaysRelevant = true;
    RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeFinder(TEXT("/Engine/BasicShapes/Cube.Cube"));
    Cube = CubeFinder.Object;

    // Isiklar BeginPlay'de kodla kurulur (SpawnLighting), seviyede zaten varsa tekrar eklenmez.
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

float ASkeldBlockout::ModelScale()
{
    static float Cached = -1.f;
    if (Cached <= 0.f)
    {
        float V = 1.f;
        if (GConfig) GConfig->GetFloat(TEXT("UltraUs.SkeldModel"), TEXT("Scale"), V, GGameIni);
        Cached = FMath::Clamp(V, 0.1f, 10.f);
    }
    return Cached;
}

bool ASkeldBlockout::IsModelActive() { return GModelActive; }

// Isik: seviyede yoksa gunes + gokyuzu isigi (gercek zamanli yakalama) + atmosfer + hafif sis + sabit pozlama.
// Hepsi Movable: isik haritasi (Build Lighting) gerekmez. Dedicated server'da cizim yok, kurulmaz.
void ASkeldBlockout::SpawnLighting()
{
    if (GetNetMode() == NM_DedicatedServer) return;
    UWorld* W = GetWorld();
    if (!W) return;
    bool bHasSun = false, bHasSky = false, bHasPP = false, bHasFog = false;
    for (TActorIterator<ADirectionalLight> It(W); It; ++It) bHasSun = true;
    for (TActorIterator<ASkyLight> It(W); It; ++It) bHasSky = true;
    for (TActorIterator<APostProcessVolume> It(W); It; ++It) if (It->bUnbound) bHasPP = true;
    for (TActorIterator<AExponentialHeightFog> It(W); It; ++It) bHasFog = true;

    if (!bHasSun)
    {
        UDirectionalLightComponent* Sun = NewObject<UDirectionalLightComponent>(this, TEXT("Sun"));
        Sun->SetMobility(EComponentMobility::Movable);
        Sun->SetupAttachment(RootComponent);
        Sun->SetUsingAbsoluteRotation(true);
        Sun->SetWorldRotation(FRotator(-50.f, 35.f, 0.f));
        Sun->SetIntensity(8.f);                 // lux; sabit pozlamayla birlikte ayarli
        Sun->SetAtmosphereSunLight(true);
        Sun->RegisterComponent();

        USkyAtmosphereComponent* Atmo = NewObject<USkyAtmosphereComponent>(this, TEXT("Atmosphere"));
        Atmo->SetupAttachment(RootComponent);
        Atmo->RegisterComponent();
    }
    if (!bHasSky)
    {
        USkyLightComponent* Sky = NewObject<USkyLightComponent>(this, TEXT("SkyLight"));
        Sky->SetMobility(EComponentMobility::Movable);
        Sky->SetupAttachment(RootComponent);
        Sky->SetRealTimeCapture(true);          // atmosferi/sahneyi her karede yakalar, onceden yakalama gerekmez
        Sky->bLowerHemisphereIsBlack = false;
        Sky->SetLowerHemisphereColor(FLinearColor(0.25f, 0.27f, 0.32f));
        Sky->SetIntensity(1.5f);
        Sky->RegisterComponent();
        Sky->RecaptureSky();
    }
    if (!bHasFog)
    {
        UExponentialHeightFogComponent* Fog = NewObject<UExponentialHeightFogComponent>(this, TEXT("Fog"));
        Fog->SetupAttachment(RootComponent);
        Fog->SetFogDensity(0.002f);
        Fog->RegisterComponent();
    }
    if (!bHasPP)
    {
        UPostProcessComponent* PP = NewObject<UPostProcessComponent>(this, TEXT("Exposure"));
        PP->SetupAttachment(RootComponent);
        PP->bUnbound = true;
        FPostProcessSettings& S = PP->Settings;
        // Otomatik pozlamayi sabitle: Min = Max (EV100; DefaultEngine.ini ExtendDefaultLuminanceRange=True). Kararma/yanip sonme yok.
        // Gunes 8 lux + gokyuzu isigi ~ ortalama parlaklik EV100 ~3.5. Cok karanlik/parlak olursa sadece bu sayi degisir.
        S.bOverride_AutoExposureMethod = true;
        S.AutoExposureMethod = EAutoExposureMethod::AEM_Histogram;
        S.bOverride_AutoExposureMinBrightness = true;
        S.AutoExposureMinBrightness = 3.5f;
        S.bOverride_AutoExposureMaxBrightness = true;
        S.AutoExposureMaxBrightness = 3.5f;
        S.bOverride_AutoExposureBias = true;
        S.AutoExposureBias = 0.f;
        PP->RegisterComponent();
    }
    UE_LOG(LogTemp, Display, TEXT("UltraUs: isik kuruldu (gunes %s, gokyuzu %s, sis %s, sabit pozlama %s)"),
        bHasSun ? TEXT("seviyede var") : TEXT("eklendi"), bHasSky ? TEXT("seviyede var") : TEXT("eklendi"),
        bHasFog ? TEXT("seviyede var") : TEXT("eklendi"), bHasPP ? TEXT("seviyede var") : TEXT("eklendi"));
}

void ASkeldBlockout::BeginPlay()
{
    Super::BeginPlay();
    if (bBuilt) return;
    SpawnLighting();
    GModelActive = BuildModel();
    if (!GModelActive) BuildBlockout();
    bBuilt = true;
}

// Ice aktarilan SM_Skeld'i, Interchange'in eksen/birim donusumu ne olursa olsun, sahne kutusunu bilinen model kutusuyla
// eslestirerek dunyaya yerlestirir (eksen permutasyonu + isaret + olcek otomatik bulunur).
bool ASkeldBlockout::BuildModel()
{
    TSoftObjectPtr<UStaticMesh> Soft{FSoftObjectPath(TEXT("/Game/Maps/Skeld/SM_Skeld.SM_Skeld"))};
    UStaticMesh* M = FPackageName::DoesPackageExist(TEXT("/Game/Maps/Skeld/SM_Skeld")) ? Soft.LoadSynchronous() : nullptr;
    if (!M)
    {
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: Skeld modeli /Game/Maps/Skeld/SM_Skeld yok, koddaki blockout kuruluyor. Editoru yeniden ac (otomatik ice aktarim) ya da ImportAssets.bat (Docs/import-skeld.md)."));
        return false;
    }
    if (M->IsNaniteEnabled())
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: SM_Skeld Nanite acik; SM6 yoksa gorunmez. Editoru yeniden ac (otomatik duzeltme)."));
    if (M->GetStaticMaterials().Num() < 50)
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: SM_Skeld sadece %d materyal slotu (beklenen 94): parca halinde aktarilmis olabilir."), M->GetStaticMaterials().Num());
    const FBox B = M->GetBoundingBox();
    const FVector LMin = ModelMin, LMax = ModelMax;
    const FVector LExt = LMax - LMin, BExt = B.GetSize();
    const double K = (BExt.X + BExt.Y + BExt.Z) / (LExt.X + LExt.Y + LExt.Z);   // ice aktarilan birim / model birimi
    if (K <= UE_SMALL_NUMBER) return false;

    // En iyi eksen eslesmesi: UE ekseni i = Sign[i] * K * model ekseni Axis[i]
    int32 BestAxis[3] = {0, 1, 2}; double BestSign[3] = {1, 1, 1}; double BestErr = TNumericLimits<double>::Max();
    const int32 Perms[6][3] = {{0,1,2},{0,2,1},{1,0,2},{1,2,0},{2,0,1},{2,1,0}};
    for (const auto& P : Perms)
        for (int32 Mask = 0; Mask < 8; ++Mask)
        {
            double Err = 0.0, Sg[3];
            for (int32 i = 0; i < 3; ++i)
            {
                Sg[i] = (Mask & (1 << i)) ? -1.0 : 1.0;
                const double A = Sg[i] * K * LMin[P[i]], C = Sg[i] * K * LMax[P[i]];
                Err += FMath::Abs(B.Min[i] - FMath::Min(A, C)) + FMath::Abs(B.Max[i] - FMath::Max(A, C));
            }
            if (Err < BestErr) { BestErr = Err; for (int32 i = 0; i < 3; ++i) { BestAxis[i] = P[i]; BestSign[i] = Sg[i]; } }
        }
    const double RelErr = BestErr / (BExt.X + BExt.Y + BExt.Z);
    if (RelErr > 0.05)
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: Skeld eksen eslesmesi zayif (hata %.1f%%). Kutu %s"), RelErr * 100.0, *B.ToString());

    // Dunya ekseni w hangi model eksenini kullanir: X<-y(kuzey), Y<-x(dogu), Z<-z
    const int32 WorldFromModel[3] = {1, 0, 2};
    const double S = ModelScale();
    const double Org[3] = {ModelOrigin.X, ModelOrigin.Y, 0.0};
    FMatrix Mx = FMatrix::Identity;
    for (int32 r = 0; r < 4; ++r) for (int32 c = 0; c < 4; ++c) Mx.M[r][c] = 0.0;
    Mx.M[3][3] = 1.0;
    for (int32 w = 0; w < 3; ++w)
    {
        const int32 L = WorldFromModel[w];
        for (int32 i = 0; i < 3; ++i)
            if (BestAxis[i] == L) Mx.M[i][w] = S * BestSign[i] / K;   // satir vektoru: world_w = sum_i ue_i * M[i][w] + M[3][w]
        Mx.M[3][w] = -S * Org[L];
    }
    if (Mx.Determinant() < 0.0)
        UE_LOG(LogTemp, Warning, TEXT("UltraUs: Skeld donusumu ayna iceriyor (negatif olcek). Gorsel/collision kontrol et."));

    // Collision: Python ice aktarmada ayarlar; yine de garanti olsun (bellekte)
    if (UBodySetup* BS = M->GetBodySetup())
        if (BS->CollisionTraceFlag != CTF_UseComplexAsSimple) BS->CollisionTraceFlag = CTF_UseComplexAsSimple;

    UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, TEXT("SkeldModel"));
    C->SetStaticMesh(M);
    C->SetMobility(EComponentMobility::Movable);
    C->SetupAttachment(RootComponent);
    C->SetRelativeTransform(FTransform(Mx));
    C->SetCollisionProfileName(TEXT("BlockAll"));
    C->RegisterComponent();
    UE_LOG(LogTemp, Log, TEXT("UltraUs: Skeld modeli kuruldu. Ice aktarma birimi %.4f/model birimi, eksen [%d %d %d] isaret [%.0f %.0f %.0f], olcek %.2f cm/birim, hata %.2f%%"),
        K, BestAxis[0], BestAxis[1], BestAxis[2], BestSign[0], BestSign[1], BestSign[2], S, RelErr * 100.0);
    return true;
}

void ASkeldBlockout::BuildBlockout()
{
    if (!Cube) return;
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
    for (const auto& V : BlockoutVents) AddPlanBox(V[0], V[1], 2.f, 120.f, 80.f, 6.f, false);
    UE_LOG(LogTemp, Log, TEXT("UltraUs: Skeld kuruldu, %d duvar parcasi."), n);
}

TArray<FVector> ASkeldBlockout::SpawnPoints()
{
    if (GModelActive)
    {
        // Model: orta masa (dunya 0,0) etrafinda 10 nokta, yaricap 200 model birimi (masa ~125, komsu masalar ~270)
        TArray<FVector> P;
        const float R = 200.f * ModelScale();
        for (int32 k = 0; k < 10; ++k)
        {
            const float A = 2.f * UE_PI * k / 10.f;
            P.Add(FVector(FMath::Cos(A) * R, FMath::Sin(A) * R, 100.f));
        }
        return P;
    }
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

int32 ASkeldBlockout::NumRooms() { return GModelActive ? NumModelRooms : NumR; }

FVector ASkeldBlockout::EmergencyButton()
{
    if (GModelActive) return ModelToWorld(ModelOrigin.X, ModelOrigin.Y, 30.0);
    const FRect& Caf = Rooms[0];
    return PlanToWorld((Caf.X0 + Caf.X1) * 0.5f, (Caf.Y0 + Caf.Y1) * 0.5f, 100.f);
}

TArray<FVector> ASkeldBlockout::VentPoints(TArray<FString>* OutNames)
{
    TArray<FVector> P;
    if (GModelActive)
        for (const FModelPoint& V : ModelVents) { P.Add(ModelToWorld(V.X, V.Y, 0.0)); if (OutNames) OutNames->Add(V.Name); }
    else
        for (const auto& V : BlockoutVents) { P.Add(PlanToWorld(V[0], V[1], 0.f)); if (OutNames) OutNames->Add(TEXT("Vent")); }
    return P;
}

TArray<FVector> ASkeldBlockout::TaskPoints(TArray<FString>* OutNames)
{
    TArray<FVector> P;
    if (GModelActive)
        for (const FModelPoint& T : ModelTasks) { P.Add(ModelToWorld(T.X, T.Y, 0.0)); if (OutNames) OutNames->Add(T.Name); }
    else
        for (int32 i = 0; i < NumR; ++i)
        {
            P.Add(PlanToWorld((Rooms[i].X0 + Rooms[i].X1) * 0.5f, (Rooms[i].Y0 + Rooms[i].Y1) * 0.5f, 0.f));
            if (OutNames) OutNames->Add(Rooms[i].Name);
        }
    return P;
}

FBox2D ASkeldBlockout::RoomRect(int32 Index, FString* OutName)
{
    if (GModelActive)
    {
        if (Index < 0 || Index >= NumModelRooms) return FBox2D(ForceInit);
        const FModelRect& Rm = ModelRooms[Index];
        if (OutName) *OutName = Rm.Name;
        // Dunya -> plan: MX = dunya Y, MY = -dunya X
        const FVector A = ModelToWorld(Rm.X0, Rm.Y0, 0.0), B = ModelToWorld(Rm.X1, Rm.Y1, 0.0);
        return FBox2D(FVector2D(FMath::Min(A.Y, B.Y), FMath::Min(-A.X, -B.X)), FVector2D(FMath::Max(A.Y, B.Y), FMath::Max(-A.X, -B.X)));
    }
    if (Index < 0 || Index >= NumR) return FBox2D(ForceInit);
    if (OutName) *OutName = Rooms[Index].Name;
    return FBox2D(FVector2D(Rooms[Index].X0, Rooms[Index].Y0), FVector2D(Rooms[Index].X1, Rooms[Index].Y1));
}

FBox2D ASkeldBlockout::PlanBounds()
{
    FBox2D B(ForceInit);
    if (GModelActive)
    {
        for (int32 i = 0; i < NumModelRooms; ++i) { const FBox2D R = RoomRect(i); B += R.Min; B += R.Max; }
        return B.ExpandBy(100.0 * ModelScale());
    }
    for (int32 i = 0; i < NumR + NumC; ++i)
    {
        B += FVector2D(Area(i).X0, Area(i).Y0);
        B += FVector2D(Area(i).X1, Area(i).Y1);
    }
    return B;
}

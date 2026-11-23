#include "SkeldBlockout.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
    struct FRoom { const TCHAR* Name; float X, Y, W, H; };
    // Birim: cm. Yaklasik Skeld yerlesimi (ust: Upper Engine/MedBay/Cafeteria/Weapons; orta: Reactor/Security/Electrical/Storage/Admin/O2/Navigation; alt: Lower Engine/Communications/Shields)
    const FRoom Rooms[] = {
        {TEXT("Cafeteria"),      0,     -2000, 2400, 2000},
        {TEXT("Weapons"),        2600,  -2000, 1200, 1200},
        {TEXT("O2"),             2600,  -300,  900,  800},
        {TEXT("Navigation"),     4200,  0,     1000, 1200},
        {TEXT("Shields"),        2600,  1800,  1000, 1000},
        {TEXT("Communications"), 1200,  2400,  1000, 800},
        {TEXT("Storage"),        0,     1600,  1400, 1600},
        {TEXT("Admin"),          1300,  200,   1000, 900},
        {TEXT("Electrical"),     -1400, 1400,  1000, 1000},
        {TEXT("LowerEngine"),    -3000, 1600,  1200, 1200},
        {TEXT("Security"),       -2600, 0,     800,  800},
        {TEXT("Reactor"),        -4200, 0,     1000, 1600},
        {TEXT("UpperEngine"),    -3000, -1600, 1200, 1200},
        {TEXT("MedBay"),         -1500, -1100, 1000, 1000},
    };
    constexpr float WallH = 300.f, WallT = 40.f, Door = 300.f;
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

void ASkeldBlockout::AddBox(const FVector& Center, const FVector& Size, const FName& Name)
{
    UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, Name);
    C->SetStaticMesh(Cube);
    C->SetMobility(EComponentMobility::Movable);
    C->SetupAttachment(RootComponent);
    C->SetRelativeLocation(Center);
    C->SetRelativeScale3D(Size / 100.f); // Cube 100 cm
    C->SetCollisionProfileName(TEXT("BlockAll"));
    C->RegisterComponent();
}

void ASkeldBlockout::BeginPlay()
{
    Super::BeginPlay();
    if (bBuilt || !Cube) return;
    bBuilt = true;

    // Zemin
    AddBox(FVector(0, 300, -25), FVector(10500, 6600, 50), FName(TEXT("Floor")));

    int32 i = 0;
    for (const FRoom& R : Rooms)
    {
        const float hx = R.W * 0.5f, hy = R.H * 0.5f, z = WallH * 0.5f;
        const float segX = (R.W - Door) * 0.5f, segY = (R.H - Door) * 0.5f;
        // Her duvarin ortasinda kapi boslugu var
        const FVector C(R.X, R.Y, z);
        AddBox(C + FVector(-hx + segX * 0.5f, -hy, 0), FVector(segX, WallT, WallH), FName(*FString::Printf(TEXT("W%d_N1"), i)));
        AddBox(C + FVector( hx - segX * 0.5f, -hy, 0), FVector(segX, WallT, WallH), FName(*FString::Printf(TEXT("W%d_N2"), i)));
        AddBox(C + FVector(-hx + segX * 0.5f,  hy, 0), FVector(segX, WallT, WallH), FName(*FString::Printf(TEXT("W%d_S1"), i)));
        AddBox(C + FVector( hx - segX * 0.5f,  hy, 0), FVector(segX, WallT, WallH), FName(*FString::Printf(TEXT("W%d_S2"), i)));
        AddBox(C + FVector(-hx, -hy + segY * 0.5f, 0), FVector(WallT, segY, WallH), FName(*FString::Printf(TEXT("W%d_W1"), i)));
        AddBox(C + FVector(-hx,  hy - segY * 0.5f, 0), FVector(WallT, segY, WallH), FName(*FString::Printf(TEXT("W%d_W2"), i)));
        AddBox(C + FVector( hx, -hy + segY * 0.5f, 0), FVector(WallT, segY, WallH), FName(*FString::Printf(TEXT("W%d_E1"), i)));
        AddBox(C + FVector( hx,  hy - segY * 0.5f, 0), FVector(WallT, segY, WallH), FName(*FString::Printf(TEXT("W%d_E2"), i)));
        ++i;
    }
}

TArray<FVector> ASkeldBlockout::SpawnPoints()
{
    // Orijinaldeki gibi herkes Cafeteria'da, masa etrafinda daire seklinde baslar
    TArray<FVector> P;
    for (int32 k = 0; k < 15; ++k)
    {
        const float A = 2.f * UE_PI * k / 15.f;
        P.Add(FVector(Rooms[0].X + FMath::Cos(A) * 500.f, Rooms[0].Y + FMath::Sin(A) * 500.f, 120.f));
    }
    return P;
}

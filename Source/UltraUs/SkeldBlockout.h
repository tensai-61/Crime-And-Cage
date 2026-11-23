#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "SkeldBlockout.generated.h"

class UStaticMesh;

// The Skeld blockout (Docs/skeld-layout.md): sunucu spawn eder, replicate olur; her makine ayni duvarlari BeginPlay'de kendisi kurar.
// Plan koordinati: MX = dogu (ekranda sag), MY = guney (ekranda asagi), cm. Dunya: X = -MY (kamera ileri), Y = MX.
UCLASS()
class ASkeldBlockout : public AActor
{
    GENERATED_BODY()
public:
    ASkeldBlockout();
    virtual void BeginPlay() override;
    // Cafeteria masasi etrafinda dogus noktalari
    static TArray<FVector> SpawnPoints();
    // Harita overlay'i icin: oda dikdortgenleri (plan koordinati) ve dunya -> plan donusumu
    static int32 NumRooms();
    static FBox2D RoomRect(int32 Index, FString* OutName = nullptr);
    static FBox2D PlanBounds();
    static FVector2D WorldToPlan(const FVector& World) { return FVector2D(World.Y, -World.X); }
    static FVector PlanToWorld(float MX, float MY, float Z) { return FVector(-MY, MX, Z); }
    bool IsBuilt() const { return bBuilt; }
private:
    void AddPlanBox(float MX, float MY, float Z, float SX, float SY, float SZ, bool bCollide = true);
    UPROPERTY() TObjectPtr<UStaticMesh> Cube = nullptr;
    bool bBuilt = false;
    int32 NumParts = 0;
};

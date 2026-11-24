#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "SkeldBlockout.generated.h"

class UStaticMesh;

// The Skeld (Docs/skeld-layout.md, Docs/import-skeld.md): sunucu spawn eder, replicate olur; her makine haritayi BeginPlay'de kendisi kurar.
// /Game/Maps/Skeld/SM_Skeld varsa ice aktarilmis model kullanilir (nokta seti modele hizali), yoksa koddaki blockout.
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
    // Oyun noktalari (dunya, cm). Model varsa modele hizali set, yoksa blockout seti.
    static FVector EmergencyButton();
    static TArray<FVector> VentPoints(TArray<FString>* OutNames = nullptr);
    static TArray<FVector> TaskPoints(TArray<FString>* OutNames = nullptr);
    // Model mi kullaniliyor (bu surecte en son kurulan harita)
    static bool IsModelActive();
    // Model olcegi: 1 model birimi kac cm (DefaultGame.ini [UltraUs.SkeldModel] Scale, varsayilan 1.0)
    static float ModelScale();
    // Harita overlay'i icin: oda dikdortgenleri (plan koordinati) ve dunya -> plan donusumu
    static int32 NumRooms();
    static FBox2D RoomRect(int32 Index, FString* OutName = nullptr);
    static FBox2D PlanBounds();
    static FVector2D WorldToPlan(const FVector& World) { return FVector2D(World.Y, -World.X); }
    static FVector PlanToWorld(float MX, float MY, float Z) { return FVector(-MY, MX, Z); }
    bool IsBuilt() const { return bBuilt; }
private:
    void AddPlanBox(float MX, float MY, float Z, float SX, float SY, float SZ, bool bCollide = true);
    bool BuildModel();
    void SpawnLighting();
    void BuildBlockout();
    UPROPERTY() TObjectPtr<UStaticMesh> Cube = nullptr;
    bool bBuilt = false;
    int32 NumParts = 0;
};

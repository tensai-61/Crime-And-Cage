#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "SkeldBlockout.generated.h"

class UStaticMesh;

// Kaba The Skeld: sunucu spawn eder, replicate olur; her makine ayni duvarlari BeginPlay'de kendisi kurar.
UCLASS()
class ASkeldBlockout : public AActor
{
    GENERATED_BODY()
public:
    ASkeldBlockout();
    virtual void BeginPlay() override;
    // Odalarin merkezleri (dogus noktasi olarak da kullanilir)
    static TArray<FVector> SpawnPoints();
private:
    void AddBox(const FVector& Center, const FVector& Size, const FName& Name);
    UPROPERTY() TObjectPtr<UStaticMesh> Cube = nullptr;
public:
    bool IsBuilt() const { return bBuilt; }
private:
    bool bBuilt = false;
};

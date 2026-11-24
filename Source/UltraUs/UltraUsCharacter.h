#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "UltraUsCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class USceneComponent;
class UStaticMesh;
class UMaterialInterface;
class UMaterialInstanceDynamic;
class UInputAction;
class UInputMappingContext;
struct FInputActionValue;

UCLASS()
class AUltraUsCharacter : public ACharacter
{
    GENERATED_BODY()
public:
    AUltraUsCharacter();
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
    void ApplySpeed(float Multiplier);
    UPROPERTY(ReplicatedUsing=OnRep_Speed) float SpeedMultiplier = 1.f;
    UFUNCTION() void OnRep_Speed();
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void OnRep_PlayerState() override;
    virtual void PossessedBy(AController* NewController) override;
    // PlayerState->ColorIndex'i govde materyaline uygular (her makinede, kozmetik)
    void RefreshColor();

    // Ice aktarilan model (Content/Python/init_unreal.py olusturur). Yoksa silindir kalir.
    UPROPERTY(EditDefaultsOnly, Category="UltraUs|Visual") TSoftObjectPtr<UStaticMesh> CrewmateMesh;
    UPROPERTY(EditDefaultsOnly, Category="UltraUs|Visual") float VisualHeight = 120.f;   // cm
    UPROPERTY(EditDefaultsOnly, Category="UltraUs|Visual") float BobHeight = 5.f;        // cm
    UPROPERTY(EditDefaultsOnly, Category="UltraUs|Visual") float BobRollDeg = 6.f;
    UPROPERTY(EditDefaultsOnly, Category="UltraUs|Visual") float BobLeanDeg = 4.f;
    UPROPERTY(EditDefaultsOnly, Category="UltraUs|Visual") float StepsPerSecond = 2.2f;
private:
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<USpringArmComponent> Boom;
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<UCameraComponent> Cam;
    // VisualRoot: yurume sallanmasi buna uygulanir; Body: modelin olcek/ofset/yon duzeltmesi
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<USceneComponent> VisualRoot;
    UPROPERTY(VisibleAnywhere, Category="UltraUs") TObjectPtr<UStaticMeshComponent> Body;
    UPROPERTY(Transient) TObjectPtr<UMaterialInterface> FallbackColorMaterial;
    UPROPERTY(Transient) TObjectPtr<UStaticMesh> PlaceholderMesh;
    UPROPERTY(Transient) TArray<TObjectPtr<UMaterialInstanceDynamic>> BodyMIDs;
    TArray<FName> BodyColorParams;
    int32 AppliedColor = -2;
    float WalkAlpha = 0.f;
    float BobPhase = 0.f;
    void SetupVisualMesh();
    void SetupBodyMaterials();
    // Enhanced Input: .uasset yok, ikisi de kodda calisma aninda kurulur
    UPROPERTY(Transient) TObjectPtr<UInputAction> MoveAction;
    UPROPERTY(Transient) TObjectPtr<UInputMappingContext> MoveContext;
    void BuildInput();
    void Move(const FInputActionValue& Value);
};
